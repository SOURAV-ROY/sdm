import { computed, type ComputedRef } from "vue";

/**
 * usePrintStyle — Task 3.1.9: print-friendly layout.
 *
 * VitePress 1.6 ships NO print stylesheet, so all print layout rules are ours.
 * `buildPrintCss()` is the single source of truth: it generates the exact
 * `@media print` block that is committed to `custom.css` between the
 * PRINT-STYLES markers. The unit tests verify the two never drift apart.
 *
 * Everything here is pure/SSR-safe — no browser globals are touched.
 */

/** Marker comments bracketing the generated block in `custom.css`. */
export const PRINT_MARKER_START = "/* PRINT-STYLES:START */";
export const PRINT_MARKER_END = "/* PRINT-STYLES:END */";

/**
 * Navigation, sidebars and floating/interactive chrome that must not appear
 * on paper. Component-scoped widgets are included here (global class
 * selectors still match scoped elements, which only add a `data-v-*` attr).
 */
export const PRINT_HIDE_SELECTORS: readonly string[] = Object.freeze([
  ".VPNav",
  ".VPNavBar",
  ".VPNavScreen",
  ".VPSidebar",
  ".VPLocalNav",
  ".VPLocalNavOutlineDropdown",
  ".VPFooter",
  ".VPDocAside",
  ".VPDocAsideOutline",
  ".VPSkipLink",
  ".VPDocFooter .edit-info",
  ".VPDocFooter .prev-next",
  ".reading-progress-container",
  ".prog-tracker",
  ".sdm-xp-badge",
  ".sdm-streak-badge",
  ".sdm-achievements",
  ".system-particles-container",
  ".sdm-difficulty-filter",
  ".sdm-search-synonyms",
  ".sdm-completion-card",
  ".sdm-reading-time",
  ".sdm-code-copy",
  ".math-formula__copy",
  ".math-formula__status",
  ".mermaid-toolbar",
  ".mermaid-block__text-view",
  ".diff-badge__tooltip",
  ".diff-badge__inline",
  ".sdm-suggest-edit",
]);

/** Content wrappers that must reclaim the space reserved for fixed chrome. */
export const PRINT_PADDING_RESET_SELECTORS: readonly string[] = Object.freeze([
  ".VPContent",
  ".VPContent.has-sidebar",
]);

/** Content wrappers widened to fill the printed page. */
export const PRINT_CONTENT_SELECTORS: readonly string[] = Object.freeze([
  ".VPDoc .container",
  ".VPDoc .content-container",
  ".VPDoc .content",
]);

/** Gradient text would print invisible (transparent fill) — force it solid. */
export const PRINT_SOLID_TEXT_SELECTORS: readonly string[] = Object.freeze([
  ".VPHomeHero .name",
  ".gradient-text",
]);

/**
 * Dark/coloured surfaces that would waste ink or print light-on-light.
 * Neutralized to transparent with black text for paper.
 */
export const PRINT_NEUTRAL_SELECTORS: readonly string[] = Object.freeze([
  ".vp-doc table",
  ".vp-doc th",
  ".vp-doc td",
  ".vp-doc blockquote",
  ".vp-doc .custom-block",
  ".vp-doc .custom-block-title",
  ".vp-doc pre",
  ".vp-code",
]);

/** Whether a selector is part of the print-hide manifest. */
export function isPrintHiddenSelector(selector: string): boolean {
  return PRINT_HIDE_SELECTORS.includes(selector);
}

/** Format a selector list as a comma-separated multi-line CSS group. */
export function formatSelectorGroup(selectors: readonly string[]): string {
  return selectors.map((s) => `  ${s}`).join(",\n");
}

/**
 * Generate the complete `@media print` block. The returned string is inserted
 * verbatim between the PRINT-STYLES markers in `custom.css`.
 */
export function buildPrintCss(): string {
  const hide = formatSelectorGroup(PRINT_HIDE_SELECTORS);
  const pad = formatSelectorGroup(PRINT_PADDING_RESET_SELECTORS);
  const wide = formatSelectorGroup(PRINT_CONTENT_SELECTORS);
  const solid = formatSelectorGroup(PRINT_SOLID_TEXT_SELECTORS);
  const neutral = formatSelectorGroup(PRINT_NEUTRAL_SELECTORS);

  return `@media print {
  @page {
    size: auto;
    margin: 16mm;
  }

  /* Navigation, sidebars and interactive chrome are screen-only. */
${hide} {
    display: none !important;
  }

  /* Reclaim the space reserved for the fixed navigation bar. */
${pad} {
    padding: 0 !important;
  }

  /* Widen documentation to the full printable page. */
${wide} {
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
  }

  /* Neutral palette — printers rarely render dark backgrounds. */
  body,
  .VPContent,
  .VPDoc .content {
    background: #fff !important;
    color: #000 !important;
    box-shadow: none !important;
  }

  /* Gradient-clipped text prints transparent; force a solid fill. */
${solid} {
    background: none !important;
    color: #000 !important;
    -webkit-text-fill-color: #000 !important;
  }

  /* Neutralize dark/coloured surfaces so text stays legible on paper. */
${neutral} {
    background: transparent !important;
    color: #000 !important;
    border-color: #999 !important;
  }

  /* Drop effects and motion that do not translate to paper. */
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
    backdrop-filter: none !important;
    text-shadow: none !important;
  }

  /* Keep images and diagrams inside the printable area. */
  img,
  svg {
    max-width: 100% !important;
    height: auto !important;
  }

  /* Show destination URLs for external links in the body. */
  .vp-doc a[href^="http"]::after {
    content: " (" attr(href) ")";
    font-size: 0.85em;
    font-weight: 400;
    color: #444;
  }

  /* Avoid orphaned headings and split code blocks/diagrams/tables. */
  h1,
  h2,
  h3,
  h4 {
    break-after: avoid-page;
    page-break-after: avoid;
  }

  p,
  li,
  blockquote {
    orphans: 3;
    widows: 3;
  }

  pre,
  .vp-code,
  .mermaid-block,
  .viz-container,
  figure,
  table {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}`;
}

export interface PrintStyleInfo {
  /** Generated CSS text. */
  css: string;
  /** Number of selectors hidden in print. */
  hiddenCount: number;
  /** Number of content wrappers widened in print. */
  widenedCount: number;
  /** Whether a selector is hidden (bound helper). */
  isHidden: (selector: string) => boolean;
}

/** Reactive view of the print-style manifest for callers that want it. */
export function usePrintStyle(): ComputedRef<PrintStyleInfo> {
  return computed(() => ({
    css: buildPrintCss(),
    hiddenCount: PRINT_HIDE_SELECTORS.length,
    widenedCount: PRINT_CONTENT_SELECTORS.length,
    isHidden: isPrintHiddenSelector,
  }));
}
