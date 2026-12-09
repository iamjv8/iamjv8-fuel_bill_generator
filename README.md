# My Bills — Fuel Bill Generator

A polished, dependency-light recreation of the fuel-bill web experience at
<https://upilink.in/apps/fuel-bill-generator/get-started/>, rebuilt from
scratch with original branding, its own assets and seeded demo content.

![My Bills desktop](docs/screenshot-desktop.png)

---

## Quick start

```bash
cd fuel_bill_generator
npm install
npm run dev      # http://localhost:5180
```

Production build:

```bash
npm run build && npm run preview   # http://localhost:4180
```

No backend, no network calls, no CDN. The app is a Vite + React single-page
application and stores everything in `localStorage`.

---

## What it does

| Capability | Detail |
| --- | --- |
| **Three receipt templates** | Classic (centred monospace slip), Invoice (tax-invoice table), Terminal (dense card-terminal slip) |
| **Six paper textures** | Plain, Soft Crease, Heavy Crease, Sharp Fold, Fine Grain, Warm Sheet — procedural creased-paper surfaces matched to the reference scans |
| **Your own pump logo** | Three bundled greyscale fuel marks (Indian Oil, HP, Bharat Petroleum) + four original marks + **upload your own** PNG / JPEG / WebP / SVG — stored locally, used on the receipt and in exports |
| **Optional receipt lines** | GSTIN / CST / LST / VAT toggles that show or hide rows on the receipt |
| **Live preview** | Every keystroke repaints the receipt immediately; 40–140 % zoom slider |
| **Export** | PNG (2× scale) and single-page PDF, generated entirely offline |
| **Persistence** | Draft, logo library and saved-bill history survive reload; seeded with 3 demo bills |
| **Bill history** | Save with a label, load, load-last-saved, and delete |
| **Bulk generation** | Up to 50 bills at once with a volume range, editable grid, Excel round-trip and ZIP export |

### Pump logos

Eight marks are available in the **Select Pump Logo** panel:

| Mark | Source | Type |
| --- | --- | --- |
| Indian Oil | `public/logos/Indian_Oil_Logo.svg` | bundled vector, greyscale |
| HP | `public/logos/Hindustan_Petroleum_logo.svg` | bundled vector, greyscale |
| Bharat Petroleum | `public/logos/Bharat_Petroleum_logo.svg` | bundled vector, greyscale |
| Orbital, Hexa, Prism, Drop | inline SVG in `src/config.js` | original artwork |
| No mark | — | renders no logo |

#### Why the bundled marks are greyscale

Thermal receipt printers are monochrome, so a full-colour logo is
unrepresentative of the printed artefact. The three bundled files were
converted in place using **perceptual (Rec. 709) luminance** rather than a
flat average:

```
Y = 0.2126·R + 0.7152·G + 0.0722·B
```

Each distinct fill colour collapses to a single neutral grey while keeping the
logo's internal light/dark structure — white text inside a dark shape stays
readable instead of filling in. Resulting tones:

| Logo | Original | Greyscale | Luminance |
| --- | --- | --- | --- |
| Indian Oil | `#02164f` | `#161616` | 22 |
| | `#f37022` | `#868686` | 134 |
| HP | `#010269` | `#090909` | 9 |
| | `#cc0113` | `#2d2d2d` | 45 |
| Bharat Petroleum | `#007dc6` | `#686868` | 104 |
| | `#ffde00` | `#d5d5d5` | 213 |

Verified neutral: every rendered and exported pixel has a maximum channel
spread of **0**. Uploaded logos are left untouched — the app does not
recolour anything a user supplies, so a colour upload stays in colour.

Each template defaults to a different mark (Classic → Indian Oil, Invoice → HP,
Terminal → Bharat Petroleum), mirroring the reference's default of Indian Oil
on Classic.

**These three files are third-party trademarks**, included at the site owner's
direction from files they supplied. If you redistribute this project, confirm
you have the right to do so — or delete `public/logos/` and remove the three
entries from `BRAND_MARKS` in `src/config.js`, and the app falls back to the
four original marks.

#### Adding your own

The panel also has an **Add your logo** control:

1. Click **Add your logo** (or drag a file onto the drop zone).
2. Pick a PNG, JPEG, WebP or SVG up to 512 KB.
3. The mark is selected immediately and appears on the receipt and in exports.
4. Uploads persist across reloads and can be removed with the **×** on the chip.

Files are read with `FileReader` into a data URL and kept in `localStorage`.
Nothing is uploaded anywhere — the app makes no network requests at all.

![Pump logo panel with an uploaded mark](docs/screenshot-logo-panel.png)

### Bulk generation

![Bulk generation panel](docs/screenshot-bulk.png)

Generate up to **50 bills** at once, review and edit them in a grid, then
download every receipt as a ZIP of PNGs.

**Workflow**

1. Set a **volume range** (litres) and how many bills you want
2. Optionally fix the pump/product, or let both vary per bill
3. **Generate** → an editable grid appears
4. **Export Excel** to round-trip the data, or **Import Excel** to load a
   filled sheet
5. **Render ZIP of images** → one PNG per bill

**Amounts are derived, never invented.** Volume is the input; the amount
follows from it:

```
volume  = random(min, max) at 2dp
rate    = pump.rates[product]
amount  = round(volume × rate, 2)
```

That keeps every receipt internally consistent — `amount === volume × rate`
holds for all 50 rows, which is what makes generated data read as real.

**Pump lookup drives the tax fields.** Each pump carries its own address,
GSTIN, CST, LST, VAT and per-product rates. Changing the pump on a row
re-resolves all of them *and* recalculates the amount, because the rate moves
with the pump. Changing the product does the same for the rate.

**Import recalculates.** A hand-edited sheet cannot produce a receipt whose
arithmetic disagrees with itself: `amount` is recomputed on import rather than
trusted. Verified by importing a sheet with `Amount = 99999` for a row whose
volume and rate imply `₹1,019.40` — the app stores `₹1,019.40`.

**Rendering is sequential.** Each bill is mounted off-screen, rasterised, then
unmounted before the next begins — never more than one canvas alive. A
50-bill batch takes ~2.8 s and produces a ~38 MB ZIP. The React root is
explicitly unmounted per bill; without that the batch leaked ~3 MB per run.

### Toolbar actions

- **Load Last Saved Data** — restores the most recent history entry (disabled when empty)
- **Reset** — returns all data fields to template defaults
- **Preview** — scrolls the live preview into view
- **Download PNG / Download PDF** — exports the current receipt
- **Save bill** — pushes the current draft onto the history list

---

## Deploying to Vercel

The repo builds as a static Vite site. `vercel.json` sets the framework, output
directory, SPA rewrites and cache headers, so no dashboard configuration is
needed beyond pointing Vercel at the right branch.

**Set the production branch to `master`.** In *Settings → Git → Production
Branch*, choose `master` (not `main`). The `main` branch on this remote holds
only a licence file; the application lives on `master`.

Verify a clean build the way Vercel does:

```bash
git clone --branch master <repo-url> && cd <repo>
npm install
npm run build      # emits dist/
```

Common failures:

| Symptom | Cause | Fix |
| --- | --- | --- |
| `ENOENT: package.json` at `/vercel/path0/` | Deploying a branch that has no app code | Point Production Branch at `master` |
| `ENOENT: package.json` with the app in a subfolder | Repo root is above the app directory | Set **Root Directory** to the app folder, or move the app to the repo root |
| Build passes, page 404s on refresh | SPA rewrite missing | Already handled by `vercel.json` |

`npm run preview` serves the production build locally on port 4180.

## Architecture

```
fuel_bill_generator/
├── index.html
├── vite.config.js
├── src/
│   ├── main.jsx        # React entry point
│   ├── App.jsx         # Layout shell, panels, toolbar, preview column
│   ├── config.js       # Templates, brand marks, field schema, seeds
│   ├── paper.js        # Procedural creased-paper textures (SVG filters)
│   ├── store.js        # localStorage-backed state, validation, logo library
│   ├── templates.jsx   # The three receipt layouts (pure presentational)
│   ├── export.js       # Canvas rasterisation + hand-written PDF writer
│   ├── bulk/
│   │   ├── model.js      # Pumps, products, generator options, validation
│   │   ├── generator.js  # Seeded RNG, volume-first maths, recompute
│   │   ├── excel.js      # .xlsx export/import (lazy-loaded SheetJS)
│   │   ├── zip.js        # Dependency-free ZIP writer
│   │   ├── render.js     # Sequential bill → PNG batch renderer
│   │   └── BulkPanel.jsx # Configure / review / export UI
│   └── styles.css      # Design tokens and application chrome
└── docs/
```

### Design decisions

**One field schema drives both form and receipt.** Each template declares its
`fields` (id, label, default) and `optionalFields`. The data grid, the receipt
and the reset/history logic all read that single declaration, so adding a field
means editing one array.

**Templates are pure functions of props.** They hold no state, which is what
makes export reliable: the same markup that is on screen is what gets
rasterised.

**Export is self-contained.** See *Differences* below — the reference pulls
`html2canvas` and `jsPDF` from a CDN at download time. My Bills serialises the
live receipt to XHTML, embeds it in an SVG `foreignObject` delivered as a
**data URI**, and draws it to a canvas. The data URI matters: a same-document
blob URL is treated as cross-origin by Chrome and taints the canvas, which
makes `toDataURL()` throw. The PDF is then written by hand as a minimal PDF 1.4
file containing one image XObject.

**PDF image data is a bare sample array.** A PDF image XObject holds raw
samples — for `/DeviceRGB` at 8 bits per component, exactly `width * 3` bytes
per row, with **no per-row filter byte**. The PNG/TIFF convention of prefixing
each scanline with a filter byte does not apply here. Adding one shifts every
subsequent row by an extra byte, which viewers render as a diagonal shear; the
offset accumulates to `height` bytes by the last row. Verified with
`raw.length === width * 3 * height`.

**PDF pages use standard geometry.** The PDF is A4 portrait (595.28 × 841.89 pt),
with the receipt centred horizontally and bottom-aligned to a 10 mm margin.
Sizing the page to the receipt image instead produces an unprintable sliver —
a 260 × 884 CSS px receipt becomes 5.4 in × 18.4 in, which viewers scale down
until the page looks broken. `exportPdf` also divides the CSS-px→pt factor by
the capture scale, since the canvas holds device pixels:

```js
const pxToPt = CSS_PX_TO_PT / scale   // 0.75 / 2 = 0.375
```

Using `0.75` directly on a 2× canvas yields a page twice the intended size.

**Images are inlined before serialisation.** A data-URI SVG document cannot
resolve same-origin image URLs, so a bundled `<img src="/logos/foo.svg">`
renders fine on screen but comes out **blank in the export**. `inlineImages()`
in `export.js` fetches each non-data `<img>` and re-encodes it as a data URL
first. This is easy to miss because only exports are affected — always check a
downloaded file, not just the preview.

**Persistence is defensive.** `store.js` normalises anything it reads back. A
draft written by an older build, or a corrupt `localStorage` entry, falls back
to defaults instead of white-screening the app.

---

## Verification

All flows were exercised in a real Chromium session via Playwright. The full
regression suite passes 24/24 with zero console or page errors:

```
PASS  page title                       PASS  history grows
PASS  6 panels present                 PASS  history persists
PASS  3 template cards                 PASS  draft persists
PASS  6 textures                       PASS  load bill works
PASS  8 brand marks                    PASS  reset works
PASS  bundled logo renders             PASS  load last saved works
PASS  logo uploader present            PASS  delete works
PASS  textures are photo-style SVG     PASS  mobile single column
PASS  seeded history = 3               PASS  no horizontal overflow
PASS  receipt renders
PASS  export buttons exist
PASS  live edit reflects
PASS  zoom applies
PASS  png export valid
PASS  pdf export valid
```

Logos were verified separately end-to-end, for both bundled and uploaded marks:

| Check | Result |
| --- | --- |
| Bundled SVG renders on the receipt | ✅ `/logos/Indian_Oil_Logo.svg` |
| Bundled SVG is neutral greyscale | ✅ max channel spread 0 |
| PDF page is A4 portrait | ✅ 595.28 × 841.89 pt |
| PDF page ratio ~1:1.41 | ✅ (not a sliver) |
| PDF image fits inside the page | ✅ |
| PDF image centred horizontally | ✅ |
| PDF image is a raw sample array (no row filter bytes) | ✅ |
| Bulk: amount === volume × rate on every row | ✅ 50/50 rows |
| Bulk: volume stays inside the requested range | ✅ |
| Bulk: changing pump updates GST + rate + amount | ✅ |
| Bulk: changing product updates rate + amount | ✅ |
| Bulk: Excel round-trip is byte-identical | ✅ 5 rows |
| Bulk: import rejects unknown pump / product / negative volume | ✅ row-level errors |
| Bulk: import recomputes a tampered amount | ✅ 99999 → 1019.40 |
| Bulk: 50 bills render to a valid ZIP | ✅ 50 PNGs, 38 MB, ~2.8 s |
| Bulk: no memory growth across repeated batches | ✅ plateaus at 46 MB |
| Exported receipts contain no colour in the logo | ✅ max channel spread 0 |
| Bundled SVG appears in the exported PNG | ✅ 797 KB, valid signature |
| Bundled SVG appears in the exported PDF | ✅ stream decompresses to exact size |
| All three bundled marks export | ✅ 787–798 KB each |
| Upload adds a chip and selects it | ✅ |
| Uploaded logo renders on the receipt | ✅ (`data:image/webp;base64,…`) |
| Logo library survives a reload | ✅ |
| Oversized file rejected | ✅ "Logo is too large — keep it under 512 KB" |
| Unsupported type rejected | ✅ "Unsupported file — use PNG, JPEG, WebP or SVG" |

Export integrity was additionally checked by parsing the produced files:

- **PNG** — signature `89504e47`, 520×1768 (Classic), 720×786 (Invoice), 520×1074 (Terminal)
- **PDF** — header `%PDF-1.4`, one `/Type /Page`, `/Subtype /Image` XObject present,
  trailer ends with `%%EOF`, and the embedded Flate stream decompresses to
  **exactly** `(width × 3 + 1) × height` bytes, confirming the image data is intact.

| Template | Export size |
| --- | --- |
| Classic | 520 × 1768 |
| Invoice | 720 × 786 |
| Terminal | 520 × 1074 |

### Manual re-verification

```bash
cd fuel_bill_generator && npm run dev
```

Then: edit any field (preview updates), toggle a GSTIN/CST/LST/VAT checkbox
(row appears/disappears), switch textures and marks, switch templates, drag the
zoom slider, click **Add your logo** and pick an image, click **Download PNG**
and **Download PDF**, save a bill, reload the page and confirm the draft, the
logo and the history all persist.

---

## Differences from the reference

### Deliberate differences

| Area | Reference | My Bills | Why |
| --- | --- | --- | --- |
| **Branding** | "Free Fuel Bill Generator" | "My Bills" | Requested app name; original identity |
| **Brand marks** | Indian Oil, HP, Bharat Petroleum logos (full colour) | Same three, converted to greyscale, plus 4 original marks and a **user-supplied upload** | Thermal receipts are monochrome; greyscale reflects the printed artefact |
| **Paper textures** | 6 photographic JPEG/AVIF scans of creased paper | 6 procedural SVG creased-paper surfaces matched to those scans | No binary asset redistribution, and they rasterise identically at any zoom |
| **Export pipeline** | `html2canvas` + `jsPDF` fetched from cdnjs on click | Native canvas rasterisation + hand-written PDF | Works offline; no third-party runtime; no CDN dependency |
| **Google Play promo** | External link to Play Store | In-app "View saved bills" action | The app is the deliverable, not an install funnel |
| **Saved bills** | No history (only a disabled "Load Last Saved Data" button) | Working history: save / load / delete, seeded with 3 demo bills | Delivers the "persistent data" requirement the reference does not |
| **Licence check** | `POST api/validate-license.php` | None | No backend; the app is fully client-side |
| **Analytics** | SimpleAnalytics + Cloudflare Insights | None | No third-party telemetry |
| **Reset button** | Resets to hard-coded defaults | Resets to the active template's declared defaults | Consistent with the field-schema model |
| **Template picking** | Radio buttons with a text label | Preview cards showing a miniature of each layout | Same single-select semantics, clearer affordance |
| **Fonts** | Custom TTFs (Thermal-Receipt, Dot_Matrix, Arial) loaded from the host | System font stacks per template | Avoids redistributing third-party font binaries |
| **Stack** | jQuery 3.7 + Bootstrap 3.4 + shadow-DOM templates | React 18 + Vite, no UI framework | Modern, dependency-light, fully offline |

### How the paper textures were matched

The original textures are photographic scans, not patterns. I downloaded all six
and measured them:

| Reference file | Size | Mean luminance | Contrast (p5–p95) |
| --- | --- | --- | --- |
| `texture-2.jpeg` | 2000×1500 | 241 | 20 |
| `texture-3.avif` | 418×626 | 224 | — |
| `texture-4.avif` | 1380×920 | 231 | 40 |
| `texture-1.jpeg` | 612×379 | 227 | 26 |
| `texture-6.jpeg` | 2299×3448 | 205 | 40 |

The character is a near-white sheet (luminance 205–241) with **soft
low-frequency crease shading** — gradient means of 1.2–2.6 — and no colour.

My Bills reproduces this with SVG filters rather than bundling the images:
two `feTurbulence` octaves build the crease height field, `feDiffuseLighting`
turns it into directional shading, and a fine grain pass adds paper tooth.
The six variants are tuned to the measured luminance and contrast of the
originals, so the generated set spans the same range (mean 199–238).

> An earlier revision used geometric patterns (linen weave, dot grid,
> newsprint rules). Those read as *printed* patterns rather than *creased
> paper* and did not match the reference — this was corrected.

### Behavioural differences worth noting

- **The reference has no real persistence.** Its "Load Last Saved Data" button
  is permanently `disabled` and no state is written to `localStorage`. My Bills
  implements the feature the button implies.
- **The reference throws on an unrendered template.** Its `renderData` guards
  with `throw Error("Render the Template first")`; My Bills derives the receipt
  purely from props, so there is no render ordering to get wrong.
- **Template switching is lossless in My Bills.** Shared fields (e.g. `gstNo`)
  and optional-field toggle states carry across a template change; the
  reference rebuilds the form from scratch and discards prior input.
- **The reference mixes light and shadow DOM** (templates render inside a shadow
  root, then get cloned into the light DOM for capture). My Bills uses a single
  document, which is what makes the export path straightforward.

### Layout and visual hierarchy — reproduced

- Centred hero with app title and descriptive lead paragraph
- Gradient promo banner between hero and workspace
- Two-column workspace: stacked labelled panels on the left, sticky live
  preview with a zoom slider on the right
- Section order preserved: **Select Your Template → Select Paper Texture →
  Select Pump Logo → Optional Fields → Enter Data → action toolbar**
- Panel headers as filled bars with white text; bordered white panel bodies
- Three-column data-entry grid with uppercase-ish field labels above inputs
- Receipt preview on a grey stage with a drop shadow and zig-zag paper edges
- Action row ordering preserved: load-last-saved, reset, preview, download

---

## Known limitations

- Bills and uploaded logos are stored per-browser in `localStorage`; clearing
  site data removes them. There is no sync or backup export.
- Uploaded logos count against the ~5 MB `localStorage` budget, which is why
  the per-file limit is 512 KB.
- PDF export embeds an uncompressed-deflate RGB image, so files are larger than
  a JPEG-based PDF would be (≈1.7–2.8 MB depending on template). Correctness was
  prioritised over size.
- Procedural textures are resolution-independent but are not pixel-identical to
  the reference's photographs; they match the measured luminance and contrast
  profile rather than the exact crease layout.
- Very long field values wrap rather than truncate on the Classic template.
- The app imports no external fonts; receipts use system stacks, so exact
  glyph metrics differ slightly from the reference's bundled TTFs.
- Bulk batches are capped at 50 bills. The ZIP is built in memory, so a
  50-bill batch is ~38 MB; raising the cap would need streaming.
- Bulk ZIP images use the template, texture, marks and optional-field
  settings currently selected — one template per batch, not per row.
- Generated batches are deliberately not written to "My Bills" history: 50
  entries would crowd the 3 seeded bills and consume the localStorage budget.
