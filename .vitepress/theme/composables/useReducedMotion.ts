import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

/**
 * Checks whether the user environment prefers reduced motion.
 * Safe for server-side rendering (returns false if window is undefined).
 */
export function isReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Vue composable that provides a reactive boolean ref indicating whether
 * the user prefers reduced motion, automatically listening for media query changes.
 */
export function useReducedMotion(): { isReduced: Ref<boolean> } {
  const isReduced = ref(isReducedMotion());

  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    let mediaQuery: MediaQueryList | null = null;
    let listener: ((e: MediaQueryListEvent) => void) | null = null;

    onMounted(() => {
      try {
        mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        isReduced.value = mediaQuery.matches;

        listener = (event: MediaQueryListEvent) => {
          isReduced.value = event.matches;
        };

        if (typeof mediaQuery.addEventListener === "function") {
          mediaQuery.addEventListener("change", listener);
        } else if (typeof mediaQuery.addListener === "function") {
          // Backward compatibility for older Safari / Happy-DOM
          mediaQuery.addListener(listener);
        }
      } catch {
        // Fallback silently if media queries fail
      }
    });

    onBeforeUnmount(() => {
      if (mediaQuery && listener) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", listener);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(listener);
        }
      }
    });
  }

  return { isReduced };
}
