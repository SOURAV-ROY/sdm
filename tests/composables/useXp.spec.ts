/**
 * Unit tests for useXp composable — Task 3.2.1 (gentle, opt-in XP).
 *
 * Run with:  npx vitest run tests/composables/useXp.spec.ts
 *
 * Covers:
 *   • XP_AWARDS / event names / storage keys
 *   • makeAwardId / isXpSource / normalizeXpState
 *   • read/write state + opt-in flag (malformed JSON, SSR)
 *   • applyXpAward — rates, dedup, immutability
 *   • vizIdFromEventTarget / dispatch helpers
 *   • useXp — opt-in gating, event hooks, once-per-item, enable/disable/reset
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";
import { COMPLETION_CHANGED_EVENT } from "../../.vitepress/theme/composables/usePageCompletion";
import {
  QUIZ_PASSED_EVENT,
  VIZ_COMPLETED_EVENT,
  XP_AWARDS,
  XP_CHANGED_EVENT,
  XP_ENABLED_KEY,
  XP_STORAGE_KEY,
  applyXpAward,
  dispatchQuizPassed,
  dispatchVizCompleted,
  isXpSource,
  makeAwardId,
  normalizeXpState,
  readXpEnabled,
  readXpState,
  useXp,
  vizIdFromEventTarget,
  writeXpEnabled,
  writeXpState,
  type XpState,
} from "../../.vitepress/theme/composables/useXp";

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
  it("uses the required award rates", () => {
    expect(XP_AWARDS).toEqual({ page: 10, quiz: 25, viz: 50 });
    expect(Object.isFrozen(XP_AWARDS)).toBe(true);
  });

  it("exposes stable keys and event names", () => {
    expect(XP_STORAGE_KEY).toBe("sdm:xp");
    expect(XP_ENABLED_KEY).toBe("sdm:xp:enabled");
    expect(XP_CHANGED_EVENT).toBe("sdm:xp-changed");
    expect(QUIZ_PASSED_EVENT).toBe("sdm:quiz-passed");
    expect(VIZ_COMPLETED_EVENT).toBe("sdm:viz-completed");
  });
});

describe("makeAwardId / isXpSource", () => {
  it("builds prefixed, trimmed ids", () => {
    expect(makeAwardId("page", "01-foundations/networking")).toBe(
      "page:01-foundations/networking"
    );
    expect(makeAwardId("quiz", "  abc  ")).toBe("quiz:abc");
  });

  it("validates sources", () => {
    expect(isXpSource("page")).toBe(true);
    expect(isXpSource("quiz")).toBe(true);
    expect(isXpSource("viz")).toBe(true);
    expect(isXpSource("other")).toBe(false);
    expect(isXpSource(null)).toBe(false);
  });
});

describe("normalizeXpState", () => {
  it("returns empty state for invalid input", () => {
    expect(normalizeXpState(null)).toEqual({ total: 0, awards: {} });
    expect(normalizeXpState("x")).toEqual({ total: 0, awards: {} });
    expect(normalizeXpState(undefined)).toEqual({ total: 0, awards: {} });
  });

  it("drops invalid award records and keeps valid ones", () => {
    const state = normalizeXpState({
      total: 35,
      awards: {
        "page:a": { id: "page:a", source: "page", amount: 10, awardedAt: 1 },
        bad: { id: "bad", source: "nope", amount: 5 },
        alsoBad: { id: "x", source: "quiz", amount: "25" },
      },
    });
    expect(state.total).toBe(35);
    expect(Object.keys(state.awards)).toEqual(["page:a"]);
  });

  it("defaults a non-finite total to zero", () => {
    expect(normalizeXpState({ total: "100", awards: {} }).total).toBe(0);
  });
});

describe("read/write state and opt-in", () => {
  it("defaults to empty state and disabled", () => {
    expect(readXpState()).toEqual({ total: 0, awards: {} });
    expect(readXpEnabled()).toBe(false);
  });

  it("round-trips state and the enabled flag", () => {
    const state: XpState = {
      total: 60,
      awards: {
        "viz:x": { id: "viz:x", source: "viz", amount: 50, awardedAt: 7 },
      },
    };
    writeXpState(state);
    writeXpEnabled(true);
    expect(readXpState()).toEqual(state);
    expect(readXpEnabled()).toBe(true);
  });

  it("survives malformed JSON", () => {
    localStorage.setItem(XP_STORAGE_KEY, "not-json{{{");
    expect(readXpState()).toEqual({ total: 0, awards: {} });
  });

  it("is safe when localStorage is unavailable (SSR)", () => {
    const original = window.localStorage;
    // @ts-expect-error deliberately remove for the SSR check
    delete window.localStorage;
    try {
      expect(readXpState()).toEqual({ total: 0, awards: {} });
      expect(readXpEnabled()).toBe(false);
      expect(() => writeXpState({ total: 0, awards: {} })).not.toThrow();
      expect(() => writeXpEnabled(true)).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", {
        value: original,
        configurable: true,
      });
    }
  });
});

describe("applyXpAward", () => {
  const empty: XpState = { total: 0, awards: {} };

  it("applies each award rate", () => {
    expect(applyXpAward(empty, "page", "p", 1).delta).toBe(10);
    expect(applyXpAward(empty, "quiz", "q", 1).delta).toBe(25);
    expect(applyXpAward(empty, "viz", "v", 1).delta).toBe(50);
  });

  it("updates the total and stores the award", () => {
    const result = applyXpAward(empty, "quiz", "q1", 123);
    expect(result.state.total).toBe(25);
    expect(result.state.awards["quiz:q1"]).toEqual({
      id: "quiz:q1",
      source: "quiz",
      amount: 25,
      awardedAt: 123,
    });
  });

  it("does not mutate the input state", () => {
    applyXpAward(empty, "page", "p", 1);
    expect(empty).toEqual({ total: 0, awards: {} });
  });

  it("is idempotent (no farming)", () => {
    const first = applyXpAward(empty, "page", "same", 1);
    const second = applyXpAward(first.state, "page", "same", 2);
    expect(second.delta).toBe(0);
    expect(second.state).toBe(first.state);
    expect(second.state.total).toBe(10);
  });

  it(" distinguishes awards with the same id but different sources", () => {
    const first = applyXpAward(empty, "page", "x", 1);
    const second = applyXpAward(first.state, "quiz", "x", 2);
    expect(second.delta).toBe(25);
    expect(second.state.total).toBe(35);
  });

  it("rejects empty ids", () => {
    expect(applyXpAward(empty, "page", "", 1).delta).toBe(0);
  });
});

describe("vizIdFromEventTarget / dispatch helpers", () => {
  it("finds the nearest [data-viz] ancestor", () => {
    const root = document.createElement("div");
    root.setAttribute("data-viz", "raft-consensus");
    const child = document.createElement("button");
    root.appendChild(child);
    expect(vizIdFromEventTarget(child)).toBe("raft-consensus");
    expect(vizIdFromEventTarget(root)).toBe("raft-consensus");
  });

  it("returns empty for unrelated or nullish targets", () => {
    expect(vizIdFromEventTarget(document.createElement("p"))).toBe("");
    expect(vizIdFromEventTarget(null)).toBe("");
  });

  it("dispatches quiz and viz events with the expected detail", () => {
    const spy = vi.spyOn(window, "dispatchEvent");
    expect(dispatchQuizPassed("q1", { percentage: 90 })).toBe(true);
    const quizEvent = spy.mock.calls[0][0] as CustomEvent;
    expect(quizEvent.type).toBe(QUIZ_PASSED_EVENT);
    expect(quizEvent.detail).toEqual({ quizId: "q1", percentage: 90 });

    expect(dispatchVizCompleted("cdn-routing")).toBe(true);
    const vizEvent = spy.mock.calls[1][0] as CustomEvent;
    expect(vizEvent.type).toBe(VIZ_COMPLETED_EVENT);
    expect(vizEvent.detail).toEqual({ vizId: "cdn-routing" });
  });

  it("does not dispatch an empty viz id", () => {
    const spy = vi.spyOn(window, "dispatchEvent");
    expect(dispatchVizCompleted("")).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("useXp (reactive store)", () => {
  function Harness() {
    let store: ReturnType<typeof useXp> | undefined;
    const Probe = defineComponent({
      setup() {
        store = useXp();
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

  it("starts disabled with zero XP", () => {
    const { store } = Harness();
    expect(store.enabled.value).toBe(false);
    expect(store.total.value).toBe(0);
    expect(store.awardCount.value).toBe(0);
  });

  it("ignores awards until opted in", () => {
    const { store } = Harness();
    expect(store.award("page", "p")).toBe(0);
    expect(store.total.value).toBe(0);

    store.enable();
    expect(store.enabled.value).toBe(true);
    expect(store.award("page", "p")).toBe(10);
    expect(store.total.value).toBe(10);
  });

  it("awards once per item and persists", () => {
    const { store } = Harness();
    store.enable();
    expect(store.award("quiz", "q1")).toBe(25);
    expect(store.award("quiz", "q1")).toBe(0);
    expect(store.total.value).toBe(25);
    expect(readXpState().total).toBe(25);
  });

  it("emits sdm:xp-changed with the delta", () => {
    const { store } = Harness();
    store.enable();
    const spy = vi.fn();
    window.addEventListener(XP_CHANGED_EVENT, spy);

    store.award("viz", "v1");
    const event = spy.mock.calls[0][0] as CustomEvent;
    expect(event.detail).toMatchObject({
      delta: 50,
      total: 50,
      source: "viz",
      id: "v1",
    });
    window.removeEventListener(XP_CHANGED_EVENT, spy);
  });

  it("awards on page completion events only when completed", () => {
    const { store } = Harness();
    store.enable();
    window.dispatchEvent(
      new CustomEvent(COMPLETION_CHANGED_EVENT, {
        detail: { path: "01-foundations/networking", completed: false },
      })
    );
    expect(store.total.value).toBe(0);

    window.dispatchEvent(
      new CustomEvent(COMPLETION_CHANGED_EVENT, {
        detail: { path: "01-foundations/networking", completed: true },
      })
    );
    expect(store.total.value).toBe(10);
  });

  it("awards on quiz-passed and viz-completed events", () => {
    const { store } = Harness();
    store.enable();
    window.dispatchEvent(
      new CustomEvent(QUIZ_PASSED_EVENT, { detail: { quizId: "networking" } })
    );
    window.dispatchEvent(
      new CustomEvent(VIZ_COMPLETED_EVENT, { detail: { vizId: "raft" } })
    );
    expect(store.total.value).toBe(75);
  });

  it("awards on the first interaction with a [data-viz] element", () => {
    const { store } = Harness();
    store.enable();
    const root = document.createElement("div");
    root.setAttribute("data-viz", "sharding");
    const button = document.createElement("button");
    root.appendChild(button);
    document.body.appendChild(root);

    button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(store.total.value).toBe(50);
    // Same viz again — no extra XP.
    button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(store.total.value).toBe(50);
  });

  it("disable keeps earned XP but stops further awards", () => {
    const { store } = Harness();
    store.enable();
    store.award("page", "p");
    store.disable();
    expect(store.enabled.value).toBe(false);
    expect(store.total.value).toBe(10);
    expect(store.award("page", "p2")).toBe(0);
    expect(readXpEnabled()).toBe(false);
  });

  it("hydrates persisted state on enable", () => {
    localStorage.setItem(
      XP_STORAGE_KEY,
      JSON.stringify({
        total: 40,
        awards: { "quiz:old": { id: "quiz:old", source: "quiz", amount: 25 } },
      })
    );
    const { store } = Harness();
    store.enable();
    expect(readXpEnabled()).toBe(true);
    expect(store.total.value).toBe(40);
  });

  it("reset clears everything", () => {
    const { store } = Harness();
    store.enable();
    store.award("page", "p");
    store.reset();
    expect(store.total.value).toBe(0);
    expect(store.awardCount.value).toBe(0);
    expect(store.enabled.value).toBe(false);
    expect(readXpState()).toEqual({ total: 0, awards: {} });
  });

  it("removes its event listeners on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { wrapper } = Harness();
    wrapper.unmount();
    const idx = mounted.indexOf(wrapper);
    if (idx >= 0) mounted.splice(idx, 1);
    expect(remove).toHaveBeenCalledWith(
      QUIZ_PASSED_EVENT,
      expect.any(Function)
    );
    expect(remove).toHaveBeenCalledWith(
      VIZ_COMPLETED_EVENT,
      expect.any(Function)
    );
  });
});
