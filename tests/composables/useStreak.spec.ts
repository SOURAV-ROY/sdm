/**
 * Unit tests for useStreak — Task 3.2.2 (daily-visit streak, opt-in).
 *
 * Run with:  npx vitest run tests/composables/useStreak.spec.ts
 *
 * Covers:
 *   • STREAK keys / event / EMPTY state
 *   • getLocalDayKey / previousDayKey / isValidDayKey (local, DST-safe)
 *   • normalizeStreakState / read-write state + opt-in (malformed JSON, SSR)
 *   • recordVisit — first visit, repeat, consecutive, missed days, best tracking
 *   • useStreak — opt-in gating, visit on mount, enable/disable/reset, event
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import {
  EMPTY_STREAK_STATE,
  STREAK_CHANGED_EVENT,
  STREAK_ENABLED_KEY,
  STREAK_STORAGE_KEY,
  getLocalDayKey,
  isValidDayKey,
  normalizeStreakState,
  previousDayKey,
  readStreakEnabled,
  readStreakState,
  recordVisit,
  useStreak,
  writeStreakEnabled,
  writeStreakState,
  type StreakState,
} from "../../.vitepress/theme/composables/useStreak";

const mounted: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  localStorage.clear();
});

describe("constants", () => {
  it("uses stable keys and event name", () => {
    expect(STREAK_STORAGE_KEY).toBe("sdm:streak");
    expect(STREAK_ENABLED_KEY).toBe("sdm:streak:enabled");
    expect(STREAK_CHANGED_EVENT).toBe("sdm:streak-changed");
    expect(EMPTY_STREAK_STATE).toEqual({ count: 0, lastVisit: "", best: 0 });
    expect(Object.isFrozen(EMPTY_STREAK_STATE)).toBe(true);
  });
});

describe("date helpers", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(getLocalDayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(getLocalDayKey(new Date(2026, 10, 19))).toBe("2026-11-19");
  });

  it("computes the previous calendar day (including month/year rollover)", () => {
    expect(previousDayKey("2026-03-01")).toBe("2026-02-28");
    expect(previousDayKey("2024-03-01")).toBe("2024-02-29");
    expect(previousDayKey("2026-01-01")).toBe("2025-12-31");
  });

  it("returns empty for invalid keys", () => {
    expect(previousDayKey("not-a-date")).toBe("");
    expect(isValidDayKey("2026-02-30")).toBe(false);
    expect(isValidDayKey("2026-1-5")).toBe(false);
  });

  it("validates real day keys", () => {
    expect(isValidDayKey("2026-01-05")).toBe(true);
    expect(isValidDayKey("2024-02-29")).toBe(true);
  });
});

describe("normalizeStreakState", () => {
  it("returns empty state for invalid input", () => {
    expect(normalizeStreakState(null)).toEqual(EMPTY_STREAK_STATE);
    expect(normalizeStreakState("x")).toEqual(EMPTY_STREAK_STATE);
  });

  it("clamps counts and drops invalid day keys", () => {
    const s = normalizeStreakState({
      count: -5,
      best: 3,
      lastVisit: "bad",
    });
    expect(s.count).toBe(0);
    expect(s.best).toBe(3);
    expect(s.lastVisit).toBe("");
  });

  it("never lets best be lower than count", () => {
    expect(normalizeStreakState({ count: 7, best: 2 }).best).toBe(7);
  });
});

describe("read/write state and opt-in", () => {
  it("defaults to empty state and disabled", () => {
    expect(readStreakState()).toEqual(EMPTY_STREAK_STATE);
    expect(readStreakEnabled()).toBe(false);
  });

  it("round-trips state and the flag", () => {
    const state: StreakState = { count: 4, lastVisit: "2026-11-19", best: 9 };
    writeStreakState(state);
    writeStreakEnabled(true);
    expect(readStreakState()).toEqual(state);
    expect(readStreakEnabled()).toBe(true);
  });

  it("survives malformed JSON", () => {
    localStorage.setItem(STREAK_STORAGE_KEY, "bad{{{json");
    expect(readStreakState()).toEqual(EMPTY_STREAK_STATE);
  });

  it("is SSR-safe when localStorage is unavailable", () => {
    const original = window.localStorage;
    // @ts-expect-error deliberately remove for the SSR check
    delete window.localStorage;
    try {
      expect(readStreakState()).toEqual(EMPTY_STREAK_STATE);
      expect(readStreakEnabled()).toBe(false);
      expect(() => writeStreakState({ ...EMPTY_STREAK_STATE })).not.toThrow();
      expect(() => writeStreakEnabled(true)).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", {
        value: original,
        configurable: true,
      });
    }
  });
});

describe("recordVisit (pure)", () => {
  const empty: StreakState = { ...EMPTY_STREAK_STATE };

  it("starts a streak on first visit", () => {
    const r = recordVisit(empty, "2026-11-19");
    expect(r.gained).toBe(1);
    expect(r.state).toEqual({ count: 1, lastVisit: "2026-11-19", best: 1 });
  });

  it("is a no-op for a repeat visit the same day", () => {
    const state: StreakState = { count: 3, lastVisit: "2026-11-19", best: 3 };
    const r = recordVisit(state, "2026-11-19");
    expect(r.gained).toBe(0);
    expect(r.state).toBe(state);
  });

  it("increments on a consecutive day", () => {
    const state: StreakState = { count: 3, lastVisit: "2026-11-18", best: 3 };
    const r = recordVisit(state, "2026-11-19");
    expect(r.state.count).toBe(4);
    expect(r.state.best).toBe(4);
    expect(r.gained).toBe(1);
  });

  it("resets to 1 after a missed day", () => {
    const state: StreakState = { count: 10, lastVisit: "2026-11-15", best: 10 };
    const r = recordVisit(state, "2026-11-19");
    expect(r.state.count).toBe(1);
    expect(r.state.best).toBe(10);
    expect(r.gained).toBe(1);
  });

  it("keeps the historical best when resetting", () => {
    const state: StreakState = { count: 2, lastVisit: "2026-11-10", best: 12 };
    expect(recordVisit(state, "2026-11-19").state.best).toBe(12);
  });

  it("does not mutate the input", () => {
    const state: StreakState = { count: 1, lastVisit: "2026-11-18", best: 1 };
    recordVisit(state, "2026-11-19");
    expect(state).toEqual({ count: 1, lastVisit: "2026-11-18", best: 1 });
  });

  it("rejects an invalid day key", () => {
    const r = recordVisit(empty, "bad");
    expect(r.gained).toBe(0);
    expect(r.state).toBe(empty);
  });
});

describe("useStreak (reactive store)", () => {
  function Harness() {
    let store: ReturnType<typeof useStreak> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useStreak();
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

  it("starts disabled with zero count", () => {
    const { store } = Harness();
    expect(store.enabled.value).toBe(false);
    expect(store.count.value).toBe(0);
    expect(store.best.value).toBe(0);
  });

  it("ignores recordToday until opted in", () => {
    const { store } = Harness();
    expect(store.recordToday(new Date(2026, 10, 19))).toBe(0);
    expect(store.count.value).toBe(0);

    store.enable(); // opting in records today immediately
    expect(store.count.value).toBe(1);
    // Use a dynamic "today" so this stays correct across day rollovers.
    const today = new Date();
    expect(store.recordToday(today)).toBe(0); // same day
  });

  it("records the visit on mount when already enabled", () => {
    writeStreakEnabled(true);
    const { store } = Harness();
    const today = getLocalDayKey();
    expect(store.count.value).toBe(1);
    expect(readStreakState().lastVisit).toBe(today);
    expect(store.visitedToday.value).toBe(true);
  });

  it("is idempotent for repeated visits the same day", () => {
    const { store } = Harness();
    store.enable(); // records today (count 1)
    const today = getLocalDayKey();
    expect(store.recordToday(new Date(today.replace(/-/g, "/")))).toBe(0);
    expect(store.count.value).toBe(1);
  });

  it("emits sdm:streak-changed on a new day", () => {
    const spy = vi.fn();
    window.addEventListener(STREAK_CHANGED_EVENT, spy);
    const { store } = Harness();

    store.enable(); // records today and emits
    expect(spy).toHaveBeenCalledTimes(1);
    const event = spy.mock.calls[0][0] as CustomEvent;
    expect(event.detail).toMatchObject({ count: 1, best: 1, gained: 1 });
    window.removeEventListener(STREAK_CHANGED_EVENT, spy);
  });

  it("disable keeps the streak but stops recording", () => {
    const { store } = Harness();
    store.enable();
    store.recordToday(new Date(2026, 10, 19));
    store.disable();
    expect(store.enabled.value).toBe(false);
    expect(store.count.value).toBe(1);
    expect(store.recordToday(new Date(2026, 10, 20))).toBe(0);
    expect(readStreakEnabled()).toBe(false);
  });

  it("hydrates persisted state on enable and continues a yesterday streak", () => {
    // Seed a visit on the day before today so enabling extends the streak.
    const yesterday = previousDayKey(getLocalDayKey());
    writeStreakState({ count: 6, lastVisit: yesterday, best: 6 });
    const { store } = Harness();
    store.enable(); // records today → consecutive continuation
    expect(store.count.value).toBe(7);
    expect(store.best.value).toBe(7);
  });

  it("reset clears everything", () => {
    const { store } = Harness();
    store.enable();
    store.recordToday(new Date(2026, 10, 19));
    store.reset();
    expect(store.count.value).toBe(0);
    expect(store.best.value).toBe(0);
    expect(store.enabled.value).toBe(false);
    expect(readStreakState()).toEqual(EMPTY_STREAK_STATE);
  });

  it("can be called outside a component without throwing", () => {
    expect(() => useStreak()).not.toThrow();
  });
});
