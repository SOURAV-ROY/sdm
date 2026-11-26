import { computed, type ComputedRef } from "vue";

/**
 * useSearch — Search highlighting + synonym dictionary (Task 3.1.6).
 *
 * VitePress local search uses MiniSearch. It has no native synonym support, but
 * it does expose `tokenize` and `processTerm` hooks that are applied at BOTH
 * index time (build) and query time (browser). This module supplies:
 *
 *   • A curated, frozen synonym dictionary (`SEARCH_SYNONYM_GROUPS`).
 *   • Pure helpers for normalization, expansion, tokenization and highlighting.
 *   • `processSearchTerm` / `tokenizeWithSynonyms` — self-contained functions
 *     wired into `themeConfig.search.options.miniSearch` in `config.ts`.
 *
 * ⚠️  VitePress serializes config functions with `Function.prototype.toString()`
 * and rebuilds them in the browser via `new Function` (see
 * `vitepress/dist/node/chunk-*.js` → `serializeFunctions`). They therefore MUST
 * NOT close over module-level bindings. The two config-safe functions below are
 * generated once from the dictionary so their source contains an inlined copy
 * of it; every other helper here is used only by components/tests.
 */

export interface SynonymGroup {
  /** Canonical phrase used as the group's display label. */
  readonly canonical: string;
  /** Alternative spellings/phrases that should retrieve the same documents. */
  readonly aliases: readonly string[];
}

/**
 * Single source of truth for search synonyms. Entries are deliberately tight —
 * only genuine alternatives (not merely related concepts) are grouped, so
 * expanding a query does not flood results with unrelated pages.
 */
export const SEARCH_SYNONYM_GROUPS: readonly SynonymGroup[] = Object.freeze([
  Object.freeze({
    canonical: "consistent hashing",
    aliases: Object.freeze([
      "consistent hash",
      "consistent hash ring",
      "hash ring",
    ]),
  }),
  Object.freeze({
    canonical: "hash",
    aliases: Object.freeze(["hashing"]),
  }),
  Object.freeze({
    canonical: "load balancing",
    aliases: Object.freeze(["load balancer", "lb"]),
  }),
  Object.freeze({
    canonical: "rate limiting",
    aliases: Object.freeze(["rate limiter", "throttling"]),
  }),
  Object.freeze({
    canonical: "cdn",
    aliases: Object.freeze(["content delivery network", "edge caching"]),
  }),
  Object.freeze({
    canonical: "dns",
    aliases: Object.freeze(["domain name system"]),
  }),
  Object.freeze({
    canonical: "sharding",
    aliases: Object.freeze([
      "database sharding",
      "data partitioning",
      "horizontal partitioning",
    ]),
  }),
  Object.freeze({
    canonical: "cap theorem",
    aliases: Object.freeze([
      "cap",
      "brewer's theorem",
      "consistency availability partition tolerance",
    ]),
  }),
  Object.freeze({
    canonical: "eventual consistency",
    aliases: Object.freeze(["weak consistency"]),
  }),
  Object.freeze({
    canonical: "bloom filter",
    aliases: Object.freeze(["bloomfilter", "probabilistic set"]),
  }),
  Object.freeze({
    canonical: "throughput",
    aliases: Object.freeze(["qps", "rps", "requests per second"]),
  }),
  Object.freeze({
    canonical: "latency",
    aliases: Object.freeze(["response time"]),
  }),
]);

export type SearchTermProcessor = (term: string) => string[];
export type SearchTokenizer = (text: string, fieldName?: string) => string[];

/** Normalize a phrase: lowercase, unify separators, collapse whitespace. */
export function normalizeSearchPhrase(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build variant → all variants (including the canonical) lookup map. */
export function buildSynonymLookup(
  groups: readonly SynonymGroup[] = SEARCH_SYNONYM_GROUPS
): ReadonlyMap<string, readonly string[]> {
  const lookup = new Map<string, readonly string[]>();
  for (const group of groups) {
    const variants = Object.freeze([
      ...new Set(
        [group.canonical, ...group.aliases]
          .map(normalizeSearchPhrase)
          .filter(Boolean)
      ),
    ]);
    for (const variant of variants) lookup.set(variant, variants);
  }
  return lookup;
}

/** Shared lookup used by the pure helpers below. */
export const SEARCH_SYNONYM_LOOKUP = buildSynonymLookup();

/**
 * High-frequency English filler words omitted by `processSearchTerm` to keep
 * the serialized MiniSearch index compact and search results focused.
 */
export const SEARCH_STOPWORDS: ReadonlySet<string> = new Set([
  "a",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "been",
  "being",
  "but",
  "by",
  "can",
  "could",
  "do",
  "each",
  "for",
  "from",
  "had",
  "has",
  "have",
  "how",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "may",
  "might",
  "more",
  "must",
  "no",
  "not",
  "of",
  "on",
  "only",
  "or",
  "our",
  "out",
  "per",
  "should",
  "so",
  "some",
  "such",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "to",
  "via",
  "was",
  "we",
  "were",
  "what",
  "when",
  "which",
  "who",
  "why",
  "will",
  "with",
  "would",
  "you",
  "your",
]);

/**
 * Return true for single-character tokens, 1-2 digit list numbers, and common
 * English stopwords that inflate the inverted index without helping queries.
 */
export function isNoiseSearchToken(token: string): boolean {
  if (!token || token.length <= 1) return true;
  if (/^\d{1,2}$/.test(token)) return true;
  return SEARCH_STOPWORDS.has(token);
}

/** Expand one (already tokenized) term into every synonym in its group. */
export function expandSearchTerm(term: string): string[] {
  const normalized = normalizeSearchPhrase(term);
  if (!normalized) return [];
  return [...(SEARCH_SYNONYM_LOOKUP.get(normalized) ?? [normalized])];
}

/** Escape a literal for safe interpolation into a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&");
}

/** Split arbitrary text into word-like tokens (Unicode-aware). */
function splitTokens(text: string): string[] {
  return text
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((token) => token.toLowerCase());
}

/**
 * Tokenize text for the search index, first lifting known multi-word synonyms
 * ("consistent hash ring") into single phrase tokens, then splitting the rest
 * normally. Overlapping phrase matches are ignored so no span is indexed twice.
 */
export function tokenizeSearchText(
  text: string,
  _fieldName?: string
): string[] {
  if (!text) return [];

  const phrases = [...SEARCH_SYNONYM_LOOKUP.keys()]
    .filter((phrase) => phrase.includes(" "))
    .sort((a, b) => b.length - a.length);

  const tokens: string[] = [];
  let remainder = String(text);

  if (phrases.length) {
    const pattern = new RegExp(
      `\\b(${phrases.map(escapeRegExp).join("|")})\\b`,
      "gi"
    );
    const spans: Array<[number, number]> = [];
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(remainder)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (spans.some(([s, e]) => start < e && end > s)) continue;
      spans.push([start, end]);
      tokens.push(normalizeSearchPhrase(match[0]));
    }

    let cleaned = "";
    let cursor = 0;
    for (const [start, end] of spans) {
      cleaned += remainder.slice(cursor, start) + " ";
      cursor = end;
    }
    remainder = cleaned + remainder.slice(cursor);
  }

  tokens.push(...splitTokens(remainder));
  return tokens;
}

/** Build a case-insensitive alternation regex for the given terms. */
export function buildHighlightRegex(terms: Iterable<string>): RegExp | null {
  const unique = [
    ...new Set([...terms].map((term) => term.trim()).filter(Boolean)),
  ].sort((a, b) => b.length - a.length);
  if (unique.length === 0) return null;
  return new RegExp(`(${unique.map(escapeRegExp).join("|")})`, "gi");
}

/** Wrap matched terms in `<mark>` inside plain text (caller escapes HTML). */
export function highlightSearchTerms(
  text: string,
  terms: Iterable<string>
): string {
  const source = String(text ?? "");
  const regex = buildHighlightRegex(terms);
  return regex ? source.replace(regex, "<mark>$1</mark>") : source;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/** Split text into matched/unmatched runs — lets Vue render <mark> without v-html. */
export function splitHighlightSegments(
  text: string,
  terms: Iterable<string>
): HighlightSegment[] {
  const source = String(text ?? "");
  const regex = buildHighlightRegex(terms);
  if (!regex) return [{ text: source, match: false }];

  const segments: HighlightSegment[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  regex.lastIndex = 0;

  while ((match = regex.exec(source)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    if (match.index > last) {
      segments.push({ text: source.slice(last, match.index), match: false });
    }
    segments.push({ text: match[0], match: true });
    last = match.index + match[0].length;
  }
  if (last < source.length) {
    segments.push({ text: source.slice(last), match: false });
  }
  return segments;
}

// ─────────────────────────────────────────────────────────────────────────────
// VitePress-safe, self-contained functions for themeConfig.search.options.
// `String.raw` keeps regex backslashes literal in the generated source.
// ─────────────────────────────────────────────────────────────────────────────

function buildProcessTermSource(dictionary: readonly SynonymGroup[]): string {
  const stopwords = [...SEARCH_STOPWORDS];
  return String.raw`return function sdmProcessSearchTerm(term) {
  const DICT = ${JSON.stringify(dictionary)};
  const STOPWORDS = new Set(${JSON.stringify(stopwords)});
  const norm = (v) => String(v ?? '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const lookup = new Map();
  for (const g of DICT) {
    const variants = [...new Set([g.canonical, ...g.aliases].map(norm).filter(Boolean))];
    for (const v of variants) lookup.set(v, variants);
  }
  const t = norm(term);
  if (!t || t.length <= 1 || /^\d{1,2}$/.test(t) || STOPWORDS.has(t)) return [];
  const found = lookup.get(t);
  return found ? found.slice() : [t];
};`;
}

function buildTokenizerSource(dictionary: readonly SynonymGroup[]): string {
  const phrases = [
    ...new Set(
      dictionary
        .flatMap((group) => [group.canonical, ...group.aliases])
        .map(normalizeSearchPhrase)
        .filter((phrase) => phrase.includes(" "))
    ),
  ].sort((a, b) => b.length - a.length);

  return String.raw`return function sdmTokenizeForSearch(text) {
  const PHRASES = ${JSON.stringify(phrases)};
  const esc = (v) => v.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
  const norm = (v) => String(v ?? '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const out = [];
  let rest = String(text ?? '');
  if (PHRASES.length) {
    const re = new RegExp('\\b(' + PHRASES.map(esc).join('|') + ')\\b', 'gi');
    const spans = [];
    let m;
    while ((m = re.exec(rest)) !== null) {
      const s = m.index, e = s + m[0].length;
      if (spans.some(([a, b]) => s < b && e > a)) continue;
      spans.push([s, e]);
      out.push(norm(m[0]));
    }
    let clean = '', cursor = 0;
    for (const [s, e] of spans) { clean += rest.slice(cursor, s) + ' '; cursor = e; }
    rest = clean + rest.slice(cursor);
  }
  out.push(
    ...rest
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .map((t) => t.toLowerCase())
  );
  return out;
};`;
}

/**
 * `processTerm` for MiniSearch. Self-contained by construction — safe to pass
 * through VitePress's `toString()`/`new Function` config serialization.
 */
export const processSearchTerm = new Function(
  buildProcessTermSource(SEARCH_SYNONYM_GROUPS)
)() as unknown as SearchTermProcessor;

/**
 * `tokenize` for MiniSearch. Also self-contained, and equivalent to
 * `tokenizeSearchText` for the shared dictionary.
 */
export const tokenizeWithSynonyms = new Function(
  buildTokenizerSource(SEARCH_SYNONYM_GROUPS)
)() as unknown as SearchTokenizer;

export interface SearchExpansion {
  /** Deduplicated query + synonym terms, ready for highlighting. */
  terms: string[];
  /** Dictionary groups matched by the query. */
  groups: readonly SynonymGroup[];
  /** Combined highlight regex (null for an empty query). */
  regex: RegExp | null;
}

/** Reactive view of a search query: expanded terms, matched groups, highlight regex. */
export function useSearchSynonyms(
  query: () => string
): ComputedRef<SearchExpansion> {
  return computed(() => {
    const raw = String(query() ?? "");
    const tokens = tokenizeSearchText(raw);
    const terms = [...new Set(tokens.flatMap(expandSearchTerm))];
    const lowered = new Set(terms.map((term) => term.toLowerCase()));
    const groups = SEARCH_SYNONYM_GROUPS.filter((group) =>
      [group.canonical, ...group.aliases].some((variant) =>
        lowered.has(normalizeSearchPhrase(variant))
      )
    );
    return { terms, groups, regex: buildHighlightRegex([raw, ...terms]) };
  });
}
