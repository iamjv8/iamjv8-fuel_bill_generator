import { useMemo, useRef, useState } from 'react'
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

/* ------------------------------------------------------------------ */

const Logo = () => (
  <svg viewBox="0 0 120 120" aria-hidden="true">
    <rect x="18" y="10" width="84" height="100" rx="10" fill="#0f766e" />
    <rect x="30" y="26" width="60" height="8" rx="4" fill="#ecfdf9" opacity=".9" />
    <rect x="30" y="42" width="44" height="6" rx="3" fill="#ecfdf9" opacity=".7" />
    <rect x="30" y="56" width="52" height="6" rx="3" fill="#ecfdf9" opacity=".7" />
    <rect x="30" y="74" width="28" height="6" rx="3" fill="#5eead4" />
    <circle cx="76" cy="86" r="14" fill="#f2a01d" />
    <path d="M76 78v16M70 84h12" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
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
          {t.name}
        </label>
      ))}
    </div>
  )
}

/**
 * Pump-logo picker.
 *
 * Built-in marks are original artwork. Real fuel-company logos are trademarks,
 * so instead of bundling them the panel lets a user add their own image file;
 * it is read locally as a data URL and stored in this browser only.
 */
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
                style={{ display: 'inline-flex', width: 22, height: 22 }}
                dangerouslySetInnerHTML={{ __html: m.svg }}
              />
            ) : (
              <span className="mark-chip__empty" aria-hidden="true" />
            )}
            {m.name}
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
        <label htmlFor="logo-upload" className="btn uploader__btn">
          Add your logo
        </label>
        <span className="uploader__hint">
          Drop a PNG, JPEG, WebP or SVG here (max{' '}
          {Math.round(UPLOAD_LIMITS.maxBytes / 1024)} KB). Stored on this device
          only — real fuel-company marks are trademarks, so bring your own.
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
          className={`choice${options[f.id] ? ' choice--on' : ''}`}
        >
          <input
            type="checkbox"
            checked={Boolean(options[f.id])}
            onChange={(e) => onToggle(f.id, e.target.checked)}
          />
          {f.name}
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
    return <p className="history__empty">No saved bills yet. Use “Save bill”.</p>
  }
  return (
    <div className="history__list">
      {items.map((b) => (
        <div className="history__item" key={b.id}>
          <div className="history__meta">
            <div className="history__label">{b.label}</div>
            <div className="history__sub">
              {getTemplate(b.templateId).name} ·{' '}
              {new Date(b.createdAt).toLocaleString()}
            </div>
          </div>
          <button type="button" className="linkbtn" onClick={() => onLoad(b.id)}>
            Load
          </button>
          <button
            type="button"
            className="linkbtn linkbtn--danger"
            onClick={() => onDelete(b.id)}
            aria-label={`Delete ${b.label}`}
          >
            Delete
          </button>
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
  const receiptRef = useRef(null)

  const template = useMemo(() => getTemplate(draft.templateId), [draft.templateId])

  // Expose option state to the data grid so optional fields can be muted.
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
      // eslint-disable-next-line no-console
      console.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <header className="hero">
        <div className="hero__brand">
          <Logo />
          {APP_NAME}
        </div>
        <h1 className="hero__title">Fuel Bill Generator</h1>
        <p className="hero__lead">
          {APP_TAGLINE} Fill in your details, preview the receipt and export it as
          PNG or PDF — everything stays on your device.
        </p>

        <div className="promo">
          <div>
            <p className="promo__title">Works offline, keeps your data local</p>
            <p className="promo__desc">
              Your bills are stored in this browser only. No account, no upload.
            </p>
          </div>
          <button
            type="button"
            className="promo__action"
            onClick={() => document.getElementById('history-panel')?.scrollIntoView({ behavior: 'smooth' })}
          >
            View saved bills
          </button>
        </div>
      </header>

      <div className="workspace">
        {/* ---------------- Left column: controls ---------------- */}
        <div>
          <section className="panel">
            <div className="panel__head">Select Your Template</div>
            <div className="panel__body">
              <TemplatePicker value={draft.templateId} onChange={store.setTemplate} />
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">Select Paper Texture</div>
            <div className="panel__body">
              <TexturePicker value={draft.texture} onChange={store.setTexture} />
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">Select Pump Logo</div>
            <div className="panel__body">
              <MarkPicker
                value={draft.mark}
                uploads={store.uploads}
                onChange={store.setMark}
                onAdd={store.addLogo}
                onRemove={store.removeLogo}
              />
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              Optional Fields
              <span className="panel__hint">shown on the receipt</span>
            </div>
            <div className="panel__body">
              <OptionalFields
                template={template}
                options={draft.options}
                onToggle={store.setOption}
              />
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              Enter Data
              <span className="panel__hint">updates the preview live</span>
            </div>
            <div className="panel__body">
              <DataGrid
                template={template}
                values={gridValues}
                onChange={store.setField}
              />
            </div>
          </section>

          <div className="toolbar">
            <button
              type="button"
              className="btn"
              disabled={!hasSaved}
              onClick={store.loadLastSaved}
            >
              Load Last Saved Data
            </button>
            <button type="button" className="btn" onClick={store.reset}>
              Reset
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => document.getElementById('preview-panel')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Preview
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => runExport('png')}
              disabled={busy}
            >
              {busy ? 'Working…' : 'Download PNG'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => runExport('pdf')}
              disabled={busy}
            >
              Download PDF
            </button>
            <span className="status" role="status" aria-live="polite">
              {status}
            </span>
          </div>

          <div className="save-row">
            <label className="sr-only" htmlFor="save-label">
              Bill label
            </label>
            <input
              id="save-label"
              type="text"
              placeholder="Label this bill (e.g. Van refuel)"
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  store.saveBill(saveLabel)
                  setSaveLabel('')
                }
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => {
                store.saveBill(saveLabel)
                setSaveLabel('')
              }}
            >
              Save bill
            </button>
          </div>

          <section className="panel" id="history-panel" style={{ marginTop: 16 }}>
            <div className="panel__head">
              My Bills
              <span className="panel__hint">{history.length} stored</span>
            </div>
            <div className="panel__body">
              <History
                items={history}
                onLoad={store.loadBill}
                onDelete={store.deleteBill}
              />
            </div>
          </section>
        </div>

        {/* ---------------- Right column: preview ---------------- */}
        <aside className="preview" id="preview-panel">
          <div className="preview__head">
            <span className="preview__title">Live Preview</span>
            <div className="zoom">
              <label htmlFor="zoom-slider">Zoom</label>
              <input
                id="zoom-slider"
                type="range"
                min="40"
                max="140"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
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

          <div className="save-row">
            <label className="sr-only" htmlFor="filename-input">
              File name
            </label>
            <input
              id="filename-input"
              type="text"
              value={draft.filename}
              onChange={(e) => store.setFilename(e.target.value)}
              placeholder="file-name"
            />
            <span className="history__sub">.png / .pdf</span>
          </div>

          <p className="history__sub" style={{ marginTop: 10 }}>
            Font: {template.font.split(',')[0].replace(/'/g, '')} · Width{' '}
            {template.width}px
          </p>
        </aside>
      </div>
    </div>
  )
}
