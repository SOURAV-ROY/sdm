import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUALITY,
  MODERN_FORMATS,
  basePath,
  buildImageManifest,
  formatBytes,
  isPngPath,
  modernVariantPath,
  renderPicture,
  savingsPercent,
  shouldRegenerate,
} from "../../scripts/image-utils.mjs";

describe("image-utils — paths & manifest", () => {
  it("exposes frozen modern formats and default quality", () => {
    expect(Object.isFrozen(MODERN_FORMATS)).toBe(true);
    expect(MODERN_FORMATS).toEqual(["avif", "webp"]);
    expect(Object.isFrozen(DEFAULT_QUALITY)).toBe(true);
    expect(DEFAULT_QUALITY).toEqual({ avif: 50, webp: 80 });
  });

  it("recognises PNG paths with query strings and hashes", () => {
    expect(isPngPath("/logo.png")).toBe(true);
    expect(isPngPath("/logo.PNG?v=2")).toBe(true);
    expect(isPngPath("/logo.webp")).toBe(false);
    expect(isPngPath("")).toBe(false);
  });

  it("strips query/hash before deriving variants", () => {
    expect(basePath("/logo.png?raw=true#x")).toBe("/logo.png");
    expect(modernVariantPath("/img/logo.PNG?x=1", "avif")).toBe(
      "/img/logo.avif"
    );
    expect(modernVariantPath("/logo.png", "webp")).toBe("/logo.webp");
    expect(modernVariantPath("/logo.png", "gif")).toBe("");
  });

  it("builds a manifest only for PNGs", () => {
    expect(
      buildImageManifest(["/a.png", "/b.webp", "/c.png", "/d.svg"])
    ).toEqual([
      { source: "/a.png", avif: "/a.avif", webp: "/a.webp" },
      { source: "/c.png", avif: "/c.avif", webp: "/c.webp" },
    ]);
  });
});

describe("image-utils — staleness & reporting", () => {
  it("regenerates missing or outdated variants, skips fresh ones", () => {
    expect(shouldRegenerate(1000, 0)).toBe(true);
    expect(shouldRegenerate(1000, 999)).toBe(true);
    expect(shouldRegenerate(1000, 1000)).toBe(false);
    expect(shouldRegenerate(1000, 1500)).toBe(false);
  });

  it("formats bytes and computes savings", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(savingsPercent(1000, 100)).toBe(90);
    expect(savingsPercent(0, 100)).toBe(0);
  });
});

describe("image-utils — <picture> markup", () => {
  const img = '<img src="/logo.png" alt="Logo">';

  it("wraps PNG images with AVIF/WebP sources in browser preference order", () => {
    const html = renderPicture(img, "/logo.png", () => true);
    expect(html).toContain("<picture>");
    expect(html).toContain('<source srcset="/logo.avif" type="image/avif">');
    expect(html).toContain('<source srcset="/logo.webp" type="image/webp">');
    expect(html.indexOf("avif")).toBeLessThan(html.indexOf("webp"));
    expect(html).toContain(img);
    expect(html.endsWith("</picture>")).toBe(true);
  });

  it("leaves non-PNG images untouched", () => {
    expect(renderPicture(img, "/logo.webp")).toBe(img);
  });

  it("leaves PNGs without a generated AVIF variant untouched", () => {
    expect(renderPicture(img, "/logo.png", () => false)).toBe(img);
  });
});
