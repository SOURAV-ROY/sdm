/**
 * Unit tests for scripts/check-bundle-size.mjs — bundle budget checker.
 *
 * Run with:  npx vitest run tests/scripts/check-bundle-size.spec.ts
 *
 * Covers:
 *   • assetKind classification
 *   • kb rounding
 *   • buildReport — JS measured raw, CSS measured gzipped
 *   • over-budget detection for JS and CSS independently
 *   • the original false-positive regression (raw CSS > 300 KB, gzip < 100 KB)
 *   • readAssets against a real fixture directory
 *   • CLI flags --budget / --css-budget / --json via defaults exported
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_BUDGET_KB,
  DEFAULT_CHUNK_BUDGET_KB,
  DEFAULT_CSS_BUDGET_KB,
  assetKind,
  buildReport,
  kb,
  readAssets,
  readChunkAssets,
} from "../../scripts/check-bundle-size.mjs";

const RAW_BIG_CSS = "a".repeat(320 * 1024); // 320 KB raw, compresses tiny

describe("assetKind", () => {
  it("classifies js, mjs and css", () => {
    expect(assetKind("app.js")).toBe("js");
    expect(assetKind("chunk.mjs")).toBe("js");
    expect(assetKind("theme.css")).toBe("css");
  });

  it("ignores other extensions", () => {
    expect(assetKind("map.txt")).toBeNull();
    expect(assetKind("image.png")).toBeNull();
  });
});

describe("kb", () => {
  it("rounds bytes to one decimal", () => {
    expect(kb(1024)).toBe(1);
    expect(kb(1536)).toBe(1.5);
    expect(kb(320 * 1024)).toBe(320);
  });
});

describe("defaults", () => {
  it("uses documented budgets", () => {
    expect(DEFAULT_BUDGET_KB).toBe(300);
    expect(DEFAULT_CSS_BUDGET_KB).toBe(100);
    // Matches Rollup's chunkSizeWarningLimit in .vitepress/config.ts.
    expect(DEFAULT_CHUNK_BUDGET_KB).toBe(2000);
  });
});

describe("buildReport", () => {
  function fixtureDir(files: Record<string, string>): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bundle-check-"));
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content);
    }
    return dir;
  }

  it("measures JS raw and CSS gzipped", () => {
    const dir = fixtureDir({
      "app.js": "x".repeat(150 * 1024),
      "theme.css": RAW_BIG_CSS,
    });
    try {
      const report = buildReport(dir, 300, 100);
      const css = report.files.find((f) => f.name === "theme.css")!;
      const js = report.files.find((f) => f.name === "app.js")!;
      expect(css.kb).toBeGreaterThan(300);
      expect(css.gzipKb).toBeLessThan(5);
      expect(js.kb).toBe(150);
      expect(report.overBudget).toHaveLength(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("regression: a 320 KB raw CSS file does NOT trip the JS budget", () => {
    const dir = fixtureDir({ "theme.css": RAW_BIG_CSS });
    try {
      // The old checker flagged this as over budget; the fixed one must not.
      const report = buildReport(dir, 300, 100);
      expect(report.overBudget).toHaveLength(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("flags a JS asset over the JS budget", () => {
    const dir = fixtureDir({ "huge.js": "x".repeat(320 * 1024) });
    try {
      const report = buildReport(dir, 300, 100);
      expect(report.overBudget.map((f) => f.name)).toEqual(["huge.js"]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("flags a CSS asset whose gzip exceeds the CSS budget", () => {
    // High-entropy-ish content so gzip stays large.
    const big = Array.from({ length: 20000 }, (_, i) => `.c${i}{x:${i}}`).join(
      ""
    );
    const dir = fixtureDir({ "theme.css": big });
    try {
      const report = buildReport(dir, 300, 5);
      expect(report.overBudget.map((f) => f.name)).toEqual(["theme.css"]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports totals and file counts", () => {
    const dir = fixtureDir({ "a.js": "x", "b.css": "y" });
    try {
      const report = buildReport(dir, 300, 100);
      expect(report.fileCount).toBe(2);
      expect(report.totalKb).toBe(0);
      expect(report.largest).toHaveLength(2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("readAssets", () => {
  it("returns descriptors with gzip size for CSS", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bundle-read-"));
    fs.writeFileSync(path.join(dir, "theme.css"), RAW_BIG_CSS);
    fs.writeFileSync(path.join(dir, "ignored.txt"), "whatever");
    try {
      const assets = readAssets(dir);
      expect(assets).toHaveLength(1);
      expect(assets[0].kind).toBe("css");
      expect(assets[0].gzipKb).toBeLessThan(5);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("lazy chunk budget (search index / Mermaid)", () => {
  function fixtureWithChunk(bytes: number): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bundle-chunks-"));
    fs.mkdirSync(path.join(dir, "chunks"));
    fs.writeFileSync(path.join(dir, "app.js"), "x".repeat(10 * 1024));
    fs.writeFileSync(
      path.join(dir, "chunks", "localSearchIndex.js"),
      "x".repeat(bytes)
    );
    return dir;
  }

  it("reads chunks with a chunks/ prefix and a distinct kind", () => {
    const dir = fixtureWithChunk(64 * 1024);
    try {
      const chunks = readChunkAssets(dir);
      expect(chunks).toHaveLength(1);
      expect(chunks[0].name).toBe("chunks/localSearchIndex.js");
      expect(chunks[0].kind).toBe("chunk");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not apply the 300 KB route budget to lazy chunks", () => {
    const dir = fixtureWithChunk(400 * 1024);
    try {
      const report = buildReport(dir, 300, 100);
      expect(report.overBudget).toHaveLength(0);
      expect(report.fileCount).toBe(2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("flags a lazy chunk above the 2000 KB warning threshold", () => {
    const dir = fixtureWithChunk(2100 * 1024);
    try {
      const report = buildReport(dir, 300, 100);
      expect(report.overBudget.map((f) => f.name)).toEqual([
        "chunks/localSearchIndex.js",
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("honours a custom --chunk-budget override", () => {
    const dir = fixtureWithChunk(400 * 1024);
    try {
      expect(buildReport(dir, 300, 100, 300).overBudget).toHaveLength(1);
      expect(buildReport(dir, 300, 100, 500).overBudget).toHaveLength(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
