/**
 * Unit tests for useProgress composable.
 *
 * Run with:  npx vitest run tests/composables/useProgress.spec.ts
 *
 * These tests cover:
 *   • localStorage read/write round-trip
 *   • markComplete / markIncomplete / toggle
 *   • resetAll
 *   • SSR safety (no `window`/`localStorage`)
 *   • module inference + manifest aggregation
 *   • global & per-module percentage math
 *
 * Vitest + happy-dom are the project's chosen stack (see Phase 5
 * of OPTIMIZATION-TASKS.md). happy-dom provides a working
 * `window.localStorage` so no manual mock is needed.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PROGRESS_STORAGE_KEY,
  moduleFromPath,
  useProgress,
  type ModuleManifest,
} from "../../.vitepress/theme/composables/useProgress";

/**
 * Build a fresh localStorage-backed fake for tests. happy-dom
 * already provides one, but starting each test with a clean slate
 * avoids cross-test pollution.
 */
function clearStorage() {
  window.localStorage.clear();
}

describe("moduleFromPath", () => {
  it("extracts a numbered module slug", () => {
    expect(moduleFromPath("01-foundations/README")).toBe("01-foundations");
    expect(moduleFromPath("07-real-world-systems/twitter/")).toBe(
      "07-real-world-systems"
    );
  });

  it("returns the first segment for unnumbered paths", () => {
    expect(moduleFromPath("misc/notes")).toBe("misc");
  });

  it("returns empty string for empty input", () => {
    expect(moduleFromPath("")).toBe("");
  });
});

describe("useProgress — basic mutations", () => {
  beforeEach(clearStorage);
  afterEach(clearStorage);

  it("starts with no completed pages", () => {
    const p = useProgress();
    expect(p.completedPaths.value).toEqual([]);
    expect(p.globalPercent.value).toBe(0);
  });

  it("marks a page complete and records a timestamp", () => {
    const p = useProgress();
    p.markComplete("01-foundations/README");
    expect(p.isComplete("01-foundations/README")).toBe(true);
    const rec = p.state.value.completed["01-foundations/README"];
    expect(rec).toBeDefined();
    expect(typeof rec!.completedAt).toBe("number");
    expect(rec!.completedAt).toBeGreaterThan(0);
  });

  it("persists to localStorage under the documented key", () => {
    const p = useProgress();
    p.markComplete("01-foundations/README");
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.completed["01-foundations/README"]).toBeDefined();
  });

  it("does not overwrite an existing timestamp on re-mark", () => {
    const p = useProgress();
    p.markComplete("01-foundations/README");
    const first = p.state.value.completed["01-foundations/README"].completedAt;
    // Re-mark after a small delay.
    p.markComplete("01-foundations/README");
    const second = p.state.value.completed["01-foundations/README"].completedAt;
    expect(second).toBe(first);
  });

  it("marks a page incomplete", () => {
    const p = useProgress();
    p.markComplete("01-foundations/README");
    p.markIncomplete("01-foundations/README");
    expect(p.isComplete("01-foundations/README")).toBe(false);
  });

  it("toggle returns true when marking complete, false when unmarking", () => {
    const p = useProgress();
    expect(p.toggle("01-foundations/README")).toBe(true);
    expect(p.toggle("01-foundations/README")).toBe(false);
  });

  it("ignores empty paths", () => {
    const p = useProgress();
    p.markComplete("");
    p.markIncomplete("");
    p.toggle("");
    expect(p.completedPaths.value).toEqual([]);
  });

  it("ignores unknown paths in markIncomplete", () => {
    const p = useProgress();
    p.markIncomplete("never/marked");
    expect(p.completedPaths.value).toEqual([]);
  });
});

describe("useProgress — reset", () => {
  beforeEach(clearStorage);
  afterEach(clearStorage);

  it("wipes all progress and removes the storage key", () => {
    const p = useProgress();
    p.markComplete("01-foundations/README");
    p.markComplete("02-scalability/caching");
    expect(p.completedPaths.value.length).toBe(2);

    p.resetAll();
    expect(p.completedPaths.value).toEqual([]);
    expect(p.isComplete("01-foundations/README")).toBe(false);
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });
});

describe("useProgress — hydration from localStorage", () => {
  beforeEach(clearStorage);
  afterEach(clearStorage);

  it("reads an existing persisted state on hydrate()", () => {
    // Seed storage before composing.
    window.localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        completed: {
          "01-foundations/README": { completedAt: 1700000000000 },
        },
      })
    );

    const p = useProgress();
    // state should be empty until hydrate() is called explicitly.
    expect(p.completedPaths.value).toEqual([]);

    p.hydrate();
    expect(p.isComplete("01-foundations/README")).toBe(true);
    expect(p.completedPaths.value).toEqual(["01-foundations/README"]);
  });

  it("survives a malformed JSON payload gracefully", () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, "not-json{{{");
    const p = useProgress();
    expect(() => p.hydrate()).not.toThrow();
    expect(p.completedPaths.value).toEqual([]);
  });

  it("drops malformed completion entries but keeps valid ones", () => {
    window.localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        completed: {
          good: { completedAt: 1234 },
          bad: { completedAt: "definitely-not-a-number" },
          worse: null,
        },
      })
    );
    const p = useProgress();
    p.hydrate();
    expect(p.isComplete("good")).toBe(true);
    expect(p.isComplete("bad")).toBe(false);
    expect(p.isComplete("worse")).toBe(false);
  });
});

describe("useProgress — aggregation with manifest", () => {
  const manifest: ModuleManifest = {
    "01-foundations": [
      "01-foundations/README",
      "01-foundations/networking",
      "01-foundations/os",
    ],
    "02-scalability": ["02-scalability/README", "02-scalability/caching"],
  };

  beforeEach(clearStorage);
  afterEach(clearStorage);

  it("computes total page count from the manifest", () => {
    const p = useProgress(manifest);
    expect(p.totalPages.value).toBe(5);
    expect(p.modules.value).toEqual(["01-foundations", "02-scalability"]);
  });

  it("computes per-module completion percentage", () => {
    const p = useProgress(manifest);
    p.markComplete("01-foundations/README");
    p.markComplete("01-foundations/networking");

    const foundations = p.moduleStats.value.find(
      (m) => m.module === "01-foundations"
    )!;
    expect(foundations.total).toBe(3);
    expect(foundations.done).toBe(2);
    expect(foundations.percent).toBe(66.7);
  });

  it("computes global percentage across all modules", () => {
    const p = useProgress(manifest);
    // Complete 2 of 5 pages.
    p.markComplete("01-foundations/README");
    p.markComplete("02-scalability/README");
    expect(p.globalPercent.value).toBe(40);
  });

  it("returns 0% when the manifest is empty", () => {
    const p = useProgress({});
    p.markComplete("anything");
    expect(p.globalPercent.value).toBe(0);
    expect(p.moduleStats.value).toEqual([]);
  });

  it("handles a module with zero declared pages", () => {
    const p = useProgress({ "empty-module": [] });
    expect(p.moduleStats.value[0].percent).toBe(0);
    expect(p.moduleStats.value[0].done).toBe(0);
  });

  it("ignores completed pages not declared in the manifest", () => {
    const p = useProgress(manifest);
    p.markComplete("99-uncategorized/page");
    // Should bump `completedPaths` but not affect any module stats.
    expect(p.completedPaths.value).toContain("99-uncategorized/page");
    expect(p.globalPercent.value).toBe(0); // No manifest pages done.
  });
});

describe("useProgress — SSR safety", () => {
  it("does not throw when instantiated without localStorage", () => {
    // Save and remove localStorage to simulate SSR.
    const original = window.localStorage;
    // @ts-expect-error: deliberately removing for the test
    delete window.localStorage;

    try {
      const p = useProgress({ "01-foundations": ["a", "b"] });
      expect(() => p.markComplete("a")).not.toThrow();
      expect(() => p.toggle("b")).not.toThrow();
      expect(() => p.resetAll()).not.toThrow();
      expect(p.completedPaths.value).toEqual([]);
      expect(p.globalPercent.value).toBe(0);
    } finally {
      // Restore — happy-dom provides `localStorage` on `window`.
      Object.defineProperty(window, "localStorage", {
        value: original,
        configurable: true,
      });
    }
  });
});
