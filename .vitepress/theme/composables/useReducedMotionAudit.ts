/**
 * useReducedMotionAudit — Task 3.3.2: every animation needs a fallback.
 *
 * The site has two kinds of motion:
 *
 *   1. CSS `@keyframes` / `animation` / `transition` declarations, spread
 *      across `custom.css`, `.vue` scoped styles and the standalone
 *      `roadmap.html`.
 *   2. JavaScript animation loops (`requestAnimationFrame`), most notably the
 *      home-page canvas topology in `SystemDesignParticles.vue`.
 *
 * These pure helpers let a Vitest spec audit the real source tree and fail if
 * an animated file is missing its `@media (prefers-reduced-motion: reduce)`
 * fallback, or if that fallback does not actually cancel the motion. No DOM,
 * no browser APIs, no side effects — the same functions power the unit tests.
 */

export interface MotionSourceFile {
  /** Repo-relative path, used only in issue messages. */
  path: string;
  /** Raw file contents. */
  source: string;
}

export interface MotionAuditIssue {
  path: string;
  description: string;
}

/** Matches CSS declarations that create visible motion. */
const MOTION_DECLARATION_RE =
  /@keyframes\s|animation(?:-name|-duration|-iteration-count)?\s*:|transition(?:-property|-duration|-delay)?\s*:/i;

/** Matches the media query that opts out of motion. */
const REDUCED_MOTION_RE = /@media\s*\(prefers-reduced-motion:\s*reduce\)/i;

/** Matches declarations that actually stop/collapse motion inside a block. */
const MOTION_CANCEL_RE =
  /animation\s*:\s*none|animation-duration\s*:\s*0(?:\.\d+)?(?:ms|s)|transition\s*:\s*none|transition-duration\s*:\s*0(?:\.\d+)?(?:ms|s)/i;

/** Matches a JS animation loop. */
const RAF_RE = /requestAnimationFrame\s*\(/;

/** Matches a JS-side reduced-motion check. */
const JS_GUARD_RE = /prefers-reduced-motion|isReducedMotion|isReduced\b/i;

/**
 * `requestAnimationFrame` used purely for layout measurement (not for a
 * repeating animation) is exempt — its CSS transition is still covered by a
 * reduced-motion block.
 */
export const MEASUREMENT_RAF_ALLOWLIST: readonly string[] = Object.freeze([
  "ReadingProgressBar.vue",
]);

/** True when the source declares any CSS animation or transition. */
export function hasMotionDeclarations(source: string): boolean {
  return MOTION_DECLARATION_RE.test(String(source ?? ""));
}

/** True when the source contains a reduced-motion media query. */
export function hasReducedMotionOverride(source: string): boolean {
  return REDUCED_MOTION_RE.test(String(source ?? ""));
}

/**
 * Extract the bodies of every `@media (prefers-reduced-motion: reduce)` block
 * using brace matching, so nested rules are included.
 */
export function extractReducedMotionBlocks(source: string): string[] {
  const text = String(source ?? "");
  const blocks: string[] = [];
  const query = new RegExp(REDUCED_MOTION_RE.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = query.exec(text)) !== null) {
    const open = text.indexOf("{", match.index + match[0].length);
    if (open < 0) continue;

    let depth = 0;
    let end = -1;
    for (let i = open; i < text.length; i++) {
      const char = text[i];
      if (char === "{") depth++;
      else if (char === "}") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end > open) {
      blocks.push(text.slice(open + 1, end));
      query.lastIndex = end + 1;
    }
  }
  return blocks;
}

/** True when a reduced-motion block actually cancels animation/transition. */
export function hasStaticMotionOverride(source: string): boolean {
  return extractReducedMotionBlocks(source).some((block) =>
    MOTION_CANCEL_RE.test(block)
  );
}

/** True when a JS source has an explicit reduced-motion guard. */
export function hasJavaScriptMotionGuard(source: string): boolean {
  return JS_GUARD_RE.test(String(source ?? ""));
}

/** Audit CSS motion declarations in a set of source files. */
export function auditCssMotion(
  files: readonly MotionSourceFile[]
): MotionAuditIssue[] {
  const issues: MotionAuditIssue[] = [];
  for (const file of files) {
    if (!hasMotionDeclarations(file.source)) continue;
    if (!hasReducedMotionOverride(file.source)) {
      issues.push({
        path: file.path,
        description:
          "declares animations/transitions but has no prefers-reduced-motion fallback",
      });
    } else if (!hasStaticMotionOverride(file.source)) {
      issues.push({
        path: file.path,
        description:
          "reduced-motion fallback does not cancel animations/transitions",
      });
    }
  }
  return issues;
}

/** Audit JS animation loops in a set of source files. */
export function auditJsMotion(
  files: readonly MotionSourceFile[]
): MotionAuditIssue[] {
  const issues: MotionAuditIssue[] = [];
  for (const file of files) {
    if (!RAF_RE.test(file.source)) continue;
    const basename = file.path.split(/[\\/]/).pop() ?? file.path;
    if (
      MEASUREMENT_RAF_ALLOWLIST.includes(file.path) ||
      MEASUREMENT_RAF_ALLOWLIST.includes(basename)
    )
      continue;
    if (!hasJavaScriptMotionGuard(file.source)) {
      issues.push({
        path: file.path,
        description:
          "uses requestAnimationFrame but has no reduced-motion guard",
      });
    }
  }
  return issues;
}

/** Combined CSS + JS audit. */
export function auditReducedMotion(
  files: readonly MotionSourceFile[]
): MotionAuditIssue[] {
  return [...auditCssMotion(files), ...auditJsMotion(files)];
}
