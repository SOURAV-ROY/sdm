import { computed, type ComputedRef } from "vue";

/**
 * useRelatedConcepts — A pure-logic helper for resolving a list of
 * related page references into renderable chips.
 *
 * Related entries can be expressed in three shapes, all normalized to
 * the `RelatedConcept` shape:
 *
 *   • A bare string slug            → "scalability/caching"
 *   • An object { title, slug, description? }
 *   • An object { title, path, icon? }  (path = absolute URL, starting with "/")
 *
 * The resolver is pure — no DOM access, no network — so it is fully
 * unit-testable and SSR-safe. It also never throws on bad input;
 * invalid entries are silently dropped (and a warning is emitted in
 * dev mode so authors can fix their frontmatter).
 */

export interface RelatedConcept {
  /** Stable slug for keying + href fallback. */
  slug: string;
  /** Display title shown on the chip. */
  title: string;
  /** Absolute path used as the chip's href. */
  path: string;
  /** Optional emoji or glyph rendered on the chip. */
  icon?: string;
  /** Optional one-line description shown in the hover preview. */
  description?: string;
  /** Optional module slug — drives color-coding if provided. */
  module?: string;
}

/** Anything an author can drop into a `related:` array. */
export type RelatedInput =
  | string
  | {
      slug?: string;
      path?: string;
      title?: string;
      icon?: string;
      description?: string;
      module?: string;
    }
  | RelatedConcept;

/** Maximum number of chips rendered — prevents runaway frontmatter. */
export const RELATED_MAX = 6;

/** Minimum we will render (below this the widget hides itself). */
export const RELATED_MIN = 1;

/**
 * Convert any of the three input shapes to a normalized
 * `RelatedConcept`. Returns `null` if the entry is unusable.
 *
 * Resolution rules:
 *   • If `path` is absolute (starts with "/"), use it as-is.
 *   • If `slug` is given, prepend "/" and resolve via slugToPath().
 *   • If `slug` looks like a bare module name (no slashes), default
 *     to `/{module}/README`.
 */
export function normalizeRelated(
  raw: RelatedInput | null | undefined,
  fallbackTitle = ""
): RelatedConcept | null {
  if (!raw) return null;

  // Already normalized?
  if (
    typeof raw === "object" &&
    typeof (raw as RelatedConcept).path === "string" &&
    typeof (raw as RelatedConcept).slug === "string" &&
    typeof (raw as RelatedConcept).title === "string"
  ) {
    return raw as RelatedConcept;
  }

  // String slug.
  if (typeof raw === "string") {
    const trimmed = raw.trim().replace(/^\/+|\/+$/g, "");
    if (!trimmed) return null;
    return {
      slug: trimmed,
      title: humanize(trimmed),
      path: slugToPath(trimmed),
      module: trimmed.split("/")[0],
    };
  }

  // Object form.
  const obj = raw as Record<string, string | undefined>;
  const slugRaw = (obj.slug ?? "").trim().replace(/^\/+|\/+$/g, "");
  const pathRaw = (obj.path ?? "").trim();
  if (pathRaw && pathRaw.startsWith("/")) {
    return {
      slug: slugRaw || pathRaw.replace(/^\/+|\/+$/g, ""),
      title: (obj.title ?? "").trim() || humanize(slugRaw || pathRaw),
      path: pathRaw,
      icon: obj.icon?.trim() || undefined,
      description: obj.description?.trim() || undefined,
      module:
        obj.module?.trim() || (slugRaw ? slugRaw.split("/")[0] : undefined),
    };
  }
  if (slugRaw) {
    return {
      slug: slugRaw,
      title: (obj.title ?? "").trim() || humanize(slugRaw),
      path: slugToPath(slugRaw),
      icon: obj.icon?.trim() || undefined,
      description: obj.description?.trim() || undefined,
      module: obj.module?.trim() || slugRaw.split("/")[0],
    };
  }
  return null;
}

/**
 * Slug → URL path. Examples:
 *   "scalability/caching"     → "/scalability/caching"
 *   "foundations"             → "/foundations/README"
 *   "07-real-world-systems/twitter-clone" → "/07-real-world-systems/twitter-clone/README"
 *
 * Numbers prefixed to modules are preserved.
 */
export function slugToPath(slug: string): string {
  const cleaned = slug.trim().replace(/^\/+|\/+$/g, "");
  if (!cleaned) return "/";
  if (cleaned.includes("/")) return `/${cleaned}`;
  return `/${cleaned}/README`;
}

/**
 * "scalability/caching"        → "Caching"
 * "07-real-world-systems/twitter-clone" → "Twitter Clone"
 * "load-balancing"             → "Load Balancing"
 *
 * Splits on `/` and `-`, capitalizes each word, drops any leading
 * numeric module prefix.
 */
export function humanize(slug: string): string {
  return slug
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .pop()!
    .split("-")
    .filter((w) => !/^\d+$/.test(w))
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .filter(Boolean)
    .join(" ");
}

/**
 * Resolve a `related:` array from frontmatter into a deduplicated,
 * size-capped list of `RelatedConcept` chips. Bad entries are dropped
 * silently (with a dev-only console warning) so a single typo doesn't
 * break the whole page.
 *
 * @param related Raw value parsed from YAML frontmatter
 * @param max     Maximum number of chips to return (default: 6)
 */
export function resolveRelated(
  related: unknown,
  max: number = RELATED_MAX
): RelatedConcept[] {
  if (!related) return [];
  if (!Array.isArray(related)) {
    warnDev("`related` must be an array — got:", related);
    return [];
  }
  const seen = new Set<string>();
  const out: RelatedConcept[] = [];
  for (const raw of related as RelatedInput[]) {
    const norm = normalizeRelated(raw);
    if (!norm) {
      warnDev("Skipping invalid related entry:", raw);
      continue;
    }
    if (seen.has(norm.path)) continue; // dedup by resolved path
    seen.add(norm.path);
    out.push(norm);
    if (out.length >= max) break;
  }
  return out;
}

function warnDev(...args: unknown[]): void {
  if (typeof console !== "undefined" && process.env.NODE_ENV !== "production") {
    console.warn("[RelatedConcepts]", ...args);
  }
}

/**
 * Extract the YAML frontmatter block from a raw markdown string and
 * parse just the `related:` field. We use a minimal regex-based parser
 * instead of pulling in `yaml` to keep the bundle small — the frontmatter
 * shape we accept is intentionally simple.
 *
 * Supports:
 *   • Inline:        related: [a, b, c]
 *   • Block list:    related:\n  - a\n  - b\n  - c
 *   • Block objects: related:\n  - slug: a\n    title: Foo
 */
export function parseRelatedFromFrontmatter(
  markdown: string,
  max: number = RELATED_MAX
): RelatedConcept[] {
  const fm = extractFrontmatter(markdown);
  if (!fm) return [];
  return parseRelatedField(fm, max);
}

/** Extract the raw YAML between the first pair of `---` fences. */
export function extractFrontmatter(markdown: string): string | null {
  if (!markdown || typeof markdown !== "string") return null;
  const match = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  return match ? match[1].replace(/\r\n?/g, "\n") : null;
}

/**
 * Parse a `related:` field from a YAML frontmatter block.
 * Exported so it can be re-used by build-time scripts (see
 * `scripts/inject-related.mjs`).
 */
export function parseRelatedField(
  frontmatter: string,
  max: number = RELATED_MAX
): RelatedConcept[] {
  const lines = frontmatter.split(/\r?\n/);
  let i = 0;
  // Find the `related:` key.
  while (i < lines.length) {
    const m = lines[i].match(/^\s*related\s*:\s*(.*)$/);
    if (m) {
      const inline = m[1].trim();
      if (inline && inline !== "|" && inline !== ">") {
        // Inline flow-style array.
        if (inline.startsWith("[") && inline.endsWith("]")) {
          const inner = inline.slice(1, -1);
          const items = splitFlow(inner);
          return resolveRelated(items, max);
        }
        // Single bare value.
        return resolveRelated([inline], max);
      }
      // Block-style — read until next key at same indent or EOF.
      const indentMatch = lines[i].match(/^(\s*)/);
      const baseIndent = indentMatch ? indentMatch[1].length : 0;
      const block: string[] = [];
      i++;
      while (i < lines.length) {
        const line = lines[i];
        const lineIndent = (line.match(/^(\s*)/)?.[1] ?? "").length;
        if (line.trim() === "") {
          i++;
          continue;
        }
        if (lineIndent <= baseIndent) break; // new top-level key
        block.push(line);
        i++;
      }
      return resolveRelated(parseBlockItems(block), max);
    }
    i++;
  }
  return [];
}

/** Split a YAML flow-style array body on top-level commas. */
function splitFlow(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  let inStr: false | '"' | "'" = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (inStr) {
      buf += c;
      if (c === inStr && body[i - 1] !== "\\") inStr = false;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      buf += c;
      continue;
    }
    if (c === "[" || c === "{") depth++;
    if (c === "]" || c === "}") depth--;
    if (c === "," && depth === 0) {
      out.push(buf.trim());
      buf = "";
      continue;
    }
    buf += c;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

/**
 * Parse a block-style YAML list. Each item may be:
 *   • `- slug`              (bare)
 *   • `- slug: foo`         (object, but really just an inline slug)
 *   • `- slug: foo\n    title: Bar`  (multi-line object)
 *   • `- title: Foo\n    path: /x`   (object without slug)
 *
 * Returns an array of either strings or partial objects that
 * `resolveRelated()` understands.
 */
function parseBlockItems(lines: string[]): RelatedInput[] {
  const out: RelatedInput[] = [];
  let i = 0;
  while (i < lines.length) {
    const startMatch = lines[i].match(/^\s*-\s+(.*)$/);
    if (!startMatch) {
      i++;
      continue;
    }
    const rest = startMatch[1];
    // Object start: `- key: value`
    const kvMatch = rest.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (kvMatch) {
      const obj: Record<string, string> = { [kvMatch[1]]: kvMatch[2] };
      i++;
      // Continuation lines (more keys at greater indent)
      while (i < lines.length) {
        const next = lines[i];
        if (!next.trim()) {
          i++;
          continue;
        }
        const nextStart = next.match(/^\s*-\s+/);
        if (nextStart) break; // next list item
        const cont = next.match(/^\s+([\w-]+)\s*:\s*(.*)$/);
        if (!cont) break;
        obj[cont[1]] = cont[2];
        i++;
      }
      out.push(obj as RelatedInput);
    } else {
      // Bare string slug.
      out.push(rest.trim());
      i++;
    }
  }
  return out;
}

/**
 * Vue composable — wraps `resolveRelated()` in a `computed` so the
 * component re-renders if the prop changes.
 *
 * @param source A ref / getter returning the raw `related` value.
 */
export function useRelatedConcepts(
  source: () => unknown,
  max: number = RELATED_MAX
): ComputedRef<RelatedConcept[]> {
  return computed(() => resolveRelated(source(), max));
}
