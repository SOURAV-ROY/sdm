/**
 * useLazyOnVisible — Task 4.1.4: code-split heavy components with dynamic
 * import() triggered by viewport intersection.
 *
 * `createLazyComponent()` returns a drop-in global component that renders a
 * lightweight placeholder first and only imports the real component once its
 * placeholder approaches the viewport. This keeps Mermaid and the 11
 * interactive visualizers out of the initial route bundle while preserving
 * the author-facing `<CAP />`, `<CDN />`, `<Mermaid />` markup unchanged.
 */

import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  type Component,
  type ShallowRef,
} from "vue";

export interface LazyComponentOptions {
  /** Author-facing component name, used in the placeholder's a11y text. */
  name: string;
  /** IntersectionObserver rootMargin — preload slightly before visible. */
  rootMargin?: string;
  /** Reserved placeholder height, e.g. "420px". */
  minHeight?: string;
  /** Extra class for the placeholder (used by Mermaid's a11y labeling). */
  placeholderClass?: string;
}

/**
 * Observe an element and call `onVisible` at most once. Falls back to loading
 * immediately when IntersectionObserver is unavailable (older browsers, SSR).
 * Returns a disposer suitable for onBeforeUnmount.
 */
export function observeOnce(
  element: Element,
  onVisible: () => void,
  rootMargin = "200px"
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onVisible();
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        onVisible();
      }
    },
    { rootMargin }
  );
  observer.observe(element);
  return () => observer.disconnect();
}

/**
 * Wrap an async loader in a component that defers invoking it until the
 * placeholder is near the viewport. The loaded component is held in a ref so
 * there is no ambiguity about when the dynamic import runs.
 */
export function createLazyComponent(
  loader: () => Promise<Component | { default: Component }>,
  options: LazyComponentOptions
): Component {
  return defineComponent({
    name: `Lazy${options.name}`,
    inheritAttrs: false,
    setup(_props, { attrs }) {
      const anchor = ref<HTMLElement | null>(null);
      const resolved: ShallowRef<Component | null> = shallowRef(null);
      let disposed = false;
      let dispose = () => {};

      const load = async () => {
        // Snapshot into a local — narrowing `resolved.value` here would
        // otherwise pin its type to `null` for the rest of the function.
        const alreadyResolved = resolved.value;
        if (alreadyResolved) return;
        const module = await loader();
        // A real dynamic import() resolves to a module namespace; unwrap its
        // default export before handing it to h().
        const component = (module as { default?: Component }).default ?? module;
        if (!disposed) resolved.value = component as Component;
      };

      onMounted(() => {
        if (!anchor.value) {
          void load();
          return;
        }
        dispose = observeOnce(
          anchor.value,
          () => void load(),
          options.rootMargin
        );
      });
      onBeforeUnmount(() => {
        disposed = true;
        dispose();
      });

      return () =>
        resolved.value
          ? h(resolved.value, attrs)
          : h(
              "div",
              {
                ref: anchor,
                class: [
                  "sdm-lazy",
                  `sdm-lazy--${options.name.toLowerCase()}`,
                  options.placeholderClass,
                ].filter(Boolean),
                style: options.minHeight
                  ? { minHeight: options.minHeight }
                  : undefined,
                "data-sdm-lazy": options.name,
                "aria-busy": "true",
              },
              [
                h(
                  "span",
                  { class: "sdm-sr-only" },
                  `Loading ${options.name} visualization`
                ),
              ]
            );
    },
  });
}
