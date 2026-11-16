import { isReducedMotion } from "./useReducedMotion";

export const DEFAULT_TRANSITION_DURATION = 400; // ms

export interface DarkModeTransitionOptions {
  transitionDuration?: number;
}

/**
 * Task 2.3.3: Smooth color transitions on dark-mode toggle.
 * Observes theme changes on `<html>` and temporarily attaches `.theme-transition`
 * for a smooth 400ms color morph, preventing abrupt flashes while avoiding
 * permanent layout animation overhead.
 * Automatically respects `prefers-reduced-motion`.
 */
export function initDarkModeTransition(
  target: HTMLElement = typeof document !== "undefined"
    ? document.documentElement
    : (null as any),
  options: DarkModeTransitionOptions = {}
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

  const duration = options.transitionDuration ?? DEFAULT_TRANSITION_DURATION;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let isDark = target.classList.contains("dark");

  const applyTransition = () => {
    target.classList.add("theme-transition");

    if (timer !== null) {
      clearTimeout(timer);
    }

    timer = setTimeout(() => {
      target.classList.remove("theme-transition");
      timer = null;
    }, duration);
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
          applyTransition();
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
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    target.classList.remove("theme-transition");
  };
}
