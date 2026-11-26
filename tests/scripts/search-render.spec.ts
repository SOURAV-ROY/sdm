/**
 * Unit tests for scripts/search-render.mjs — build-time local search HTML cleaner.
 */

import { describe, expect, it, vi } from "vitest";
import {
  renderSearchableHtml,
  stripSearchNoise,
} from "../../scripts/search-render.mjs";

describe("stripSearchNoise", () => {
  it("removes hidden screen-reader Mermaid diagram descriptions", () => {
    const html =
      '<p>Prose before</p><p id="sdm-diagram-desc-abc" class="sdm-sr-only">Diagram type: flowchart. Nodes: Client, CDN.</p><p>Prose after</p>';
    const cleaned = stripSearchNoise(html);
    expect(cleaned).toContain("Prose before");
    expect(cleaned).toContain("Prose after");
    expect(cleaned).not.toContain("Diagram type");
    expect(cleaned).not.toContain("sdm-sr-only");
  });

  it("strips MathJax containers, inline SVGs, scripts and styles", () => {
    const html =
      '<p>Latency formula</p><mjx-container><svg><path d="M0 0"/></svg></mjx-container><svg viewBox="0 0 10 10"><text>X</text></svg><style>.a{}</style><script>alert(1)</script><p>End</p>';
    const cleaned = stripSearchNoise(html);
    expect(cleaned).toContain("Latency formula");
    expect(cleaned).toContain("End");
    expect(cleaned).not.toContain("mjx-container");
    expect(cleaned).not.toContain("M0 0");
    expect(cleaned).not.toContain("alert");
  });

  it("decodes HTML entities so amp/quot artifacts are not indexed", () => {
    const html =
      "<p>Brewer&#39;s theorem &amp; &quot;CAP&quot; &lt;trade-offs&gt;&nbsp;notes</p>";
    const cleaned = stripSearchNoise(html);
    expect(cleaned).toContain("Brewer's theorem");
    expect(cleaned).toContain("CAP");
    expect(cleaned).not.toMatch(/&(?:amp|quot|lt|gt|nbsp);|&#39;/);
  });
});

describe("renderSearchableHtml", () => {
  it("returns empty string when frontmatter sets search: false", () => {
    const md = {
      render: vi.fn((_src, env) => {
        env.frontmatter = { search: false };
        return "<p>Internal notes</p>";
      }),
    };
    expect(renderSearchableHtml("# Internal", {}, md)).toBe("");
  });

  it("renders markdown and strips search noise for searchable pages", () => {
    const md = {
      render: vi.fn((_src, env) => {
        env.frontmatter = { title: "Caching" };
        return '<h1>Caching</h1><p class="sdm-sr-only">Diagram type: flowchart</p><p>Redis &amp; Memcached</p>';
      }),
    };
    const out = renderSearchableHtml("# Caching", {}, md);
    expect(out).toContain("Caching");
    expect(out).toContain("Redis");
    expect(out).toContain("Memcached");
    expect(out).not.toContain("Diagram type");
    expect(out).not.toContain("&amp;");
  });
});
