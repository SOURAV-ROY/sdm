import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  PUBLIC_DIR,
  HERO_IMAGE_WIDTHS,
  findPngFiles,
  optimizeHeroImages,
  optimizePng,
} from "../../scripts/optimize-images.mjs";
import { buildImageManifest } from "../../scripts/image-utils.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const created: string[] = [];

afterEach(() => {
  created.splice(0).forEach((dir) => {
    try {
      rmSync(dir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 50,
      });
    } catch {
      // libvips can briefly hold a Windows file handle; temp dirs are harmless.
    }
  });
});

function fixturePng(): string {
  const dir = mkdtempSync(join(tmpdir(), "optimize-images-"));
  created.push(dir);
  const png = join(dir, "sample.png");
  return png;
}

describe("optimize-images script", () => {
  it("finds the PNGs in the real public directory", () => {
    const files = findPngFiles(PUBLIC_DIR);
    expect(files.length).toBeGreaterThan(0);
    expect(files.every((f) => f.endsWith(".png"))).toBe(true);
    expect(files.some((f) => f.endsWith("logo.png"))).toBe(true);
  });

  it("produces valid, smaller AVIF + WebP variants", async () => {
    const png = fixturePng();
    const raw = await sharp({
      create: {
        width: 128,
        height: 128,
        channels: 3,
        background: "#10b981",
      },
    })
      .png()
      .toBuffer();
    writeFileSync(png, raw);

    const row = await optimizePng(sharp, png);
    expect(row.name).toBe("sample.png");
    expect(row.rows).toHaveLength(2);

    const manifest = buildImageManifest([png])[0];
    for (const format of ["avif", "webp"]) {
      const output = manifest[format];
      expect(existsSync(output)).toBe(true);
      expect(existsSync(output) && output.endsWith(`.${format}`)).toBe(true);
      const metadata = await sharp(output).metadata();
      expect(metadata.width).toBe(128);
      if (format === "webp") {
        expect(metadata.format).toBe("webp");
      } else {
        // sharp/libvips reports AVIF through the HEIF container family.
        expect(["heif", "avif"]).toContain(metadata.format);
      }
      expect(row.rows.find((r) => r.format === format)!.bytes).toBeLessThan(
        raw.length
      );
    }
  });

  it("skips regeneration when variants are already fresh", async () => {
    const png = fixturePng();
    const raw = await sharp({
      create: { width: 32, height: 32, channels: 3, background: "#0284c7" },
    })
      .png()
      .toBuffer();
    writeFileSync(png, raw);

    await optimizePng(sharp, png);
    const second = await optimizePng(sharp, png);
    expect(second.rows.every((r) => r.skipped)).toBe(true);
  });

  it("generates and refreshes responsive hero image widths", async () => {
    const png = fixturePng();
    const outputDir = join(png, "..");
    const raw = await sharp({
      create: {
        width: 640,
        height: 640,
        channels: 3,
        background: "#03694b",
      },
    })
      .png()
      .toBuffer();
    writeFileSync(png, raw);

    const first = await optimizeHeroImages(sharp, png, outputDir);
    expect(first.map((row) => row.width)).toEqual([...HERO_IMAGE_WIDTHS]);
    for (const width of HERO_IMAGE_WIDTHS) {
      const file = join(outputDir, `logo-hero-${width}.webp`);
      const metadata = await sharp(file).metadata();
      expect(metadata.width).toBe(width);
      expect(metadata.height).toBe(width);
      expect(metadata.format).toBe("webp");
    }
    const second = await optimizeHeroImages(sharp, png, outputDir);
    expect(second.every((row) => row.skipped)).toBe(true);
  });
});

describe("Task 4.1.3 — committed modern variants & references", () => {
  it("ships an AVIF and WebP variant for every public PNG", () => {
    for (const file of findPngFiles(PUBLIC_DIR)) {
      const { avif, webp } = buildImageManifest([file])[0];
      expect(existsSync(avif)).toBe(true);
      expect(existsSync(webp)).toBe(true);
    }
  });

  it("uses WebP for fixed logo/favicon references", () => {
    const config = read(join(ROOT, ".vitepress/config.ts"));
    expect(config).toContain('href: "/logo-hero-192.webp"');
    expect(config).toContain('logo: "/logo-hero-192.webp"');
    expect(read(join(ROOT, "index.md"))).toContain("src: /logo-hero-192.webp");
  });

  it("wires the <picture> renderer and build hooks", () => {
    const config = read(join(ROOT, ".vitepress/config.ts"));
    expect(config).toContain("renderPicture");
    expect(config).toContain("md.renderer.rules.image");

    const pkg = JSON.parse(read(join(ROOT, "package.json")));
    expect(pkg.scripts["optimize:images"]).toContain("optimize-images.mjs");
    expect(pkg.scripts["check:images"]).toContain("--check");
    expect(pkg.scripts.build).toContain("npm run optimize:images");
    expect(pkg.devDependencies.sharp).toBeTruthy();
  });
});

function read(file: string): string {
  return readFileSync(file, "utf8");
}
