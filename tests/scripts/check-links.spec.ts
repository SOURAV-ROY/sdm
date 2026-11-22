import { describe, expect, it } from "vitest";
import path from "node:path";
import {
  slugifyHeading,
  slugifyGitHub,
  extractAnchors,
  extractLinks,
  maskInlineCode,
  isSpecialOrExternal,
  resolveTargetFile,
  verifyAllLinks,
  ROOT,
} from "../../scripts/check-links.mjs";

describe("check-links script", () => {
  describe("slugifyHeading", () => {
    it("converts simple text to lowercase hyphenated slug", () => {
      expect(slugifyHeading("System Architecture")).toBe("system-architecture");
    });

    it("removes HTML tags and markdown formatting", () => {
      expect(slugifyHeading("Overview <span>Badge</span>")).toBe(
        "overview-badge"
      );
      expect(slugifyHeading("Using `useQuiz` Composable")).toBe(
        "using-usequiz-composable"
      );
      expect(slugifyHeading("See [Cache](./cache.md)")).toBe("see-cache");
    });

    it("strips emojis and special symbols", () => {
      expect(slugifyHeading("🧠 What is a Graph?")).toBe("what-is-a-graph");
      expect(slugifyHeading("⚡ High Performance Caching")).toBe(
        "high-performance-caching"
      );
    });

    it("collapses multiple spaces and hyphens", () => {
      expect(slugifyHeading("Part 1  ---   Foundations")).toBe(
        "part-1-foundations"
      );
    });
  });

  describe("slugifyGitHub", () => {
    it("preserves leading hyphen when leading emoji is stripped", () => {
      expect(slugifyGitHub("🧠 What is a Graph?")).toBe("-what-is-a-graph");
      expect(slugifyGitHub("🏆 Golden Rules")).toBe("-golden-rules");
    });

    it("produces standard slug when no leading emoji", () => {
      expect(slugifyGitHub("Quick Start")).toBe("quick-start");
    });
  });

  describe("extractAnchors", () => {
    it("extracts markdown headings with duplicate counter suffix", () => {
      const md = `
# Section One
## Section Two
## Section One
### Nested Topic
      `;
      const anchors = extractAnchors(md);
      expect(anchors.has("section-one")).toBe(true);
      expect(anchors.has("section-two")).toBe(true);
      expect(anchors.has("section-one-1")).toBe(true);
      expect(anchors.has("nested-topic")).toBe(true);
    });

    it("supports custom heading IDs {#custom-anchor}", () => {
      const md = `## Deep Dive {#architecture-deep-dive}`;
      const anchors = extractAnchors(md);
      expect(anchors.has("architecture-deep-dive")).toBe(true);
      expect(anchors.has("deep-dive")).toBe(true);
    });

    it("extracts HTML anchors <a id=...>", () => {
      const md = `<a id="custom-link"></a><a name="legacy-anchor"></a>`;
      const anchors = extractAnchors(md);
      expect(anchors.has("custom-link")).toBe(true);
      expect(anchors.has("legacy-anchor")).toBe(true);
    });

    it("ignores headings inside fenced code blocks", () => {
      const md = `
# Real Heading

\`\`\`markdown
# Fake Heading Inside Code
\`\`\`
      `;
      const anchors = extractAnchors(md);
      expect(anchors.has("real-heading")).toBe(true);
      expect(anchors.has("fake-heading-inside-code")).toBe(false);
    });

    it("extracts dashed sub-sections for complex titles", () => {
      const md = `## Part 3 — Tooling & Enforcement`;
      const anchors = extractAnchors(md);
      expect(anchors.has("tooling-enforcement")).toBe(true);
    });
  });

  describe("extractLinks", () => {
    it("extracts markdown inline links and images", () => {
      const md = `
Check [Documentation](./docs.md) and ![Logo](/public/logo.png).
      `;
      const links = extractLinks(md, "test.md");
      expect(links).toHaveLength(2);
      expect(links[0]).toEqual({
        text: "Documentation",
        rawTarget: "./docs.md",
        line: 2,
        type: "link",
      });
      expect(links[1]).toEqual({
        text: "Logo",
        rawTarget: "/public/logo.png",
        line: 2,
        type: "image",
      });
    });

    it("extracts HTML links and images", () => {
      const md = `<a href="./guide.md">Guide</a> and <img src="/img.png" />`;
      const links = extractLinks(md, "test.md");
      expect(links).toHaveLength(2);
      expect(links[0].type).toBe("html-link");
      expect(links[0].rawTarget).toBe("./guide.md");
      expect(links[1].type).toBe("html-image");
      expect(links[1].rawTarget).toBe("/img.png");
    });

    it("ignores link-looking syntax inside inline code spans", () => {
      const md =
        "Docs use `![](/foo.png)` and `<a href='/missing.html'>x</a>` as examples, but [Real](./docs.md) links still count.";
      const links = extractLinks(md, "test.md");
      expect(links).toHaveLength(1);
      expect(links[0].rawTarget).toBe("./docs.md");
      expect(links[0].type).toBe("link");
    });

    it("masks inline code without changing line length", () => {
      const line = "Use `![](/foo.png)` here";
      const masked = maskInlineCode(line);
      expect(masked).toHaveLength(line.length);
      expect(masked).not.toContain("/foo.png");
      expect(maskInlineCode(undefined as unknown as string)).toBe("");
    });

    it("extracts frontmatter related: entries", () => {
      const md = `---
title: Sample Page
related:
  - "scalability/caching"
  - 'foundations/networking'
---

# Content
      `;
      const links = extractLinks(md, "test.md");
      expect(links).toHaveLength(2);
      expect(links[0].type).toBe("frontmatter-related");
      expect(links[0].rawTarget).toBe("scalability/caching");
      expect(links[1].rawTarget).toBe("foundations/networking");
    });
  });

  describe("isSpecialOrExternal", () => {
    it("detects external URLs", () => {
      expect(isSpecialOrExternal("https://example.com")).toBe(true);
      expect(isSpecialOrExternal("http://localhost:5173")).toBe(true);
      expect(isSpecialOrExternal("mailto:user@example.com")).toBe(true);
      expect(isSpecialOrExternal("javascript:void(0)")).toBe(true);
      expect(isSpecialOrExternal("#")).toBe(true);
    });

    it("allows internal paths and anchors", () => {
      expect(isSpecialOrExternal("./guide.md")).toBe(false);
      expect(isSpecialOrExternal("/01-foundations/README.md")).toBe(false);
      expect(isSpecialOrExternal("#overview")).toBe(false);
      expect(isSpecialOrExternal("scalability/caching")).toBe(false);
    });
  });

  describe("resolveTargetFile", () => {
    it("resolves relative files and root-relative files", () => {
      const fromFile = path.join(ROOT, "index.md");
      const resolved = resolveTargetFile("./README.md", fromFile);
      expect(resolved).toBeTruthy();
      expect(resolved?.endsWith("README.md")).toBe(true);
    });

    it("resolves extensionless VitePress routes", () => {
      const fromFile = path.join(ROOT, "index.md");
      const resolved = resolveTargetFile(
        "/01-foundations/networking",
        fromFile
      );
      expect(resolved).toBeTruthy();
      expect(resolved?.endsWith(".md")).toBe(true);
    });

    it("returns null for non-existent files", () => {
      const fromFile = path.join(ROOT, "index.md");
      const resolved = resolveTargetFile("./does-not-exist-file.md", fromFile);
      expect(resolved).toBeNull();
    });
  });

  describe("verifyAllLinks on codebase", () => {
    it("reports 0 broken internal links on the current repository", () => {
      const results = verifyAllLinks();
      expect(results.brokenLinks).toHaveLength(0);
      expect(results.totalLinks).toBeGreaterThan(500);
      expect(results.validLinks).toBeGreaterThan(500);
    });
  });
});
