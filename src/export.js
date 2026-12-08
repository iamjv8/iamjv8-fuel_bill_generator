/**
 * Export helpers.
 *
 * The reference delegates capture to html2canvas + jsPDF pulled from a CDN,
 * which fails offline and cannot rasterise its shadow-DOM templates. My Bills
 * instead serialises the live receipt node to well-formed XHTML, embeds it in
 * an SVG `foreignObject` delivered as a data URI, and draws that onto a
 * canvas.
 *
 * Why a data URI rather than a blob URL: a same-document blob is treated as a
 * cross-origin resource by Chrome and taints the canvas, which breaks
 * `toDataURL`. A data URI keeps the capture origin-clean.
 *
 * PDF is emitted as a minimal hand-written PDF 1.4 file containing one image
 * XObject — a single-page receipt with no third-party library.
 */

/** Concatenate every same-origin stylesheet rule so the clone is styled. */
const collectCss = () => {
  const chunks = []
  for (const sheet of Array.from(document.styleSheets)) {
    let rules = null
    try {
      rules = sheet.cssRules
    } catch {
      continue // cross-origin sheet — skip rather than fail the export
    }
    if (!rules) continue
    for (const rule of Array.from(rules)) chunks.push(rule.cssText)
  }
  return chunks.join('\n')
}

/**
 * The preview applies a CSS `transform: scale()` for zoom. That transform is
 * stripped from the clone so exports are always captured at 100%.
 */
const stripPreviewTransform = (root) => {
  root.style.transform = 'none'
  root.style.margin = '0'
}

const waitForImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not rasterise the receipt.'))
    img.src = src
  })

/**
 * Inline every `<img src>` as a data URL.
 *
 * A data-URI SVG document cannot resolve relative or same-origin image URLs,
 * so an `<img src="/logos/foo.svg">` renders blank in the export even though
 * it looks fine on screen. Fetching each source and re-encoding it as a data
 * URL makes the clone self-contained. Images already using a data URL (user
 * uploads) are left alone.
 */
const inlineImages = async (root) => {
  const images = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute('src') || ''
      if (!src || src.startsWith('data:')) return
      try {
        const res = await fetch(src, { cache: 'force-cache' })
        if (!res.ok) return
        const blob = await res.blob()
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || ''))
          reader.onerror = () => reject(new Error('encode failed'))
          reader.readAsDataURL(blob)
        })
        img.setAttribute('src', dataUrl)
      } catch {
        // Leave the original src; the logo simply will not appear rather
        // than failing the whole export.
      }
    }),
  )
}

/**
 * Rasterise a receipt DOM node to a canvas at `scale`x.
 */
export async function nodeToCanvas(node, { scale = 2 } = {}) {
  if (!node) throw new Error('Nothing to export yet.')

  const source = node.querySelector('[data-receipt-root]') || node
  const rect = source.getBoundingClientRect()
  const width = Math.ceil(rect.width) || 260
  const height = Math.ceil(rect.height) || 700

  // Clone so the live preview is never mutated.
  const clone = source.cloneNode(true)
  stripPreviewTransform(clone)
  await inlineImages(clone)

  // XMLSerializer produces well-formed XHTML, which is what foreignObject
  // requires; innerHTML-style string concatenation renders as literal text.
  const serializer = new XMLSerializer()
  const markup = serializer.serializeToString(clone)
  const css = collectCss()

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject x="0" y="0" width="${width}" height="${height}">` +
    `<style>${css.replace(/]]>/g, ']]&gt;')}</style>` +
    markup +
    '</foreignObject></svg>'

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  const img = await waitForImage(url)

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

/* ------------------------------------------------------------------ */
/* Download plumbing                                                   */
/* ------------------------------------------------------------------ */

const triggerDownload = (href, filename) => {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function exportPng(node, filename) {
  const canvas = await nodeToCanvas(node, { scale: 2 })
  triggerDownload(canvas.toDataURL('image/png'), `${filename}.png`)
}

/* ------------------------------------------------------------------ */
/* Minimal PDF writer                                                  */
/* ------------------------------------------------------------------ */

/**
 * Page geometry.
 *
 * Two things this must get right:
 *
 * 1. **Scale.** The canvas is captured at `scale`x device pixels, so the
 *    CSS-px→pt factor (0.75 at 96dpi) has to be divided by `scale`. Using
 *    0.75 directly on a 2x canvas produces a page twice the intended size.
 *
 * 2. **Page shape.** A receipt is tall and narrow. Sizing the page to the
 *    image yields an unprintable sliver (e.g. 5.4in × 18.4in), so instead we
 *    print onto a standard A4 portrait page, centred horizontally, with the
 *    receipt scaled to a sensible printable width.
 */
const A4 = { width: 595.28, height: 841.89 } // pt
const PAGE_MARGIN = 28.35 // 10mm in pt
const CSS_PX_TO_PT = 0.75 // css px -> pt at 96dpi

/** Flatten a canvas to raw RGB bytes. */
const canvasToRgb = (canvas) => {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const { data } = ctx.getImageData(0, 0, width, height)
  const rgb = new Uint8Array(width * height * 3)
  let j = 0
  for (let i = 0; i < data.length; i += 4) {
    rgb[j++] = data[i]
    rgb[j++] = data[i + 1]
    rgb[j++] = data[i + 2]
  }
  return rgb
}

/** zlib stream using stored (uncompressed) deflate blocks — always valid. */
const zlibStored = (bytes) => {
  const out = []
  out.push(0x78, 0x01)
  const MAX = 65535
  for (let offset = 0; offset < bytes.length; offset += MAX) {
    const len = Math.min(MAX, bytes.length - offset)
    out.push(
      offset + len >= bytes.length ? 1 : 0,
      len & 0xff,
      (len >> 8) & 0xff,
      ~len & 0xff,
      (~len >> 8) & 0xff,
    )
    for (let i = 0; i < len; i += 1) out.push(bytes[offset + i])
  }
  // Adler-32
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  const adler = ((b << 16) | a) >>> 0
  out.push(
    (adler >>> 24) & 0xff,
    (adler >>> 16) & 0xff,
    (adler >>> 8) & 0xff,
    adler & 0xff,
  )
  return new Uint8Array(out)
}

export async function exportPdf(node, filename) {
  const scale = 2
  const canvas = await nodeToCanvas(node, { scale })
  const { width, height } = canvas
  const rgb = canvasToRgb(canvas)

  // A PDF image XObject holds a bare sample array: for /DeviceRGB with 8 bits
  // per component that is exactly width*3 bytes per row, with no per-row
  // filter byte. (That convention belongs to PNG/TIFF, not PDF.) Adding one
  // byte per row shifts every subsequent row by an extra byte, which viewers
  // render as a diagonal shear.
  const compressed = zlibStored(rgb)

  // Device px -> pt, accounting for the capture scale.
  const pxToPt = CSS_PX_TO_PT / scale
  const receiptW = width * pxToPt
  const receiptH = height * pxToPt

  // Fit the receipt into the printable area, never enlarging past 1:1 so a
  // short receipt does not stretch to fill the page.
  const availW = A4.width - PAGE_MARGIN * 2
  const availH = A4.height - PAGE_MARGIN * 2
  const fit = Math.min(1, availW / receiptW, availH / receiptH)
  const drawW = +(receiptW * fit).toFixed(2)
  const drawH = +(receiptH * fit).toFixed(2)

  // Centre horizontally; position from the top margin vertically.
  const offsetX = +((A4.width - drawW) / 2).toFixed(2)
  const offsetY = +(A4.height - PAGE_MARGIN - drawH).toFixed(2)
  const pageW = +A4.width.toFixed(2)
  const pageH = +A4.height.toFixed(2)

  const enc = new TextEncoder()
  const parts = []
  const offsets = []
  let cursor = 0

  const push = (chunk) => {
    const bytes = typeof chunk === 'string' ? enc.encode(chunk) : chunk
    parts.push(bytes)
    cursor += bytes.length
  }
  const startObj = (n) => {
    offsets[n] = cursor
    push(`${n} 0 obj\n`)
  }

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  startObj(1)
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  startObj(2)
  push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  startObj(3)
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
      '/Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n',
  )
  // `cm` sets the image's user-space transform: width, height, then x/y offset.
  const content =
    `q\n${drawW} 0 0 ${drawH} ${offsetX} ${offsetY} cm\n/Im0 Do\nQ\n`
  startObj(4)
  push(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`)
  startObj(5)
  push(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode ` +
      `/Length ${compressed.length} >>\nstream\n`,
  )
  push(compressed)
  push('\nendstream\nendobj\n')

  const xrefPos = cursor
  let xref = 'xref\n0 6\n0000000000 65535 f \n'
  for (let i = 1; i <= 5; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  push(xref)
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`)

  const blob = new Blob(parts, { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  try {
    triggerDownload(url, `${filename}.pdf`)
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
}
