import { useCallback, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  APP_NAME,
  APP_TAGLINE,
  PAPER_TEXTURES,
  TEMPLATES,
  UPLOAD_LIMITS,
  getTemplate,
  marksFor,
  textureChipStyle,
} from './config.js'
import { useStore } from './store.js'
import Receipt from './templates.jsx'
import { exportPdf, exportPng } from './export.js'
import BulkPanel from './bulk/BulkPanel.jsx'
import { renderBatchToZip } from './bulk/render.js'

/* ------------------------------------------------------------------ */
/* Icons & Branding                                                   */
/* ------------------------------------------------------------------ */

const Logo = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="32" height="32" rx="8" fill="#0D9488" />
    <path d="M10 8H22V10H10V8Z" fill="white" />
    <path d="M10 13H18V15H10V13Z" fill="white" fillOpacity="0.8" />
    <path d="M10 18H22V20H10V18Z" fill="white" fillOpacity="0.8" />
    <path d="M10 23H15V25H10V23Z" fill="#5EEAD4" />
    <circle cx="21" cy="23" r="3" fill="#F59E0B" />
  </svg>
)

const IconDownload = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
)

const IconSave = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
)

const IconReset = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
)

const IconHistory = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
)

const IconUpload = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
)

const IconCheck = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

/* ------------------------------------------------------------------ */

function TemplatePicker({ value, onChange }) {
  return (
    <div className="template-grid">
      {TEMPLATES.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`template-card${value === t.id ? ' template-card--on' : ''}`}
          onClick={() => onChange(t.id)}
          aria-pressed={value === t.id}
        >
          <div className="template-card__preview">
            {t.id === 'classic' && 'Welcomes You\n─────────────\nReceipt No. : 000..\nProduct    : Petrol\nAmount(Rs) : 200..'}
            {t.id === 'invoice' && '  TAX INVOICE\nNORTHGATE FUEL\n..............\nITEM   QTY  AMT\nPetrol 1.96 200'}
            {t.id === 'terminal' && 'NORTHGATE HUB\nDATE: 00/00/00\nMID: 12345678\n──── SALE ────\nTOTAL  ₹200.01'}
          </div>
          <div className="template-card__meta">
            <div className="template-card__name">
              <span className="template-card__dot" />
              {t.name}
              {value === t.id && <span className="template-card__badge"><IconCheck /> Selected</span>}
            </div>
            <div className="template-card__blurb">{t.blurb}</div>
          </div>
        </button>
      ))}
    </div>
  )
}

function TexturePicker({ value, onChange }) {
  return (
    <div className="choices">
      {PAPER_TEXTURES.map((t) => (
        <label
          key={t.id}
          className={`choice${value === t.id ? ' choice--on' : ''}`}
        >
          <input
            type="radio"
            name="texture"
            value={t.id}
            checked={value === t.id}
            onChange={() => onChange(t.id)}
          />
          <span className="swatch" style={textureChipStyle(t.id)} aria-hidden="true" />
          <span>{t.name}</span>
        </label>
      ))}
    </div>
  )
}

function MarkPicker({ value, uploads, onChange, onAdd, onRemove }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (files) => {
    const file = files && files[0]
    if (file) onAdd(file)
  }

  return (
    <>
      <div className="choices">
        {marksFor(uploads).map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mark-chip${value === m.id ? ' mark-chip--on' : ''}`}
            onClick={() => onChange(m.id)}
            aria-pressed={value === m.id}
            title={m.uploaded ? `${m.name} (your upload)` : m.name}
          >
            {m.dataUrl || m.file ? (
              <img className="mark-chip__img" src={m.dataUrl || m.file} alt="" />
            ) : m.svg ? (
              <span
                aria-hidden="true"
                style={{ display: 'inline-flex', width: 20, height: 20 }}
                dangerouslySetInnerHTML={{ __html: m.svg }}
              />
            ) : (
              <span className="mark-chip__empty" aria-hidden="true" />
            )}
            <span>{m.name}</span>
            {m.uploaded && (
              <span
                role="button"
                tabIndex={0}
                className="mark-chip__remove"
                aria-label={`Remove ${m.name}`}
                title="Remove this logo"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(m.id)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation()
                    e.preventDefault()
                    onRemove(m.id)
                  }
                }}
              >
                ×
              </span>
            )}
          </button>
        ))}
      </div>

      <div
        className={`uploader${dragging ? ' uploader--drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={UPLOAD_LIMITS.accept}
          className="sr-only"
          id="logo-upload"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <label htmlFor="logo-upload" className="btn btn--sm uploader__btn">
          <IconUpload /> Add logo
        </label>
        <span className="uploader__hint">
          Drop PNG, JPEG, WebP or SVG (max {Math.round(UPLOAD_LIMITS.maxBytes / 1024)} KB). Stored locally in browser.
        </span>
      </div>
    </>
  )
}

function OptionalFields({ template, options, onToggle }) {
  if (!template.optionalFields.length) return null
  return (
    <div className="choices">
      {template.optionalFields.map((f) => (
        <label
          key={f.id}
          className={`choice choice--checkbox${options[f.id] ? ' choice--on' : ''}`}
        >
          <input
            type="checkbox"
            checked={Boolean(options[f.id])}
            onChange={(e) => onToggle(f.id, e.target.checked)}
          />
          <span>{f.name}</span>
        </label>
      ))}
    </div>
  )
}

function DataGrid({ template, values, onChange }) {
  return (
    <div className="field-grid">
      {template.fields.map((f) => {
        const hidden = f.optionalKey && !values.__options?.[f.optionalKey]
        return (
          <div
            className={`field${f.full ? ' field--full' : ''}${hidden ? ' field--muted' : ''}`}
            key={f.id}
          >
            <label className="field__label" htmlFor={`field-${f.id}`}>
              {f.name}
            </label>
            <input
              id={`field-${f.id}`}
              type="text"
              name={f.id}
              value={values[f.id] ?? ''}
              onChange={(e) => onChange(f.id, e.target.value)}
              spellCheck="false"
              autoComplete="off"
            />
          </div>
        )
      })}
    </div>
  )
}

function History({ items, onLoad, onDelete }) {
  if (!items.length) {
    return (
      <div className="history__empty-state">
        <IconHistory />
        <p>No saved receipts yet.</p>
        <span>Fill details and click "Save Receipt" to keep history.</span>
      </div>
    )
  }
  return (
    <div className="history__list">
      {items.map((b) => (
        <div className="history__item" key={b.id}>
          <div className="history__meta">
            <div className="history__label">{b.label}</div>
            <div className="history__sub">
              {getTemplate(b.templateId).name} · {new Date(b.createdAt).toLocaleDateString()} {new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
          <div className="history__actions">
            <button type="button" className="btn btn--xs" onClick={() => onLoad(b.id)}>
              Load
            </button>
            <button
              type="button"
              className="btn btn--xs btn--danger"
              onClick={() => onDelete(b.id)}
              aria-label={`Delete ${b.label}`}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */

export default function App() {
  const store = useStore()
  const { draft, history, status, hasSaved } = store
  const [zoom, setZoom] = useState(100)
  const [saveLabel, setSaveLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [activeTab, setActiveTab] = useState('single') // 'single' | 'bulk'
  const receiptRef = useRef(null)

  const template = useMemo(() => getTemplate(draft.templateId), [draft.templateId])

  const gridValues = useMemo(
    () => ({ ...draft.values, __options: draft.options }),
    [draft.values, draft.options],
  )

  const filename = (draft.filename || 'my-bills-receipt').replace(/[^\w.-]+/g, '-')

  const runExport = async (kind) => {
    setBusy(true)
    try {
      const node = receiptRef.current
      if (kind === 'png') await exportPng(node, filename)
      else await exportPdf(node, filename)
    } catch (err) {
      store.setStatus?.(err.message)
      console.error(err)
    } finally {
      setBusy(false)
    }
  }

  const handleRenderZip = useCallback(
    (rows, { onProgress, shouldCancel }) =>
      renderBatchToZip({
        rows,
        onProgress,
        shouldCancel,
        filename: `my-bills-batch-${rows.length}`,
        renderInto: (row, mount) => {
          const root = createRoot(mount)
          // Use per-row texture and mark from bulk generation, fall back to draft settings
          const rowTexture = row.textureId || draft.texture
          const rowMark = row.markId || draft.mark
          root.render(
            <Receipt
              templateId={draft.templateId}
              values={row.values}
              options={draft.options}
              texture={rowTexture}
              mark={rowMark}
              uploads={store.uploads}
              width={template.width}
            />,
          )
          return () => {
            queueMicrotask(() => root.unmount())
          }
        },
      }),
    [draft.templateId, draft.options, draft.texture, draft.mark, store.uploads, template.width],
  )

  return (
    <div className="app">
      {/* ---------------- Modern Minimalist Top Navigation ---------------- */}
      <header className="navbar">
        <div className="navbar__container">
          <div className="navbar__brand">
            <Logo />
            <div className="navbar__titles">
              <span className="navbar__name">{APP_NAME}</span>
              <span className="navbar__subtitle">Fuel Bill Generator</span>
            </div>
            <span className="navbar__badge">100% Offline & Private</span>
          </div>

          <div className="navbar__actions">
            <button
              type="button"
              className="btn btn--sm"
              disabled={!hasSaved}
              onClick={store.loadLastSaved}
              title="Load your last saved receipt"
            >
              Load Last
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={store.reset}
              title="Reset form to defaults"
            >
              <IconReset /> Reset
            </button>
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={() => runExport('png')}
              disabled={busy}
            >
              <IconDownload /> Download PNG
            </button>
            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => runExport('pdf')}
              disabled={busy}
            >
              PDF
            </button>
          </div>
        </div>
      </header>

      {/* ---------------- Workspace Container ---------------- */}
      <main className="workspace">
        {/* ---------------- Left Column: Controls & Forms ---------------- */}
        <div className="controls-column">

          {/* Tab Selection: Single Receipt vs Bulk Generator */}
          <div className="mode-tabs">
            <button
              type="button"
              className={`mode-tab${activeTab === 'single' ? ' mode-tab--active' : ''}`}
              onClick={() => setActiveTab('single')}
            >
              Single Receipt
            </button>
            <button
              type="button"
              className={`mode-tab${activeTab === 'bulk' ? ' mode-tab--active' : ''}`}
              onClick={() => setActiveTab('bulk')}
            >
              Bulk Generator
            </button>
          </div>

          {activeTab === 'single' ? (
            <>
              {/* Template Selection Panel - Compact */}
              <section className="panel panel--compact">
                <div className="panel__head">
                  <div className="panel__title">
                    <span className="panel__step">1</span>
                    Template
                  </div>
                  <span className="panel__hint">Choose layout</span>
                </div>
                <div className="panel__body">
                  <TemplatePicker value={draft.templateId} onChange={store.setTemplate} />
                </div>
              </section>

              {/* Texture & Pump Logo Panel */}
              <section className="panel">
                <div className="panel__head">
                  <div className="panel__title">
                    <span className="panel__step">2</span>
                    Paper & Brand Logo
                  </div>
                  <span className="panel__hint">Customize texture & mark</span>
                </div>
                <div className="panel__body panel__body--stack">
                  <div className="panel__group">
                    <label className="group-label">Paper Texture</label>
                    <TexturePicker value={draft.texture} onChange={store.setTexture} />
                  </div>
                  <div className="panel__group">
                    <label className="group-label">Pump Brand Logo</label>
                    <MarkPicker
                      value={draft.mark}
                      uploads={store.uploads}
                      onChange={store.setMark}
                      onAdd={store.addLogo}
                      onRemove={store.removeLogo}
                    />
                  </div>
                </div>
              </section>

              {/* Receipt Content Data & Options */}
              <section className="panel">
                <div className="panel__head">
                  <div className="panel__title">
                    <span className="panel__step">3</span>
                    Receipt Details
                  </div>
                  <span className="panel__hint">Live updating</span>
                </div>
                <div className="panel__body panel__body--stack">
                  <div className="panel__group">
                    <label className="group-label">Optional Fields</label>
                    <OptionalFields
                      template={template}
                      options={draft.options}
                      onToggle={store.setOption}
                    />
                  </div>
                  <div className="panel__group">
                    <label className="group-label">Receipt Data</label>
                    <DataGrid
                      template={template}
                      values={gridValues}
                      onChange={store.setField}
                    />
                  </div>
                </div>
              </section>
            </>
          ) : (
            <div className="bulk-container">
              <BulkPanel onRenderZip={handleRenderZip} renderTemplate={template.name} />
            </div>
          )}

          {status && (
            <div className="status-toast" role="status" aria-live="polite">
              {status}
            </div>
          )}
        </div>

        {/* ---------------- Right Column: Sticky Live Preview ---------------- */}
        <aside className="preview" id="preview-panel">
          <div className="preview__card">
            <div className="preview__head">
              <div className="preview__title-wrap">
                <span className="preview__dot" />
                <span className="preview__title">Live Preview</span>
              </div>
              <div className="zoom">
                <input
                  id="zoom-slider"
                  type="range"
                  min="50"
                  max="130"
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom scale"
                />
                <span className="zoom__value">{zoom}%</span>
              </div>
            </div>

            <div className="preview__stage">
              <div
                className="preview__viewport"
                style={{ transform: `scale(${zoom / 100})` }}
              >
                <div ref={receiptRef}>
                  <Receipt
                    templateId={draft.templateId}
                    values={draft.values}
                    options={draft.options}
                    texture={draft.texture}
                    mark={draft.mark}
                    uploads={store.uploads}
                    width={template.width}
                  />
                </div>
              </div>
            </div>

            <div className="preview__footer">
              <div className="file-name-input">
                <label htmlFor="filename-input" className="sr-only">File name</label>
                <input
                  id="filename-input"
                  type="text"
                  value={draft.filename}
                  onChange={(e) => store.setFilename(e.target.value)}
                  placeholder="receipt-filename"
                />
                <span className="file-ext">.png / .pdf</span>
              </div>

              <div className="export-button-group">
                <button
                  type="button"
                  className="btn btn--primary btn--full"
                  onClick={() => runExport('png')}
                  disabled={busy}
                >
                  <IconDownload /> {busy ? 'Generating…' : 'Export PNG'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--full"
                  onClick={() => runExport('pdf')}
                  disabled={busy}
                >
                  Export PDF
                </button>
              </div>

              <div className="template-info">
                <span>Font: {template.font.split(',')[0].replace(/'/g, '')}</span>
                <span>Width: {template.width}px</span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  )
}
