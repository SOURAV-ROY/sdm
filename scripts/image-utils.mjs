/**
 * image-utils.mjs — pure helpers shared by the image-optimization build
 * script and VitePress' markdown renderer (Task 4.1.3).
 *
 * Keeping these side-effect free lets the unit tests verify path derivation,
 * staleness checks and `<picture>` markup without touching the filesystem or
 * the sharp native binary.
 */

/** Modern formats generated alongside every source PNG. */
export const MODERN_FORMATS = Object.freeze(["avif", "webp"]);

/** Default encoder settings — a good size/quality trade-off for diagrams. */
export const DEFAULT_QUALITY = Object.freeze({ avif: 50, webp: 80 });

/** True when a URL/path points at a PNG (ignores query strings and hashes). */
export function isPngPath(src) {
  return /\.png(?=$|[?#])/i.test(String(src ?? ""));
}

/** Strip query/hash suffixes before deriving an output filename. */
export function basePath(src) {
  return String(src ?? "").replace(/[?#].*$/, "");
}

/** Derive the same-basename modern-format path for a PNG URL or file path. */
export function modernVariantPath(src, format) {
  if (!MODERN_FORMATS.includes(format)) return "";
  return basePath(src).replace(/\.png$/i, `.${format}`);
}

/** Build `{ source, avif, webp }` records for a list of PNG paths. */
export function buildImageManifest(paths) {
  return [...paths].filter(isPngPath).map((source) => ({
    source,
    avif: modernVariantPath(source, "avif"),
    webp: modernVariantPath(source, "webp"),
  }));
}

/**
 * True when a modern variant is missing or older than its source PNG.
 * `mtimeMs` of 0 means "does not exist".
 */
export function shouldRegenerate(sourceMtimeMs, outputMtimeMs) {
  if (!outputMtimeMs) return true;
  return outputMtimeMs < sourceMtimeMs;
}

/**
 * Wrap markdown-it's rendered `<img>` in a `<picture>` when modern variants
 * exist for its PNG source. Browsers pick AVIF, then WebP, then fall back to
 * the original PNG in the `<img>` tag.
 */
export function renderPicture(imgHtml, src, hasVariant = (src) => true) {
  if (!isPngPath(src) || !hasVariant(modernVariantPath(src, "avif"))) {
    return imgHtml;
  }
  const avif = modernVariantPath(src, "avif");
  const webp = modernVariantPath(src, "webp");
  return (
    `<picture>` +
    `<source srcset="${avif}" type="image/avif">` +
    `<source srcset="${webp}" type="image/webp">` +
    `${imgHtml}` +
    `</picture>`
  );
}

/** Human-readable byte size used by the CLI report. */
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/** Savings percentage relative to the original PNG. */
export function savingsPercent(originalBytes, optimizedBytes) {
  if (!originalBytes) return 0;
  return Math.round((1 - optimizedBytes / originalBytes) * 100);
}
