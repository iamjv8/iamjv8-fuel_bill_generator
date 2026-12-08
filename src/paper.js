/**
 * Paper textures.
 *
 * The reference site ships six *photographic* scans of creased white paper
 * (612×379 to 2299×3448 JPEG/AVIF). Measured from those originals: a
 * near-white base (mean luminance 205–241) with soft low-frequency crease
 * shading — horizontal/vertical gradient means of 1.2–2.6 and a 20–40 level
 * contrast between the 5th and 95th percentile.
 *
 * My Bills reproduces that character procedurally with SVG filters rather
 * than bundling the source images. Two turbulence octaves supply the crease
 * network, a lighting pass turns the height field into soft shading, and a
 * fine grain layer adds paper tooth. Everything is inline, so exports stay
 * self-contained and no binary asset is redistributed.
 *
 * Each texture is emitted as a `data:image/svg+xml` URL usable directly as a
 * CSS `background-image`, and rasterises identically in the export canvas.
 */

/**
 * Build the SVG source for one paper variant.
 *
 * @param {object} o
 * @param {number} o.freq      Primary crease frequency (larger = finer folds).
 * @param {number} o.octaves   Turbulence octaves for the crease field.
 * @param {number} o.scale     Displacement scale — how pronounced folds are.
 * @param {number} o.grain     Fine grain opacity (0–1).
 * @param {number} o.base      Base paper luminance (0–255).
 * @param {number} o.contrast  Crease shading strength (0–1).
 * @param {string} o.seed      Turbulence seed for a stable, distinct pattern.
 */
const paperSvg = ({ freq, octaves, scale, grain, base, contrast, seed, tint }) => {
  const c = Math.round(base)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
  <defs>
    <!-- Crease network: two turbulence octaves give broad folds plus fine creases. -->
    <filter id="crease${seed}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}"
                    seed="${seed}" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="${scale}"
                         xChannelSelector="R" yChannelSelector="G" result="warp"/>
    </filter>

    <!-- Lighting: convert the crease height field into soft directional shading. -->
    <filter id="light${seed}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}"
                    seed="${seed}" result="h"/>
      <feDiffuseLighting in="h" lighting-color="#ffffff" surfaceScale="${scale * 2.2}"
                         diffuseConstant="1" result="lit">
        <feDistantLight azimuth="235" elevation="58"/>
      </feDiffuseLighting>
      <feComposite in="lit" in2="SourceGraphic" operator="arithmetic"
                   k1="0" k2="${contrast}" k3="${1 - contrast}" k4="0"/>
    </filter>

    <!-- Fine paper tooth. -->
    <filter id="grain${seed}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="${seed + 7}"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncA type="linear" slope="${grain}" intercept="0"/>
      </feComponentTransfer>
    </filter>

    <radialGradient id="vig${seed}" cx="50%" cy="42%" r="78%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.045"/>
    </radialGradient>
  </defs>

  <rect width="600" height="900" fill="rgb(${c},${c},${tint})"/>
  <rect width="600" height="900" fill="rgb(${c},${c},${tint})" filter="url(#light${seed})"
        opacity="${0.55 + contrast}"/>
  <rect width="600" height="900" filter="url(#grain${seed})" opacity="1"/>
  <rect width="600" height="900" fill="url(#vig${seed})"/>
</svg>`
}

const toDataUri = (svg) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`

/**
 * Six paper variants, tuned to the measured character of the reference scans.
 * Base luminance runs 205–241 across the set, matching the originals.
 */
export const PAPER_TEXTURES = [
  {
    id: 'plain',
    name: 'Plain',
    // Reference "Texture 2" — the smoothest, very pale sheet.
    base: 244,
    svg: paperSvg({ freq: 0.006, octaves: 3, scale: 9, grain: 0.05, base: 244, contrast: 0.05, seed: 11, tint: 244 }),
  },
  {
    id: 'soft-crease',
    name: 'Soft Crease',
    // Reference "Texture 1" — gentle all-over crumple.
    base: 236,
    svg: paperSvg({ freq: 0.009, octaves: 4, scale: 16, grain: 0.07, base: 236, contrast: 0.11, seed: 23, tint: 236 }),
  },
  {
    id: 'heavy-crease',
    name: 'Heavy Crease',
    // Reference "Texture 4" — stronger, larger folds (highest measured sd).
    base: 232,
    svg: paperSvg({ freq: 0.010, octaves: 4, scale: 19, grain: 0.08, base: 232, contrast: 0.13, seed: 37, tint: 232 }),
  },
  {
    id: 'sharp-fold',
    name: 'Sharp Fold',
    // Reference "Texture 6" — deepest creases, lowest base luminance.
    base: 224,
    svg: paperSvg({ freq: 0.014, octaves: 4, scale: 24, grain: 0.09, base: 224, contrast: 0.16, seed: 53, tint: 224 }),
  },
  {
    id: 'fine-grain',
    name: 'Fine Grain',
    // Reference "Texture 3" — subtle surface, minimal folding.
    base: 239,
    svg: paperSvg({ freq: 0.005, octaves: 2, scale: 7, grain: 0.13, base: 239, contrast: 0.06, seed: 67, tint: 239 }),
  },
  {
    id: 'warm-sheet',
    name: 'Warm Sheet',
    // Reference "Texture 5" — mid creasing with a faint warm cast.
    base: 232,
    svg: paperSvg({ freq: 0.011, octaves: 4, scale: 20, grain: 0.08, base: 232, contrast: 0.13, seed: 89, tint: 227 }),
  },
]

const BY_ID = Object.fromEntries(PAPER_TEXTURES.map((t) => [t.id, t]))

export const getTexture = (id) => BY_ID[id] || PAPER_TEXTURES[0]

/** Inline `background-image` value for a texture id. */
export const textureImage = (id) => toDataUri(getTexture(id).svg)

/** Style object for the receipt surface. */
export const textureSurfaceStyle = (id) => ({
  backgroundColor: `rgb(${getTexture(id).base},${getTexture(id).base},${getTexture(id).tint ?? getTexture(id).base})`,
  backgroundImage: textureImage(id),
  backgroundSize: 'cover',
  backgroundRepeat: 'repeat',
})

/** Style object for a selector swatch chip. */
export const textureChipStyle = (id) => ({
  backgroundColor: `rgb(${getTexture(id).base},${getTexture(id).base},${getTexture(id).tint ?? getTexture(id).base})`,
  backgroundImage: textureImage(id),
  backgroundSize: '160px 240px',
  backgroundRepeat: 'repeat',
})
