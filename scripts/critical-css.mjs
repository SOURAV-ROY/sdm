/**
 * critical-css.mjs — Task 4.1.6: inline the above-the-fold ("critical") CSS in
 * every HTML page VitePress emits, and make the full theme stylesheet load
 * without blocking first paint.
 *
 * VitePress 1.6.4 does not inline critical CSS on its own — it emits one
 * render-blocking `<link rel="preload stylesheet" href="/assets/theme.*.css">`
 * per page. This module plugs into VitePress' `transformHtml` build hook (see
 * `.vitepress/config.ts`) and rewrites each rendered document:
 *
 *   1. inject a small `<style data-vp-critical-css>` block before the
 *      stylesheet links (theme colours, base layout, fixed nav, hero, …), and
 *   2. convert the full theme CSS link to the non-blocking `media="print"`
 *      pattern with a `<noscript>` fallback.
 *
 * Everything here is side-effect free apart from the CLI in `main()` so the
 * transform and the build-output assertions can be unit-tested without a full
 * build. The same functions back the `check:critical-css` npm script.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
export const ROOT = path.resolve(path.dirname(__filename), "..");

/** Marker attribute that identifies our inline block in build output. */
export const CRITICAL_CSS_ATTRIBUTE = "data-vp-critical-css";

/**
 * Above-the-fold styles, derived from VitePress' base variables and
 * `.vitepress/theme/custom.css`. Kept deliberately small (~1.5 KB) and
 * self-contained: it must render a usable first screen before the full
 * stylesheet arrives, then the full stylesheet simply overrides it.
 */
export const CRITICAL_CSS = `
:root{--vp-c-bg:#fff;--vp-c-bg-alt:#f6f6f7;--vp-c-bg-elv:#fff;--vp-c-text-1:#213547;--vp-c-text-2:#476582;--vp-c-text-3:#5c6672;--vp-c-divider:#e2e2e3;--vp-c-divider-light:rgba(60,60,67,.09);--vp-c-brand-1:#03694b;--vp-c-brand-2:#10b981;--vp-c-brand-3:#34d399;--vp-c-brand-soft:rgba(16,185,129,.14);--vp-nav-height:64px;--vp-layout-max-width:100%;--vp-font-family-base:"Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.dark{--vp-c-bg:#1b1b1f;--vp-c-bg-alt:#161618;--vp-c-bg-elv:#202127;--vp-c-text-1:#f6f6f7;--vp-c-text-2:#c2c2c7;--vp-c-text-3:#a6a6ae;--vp-c-divider:#414350;--vp-c-divider-light:rgba(82,82,89,.26);--vp-c-brand-1:#10b981;--vp-c-brand-2:#34d399;--vp-c-brand-3:#6ee7b7;--vp-c-brand-soft:rgba(52,211,153,.14)}
*,*::before,*::after{box-sizing:border-box}
html{scroll-padding-top:var(--vp-nav-height,64px);-webkit-text-size-adjust:100%}
body{margin:0;background:var(--vp-c-bg);color:var(--vp-c-text-1);font-family:var(--vp-font-family-base);line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:var(--vp-c-brand-1);text-decoration:none}
img,svg{max-width:100%}
.VPNavBar{position:fixed;top:0;left:0;width:100%;z-index:100;background-color:var(--vp-c-bg);border-bottom:1px solid var(--vp-c-divider-light)}
.VPContent{padding-top:var(--vp-nav-height,64px)}
.VPLocalNav,.VPSidebar{top:var(--vp-nav-height,64px)}
.VPHomeHero,.VPHero{display:flex;flex-direction:column;align-items:center}
.VPHero .name{background:linear-gradient(135deg,var(--vp-c-brand-1) 20%,var(--vp-c-brand-2) 80%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.vp-doc h1,.vp-doc h2{border-bottom:1px solid var(--vp-c-divider-light);padding-bottom:.2em}
`;

/** Selectors/declarations that must survive in a valid critical block. */
export const CRITICAL_CSS_MARKERS = Object.freeze([
  "--vp-c-bg",
  "--vp-c-brand-1",
  ".VPNavBar",
  "box-sizing",
]);

/**
 * Pattern for the actual inline tag — also the single source of truth for the
 * idempotency guard and the build-output verifier.
 */
const CRITICAL_STYLE_TAG_SOURCE = `<style\\b[^>]*\\b${CRITICAL_CSS_ATTRIBUTE}\\b[^>]*>`;

/**
 * True when the document already carries our inline critical block.
 *
 * Match a real `<style>` tag, not the bare marker string: page content can
 * mention the attribute (e.g. the task notes written with inline code, which
 * render as `&lt;style data-vp-critical-css&gt;`). A substring check wrongly
 * classified such pages as already transformed and left their stylesheet
 * render-blocking.
 */
export function htmlHasCriticalCss(html) {
  return new RegExp(CRITICAL_STYLE_TAG_SOURCE, "i").test(String(html ?? ""));
}

/** Build the inline <style> tag, escaping any closing-tag sequence in CSS. */
export function criticalStyleTag(css = CRITICAL_CSS) {
  const safe = String(css ?? "").replace(/<\/style/gi, "<\\/style");
  return `<style ${CRITICAL_CSS_ATTRIBUTE}>${safe.trim()}</style>`;
}

/**
 * Return the href when a `<link>` tag is a VitePress-emitted, still-blocking
 * local CSS stylesheet (theme.css). External fonts, the vp-icons placeholder
 * and already-optimised links are ignored.
 */
export function builtCssHref(tag) {
  const t = String(tag ?? "");
  if (!/\brel\s*=\s*"[^"]*\bstylesheet\b[^"]*"/i.test(t)) return null;
  if (/\bmedia\s*=|\bonload\s*=/.test(t)) return null;
  const match = /\bhref\s*=\s*"([^"]+)"/i.exec(t);
  if (!match) return null;
  const href = match[1];
  return /^\/?assets\/[^"'<>\s]+\.css(?:[?#][^"'<>\s]*)?$/i.test(href)
    ? href
    : null;
}

/** Preload + non-blocking stylesheet + no-JS fallback for one CSS href. */
export function nonBlockingCssLinks(href) {
  return [
    `<link rel="preload" as="style" href="${href}">`,
    `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'">`,
    `<noscript><link rel="stylesheet" href="${href}"></noscript>`,
  ].join("\n    ");
}

/**
 * Inject the critical <style> block into a rendered HTML document and, by
 * default, make the full stylesheet non-blocking. Idempotent: already
 * transformed documents are returned untouched.
 *
 * @param {string} html
 * @param {{css?: string, makeStylesheetNonBlocking?: boolean}} [options]
 * @returns {string}
 */
export function inlineCriticalCss(html, options = {}) {
  const { css = CRITICAL_CSS, makeStylesheetNonBlocking = true } =
    options ?? {};
  const source = String(html ?? "");
  if (!source || htmlHasCriticalCss(source)) return source;

  // Insert before the first stylesheet link so the inline rules are parsed as
  // early as possible; fall back to the end of <head> for unusual documents.
  const anchor = /<link\b[^>]*\brel\s*=\s*"[^"]*stylesheet[^"]*"[^>]*>/i.exec(
    source
  );
  let out;
  if (anchor) {
    out =
      source.slice(0, anchor.index) +
      criticalStyleTag(css) +
      "\n    " +
      source.slice(anchor.index);
  } else if (source.includes("</head>")) {
    out = source.replace("</head>", `    ${criticalStyleTag(css)}\n  </head>`);
  } else {
    out = source + criticalStyleTag(css);
  }

  if (makeStylesheetNonBlocking) {
    out = out.replace(/<link\b[^>]*>/gi, (tag) => {
      const href = builtCssHref(tag);
      return href ? nonBlockingCssLinks(href) : tag;
    });
  }
  return out;
}

/**
 * VitePress `transformHtml` hook factory. The hook's extra arguments are
 * intentionally unused — the transform only needs the rendered markup.
 *
 * @param {{css?: string, makeStylesheetNonBlocking?: boolean}} [options]
 * @returns {(code: string) => string}
 */
export function createCriticalCssTransformHtml(options = {}) {
  return (code) => inlineCriticalCss(prioritizeHomeImages(code), options);
}

function setHtmlAttribute(tag, name, value) {
  const attribute = new RegExp(`\\s${name}="[^"]*"`, "i");
  const replacement = ` ${name}="${value}"`;
  return attribute.test(tag)
    ? tag.replace(attribute, replacement)
    : tag.replace(/>$/, `${replacement}>`);
}

export function prioritizeHomeImages(html) {
  return String(html ?? "").replace(/<img\b[^>]*>/gi, (tag) => {
    if (
      /\bclass="[^"]*\bimage-src\b[^"]*"/i.test(tag) &&
      /\bsrc="\/logo-hero-192\.webp"/i.test(tag)
    ) {
      return [
        ["width", "192"],
        ["height", "192"],
        ["fetchpriority", "high"],
        [
          "srcset",
          "/logo-hero-192.webp 192w, /logo-hero-384.webp 384w, /logo-hero-640.webp 640w",
        ],
        ["sizes", "(max-width: 640px) 192px, 320px"],
      ].reduce(
        (updated, [name, value]) => setHtmlAttribute(updated, name, value),
        tag
      );
    }

    if (
      /\bclass="[^"]*\blogo\b[^"]*"/i.test(tag) &&
      /\bsrc="\/logo-hero-192\.webp"/i.test(tag)
    ) {
      return setHtmlAttribute(
        setHtmlAttribute(tag, "width", "24"),
        "height",
        "24"
      );
    }
    return tag;
  });
}

/**
 * Assert that a rendered document actually contains inlined critical CSS and
 * no render-blocking local stylesheet.
 *
 * @param {string} html
 * @returns {{ok: boolean, errors: string[]}}
 */
export function verifyHtml(html) {
  const source = String(html ?? "");
  const errors = [];

  const match = new RegExp(
    `${CRITICAL_STYLE_TAG_SOURCE}([\\s\\S]*?)<\\/style>`,
    "i"
  ).exec(source);
  if (!match) {
    errors.push("missing inline <style data-vp-critical-css> block");
  } else {
    const css = match[1];
    for (const marker of CRITICAL_CSS_MARKERS) {
      if (!css.includes(marker))
        errors.push(`critical CSS missing "${marker}"`);
    }
    if (css.trim().length < 300) {
      errors.push("inline critical CSS block is suspiciously small");
    }
  }

  // A <noscript> fallback is intentionally blocking — ignore it while looking
  // for stylesheets that would block first paint for JS-enabled visitors.
  const withoutNoscript = source.replace(
    /<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi,
    ""
  );
  const blocking = [...withoutNoscript.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => builtCssHref(tag));
  if (blocking.length) {
    errors.push(`${blocking.length} render-blocking local stylesheet link(s)`);
  }

  const nonBlocking =
    /<link\b[^>]*\brel="stylesheet"[^>]*\bmedia="print"[^>]*\bonload="this\.media='all'"[^>]*>/i.test(
      source
    );
  if (!nonBlocking) {
    errors.push("full stylesheet is not loaded via the non-blocking pattern");
  }

  if (!/<noscript>\s*<link\b[^>]*\brel="stylesheet"/i.test(source)) {
    errors.push("missing <noscript> stylesheet fallback");
  }

  return { ok: errors.length === 0, errors };
}

/** Recursively list emitted HTML files (sorted for deterministic reports). */
export function listHtmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (/\.html$/i.test(entry.name)) files.push(full);
    }
  };
  visit(dir);
  return files.sort();
}

/** Verify every HTML file in a built dist directory. */
export function verifyDist(distDir) {
  const pages = listHtmlFiles(distDir).map((file) => ({
    file: path.relative(distDir, file).replace(/\\/g, "/"),
    ...verifyHtml(fs.readFileSync(file, "utf8")),
  }));
  return {
    distDir,
    pageCount: pages.length,
    failures: pages.filter((page) => !page.ok),
    pages,
  };
}

function main() {
  const distDir = path.join(ROOT, ".vitepress", "dist");
  if (!fs.existsSync(distDir)) {
    console.error(`✕ ${distDir} not found — run \`npm run build\` first.`);
    process.exit(1);
  }

  const report = verifyDist(distDir);
  console.log(
    `\n🔍 Critical CSS report — ${report.pageCount} HTML page(s) in ${path.relative(ROOT, distDir)}`
  );

  if (report.failures.length) {
    console.error(`\n✕ ${report.failures.length} page(s) failed verification:`);
    for (const page of report.failures.slice(0, 20)) {
      console.error(`  • ${page.file}`);
      for (const error of page.errors) console.error(`      - ${error}`);
    }
    if (report.failures.length > 20) {
      console.error(`  … and ${report.failures.length - 20} more`);
    }
    process.exit(1);
  }

  if (!report.pageCount) {
    console.error("\n✕ no HTML pages found — run `npm run build` first.");
    process.exit(1);
  }

  console.log("  ✓ inline critical <style> in every page");
  console.log(
    "  ✓ full stylesheet loads non-blocking with a <noscript> fallback"
  );
  console.log("\n✓ Critical CSS is inlined in all build output pages.");
}

// Only run the CLI when executed directly (not when imported by tests/config).
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    main();
  } catch (err) {
    console.error("check-critical-css.mjs failed:", err);
    process.exit(1);
  }
}
