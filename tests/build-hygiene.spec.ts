/**
 * Regression guards for the two `vitepress build` warnings fixed in this repo:
 *   1. "State is imported from external module ts-fsrs but never used"
 *   2. "Some chunks are larger than 2000 kB after minification"
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHUNK_BUDGET_KB,
  ROOT,
} from "../scripts/check-bundle-size.mjs";

const read = (relative: string) => readFileSync(join(ROOT, relative), "utf8");

describe("build warning — unused ts-fsrs State import", () => {
  const source = read(".vitepress/theme/composables/useFlashcards.ts");

  it("imports State as a type, not a runtime value", () => {
    expect(source).toMatch(
      /import\s*\{[^}]*\btype\s+State\b[^}]*\}\s*from\s*"ts-fsrs"/
    );
    expect(source).not.toMatch(
      /import\s*\{[^}]*(?<!type\s)\bState\b[^}]*\}\s*from\s*"ts-fsrs"/
    );
  });

  it("re-exports State on the type-only export line", () => {
    expect(source).toContain("export type { Card, FlashcardItem, State }");
    expect(source).not.toContain("export { Rating, State }");
  });

  it("still exports Rating as a runtime value for Flashcards.vue", () => {
    expect(source).toMatch(/export\s*\{\s*Rating\s*\}/);
  });
});

const META_DOCS = [
  "CLAUDE.md",
  "README.md",
  "OPTIMIZATION-TASKS.md",
  "optimization-guide.md",
  "optimization-implementation-plan.md",
];

describe("build warning — oversized local search index chunk", () => {
  it("excludes internal/meta docs from the reader-facing search index", () => {
    for (const file of META_DOCS) {
      const source = read(file);
      expect(source.startsWith("---\n")).toBe(true);
      const frontmatter = source.slice(4, source.indexOf("\n---", 4));
      expect(frontmatter).toMatch(/^search:\s*false\s*$/m);
    }
  });

  describe("Task 4.1.9 — self-hosted Inter font", () => {
    it("does not preload a separate public copy of the bundled font", () => {
      const config = read(".vitepress/config.ts");
      expect(config).not.toContain(`href: "/fonts/inter-latin-variable.woff2"`);
      expect(config).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    });

    it("declares Inter with a variable weight range and font-display swap", () => {
      const css = read(".vitepress/theme/custom.css");
      expect(css).toContain(`font-family: "Inter"`);
      expect(css).toContain("font-weight: 100 900");
      expect(css).toContain("font-display: swap");
      expect(css).toContain("./fonts/inter-latin-variable.woff2");
    });

    it("includes a valid theme-local WOFF2 asset", () => {
      const fontPath = join(
        ROOT,
        ".vitepress/theme/fonts/inter-latin-variable.woff2"
      );
      expect(existsSync(fontPath)).toBe(true);
      expect(readFileSync(fontPath).subarray(0, 4).toString("ascii")).toBe(
        "wOF2"
      );
    });
  });

  it("keeps Rollup's chunk warning limit and the checker budget in sync", () => {
    expect(read(".vitepress/config.ts")).toContain(
      `chunkSizeWarningLimit: ${DEFAULT_CHUNK_BUDGET_KB}`
    );
  });

  const chunksDir = join(ROOT, ".vitepress/dist/assets/chunks");
  it.skipIf(!existsSync(chunksDir))(
    "built search-index chunk stays below the warning threshold",
    () => {
      const index = readdirSync(chunksDir).find((name) =>
        name.startsWith("@localSearchIndex")
      );
      expect(index).toBeDefined();
      const bytes = statSync(join(chunksDir, index!)).size;
      expect(bytes).toBeLessThan(DEFAULT_CHUNK_BUDGET_KB * 1024);
    }
  );
});
