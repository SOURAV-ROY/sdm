/**
 * Unit tests for useSearch composable — search highlighting + synonym dictionary.
 *
 * Run with:  npx vitest run tests/composables/useSearch.spec.ts
 *
 * Covers:
 *   • SEARCH_SYNONYM_GROUPS / SEARCH_SYNONYM_LOOKUP shape
 *   • normalizeSearchPhrase — casing, separators, whitespace
 *   • buildSynonymLookup / expandSearchTerm — bidirectional expansion
 *   • escapeRegExp — literal-safe regex interpolation
 *   • tokenizeSearchText — multi-word phrase lifting, no double indexing
 *   • processSearchTerm / tokenizeWithSynonyms — generated config-safe functions
 *   • VitePress serialization round-trip (toString → new Function)
 *   • highlight helpers — regex, HTML markup, segment splitting
 *   • useSearchSynonyms — reactive expansion, matched groups, highlight regex
 */

import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  SEARCH_STOPWORDS,
  SEARCH_SYNONYM_GROUPS,
  SEARCH_SYNONYM_LOOKUP,
  buildHighlightRegex,
  buildSynonymLookup,
  escapeRegExp,
  expandSearchTerm,
  highlightSearchTerms,
  isNoiseSearchToken,
  normalizeSearchPhrase,
  processSearchTerm,
  splitHighlightSegments,
  tokenizeSearchText,
  tokenizeWithSynonyms,
  useSearchSynonyms,
  type SynonymGroup,
} from "../../.vitepress/theme/composables/useSearch";

describe("SEARCH_SYNONYM_GROUPS (dictionary)", () => {
  it("is a frozen non-empty list of well-formed groups", () => {
    expect(Object.isFrozen(SEARCH_SYNONYM_GROUPS)).toBe(true);
    expect(SEARCH_SYNONYM_GROUPS.length).toBeGreaterThanOrEqual(10);

    for (const group of SEARCH_SYNONYM_GROUPS) {
      expect(Object.isFrozen(group)).toBe(true);
      expect(Object.isFrozen(group.aliases)).toBe(true);
      expect(group.canonical.length).toBeGreaterThan(0);
      expect(group.aliases.length).toBeGreaterThan(0);
      expect(group.canonical).toBe(normalizeSearchPhrase(group.canonical));
      for (const alias of group.aliases) {
        expect(alias).toBe(normalizeSearchPhrase(alias));
      }
    }
  });

  it("contains the task's canonical example: consistent hashing", () => {
    const group = SEARCH_SYNONYM_GROUPS.find(
      (g) => g.canonical === "consistent hashing"
    );
    expect(group).toBeDefined();
    expect(group?.aliases).toContain("consistent hash ring");
    expect(group?.aliases).toContain("consistent hash");
  });

  it("has no duplicate canonical keys", () => {
    const keys = SEARCH_SYNONYM_GROUPS.map((g) => g.canonical);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("normalizeSearchPhrase", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeSearchPhrase("  Consistent   Hashing  ")).toBe(
      "consistent hashing"
    );
    expect(normalizeSearchPhrase("CONSISTENT HASHING")).toBe(
      "consistent hashing"
    );
  });

  it("treats hyphens and underscores as word separators", () => {
    expect(normalizeSearchPhrase("consistent-hashing")).toBe(
      "consistent hashing"
    );
    expect(normalizeSearchPhrase("rate_limiter")).toBe("rate limiter");
  });

  it("is a no-op for an already-normalized phrase and handles nullish input", () => {
    expect(normalizeSearchPhrase("cdn")).toBe("cdn");
    expect(normalizeSearchPhrase("")).toBe("");
    expect(normalizeSearchPhrase(undefined as unknown as string)).toBe("");
  });
});

describe("buildSynonymLookup / SEARCH_SYNONYM_LOOKUP", () => {
  it("maps every variant to the full variant set of its group", () => {
    const group = SEARCH_SYNONYM_GROUPS.find(
      (g) => g.canonical === "consistent hashing"
    ) as SynonymGroup;
    const expected = [group.canonical, ...group.aliases];

    for (const variant of expected) {
      expect(SEARCH_SYNONYM_LOOKUP.get(variant)).toEqual(expected);
    }
  });

  it("resolves an alias back to the canonical phrase and vice versa", () => {
    expect(SEARCH_SYNONYM_LOOKUP.get("consistent hash ring")).toContain(
      "consistent hashing"
    );
    expect(SEARCH_SYNONYM_LOOKUP.get("consistent hashing")).toContain(
      "consistent hash ring"
    );
  });

  it("builds an independent lookup from a custom group list", () => {
    const custom = buildSynonymLookup([
      { canonical: "alpha", aliases: Object.freeze(["beta"]) },
    ]);
    expect(custom.get("beta")).toEqual(["alpha", "beta"]);
    expect(custom.has("consistent hashing")).toBe(false);
  });

  it("deduplicates repeated variants within a group", () => {
    const lookup = buildSynonymLookup([
      { canonical: "foo", aliases: Object.freeze(["foo", "bar", "bar"]) },
    ]);
    expect(lookup.get("foo")).toEqual(["foo", "bar"]);
  });
});

describe("expandSearchTerm", () => {
  it("expands 'consistent hashing' to the task's expected synonyms", () => {
    const expanded = expandSearchTerm("consistent hashing");
    expect(expanded).toContain("consistent hash");
    expect(expanded).toContain("consistent hash ring");
    expect(expanded).toContain("consistent hashing");
  });

  it("expands in both directions (alias → canonical group)", () => {
    expect(expandSearchTerm("consistent hash ring")).toContain(
      "consistent hashing"
    );
    expect(expandSearchTerm("lb")).toContain("load balancing");
    expect(expandSearchTerm("hashing")).toContain("hash");
  });

  it("normalizes before lookup ('Consistent-Hashing' matches)", () => {
    expect(expandSearchTerm("Consistent-Hashing")).toEqual(
      expandSearchTerm("consistent hashing")
    );
  });

  it("returns the normalized term itself for unknown words", () => {
    expect(expandSearchTerm("quantum")).toEqual(["quantum"]);
    expect(expandSearchTerm("  QUANTUM  ")).toEqual(["quantum"]);
  });

  it("returns an empty array for empty input", () => {
    expect(expandSearchTerm("")).toEqual([]);
    expect(expandSearchTerm("   ")).toEqual([]);
  });
});

describe("escapeRegExp", () => {
  it("escapes every regex metacharacter", () => {
    const source = ".*+?^${}()|[]\\";
    const escaped = escapeRegExp(source);
    expect(new RegExp(`^${escaped}$`).test(source)).toBe(true);
    expect(new RegExp(`^${escaped}$`).test("xxxx")).toBe(false);
  });

  it("leaves ordinary letters untouched", () => {
    expect(escapeRegExp("consistent hashing")).toBe("consistent hashing");
  });
});

describe("tokenizeSearchText", () => {
  it("lifts multi-word synonyms into a single phrase token", () => {
    const tokens = tokenizeSearchText("Learn consistent hash ring today");
    expect(tokens).toContain("consistent hash ring");
    expect(tokens).toContain("learn");
    expect(tokens).toContain("today");
  });

  it("indexes a matched phrase only once (no duplicate word tokens)", () => {
    const tokens = tokenizeSearchText("consistent hashing");
    expect(tokens).toEqual(["consistent hashing"]);
    expect(tokens).not.toContain("consistent");
    expect(tokens).not.toContain("hashing");
  });

  it("prefers the longest matching phrase when alternatives overlap", () => {
    const tokens = tokenizeSearchText("content delivery network caching");
    expect(tokens).toContain("content delivery network");
    expect(tokens).toContain("caching");
  });

  it("tokenizes ordinary and Unicode text when no phrase matches", () => {
    expect(tokenizeSearchText("Load.Balancer (L4)")).toEqual([
      "load",
      "balancer",
      "l4",
    ]);
    expect(tokenizeSearchText("São Paulo edge")).toEqual([
      "são",
      "paulo",
      "edge",
    ]);
  });

  it("handles empty and nullish input safely", () => {
    expect(tokenizeSearchText("")).toEqual([]);
    expect(tokenizeSearchText(undefined as unknown as string)).toEqual([]);
  });
});

describe("generated config-safe functions", () => {
  it("processSearchTerm behaves like expandSearchTerm", () => {
    for (const term of [
      "consistent hashing",
      "consistent hash ring",
      "hashing",
      "lb",
      "unknown",
      "",
    ]) {
      expect(processSearchTerm(term)).toEqual(expandSearchTerm(term));
    }
  });

  it("tokenizeWithSynonyms behaves like tokenizeSearchText", () => {
    for (const text of [
      "consistent hash ring",
      "rate limiter internals",
      "São Paulo CDN",
      "",
    ]) {
      expect(tokenizeWithSynonyms(text, "text")).toEqual(
        tokenizeSearchText(text, "text")
      );
    }
  });

  it("survives VitePress serialization (toString → new Function)", () => {
    // vitepress/dist/node/chunk-*.js: serializeFunctions() stores
    // `_vp-fn_${fn.toString()}` and deserializeFunctions() rebuilds it with
    // `new Function('return ' + source)()`. A closure would break here.
    const restoredProcess = new Function(
      `return ${processSearchTerm.toString()}`
    )() as (term: string) => string[];
    const restoredTokenize = new Function(
      `return ${tokenizeWithSynonyms.toString()}`
    )() as (text: string) => string[];

    expect(restoredProcess("consistent hashing")).toContain(
      "consistent hash ring"
    );
    expect(restoredTokenize("consistent hash ring")).toContain(
      "consistent hash ring"
    );
    expect(restoredProcess("the")).toEqual([]);
    expect(restoredProcess("404")).toEqual(["404"]);
  });

  it("drops stopwords, 1-char tokens and 1-2 digit numbers while keeping technical tokens", () => {
    expect(SEARCH_STOPWORDS.has("the")).toBe(true);
    expect(SEARCH_STOPWORDS.has("go")).toBe(false);

    for (const noise of ["a", "x", "1", "42", "the", "and", "for", "with"]) {
      expect(isNoiseSearchToken(noise)).toBe(true);
      expect(processSearchTerm(noise)).toEqual([]);
    }

    for (const signal of ["go", "lb", "l4", "s3", "10x", "404", "redis"]) {
      expect(isNoiseSearchToken(signal)).toBe(false);
      expect(processSearchTerm(signal).length).toBeGreaterThan(0);
    }
  });
});

describe("highlight helpers", () => {
  it("builds a case-insensitive alternation regex, longest term first", () => {
    const regex = buildHighlightRegex(["hash", "consistent hash ring"]);
    expect(regex).not.toBeNull();
    expect(regex?.source).toBe("(consistent hash ring|hash)");
    expect("CONSISTENT HASH RING".match(regex ?? /(?!)/)?.[0]).toBe(
      "CONSISTENT HASH RING"
    );
  });

  it("returns null for an empty term list", () => {
    expect(buildHighlightRegex([])).toBeNull();
    expect(buildHighlightRegex(["", "  "])).toBeNull();
  });

  it("wraps matches in <mark> and escapes regex metacharacters", () => {
    expect(highlightSearchTerms("consistent hashing", ["hash"])).toBe(
      "consistent <mark>hash</mark>ing"
    );
    expect(highlightSearchTerms("C++ vs C", ["c++"])).toBe(
      "<mark>C++</mark> vs C"
    );
  });

  it("leaves text unchanged when there are no terms", () => {
    expect(highlightSearchTerms("hello world", [])).toBe("hello world");
  });

  it("splits text into matched/unmatched runs without v-html", () => {
    expect(
      splitHighlightSegments("Learn consistent hashing", ["hash"])
    ).toEqual([
      { text: "Learn consistent ", match: false },
      { text: "hash", match: true },
      { text: "ing", match: false },
    ]);
  });

  it("returns a single unmatched segment for an empty term set", () => {
    expect(splitHighlightSegments("plain text", [])).toEqual([
      { text: "plain text", match: false },
    ]);
  });
});

describe("useSearchSynonyms (reactive composable)", () => {
  it("derives expanded terms, matched groups and a highlight regex", () => {
    const query = ref("consistent hashing");
    const result = useSearchSynonyms(() => query.value);

    expect(result.value.terms).toContain("consistent hash ring");
    expect(result.value.groups.map((g) => g.canonical)).toContain(
      "consistent hashing"
    );
    expect(result.value.regex).not.toBeNull();
  });

  it("recomputes when the query ref changes", async () => {
    const query = ref("cdn");
    const result = useSearchSynonyms(() => query.value);

    expect(result.value.terms).toContain("content delivery network");
    expect(result.value.groups.some((g) => g.canonical === "cdn")).toBe(true);

    query.value = "latency";
    await Promise.resolve();
    expect(result.value.terms).toContain("response time");
    expect(result.value.groups.some((g) => g.canonical === "latency")).toBe(
      true
    );
  });

  it("returns empty results for an empty query", () => {
    const result = useSearchSynonyms(() => "   ");
    expect(result.value.terms).toEqual([]);
    expect(result.value.groups).toEqual([]);
    expect(result.value.regex).toBeNull();
  });
});
