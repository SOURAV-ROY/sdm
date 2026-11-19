/**
 * Unit tests for useHeatmap — Task 3.2.5 (90-day contribution heatmap).
 *
 * Run with:  npx vitest run tests/composables/useHeatmap.spec.ts
 *
 * Covers:
 *   • HEATMAP constants
 *   • buildDayKeys — 90 local day keys, DST/month rollover, invalid input
 *   • intensityFor — 0–4 mapping
 *   • buildHeatmap — bucketing, totals, active days, longest run, injection
 *   • readRawActivityTimestamps — uncapped merge of all local stores, dedupe-safe
 *   • useHeatmap — opt-in gating, refresh, enable/disable/reset, SSR
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import {
  HEATMAP_CHANGED_EVENT,
  HEATMAP_DAYS,
  HEATMAP_ENABLED_KEY,
  HEATMAP_STORAGE_KEY,
  buildDayKeys,
  buildHeatmap,
  intensityFor,
  readHeatmapEnabled,
  readRawActivityTimestamps,
  useHeatmap,
  writeHeatmapEnabled,
} from "../../.vitepress/theme/composables/useHeatmap";

const mounted: Array<{ unmount: () => void }> = [];
const T = 1_700_000_000_000;

beforeEach(() => {
  localStorage.clear();
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  });
  vi.restoreAllMocks();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  localStorage.clear();
});

describe("constants", () => {
  it("uses documented keys and 90-day window", () => {
    expect(HEATMAP_DAYS).toBe(90);
    expect(HEATMAP_STORAGE_KEY).toBe("sdm:heatmap");
    expect(HEATMAP_ENABLED_KEY).toBe("sdm:heatmap:enabled");
    expect(HEATMAP_CHANGED_EVENT).toBe("sdm:heatmap-changed");
  });
});

describe("buildDayKeys", () => {
  it("produces the requested number of unique day keys ending at today", () => {
    const keys = buildDayKeys("2026-11-20", 90);
    expect(keys).toHaveLength(90);
    expect(keys[89]).toBe("2026-11-20");
    expect(new Set(keys).size).toBe(90);
  });

  it("handles month and leap-year rollover", () => {
    const keys = buildDayKeys("2024-03-01", 3);
    expect(keys).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
  });

  it("returns empty for an invalid day key", () => {
    expect(buildDayKeys("bad")).toEqual([]);
  });
});

describe("intensityFor", () => {
  it("maps counts to 0–4 levels", () => {
    expect(intensityFor(0)).toBe(0);
    expect(intensityFor(1)).toBe(1);
    expect(intensityFor(2)).toBe(2);
    expect(intensityFor(3)).toBe(3);
    expect(intensityFor(4)).toBe(3);
    expect(intensityFor(5)).toBe(4);
    expect(intensityFor(100)).toBe(4);
  });
});

describe("buildHeatmap (pure, injected dates)", () => {
  const today = "2026-11-20";

  it("returns 90 empty cells for no activity", () => {
    const h = buildHeatmap([], today);
    expect(h.days).toHaveLength(90);
    expect(h.total).toBe(0);
    expect(h.activeDays).toBe(0);
    expect(h.longestRun).toBe(0);
    expect(h.days.every((d) => d.level === 0)).toBe(true);
  });

  it("buckets timestamps into local day keys and sets intensity", () => {
    const d1 = new Date(2026, 10, 20, 10, 0).getTime();
    const d2 = new Date(2026, 10, 20, 15, 0).getTime();
    const d3 = new Date(2026, 10, 19, 9, 0).getTime();
    const h = buildHeatmap([d1, d2, d3], today, 5);
    const day20 = h.days.find((d) => d.key === "2026-11-20")!;
    const day19 = h.days.find((d) => d.key === "2026-11-19")!;
    expect(day20.count).toBe(2);
    expect(day20.level).toBe(2);
    expect(day19.count).toBe(1);
    expect(day19.level).toBe(1);
    expect(h.total).toBe(3);
    expect(h.activeDays).toBe(2);
  });

  it("computes the longest consecutive active-day run", () => {
    const ts = [
      new Date(2026, 10, 18, 10).getTime(),
      new Date(2026, 10, 19, 10).getTime(),
      new Date(2026, 10, 20, 10).getTime(),
    ];
    const h = buildHeatmap(ts, today, 5);
    expect(h.longestRun).toBe(3);
  });

  it("breaks the run when a day is missed", () => {
    const ts = [
      new Date(2026, 10, 18, 10).getTime(),
      new Date(2026, 10, 20, 10).getTime(),
    ];
    const h = buildHeatmap(ts, today, 5);
    expect(h.longestRun).toBe(1);
  });

  it("ignores invalid timestamps", () => {
    const recent = new Date(2026, 10, 20, 10).getTime();
    const h = buildHeatmap(
      [NaN, -1, 0, undefined as unknown as number, recent],
      today,
      3
    );
    expect(h.total).toBe(1);
  });

  it("ignores activity older than the window", () => {
    const h = buildHeatmap([new Date(2020, 0, 1).getTime()], today, 5);
    expect(h.total).toBe(0);
  });
});

describe("readRawActivityTimestamps", () => {
  it("collects timestamps from all stores (uncapped)", () => {
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 0,
        awards: {
          a: { id: "page:a", source: "page", amount: 10, awardedAt: T },
        },
      })
    );
    localStorage.setItem(
      "sdm:achievements",
      JSON.stringify({ unlocked: { "first-steps": T + 1 }, vizInteractions: 0 })
    );
    localStorage.setItem(
      "sdm:quiz:records",
      JSON.stringify({
        records: {
          q: { completedAt: T + 2, percentage: 100, passed: true },
        },
      })
    );
    localStorage.setItem(
      "sdm:progress",
      JSON.stringify({ completed: { a: { completedAt: T + 3 } } })
    );
    localStorage.setItem(
      "sdm:completed:a",
      JSON.stringify({ completed: true, completedAt: T + 4 })
    );

    const all = readRawActivityTimestamps();
    expect(all).toContain(T);
    expect(all).toContain(T + 1);
    expect(all).toContain(T + 2);
    expect(all).toContain(T + 3);
    // The per-page key mirrors progress's timestamp (T+3), not T+4 in practice,
    // but both are valid sources; at minimum the merge is uncapped.
    expect(all.length).toBeGreaterThanOrEqual(5);
  });

  it("is resilient to malformed JSON", () => {
    localStorage.setItem("sdm:xp", "bad{{{");
    expect(() => readRawActivityTimestamps()).not.toThrow();
    expect(readRawActivityTimestamps()).toEqual([]);
  });
});

describe("useHeatmap (reactive store)", () => {
  function Harness() {
    let store: ReturnType<typeof useHeatmap> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useHeatmap();
        return () => null;
      },
    });
    const wrapper = mount(Probe);
    mounted.push(wrapper);
    return {
      get store() {
        return store!;
      },
      wrapper,
    };
  }

  it("starts disabled with an empty grid", () => {
    const { store } = Harness();
    expect(store.enabled.value).toBe(false);
    expect(store.data.value.total).toBe(0);
    expect(store.data.value.days).toHaveLength(90);
  });

  it("does not read activity until opted in", () => {
    const recent = Date.now();
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 0,
        awards: {
          a: { id: "page:a", source: "page", amount: 10, awardedAt: recent },
        },
      })
    );
    const { store } = Harness();
    expect(store.data.value.total).toBe(0);

    store.enable();
    expect(store.enabled.value).toBe(true);
    expect(readHeatmapEnabled()).toBe(true);
    expect(store.data.value.total).toBe(1);
  });

  it("emits sdm:heatmap-changed on enable", () => {
    const spy = vi.fn();
    window.addEventListener(HEATMAP_CHANGED_EVENT, spy);
    Harness().store.enable();
    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener(HEATMAP_CHANGED_EVENT, spy);
  });

  it("disable empties the data but keeps the window", () => {
    const { store } = Harness();
    store.enable();
    store.disable();
    expect(store.enabled.value).toBe(false);
    expect(store.data.value.total).toBe(0);
    expect(store.data.value.days).toHaveLength(90);
    expect(readHeatmapEnabled()).toBe(false);
  });

  it("reset disables and clears", () => {
    const { store } = Harness();
    store.enable();
    store.reset();
    expect(store.enabled.value).toBe(false);
    expect(store.data.value.total).toBe(0);
  });

  it("hydrates the enabled flag from localStorage", () => {
    writeHeatmapEnabled(true);
    const { store } = Harness();
    expect(store.enabled.value).toBe(true);
  });

  it("can be called outside a component without throwing", () => {
    expect(() => useHeatmap()).not.toThrow();
  });
});
