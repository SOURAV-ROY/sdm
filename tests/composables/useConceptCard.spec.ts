/**
 * Unit tests for useConceptCard composable — pure-logic helpers for
 * the <ConceptCard> component.
 *
 * Run with:  npx vitest run tests/composables/useConceptCard.spec.ts
 */

import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  ALLOWED_DIFFICULTIES,
  buildCssVars,
  DIFFICULTY_ACCENT,
  isDifficulty,
  normalizeDifficulty,
  normalizeTags,
  useConceptCard,
} from "../../.vitepress/theme/composables/useConceptCard";

// ─── normalizeTags ────────────────────────────────────────────────────────
describe("normalizeTags", () => {
  it("returns [] for null / undefined", () => {
    expect(normalizeTags(null)).toEqual([]);
    expect(normalizeTags(undefined)).toEqual([]);
  });

  it("returns [] for empty string / empty array", () => {
    expect(normalizeTags("")).toEqual([]);
    expect(normalizeTags([])).toEqual([]);
  });

  it("splits a comma-separated string", () => {
    expect(normalizeTags("a, b, c")).toEqual(["a", "b", "c"]);
  });

  it("trims whitespace around each tag", () => {
    expect(normalizeTags("  alpha ,   beta ,gamma  ")).toEqual([
      "alpha",
      "beta",
      "gamma",
    ]);
  });

  it("passes an array through with trimming", () => {
    expect(normalizeTags(["  one ", "two", "  three  "])).toEqual([
      "one",
      "two",
      "three",
    ]);
  });

  it("deduplicates tags (case-sensitive, exact match)", () => {
    expect(normalizeTags(["a", "b", "a", "A"])).toEqual(["a", "b", "A"]);
  });

  it("drops empty / whitespace-only entries", () => {
    expect(normalizeTags(["a", "", "  ", "b"])).toEqual(["a", "b"]);
  });

  it("coerces non-string items via String()", () => {
    expect(normalizeTags([1, 2, 3])).toEqual(["1", "2", "3"]);
    expect(normalizeTags(42)).toEqual(["42"]);
  });

  it("handles a single bare string (not comma-separated)", () => {
    expect(normalizeTags("solo")).toEqual(["solo"]);
  });
});

// ─── Difficulty validation ────────────────────────────────────────────────
describe("ALLOWED_DIFFICULTIES", () => {
  it("contains exactly the three canonical levels", () => {
    expect([...ALLOWED_DIFFICULTIES]).toEqual([
      "beginner",
      "intermediate",
      "advanced",
    ]);
  });
});

describe("isDifficulty", () => {
  it("returns true for valid difficulties", () => {
    expect(isDifficulty("beginner")).toBe(true);
    expect(isDifficulty("intermediate")).toBe(true);
    expect(isDifficulty("advanced")).toBe(true);
  });

  it("returns false for unknown strings", () => {
    expect(isDifficulty("expert")).toBe(false);
    expect(isDifficulty("Beginner")).toBe(false); // case-sensitive
    expect(isDifficulty("")).toBe(false);
  });

  it("returns false for non-strings", () => {
    expect(isDifficulty(null)).toBe(false);
    expect(isDifficulty(undefined)).toBe(false);
    expect(isDifficulty(0)).toBe(false);
    expect(isDifficulty({})).toBe(false);
    expect(isDifficulty(["beginner"])).toBe(false);
  });
});

describe("normalizeDifficulty", () => {
  it("passes valid values through", () => {
    expect(normalizeDifficulty("beginner")).toBe("beginner");
    expect(normalizeDifficulty("intermediate")).toBe("intermediate");
    expect(normalizeDifficulty("advanced")).toBe("advanced");
  });

  it("defaults to 'beginner' for invalid input", () => {
    expect(normalizeDifficulty("wizard")).toBe("beginner");
    expect(normalizeDifficulty(null)).toBe("beginner");
    expect(normalizeDifficulty(undefined)).toBe("beginner");
    expect(normalizeDifficulty(42)).toBe("beginner");
    expect(normalizeDifficulty("")).toBe("beginner");
  });
});

describe("DIFFICULTY_ACCENT", () => {
  it("is frozen", () => {
    expect(Object.isFrozen(DIFFICULTY_ACCENT)).toBe(true);
  });

  it("matches the site brand palette", () => {
    expect(DIFFICULTY_ACCENT.beginner.toLowerCase()).toBe("#10b981");
    expect(DIFFICULTY_ACCENT.intermediate.toLowerCase()).toBe("#f59e0b");
    expect(DIFFICULTY_ACCENT.advanced.toLowerCase()).toBe("#ef4444");
  });
});

// ─── buildCssVars ─────────────────────────────────────────────────────────
describe("buildCssVars", () => {
  it("returns {} for empty string", () => {
    expect(buildCssVars("")).toEqual({});
  });

  it("returns {} for non-string input", () => {
    // @ts-expect-error — testing the runtime guard
    expect(buildCssVars(null)).toEqual({});
    // @ts-expect-error
    expect(buildCssVars(undefined)).toEqual({});
    // @ts-expect-error
    expect(buildCssVars(123)).toEqual({});
  });

  it("returns a single CSS var map when accent is provided", () => {
    expect(buildCssVars("#ff00ff")).toEqual({ "--cc-accent": "#ff00ff" });
  });

  it("preserves any valid CSS color string", () => {
    expect(buildCssVars("hsl(120, 50%, 50%)")).toEqual({
      "--cc-accent": "hsl(120, 50%, 50%)",
    });
  });
});

// ─── useConceptCard composable ────────────────────────────────────────────
describe("useConceptCard composable", () => {
  it("returns reactive tagList, difficulty, accentColor, cssVars", () => {
    const c = useConceptCard({
      tags: () => ["a", "b"],
      difficulty: () => "advanced",
      accent: () => "",
    });
    expect(c.tagList.value).toEqual(["a", "b"]);
    expect(c.difficulty.value).toBe("advanced");
    expect(c.accentColor.value.toLowerCase()).toBe("#ef4444");
    expect(c.cssVars.value).toEqual({});
  });

  it("normalizes invalid difficulty via accentColor", () => {
    const c = useConceptCard({
      tags: () => [],
      difficulty: () => "wizard",
      accent: () => "",
    });
    expect(c.difficulty.value).toBe("beginner");
    expect(c.accentColor.value.toLowerCase()).toBe("#10b981");
  });

  it("emits a CSS var when accent is set", () => {
    const c = useConceptCard({
      tags: () => [],
      difficulty: () => "beginner",
      accent: () => "#aabbcc",
    });
    expect(c.cssVars.value).toEqual({ "--cc-accent": "#aabbcc" });
  });

  it("reacts to live source changes", () => {
    // The composable's getters must read from a reactive source for
    // Vue's computed() to track the dependency. We use refs and unwrap
    // them inside the getters.
    const difficultyRef = ref<string>("beginner");
    const accentRef = ref<string>("");
    const c = useConceptCard({
      tags: () => ["a"],
      difficulty: () => difficultyRef.value,
      accent: () => accentRef.value,
    });
    expect(c.accentColor.value.toLowerCase()).toBe("#10b981");

    difficultyRef.value = "advanced";
    expect(c.accentColor.value.toLowerCase()).toBe("#ef4444");

    accentRef.value = "#123456";
    expect(c.cssVars.value).toEqual({ "--cc-accent": "#123456" });
  });

  it("handles comma-separated string tags", () => {
    const c = useConceptCard({
      tags: () => "alpha, beta, gamma",
      difficulty: () => "intermediate",
      accent: () => "",
    });
    expect(c.tagList.value).toEqual(["alpha", "beta", "gamma"]);
  });

  it("preserves all three difficulties' accent colors", () => {
    for (const lvl of ALLOWED_DIFFICULTIES) {
      const c = useConceptCard({
        tags: () => [],
        difficulty: () => lvl,
        accent: () => "",
      });
      expect(c.accentColor.value).toBe(DIFFICULTY_ACCENT[lvl]);
    }
  });
});
