/**
 * Unit tests for useRelatedConcepts composable + RelatedConcepts helpers.
 *
 * Run with:  npx vitest run tests/composables/useRelatedConcepts.spec.ts
 *
 * Covers:
 *   • slugToPath() — slug normalization
 *   • humanize() — slug → display title
 *   • normalizeRelated() — all three input shapes
 *   • resolveRelated() — dedup, max cap, invalid-entry handling
 *   • parseRelatedFromFrontmatter() — YAML block + flow-style + bare
 *   • extractFrontmatter() — raw markdown → YAML body
 *   • Constants — RELATED_MAX = 6
 */

import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  extractFrontmatter,
  humanize,
  normalizeRelated,
  parseRelatedField,
  parseRelatedFromFrontmatter,
  RELATED_MAX,
  RELATED_MIN,
  resolveRelated,
  slugToPath,
  useRelatedConcepts,
} from "../../.vitepress/theme/composables/useRelatedConcepts";

describe("constants", () => {
  it("RELATED_MAX is 6", () => {
    expect(RELATED_MAX).toBe(6);
  });
  it("RELATED_MIN is 1", () => {
    expect(RELATED_MIN).toBe(1);
  });
});

describe("slugToPath", () => {
  it("prefixes a single module with /module/README", () => {
    expect(slugToPath("scalability")).toBe("/scalability/README");
  });

  it("preserves nested slugs as-is", () => {
    expect(slugToPath("scalability/caching")).toBe("/scalability/caching");
  });

  it("strips leading and trailing slashes", () => {
    expect(slugToPath("/foo/bar/")).toBe("/foo/bar");
  });

  it("preserves numeric module prefixes", () => {
    expect(slugToPath("07-real-world-systems/twitter-clone")).toBe(
      "/07-real-world-systems/twitter-clone"
    );
  });

  it("returns '/' for empty input", () => {
    expect(slugToPath("")).toBe("/");
  });
});

describe("humanize", () => {
  it("capitalizes words and joins with spaces", () => {
    expect(humanize("load-balancing")).toBe("Load Balancing");
  });

  it("uses the last path segment for nested slugs", () => {
    expect(humanize("02-scalability/caching")).toBe("Caching");
  });

  it("strips numeric module prefix", () => {
    expect(humanize("07-real-world-systems/twitter-clone")).toBe(
      "Twitter Clone"
    );
  });

  it("returns '' for empty input", () => {
    expect(humanize("")).toBe("");
  });
});

describe("normalizeRelated", () => {
  it("normalizes a bare slug string", () => {
    const n = normalizeRelated("scalability/caching")!;
    expect(n).not.toBeNull();
    expect(n.slug).toBe("scalability/caching");
    expect(n.title).toBe("Caching");
    expect(n.path).toBe("/scalability/caching");
    expect(n.module).toBe("scalability");
  });

  it("normalizes a partial object with slug", () => {
    const n = normalizeRelated({
      slug: "01-foundations/networking",
      icon: "🌐",
      description: "DNS, TCP/IP, HTTP basics",
    })!;
    expect(n.title).toBe("Networking");
    expect(n.path).toBe("/01-foundations/networking");
    expect(n.icon).toBe("🌐");
    expect(n.description).toBe("DNS, TCP/IP, HTTP basics");
    expect(n.module).toBe("01-foundations");
  });

  it("uses an explicit title when provided", () => {
    const n = normalizeRelated({
      slug: "scalability/caching",
      title: "Caching Deep Dive",
    })!;
    expect(n.title).toBe("Caching Deep Dive");
  });

  it("honors an absolute path", () => {
    const n = normalizeRelated({
      path: "/custom/route",
      title: "Custom",
    })!;
    expect(n.path).toBe("/custom/route");
    expect(n.slug).toBe("custom/route");
    expect(n.title).toBe("Custom");
  });

  it("returns null for invalid inputs", () => {
    expect(normalizeRelated("")).toBeNull();
    expect(normalizeRelated("   ")).toBeNull();
    expect(normalizeRelated({})).toBeNull();
    expect(normalizeRelated({ title: "No slug or path" })).toBeNull();
    expect(normalizeRelated(null)).toBeNull();
    expect(normalizeRelated(undefined)).toBeNull();
  });

  it("passes through an already-normalized object", () => {
    const original = {
      slug: "x/y",
      title: "Y",
      path: "/x/y",
      module: "x",
    };
    expect(normalizeRelated(original)).toEqual(original);
  });
});

describe("resolveRelated", () => {
  it("returns an empty array for null / undefined / non-array input", () => {
    expect(resolveRelated(null)).toEqual([]);
    expect(resolveRelated(undefined)).toEqual([]);
    expect(resolveRelated({ not: "an array" })).toEqual([]);
  });

  it("normalizes a mix of strings and objects", () => {
    const result = resolveRelated([
      "scalability/caching",
      { slug: "databases/redis", title: "Redis" },
      "01-foundations/networking",
    ]);
    expect(result).toHaveLength(3);
    expect(result[0].path).toBe("/scalability/caching");
    expect(result[1].title).toBe("Redis");
    expect(result[2].module).toBe("01-foundations");
  });

  it("caps results at RELATED_MAX (default 6)", () => {
    const input = Array.from({ length: 12 }, (_, i) => `m${i}/page-${i}`);
    const result = resolveRelated(input);
    expect(result).toHaveLength(RELATED_MAX);
  });

  it("honors a custom max", () => {
    const input = ["a/1", "b/2", "c/3", "d/4", "e/5"];
    expect(resolveRelated(input, 3)).toHaveLength(3);
  });

  it("deduplicates entries with the same resolved path", () => {
    const result = resolveRelated([
      "scalability/caching",
      { slug: "scalability/caching", title: "Same Thing" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Caching"); // first one wins
  });

  it("drops invalid entries silently", () => {
    const result = resolveRelated([
      "valid/path",
      "",
      null,
      undefined,
      {},
      { title: "no slug" },
      "another/valid",
    ]);
    expect(result.map((r) => r.path)).toEqual([
      "/valid/path",
      "/another/valid",
    ]);
  });

  it("returns an empty array when every entry is invalid", () => {
    expect(resolveRelated(["", null, undefined, {}])).toEqual([]);
  });
});

describe("extractFrontmatter", () => {
  it("returns the YAML body between --- fences", () => {
    const md = `---\ntitle: Foo\nrelated:\n  - a\n---\n# Heading`;
    expect(extractFrontmatter(md)).toBe("title: Foo\nrelated:\n  - a");
  });

  it("handles CRLF line endings", () => {
    const md = "---\r\ntitle: Foo\r\n---\r\n# Hi";
    expect(extractFrontmatter(md)).toBe("title: Foo");
  });

  it("returns null when there is no frontmatter", () => {
    expect(
      extractFrontmatter("# Just a heading\n\nNo frontmatter.")
    ).toBeNull();
  });

  it("returns null for empty or non-string input", () => {
    expect(extractFrontmatter("")).toBeNull();
    expect(extractFrontmatter(null as unknown as string)).toBeNull();
    expect(extractFrontmatter(undefined as unknown as string)).toBeNull();
  });
});

describe("parseRelatedField — frontmatter block styles", () => {
  it("parses an inline flow-style array", () => {
    const fm = "title: Foo\nrelated: [a/b, c/d, e/f]";
    const result = parseRelatedField(fm);
    expect(result.map((r) => r.path)).toEqual(["/a/b", "/c/d", "/e/f"]);
  });

  it("parses a block list of bare slugs", () => {
    const fm = [
      "title: Foo",
      "related:",
      "  - scalability/caching",
      "  - databases/redis",
      "  - 01-foundations/networking",
    ].join("\n");
    const result = parseRelatedField(fm);
    expect(result.map((r) => r.path)).toEqual([
      "/scalability/caching",
      "/databases/redis",
      "/01-foundations/networking",
    ]);
  });

  it("parses a block list of objects with slug + title", () => {
    const fm = [
      "title: Foo",
      "related:",
      "  - slug: scalability/caching",
      "    title: Caching Strategies",
      "    icon: ⚡",
      "    description: Read-through patterns",
      "  - slug: databases/redis",
      "    title: Redis",
    ].join("\n");
    const result = parseRelatedField(fm);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      title: "Caching Strategies",
      icon: "⚡",
      description: "Read-through patterns",
    });
  });

  it("returns [] when no `related:` key is present", () => {
    expect(parseRelatedField("title: Foo\nauthor: Bar")).toEqual([]);
  });

  it("stops reading at the next top-level key", () => {
    const fm = [
      "title: Foo",
      "related:",
      "  - first",
      "author: Bar",
      "  - this-should-be-ignored",
    ].join("\n");
    const result = parseRelatedField(fm);
    expect(result).toHaveLength(1);
    expect(result[0].path).toBe("/first/README");
  });

  it("parses an inline single bare value", () => {
    const fm = "related: scalability/caching";
    const result = parseRelatedField(fm);
    expect(result).toHaveLength(1);
    expect(result[0].path).toBe("/scalability/caching");
  });
});

describe("parseRelatedFromFrontmatter", () => {
  it("extracts and parses in one step", () => {
    const md = [
      "---",
      "title: Page",
      "related:",
      "  - scalability/caching",
      "  - databases/redis",
      "---",
      "# Body",
    ].join("\n");
    const result = parseRelatedFromFrontmatter(md);
    expect(result.map((r) => r.path)).toEqual([
      "/scalability/caching",
      "/databases/redis",
    ]);
  });

  it("returns [] when frontmatter is missing", () => {
    expect(parseRelatedFromFrontmatter("# Heading")).toEqual([]);
  });
});

describe("useRelatedConcepts composable", () => {
  it("returns a computed ref that resolves the input", () => {
    const comp = useRelatedConcepts(() => ["a/b", "c/d"]);
    expect(comp.value.map((r) => r.path)).toEqual(["/a/b", "/c/d"]);
  });

  it("recomputes when the source ref changes", () => {
    const current = ref<string[]>(["a/b"]);
    const comp = useRelatedConcepts(() => current.value);
    expect(comp.value).toHaveLength(1);
    current.value = [...current.value, "c/d"];
    expect(comp.value).toHaveLength(2);
    expect(comp.value[1].path).toBe("/c/d");
  });

  it("respects the custom max", () => {
    const comp = useRelatedConcepts(() => ["a", "b", "c", "d"], 2);
    expect(comp.value).toHaveLength(2);
  });

  it("returns [] for empty input", () => {
    expect(useRelatedConcepts(() => null).value).toEqual([]);
    expect(useRelatedConcepts(() => []).value).toEqual([]);
  });
});
