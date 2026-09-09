import { computed, type ComputedRef } from "vue";

/**
 * useConceptCard — Pure-logic helpers for the `<ConceptCard>` component.
 * Centralizes the props → derived values so the component template can
 * stay declarative and the logic is unit-testable in isolation.
 *
 *   • normalizeTags()  — accepts string|array, returns string[]
 *   • buildCssVars()   — turns accent override into a CSS var map
 *   • difficultyAccent() — canonical hex per difficulty level
 *   • useConceptCard() — Vue composable that combines the above
 */

export const ALLOWED_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export type Difficulty = (typeof ALLOWED_DIFFICULTIES)[number];

/** Canonical brand-aligned accent color per difficulty level. */
export const DIFFICULTY_ACCENT: Record<Difficulty, string> = Object.freeze({
  beginner: "#10b981",
  intermediate: "#f59e0b",
  advanced: "#ef4444",
});

/**
 * Normalize the `tags` prop. Authors can pass:
 *   • `tags="a, b, c"` (comma-separated string)
 *   • `:tags="['a', 'b']"` (Vue array binding)
 *   • nothing at all
 *
 * Returns a deduplicated, trimmed string array. Non-string array items
 * are coerced via `String(item)`.
 */
export function normalizeTags(input: unknown): string[] {
  if (input == null) return [];
  if (Array.isArray(input)) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of input) {
      const tag = String(raw ?? "").trim();
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      out.push(tag);
    }
    return out;
  }
  if (typeof input === "string") {
    return input
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [String(input)];
}

/** Type guard — true when value is a valid difficulty string. */
export function isDifficulty(value: unknown): value is Difficulty {
  return (
    typeof value === "string" &&
    (ALLOWED_DIFFICULTIES as readonly string[]).includes(value)
  );
}

/**
 * Coerce any input to a valid difficulty. Unknown values fall back to
 * "beginner" — matches the component's default.
 */
export function normalizeDifficulty(value: unknown): Difficulty {
  return isDifficulty(value) ? value : "beginner";
}

/**
 * Compose a record of CSS custom properties from the accent override.
 * Returns `{}` when no accent is supplied — the component's scoped
 * styles fall back to the brand palette.
 */
export function buildCssVars(accent: string): Record<string, string> {
  if (!accent || typeof accent !== "string") return {};
  return { "--cc-accent": accent };
}

/**
 * Vue composable — wraps the helpers in reactive computeds so the
 * component re-renders if any input changes.
 */
export function useConceptCard(source: {
  tags: () => unknown;
  difficulty: () => unknown;
  accent: () => unknown;
}): {
  tagList: ComputedRef<string[]>;
  difficulty: ComputedRef<Difficulty>;
  accentColor: ComputedRef<string>;
  cssVars: ComputedRef<Record<string, string>>;
} {
  const tagList = computed<string[]>(() => normalizeTags(source.tags()));
  const difficulty = computed<Difficulty>(() =>
    normalizeDifficulty(source.difficulty())
  );
  const accentColor = computed<string>(
    () => DIFFICULTY_ACCENT[difficulty.value]
  );
  const cssVars = computed<Record<string, string>>(() =>
    buildCssVars(String(source.accent() ?? ""))
  );

  return { tagList, difficulty, accentColor, cssVars };
}
