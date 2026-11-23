#!/usr/bin/env node
/**
 * optimize-images.mjs — Task 4.1.3: generate WebP + AVIF variants of every
 * PNG in `public/` before VitePress builds the site.
 *
 * The original PNGs are kept as a universal fallback (and so markdown `<img>`
 * tags keep working); `renderPicture()` in image-utils.mjs links the variants
 * from markdown images, and the site's fixed image references use WebP.
 *
 * Usage:
 *   node scripts/optimize-images.mjs            # generate / refresh variants
 *   node scripts/optimize-images.mjs --check    # verify they exist + are fresh
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_QUALITY,
  buildImageManifest,
  formatBytes,
  isPngPath,
  savingsPercent,
  shouldRegenerate,
} from "./image-utils.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "..");
export const PUBLIC_DIR = path.join(ROOT, "public");
export const HERO_IMAGE_WIDTHS = Object.freeze([192, 384, 640]);

/** All PNG basenames in the public directory, sorted for deterministic output. */
export function findPngFiles(dir = PUBLIC_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(
      (name) => isPngPath(name) && fs.statSync(path.join(dir, name)).isFile()
    )
    .sort()
    .map((name) => path.join(dir, name));
}

function mtimeMs(file) {
  return fs.existsSync(file) ? fs.statSync(file).mtimeMs : 0;
}

/**
 * Generate (or refresh) the AVIF + WebP variants for one PNG.
 * Returns a report row describing what happened.
 */
export async function optimizePng(sharp, pngFile, quality = DEFAULT_QUALITY) {
  const record = buildImageManifest([pngFile])[0];
  const source = fs.readFileSync(pngFile);
  const sourceTime = mtimeMs(pngFile);
  /** @type {{name: string, pngBytes: number, rows: Array<{format: "avif" | "webp", bytes: number, skipped: boolean, saving?: number}>}} */
  const row = {
    name: path.basename(pngFile),
    pngBytes: source.length,
    rows: [],
  };

  /** @type {Array<"avif" | "webp">} */
  const formats = ["avif", "webp"];
  for (const format of formats) {
    const target = record[format];
    if (!shouldRegenerate(sourceTime, mtimeMs(target))) {
      row.rows.push({ format, bytes: fs.statSync(target).size, skipped: true });
      continue;
    }
    const buffer = await sharp(source)
      [format](
        format === "webp"
          ? { quality: quality.webp }
          : { quality: quality.avif }
      )
      .toBuffer();
    fs.writeFileSync(target, buffer);
    row.rows.push({
      format,
      bytes: buffer.length,
      skipped: false,
      saving: savingsPercent(source.length, buffer.length),
    });
  }
  return row;
}

export async function optimizeHeroImages(
  sharp,
  sourceFile = path.join(PUBLIC_DIR, "logo.png"),
  outputDir = PUBLIC_DIR
) {
  const source = fs.readFileSync(sourceFile);
  const sourceTime = mtimeMs(sourceFile);
  const rows = [];

  for (const width of HERO_IMAGE_WIDTHS) {
    const target = path.join(outputDir, `logo-hero-${width}.webp`);
    if (!shouldRegenerate(sourceTime, mtimeMs(target))) {
      rows.push({ width, bytes: fs.statSync(target).size, skipped: true });
      continue;
    }

    const buffer = await sharp(source)
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .webp({ quality: DEFAULT_QUALITY.webp })
      .toBuffer();
    fs.writeFileSync(target, buffer);
    rows.push({ width, bytes: buffer.length, skipped: false });
  }
  return rows;
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  const sharp = (await import("sharp")).default;
  const files = findPngFiles();
  if (files.length === 0) {
    console.log("No PNG files found in public/ — nothing to optimize.");
    return;
  }

  const rows = [];
  for (const file of files) {
    const record = buildImageManifest([file])[0];
    if (checkOnly) {
      for (const format of ["avif", "webp"]) {
        if (!fs.existsSync(record[format])) {
          throw new Error(
            `Missing ${format} variant for ${path.basename(file)}`
          );
        }
      }
      rows.push({
        name: path.basename(file),
        pngBytes: fs.statSync(file).size,
        rows: ["avif", "webp"].map((format) => ({
          format,
          bytes: fs.statSync(record[format]).size,
          skipped: true,
        })),
      });
      continue;
    }
    rows.push(await optimizePng(sharp, file));
  }

  const heroVariants = HERO_IMAGE_WIDTHS.map((width) =>
    path.join(PUBLIC_DIR, `logo-hero-${width}.webp`)
  );
  if (checkOnly) {
    for (const variant of heroVariants) {
      if (!fs.existsSync(variant)) {
        throw new Error(
          `Missing responsive hero image ${path.basename(variant)}`
        );
      }
    }
  } else {
    await optimizeHeroImages(sharp);
  }

  console.log(
    `\n🖼️  Image optimization (${checkOnly ? "check" : "generate"}) — ${files.length} PNG(s)\n`
  );
  for (const row of rows) {
    const detail = row.rows
      .map(
        (r) =>
          `${r.format}=${formatBytes(r.bytes)}${r.saving ? ` (-${r.saving}%)` : ""}${
            r.skipped ? " [fresh]" : ""
          }`
      )
      .join("  ")
      .padEnd(62);
    console.log(
      `  ${row.name.padEnd(20)} png=${formatBytes(row.pngBytes)}  ${detail}`
    );
  }
  console.log(
    `\n✓ ${checkOnly ? "All modern variants present." : "Modern variants up to date."}`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error("optimize-images.mjs failed:", err);
    process.exit(1);
  });
}
