import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type Ref,
} from "vue";

/**
 * useTimelineStep — A composable that turns a list of section headings
 * into an interactive stepper. It tracks which step is currently
 * "active" based on viewport position (via IntersectionObserver) and
 * exposes a `scrollTo(stepId)` helper that smooth-scrolls to the
 * matching section.
 *
 * The composable is browser-only by nature (it uses
 * IntersectionObserver + window.scrollTo), so all DOM-touching code
 * is gated behind `onMounted` and `if (typeof window !== 'undefined')`.
 * Importing the file on the server is safe — it just no-ops.
 */

export interface TimelineStepConfig {
  /** Stable id used as the section anchor (without `#`). */
  id: string;
  /** Short label shown on the dot — keep ≤3 chars. */
  short: string;
  /** Full label shown in the popover / tooltip. */
  label: string;
  /** Optional emoji or glyph for the step icon. */
  icon?: string;
}

/**
 * The canonical 8-step framework from OPTIMIZATION-TASKS.md. Authors
 * may override this when the actual page headings differ (e.g. case
 * studies use a custom 8-step sequence).
 */
export const DEFAULT_TIMELINE_STEPS: readonly TimelineStepConfig[] =
  Object.freeze([
    { id: "requirements", short: "1", label: "Requirements", icon: "📋" },
    { id: "estimation", short: "2", label: "Estimation", icon: "📐" },
    {
      id: "high-level-design",
      short: "3",
      label: "High-Level Design",
      icon: "🏗️",
    },
    { id: "apis", short: "4", label: "APIs", icon: "🔌" },
    { id: "data-model", short: "5", label: "Data Model", icon: "🗄️" },
    { id: "deep-dive", short: "6", label: "Deep Dive", icon: "🔬" },
    { id: "trade-offs", short: "7", label: "Trade-offs", icon: "⚖️" },
    { id: "wrap-up", short: "8", label: "Wrap-up", icon: "🎯" },
  ]);

/**
 * Compute the section id for a heading at the given index. We mirror
 * VitePress's default slugification (kebab-case, lowercased) so the
 * generated ids match what VitePress emits for `## Step 1: Requirements`.
 *
 * VitePress actually strips colons, replaces spaces with `-`, and
 * lowercases — see https://vitepress.dev/guide/markdown#header-anchors.
 */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2013\u2014]/g, " ") // en/em dashes → space (joined with surrounding spaces)
    .replace(/[^\w\s-]/g, "") // strip punctuation like ":" "."
    .trim()
    .replace(/\s+/g, "-");
}

/** Smooth-scroll to an element by id. SSR-safe (no-op on server). */
export function scrollToId(id: string, offset = 80): boolean {
  if (typeof window === "undefined" || typeof document === "undefined")
    return false;
  const el = document.getElementById(id);
  if (!el) return false;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  // Honor user motion preference.
  const reduce =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({
    top,
    behavior: reduce ? "auto" : "smooth",
  });
  return true;
}

/**
 * Watch all `id`s in `steps` and update `activeIndex` whenever the
 * section closest to the top of the viewport enters it.
 *
 * Strategy: each section gets its own IntersectionObserver. The step
 * whose section's top is just above the viewport top (offset 80px for
 * the sticky header) is considered active. We pick the **lowest**
 * matching index so the UI advances as the reader scrolls down.
 */
function createObserver(steps: TimelineStepConfig[], active: Ref<number>) {
  if (typeof window === "undefined") return null;
  // ratio of section visible in the top "active band"
  const offsets = steps.map(() => 0);

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const idxAttr = entry.target.getAttribute("data-tl-idx");
        if (idxAttr == null) continue;
        const idx = Number(idxAttr);
        if (Number.isFinite(idx) && idx >= 0 && idx < offsets.length) {
          offsets[idx] = entry.intersectionRatio;
        }
      }
      // The active step is the highest index whose section is at least
      // partially visible.
      let best = -1;
      for (let i = 0; i < offsets.length; i++) {
        if (offsets[i] > 0) best = i;
      }
      // If nothing is visible, fall back to the last section that has
      // already scrolled past the top of the viewport.
      if (best === -1) {
        for (let i = offsets.length - 1; i >= 0; i--) {
          const el = document.querySelector(
            `[data-tl-idx="${i}"][id="${steps[i]?.id}"]`
          );
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top < 100) {
            best = i;
            break;
          }
        }
      }
      if (best !== -1) active.value = best;
    },
    {
      rootMargin: "-80px 0px -55% 0px",
      threshold: [0, 0.25, 0.5, 0.75, 1],
    }
  );

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const el = document.getElementById(step.id);
    if (!el) continue;
    el.setAttribute("data-tl-idx", String(i));
    io.observe(el);
  }
  return io;
}

/**
 * Vue composable. Returns reactive `activeIndex`, a `scrollTo(idx)`
 * helper, and lifecycle hooks to (dis)connect the observer.
 *
 * @param steps Ordered list of step configs. If omitted, the canonical
 *              8-step framework is used.
 */
export function useTimelineStep(
  steps: readonly TimelineStepConfig[] = DEFAULT_TIMELINE_STEPS
) {
  const activeIndex = ref(0);
  let observer: IntersectionObserver | null = null;

  function connect() {
    if (observer) return;
    observer = createObserver([...steps], activeIndex);
  }

  function disconnect() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // Only register lifecycle hooks when invoked from inside a component
  // setup() — calling `useTimelineStep()` from tests/SSR-shared utilities
  // would otherwise emit `onMounted is called when there is no active
  // component instance` warnings. `getCurrentInstance()` returns the
  // active component instance (or null outside setup).
  if (getCurrentInstance()) {
    onMounted(() => {
      // Defer to next tick so the page has rendered the headings.
      requestAnimationFrame(() => connect());
    });

    onBeforeUnmount(() => disconnect());

    // Reconnect when steps change (e.g. dynamic page navigation).
    watch(
      () => steps.map((s) => s.id).join("|"),
      () => {
        disconnect();
        requestAnimationFrame(() => connect());
      }
    );
  }

  function scrollTo(idx: number) {
    const step = steps[idx];
    if (!step) return false;
    return scrollToId(step.id);
  }

  /** Allow authors to programmatically set the active step. */
  function setActive(idx: number) {
    if (idx < 0 || idx >= steps.length) return;
    activeIndex.value = idx;
  }

  const progressPercent = computed<number>(() => {
    if (steps.length <= 1) return 100;
    return Math.round((activeIndex.value / (steps.length - 1)) * 1000) / 10;
  });

  return {
    steps,
    activeIndex,
    progressPercent,
    scrollTo,
    setActive,
    connect,
    disconnect,
  };
}
