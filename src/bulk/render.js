/**
 * Bulk rendering: bills → PNGs → ZIP.
 *
 * Rendering is deliberately **sequential**. Each bill is mounted into an
 * off-screen container, rasterised, torn down, and its canvas released before
 * the next begins. Fifty canvases alive at once would be roughly 50 × 7 MB of
 * retained pixel data, which is enough to make a tab unresponsive or trigger
 * a discard — so we never hold more than one.
 *
 * The off-screen mount is also why this works for every template: the real
 * receipt components render, not a reimplementation of them.
 */

import { buildZip, dataUrlToBytes, downloadBlob } from './zip.js'
import { nodeToCanvas } from '../export.js'

/** Filesystem-safe fragment for a filename. */
const safe = (s) => String(s || '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '')

/**
 * Render every row to a PNG.
 *
 * @param {object}   args
 * @param {Array}    args.rows           bills to render
 * @param {Function} args.renderInto     (row, container) => void — mounts one receipt
 * @param {Function} [args.onProgress]   (done, total) => void
 * @param {Function} [args.shouldCancel] () => boolean
 * @param {number}   [args.scale]        raster scale (2 = retina)
 */
export const renderBatch = async ({
  rows,
  renderInto,
  onProgress,
  shouldCancel = () => false,
  scale = 2,
}) => {
  const files = []

  // One reusable off-screen host for the whole batch.
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText =
    'position:fixed;left:-100000px;top:0;pointer-events:none;opacity:0;z-index:-1;'
  document.body.appendChild(host)

  try {
    for (let i = 0; i < rows.length; i += 1) {
      if (shouldCancel()) break

      const row = rows[i]

      // Mount into an empty container so nothing from the previous bill leaks.
      const mount = document.createElement('div')
      host.appendChild(mount)
      // `renderInto` may return a teardown function (e.g. React's
      // root.unmount). Calling it is what actually releases the component
      // tree — removing the DOM node alone leaves the renderer's internal
      // state alive, which leaks steadily across a long batch.
      const teardown = renderInto(row, mount)

      // Let React commit and layout settle before measuring.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

      let canvas = null
      try {
        canvas = await nodeToCanvas(mount, { scale })
        const dataUrl = canvas.toDataURL('image/png')
        const name = [
          String(i + 1).padStart(3, '0'),
          safe(row.values?.receiptNo),
          safe(row.product),
        ]
          .filter(Boolean)
          .join('-')

        files.push({ name: `${name}.png`, data: dataUrlToBytes(dataUrl) })
      } finally {
        // Release pixel memory before the next iteration.
        if (canvas) {
          canvas.width = 0
          canvas.height = 0
        }
        try {
          if (typeof teardown === 'function') teardown()
        } catch {
          // A teardown failure must not abort the batch.
        }
        mount.remove()
      }

      onProgress?.(i + 1, rows.length)

      // Yield to the event loop so the progress bar paints and Cancel works.
      await new Promise((r) => setTimeout(r, 0))
    }
  } finally {
    host.remove()
  }

  return files
}

/**
 * Render a batch and hand the user a ZIP.
 *
 * @returns {Promise<{count:number, bytes:number, cancelled:boolean}>}
 */
export const renderBatchToZip = async ({ rows, renderInto, onProgress, shouldCancel, scale, filename }) => {
  const files = await renderBatch({ rows, renderInto, onProgress, shouldCancel, scale })

  if (!files.length) {
    return { count: 0, bytes: 0, cancelled: true }
  }

  const blob = buildZip(files)
  downloadBlob(blob, `${safe(filename) || 'my-bills-batch'}.zip`)

  return { count: files.length, bytes: blob.size, cancelled: Boolean(shouldCancel?.()) }
}
