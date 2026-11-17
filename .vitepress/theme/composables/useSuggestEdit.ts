import { computed, type ComputedRef } from "vue";

/**
 * useSuggestEdit — Task 3.1.8: "Suggest an edit" deep links to GitHub.
 *
 * VitePress has a built-in `themeConfig.editLink`, but its text is generic and
 * it offers no testable URL builder. This module keeps the GitHub identity and
 * the URL construction in pure helpers so they can be unit-tested, then wraps
 * them in a reactive composable used by `<SuggestEdit>` (mounted globally in
 * the `doc-footer-before` slot).
 *
 * VitePress exposes the exact source file as `page.filePath` — a repo-root-
 * relative path with forward slashes and the `.md` extension, e.g.
 * `01-foundations/networking.md`. We use it directly instead of reconstructing
 * the path from the route.
 */

/** Canonical repository, matching package.json / config.ts socialLinks. */
export const GITHUB_REPO = "SOURAV-ROY/sdm";

/**
 * Branch the public docs are built from (origin/HEAD + Vercel deploys).
 * Kept as a constant so switching branches is a one-line change.
 */
export const GITHUB_EDIT_BRANCH = "sourav";

export interface SuggestEditOptions {
  repo?: string;
  branch?: string;
}

export interface SuggestEditInfo {
  /** Fully-qualified GitHub edit URL, or "" when there is no source path. */
  url: string;
  /** Normalized source path (repo-root-relative, forward slashes). */
  filePath: string;
  /** Human-readable label for the link's title/aria text. */
  label: string;
}

/** Normalize a source path into the form GitHub expects. */
export function normalizeSourcePath(rawPath: string): string {
  const trimmed = String(rawPath ?? "").trim();
  if (!trimmed) return "";

  return trimmed
    .replace(/\\/g, "/") // Windows separators → forward slashes
    .replace(/^[a-zA-Z]+:\/\/[^/]+/, "") // strip scheme + host if one slipped in
    .replace(/^\.?\//, "") // leading "./" or "/"
    .replace(/\/{2,}/g, "/") // collapse duplicate slashes
    .replace(/\/+$/, "") // trailing slashes
    .replace(/^#.*$/, ""); // bare fragment
}

/** True when a path looks like a usable Markdown source file. */
export function isSourceMarkdownPath(path: string): boolean {
  const clean = normalizeSourcePath(path);
  return clean.length > 0 && !clean.startsWith("#");
}

/**
 * URL-encode each path segment while preserving the "/" separators GitHub
 * needs. encodeURIComponent alone would encode the slashes too.
 */
export function encodeSourcePath(path: string): string {
  return normalizeSourcePath(path)
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Build the GitHub edit URL for a source file. */
export function buildGitHubEditUrl(
  filePath: string,
  options: SuggestEditOptions = {}
): string {
  const clean = normalizeSourcePath(filePath);
  if (!clean) return "";

  const repo = (options.repo ?? GITHUB_REPO).replace(/^\/+|\/+$/g, "");
  const branch = options.branch ?? GITHUB_EDIT_BRANCH;
  if (!repo || !branch) return "";

  return `https://github.com/${repo}/edit/${encodeURIComponent(
    branch
  )}/${encodeSourcePath(clean)}`;
}

/** Build the complete view model for a source path. */
export function buildSuggestEditInfo(
  filePath: string,
  options: SuggestEditOptions = {}
): SuggestEditInfo {
  const clean = normalizeSourcePath(filePath);
  return {
    url: buildGitHubEditUrl(clean, options),
    filePath: clean,
    label: clean ? `Suggest an edit to ${clean} on GitHub` : "",
  };
}

/** Reactive view of `useSuggestEdit` for a given source path getter. */
export function useSuggestEdit(
  getFilePath: () => string,
  options: SuggestEditOptions = {}
): ComputedRef<SuggestEditInfo> {
  return computed(() => buildSuggestEditInfo(getFilePath() ?? "", options));
}
