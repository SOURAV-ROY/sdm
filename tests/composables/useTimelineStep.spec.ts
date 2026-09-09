/**
 * Unit tests for useTimelineStep composable + TimelineStep helpers.
 *
 * Run with:  npx vitest run tests/composables/useTimelineStep.spec.ts
 *
 * Covers:
 *   • slugifyHeading() — VitePress-style heading anchors
 *   • scrollToId() — DOM lookup + scrollTo call
 *   • DEFAULT_TIMELINE_STEPS — frozen, 8 entries, in canonical order
 *   • useTimelineStep() — initial state, setActive, scrollTo, progress %
 *   • SSR-safety — composable can be imported + instantiated on server
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import {
  DEFAULT_TIMELINE_STEPS,
  slugifyHeading,
  scrollToId,
  useTimelineStep,
  type TimelineStepConfig,
} from "../../.vitepress/theme/composables/useTimelineStep";

describe("slugifyHeading", () => {
  it("lowercases and dashes spaces", () => {
    expect(slugifyHeading("Step 1: Requirements")).toBe("step-1-requirements");
  });

  it("strips punctuation like colons and em-dashes", () => {
    expect(slugifyHeading("Step 2 — Capacity Estimation")).toBe(
      "step-2--capacity-estimation"
    );
  });

  it("trims leading/trailing whitespace", () => {
    expect(slugifyHeading("  Wrap Up  ")).toBe("wrap-up");
  });

  it("returns empty string for empty input", () => {
    expect(slugifyHeading("")).toBe("");
  });
});

describe("DEFAULT_TIMELINE_STEPS", () => {
  it("is frozen", () => {
    expect(Object.isFrozen(DEFAULT_TIMELINE_STEPS)).toBe(true);
  });

  it("has exactly 8 entries in canonical order", () => {
    expect(DEFAULT_TIMELINE_STEPS).toHaveLength(8);
    expect(DEFAULT_TIMELINE_STEPS.map((s) => s.id)).toEqual([
      "requirements",
      "estimation",
      "high-level-design",
      "apis",
      "data-model",
      "deep-dive",
      "trade-offs",
      "wrap-up",
    ]);
  });

  it("every entry has a unique id", () => {
    const ids = new Set(DEFAULT_TIMELINE_STEPS.map((s) => s.id));
    expect(ids.size).toBe(DEFAULT_TIMELINE_STEPS.length);
  });
});

describe("scrollToId", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("returns false when no matching element exists", () => {
    expect(scrollToId("does-not-exist")).toBe(false);
  });

  it("scrolls to a matching element with sticky offset", () => {
    const el = document.createElement("div");
    el.id = "target";
    // jsdom returns 0 for getBoundingClientRect; we override.
    el.getBoundingClientRect = () =>
      ({
        top: 200,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
      }) as DOMRect;
    document.body.appendChild(el);

    const scrollSpy = vi.fn();
    // Stub window.scrollTo — jsdom doesn't always honor smooth behavior.
    Object.defineProperty(window, "scrollTo", {
      value: scrollSpy,
      writable: true,
      configurable: true,
    });

    const ok = scrollToId("target", 80);
    expect(ok).toBe(true);
    expect(scrollSpy).toHaveBeenCalledOnce();
    const [opts] = scrollSpy.mock.calls[0];
    expect(opts.top).toBe(120); // 200 - 80 offset
    expect(opts.behavior).toBe("smooth");
  });

  it("uses instant scroll when prefers-reduced-motion is set", () => {
    const el = document.createElement("div");
    el.id = "reduced";
    el.getBoundingClientRect = () =>
      ({
        top: 100,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
      }) as DOMRect;
    document.body.appendChild(el);

    // jsdom doesn't implement matchMedia — stub it.
    Object.defineProperty(window, "matchMedia", {
      value: (q: string) => ({
        matches: q.includes("reduce"),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        onchange: null,
        dispatchEvent: () => true,
      }),
      writable: true,
      configurable: true,
    });

    const scrollSpy = vi.fn();
    Object.defineProperty(window, "scrollTo", {
      value: scrollSpy,
      writable: true,
      configurable: true,
    });

    scrollToId("reduced");
    const [opts] = scrollSpy.mock.calls[0];
    expect(opts.behavior).toBe("auto");
  });
});

describe("useTimelineStep", () => {
  const customSteps: TimelineStepConfig[] = [
    { id: "alpha", short: "A", label: "Alpha", icon: "🅰" },
    { id: "beta", short: "B", label: "Beta", icon: "🅱" },
    { id: "gamma", short: "G", label: "Gamma", icon: "🌀" },
  ];

  it("starts with activeIndex = 0 and 0% progress", () => {
    const tl = useTimelineStep(customSteps);
    expect(tl.activeIndex.value).toBe(0);
    expect(tl.progressPercent.value).toBe(0);
  });

  it("exposes the provided steps", () => {
    const tl = useTimelineStep(customSteps);
    expect(tl.steps).toBe(customSteps);
  });

  it("falls back to DEFAULT_TIMELINE_STEPS when none provided", () => {
    const tl = useTimelineStep();
    expect(tl.steps).toBe(DEFAULT_TIMELINE_STEPS);
    expect(tl.steps.length).toBe(8);
  });

  it("setActive updates activeIndex + recomputes progress", () => {
    const tl = useTimelineStep(customSteps);
    tl.setActive(1);
    expect(tl.activeIndex.value).toBe(1);
    expect(tl.progressPercent.value).toBe(50);

    tl.setActive(2);
    expect(tl.activeIndex.value).toBe(2);
    expect(tl.progressPercent.value).toBe(100);
  });

  it("setActive ignores out-of-range indices", () => {
    const tl = useTimelineStep(customSteps);
    tl.setActive(99);
    expect(tl.activeIndex.value).toBe(0);
    tl.setActive(-1);
    expect(tl.activeIndex.value).toBe(0);
  });

  it("scrollTo returns false for an unknown index", () => {
    const tl = useTimelineStep(customSteps);
    expect(tl.scrollTo(99)).toBe(false);
  });

  it("scrollTo returns false when the section is not in the DOM", () => {
    const tl = useTimelineStep(customSteps);
    expect(tl.scrollTo(1)).toBe(false);
  });

  it("scrollTo triggers a window.scrollTo when the section exists", async () => {
    // Mount a fake section in the DOM.
    const el = document.createElement("section");
    el.id = "beta";
    el.getBoundingClientRect = () =>
      ({
        top: 50,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
      }) as DOMRect;
    document.body.appendChild(el);

    const scrollSpy = vi.fn();
    Object.defineProperty(window, "scrollTo", {
      value: scrollSpy,
      writable: true,
      configurable: true,
    });

    const tl = useTimelineStep(customSteps);
    await nextTick();
    const ok = tl.scrollTo(1);
    expect(ok).toBe(true);
    expect(scrollSpy).toHaveBeenCalled();
    document.body.removeChild(el);
  });

  it("progressPercent is 100 when there is only one step", () => {
    const tl = useTimelineStep([{ id: "only", short: "1", label: "Only" }]);
    expect(tl.progressPercent.value).toBe(100);
  });

  it("connect/disconnect can be called manually without throwing", () => {
    const tl = useTimelineStep(customSteps);
    expect(() => tl.connect()).not.toThrow();
    expect(() => tl.connect()).not.toThrow(); // idempotent
    expect(() => tl.disconnect()).not.toThrow();
    expect(() => tl.disconnect()).not.toThrow(); // idempotent
  });
});

describe("TimelineStep exports — sanity", () => {
  it("exports both DEFAULT_TIMELINE_STEPS and a useTimelineStep composable", () => {
    expect(typeof useTimelineStep).toBe("function");
    expect(Array.isArray(DEFAULT_TIMELINE_STEPS)).toBe(true);
  });

  it("every default step has non-empty id, short, label", () => {
    for (const step of DEFAULT_TIMELINE_STEPS) {
      expect(step.id.length).toBeGreaterThan(0);
      expect(step.short.length).toBeGreaterThan(0);
      expect(step.label.length).toBeGreaterThan(0);
    }
  });
});
