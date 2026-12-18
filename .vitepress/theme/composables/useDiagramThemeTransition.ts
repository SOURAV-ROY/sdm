import { isReducedMotion } from "./useReducedMotion";

export const DIAGRAM_FADE_CLASS = "sdm-diagram-fade";
/** How long diagrams stay faded while Mermaid.vue re-renders them. */
export const DIAGRAM_FADE_HOLD_MS = 800;
/** Poll interval while waiting for re-rendered SVGs to come back. */
const HEIGHT_POLL_MS = 100;
/** Give up waiting for SVGs after this long and release frozen heights. */
const HEIGHT_RELEASE_MAX_MS = 4000;

export interface DiagramThemeTransitionOptions {
  /** Override how long the fade-out is held before fading back in. */
  fadeHoldMs?: number;
}

interface FrozenDiagram {
  el: HTMLElement;
  height: string;
  overflow: string;
}

/**
 * Smooths the diagram "jump" on theme (dark/light) switches.
 *
 * Every mounted `Mermaid.vue` instance observes `<html>` attribute changes
 * and re-renders its SVG when the `dark` class flips. Two visible artifacts
 * result:
 *
 * 1. The SVG swap is instant, so the section visibly jumps even though only
 *    colors changed. This module watches for the same `dark` toggle and
 *    briefly fades every `.mermaid` container out and back in, covering the
 *    async re-render window.
 * 2. While re-rendering, each `.mermaid` container transiently collapses to
 *    height 0 before the new SVG is inserted. The document reflows and the
 *    browser's scroll anchoring shifts the viewport — perceived as the page
 *    "auto scrolling". To prevent this, each rendered diagram's height is
 *    pinned via an inline `height` + `overflow: hidden` for the duration of
 *    the swap and released once every diagram has an SVG again (or after a
 *    timeout).
 *
 * Respects `prefers-reduced-motion` — returns a no-op cleanup when set.
 */
export function initDiagramThemeTransition(
  target: HTMLElement = typeof document !== "undefined"
    ? document.documentElement
    : (null as any),
  options: DiagramThemeTransitionOptions = {}
): () => void {
  if (
    typeof window === "undefined" ||
    !target ||
    typeof MutationObserver === "undefined"
  ) {
    return () => {};
  }

  if (isReducedMotion()) {
    return () => {};
  }

  const holdMs = options.fadeHoldMs ?? DIAGRAM_FADE_HOLD_MS;
  const doc = target.ownerDocument;
  let isDark = target.classList.contains("dark");
  let restoreTimer: ReturnType<typeof setTimeout> | null = null;
  let heightPollTimer: ReturnType<typeof setInterval> | null = null;
  let frozenDiagrams: FrozenDiagram[] = [];

  const releaseHeights = () => {
    frozenDiagrams.forEach(({ el, height, overflow }) => {
      el.style.height = height;
      el.style.overflow = overflow;
    });
    frozenDiagrams = [];
  };

  const freezeDiagramHeights = () => {
    releaseHeights();
    doc.querySelectorAll<HTMLElement>(".mermaid").forEach((el) => {
      // Lazy placeholders (`sdm-lazy`) don't re-render on theme change.
      if (el.classList.contains("sdm-lazy")) return;
      const height = el.getBoundingClientRect().height;
      if (height <= 0) return;
      // Pin the border-box height (global box-sizing is border-box) so the
      // container neither collapses nor grows while its SVG is swapped.
      // overflow:hidden guards against a transiently larger re-render.
      frozenDiagrams.push({
        el,
        height: el.style.height,
        overflow: el.style.overflow,
      });
      el.style.height = `${Math.ceil(height)}px`;
      el.style.overflow = "hidden";
    });

    if (frozenDiagrams.length === 0) return;

    const deadline = Date.now() + HEIGHT_RELEASE_MAX_MS;
    heightPollTimer = setInterval(() => {
      const settled = frozenDiagrams.every(
        ({ el }) => !el.isConnected || el.querySelector("svg") !== null
      );
      if (settled || Date.now() >= deadline) {
        if (heightPollTimer !== null) {
          clearInterval(heightPollTimer);
          heightPollTimer = null;
        }
        releaseHeights();
      }
    }, HEIGHT_POLL_MS);
  };

  const fadeDiagrams = () => {
    freezeDiagramHeights();
    doc
      .querySelectorAll(".mermaid")
      .forEach((el) => el.classList.add(DIAGRAM_FADE_CLASS));
    if (restoreTimer !== null) clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => {
      doc
        .querySelectorAll(`.${DIAGRAM_FADE_CLASS}`)
        .forEach((el) => el.classList.remove(DIAGRAM_FADE_CLASS));
      restoreTimer = null;
    }, holdMs);
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (
        mutation.type === "attributes" &&
        mutation.attributeName === "class"
      ) {
        const currentlyDark = target.classList.contains("dark");
        if (currentlyDark !== isDark) {
          isDark = currentlyDark;
          fadeDiagrams();
        }
      }
    }
  });

  observer.observe(target, {
    attributes: true,
    attributeFilter: ["class"],
  });

  return () => {
    observer.disconnect();
    if (restoreTimer !== null) {
      clearTimeout(restoreTimer);
      restoreTimer = null;
    }
    if (heightPollTimer !== null) {
      clearInterval(heightPollTimer);
      heightPollTimer = null;
    }
    doc
      .querySelectorAll(`.${DIAGRAM_FADE_CLASS}`)
      .forEach((el) => el.classList.remove(DIAGRAM_FADE_CLASS));
    releaseHeights();
  };
}
