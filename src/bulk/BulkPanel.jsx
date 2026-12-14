/**
 * Bulk generation panel.
 *
 * UI shape: three quiet steps rather than one dense form.
 *
 *   1. Setup      count, volume range, optional date range — the minimum
 *                 needed to generate. Everything else sits behind "More".
 *   2. Review     an editable grid; volume and date are inputs, the rest is
 *                 derived and shown as such.
 *   3. Output     export the sheet, or render the ZIP.
 *
 * The panel is deliberately self-contained: it owns its own markup and reads
 * nothing from the rest of the app except the render callback.
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import {
  BULK_FIELD_FLAGS,
  DEFAULT_OPTIONS,
  MAX_BILLS,
  PRODUCTS,
  PUMPS,
  validateOptions,
  TEXTURE_MODES,
  MARK_MODES,
  getBulkMarks,
  getBulkTextures,
  addPump,
  updatePump,
  deletePump,
  getAllPumps,
} from './model.js'
import {
  batchTotals,
  checkConsistency,
  generateBills,
  normaliseDate,
  normaliseTime,
  recomputeRow,
  recomputeTotals,
} from './generator.js'

const inr = (n) =>
  `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

const Input = ({ label, hint, error, suffix, ...props }) => (
  <label className={`bk-field${error ? ' bk-field--bad' : ''}`}>
    <span className="bk-field__top">
      <span className="bk-field__label">{label}</span>
      {hint && <span className="bk-field__hint">{hint}</span>}
    </span>
    <span className="bk-field__wrap">
      <input {...props} />
      {suffix && <span className="bk-field__suffix">{suffix}</span>}
    </span>
    {error && <span className="bk-field__err">{error}</span>}
  </label>
)

const Select = ({ label, hint, error, children, ...props }) => (
  <label className={`bk-field${error ? ' bk-field--bad' : ''}`}>
    <span className="bk-field__top">
      <span className="bk-field__label">{label}</span>
      {hint && <span className="bk-field__hint">{hint}</span>}
    </span>
    <span className="bk-field__wrap">
      <select {...props}>{children}</select>
    </span>
    {error && <span className="bk-field__err">{error}</span>}
  </label>
)

/* ------------------------------------------------------------------ */
/* Fuel Station Manager                                                */
/* ------------------------------------------------------------------ */

function FuelStationManager({ pumps, onAdd, onUpdate, onDelete }) {
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    subName: '',
    subAddress: '',
    gstNo: '',
    vatNo: '',
    fipNo: '1',
    ratePetrol: '101.94',
    rateDiesel: '89.42',
    ratePremium: '112.5',
  })

  const handleAdd = () => {
    const newPump = onAdd(formData)
    if (newPump) {
      setFormData({
        name: '',
        address: '',
        subName: '',
        subAddress: '',
        gstNo: '',
        vatNo: '',
        fipNo: '1',
        ratePetrol: '101.94',
        rateDiesel: '89.42',
        ratePremium: '112.5',
      })
    }
  }

  const handleEdit = (pump) => {
    setEditingId(pump.id)
    setFormData({
      name: pump.name,
      address: pump.address,
      subName: pump.subName || '',
      subAddress: pump.subAddress || '',
      gstNo: pump.gstNo || '',
      vatNo: pump.vatNo || '',
      fipNo: pump.fipNo || '1',
      ratePetrol: pump.rates.Petrol.toFixed(2),
      rateDiesel: pump.rates.Diesel.toFixed(2),
      ratePremium: pump.rates.Premium.toFixed(2),
    })
  }

  const handleUpdate = () => {
    if (editingId) {
      onUpdate(editingId, formData)
      setEditingId(null)
      setFormData({
        name: '',
        address: '',
        subName: '',
        subAddress: '',
        gstNo: '',
        vatNo: '',
        fipNo: '1',
        ratePetrol: '101.94',
        rateDiesel: '89.42',
        ratePremium: '112.5',
      })
    }
  }

  const handleCancel = () => {
    setEditingId(null)
    setFormData({
      name: '',
      address: '',
      subName: '',
      subAddress: '',
      gstNo: '',
      vatNo: '',
      fipNo: '1',
      ratePetrol: '101.94',
      rateDiesel: '89.42',
      ratePremium: '112.5',
    })
  }

  const handleDelete = (id) => {
    if (window.confirm('Delete this fuel station?')) {
      onDelete(id)
    }
  }

  return (
    <div className="bk-fuel-stations">
      <div className="bk-fuel-stations__header">
        <span className="bk-flags__label">Fuel Stations</span>
        {editingId === null && (
          <button type="button" className="btn btn--xs" onClick={handleAdd}>
            Add Station
          </button>
        )}
        {editingId !== null && (
          <button type="button" className="btn btn--xs" onClick={handleCancel}>
            Cancel
          </button>
        )}
      </div>

      <div className="bk-fuel-stations__form">
        <Input
          label="Station Name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="e.g., My Fuel Hub"
        />
        <Input
          label="Address"
          value={formData.address}
          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          placeholder="Full address"
        />
        <Input
          label="Sub Name"
          value={formData.subName}
          onChange={(e) => setFormData({ ...formData, subName: e.target.value })}
          placeholder="e.g., Authorised Fuel Station"
        />
        <Input
          label="Sub Address"
          value={formData.subAddress}
          onChange={(e) => setFormData({ ...formData, subAddress: e.target.value })}
          placeholder="e.g., Karnataka · IN"
        />
        <Input
          label="GST No"
          value={formData.gstNo}
          onChange={(e) => setFormData({ ...formData, gstNo: e.target.value })}
          placeholder="e.g., 29ABCDE1234F1Z5"
        />
        <Input
          label="VAT No"
          value={formData.vatNo}
          onChange={(e) => setFormData({ ...formData, vatNo: e.target.value })}
          placeholder="e.g., VAT-9087"
        />
        <Input
          label="FIP No"
          value={formData.fipNo}
          onChange={(e) => setFormData({ ...formData, fipNo: e.target.value })}
          placeholder="1"
        />
        <div className="bk-rate-row">
          <Input
            label="Petrol Rate"
            value={formData.ratePetrol}
            onChange={(e) => setFormData({ ...formData, ratePetrol: e.target.value })}
            type="number"
            step="0.01"
            min="0"
          />
          <Input
            label="Diesel Rate"
            value={formData.rateDiesel}
            onChange={(e) => setFormData({ ...formData, rateDiesel: e.target.value })}
            type="number"
            step="0.01"
            min="0"
          />
          <Input
            label="Premium Rate"
            value={formData.ratePremium}
            onChange={(e) => setFormData({ ...formData, ratePremium: e.target.value })}
            type="number"
            step="0.01"
            min="0"
          />
        </div>

        {editingId === null ? (
          <button type="button" className="btn btn--sm btn--primary" onClick={handleAdd}>
            Add Station
          </button>
        ) : (
          <div className="bk-form-actions">
            <button type="button" className="btn btn--sm btn--primary" onClick={handleUpdate}>
              Save
            </button>
            <button type="button" className="btn btn--sm" onClick={handleCancel}>
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="bk-fuel-stations__list">
        {pumps.map((pump) => (
          <div key={pump.id} className={`bk-fuel-station${editingId === pump.id ? ' editing' : ''}`}>
            <div className="bk-fuel-station__info">
              <strong>{pump.name}</strong>
              <span className="bk-dim">{pump.address}</span>
              <span className="bk-dim">GST: {pump.gstNo} | VAT: {pump.vatNo} | FIP: {pump.fipNo}</span>
              <span className="bk-dim">Rates: Petrol ₹{pump.rates.Petrol} | Diesel ₹{pump.rates.Diesel} | Premium ₹{pump.rates.Premium}</span>
            </div>
            <div className="bk-fuel-station__actions">
              {editingId === pump.id ? (
                <>
                  <button type="button" className="btn btn--xs btn--primary" onClick={handleUpdate}>Save</button>
                  <button type="button" className="btn btn--xs" onClick={handleCancel}>Cancel</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn--xs" onClick={() => handleEdit(pump)}>Edit</button>
                  {pumps.length > 1 && (
                    <button type="button" className="btn btn--xs btn--danger" onClick={() => handleDelete(pump.id)}>Delete</button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Step 1 — setup                                                      */
/* ------------------------------------------------------------------ */

function Setup({ options, setOptions, errors, flags, setFlags, onGenerate, hasRows }) {
  const [more, setMore] = useState(false)
  const set = (patch) => setOptions((o) => ({ ...o, ...patch }))

  const num = (key) => ({
    type: 'number',
    min: '0',
    value: options[key],
    onChange: (e) => set({ [key]: e.target.value === '' ? '' : Number(e.target.value) }),
  })

  return (
    <div className="bk-setup">
      <div className="bk-row">
        <Input
          label="Bills"
          hint={`max ${MAX_BILLS}`}
          type="number"
          min="1"
          max={MAX_BILLS}
          value={options.count}
          error={errors.count}
          onChange={(e) => set({ count: e.target.value === '' ? '' : Number(e.target.value) })}
        />
        <Input label="Volume from" hint="litres" error={errors.volumeMin} {...num('volumeMin')} />
        <Input label="Volume to" hint="litres" error={errors.volumeMax} {...num('volumeMax')} />
        <Select
          label="Pump"
          value={options.pumpMode === 'random' ? '__random' : options.pumpId}
          onChange={(e) => {
            const v = e.target.value
            if (v === '__random') set({ pumpMode: 'random' })
            else set({ pumpMode: 'fixed', pumpId: v })
          }}
        >
          <option value="__random">Random</option>
          {PUMPS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select
          label="Product"
          value={options.productMode === 'random' ? '__random' : options.product}
          onChange={(e) => {
            const v = e.target.value
            if (v === '__random') set({ productMode: 'random' })
            else set({ productMode: 'fixed', product: v })
          }}
        >
          <option value="__random">Random</option>
          {PRODUCTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
      </div>

      <button type="button" className="bk-more" onClick={() => setMore((v) => !v)} aria-expanded={more}>
        <span className={`bk-caret${more ? ' bk-caret--open' : ''}`} aria-hidden="true" />
        {more ? 'Fewer options' : 'More options'}
      </button>

      {more && (
        <div className="bk-moreBody">
          <div className="bk-row">
            <Input
              label="Date from"
              hint="optional"
              type="date"
              value={options.dateFrom}
              error={errors.dateFrom}
              onChange={(e) => set({ dateFrom: e.target.value })}
            />
            <Input
              label="Date to"
              hint="optional"
              type="date"
              value={options.dateTo}
              error={errors.dateTo}
              onChange={(e) => set({ dateTo: e.target.value })}
            />
            <Input
              label="Receipt prefix"
              hint="optional"
              type="text"
              placeholder="NG-"
              value={options.receiptPrefix}
              onChange={(e) => set({ receiptPrefix: e.target.value })}
            />
            <Input
              label="Seed"
              hint="repeat a batch"
              type="text"
              placeholder="random"
              value={options.seed}
              onChange={(e) => set({ seed: e.target.value })}
            />
          </div>

          <div className="bk-row">
            <Select
              label="Texture"
              value={options.textureMode === 'random' ? '__random' : options.textureId}
              onChange={(e) => {
                const v = e.target.value
                if (v === '__random') set({ textureMode: 'random' })
                else set({ textureMode: 'fixed', textureId: v })
              }}
            >
              <option value="__random">Random</option>
              {getBulkTextures().map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Select
              label="Brand Logo"
              value={options.markMode === 'random' ? '__random' : options.markId}
              onChange={(e) => {
                const v = e.target.value
                if (v === '__random') set({ markMode: 'random' })
                else set({ markMode: 'fixed', markId: v })
              }}
            >
              <option value="__random">Random</option>
              {getBulkMarks().map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Fuel Station Management */}
          <FuelStationManager pumps={getAllPumps()} onAdd={addPump} onUpdate={updatePump} onDelete={deletePump} />

          <div className="bk-flags">
            <span className="bk-flags__label">Receipt lines</span>
            {BULK_FIELD_FLAGS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`bk-chip${flags[f.id] ? ' bk-chip--on' : ''}`}
                aria-pressed={Boolean(flags[f.id])}
                onClick={() => setFlags((s) => ({ ...s, [f.id]: !s[f.id] }))}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bk-generate">
        <button type="button" className="btn btn--primary" onClick={onGenerate}>
          {hasRows ? 'Regenerate' : 'Generate'}
        </button>
        <span className="bk-generate__hint">
          Amount = volume × rate, so every receipt stays consistent.
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Step 2 — review grid                                                */
/* ------------------------------------------------------------------ */

function Grid({ rows, onEdit }) {
  const bulkTextures = getBulkTextures()
  const bulkMarks = getBulkMarks()

  return (
    <div className="bk-gridWrap">
      <table className="bk-grid">
        <thead>
          <tr>
            <th className="bk-c">#</th>
            <th>Receipt</th>
            <th>Pump</th>
            <th>Product</th>
            <th>Texture</th>
            <th>Brand</th>
            <th className="bk-r">Volume</th>
            <th className="bk-r">Rate</th>
            <th className="bk-r">Amount</th>
            <th>Date</th>
            <th>Time</th>
            <th>GSTIN</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="bk-c bk-dim">{i + 1}</td>
              <td className="bk-mono">{r.values.receiptNo}</td>
              <td>
                <select
                  className="bk-inline"
                  value={r.pumpId}
                  onChange={(e) => onEdit(i, { pumpId: e.target.value })}
                  aria-label={`Pump for row ${i + 1}`}
                >
                  {PUMPS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className="bk-inline"
                  value={r.product}
                  onChange={(e) => onEdit(i, { product: e.target.value })}
                  aria-label={`Product for row ${i + 1}`}
                >
                  {PRODUCTS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className="bk-inline"
                  value={r.textureId || 'plain'}
                  onChange={(e) => onEdit(i, { textureId: e.target.value })}
                  aria-label={`Texture for row ${i + 1}`}
                >
                  {bulkTextures.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className="bk-inline"
                  value={r.markId || 'indian-oil'}
                  onChange={(e) => onEdit(i, { markId: e.target.value })}
                  aria-label={`Brand logo for row ${i + 1}`}
                >
                  {bulkMarks.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </td>
              <td className="bk-r">
                <input
                  className="bk-inline bk-inline--num"
                  type="number"
                  min="0"
                  step="0.01"
                  value={r.volume}
                  onChange={(e) => onEdit(i, { volume: e.target.value })}
                  aria-label={`Volume for row ${i + 1}`}
                />
              </td>
              <td className="bk-r bk-dim">{r.rate.toFixed(2)}</td>
              <td className="bk-r bk-derived">{r.amount.toFixed(2)}</td>
              <td>
                <input
                  className="bk-inline bk-inline--date"
                  type="text"
                  value={r.values.date}
                  onChange={(e) =>
                    onEdit(i, { values: { date: e.target.value, fccDate: e.target.value } })
                  }
                  onBlur={(e) =>
                    onEdit(i, {
                      values: {
                        date: normaliseDate(e.target.value),
                        fccDate: normaliseDate(e.target.value),
                      },
                    })
                  }
                  placeholder="DD/MM/YY"
                  aria-label={`Date for row ${i + 1}`}
                />
              </td>
              <td>
                <input
                  className="bk-inline bk-inline--time"
                  type="text"
                  value={r.values.time}
                  onChange={(e) =>
                    onEdit(i, { values: { time: e.target.value, fccTime: e.target.value } })
                  }
                  onBlur={(e) =>
                    onEdit(i, {
                      values: {
                        time: normaliseTime(e.target.value),
                        fccTime: normaliseTime(e.target.value),
                      },
                    })
                  }
                  placeholder="HH:MM"
                  aria-label={`Time for row ${i + 1}`}
                />
              </td>
              <td className="bk-mono bk-dim">{r.values.gstNo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

export default function BulkPanel({ onRenderZip, renderTemplate }) {
  const [options, setOptions] = useState({ ...DEFAULT_OPTIONS, count: 10 })
  const [flags, setFlags] = useState(() =>
    Object.fromEntries(BULK_FIELD_FLAGS.map((f) => [f.id, f.defaultChecked])),
  )
  const [rows, setRows] = useState([])
  const [importErrors, setImportErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [message, setMessage] = useState('')
  const fileRef = useRef(null)
  const cancelRef = useRef(false)

  const { errors } = useMemo(() => validateOptions(options), [options])
  const totals = useMemo(() => batchTotals(rows), [rows])
  const problems = useMemo(() => (rows.length ? checkConsistency(rows) : []), [rows])

  const generate = useCallback(() => {
    const { ok, errors: errs } = validateOptions(options)
    if (!ok) {
      setMessage(Object.values(errs)[0])
      return
    }
    const { rows: generated } = generateBills(options, flags)
    setRows(generated)
    setImportErrors([])
    setMessage('')
  }, [options, flags])

  const editRow = useCallback((index, patch) => {
    setRows((prev) => {
      const next = prev.map((r, i) => {
        if (i !== index) return r
        const p = { ...patch }
        if ('volume' in p) p.volume = p.volume === '' ? 0 : Number(p.volume)
        return recomputeRow(r, p)
      })
      return recomputeTotals(next)
    })
  }, [])

  const exportExcel = useCallback(async () => {
    if (!rows.length) return
    setBusy(true)
    try {
      const { exportWorkbook } = await import('./excel.js')
      await exportWorkbook(rows, `my-bills-batch-${rows.length}`)
      setMessage('Spreadsheet downloaded')
    } catch (err) {
      setMessage(err.message || 'Could not write the spreadsheet')
    } finally {
      setBusy(false)
    }
  }, [rows])

  const importExcel = useCallback(async (file) => {
    if (!file) return
    setBusy(true)
    setImportErrors([])
    try {
      const { importWorkbook } = await import('./excel.js')
      const res = await importWorkbook(file)
      if (!res.ok) {
        setImportErrors(res.errors)
        setMessage('')
        return
      }
      setRows(res.rows)
      setMessage('')
    } catch (err) {
      setImportErrors([err.message || 'Could not read that file'])
      setMessage('')
    } finally {
      setBusy(false)
    }
  }, [])

  const renderZip = useCallback(async () => {
    if (!rows.length) return
    setBusy(true)
    cancelRef.current = false
    setProgress({ done: 0, total: rows.length })
    try {
      await onRenderZip(rows, {
        onProgress: (done, total) => setProgress({ done, total }),
        shouldCancel: () => cancelRef.current,
      })
      setMessage(cancelRef.current ? 'Cancelled' : '')
    } catch (err) {
      setMessage(err.message || 'Rendering failed')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }, [rows, onRenderZip])

  const pct = progress ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <section className="panel bk" id="bulk-panel">
      <div className="panel__head">
        Bulk Generate
        <span className="panel__hint">{renderTemplate} template</span>
      </div>

      <div className="panel__body">
        <Setup
          options={options}
          setOptions={setOptions}
          errors={errors}
          flags={flags}
          setFlags={setFlags}
          onGenerate={generate}
          hasRows={rows.length > 0}
        />

        {rows.length === 0 && !importErrors.length && (
          <div className="bk-empty">
            <p>
              Set a count and volume range, then <strong>Generate</strong>.
            </p>
            <p className="bk-empty__sub">
              Already have a sheet?{' '}
              <button type="button" className="bk-link" onClick={() => fileRef.current?.click()}>
                Import Excel
              </button>
            </p>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls"
          className="sr-only"
          aria-label="Import bills spreadsheet"
          onChange={(e) => {
            importExcel(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        {importErrors.length > 0 && (
          <div className="bk-errors">
            <div className="bk-errors__head">
              <strong>Could not import</strong>
              <button
                type="button"
                className="bk-link"
                onClick={() => setImportErrors([])}
                aria-label="Dismiss import errors"
              >
                Dismiss
              </button>
            </div>
            <ul>
              {importErrors.slice(0, 8).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
            {importErrors.length > 8 && <p>…and {importErrors.length - 8} more.</p>}
          </div>
        )}

        {rows.length > 0 && (
          <>
            <div className="bk-bar">
              <div className="bk-bar__stats">
                <span>
                  <strong>{totals.count}</strong> bills
                </span>
                <span className="bk-sep" />
                <span>
                  <strong>{totals.volume.toFixed(2)}</strong> L
                </span>
                <span className="bk-sep" />
                <span>
                  <strong>{inr(totals.amount)}</strong>
                </span>
              </div>

              <div className="bk-bar__actions">
                <button type="button" className="btn btn--sm" onClick={() => fileRef.current?.click()} disabled={busy}>
                  Import
                </button>
                <button type="button" className="btn btn--sm" onClick={exportExcel} disabled={busy}>
                  Export
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={renderZip}
                  disabled={busy || problems.length > 0}
                >
                  {busy && progress ? `Rendering ${pct}%` : 'Download ZIP'}
                </button>
              </div>
            </div>

            {busy && progress && (
              <div className="bk-progress">
                <div className="bk-progress__track">
                  <div className="bk-progress__fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="bk-progress__count">
                  {progress.done}/{progress.total}
                </span>
                <button
                  type="button"
                  className="bk-link"
                  onClick={() => {
                    cancelRef.current = true
                  }}
                >
                  Cancel
                </button>
              </div>
            )}

            {problems.length > 0 && (
              <p className="bk-warn">
                {problems.length} row(s) inconsistent — fix before rendering.
              </p>
            )}

            <Grid rows={rows} onEdit={editRow} />

            <p className="bk-foot">
              <strong>Volume</strong> and <strong>Date</strong> are editable. Changing{' '}
              <strong>Pump</strong> or <strong>Product</strong> updates rate, tax numbers and
              amount.
            </p>
          </>
        )}

        {message && (
          <p className="bk-msg" role="status" aria-live="polite">
            {message}
          </p>
        )}
      </div>
    </section>
  )
}
