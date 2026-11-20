import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MEASUREMENT_RAF_ALLOWLIST,
  auditCssMotion,
  auditJsMotion,
  auditReducedMotion,
  extractReducedMotionBlocks,
  hasJavaScriptMotionGuard,
  hasMotionDeclarations,
  hasReducedMotionOverride,
  hasStaticMotionOverride,
  type MotionSourceFile,
} from "../../.vitepress/theme/composables/useReducedMotionAudit";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function read(relPath: string): string {
  return readFileSync(join(ROOT, relPath), "utf8");
}

/** Every active style-bearing source file in the repo (SSG theme + standalone page). */
function collectSourceFiles(): MotionSourceFile[] {
  const files: MotionSourceFile[] = [];
  const visit = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const absolute = join(dir, entry);
      if (statSync(absolute).isDirectory()) {
        visit(absolute);
      } else if (/\.(vue|css|ts)$/.test(entry)) {
        files.push({
          path: relative(ROOT, absolute).replace(/\\/g, "/"),
          source: readFileSync(absolute, "utf8"),
        });
      }
    }
  };
  visit(join(ROOT, ".vitepress/theme"));
  files.push({ path: "roadmap.html", source: read("roadmap.html") });
  return files;
}

describe("useReducedMotionAudit — helpers", () => {
  it("detects CSS motion declarations", () => {
    expect(hasMotionDeclarations(".x { transition: opacity .2s; }")).toBe(true);
    expect(
      hasMotionDeclarations("@keyframes spin { to { rotate: 360deg; } }")
    ).toBe(true);
    expect(hasMotionDeclarations(".x { animation: pulse 2s infinite; }")).toBe(
      true
    );
    expect(hasMotionDeclarations(".x { color: red; }")).toBe(false);
    expect(hasMotionDeclarations("")).toBe(false);
    expect(hasMotionDeclarations(undefined as unknown as string)).toBe(false);
  });

  it("detects the reduced-motion media query", () => {
    expect(
      hasReducedMotionOverride("@media (prefers-reduced-motion: reduce) {}")
    ).toBe(true);
    expect(hasReducedMotionOverride("@media (max-width: 600px) {}")).toBe(
      false
    );
  });

  it("extracts reduced-motion blocks with their nested rules", () => {
    const source = `
      @media (prefers-reduced-motion: reduce) {
        .a { animation: none; }
        .b::before { transition: none; }
      }
      @media print { .a { display: none; } }
      @media (prefers-reduced-motion: reduce) {
        .c { scroll-behavior: auto; }
      }
    `;
    const blocks = extractReducedMotionBlocks(source);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain(".b::before");
    expect(blocks[1]).toContain(".c");
    expect(extractReducedMotionBlocks(".a { color: red; }")).toEqual([]);
  });

  it("recognises overrides that actually cancel motion", () => {
    expect(
      hasStaticMotionOverride(
        "@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }"
      )
    ).toBe(true);
    expect(
      hasStaticMotionOverride(
        "@media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }"
      )
    ).toBe(true);
    expect(
      hasStaticMotionOverride(
        "@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto; } }"
      )
    ).toBe(false);
    expect(
      hasStaticMotionOverride("@media print { .a { transition: none; } }")
    ).toBe(false);
  });

  it("detects JS-side reduced-motion guards", () => {
    expect(hasJavaScriptMotionGuard("if (isReduced.value) return;")).toBe(true);
    expect(
      hasJavaScriptMotionGuard('matchMedia("(prefers-reduced-motion: reduce)")')
    ).toBe(true);
    expect(hasJavaScriptMotionGuard("requestAnimationFrame(draw)")).toBe(false);
  });

  it("exposes the measurement-only rAF allowlist", () => {
    expect(Object.isFrozen(MEASUREMENT_RAF_ALLOWLIST)).toBe(true);
    expect(MEASUREMENT_RAF_ALLOWLIST).toContain("ReadingProgressBar.vue");
  });
});

describe("useReducedMotionAudit — audits", () => {
  it("flags animated CSS files with no fallback", () => {
    const issues = auditCssMotion([
      { path: "bad.css", source: ".x { animation: spin 1s; }" },
    ]);
    expect(issues).toEqual([
      {
        path: "bad.css",
        description:
          "declares animations/transitions but has no prefers-reduced-motion fallback",
      },
    ]);
  });

  it("flags a fallback that does not cancel motion", () => {
    const issues = auditCssMotion([
      {
        path: "weak.css",
        source:
          ".x { transition: opacity 1s; } @media (prefers-reduced-motion: reduce) { .x { color: red; } }",
      },
    ]);
    expect(issues[0].description).toContain("does not cancel");
  });

  it("accepts files with a proper fallback and ignores static files", () => {
    const issues = auditCssMotion([
      {
        path: "good.css",
        source:
          ".x { transition: opacity 1s; } @media (prefers-reduced-motion: reduce) { .x { transition: none !important; } }",
      },
      { path: "plain.css", source: ".x { color: red; }" },
    ]);
    expect(issues).toEqual([]);
  });

  it("flags JS animation loops without a guard, but allows measurement rAF", () => {
    const issues = auditJsMotion([
      { path: "anim.js", source: "requestAnimationFrame(draw);" },
      {
        path: "src/ReadingProgressBar.vue",
        source: "requestAnimationFrame(f);",
      },
      {
        path: "guarded.js",
        source: "if (isReduced) stop(); requestAnimationFrame(draw);",
      },
      { path: "static.js", source: "console.log(1);" },
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0].path).toBe("anim.js");
  });

  it("combines both audits", () => {
    const issues = auditReducedMotion([
      { path: "a.css", source: ".x { animation: a 1s; }" },
      { path: "b.ts", source: "requestAnimationFrame(f);" },
    ]);
    expect(issues.map((i) => i.path)).toEqual(["a.css", "b.ts"]);
  });
});

describe("REAL CODEBASE — every animation has a reduced-motion fallback", () => {
  const files = collectSourceFiles();
  // CSS lives in .vue/.css/.html; JS animation loops live in .vue/.ts.
  // (A composable that merely *generates* CSS strings is not a stylesheet.)
  const cssFiles = files.filter((f) => /\.(vue|css|html)$/.test(f.path));
  const jsFiles = files.filter((f) => /\.(vue|ts)$/.test(f.path));

  it("scans the whole theme plus the standalone roadmap page", () => {
    const paths = files.map((f) => f.path);
    expect(paths).toContain(".vitepress/theme/custom.css");
    expect(paths).toContain(".vitepress/theme/Roadmap.vue");
    expect(paths).toContain(".vitepress/theme/SystemDesignParticles.vue");
    expect(paths).toContain("roadmap.html");
    for (const viz of [
      "CAP.vue",
      "CDN.vue",
      "LoadBalancer.vue",
      "RateLimiter.vue",
      "CacheSim.vue",
      "BloomFilter.vue",
      "Sharding.vue",
      "Replication.vue",
      "MQ.vue",
      "Raft.vue",
      "ConsistentHashRing.vue",
    ]) {
      expect(paths.some((p) => p.endsWith(viz))).toBe(true);
    }
  });

  it("has zero CSS motion declarations without a fallback", () => {
    expect(auditCssMotion(cssFiles)).toEqual([]);
  });

  it("has zero unguarded JavaScript animation loops", () => {
    expect(auditJsMotion(jsFiles)).toEqual([]);
  });

  it("keeps the global safety net in custom.css", () => {
    const css = read(".vitepress/theme/custom.css");
    const blocks = extractReducedMotionBlocks(css);
    expect(blocks.length).toBeGreaterThan(0);
    const universal = blocks.find((block) => block.includes("*,"));
    expect(universal).toBeDefined();
    for (const declaration of [
      "animation-duration: 0.01ms !important",
      "animation-iteration-count: 1 !important",
      "transition-duration: 0.01ms !important",
      "scroll-behavior: auto !important",
    ]) {
      expect(universal).toContain(declaration);
    }
  });

  it("gates the home-page canvas RAF loop on the reduced-motion preference", () => {
    const source = read(".vitepress/theme/SystemDesignParticles.vue");
    expect(source).toContain("requestAnimationFrame");
    expect(source).toContain("useReducedMotion");
    expect(source).toContain("isReduced.value");
    expect(hasReducedMotionOverride(source)).toBe(true);
    expect(
      auditJsMotion([{ path: "SystemDesignParticles.vue", source }])
    ).toEqual([]);
  });
});
