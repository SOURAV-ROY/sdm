/**
 * useMermaidLazy — Task 4.1.7: load the Mermaid engine chunk only when the
 * FIRST `.mermaid` block approaches the viewport.
 *
 * The `vitepress-plugin-mermaid` renderer (Mermaid.vue) statically imports the
 * whole `mermaid` package. We therefore do NOT let the plugin register it in
 * VitePress' app entry (see `scripts/mermaid-vite-plugin.mjs`); instead this
 * module registers a synchronous placeholder component and performs a single
 * `import("vitepress-plugin-mermaid/Mermaid.vue")` from the intersection
 * callback. Every placeholder on the page swaps to the real renderer once
 * that shared promise resolves.
 *
 * Keeping the import in this module (rather than in index.ts) also lets Vite
 * treat Mermaid.vue + mermaid + its diagram definitions as one lazy chunk, so
 * no Mermaid chunk is emitted as a module preload in the built HTML.
 */

import { defineComponent, h, shallowRef, type Component } from "vue";
import { observeOnce } from "./useLazyOnVisible";

/** Selector used by the Markdown renderer and by the a11y labeling pass. */
export const MERMAID_BLOCK_SELECTOR = ".mermaid";

/** Preload margin for the first diagram (matches the previous gate). */
export const MERMAID_ROOT_MARGIN = "300px";

/** Shared, reactive handle to the real renderer (null until the chunk loads). */
export const mermaidComponent = shallowRef<Component | null>(null);

let loadPromise: Promise<Component> | null = null;

/**
 * Import the real Mermaid renderer exactly once per page session. Unwraps a
 * module namespace and stores the component in the shared ref so all diagram
 * placeholders upgrade together.
 */
export function loadMermaidComponent(): Promise<Component> {
  if (!loadPromise) {
    loadPromise = import("vitepress-plugin-mermaid/Mermaid.vue")
      .then((module) => {
        const component = (module as { default?: Component }).default ?? module;
        mermaidComponent.value = component as Component;
        return component as Component;
      })
      .catch((error) => {
        // Allow a retry if the chunk request failed transiently.
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise;
}

/** First Mermaid block in document order, or null when the page has none. */
export function firstMermaidBlock(root: ParentNode = document): Element | null {
  return root.querySelector(MERMAID_BLOCK_SELECTOR);
}

/**
 * Arm a single observer on the first Mermaid block. Returns a disposer so a
 * route change can detach it. Pages without diagrams never touch the chunk.
 */
export function armMermaidLoader(root: ParentNode = document): () => void {
  const first = firstMermaidBlock(root);
  if (!first) return () => {};
  return observeOnce(
    first,
    () => void loadMermaidComponent(),
    MERMAID_ROOT_MARGIN
  );
}

/**
 * The component registered as `<Mermaid>`. It is fully synchronous so SSR and
 * hydration render the same placeholder; no chunk is requested until
 * `armMermaidLoader()` fires.
 */
export function createLazyMermaid(): Component {
  return defineComponent({
    name: "LazyMermaid",
    inheritAttrs: false,
    setup(_props, { attrs }) {
      return () =>
        mermaidComponent.value
          ? h(mermaidComponent.value, attrs)
          : h(
              "div",
              {
                class: ["mermaid", "sdm-lazy", "sdm-lazy--mermaid"],
                "data-sdm-lazy": "Mermaid",
                "aria-busy": "true",
              },
              [h("span", { class: "sdm-sr-only" }, "Loading diagram")]
            );
    },
  });
}

/** Test-only reset for the module-level import cache/ref. */
export function resetMermaidLoaderForTests(): void {
  loadPromise = null;
  mermaidComponent.value = null;
}
