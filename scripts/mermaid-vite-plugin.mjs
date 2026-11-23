/**
 * mermaid-vite-plugin.mjs — Task 4.1.7: the build-side pieces needed to run
 * `vitepress-plugin-mermaid` WITHOUT its `withMermaid()` wrapper.
 *
 * `withMermaid()` injects `import Mermaid from '.../Mermaid.vue'` into
 * VitePress' app entry. Because Mermaid.vue statically imports the whole
 * `mermaid` engine, that made 20+ diagram chunks module preload on *every*
 * page — even pages with no diagrams. We keep only the two useful pieces:
 *
 *   1. `MermaidMarkdown` (the markdown-it fence rule) — wired in config.ts.
 *   2. `virtual:mermaid-config` — supplied by this tiny Vite plugin so the
 *      lazily imported Mermaid.vue can still read its settings.
 *
 * The heavy `<Mermaid>` component itself is registered lazily by the theme
 * (see `.vitepress/theme/composables/useMermaidLazy.ts`).
 */

/** Virtual module id imported by vitepress-plugin-mermaid's Mermaid.vue. */
export const MERMAID_VIRTUAL_ID = "virtual:mermaid-config";

/** Same defaults the plugin ships when `withMermaid({})` is used. */
export const MERMAID_DEFAULTS = Object.freeze({
  securityLevel: "loose",
  startOnLoad: false,
});

/** Pre-bundling these in dev mirrors `withMermaid()`'s own config. */
export const MERMAID_OPTIMIZE_DEPS = Object.freeze([
  "@braintree/sanitize-url",
  "dayjs",
  "debug",
  "cytoscape-cose-bilkent",
  "cytoscape",
]);

/** Resolves mermaid's optional deps the same way `withMermaid()` does. */
export const MERMAID_RESOLVE_ALIASES = Object.freeze({
  "dayjs/plugin/advancedFormat.js": "dayjs/esm/plugin/advancedFormat",
  "dayjs/plugin/customParseFormat.js": "dayjs/esm/plugin/customParseFormat",
  "dayjs/plugin/isoWeek.js": "dayjs/esm/plugin/isoWeek",
  "cytoscape/dist/cytoscape.umd.js": "cytoscape/dist/cytoscape.esm.js",
});

/**
 * Minimal replacement for the plugin's virtual-config plugin. It deliberately
 * does NOT do the app-entry transform that statically imports Mermaid.vue.
 *
 * @param {Record<string, unknown>} [config] overrides for the defaults
 */
export function createMermaidVirtualConfigPlugin(config = {}) {
  const resolvedId = `\0${MERMAID_VIRTUAL_ID}`;
  const source = `export default ${JSON.stringify({
    ...MERMAID_DEFAULTS,
    ...config,
  })};`;
  return {
    name: "sdm-mermaid-virtual-config",
    resolveId(id) {
      return id === MERMAID_VIRTUAL_ID ? resolvedId : null;
    },
    load(id) {
      return id === resolvedId ? source : null;
    },
  };
}
