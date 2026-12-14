/**
 * Bulk bill generator.
 *
 * Precedence is **volume first**: the user supplies a volume range, and the
 * amount is derived from it via the pump's per-litre rate. This keeps every
 * receipt internally consistent (amount === volume × rate), which is what
 * makes generated data read as real rather than arbitrary.
 *
 *   volume    = random(minL, maxL) at 2dp
 *   rate      = pump.rates[product]
 *   amount    = round(volume × rate, 2)
 *   atot/vtot = running totals
 *
 * Randomness is seedable so a batch can be reproduced exactly — useful for
 * tests and for regenerating the same set after an accidental reload.
 */

import {
  BULK_FIELD_FLAGS,
  DEFAULT_OPTIONS,
  MAX_BILLS,
  PRODUCTS,
  PUMPS,
  getPump,
  rateFor,
  getBulkMarks,
  getBulkTextures,
} from './model.js'

/* ------------------------------------------------------------------ */
/* Seeded RNG                                                          */
/* ------------------------------------------------------------------ */

/** Hash a string to a 32-bit integer seed (FNV-1a). */
const hashSeed = (str) => {
  let h = 0x811c9dc5
  const s = String(str)
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * Mulberry32 — small, fast, good enough distribution for demo data and
 * deterministic for a given seed.
 */
const makeRng = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const randInt = (rng, min, max) => Math.floor(rng() * (max - min + 1)) + min
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)]

/** Round to n decimals without float drift (0.1+0.2 style errors). */
const round = (n, dp = 2) => {
  const f = 10 ** dp
  return Math.round((n + Number.EPSILON) * f) / f
}

/* ------------------------------------------------------------------ */
/* Value formatting helpers                                            */
/* ------------------------------------------------------------------ */

/**
 * Receipt numerals are zero-padded to a fixed width, matching the thermal
 * style the templates already render (`0001.96`, `0000000000.000`).
 */
const pad = (value, intWidth, decWidth) => {
  const s = Number(value).toFixed(decWidth)
  const [i, d] = s.split('.')
  return `${i.padStart(intWidth, '0')}.${d}`
}

const formatDate = (d) => {
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yy = String(d.getFullYear()).slice(-2)
  return `${dd}/${mm}/${yy}`
}

const formatTime = (d) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

/* ------------------------------------------------------------------ */
/* Row generation                                                      */
/* ------------------------------------------------------------------ */

/**
 * Generate one bill row.
 *
 * @param {object} o      Options from the bulk panel
 * @param {Function} rng  Seeded random source
 * @param {number} index  Row position (0-based), used for receipt numbering
 */
const generateRow = (o, rng, index) => {
  const pump = o.pumpMode === 'fixed' ? getPump(o.pumpId) : pick(rng, PUMPS)
  const product = o.productMode === 'fixed' ? o.product : pick(rng, PRODUCTS)

  // Randomly pick texture and mark per row if mode is 'random'
  const bulkTextures = getBulkTextures()
  const bulkMarks = getBulkMarks()
  const texture = o.textureMode === 'random' ? pick(rng, bulkTextures) : bulkTextures.find((t) => t.id === o.textureId) || bulkTextures[0]
  const mark = o.markMode === 'random' ? pick(rng, bulkMarks) : bulkMarks.find((m) => m.id === o.markId) || bulkMarks[0]

  const vmin = Math.min(Number(o.volumeMin), Number(o.volumeMax))
  const vmax = Math.max(Number(o.volumeMin), Number(o.volumeMax))
  const volume = round(vmin + rng() * (vmax - vmin), 2)

  const rate = rateFor(pump.id, product)
  // The single source of truth for the amount.
  const amount = round(volume * rate, 2)

  // Date: honour whatever part of the range the user supplied. A single
  // bound is treated as "from here on" / "up to here" rather than being
  // silently ignored, which previously produced dates outside the range the
  // user had typed.
  let when
  const hasFrom = Boolean(o.dateFrom)
  const hasTo = Boolean(o.dateTo)
  if (hasFrom || hasTo) {
    const from = hasFrom
      ? new Date(`${o.dateFrom}T00:00:00`).getTime()
      : new Date(`${o.dateTo}T00:00:00`).getTime()
    const to = hasTo
      ? new Date(`${o.dateTo}T23:59:59`).getTime()
      : new Date(`${o.dateFrom}T23:59:59`).getTime()
    const lo = Math.min(from, to)
    const hi = Math.max(from, to)
    when = new Date(lo + rng() * Math.max(0, hi - lo))
  } else {
    when = new Date()
    when.setDate(when.getDate() - Math.floor(rng() * 30))
    when.setHours(randInt(rng, 6, 21), randInt(rng, 0, 59), 0, 0)
  }

  const receiptNo = `${o.receiptPrefix || ''}${String(1000000000 + index * randInt(rng, 1, 9) + randInt(rng, 1000, 9999)).slice(-10)}`

  return {
    id: `bulk-${Date.now()}-${index}`,
    pumpId: pump.id,
    product,
    volume,
    rate,
    amount,
    textureId: texture.id,
    markId: mark.id,
    // Display-ready values, matching the receipt templates.
    values: {
      address: pump.address,
      name: pump.name,
      subName: pump.subName,
      subAddress: pump.subAddress,
      receiptNo,
      localId: receiptNo,
      fipNo: pump.fipNo,
      nozzleNo: String(randInt(rng, 1, 6)),
      product,
      presetType: rng() > 0.5 ? 'Amount' : 'Volume',
      rate: rate.toFixed(2),
      volume: pad(volume, 4, 2),
      amount: amount.toFixed(2),
      // Vehicle and Mobile default to "Not Entered"
      vehicleNo: 'Not Entered',
      mobileNo: 'Not Entered',
      date: formatDate(when),
      time: formatTime(when),
      gstNo: pump.gstNo,
      // CST and LST kept blank
      cstNo: '',
      lstNo: '',
      // VAT aligned with pump (like GST)
      vatNo: pump.vatNo,
      attendantId: `ATT-${randInt(rng, 10, 99)}`,
      fccDate: formatDate(when),
      fccTime: formatTime(when),
      billNo: `INV-${String(100000 + index).slice(-6)}`,
      customerName: rng() > 0.5 ? 'Walk-in Customer' : `Customer ${index + 1}`,
    },
  }
}

/**
 * Generate a batch of bills.
 *
 * Returns rows plus the running totals, which are applied after generation
 * because they depend on the whole set.
 */
export const generateBills = (options = {}, fieldFlags = {}) => {
  const o = { ...DEFAULT_OPTIONS, ...options }
  const count = Math.min(Math.max(1, Math.floor(Number(o.count) || 1)), MAX_BILLS)

  // A seed makes a batch reproducible; without one each run differs.
  const seedStr = o.seed || `${Date.now()}-${Math.random()}`
  const rng = makeRng(hashSeed(seedStr))

  const rows = []
  for (let i = 0; i < count; i += 1) {
    rows.push(generateRow(o, rng, i))
  }

  // Running totals across the batch.
  let atot = 0
  let vtot = 0
  rows.forEach((r) => {
    atot = round(atot + r.amount, 3)
    vtot = round(vtot + r.volume, 3)
    r.values.atot = pad(atot, 10, 3)
    r.values.vtot = pad(vtot, 10, 3)
  })

  const flags = {}
  BULK_FIELD_FLAGS.forEach((f) => {
    flags[f.id] = fieldFlags[f.id] ?? f.defaultChecked
  })

  return { rows, options: { ...o, count }, flags, seed: seedStr }
}

/* ------------------------------------------------------------------ */
/* Recomputation                                                       */
/* ------------------------------------------------------------------ */

/**
 * Recompute a row after the user edits it.
 *
 * Editing volume recalculates amount; editing the pump re-resolves every
 * lookup field (GST/CST/LST/VAT, address) *and* recalculates the amount
 * because the rate changes with the pump.
 */
/** Normalise a user-typed date to DD/MM/YY, or return the input unchanged. */
export const normaliseDate = (input) => {
  const s = String(input || '').trim()
  if (!s) return ''
  // Already DD/MM/YY or DD/MM/YYYY
  const m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(s)
  if (m) {
    const [, d, mo, y] = m
    const yy = y.length === 4 ? y.slice(-2) : y
    return `${d.padStart(2, '0')}/${mo.padStart(2, '0')}/${yy.padStart(2, '0')}`
  }
  // ISO YYYY-MM-DD
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (iso) {
    const [, y, mo, d] = iso
    return `${d.padStart(2, '0')}/${mo.padStart(2, '0')}/${y.slice(-2)}`
  }
  return s
}

/** Normalise a user-typed time to HH:MM, or return the input unchanged. */
export const normaliseTime = (input) => {
  const s = String(input || '').trim()
  if (!s) return ''
  const m = /^(\d{1,2})[:.]?(\d{2})?$/.exec(s)
  if (!m) return s
  const h = Math.min(23, Math.max(0, Number(m[1])))
  const min = Math.min(59, Math.max(0, Number(m[2] || 0)))
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export const recomputeRow = (row, patch) => {
  const next = { ...row, ...patch }

  const pump = getPump(next.pumpId)
  const rate = rateFor(next.pumpId, next.product)

  const volume = round(
    Math.max(0, Number(next.volume) || 0),
    2,
  )
  const amount = round(volume * rate, 2)

  next.volume = volume
  next.rate = rate
  next.amount = amount

  next.values = {
    ...row.values,
    ...(patch.values || {}),
    // Pump-derived fields always win, so a stale GST can't survive a pump change.
    address: pump.address,
    name: pump.name,
    subName: pump.subName,
    subAddress: pump.subAddress,
    gstNo: pump.gstNo,
    // CST and LST kept blank
    cstNo: '',
    lstNo: '',
    // VAT aligned with pump (like GST)
    vatNo: pump.vatNo,
    fipNo: pump.fipNo,
    product: next.product,
    rate: rate.toFixed(2),
    volume: pad(volume, 4, 2),
    amount: amount.toFixed(2),
  }

  // Preserve textureId and markId if they were in the patch
  if (patch.textureId) next.textureId = patch.textureId
  if (patch.markId) next.markId = patch.markId

  return next
}

/** Recompute running totals after any per-row edits. */
export const recomputeTotals = (rows) => {
  let atot = 0
  let vtot = 0
  return rows.map((r) => {
    atot = round(atot + r.amount, 3)
    vtot = round(vtot + r.volume, 3)
    return {
      ...r,
      values: { ...r.values, atot: pad(atot, 10, 3), vtot: pad(vtot, 10, 3) },
    }
  })
}

/* ------------------------------------------------------------------ */
/* Invariants                                                          */
/* ------------------------------------------------------------------ */

/**
 * Check a batch for arithmetic consistency. Used by tests and by the UI to
 * warn before export if a row was edited into an inconsistent state.
 */
export const checkConsistency = (rows, tolerance = 0.01) => {
  const problems = []
  rows.forEach((r, i) => {
    const expected = round(r.volume * rateFor(r.pumpId, r.product), 2)
    if (Math.abs(expected - r.amount) > tolerance) {
      problems.push({
        index: i,
        field: 'amount',
        message: `Row ${i + 1}: amount ₹${r.amount} ≠ volume × rate (₹${expected})`,
      })
    }
    if (r.volume <= 0) {
      problems.push({ index: i, field: 'volume', message: `Row ${i + 1}: volume must be > 0` })
    }
  })
  return problems
}

export const batchTotals = (rows) => ({
  count: rows.length,
  volume: round(rows.reduce((s, r) => s + r.volume, 0), 2),
  amount: round(rows.reduce((s, r) => s + r.amount, 0), 2),
})
