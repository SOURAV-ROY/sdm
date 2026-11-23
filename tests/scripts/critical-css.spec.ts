/**
 * Task 4.1.6 — critical CSS inlining.
 *
 * Covers the pure transform/verification helpers (including the VitePress
 * `transformHtml` hook contract), the CLI's dist verification, the config and
 * npm-script wiring, and — when a build is present — the real build output.
 */
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  CRITICAL_CSS,
  CRITICAL_CSS_ATTRIBUTE,
  CRITICAL_CSS_MARKERS,
  builtCssHref,
  criticalStyleTag,
  createCriticalCssTransformHtml,
  htmlHasCriticalCss,
  inlineCriticalCss,
  listHtmlFiles,
  nonBlockingCssLinks,
  prioritizeHomeImages,
  verifyDist,
  verifyHtml,
} from "../../scripts/critical-css.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = join(ROOT, ".vitepress/dist");

/** Minimal stand-in for a document rendered by VitePress. */
const BASE_HTML = `<!DOCTYPE html>
<html lang="en-US" dir="ltr">
  <head>
    <meta charset="utf-8">
    <title>Example</title>
    <link rel="preload stylesheet" href="/assets/theme.ABC123.css" as="style">
    <link rel="preload stylesheet" href="/vp-icons.__VP_ICONS_HASH__.css" as="style">
    <link rel="preload" href="https://fonts.googleapis.com/css2?family=Roboto" as="style">
  </head>
  <body><div id="app"></div></body>
</html>`;

describe("critical-css — constants", () => {
  it("uses a stable marker attribute", () => {
    expect(CRITICAL_CSS_ATTRIBUTE).toBe("data-vp-critical-css");
  });

  it("ships a compact but complete above-the-fold stylesheet", () => {
    expect(CRITICAL_CSS.trim().length).toBeGreaterThan(300);
    expect(CRITICAL_CSS.trim().length).toBeLessThan(6000);
    expect(CRITICAL_CSS).toContain(".dark{");
    expect(CRITICAL_CSS).toContain("--vp-c-brand-1:#03694b");
    expect(CRITICAL_CSS).toContain(".VPNavBar{position:fixed");
    expect(Object.isFrozen(CRITICAL_CSS_MARKERS)).toBe(true);
  });
});

describe("critical-css — pure helpers", () => {
  it("builds the inline <style> tag and escapes closing tags", () => {
    const tag = criticalStyleTag("a{color:red}\n");
    expect(tag).toBe(`<style ${CRITICAL_CSS_ATTRIBUTE}>a{color:red}</style>`);
    expect(criticalStyleTag("x{content:'</style>'}")).toContain("<\\/style>");
  });

  it("adds responsive priority and dimensions to the home hero and nav logo", () => {
    const html = `<img class="VPImage image-src" src="/logo-hero-192.webp" alt="hero"><img class="VPImage logo" src="/logo-hero-192.webp" alt="">`;
    const transformed = prioritizeHomeImages(html);
    expect(transformed).toContain('width="192" height="192"');
    expect(transformed).toContain('fetchpriority="high"');
    expect(transformed).toContain(
      'srcset="/logo-hero-192.webp 192w, /logo-hero-384.webp 384w, /logo-hero-640.webp 640w"'
    );
    expect(transformed).toContain('sizes="(max-width: 640px) 192px, 320px"');
    expect(transformed).toContain(
      'class="VPImage logo" src="/logo-hero-192.webp" alt="" width="24" height="24"'
    );
    expect(prioritizeHomeImages(transformed)).toBe(transformed);
  });

  it("detects already-inlined documents", () => {
    expect(htmlHasCriticalCss(BASE_HTML)).toBe(false);
    expect(htmlHasCriticalCss(inlineCriticalCss(BASE_HTML))).toBe(true);
  });

  it("does not mistake marker text in page content for an inline block", () => {
    // Regression: the task notes mention the attribute inside inline code,
    // which renders as escaped text (&lt;style data-vp-critical-css&gt;) in
    // OPTIMIZATION-TASKS.html. A substring guard skipped that whole page.
    const html = BASE_HTML.replace(
      "<body>",
      "<body><code>&lt;style data-vp-critical-css&gt;</code>"
    );
    expect(html).toContain(CRITICAL_CSS_ATTRIBUTE);
    expect(htmlHasCriticalCss(html)).toBe(false);
    expect(verifyHtml(html).errors.join(" ")).toMatch(/missing inline/);

    const out = inlineCriticalCss(html);
    expect(out.match(/<style data-vp-critical-css>/g)).toHaveLength(1);
    expect(htmlHasCriticalCss(out)).toBe(true);
    expect(verifyHtml(out).ok).toBe(true);
  });

  it("only targets local, still-blocking theme CSS links", () => {
    expect(
      builtCssHref(
        '<link rel="preload stylesheet" href="/assets/theme.ABC.css" as="style">'
      )
    ).toBe("/assets/theme.ABC.css");
    expect(
      builtCssHref(
        '<link rel="preload stylesheet" href="/vp-icons.__VP_ICONS_HASH__.css" as="style">'
      )
    ).toBeNull();
    expect(
      builtCssHref(
        '<link rel="preload stylesheet" href="https://fonts.googleapis.com/x.css" as="style">'
      )
    ).toBeNull();
    expect(
      builtCssHref('<link rel="modulepreload" href="/assets/app.ABC.js">')
    ).toBeNull();
    expect(
      builtCssHref(
        '<link rel="stylesheet" href="/assets/theme.ABC.css" media="print" onload="this.media=\'all\'">'
      )
    ).toBeNull();
  });

  it("emits preload, non-blocking stylesheet and noscript fallback", () => {
    const markup = nonBlockingCssLinks("/assets/theme.ABC.css");
    expect(markup).toContain(
      '<link rel="preload" as="style" href="/assets/theme.ABC.css">'
    );
    expect(markup).toContain('media="print"');
    expect(markup).toContain("onload=\"this.media='all'\"");
    expect(markup).toContain(
      '<noscript><link rel="stylesheet" href="/assets/theme.ABC.css"></noscript>'
    );
  });
});

describe("critical-css — inlineCriticalCss transform", () => {
  const transformed = inlineCriticalCss(BASE_HTML);

  it("injects the critical block before the first stylesheet link", () => {
    expect(
      transformed.indexOf(`<style ${CRITICAL_CSS_ATTRIBUTE}>`)
    ).toBeLessThan(transformed.indexOf('href="/assets/theme.ABC123.css"'));
    expect(transformed).toContain(".VPNavBar{position:fixed");
  });

  it("makes the full stylesheet non-blocking with a no-JS fallback", () => {
    expect(transformed).not.toContain(
      '<link rel="preload stylesheet" href="/assets/theme.ABC123.css" as="style">'
    );
    expect(transformed).toContain(
      '<link rel="stylesheet" href="/assets/theme.ABC123.css" media="print" onload="this.media=\'all\'">'
    );
    expect(transformed).toContain(
      '<noscript><link rel="stylesheet" href="/assets/theme.ABC123.css"></noscript>'
    );
    // Untouched links stay untouched.
    expect(transformed).toContain("/vp-icons.__VP_ICONS_HASH__.css");
    expect(transformed).toContain(
      "https://fonts.googleapis.com/css2?family=Roboto"
    );
  });

  it("is idempotent", () => {
    expect(inlineCriticalCss(transformed)).toBe(transformed);
  });

  it("can leave the stylesheet blocking when asked", () => {
    const styleOnly = inlineCriticalCss(BASE_HTML, {
      makeStylesheetNonBlocking: false,
    });
    expect(styleOnly).toContain(`<style ${CRITICAL_CSS_ATTRIBUTE}>`);
    expect(styleOnly).toContain(
      '<link rel="preload stylesheet" href="/assets/theme.ABC123.css" as="style">'
    );
    expect(styleOnly).not.toContain('<noscript><link rel="stylesheet"');
  });

  it("accepts a custom CSS string", () => {
    expect(
      inlineCriticalCss(BASE_HTML, { css: "body{color:tomato}" })
    ).toContain(`>${"body{color:tomato}"}</style>`);
  });

  it("falls back to </head> or the end of the document", () => {
    expect(
      inlineCriticalCss("<html><head></head><body></body></html>")
    ).toContain(`</head>`);
    expect(inlineCriticalCss("<p>no head</p>")).toMatch(
      /<p>no head<\/p><style data-vp-critical-css>/
    );
    expect(inlineCriticalCss("")).toBe("");
  });

  it("exposes a VitePress-compatible transformHtml hook", () => {
    const hook = createCriticalCssTransformHtml();
    expect(hook(BASE_HTML)).toBe(transformed);
    expect(hook("")).toBe("");
  });
});

describe("critical-css — verifyHtml", () => {
  it("accepts a correctly transformed document", () => {
    expect(verifyHtml(inlineCriticalCss(BASE_HTML))).toEqual({
      ok: true,
      errors: [],
    });
  });

  it("rejects a document without the inline block", () => {
    const result = verifyHtml(BASE_HTML);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatch(/missing inline/);
  });

  it("rejects a block that lost its critical selectors", () => {
    const result = verifyHtml(
      inlineCriticalCss(BASE_HTML, { css: "body{margin:0}" })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/missing "\.VPNavBar"/);
    expect(result.errors.join(" ")).toMatch(/suspiciously small/);
  });

  it("rejects a render-blocking stylesheet", () => {
    const html = inlineCriticalCss(BASE_HTML, {
      makeStylesheetNonBlocking: false,
    });
    const result = verifyHtml(html);
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/render-blocking local stylesheet/);
    expect(result.errors.join(" ")).toMatch(/non-blocking pattern/);
  });

  it("ignores the noscript fallback when scanning for blocking links", () => {
    expect(verifyHtml(inlineCriticalCss(BASE_HTML)).ok).toBe(true);
  });

  it("rejects a document with no noscript fallback", () => {
    const html = inlineCriticalCss(BASE_HTML).replace(
      /<noscript><link rel="stylesheet"[^>]*><\/noscript>/g,
      ""
    );
    expect(verifyHtml(html).errors.join(" ")).toMatch(/noscript/);
  });
});

describe("critical-css — verifyDist (fixtures)", () => {
  const fixtures: string[] = [];
  afterAll(() => {
    for (const dir of fixtures) rmSync(dir, { recursive: true, force: true });
  });

  it("recursively checks every HTML page and reports failures by file", () => {
    const dir = mkdtempSync(join(tmpdir(), "sdm-critical-"));
    fixtures.push(dir);
    mkdirSync(join(dir, "sub"), { recursive: true });
    writeFileSync(join(dir, "index.html"), inlineCriticalCss(BASE_HTML));
    writeFileSync(join(dir, "sub", "page.html"), BASE_HTML); // not transformed
    writeFileSync(join(dir, "notes.txt"), "ignored");

    const files = listHtmlFiles(dir).map((file) =>
      file.replace(/\\/g, "/").slice(file.indexOf(dir) + dir.length + 1)
    );
    expect(files).toEqual(["index.html", "sub/page.html"]);

    const report = verifyDist(dir);
    expect(report.pageCount).toBe(2);
    expect(report.failures.map((page) => page.file)).toEqual(["sub/page.html"]);
    expect(report.failures[0].errors[0]).toMatch(/missing inline/);
  });

  it("returns an empty report for a missing directory", () => {
    const report = verifyDist(join(tmpdir(), "sdm-does-not-exist"));
    expect(report.pageCount).toBe(0);
    expect(report.failures).toEqual([]);
  });
});

describe("critical-css — wiring", () => {
  const config = readFileSync(join(ROOT, ".vitepress/config.ts"), "utf8");
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

  it("registers the transformHtml hook in the VitePress config", () => {
    expect(config).toContain('from "../scripts/critical-css.mjs"');
    expect(config).toContain("transformHtml: createCriticalCssTransformHtml()");
  });

  it("exposes a check script and runs it in build:local / check:all", () => {
    expect(pkg.scripts["check:critical-css"]).toContain(
      "scripts/critical-css.mjs"
    );
    expect(pkg.scripts["build:local"]).toContain("npm run check:critical-css");
    expect(pkg.scripts["check:all"]).toContain("npm run check:critical-css");
  });
});

describe.skipIf(!existsSync(DIST))(
  "Task 4.1.6 — generated build output",
  () => {
    it("inlines critical CSS in every emitted HTML page", () => {
      const report = verifyDist(DIST);
      expect(report.pageCount).toBeGreaterThan(0);
      expect(
        report.failures.map((page) => `${page.file}: ${page.errors.join(", ")}`)
      ).toEqual([]);
    });

    it("keeps the homepage self-styled before the full CSS arrives", () => {
      const html = readFileSync(join(DIST, "index.html"), "utf8");
      expect(html).toContain(`<style ${CRITICAL_CSS_ATTRIBUTE}>`);
      expect(html).toContain('media="print" onload="this.media=\'all\'"');
      expect(html).toContain("<noscript>");
      expect(html).not.toContain(
        '<link rel="preload stylesheet" href="/assets/theme.'
      );
    });

    it("inlines on pages that mention the marker attribute in their content", () => {
      // OPTIMIZATION-TASKS.html renders the attribute name as escaped inline
      // code; that prose must never suppress the real inline block.
      const html = readFileSync(join(DIST, "OPTIMIZATION-TASKS.html"), "utf8");
      expect(html).toContain("&lt;style data-vp-critical-css&gt;");
      expect(html).toContain(`<style ${CRITICAL_CSS_ATTRIBUTE}>`);
      expect(verifyHtml(html).ok).toBe(true);
    });
  }
);
