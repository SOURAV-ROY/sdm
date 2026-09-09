import { computed, type ComputedRef } from "vue";

/**
 * useDifficulty — Pure-logic helpers for the `<DifficultyBadge>`
 * component. Centralizes the level → color/title/tooltip mapping so the
 * UI component and any build-time scripts share a single source of
 * truth.
 *
 * Three difficulty levels are supported:
 *   • beginner      — green, "0–1 yrs experience", no prerequisites
 *   • intermediate  — amber, "1–3 yrs experience", basic distributed-systems knowledge
 *   • advanced      — red,   "3+ yrs experience", production experience expected
 */

export const DIFFICULTY_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export interface DifficultyMeta {
  level: DifficultyLevel;
  /** Short label shown on the chip — kept ≤10 chars. */
  label: string;
  /** Emoji/glyph rendered before the label. */
  icon: string;
  /** Brand color (hex). UI uses this for backgrounds + borders. */
  color: string;
  /** Description shown in the hover/focus tooltip. */
  description: string;
  /** Assumed prior knowledge (also tooltip). */
  prerequisites: string;
  /** Approx. years of experience required. */
  experienceYears: string;
}

/** Canonical metadata for each level — single source of truth. */
export const DIFFICULTY_META: Record<DifficultyLevel, DifficultyMeta> =
  Object.freeze({
    beginner: {
      level: "beginner",
      label: "Beginner",
      icon: "🌱",
      color: "#10b981",
      description:
        "Foundational concepts explained from first principles. No prior system-design experience required.",
      prerequisites:
        "Comfortable reading code. Familiarity with at least one programming language.",
      experienceYears: "0–1 yr",
    },
    intermediate: {
      level: "intermediate",
      label: "Intermediate",
      icon: "⚡",
      color: "#f59e0b",
      description:
        "Builds on the foundations. Expect trade-off discussions, light math, and short code snippets.",
      prerequisites:
        "Solid grasp of networking, databases, and at least one web framework.",
      experienceYears: "1–3 yrs",
    },
    advanced: {
      level: "advanced",
      label: "Advanced",
      icon: "🔥",
      color: "#ef4444",
      description:
        "Deep technical material — distributed-systems theory, low-level implementation details, and case studies of real production systems.",
      prerequisites:
        "Production experience with at least one distributed system. Comfort reading research papers and RFCs.",
      experienceYears: "3+ yrs",
    },
  });

/**
 * Type guard for difficulty levels. Exported separately so call sites
 * can validate user/frontmatter input without importing the whole map.
 */
export function isDifficultyLevel(value: unknown): value is DifficultyLevel {
  return (
    typeof value === "string" &&
    (DIFFICULTY_LEVELS as readonly string[]).includes(value)
  );
}

/**
 * Normalize any user-supplied value to a valid DifficultyLevel.
 * Falls back to "intermediate" when input is invalid or missing —
 * conservative default that matches the bulk of pages in this site.
 */
export function normalizeDifficulty(value: unknown): DifficultyLevel {
  if (isDifficultyLevel(value)) return value;
  return "intermediate";
}

/**
 * Get the metadata for a given level, with safe fallback to the
 * intermediate metadata if (somehow) a bad value slips through.
 */
export function getDifficultyMeta(level: DifficultyLevel): DifficultyMeta {
  return DIFFICULTY_META[level] ?? DIFFICULTY_META.intermediate;
}

/**
 * Compose the full tooltip text for a given level. Used by both the
 * Vue component and the badge-injection script so they stay in sync.
 */
export function difficultyTooltip(level: DifficultyLevel): string {
  const m = getDifficultyMeta(level);
  return [
    `${m.label} • ${m.experienceYears} experience`,
    m.description,
    `Prerequisites: ${m.prerequisites}`,
  ].join("\n\n");
}

/**
 * Infer a difficulty level from the module number (01–12).
 *
 * Heuristic used by `scripts/inject-difficulty.mjs`:
 *   • 01 → beginner        (foundations — start from scratch)
 *   • 02–07 → intermediate (core system-design material)
 *   • 08–12 → advanced     (case studies, patterns, interview prep)
 *
 * Authors can always override the inferred level by setting
 * `difficulty:` in the page's frontmatter.
 */
export function inferDifficultyFromModule(moduleSlug: string): DifficultyLevel {
  // Extract the leading 2-digit number, if any.
  const m = moduleSlug.match(/^(\d{2})/);
  if (!m) return "intermediate";
  const num = Number(m[1]);
  if (num <= 1) return "beginner";
  if (num <= 7) return "intermediate";
  return "advanced";
}

/**
 * Pull the `difficulty:` value out of a frontmatter body. Returns
 * `undefined` if missing — the caller is expected to fall back to the
 * inferred level.
 */
export function extractDifficultyFromFrontmatter(
  frontmatter: string | null | undefined
): DifficultyLevel | undefined {
  if (!frontmatter) return undefined;
  const m = frontmatter.match(/^\s*difficulty\s*:\s*"?([a-z]+)"?\s*$/im);
  if (!m) return undefined;
  return isDifficultyLevel(m[1]) ? (m[1] as DifficultyLevel) : undefined;
}

/**
 * Resolve the final difficulty for a page: explicit frontmatter value
 * wins; otherwise the module-based heuristic is used.
 */
export function resolveDifficulty(
  frontmatter: string | null | undefined,
  moduleSlug: string
): DifficultyLevel {
  return (
    extractDifficultyFromFrontmatter(frontmatter) ??
    inferDifficultyFromModule(moduleSlug)
  );
}

/**
 * Vue composable — returns a reactive meta object for the given level.
 * Re-derives if the source ref changes.
 */
export function useDifficulty(
  source: () => DifficultyLevel | string | unknown
): ComputedRef<DifficultyMeta> {
  return computed(() => getDifficultyMeta(normalizeDifficulty(source())));
}

/**
 * Format a Vue-friendly kebab-case tag string for use in `data-*`
 * attributes or class names.
 */
export function difficultyTag(level: DifficultyLevel): string {
  return `difficulty-${level}`;
}
