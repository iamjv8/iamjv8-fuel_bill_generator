/**
 * App configuration: templates, textures, brand marks and the field schema.
 *
 * The reference site drives both its form and its receipt from one field
 * configuration per template. "My Bills" keeps that single-source-of-truth
 * idea, but models each template explicitly instead of by convention over
 * filenames, and uses original brand assets rather than third-party marks.
 */

export const APP_NAME = 'My Bills'
export const APP_TAGLINE = 'Create clean, printable fuel receipts in seconds.'

/* Paper textures live in their own module; re-exported here so callers have a
   single import surface. */
export {
  PAPER_TEXTURES,
  textureChipStyle,
  textureImage,
  textureSurfaceStyle,
} from './paper.js'

/* ------------------------------------------------------------------ */
/* Brand marks                                                         */
/* ------------------------------------------------------------------ */

/**
 * Marks may be either:
 *  - `svg`:   inline original SVG markup (built-in abstract marks), or
 *  - `file`:  a path under /public bundled with the app, or
 *  - `dataUrl`: a user upload held in localStorage.
 *
 * Bundled fuel-company marks are third-party trademarks sourced by the site
 * owner; they are included here at the owner's direction. Users can still add
 * their own via the uploader, and built-ins can be disabled by emptying
 * `BRAND_MARKS`.
 */
export const BRAND_MARKS = [
  {
    id: 'indian-oil',
    name: 'Indian Oil',
    file: '/logos/Indian_Oil_Logo.svg',
  },
  {
    id: 'hp',
    name: 'HP',
    file: '/logos/Hindustan_Petroleum_logo.svg',
  },
  {
    id: 'bharat-petroleum',
    name: 'Bharat Petroleum',
    file: '/logos/Bharat_Petroleum_logo.svg',
  },
  {
    id: 'orbital',
    name: 'Orbital',
    svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Orbital">
      <circle cx="60" cy="60" r="52" fill="none" stroke="#0b3d91" stroke-width="7"/>
      <circle cx="60" cy="60" r="40" fill="none" stroke="#f2a01d" stroke-width="3" stroke-dasharray="6 5"/>
      <path d="M60 32c10 10 10 30 0 40-10-10-10-30 0-40z" fill="#0b3d91"/>
      <circle cx="60" cy="60" r="8" fill="#f2a01d"/>
    </svg>`,
  },
  {
    id: 'hexa',
    name: 'Hexa',
    svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Hexa">
      <path d="M60 12 104 36v48L60 108 16 84V36z" fill="none" stroke="#065f46" stroke-width="7"/>
      <path d="M60 34 86 48v28L60 90 34 76V48z" fill="#84cc16" opacity=".85"/>
      <path d="M52 52h16v16H52z" fill="#065f46"/>
    </svg>`,
  },
  {
    id: 'prism',
    name: 'Prism',
    svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prism">
      <path d="M60 14 108 96H12z" fill="none" stroke="#7c2d12" stroke-width="7" stroke-linejoin="round"/>
      <path d="M60 46 84 88H36z" fill="#fb923c"/>
      <circle cx="60" cy="30" r="6" fill="#7c2d12"/>
    </svg>`,
  },
  {
    id: 'drop',
    name: 'Drop',
    svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Drop">
      <path d="M60 14c22 26 34 44 34 60a34 34 0 0 1-68 0c0-16 12-34 34-60z" fill="none" stroke="#0e7490" stroke-width="7"/>
      <path d="M60 52c11 14 17 23 17 30a17 17 0 0 1-34 0c0-7 6-16 17-30z" fill="#22d3ee"/>
    </svg>`,
  },
  {
    id: 'none',
    name: 'No mark',
    svg: '',
  },
]

/**
 * Upload constraints. A logo is stored inline as a data URL, so it counts
 * against the ~5 MB localStorage budget; 512 KB of source image is a
 * comfortable ceiling for a receipt mark.
 */
export const UPLOAD_LIMITS = {
  maxBytes: 512 * 1024,
  accept: 'image/png,image/jpeg,image/webp,image/svg+xml',
  types: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
}

/** Marks available for a draft = built-ins + this browser's uploads. */
export const marksFor = (uploads = []) => [
  ...BRAND_MARKS.slice(0, -1), // built-ins, excluding the "none" sentinel
  ...uploads,
  BRAND_MARKS[BRAND_MARKS.length - 1], // "No mark" always last
]

export const findMark = (id, uploads = []) =>
  marksFor(uploads).find((m) => m.id === id) || null

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

/**
 * Every template declares:
 *  - `optionalFields`: toggleable receipt lines (checkbox driven)
 *  - `fields`: the data-entry schema, also the receipt's data slots
 *  - `groups`: which receipt block each field renders into
 */
export const TEMPLATES = [
  {
    id: 'classic',
    index: 0,
    name: 'Classic',
    blurb: 'Centred monospace slip with a zig-zag edge.',
    width: 260,
    font: "'Receipt Mono', 'Courier New', monospace",
    accent: '#111827',
    paperDefault: 'linen',
    markDefault: 'indian-oil',
    optionalFields: [
      { id: 'showGst', name: 'GSTIN', defaultChecked: false },
      { id: 'showCst', name: 'CST No', defaultChecked: true },
      { id: 'showLst', name: 'LST No', defaultChecked: true },
      { id: 'showVat', name: 'VAT No', defaultChecked: true },
    ],
    fields: [
      { id: 'address', name: 'Address', default: 'NORTHGATE FUEL HUB, 42 RING ROAD, 560068', full: true },
      { id: 'receiptNo', name: 'Receipt No', default: '0000000000' },
      { id: 'localId', name: 'Local ID', default: '0000000000' },
      { id: 'fipNo', name: 'FIP No', default: '1' },
      { id: 'nozzleNo', name: 'Nozzle No', default: '1' },
      { id: 'product', name: 'Product', default: 'Petrol' },
      { id: 'presetType', name: 'Preset Type', default: 'Amount' },
      { id: 'rate', name: 'Rate', default: '101.94' },
      { id: 'volume', name: 'Volume', default: '0001.96' },
      { id: 'amount', name: 'Amount', default: '200.006' },
      { id: 'atot', name: 'Atot', default: '0000000000.000' },
      { id: 'vtot', name: 'Vtot', default: '0000000000.000' },
      { id: 'vehicleNo', name: 'Vehicle No', default: 'Not Entered' },
      { id: 'mobileNo', name: 'Mobile No', default: 'Not Entered' },
      { id: 'date', name: 'Date', default: '00/00/00' },
      { id: 'time', name: 'Time', default: '10:00' },
      { id: 'cstNo', name: 'CST No', default: '', optionalKey: 'showCst' },
      { id: 'lstNo', name: 'LST No', default: '', optionalKey: 'showLst' },
      { id: 'vatNo', name: 'VAT No', default: '', optionalKey: 'showVat' },
      { id: 'gstNo', name: 'GSTIN', default: '', optionalKey: 'showGst' },
      { id: 'attendantId', name: 'Attendant ID', default: 'Not Available' },
      { id: 'fccDate', name: 'FCC Date', default: 'Not Available' },
      { id: 'fccTime', name: 'FCC Time', default: 'Not Available' },
    ],
  },
  {
    id: 'invoice',
    index: 1,
    name: 'Invoice',
    blurb: 'Tax-invoice table layout with dotted rules.',
    width: 360,
    font: "'Receipt Dot', 'Courier New', monospace",
    accent: '#1e3a8a',
    paperDefault: 'plain',
    markDefault: 'hp',
    optionalFields: [
      { id: 'showGst', name: 'GSTIN', defaultChecked: true },
      { id: 'showCst', name: 'CST No', defaultChecked: false },
      { id: 'showLst', name: 'LST No', defaultChecked: false },
      { id: 'showVat', name: 'VAT No', defaultChecked: false },
    ],
    fields: [
      { id: 'name', name: 'Outlet Name', default: 'NORTHGATE FUEL HUB' },
      { id: 'subName', name: 'Sub Name', default: 'Authorised Fuel Station' },
      { id: 'address', name: 'Address', default: '42 Ring Road, Bengaluru 560068', full: true },
      { id: 'gstNo', name: 'GSTIN', default: '29ABCDE1234F1Z5', optionalKey: 'showGst' },
      { id: 'cstNo', name: 'CST No', default: '', optionalKey: 'showCst' },
      { id: 'lstNo', name: 'LST No', default: '', optionalKey: 'showLst' },
      { id: 'vatNo', name: 'VAT No', default: '', optionalKey: 'showVat' },
      { id: 'billNo', name: 'Bill No', default: 'INV-000123' },
      { id: 'customerName', name: 'Customer Name', default: 'Walk-in Customer' },
      { id: 'product', name: 'Item Name', default: 'Petrol' },
      { id: 'volume', name: 'Qty (L)', default: '1.96' },
      { id: 'rate', name: 'Price', default: '101.94' },
      { id: 'amount', name: 'Amount', default: '200.01' },
      { id: 'date', name: 'Date', default: '00/00/00' },
      { id: 'time', name: 'Time', default: '10:00' },
    ],
  },
  {
    id: 'terminal',
    name: 'Terminal',
    index: 2,
    blurb: 'Dense card-terminal style with batch details.',
    width: 260,
    font: "'Receipt Sans', 'Helvetica Neue', Arial, sans-serif",
    accent: '#111827',
    paperDefault: 'aged',
    markDefault: 'bharat-petroleum',
    optionalFields: [
      { id: 'showGst', name: 'GSTIN', defaultChecked: true },
      { id: 'showCst', name: 'CST No', defaultChecked: true },
      { id: 'showLst', name: 'LST No', defaultChecked: false },
      { id: 'showVat', name: 'VAT No', defaultChecked: true },
    ],
    fields: [
      { id: 'name', name: 'Outlet Name', default: 'NORTHGATE FUEL HUB' },
      { id: 'address', name: 'Address', default: '42 Ring Road, Bengaluru 560068' },
      { id: 'subAddress', name: 'Sub Address', default: 'Karnataka · IN' },
      { id: 'attendantName', name: 'Attendant Name', default: 'R. KUMAR' },
      { id: 'date', name: 'Date', default: '00/00/00' },
      { id: 'time', name: 'Time', default: '10:00' },
      { id: 'mid', name: 'MID', default: '12345678' },
      { id: 'tid', name: 'TID', default: '87654321' },
      { id: 'batchNo', name: 'Batch No', default: '000123' },
      { id: 'invoiceNo', name: 'Invoice No', default: '000456' },
      { id: 'gstNo', name: 'GSTIN', default: '29ABCDE1234F1Z5', optionalKey: 'showGst' },
      { id: 'cstNo', name: 'CST No', default: 'CST-7781', optionalKey: 'showCst' },
      { id: 'lstNo', name: 'LST No', default: '', optionalKey: 'showLst' },
      { id: 'vatNo', name: 'VAT No', default: 'VAT-2291', optionalKey: 'showVat' },
      { id: 'product', name: 'Product', default: 'Petrol' },
      { id: 'volume', name: 'Volume', default: '1.960' },
      { id: 'rate', name: 'Rate', default: '101.94' },
      { id: 'amount', name: 'Amount', default: '200.01' },
      { id: 'cardType', name: 'Card Type', default: 'VISA CREDIT' },
      { id: 'expDate', name: 'Expiry Date', default: '12/29' },
      { id: 'txnType', name: 'Txn Type', default: 'SALE' },
      { id: 'apprCode', name: 'Approval Code', default: 'A1B2C3' },
      { id: 'rrn', name: 'RRN', default: '000011223344' },
      { id: 'tc', name: 'TC', default: '00' },
      { id: 'tsi', name: 'TSI', default: '0000' },
      { id: 'atc', name: 'ATC', default: '0000' },
      { id: 'tvr', name: 'TVR', default: '8000000000' },
    ],
  },
]

export const getTemplate = (id) =>
  TEMPLATES.find((t) => t.id === id) || TEMPLATES[0]

/** Receipt lines for a field list, split into display groups. */
export const LINE_GROUPS = {
  classic: [
    ['receiptNo', 'localId', 'fipNo', 'nozzleNo', 'product'],
    ['presetType', 'rate', 'volume', 'amount', 'atot', 'vtot'],
    ['vehicleNo', 'mobileNo'],
    ['date', 'time'],
    ['gstNo', 'cstNo', 'lstNo', 'vatNo', 'attendantId', 'fccDate', 'fccTime'],
  ],
}

export const STORAGE_KEY = 'my-bills/v1/state'
export const HISTORY_KEY = 'my-bills/v1/history'
/** User-supplied pump logos, stored as data URLs. Kept separate from the
 *  draft so clearing a draft never destroys the user's logo library. */
export const UPLOADS_KEY = 'my-bills/v1/logos'

/* ------------------------------------------------------------------ */
/* Seeded demo bills                                                   */
/* ------------------------------------------------------------------ */

export const SEED_BILLS = [
  {
    id: 'seed-1',
    label: 'Morning diesel — fleet van',
    createdAt: '2026-12-01T08:12:00.000Z',
    templateId: 'classic',
    texture: 'linen',
    mark: 'orbital',
    values: {
      address: 'NORTHGATE FUEL HUB, 42 RING ROAD, 560068',
      receiptNo: '0004821397',
      localId: '0004821397',
      fipNo: '1',
      nozzleNo: '4',
      product: 'Diesel',
      presetType: 'Volume',
      rate: '89.42',
      volume: '0032.00',
      amount: '2861.440',
      atot: '0000002861.440',
      vtot: '0000000032.000',
      vehicleNo: 'KA01AB4577',
      mobileNo: 'Not Entered',
      date: '01/12/26',
      time: '08:12',
      cstNo: 'CST-1102',
      lstNo: 'LST-4410',
      vatNo: 'VAT-9087',
      gstNo: '29ABCDE1234F1Z5',
      attendantId: 'ATT-22',
      fccDate: '01/12/26',
      fccTime: '08:11',
    },
    options: { showGst: true, showCst: true, showLst: true, showVat: true },
  },
  {
    id: 'seed-2',
    label: 'Petrol top-up — personal car',
    createdAt: '2026-12-03T18:41:00.000Z',
    templateId: 'invoice',
    texture: 'plain',
    mark: 'hexa',
    values: {
      name: 'NORTHGATE FUEL HUB',
      subName: 'Authorised Fuel Station',
      address: '42 Ring Road, Bengaluru 560068',
      gstNo: '29ABCDE1234F1Z5',
      billNo: 'INV-000918',
      customerName: 'A. Sharma',
      product: 'Petrol',
      volume: '20.00',
      rate: '101.94',
      amount: '2038.80',
      date: '03/12/26',
      time: '18:41',
    },
    options: { showGst: true, showCst: false, showLst: false, showVat: false },
  },
  {
    id: 'seed-3',
    label: 'Card sale — highway stop',
    createdAt: '2026-12-05T13:05:00.000Z',
    templateId: 'terminal',
    texture: 'aged',
    mark: 'prism',
    values: {
      name: 'NORTHGATE FUEL HUB',
      address: '42 Ring Road, Bengaluru 560068',
      subAddress: 'Karnataka · IN',
      attendantName: 'R. KUMAR',
      date: '05/12/26',
      time: '13:05',
      mid: '12345678',
      tid: '87654321',
      batchNo: '000241',
      invoiceNo: '000982',
      gstNo: '29ABCDE1234F1Z5',
      cstNo: 'CST-7781',
      vatNo: 'VAT-2291',
      product: 'Petrol',
      volume: '1.960',
      rate: '101.94',
      amount: '200.01',
      cardType: 'VISA CREDIT',
      expDate: '12/29',
      txnType: 'SALE',
      apprCode: 'A1B2C3',
      rrn: '000011223344',
      tc: '00',
      tsi: '0000',
      atc: '0000',
      tvr: '8000000000',
    },
    options: { showGst: true, showCst: true, showLst: false, showVat: true },
  },
]
