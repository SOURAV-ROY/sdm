/**
 * Unit tests for useAchievements — Task 3.2.3 (achievement badges).
 *
 * Run with:  npx vitest run tests/composables/useAchievements.spec.ts
 *
 * Covers:
 *   • Catalog / constants / goal values
 *   • normalize state, read/write state + opt-in, malformed JSON, SSR
 *   • moduleFromPagePath / countCategories / countQuizAwards
 *   • evaluateAchievements — all five badges, unlock persistence, capping
 *   • useAchievements — opt-in gating, refresh, viz interactions, events, reset
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import {
  ACHIEVEMENTS_CHANGED_EVENT,
  ACHIEVEMENTS_ENABLED_KEY,
  ACHIEVEMENTS_STORAGE_KEY,
  ACHIEVEMENT_DEFINITIONS,
  EMPTY_ACHIEVEMENTS_STATE,
  POLYGLOT_GOAL,
  QUIZ_WHIZ_GOAL,
  VISUALIZER_GOAL,
  VIZ_TOTAL,
  countCategories,
  countQuizAwards,
  evaluateAchievements,
  moduleFromPagePath,
  normalizeAchievementsState,
  readAchievementsEnabled,
  readAchievementsState,
  useAchievements,
  writeAchievementsEnabled,
  writeAchievementsState,
} from "../../.vitepress/theme/composables/useAchievements";

const mounted: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  localStorage.clear();
});

const baseInput = {
  pageAwardIds: [] as string[],
  perfectQuizzes: 0,
  vizInteractions: 0,
  moduleComplete: false,
  state: { ...EMPTY_ACHIEVEMENTS_STATE },
};

describe("catalog and constants", () => {
  it("defines all five achievements with the required ids", () => {
    expect(ACHIEVEMENT_DEFINITIONS.map((a) => a.id)).toEqual([
      "first-steps",
      "completionist",
      "quiz-whiz",
      "visualizer",
      "polyglot",
    ]);
    expect(Object.isFrozen(ACHIEVEMENT_DEFINITIONS)).toBe(true);
  });

  it("uses documented goal values", () => {
    expect(VISUALIZER_GOAL).toBe(25);
    expect(VIZ_TOTAL).toBe(11);
    expect(QUIZ_WHIZ_GOAL).toBe(10);
    expect(POLYGLOT_GOAL).toBe(3);
  });

  it("has stable keys and event name", () => {
    expect(ACHIEVEMENTS_STORAGE_KEY).toBe("sdm:achievements");
    expect(ACHIEVEMENTS_ENABLED_KEY).toBe("sdm:achievements:enabled");
    expect(ACHIEVEMENTS_CHANGED_EVENT).toBe("sdm:achievements-changed");
  });
});

describe("normalizeAchievementsState", () => {
  it("returns empty for invalid input", () => {
    expect(normalizeAchievementsState(null)).toEqual(EMPTY_ACHIEVEMENTS_STATE);
    expect(normalizeAchievementsState("x")).toEqual(EMPTY_ACHIEVEMENTS_STATE);
  });

  it("drops unknown achievement ids and bad timestamps", () => {
    const s = normalizeAchievementsState({
      unlocked: { "first-steps": 123, unknown: 5, "quiz-whiz": "bad" },
      vizInteractions: -3,
    });
    expect(s.unlocked).toEqual({ "first-steps": 123 });
    expect(s.vizInteractions).toBe(0);
  });
});

describe("read/write state and opt-in", () => {
  it("defaults to empty and disabled", () => {
    expect(readAchievementsState()).toEqual(EMPTY_ACHIEVEMENTS_STATE);
    expect(readAchievementsEnabled()).toBe(false);
  });

  it("round-trips state and the flag", () => {
    const state = {
      unlocked: { "first-steps": 1 },
      vizInteractions: 7,
    };
    writeAchievementsState(state);
    writeAchievementsEnabled(true);
    expect(readAchievementsState()).toEqual(state);
    expect(readAchievementsEnabled()).toBe(true);
  });

  it("survives malformed JSON", () => {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, "bad{{{json");
    expect(readAchievementsState()).toEqual(EMPTY_ACHIEVEMENTS_STATE);
  });

  it("is SSR-safe without localStorage", () => {
    const original = window.localStorage;
    // @ts-expect-error deliberately remove for the SSR check
    delete window.localStorage;
    try {
      expect(readAchievementsState()).toEqual(EMPTY_ACHIEVEMENTS_STATE);
      expect(readAchievementsEnabled()).toBe(false);
      expect(() =>
        writeAchievementsState({ ...EMPTY_ACHIEVEMENTS_STATE })
      ).not.toThrow();
      expect(() => writeAchievementsEnabled(true)).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", {
        value: original,
        configurable: true,
      });
    }
  });
});

describe("module/quote helpers", () => {
  it("extracts the module from a page award id", () => {
    expect(moduleFromPagePath("page:01-foundations/networking")).toBe(
      "01-foundations"
    );
    expect(moduleFromPagePath("page:04-caching/caching")).toBe("04-caching");
    expect(moduleFromPagePath("page:index")).toBe("index");
  });

  it("counts distinct categories", () => {
    expect(
      countCategories([
        "page:01-foundations/a",
        "page:01-foundations/b",
        "page:04-caching/c",
        "quiz:x",
      ])
    ).toBe(2);
    expect(countCategories([])).toBe(0);
  });

  it("counts quiz awards", () => {
    expect(countQuizAwards(["quiz:a", "quiz:b", "page:x"])).toBe(2);
  });
});

describe("evaluateAchievements (pure)", () => {
  it("starts with nothing unlocked", () => {
    const result = evaluateAchievements(baseInput);
    for (const a of ACHIEVEMENT_DEFINITIONS) {
      expect(result[a.id].unlocked).toBe(false);
    }
  });

  it("unlocks First Steps after one page award", () => {
    const r = evaluateAchievements({
      ...baseInput,
      pageAwardIds: ["page:01-foundations/networking"],
    });
    expect(r["first-steps"].unlocked).toBe(true);
    expect(r["first-steps"].current).toBe(1);
  });

  it("unlocks Completionist when a module is complete", () => {
    const r = evaluateAchievements({ ...baseInput, moduleComplete: true });
    expect(r.completionist.unlocked).toBe(true);
  });

  it("unlocks Quiz Whiz at 10 perfect quizzes and caps progress", () => {
    const r = evaluateAchievements({ ...baseInput, perfectQuizzes: 12 });
    expect(r["quiz-whiz"].unlocked).toBe(true);
    expect(r["quiz-whiz"].current).toBe(10);
    expect(r["quiz-whiz"].goal).toBe(10);
  });

  it("unlocks Visualizer at 25 interactions (repeat allowed) and caps", () => {
    const r = evaluateAchievements({ ...baseInput, vizInteractions: 30 });
    expect(r.visualizer.unlocked).toBe(true);
    expect(r.visualizer.current).toBe(25);
  });

  it("unlocks Polyglot at 3 distinct categories", () => {
    const r = evaluateAchievements({
      ...baseInput,
      pageAwardIds: [
        "page:01-foundations/a",
        "page:04-caching/b",
        "page:06-microservices/c",
      ],
    });
    expect(r.polyglot.unlocked).toBe(true);
    expect(r.polyglot.current).toBe(3);
  });

  it("keeps an already-unlocked badge unlocked even if progress drops", () => {
    const r = evaluateAchievements({
      ...baseInput,
      state: { unlocked: { "quiz-whiz": 1 }, vizInteractions: 0 },
    });
    expect(r["quiz-whiz"].unlocked).toBe(true);
  });
});

describe("useAchievements (reactive store)", () => {
  function Harness() {
    let store: ReturnType<typeof useAchievements> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useAchievements();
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

  it("starts disabled with zero unlocked", () => {
    const { store } = Harness();
    expect(store.enabled.value).toBe(false);
    expect(store.unlockedCount.value).toBe(0);
    expect(store.total.value).toBe(5);
  });

  it("does not progress while opted out", () => {
    const { store } = Harness();
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({ total: 10, awards: { "page:01-foundations/a": {} } })
    );
    expect(store.refresh()).toEqual([]);
    expect(store.unlockedCount.value).toBe(0);
  });

  it("derives and unlocks achievements from persisted state on enable", () => {
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 10,
        awards: {
          "page:01-foundations/a": {
            id: "page:01-foundations/a",
            source: "page",
          },
        },
      })
    );
    const { store } = Harness();
    store.enable();
    expect(store.enabled.value).toBe(true);
    expect(store.progress.value["first-steps"].unlocked).toBe(true);
    expect(store.unlockedCount.value).toBeGreaterThanOrEqual(1);
    expect(readAchievementsState().unlocked["first-steps"]).toBeGreaterThan(0);
  });

  it("counts viz interactions and unlocks Visualizer at 25", () => {
    writeAchievementsEnabled(true);
    writeAchievementsState({ unlocked: {}, vizInteractions: 24 });
    const { store } = Harness();
    store.recordVizInteraction();
    expect(store.progress.value.visualizer.current).toBe(25);
    expect(store.progress.value.visualizer.unlocked).toBe(true);
    expect(readAchievementsState().vizInteractions).toBe(25);
  });

  it("emits sdm:achievements-changed with newly unlocked ids", () => {
    writeAchievementsEnabled(true);
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 10,
        awards: {
          "page:01-foundations/a": {
            id: "page:01-foundations/a",
            source: "page",
          },
        },
      })
    );
    const spy = vi.fn();
    window.addEventListener(ACHIEVEMENTS_CHANGED_EVENT, spy);
    Harness(); // onMounted refreshes and emits
    expect(spy).toHaveBeenCalled();
    const event = spy.mock.calls[0][0] as CustomEvent;
    expect(event.detail.unlocked).toContain("first-steps");
    window.removeEventListener(ACHIEVEMENTS_CHANGED_EVENT, spy);
  });

  it("re-evaluates on XP/quiz/viz events", () => {
    const { store } = Harness();
    store.enable();
    localStorage.setItem(
      "sdm:quiz:records",
      JSON.stringify({
        records: Object.fromEntries(
          Array.from({ length: 10 }, (_, i) => [
            `q${i}`,
            { percentage: 100, passed: true },
          ])
        ),
      })
    );
    window.dispatchEvent(new Event("sdm:quiz-passed"));
    expect(store.progress.value["quiz-whiz"].unlocked).toBe(true);
  });

  it("disable keeps unlocked badges but stops refresh", () => {
    const { store } = Harness();
    store.enable();
    store.recordVizInteraction();
    const before = store.unlockedCount.value;
    store.disable();
    expect(store.enabled.value).toBe(false);
    expect(store.unlockedCount.value).toBe(before);
    expect(store.refresh()).toEqual([]);
    expect(readAchievementsEnabled()).toBe(false);
  });

  it("reset clears everything", () => {
    const { store } = Harness();
    store.enable();
    store.recordVizInteraction();
    store.reset();
    expect(store.unlockedCount.value).toBe(0);
    expect(store.enabled.value).toBe(false);
    expect(readAchievementsState()).toEqual(EMPTY_ACHIEVEMENTS_STATE);
  });

  it("removes its listeners on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { wrapper } = Harness();
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(
      "sdm:quiz-passed",
      expect.any(Function)
    );
    const idx = mounted.indexOf(wrapper);
    if (idx >= 0) mounted.splice(idx, 1);
  });

  it("can be called outside a component without throwing", () => {
    expect(() => useAchievements()).not.toThrow();
  });
});
