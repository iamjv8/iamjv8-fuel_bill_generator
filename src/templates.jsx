/**
 * The three receipt layouts.
 *
 * Each template receives the normalised draft (`values`, `options`), the
 * resolved paper texture and brand mark, and renders a pure presentational
 * receipt. Templates are intentionally side-effect free so the exact same
 * markup can be captured for PNG/PDF export.
 */

import { findMark, getTemplate, textureSurfaceStyle } from './config.js'

/**
 * Resolve a mark to whatever it is: a bundled file, an inline SVG, or a
 * user-uploaded data URL. All three render through <img> except the built-in
 * inline SVGs, which are injected as markup.
 */
const Mark = ({ markId, uploads = [], className = '' }) => {
  const mark = findMark(markId, uploads)
  if (!mark) return null

  const src = mark.dataUrl || mark.file
  if (src) {
    return (
      <div className={`receipt__logo ${className}`}>
        <img src={src} alt="" />
      </div>
    )
  }

  if (!mark.svg) return null
  return (
    <div
      className={`receipt__logo ${className}`}
      // Inline SVG authored locally in config.js (trusted, static markup).
      dangerouslySetInnerHTML={{ __html: mark.svg }}
    />
  )
}

const val = (values, id) => {
  const v = values?.[id]
  return v === undefined || v === null ? '' : String(v)
}

/* ------------------------------------------------------------------ */
/* Classic — centred monospace slip                                    */
/* ------------------------------------------------------------------ */

function Classic({ values, options, texture, mark, uploads }) {
  const Line = ({ id, label }) => (
    <div className="line">
      <span className="line__label">{label}</span>
      <span className="line__sep">:</span>
      <span className="line__value">{val(values, id)}</span>
    </div>
  )

  return (
    <div className="receipt tpl-classic receipt--zigzag" style={textureSurfaceStyle(texture)}>
      <Mark markId={mark} uploads={uploads} />
      <div className="receipt__inner">
        <div className="welcome">Welcomes You</div>
        <div className="centre" style={{ marginBottom: 18 }}>
          <span className="line__value">{val(values, 'address')}</span>
        </div>

        <div className="block">
          <Line id="receiptNo" label="Receipt No." />
          <Line id="localId" label="Local ID" />
          <Line id="fipNo" label="FIP No." />
          <Line id="nozzleNo" label="Nozzle No." />
          <Line id="product" label="Product" />
        </div>

        <div className="block">
          <Line id="presetType" label="Preset Type" />
          <Line id="rate" label="Rate(Rs/L)" />
          <Line id="volume" label="Volume(L)" />
          <Line id="amount" label="Amount(Rs)" />
          <Line id="atot" label="Atot" />
          <Line id="vtot" label="Vtot" />
        </div>

        <div className="block">
          <Line id="vehicleNo" label="Vehicle No" />
          <Line id="mobileNo" label="Mobile No" />
        </div>

        <div className="block">
          <Line id="date" label="Date" />
          <Line id="time" label="Time" />
        </div>

        <div className="block block--business">
          {options.showGst && <Line id="gstNo" label="GSTIN" />}
          {options.showCst && <Line id="cstNo" label="CST No" />}
          {options.showLst && <Line id="lstNo" label="LST No" />}
          {options.showVat && <Line id="vatNo" label="VAT No" />}
          <Line id="attendantId" label="ATTENDANT ID" />
          <Line id="fccDate" label="FCC DATE" />
          <Line id="fccTime" label="FCC TIME" />
        </div>

        <div className="thanks">Thanks You! Please Visit Again..</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Invoice — tax-invoice table                                         */
/* ------------------------------------------------------------------ */

function Invoice({ values, options, texture, mark, uploads }) {
  return (
    <div className="receipt tpl-invoice receipt--zigzag" style={textureSurfaceStyle(texture)}>
      <div className="receipt__inner">
        <div className="head">{val(values, 'name')}</div>
        <div className="sub">{val(values, 'subName')}</div>
        <div className="sub">{val(values, 'address')}</div>
        {options.showGst && (
          <div className="sub">GSTIN NO {val(values, 'gstNo')}</div>
        )}
        {options.showCst && <div className="sub">CST NO {val(values, 'cstNo')}</div>}
        {options.showLst && <div className="sub">LST NO {val(values, 'lstNo')}</div>}
        {options.showVat && <div className="sub">VAT NO {val(values, 'vatNo')}</div>}

        <table>
          <tbody>
            <tr>
              <td />
              <td />
              <td>DATE:</td>
              <td>{val(values, 'date')}</td>
            </tr>
            <tr>
              <td>
                BILL NO: {val(values, 'billNo')}
              </td>
              <td />
              <td>TIME:</td>
              <td>{val(values, 'time')}</td>
            </tr>
            <tr>
              <td>NAME: {val(values, 'customerName')}</td>
              <td />
              <td />
              <td />
            </tr>
            <tr>
              <td colSpan={4}>
                <hr className="rule" />
              </td>
            </tr>
            <tr>
              <td>ITEM NAME</td>
              <td>QTY</td>
              <td>PRICE</td>
              <td>AMOUNT</td>
            </tr>
            <tr>
              <td colSpan={4}>
                <hr className="rule" />
              </td>
            </tr>
            <tr>
              <td>{val(values, 'product')}</td>
              <td>{val(values, 'volume')}</td>
              <td>{val(values, 'rate')}</td>
              <td>{val(values, 'amount')}</td>
            </tr>
            <tr>
              <td colSpan={4}>
                <hr className="rule" />
              </td>
            </tr>
            <tr>
              <td>TOTAL ITEM(S):1</td>
              <td>/QTY:{val(values, 'volume')}</td>
              <td />
              <td />
            </tr>
            <tr>
              <td colSpan={4}>
                <hr className="rule" />
              </td>
            </tr>
            <tr className="total">
              <td>TOTAL:</td>
              <td />
              <td />
              <td>₹ {val(values, 'amount')}</td>
            </tr>
            <tr>
              <td colSpan={4}>
                <hr className="rule" />
              </td>
            </tr>
          </tbody>
        </table>

        <div className="sub" style={{ marginTop: 10 }}>
          Thank you — please visit again
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Terminal — dense card-terminal slip                                 */
/* ------------------------------------------------------------------ */

function Terminal({ values, options, texture, mark, uploads }) {
  const rows = [
    ['PRODUCT', val(values, 'product')],
    ['VOLUME', val(values, 'volume')],
    ['RATE', val(values, 'rate')],
  ]

  return (
    <div className="receipt tpl-terminal receipt--zigzag" style={textureSurfaceStyle(texture)}>
      <Mark markId={mark} uploads={uploads} />
      <div className="receipt__inner">
        <div className="head">{val(values, 'name')}</div>
        <div className="head">{val(values, 'address')}</div>
        <div className="head">{val(values, 'subAddress')}</div>

        <table>
          <tbody>
            <tr>
              <td colSpan={2} className="centre">
                Attendant Name - {val(values, 'attendantName')}
              </td>
            </tr>
            <tr>
              <td>DATE: {val(values, 'date')}</td>
              <td>TIME: {val(values, 'time')}</td>
            </tr>
            <tr>
              <td>MID: {val(values, 'mid')}</td>
              <td>TID: {val(values, 'tid')}</td>
            </tr>
            <tr>
              <td>BATCH No: {val(values, 'batchNo')}</td>
              <td>INVOICE No: {val(values, 'invoiceNo')}</td>
            </tr>
            {options.showGst && (
              <tr>
                <td>GSTIN: {val(values, 'gstNo')}</td>
                <td />
              </tr>
            )}
            {options.showCst && (
              <tr>
                <td>CST No: {val(values, 'cstNo')}</td>
                <td />
              </tr>
            )}
            {options.showLst && (
              <tr>
                <td>LST No: {val(values, 'lstNo')}</td>
                <td />
              </tr>
            )}
            {options.showVat && (
              <tr>
                <td>VAT No: {val(values, 'vatNo')}</td>
                <td />
              </tr>
            )}
          </tbody>
        </table>

        <div className="centre sale">Sale</div>

        <table>
          <tbody>
            <tr>
              <td colSpan={2} className="centre">
                CARD {val(values, 'cardType')}
              </td>
            </tr>
            <tr>
              <td />
              <td>EXP DATE: {val(values, 'expDate')}</td>
            </tr>
            <tr>
              <td>Txn Type: {val(values, 'txnType')}</td>
              <td />
            </tr>
            <tr>
              <td>APPR CODE: {val(values, 'apprCode')}</td>
              <td>RRN: {val(values, 'rrn')}</td>
            </tr>
            <tr>
              <td>TC:</td>
              <td>{val(values, 'tc')}</td>
            </tr>
            <tr>
              <td>TSI: {val(values, 'tsi')}</td>
              <td>ATC: {val(values, 'atc')}</td>
            </tr>
            <tr>
              <td>TVR:</td>
              <td>{val(values, 'tvr')}</td>
            </tr>
          </tbody>
        </table>

        <hr className="rule" />

        <table>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{value}</td>
              </tr>
            ))}
            <tr className="total">
              <td>TOTAL</td>
              <td>₹ {val(values, 'amount')}</td>
            </tr>
          </tbody>
        </table>

        <div className="head" style={{ marginTop: 8 }}>
          Thanks You! Please Visit Again..
        </div>
      </div>
    </div>
  )
}

const REGISTRY = { classic: Classic, invoice: Invoice, terminal: Terminal }

export default function Receipt(props) {
  const Impl = REGISTRY[props.templateId] || Classic
  const template = getTemplate(props.templateId)
  const width = props.width || 260
  return (
    <div
      style={{ width, '--receipt-font': props.font || template.font }}
      data-receipt-root="true"
      data-template={props.templateId}
    >
      <Impl {...props} />
    </div>
  )
}
