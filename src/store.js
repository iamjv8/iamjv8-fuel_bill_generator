/**
 * Persistent state for My Bills.
 *
 * Persistence is localStorage-backed with a versioned key, a defensive
 * parse (a corrupt entry must never white-screen the app) and a synchronous
 * write-through on every change so a reload restores exactly what was shown.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  HISTORY_KEY,
  SEED_BILLS,
  STORAGE_KEY,
  TEMPLATES,
  UPLOADS_KEY,
  UPLOAD_LIMITS,
  findMark,
  getTemplate,
} from './config.js'

const safeParse = (raw, fallback) => {
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : fallback
  } catch {
    return fallback
  }
}

const readStore = (key, fallback) => {
  if (typeof window === 'undefined') return fallback
  try {
    return safeParse(window.localStorage.getItem(key), fallback)
  } catch {
    return fallback
  }
}

const writeStore = (key, value) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota or private mode — in-memory state still works for this session */
  }
}

/** Default values for one template, honouring each field's `default`. */
export const defaultsFor = (templateId) => {
  const template = getTemplate(templateId)
  const values = {}
  template.fields.forEach((field) => {
    values[field.id] = field.default
  })
  const options = {}
  template.optionalFields.forEach((field) => {
    options[field.id] = Boolean(field.defaultChecked)
  })
  return { values, options }
}

const initialDraft = () => ({
  templateId: TEMPLATES[0].id,
  texture: TEMPLATES[0].paperDefault,
  mark: TEMPLATES[0].markDefault,
  filename: 'northgate-fuel-hub',
  ...defaultsFor(TEMPLATES[0].id),
})

/**
 * Normalise any stored draft: a draft written by an older build may be
 * missing fields or reference a template that no longer exists.
 */
const normaliseDraft = (raw) => {
  const base = initialDraft()
  if (!raw || typeof raw !== 'object') return base
  const templateId = getTemplate(raw.templateId).id
  const template = getTemplate(templateId)
  const { values: defValues, options: defOptions } = defaultsFor(templateId)

  const values = { ...defValues }
  if (raw.values && typeof raw.values === 'object') {
    template.fields.forEach((field) => {
      const v = raw.values[field.id]
      if (typeof v === 'string') values[field.id] = v
    })
  }
  const options = { ...defOptions }
  if (raw.options && typeof raw.options === 'object') {
    template.optionalFields.forEach((field) => {
      if (typeof raw.options[field.id] === 'boolean') {
        options[field.id] = raw.options[field.id]
      }
    })
  }

  return {
    templateId,
    texture: typeof raw.texture === 'string' ? raw.texture : template.paperDefault,
    mark: typeof raw.mark === 'string' ? raw.mark : template.markDefault,
    filename: typeof raw.filename === 'string' && raw.filename ? raw.filename : base.filename,
    values,
    options,
  }
}

export function useStore() {
  const [draft, setDraft] = useState(() => normaliseDraft(readStore(STORAGE_KEY, null)))
  const [history, setHistory] = useState(() => {
    const stored = readStore(HISTORY_KEY, null)
    return Array.isArray(stored) && stored.length ? stored : SEED_BILLS
  })
  const [uploads, setUploads] = useState(() => {
    const stored = readStore(UPLOADS_KEY, null)
    if (!Array.isArray(stored)) return []
    // Only keep entries that still look like a usable uploaded mark.
    return stored.filter(
      (m) => m && typeof m.id === 'string' && typeof m.dataUrl === 'string',
    )
  })
  const [status, setStatus] = useState('')
  const firstRun = useRef(true)

  /* Write-through persistence. */
  useEffect(() => {
    writeStore(STORAGE_KEY, draft)
  }, [draft])

  useEffect(() => {
    writeStore(HISTORY_KEY, history)
  }, [history])

  useEffect(() => {
    writeStore(UPLOADS_KEY, uploads)
  }, [uploads])

  /* Transient status line used by the toolbar. */
  useEffect(() => {
    if (!status) return undefined
    const t = window.setTimeout(() => setStatus(''), 2600)
    return () => window.clearTimeout(t)
  }, [status])

  useEffect(() => {
    firstRun.current = false
  }, [])

  const setField = useCallback((id, value) => {
    setDraft((d) => ({ ...d, values: { ...d.values, [id]: value } }))
  }, [])

  const setOption = useCallback((id, checked) => {
    setDraft((d) => ({ ...d, options: { ...d.options, [id]: checked } }))
  }, [])

  const setTemplate = useCallback((templateId) => {
    setDraft((d) => {
      if (d.templateId === templateId) return d
      const template = getTemplate(templateId)
      // Carry every value the outgoing draft holds, then fall back to the new
      // template's own default for fields it introduces. A shared field such
      // as `gstNo` therefore survives a template switch instead of blanking.
      const carried = {}
      template.fields.forEach((field) => {
        const existing = d.values[field.id]
        carried[field.id] =
          typeof existing === 'string' && existing !== '' ? existing : field.default
      })
      const options = { ...defaultsFor(templateId).options }
      // Preserve the user's optional-field choices where the new template
      // exposes the same toggle.
      template.optionalFields.forEach((field) => {
        if (typeof d.options[field.id] === 'boolean') {
          options[field.id] = d.options[field.id]
        }
      })
      return {
        ...d,
        templateId,
        texture: template.paperDefault,
        mark: template.markDefault,
        values: carried,
        options,
      }
    })
    setStatus('Template applied')
  }, [])

  const setTexture = useCallback((texture) => {
    setDraft((d) => ({ ...d, texture }))
  }, [])

  const setMark = useCallback((mark) => {
    setDraft((d) => ({ ...d, mark }))
  }, [])

  const setFilename = useCallback((filename) => {
    setDraft((d) => ({ ...d, filename }))
  }, [])

  /**
   * Add a user-supplied pump logo.
   *
   * The file is read as a data URL and kept inline, so the receipt export can
   * draw it without any network access. Validation happens here rather than in
   * the component so the rules live next to the storage they protect.
   */
  const addLogo = useCallback(async (file) => {
    if (!file) return
    if (!UPLOAD_LIMITS.types.includes(file.type)) {
      setStatus('Unsupported file — use PNG, JPEG, WebP or SVG')
      return
    }
    if (file.size > UPLOAD_LIMITS.maxBytes) {
      const kb = Math.round(UPLOAD_LIMITS.maxBytes / 1024)
      setStatus(`Logo is too large — keep it under ${kb} KB`)
      return
    }

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('read failed'))
      reader.readAsDataURL(file)
    }).catch(() => null)

    if (!dataUrl) {
      setStatus('Could not read that file')
      return
    }

    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'My logo'
    const entry = {
      id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      dataUrl,
      uploaded: true,
    }

    setUploads((u) => [...u, entry])
    setDraft((d) => ({ ...d, mark: entry.id }))
    setStatus(`Added “${name}”`)
  }, [])

  const removeLogo = useCallback((id) => {
    setUploads((u) => u.filter((m) => m.id !== id))
    setDraft((d) => (d.mark === id ? { ...d, mark: 'orbital' } : d))
    setStatus('Logo removed')
  }, [])

  const renameLogo = useCallback((id, name) => {
    setUploads((u) =>
      u.map((m) => (m.id === id ? { ...m, name: name.slice(0, 40) || m.name } : m)),
    )
  }, [])

  const reset = useCallback(() => {
    setDraft((d) => ({ ...initialDraft(), templateId: d.templateId, texture: d.texture, mark: d.mark }))
    setStatus('Fields reset to defaults')
  }, [])

  const saveBill = useCallback(
    (label) => {
      setHistory((h) => {
        const entry = {
          id: `bill-${Date.now()}`,
          label: label || `Saved ${new Date().toLocaleString()}`,
          createdAt: new Date().toISOString(),
          templateId: draft.templateId,
          texture: draft.texture,
          mark: draft.mark,
          values: { ...draft.values },
          options: { ...draft.options },
        }
        return [entry, ...h].slice(0, 50)
      })
      setStatus('Bill saved to history')
    },
    [draft],
  )

  const loadBill = useCallback((id) => {
    setHistory((h) => {
      const entry = h.find((b) => b.id === id)
      if (!entry) return h
      setDraft(normaliseDraft(entry))
      setStatus(`Loaded “${entry.label}”`)
      return h
    })
  }, [])

  const deleteBill = useCallback((id) => {
    setHistory((h) => h.filter((b) => b.id !== id))
    setStatus('Bill removed')
  }, [])

  const loadLastSaved = useCallback(() => {
    setHistory((h) => {
      if (!h.length) {
        setStatus('Nothing saved yet')
        return h
      }
      setDraft(normaliseDraft(h[0]))
      setStatus(`Loaded “${h[0].label}”`)
      return h
    })
  }, [])

  const hasSaved = history.length > 0

  return {
    draft,
    history,
    uploads,
    status,
    hasSaved,
    setField,
    setOption,
    setTemplate,
    setTexture,
    setMark,
    setFilename,
    addLogo,
    removeLogo,
    renameLogo,
    reset,
    saveBill,
    loadBill,
    deleteBill,
    loadLastSaved,
  }
}
