/**
 * Unit tests for useLeaderboard — Task 3.2.6 (local-only rank leaderboard).
 *
 * Run with:  npx vitest run tests/composables/useLeaderboard.spec.ts
 *
 * Covers:
 *   • RANK_TIERS catalog / LEADERBOARD constants
 *   • resolveRank — tier boundaries, progress, top tier, invalid XP
 *   • cookie read/write helpers (SSR-safe)
 *   • readLeaderboardEnabled — localStorage source of truth + cookie fallback
 *   • buildLeaderboardData from persisted stores
 *   • useLeaderboard — opt-in gating, refresh, enable/disable/reset, SSR
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import {
  LEADERBOARD_CHANGED_EVENT,
  LEADERBOARD_COOKIE,
  LEADERBOARD_ENABLED_KEY,
  LEADERBOARD_STORAGE_KEY,
  RANK_TIERS,
  buildLeaderboardData,
  readLeaderboardCookie,
  readLeaderboardEnabled,
  resolveRank,
  useLeaderboard,
  writeLeaderboardCookie,
  writeLeaderboardEnabled,
} from "../../.vitepress/theme/composables/useLeaderboard";

const mounted: Array<{ unmount: () => void }> = [];

function clearCookies() {
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  });
}

beforeEach(() => {
  localStorage.clear();
  clearCookies();
  vi.restoreAllMocks();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  localStorage.clear();
  clearCookies();
});

describe("catalog and constants", () => {
  it("uses documented keys and event name", () => {
    expect(LEADERBOARD_STORAGE_KEY).toBe("sdm:leaderboard");
    expect(LEADERBOARD_ENABLED_KEY).toBe("sdm:leaderboard:enabled");
    expect(LEADERBOARD_COOKIE).toBe("sdm_leaderboard");
    expect(LEADERBOARD_CHANGED_EVENT).toBe("sdm:leaderboard-changed");
  });

  it("has a frozen, ascending rank ladder starting at 0", () => {
    expect(Object.isFrozen(RANK_TIERS)).toBe(true);
    expect(RANK_TIERS[0].minXp).toBe(0);
    for (let i = 1; i < RANK_TIERS.length; i += 1) {
      expect(RANK_TIERS[i].minXp).toBeGreaterThan(RANK_TIERS[i - 1].minXp);
    }
  });
});

describe("resolveRank", () => {
  it("starts at Novice with 0 XP", () => {
    const r = resolveRank(0);
    expect(r.tier.id).toBe("novice");
    expect(r.index).toBe(0);
    expect(r.next?.minXp).toBe(100);
    expect(r.progress).toBe(0);
    expect(r.toNext).toBe(100);
  });

  it("resolves exact tier boundaries", () => {
    expect(resolveRank(100).tier.id).toBe("learner");
    expect(resolveRank(300).tier.id).toBe("explorer");
    expect(resolveRank(600).tier.id).toBe("scholar");
    expect(resolveRank(1000).tier.id).toBe("master");
  });

  it("computes progress and remaining XP within a tier", () => {
    const r = resolveRank(150);
    expect(r.tier.id).toBe("learner");
    // 150 is a quarter of the way from 100 to 300.
    expect(r.progress).toBe(25);
    expect(r.toNext).toBe(150);
  });

  it("caps at the top tier with 100% progress and no next", () => {
    const r = resolveRank(5000);
    expect(r.tier.id).toBe("master");
    expect(r.next).toBeNull();
    expect(r.progress).toBe(100);
    expect(r.toNext).toBe(0);
  });

  it("handles invalid XP defensively", () => {
    expect(resolveRank(NaN).tier.id).toBe("novice");
    expect(resolveRank(-50).tier.id).toBe("novice");
    expect(resolveRank(undefined as unknown as number).tier.id).toBe("novice");
  });
});

describe("cookie helpers", () => {
  it("writes and reads the cookie mirror", () => {
    expect(readLeaderboardCookie()).toBe(false);
    writeLeaderboardCookie(true);
    expect(readLeaderboardCookie()).toBe(true);
    writeLeaderboardCookie(false);
    expect(readLeaderboardCookie()).toBe(false);
  });

  it("is SSR-safe when document is unavailable", () => {
    const original = globalThis.document;
    // @ts-expect-error simulate SSR
    delete globalThis.document;
    try {
      expect(readLeaderboardCookie()).toBe(false);
      expect(() => writeLeaderboardCookie(true)).not.toThrow();
    } finally {
      globalThis.document = original;
    }
  });
});

describe("readLeaderboardEnabled", () => {
  it("defaults to disabled", () => {
    expect(readLeaderboardEnabled()).toBe(false);
  });

  it("uses localStorage as source of truth", () => {
    writeLeaderboardEnabled(true);
    expect(readLeaderboardEnabled()).toBe(true);
    writeLeaderboardEnabled(false);
    expect(readLeaderboardEnabled()).toBe(false);
  });

  it("falls back to the cookie when localStorage has no value", () => {
    writeLeaderboardCookie(true);
    expect(readLeaderboardEnabled()).toBe(true);
  });

  it("prefers an explicit localStorage false over a stale cookie", () => {
    writeLeaderboardCookie(true);
    localStorage.setItem(LEADERBOARD_ENABLED_KEY, "false");
    expect(readLeaderboardEnabled()).toBe(false);
  });
});

describe("buildLeaderboardData", () => {
  it("derives XP, rank, best streak and badge count from local stores", () => {
    localStorage.setItem("sdm:xp", JSON.stringify({ total: 350, awards: {} }));
    localStorage.setItem(
      "sdm:streak",
      JSON.stringify({ count: 2, lastVisit: "2026-11-19", best: 9 })
    );
    localStorage.setItem(
      "sdm:achievements",
      JSON.stringify({
        unlocked: { "first-steps": 1, "quiz-whiz": 2 },
        vizInteractions: 0,
      })
    );

    const data = buildLeaderboardData();
    expect(data.xp).toBe(350);
    expect(data.rank.tier.id).toBe("explorer");
    expect(data.bestStreak).toBe(9);
    expect(data.unlockedCount).toBe(2);
  });

  it("defaults to an empty view on SSR / bad JSON", () => {
    localStorage.setItem("sdm:xp", "bad{{{json");
    const data = buildLeaderboardData();
    expect(data.xp).toBe(0);
    expect(data.rank.tier.id).toBe("novice");
  });
});

describe("useLeaderboard (reactive store)", () => {
  function Harness() {
    let store: ReturnType<typeof useLeaderboard> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useLeaderboard();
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

  it("starts disabled with a novice rank", () => {
    const { store } = Harness();
    expect(store.enabled.value).toBe(false);
    expect(store.data.value.rank.tier.id).toBe("novice");
  });

  it("does not reveal the board until enabled", () => {
    localStorage.setItem("sdm:xp", JSON.stringify({ total: 700, awards: {} }));
    const { store } = Harness();
    store.refresh();
    expect(store.data.value.xp).toBe(700); // data still readable internally
    expect(store.enabled.value).toBe(false); // but UI stays gated
  });

  it("enable persists the opt-in to localStorage and cookie, and emits", () => {
    const spy = vi.fn();
    window.addEventListener(LEADERBOARD_CHANGED_EVENT, spy);
    const { store } = Harness();
    store.enable();

    expect(store.enabled.value).toBe(true);
    expect(localStorage.getItem(LEADERBOARD_ENABLED_KEY)).toBe("true");
    expect(readLeaderboardCookie()).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener(LEADERBOARD_CHANGED_EVENT, spy);
  });

  it("disable opts out in both stores while keeping XP data", () => {
    localStorage.setItem("sdm:xp", JSON.stringify({ total: 120, awards: {} }));
    const { store } = Harness();
    store.enable();
    store.disable();
    expect(store.enabled.value).toBe(false);
    expect(readLeaderboardEnabled()).toBe(false);
    expect(readLeaderboardCookie()).toBe(false);
    expect(store.data.value.xp).toBe(120);
  });

  it("reset opts out and clears the flags", () => {
    const { store } = Harness();
    store.enable();
    store.reset();
    expect(store.enabled.value).toBe(false);
    expect(readLeaderboardEnabled()).toBe(false);
  });

  it("hydrates the opt-in from cookie fallback", () => {
    writeLeaderboardCookie(true);
    const { store } = Harness();
    expect(store.enabled.value).toBe(true);
  });

  it("can be called outside a component without throwing", () => {
    expect(() => useLeaderboard()).not.toThrow();
  });
});
