/**
 * Unit tests for useDifficulty composable + DifficultyBadge helpers.
 *
 * Run with:  npx vitest run tests/composables/useDifficulty.spec.ts
 *
 * Covers:
 *   • Constants — DIFFICULTY_LEVELS, DIFFICULTY_META shape
 *   • Type guards — isDifficultyLevel
 *   • normalizeDifficulty — invalid input fallback
 *   • getDifficultyMeta — level lookup with safe fallback
 *   • difficultyTooltip — composed tooltip text
 *   • inferDifficultyFromModule — module-number heuristic
 *   • extractDifficultyFromFrontmatter — YAML parsing
 *   • resolveDifficulty — explicit > inferred
 *   • useDifficulty — reactive computed
 *   • difficultyTag — kebab-case helper
 */

import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  DIFFICULTY_LEVELS,
  DIFFICULTY_META,
  difficultyTag,
  difficultyTooltip,
  extractDifficultyFromFrontmatter,
  getDifficultyMeta,
  inferDifficultyFromModule,
  isDifficultyLevel,
  normalizeDifficulty,
  resolveDifficulty,
  useDifficulty,
  type DifficultyLevel,
} from "../../.vitepress/theme/composables/useDifficulty";

describe("constants", () => {
  it("DIFFICULTY_LEVELS is exactly three entries in canonical order", () => {
    expect(DIFFICULTY_LEVELS).toEqual(["beginner", "intermediate", "advanced"]);
  });

  it("DIFFICULTY_META has metadata for every level", () => {
    for (const lvl of DIFFICULTY_LEVELS) {
      const m = DIFFICULTY_META[lvl];
      expect(m.level).toBe(lvl);
      expect(m.label.length).toBeGreaterThan(0);
      expect(m.icon.length).toBeGreaterThan(0);
      expect(m.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(m.description.length).toBeGreaterThan(20);
      expect(m.prerequisites.length).toBeGreaterThan(10);
      expect(m.experienceYears).toMatch(/\d/);
    }
  });
});

describe("isDifficultyLevel", () => {
  it("accepts the three canonical levels", () => {
    for (const lvl of DIFFICULTY_LEVELS) {
      expect(isDifficultyLevel(lvl)).toBe(true);
    }
  });

  it("rejects unknown strings and non-strings", () => {
    expect(isDifficultyLevel("expert")).toBe(false);
    expect(isDifficultyLevel("")).toBe(false);
    expect(isDifficultyLevel(null)).toBe(false);
    expect(isDifficultyLevel(undefined)).toBe(false);
    expect(isDifficultyLevel(123)).toBe(false);
    expect(isDifficultyLevel({})).toBe(false);
    expect(isDifficultyLevel(["beginner"])).toBe(false);
  });
});

describe("normalizeDifficulty", () => {
  it("passes through valid levels", () => {
    expect(normalizeDifficulty("beginner")).toBe("beginner");
    expect(normalizeDifficulty("intermediate")).toBe("intermediate");
    expect(normalizeDifficulty("advanced")).toBe("advanced");
  });

  it("falls back to intermediate for invalid input", () => {
    expect(normalizeDifficulty("nope")).toBe("intermediate");
    expect(normalizeDifficulty(null)).toBe("intermediate");
    expect(normalizeDifficulty(undefined)).toBe("intermediate");
    expect(normalizeDifficulty(123)).toBe("intermediate");
    expect(normalizeDifficulty("")).toBe("intermediate");
  });
});

describe("getDifficultyMeta", () => {
  it("returns matching metadata for each level", () => {
    expect(getDifficultyMeta("beginner").color.toLowerCase()).toBe("#10b981");
    expect(getDifficultyMeta("intermediate").color.toLowerCase()).toBe(
      "#f59e0b"
    );
    expect(getDifficultyMeta("advanced").color.toLowerCase()).toBe("#ef4444");
  });

  it("falls back to intermediate metadata for unknown levels", () => {
    expect(getDifficultyMeta("garbage" as DifficultyLevel).level).toBe(
      "intermediate"
    );
  });
});

describe("difficultyTooltip", () => {
  it("contains the label, experience range, and prerequisites", () => {
    const tip = difficultyTooltip("beginner");
    expect(tip).toContain(DIFFICULTY_META.beginner.label);
    expect(tip).toContain(DIFFICULTY_META.beginner.experienceYears);
    expect(tip).toContain("Prerequisites:");
  });

  it("is a multi-line string", () => {
    expect(difficultyTooltip("advanced").split("\n\n").length).toBe(3);
  });
});

describe("inferDifficultyFromModule", () => {
  it("maps 01 → beginner", () => {
    expect(inferDifficultyFromModule("01-foundations")).toBe("beginner");
  });

  it("maps 02–07 → intermediate", () => {
    expect(inferDifficultyFromModule("02-scalability")).toBe("intermediate");
    expect(inferDifficultyFromModule("03-databases")).toBe("intermediate");
    expect(inferDifficultyFromModule("04-caching")).toBe("intermediate");
    expect(inferDifficultyFromModule("05-messaging")).toBe("intermediate");
    expect(inferDifficultyFromModule("06-microservices")).toBe("intermediate");
    expect(inferDifficultyFromModule("07-real-world-systems")).toBe(
      "intermediate"
    );
  });

  it("maps 08–12 → advanced", () => {
    expect(inferDifficultyFromModule("08-case-studies")).toBe("advanced");
    expect(inferDifficultyFromModule("09-design-patterns")).toBe("advanced");
    expect(inferDifficultyFromModule("10-monitoring")).toBe("advanced");
    expect(inferDifficultyFromModule("11-academic-research")).toBe("advanced");
    expect(inferDifficultyFromModule("12-interview-prep")).toBe("advanced");
  });

  it("defaults to intermediate when the module has no numeric prefix", () => {
    expect(inferDifficultyFromModule("misc")).toBe("intermediate");
  });
});

describe("extractDifficultyFromFrontmatter", () => {
  it("parses `difficulty: beginner`", () => {
    const fm = "title: Foo\ndifficulty: beginner\n---\n";
    expect(extractDifficultyFromFrontmatter(fm)).toBe("beginner");
  });

  it('parses `difficulty: "advanced"` (quoted)', () => {
    const fm = 'title: Foo\ndifficulty: "advanced"\n';
    expect(extractDifficultyFromFrontmatter(fm)).toBe("advanced");
  });

  it("returns undefined when the key is missing", () => {
    expect(
      extractDifficultyFromFrontmatter("title: Foo\nauthor: Bar")
    ).toBeUndefined();
  });

  it("returns undefined for an invalid value", () => {
    const fm = "difficulty: expert";
    expect(extractDifficultyFromFrontmatter(fm)).toBeUndefined();
  });

  it("returns undefined for null / empty / non-string input", () => {
    expect(extractDifficultyFromFrontmatter(null)).toBeUndefined();
    expect(extractDifficultyFromFrontmatter(undefined)).toBeUndefined();
    expect(extractDifficultyFromFrontmatter("")).toBeUndefined();
  });
});

describe("resolveDifficulty", () => {
  it("uses the explicit frontmatter value when present", () => {
    expect(resolveDifficulty("difficulty: advanced", "01-foundations")).toBe(
      "advanced"
    );
    expect(resolveDifficulty("difficulty: beginner", "08-case-studies")).toBe(
      "beginner"
    );
  });

  it("falls back to the module heuristic when frontmatter is absent", () => {
    expect(resolveDifficulty("", "01-foundations")).toBe("beginner");
    expect(resolveDifficulty("", "07-real-world-systems")).toBe("intermediate");
    expect(resolveDifficulty("", "12-interview-prep")).toBe("advanced");
  });

  it("falls back to intermediate when both are missing", () => {
    expect(resolveDifficulty(null, "no-number-here")).toBe("intermediate");
  });

  it("ignores invalid frontmatter values and uses the heuristic", () => {
    expect(
      resolveDifficulty("difficulty: wizard", "07-real-world-systems")
    ).toBe("intermediate");
  });
});

describe("useDifficulty composable", () => {
  it("returns a reactive meta object", () => {
    const lvlRef = ref<string>("beginner");
    const meta = useDifficulty(() => lvlRef.value);
    expect(meta.value.level).toBe("beginner");
    expect(meta.value.color.toLowerCase()).toBe("#10b981");

    lvlRef.value = "advanced";
    expect(meta.value.level).toBe("advanced");
    expect(meta.value.color.toLowerCase()).toBe("#ef4444");
  });

  it("coerces invalid input to intermediate metadata", () => {
    const meta = useDifficulty(() => "nope");
    expect(meta.value.level).toBe("intermediate");
  });
});

describe("difficultyTag", () => {
  it("returns the kebab-case tag form", () => {
    expect(difficultyTag("beginner")).toBe("difficulty-beginner");
    expect(difficultyTag("intermediate")).toBe("difficulty-intermediate");
    expect(difficultyTag("advanced")).toBe("difficulty-advanced");
  });
});
