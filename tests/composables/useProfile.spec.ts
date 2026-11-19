/**
 * Unit tests for useProfile — Task 3.2.4 (local-only profile page).
 *
 * Run with:  npx vitest run tests/composables/useProfile.spec.ts
 *
 * Covers:
 *   • buildActivity — merge/sort/cap of timestamped records, dedupe, labels
 *   • buildProfileData — summary counts and badge unlocked timestamps
 *   • readProfileData / buildExportPayload — localStorage snapshot + export shape
 *   • useProfile — refresh, buildExport, exportJson (Blob/anchor, SSR guards)
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import {
  ACHIEVEMENTS_STORAGE_KEY,
  ACHIEVEMENT_DEFINITIONS,
} from "../../.vitepress/theme/composables/useAchievements";
import { PROGRESS_STORAGE_KEY } from "../../.vitepress/theme/composables/useProgress";
import { QUIZ_STORAGE_KEY } from "../../.vitepress/theme/composables/useQuiz";
import { STREAK_STORAGE_KEY } from "../../.vitepress/theme/composables/useStreak";
import { XP_STORAGE_KEY } from "../../.vitepress/theme/composables/useXp";
import {
  buildActivity,
  buildExportPayload,
  buildProfileData,
  readProfileData,
  useProfile,
} from "../../.vitepress/theme/composables/useProfile";

const mounted: Array<{ unmount: () => void }> = [];
const T = 1_700_000_000_000;

const emptyInput = {
  xp: { total: 0, awards: {} },
  streak: { count: 0, lastVisit: "", best: 0 },
  achievements: { unlocked: {}, vizInteractions: 0 },
  quizRecords: {},
  progress: { completed: {} },
  pageCompletions: {},
};

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  localStorage.clear();
  vi.useRealTimers();
});

describe("buildActivity", () => {
  it("returns an empty feed for empty state", () => {
    expect(buildActivity(emptyInput)).toEqual([]);
  });

  it("collects XP awards with source-specific labels", () => {
    const events = buildActivity({
      ...emptyInput,
      xp: {
        total: 85,
        awards: {
          "page:01-foundations/networking": {
            id: "page:01-foundations/networking",
            source: "page",
            amount: 10,
            awardedAt: T,
          },
          "quiz:dns-basics": {
            id: "quiz:dns-basics",
            source: "quiz",
            amount: 25,
            awardedAt: T + 1000,
          },
          "viz:cache-sim": {
            id: "viz:cache-sim",
            source: "viz",
            amount: 50,
            awardedAt: T + 2000,
          },
        },
      },
    });
    expect(events).toHaveLength(3);
    expect(events[2].label).toContain("Read:");
    expect(events[1].label).toContain("Passed quiz:");
    expect(events[0].label).toContain("Used visualizer:");
  });

  it("sorts newest first and caps at 30 events", () => {
    const awards: Record<
      string,
      { id: string; source: "page"; amount: number; awardedAt: number }
    > = {};
    for (let i = 0; i < 40; i += 1) {
      awards[`page:p${i}`] = {
        id: `page:p${i}`,
        source: "page",
        amount: 10,
        awardedAt: T + i,
      };
    }
    const events = buildActivity({ ...emptyInput, xp: { total: 400, awards } });
    expect(events).toHaveLength(30);
    expect(events[0].at).toBe(T + 39);
    expect(events[events.length - 1].at).toBe(T + 10);
  });

  it("adds achievement, quiz, progress and streak events", () => {
    const events = buildActivity({
      ...emptyInput,
      achievements: {
        unlocked: { "first-steps": T + 5000 },
        vizInteractions: 0,
      },
      quizRecords: {
        q1: {
          quizId: "q1",
          score: 5,
          total: 5,
          percentage: 100,
          passed: true,
          completedAt: T + 4000,
          answers: {},
        },
      },
      progress: {
        completed: { "01-foundations/a": { completedAt: T + 3000 } },
      },
      streak: { count: 3, lastVisit: "2026-11-19", best: 3 },
    });
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain("achievement");
    expect(kinds).toContain("quiz");
    expect(kinds).toContain("page");
    expect(kinds).toContain("streak");
    expect(events.find((e) => e.kind === "achievement")?.label).toContain(
      "First Steps"
    );
  });

  it("de-duplicates a page mirrored into progress and sdm:completed", () => {
    const events = buildActivity({
      ...emptyInput,
      progress: { completed: { "01-foundations/a": { completedAt: T } } },
      pageCompletions: {
        "01-foundations/a": { completed: true, completedAt: T },
      },
    });
    expect(
      events.filter((e) => e.label.includes("01 foundations a"))
    ).toHaveLength(1);
  });

  it("ignores non-completed page records and invalid timestamps", () => {
    const events = buildActivity({
      ...emptyInput,
      pageCompletions: {
        a: { completed: false, completedAt: T },
        b: { completed: true, completedAt: undefined },
      },
      xp: {
        total: 0,
        awards: {
          bad: { id: "bad", source: "page", amount: 10, awardedAt: NaN },
        },
      },
    });
    expect(events).toEqual([]);
  });
});

describe("buildProfileData", () => {
  it("computes the summary and badge states", () => {
    const data = buildProfileData({
      ...emptyInput,
      xp: {
        total: 35,
        awards: {
          "page:a": { id: "page:a", source: "page", amount: 10, awardedAt: T },
          "quiz:q": { id: "quiz:q", source: "quiz", amount: 25, awardedAt: T },
        },
      },
      streak: { count: 2, lastVisit: "2026-11-19", best: 4 },
      achievements: { unlocked: { "first-steps": T }, vizInteractions: 7 },
      quizRecords: {
        q: {
          quizId: "q",
          score: 5,
          total: 5,
          percentage: 100,
          passed: true,
          completedAt: T,
          answers: {},
        },
      },
      progress: { completed: { a: { completedAt: T } } },
    });

    expect(data.summary).toMatchObject({
      xp: 35,
      awards: 2,
      streak: 2,
      bestStreak: 4,
      unlockedCount: 1,
      achievementTotal: ACHIEVEMENT_DEFINITIONS.length,
      quizzesPassed: 1,
      pagesCompleted: 1,
      vizInteractions: 7,
    });
    expect(data.badges).toHaveLength(5);
    expect(data.badges.find((b) => b.id === "first-steps")?.unlockedAt).toBe(T);
    expect(
      data.badges.find((b) => b.id === "quiz-whiz")?.unlockedAt
    ).toBeNull();
  });
});

describe("readProfileData / buildExportPayload", () => {
  it("reads a fresh snapshot from localStorage", () => {
    localStorage.setItem(
      XP_STORAGE_KEY,
      JSON.stringify({
        total: 10,
        awards: {
          "page:a": { id: "page:a", source: "page", amount: 10, awardedAt: T },
        },
      })
    );
    localStorage.setItem(
      STREAK_STORAGE_KEY,
      JSON.stringify({ count: 3, lastVisit: "2026-11-19", best: 5 })
    );
    localStorage.setItem(
      ACHIEVEMENTS_STORAGE_KEY,
      JSON.stringify({ unlocked: { "first-steps": T }, vizInteractions: 2 })
    );
    const data = readProfileData();
    expect(data.summary.xp).toBe(10);
    expect(data.summary.streak).toBe(3);
    expect(data.summary.unlockedCount).toBe(1);
    expect(data.activity.length).toBeGreaterThan(0);
  });

  it("builds a versioned export payload including raw stores", () => {
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify({ records: {} }));
    localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({ completed: {} })
    );
    const data = readProfileData();
    const payload = buildExportPayload(data, new Date("2026-11-19T12:00:00Z"));
    expect(payload.version).toBe(1);
    expect(payload.exportedAt).toBe("2026-11-19T12:00:00.000Z");
    expect(payload.summary).toEqual(data.summary);
    expect(payload.activity).toEqual(data.activity);
    expect(payload.raw.quizRecords).toEqual({});
    expect(payload.raw.progress).toEqual({ completed: {} });
  });
});

describe("useProfile", () => {
  function Harness() {
    let store: ReturnType<typeof useProfile> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useProfile();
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

  it("exposes a reactive snapshot and rebuilds on refresh", () => {
    const { store } = Harness();
    expect(store.data.value.summary.xp).toBe(0);

    localStorage.setItem(
      XP_STORAGE_KEY,
      JSON.stringify({ total: 50, awards: {} })
    );
    store.refresh();
    expect(store.data.value.summary.xp).toBe(50);
  });

  it("buildExport returns a versioned payload", () => {
    const { store } = Harness();
    const payload = store.buildExport();
    expect(payload.version).toBe(1);
    expect(payload.summary).toEqual(store.data.value.summary);
  });

  it("exportJson creates and clicks a download anchor, then revokes the URL", () => {
    const create = vi.fn(() => "blob:mock");
    const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: create,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revoke,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const { store } = Harness();
    expect(store.exportJson()).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:mock");
    expect(document.querySelector("a[download]")).toBeNull(); // anchor removed
  });

  it("exportJson is a no-op when createObjectURL is unavailable (SSR safety)", () => {
    const original = URL.createObjectURL;
    // @ts-expect-error simulate an environment without object URLs
    delete URL.createObjectURL;
    try {
      const { store } = Harness();
      expect(store.exportJson()).toBe(false);
    } finally {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: original,
      });
    }
  });

  it("can be called outside a component without throwing", () => {
    expect(() => useProfile()).not.toThrow();
  });
});
