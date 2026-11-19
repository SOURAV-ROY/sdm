/**
 * Unit tests for usePrintStyle — Task 3.1.9 (print-friendly CSS).
 *
 * Run with:  npx vitest run tests/composables/usePrintStyle.spec.ts
 *
 * Covers:
 *   • Marker constants and selector manifests
 *   • isPrintHiddenSelector / formatSelectorGroup
 *   • buildPrintCss — generated rule content and structure
 *   • usePrintStyle — reactive summary
 *   • CSS SYNC GUARD — custom.css matches buildPrintCss() exactly between markers
 *   • CSS CONTENT — the rules actually hide nav/sidebar and widen content
 */

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  PRINT_CONTENT_SELECTORS,
  PRINT_HIDE_SELECTORS,
  PRINT_MARKER_END,
  PRINT_MARKER_START,
  PRINT_NEUTRAL_SELECTORS,
  PRINT_PADDING_RESET_SELECTORS,
  PRINT_SOLID_TEXT_SELECTORS,
  buildPrintCss,
  formatSelectorGroup,
  isPrintHiddenSelector,
  usePrintStyle,
} from "../../.vitepress/theme/composables/usePrintStyle";

const CUSTOM_CSS = path.resolve(__dirname, "../../.vitepress/theme/custom.css");

describe("marker constants", () => {
  it("uses distinct, grep-friendly markers", () => {
    expect(PRINT_MARKER_START).toBe("/* PRINT-STYLES:START */");
    expect(PRINT_MARKER_END).toBe("/* PRINT-STYLES:END */");
    expect(PRINT_MARKER_START).not.toBe(PRINT_MARKER_END);
  });
});

describe("selector manifests", () => {
  it("are frozen arrays of non-empty selectors", () => {
    for (const list of [
      PRINT_HIDE_SELECTORS,
      PRINT_PADDING_RESET_SELECTORS,
      PRINT_CONTENT_SELECTORS,
      PRINT_SOLID_TEXT_SELECTORS,
      PRINT_NEUTRAL_SELECTORS,
    ]) {
      expect(Object.isFrozen(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
      for (const selector of list) {
        expect(typeof selector).toBe("string");
        expect(selector.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("hides the VitePress nav and both sidebar variants", () => {
    for (const selector of [
      ".VPNav",
      ".VPNavBar",
      ".VPSidebar",
      ".VPLocalNav",
    ]) {
      expect(PRINT_HIDE_SELECTORS).toContain(selector);
    }
  });

  it("hides every floating widget that would print on every page", () => {
    for (const selector of [
      ".reading-progress-container",
      ".prog-tracker",
      ".system-particles-container",
      ".sdm-difficulty-filter",
      ".sdm-search-synonyms",
      ".sdm-completion-card",
    ]) {
      expect(PRINT_HIDE_SELECTORS).toContain(selector);
    }
  });

  it("has no duplicate hide selectors", () => {
    expect(new Set(PRINT_HIDE_SELECTORS).size).toBe(
      PRINT_HIDE_SELECTORS.length
    );
  });

  it("widens the documented content wrappers", () => {
    expect(PRINT_CONTENT_SELECTORS).toContain(".VPDoc .content-container");
    expect(PRINT_CONTENT_SELECTORS).toContain(".VPDoc .content");
  });
});

describe("isPrintHiddenSelector", () => {
  it("recognizes manifest entries", () => {
    expect(isPrintHiddenSelector(".VPNav")).toBe(true);
    expect(isPrintHiddenSelector(".prog-tracker")).toBe(true);
  });

  it("rejects unknown selectors", () => {
    expect(isPrintHiddenSelector(".vp-doc")).toBe(false);
    expect(isPrintHiddenSelector("")).toBe(false);
  });
});

describe("formatSelectorGroup", () => {
  it("indents and comma-separates selectors across lines", () => {
    const result = formatSelectorGroup([".a", ".b"]);
    expect(result).toBe("  .a,\n  .b");
  });

  it("returns an empty string for an empty list", () => {
    expect(formatSelectorGroup([])).toBe("");
  });
});

describe("buildPrintCss", () => {
  const css = buildPrintCss();

  it("is a single @media print block", () => {
    expect(css.startsWith("@media print {")).toBe(true);
    expect(css.endsWith("}")).toBe(true);
    expect(css.match(/@media print/g)).toHaveLength(1);
  });

  it("sets a sensible @page margin", () => {
    expect(css).toContain("@page");
    expect(css).toContain("margin: 16mm");
  });

  it("hides nav/sidebar/widgets with display:none !important", () => {
    expect(css).toContain(`${PRINT_HIDE_SELECTORS.join(",\n  ")} {`);
    const hideBlock = css.slice(css.indexOf("display: none !important"));
    expect(hideBlock.startsWith("display: none !important")).toBe(true);
  });

  it("removes fixed-nav padding and widens content", () => {
    expect(css).toContain(".VPContent.has-sidebar {");
    expect(css).toContain("max-width: none !important");
    expect(css).toContain("width: 100% !important");
  });

  it("forces a neutral print palette", () => {
    expect(css).toContain("background: #fff !important");
    expect(css).toContain("color: #000 !important");
  });

  it("makes gradient text solid so it stays visible", () => {
    expect(css).toContain("-webkit-text-fill-color: #000 !important");
    expect(css).toContain(PRINT_SOLID_TEXT_SELECTORS.join(",\n  "));
  });

  it("neutralizes dark tables and callouts for legible print", () => {
    expect(css).toContain(PRINT_NEUTRAL_SELECTORS.join(",\n  "));
    expect(css).toContain("background: transparent !important");
    expect(css).toContain("border-color: #999 !important");
  });

  it("drops effects and avoids splitting code/diagrams", () => {
    expect(css).toContain("backdrop-filter: none !important");
    expect(css).toContain("break-inside: avoid");
    expect(css).toContain("page-break-inside: avoid");
    expect(css).toContain("break-after: avoid-page");
  });

  it("prints external link targets", () => {
    expect(css).toContain('.vp-doc a[href^="http"]::after');
    expect(css).toContain('content: " (" attr(href) ")"');
  });
});

describe("usePrintStyle", () => {
  it("exposes a reactive summary matching the manifests", () => {
    const info = usePrintStyle().value;
    expect(info.css).toBe(buildPrintCss());
    expect(info.hiddenCount).toBe(PRINT_HIDE_SELECTORS.length);
    expect(info.widenedCount).toBe(PRINT_CONTENT_SELECTORS.length);
    expect(info.isHidden(".VPSidebar")).toBe(true);
    expect(info.isHidden(".vp-doc")).toBe(false);
  });
});

describe("CUSTOM CSS SYNC GUARD", () => {
  const css = readFileSync(CUSTOM_CSS, "utf8");

  it("contains exactly one pair of print-style markers", () => {
    expect(css.split(PRINT_MARKER_START)).toHaveLength(2);
    expect(css.split(PRINT_MARKER_END)).toHaveLength(2);
    expect(css.indexOf(PRINT_MARKER_START)).toBeLessThan(
      css.indexOf(PRINT_MARKER_END)
    );
  });

  it("matches the generator output verbatim between the markers", () => {
    const start = css.indexOf(PRINT_MARKER_START) + PRINT_MARKER_START.length;
    const end = css.indexOf(PRINT_MARKER_END);
    const between = css.slice(start, end).trim();

    expect(between).toBe(buildPrintCss().trim());
  });

  it("places the print block after the reduced-motion rules", () => {
    expect(css.lastIndexOf("@media (prefers-reduced-motion")).toBeLessThan(
      css.indexOf(PRINT_MARKER_START)
    );
  });
});
