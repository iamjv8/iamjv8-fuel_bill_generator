/**
 * Bulk bill generation — data model.
 *
 * Field kinds
 * -----------
 *   constant  Same value on every bill (FIP No, attendant ID)
 *   random    Generated within a range or pattern (receipt no, date, time)
 *   lookup    Resolved from another field's value (pump → GST/rate)
 *   derived   Computed from other fields (amount = volume × rate)
 *
 * The amount is *derived*, never generated: volume is the input, and amount
 * follows from it via the pump's rate. That keeps every receipt internally
 * consistent, which is what makes generated data look real.
 */

import { BRAND_MARKS, PAPER_TEXTURES } from '../config.js'

/* ------------------------------------------------------------------ */
/* Pumps                                                               */
/* ------------------------------------------------------------------ */

/**
 * A pump carries the station-level identity (address, tax numbers) and the
 * per-product rate. Selecting a pump on a row re-resolves every `lookup`
 * field that references it.
 *
 * Rates are per litre in INR. Keeping them here (rather than on the receipt
 * template) means one pump definition serves every template.
 */
export const PUMPS = [
  {
    id: 'northgate',
    name: 'Northgate Fuel Hub',
    address: 'NORTHGATE FUEL HUB, 42 RING ROAD, 560068',
    subName: 'Authorised Fuel Station',
    subAddress: 'Karnataka · IN',
    gstNo: '29ABCDE1234F1Z5',
    cstNo: 'CST-1102',
    lstNo: 'LST-4410',
    vatNo: 'VAT-9087',
    fipNo: '1',
    rates: { Petrol: 101.94, Diesel: 89.42, Premium: 112.5 },
  },
  {
    id: 'ring-road',
    name: 'Ring Road Service Station',
    address: 'RING ROAD SERVICE STATION, PLOT 18, 560095',
    subName: 'Petrol & Diesel',
    subAddress: 'Karnataka · IN',
    gstNo: '29PQRSX5678G1Z2',
    cstNo: 'CST-2277',
    lstNo: 'LST-3388',
    vatNo: 'VAT-5544',
    fipNo: '2',
    rates: { Petrol: 102.31, Diesel: 89.87, Premium: 113.02 },
  },
  {
    id: 'highway',
    name: 'Highway Plaza Fuels',
    address: 'HIGHWAY PLAZA FUELS, NH-44, 562123',
    subName: 'Highway Services',
    subAddress: 'Karnataka · IN',
    gstNo: '29LMNOP9012H1Z8',
    cstNo: 'CST-8811',
    lstNo: 'LST-9900',
    vatNo: 'VAT-1122',
    fipNo: '3',
    rates: { Petrol: 103.15, Diesel: 90.4, Premium: 114.2 },
  },
  {
    id: 'city-centre',
    name: 'City Centre Filling Point',
    address: 'CITY CENTRE FILLING POINT, MG ROAD, 560001',
    subName: 'City Centre',
    subAddress: 'Karnataka · IN',
    gstNo: '29WXYZC3456J1Z4',
    cstNo: 'CST-6655',
    lstNo: 'LST-7744',
    vatNo: 'VAT-3311',
    fipNo: '4',
    rates: { Petrol: 100.88, Diesel: 88.95, Premium: 111.6 },
  },
]

export const PRODUCTS = ['Petrol', 'Diesel', 'Premium']

export const getPump = (id) => PUMPS.find((p) => p.id === id) || PUMPS[0]

/** Rate for a pump/product pair, falling back to that pump's Petrol rate. */
export const rateFor = (pumpId, product) => {
  const pump = getPump(pumpId)
  return pump.rates[product] ?? pump.rates.Petrol
}

/* ------------------------------------------------------------------ */
/* Fuel Station Management (CRUD)                                     */
/* ------------------------------------------------------------------ */

/**
 * Generate a unique ID for a new pump.
 */
const generatePumpId = (name) => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  let id = base
  let counter = 1
  while (PUMPS.some((p) => p.id === id)) {
    id = `${base}-${counter}`
    counter += 1
  }
  return id
}

/**
 * Add a new fuel station (pump).
 * Returns the new pump object.
 */
export const addPump = (pumpData) => {
  const newPump = {
    id: generatePumpId(pumpData.name),
    name: pumpData.name,
    address: pumpData.address,
    subName: pumpData.subName || '',
    subAddress: pumpData.subAddress || '',
    gstNo: pumpData.gstNo || '',
    cstNo: '',
    lstNo: '',
    vatNo: pumpData.vatNo || '',
    fipNo: pumpData.fipNo || '1',
    rates: pumpData.rates || { Petrol: 101.94, Diesel: 89.42, Premium: 112.5 },
  }
  PUMPS.push(newPump)
  return newPump
}

/**
 * Update an existing fuel station (pump).
 * Returns the updated pump object or null if not found.
 */
export const updatePump = (id, pumpData) => {
  const index = PUMPS.findIndex((p) => p.id === id)
  if (index === -1) return null
  const updated = { ...PUMPS[index], ...pumpData, id: PUMPS[index].id } // preserve id
  PUMPS[index] = updated
  return updated
}

/**
 * Delete a fuel station (pump).
 * Returns true if deleted, false if not found.
 * Prevents deletion if only one pump remains.
 */
export const deletePump = (id) => {
  if (PUMPS.length <= 1) return false // Prevent deleting all pumps
  const index = PUMPS.findIndex((p) => p.id === id)
  if (index === -1) return false
  PUMPS.splice(index, 1)
  return true
}

/**
 * Get all pumps for UI dropdowns/lists.
 */
export const getAllPumps = () => PUMPS

/* ------------------------------------------------------------------ */
/* Generation options                                                  */
/* ------------------------------------------------------------------ */

export const MAX_BILLS = 50

export const DEFAULT_OPTIONS = {
  count: 10,
  volumeMin: 1.0,
  volumeMax: 40.0,
  pumpMode: 'random', // 'random' | 'fixed'
  pumpId: PUMPS[0].id,
  productMode: 'random', // 'random' | 'fixed'
  product: 'Petrol',
  dateFrom: '',
  dateTo: '',
  receiptPrefix: '',
  seed: '',
  textureMode: 'random', // 'random' | 'fixed'
  textureId: 'plain',
  markMode: 'random', // 'random' | 'fixed'
  markId: 'indian-oil',
}

/**
 * Optional-field toggles applied to every generated bill. GST is on by
 * default because it is the field most tied to the pump lookup.
 */
export const BULK_FIELD_FLAGS = [
  { id: 'showGst', name: 'GSTIN', defaultChecked: true },
  { id: 'showCst', name: 'CST No', defaultChecked: true },
  { id: 'showLst', name: 'LST No', defaultChecked: true },
  { id: 'showVat', name: 'VAT No', defaultChecked: true },
]

/**
 * Randomization options for bulk generation.
 * - 'fixed': use the single value from options
 * - 'random': pick randomly for each row
 */
export const TEXTURE_MODES = [
  { id: 'fixed', name: 'Fixed' },
  { id: 'random', name: 'Random' },
]

export const MARK_MODES = [
  { id: 'fixed', name: 'Fixed' },
  { id: 'random', name: 'Random' },
]

/**
 * Get available brand marks for bulk generation (only fuel brands, no abstract marks).
 * Excludes 'none' from random selection but keeps it available in fixed mode.
 */
export const getBulkMarks = () =>
  BRAND_MARKS.filter((m) => m.id !== 'none' && m.file)

/**
 * Get available paper textures for bulk generation.
 */
export const getBulkTextures = () => PAPER_TEXTURES

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

/**
 * Validate generator options. Returns `{ ok, errors }` where `errors` is a
 * map of field → message, so the UI can show each problem inline.
 */
export const validateOptions = (o) => {
  const errors = {}

  const count = Number(o.count)
  if (!Number.isFinite(count) || count < 1) {
    errors.count = 'Generate at least 1 bill'
  } else if (count > MAX_BILLS) {
    errors.count = `Maximum ${MAX_BILLS} bills per batch`
  } else if (!Number.isInteger(count)) {
    errors.count = 'Bill count must be a whole number'
  }

  const vmin = Number(o.volumeMin)
  const vmax = Number(o.volumeMax)

  if (!Number.isFinite(vmin) || vmin <= 0) {
    errors.volumeMin = 'Minimum volume must be greater than 0'
  }
  if (!Number.isFinite(vmax) || vmax <= 0) {
    errors.volumeMax = 'Maximum volume must be greater than 0'
  }
  if (!errors.volumeMin && !errors.volumeMax && vmin > vmax) {
    errors.volumeMax = 'Maximum must be at least the minimum'
  }
  if (!errors.volumeMin && vmin > 9999) {
    errors.volumeMin = 'Volume looks too large (max 9999 L)'
  }
  if (!errors.volumeMax && vmax > 9999) {
    errors.volumeMax = 'Volume looks too large (max 9999 L)'
  }

  if (o.dateFrom && o.dateTo && o.dateFrom > o.dateTo) {
    errors.dateTo = 'End date must be on or after the start date'
  }

  if (o.pumpMode === 'fixed' && !getPump(o.pumpId)) {
    errors.pumpId = 'Choose a pump'
  }
  if (o.productMode === 'fixed' && !PRODUCTS.includes(o.product)) {
    errors.product = 'Choose a product'
  }
  if (o.textureMode === 'fixed' && !getBulkTextures().find((t) => t.id === o.textureId)) {
    errors.textureId = 'Choose a texture'
  }
  if (o.markMode === 'fixed' && !getBulkMarks().find((m) => m.id === o.markId)) {
    errors.markId = 'Choose a mark'
  }

  return { ok: Object.keys(errors).length === 0, errors }
}
