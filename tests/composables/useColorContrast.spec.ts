import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AA_THRESHOLDS,
  FORBIDDEN_TEXT_COLORS,
  auditColorPairs,
  compositeColor,
  contrastRatio,
  findForbiddenTextColors,
  meetsAA,
  parseColor,
  relativeLuminance,
  type ColorPair,
} from "../../.vitepress/theme/composables/useColorContrast";

describe("useColorContrast — parsing", () => {
  it("parses 3, 4, 6 and 8 digit hex colours", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#0f8")).toEqual({ r: 0, g: 255, b: 136, a: 1 });
    expect(parseColor("#0f80")).toEqual({ r: 0, g: 255, b: 136, a: 0 });
    expect(parseColor("#10b981")).toEqual({ r: 16, g: 185, b: 129, a: 1 });
    expect(parseColor("#10b98180")).toEqual({
      r: 16,
      g: 185,
      b: 129,
      a: 128 / 255,
    });
  });

  it("parses rgb()/rgba() and named colours", () => {
    expect(parseColor("rgb(16, 185, 129)")).toEqual({
      r: 16,
      g: 185,
      b: 129,
      a: 1,
    });
    expect(parseColor("rgba(16, 185, 129, 0.5)")).toEqual({
      r: 16,
      g: 185,
      b: 129,
      a: 0.5,
    });
    expect(parseColor("white")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("rejects malformed colours without throwing", () => {
    expect(parseColor("not-a-color")).toBeNull();
    expect(parseColor("#12")).toBeNull();
    expect(parseColor("")).toBeNull();
    expect(parseColor(undefined as unknown as string)).toBeNull();
  });
});

describe("useColorContrast — compositing & luminance", () => {
  it("composites a translucent colour over its surface", () => {
    expect(
      compositeColor({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255 })
    ).toEqual({
      r: 128,
      g: 128,
      b: 128,
    });
    expect(
      compositeColor(
        { r: 16, g: 185, b: 129, a: 1 },
        { r: 255, g: 255, b: 255 }
      )
    ).toEqual({ r: 16, g: 185, b: 129 });
  });

  it("uses the WCAG 0–1 luminance scale", () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBeCloseTo(0, 5);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
    expect(relativeLuminance({ r: 255, g: 255, b: 0 })).toBeGreaterThan(0.9);
  });
});

describe("useColorContrast — WCAG ratios", () => {
  it("matches the canonical WCAG examples", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
    expect(contrastRatio("#3c3c43", "#ffffff")).toBeGreaterThan(10);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#54717a", "#d3d7cf")).toBeCloseTo(
      contrastRatio("#d3d7cf", "#54717a"),
      5
    );
  });

  it("composites translucent foregrounds over the surface", () => {
    expect(contrastRatio("rgba(0,0,0,0.5)", "#ffffff")).toBeCloseTo(
      contrastRatio("#808080", "#ffffff"),
      1
    );
  });

  it("returns 0 for unparseable colours", () => {
    expect(contrastRatio("nope", "#ffffff")).toBe(0);
    expect(contrastRatio("#ffffff", "nope")).toBe(0);
  });

  it("exposes frozen AA thresholds", () => {
    expect(Object.isFrozen(AA_THRESHOLDS)).toBe(true);
    expect(AA_THRESHOLDS).toEqual({ text: 4.5, largeText: 3, ui: 3 });
    expect(meetsAA(4.5)).toBe(true);
    expect(meetsAA(4.49)).toBe(false);
    expect(meetsAA(3, "ui")).toBe(true);
    expect(meetsAA(3, "largeText")).toBe(true);
    expect(meetsAA(3, "text")).toBe(false);
  });
});

describe("useColorContrast — pair audit", () => {
  it("returns no issues for compliant pairs", () => {
    const pairs: ColorPair[] = [
      { name: "body", foreground: "#3c3c43", background: "#ffffff" },
      { name: "badge", foreground: "#047857", background: "#f6f6f7" },
      { name: "button", foreground: "#ffffff", background: "#047857" },
      {
        name: "focus ring",
        foreground: "#3b82f6",
        background: "#ffffff",
        kind: "ui",
      },
    ];
    expect(auditColorPairs(pairs)).toEqual([]);
  });

  it("reports every failing pair with its ratio and threshold", () => {
    const pairs: ColorPair[] = [
      { name: "muted", foreground: "#929295", background: "#ffffff" },
      { name: "amber text", foreground: "#f59e0b", background: "#f6f6f7" },
    ];
    const issues = auditColorPairs(pairs);
    expect(issues).toHaveLength(2);
    expect(issues[0].required).toBe(4.5);
    expect(issues[0].ratio).toBeLessThan(4.5);
    expect(issues[0].description).toContain("muted");
    expect(issues[1].description).toContain("f59e0b on #f6f6f7");
  });

  it("allows a lower threshold for large text and UI affordances", () => {
    const pairs: ColorPair[] = [
      {
        name: "large blue heading",
        foreground: "#3b82f6",
        background: "#ffffff",
        kind: "largeText",
      },
      {
        name: "focus ring",
        foreground: "#3b82f6",
        background: "#ffffff",
        kind: "ui",
      },
    ];
    expect(auditColorPairs(pairs)).toEqual([]);
    expect(auditColorPairs([{ ...pairs[0], kind: "text" }])).toHaveLength(1);
  });
});

/**
 * The exact foreground/surface pairs shipped by the newer components after
 * the Task 3.3.3 fixes. Both VitePress themes are covered; these tokens are
 * defined in custom.css and consumed across the component library.
 */
describe("Task 3.3.3 — component colour pairs meet WCAG AA", () => {
  const lightPairs: ColorPair[] = [
    { name: "body text (light)", foreground: "#3c3c43", background: "#ffffff" },
    {
      name: "muted text (light)",
      foreground: "#5c6672",
      background: "#f6f6f7",
    },
    {
      name: "brand on tint (light)",
      foreground: "#03694b",
      background: "#d6ede6",
    },
    {
      name: "success text (light)",
      foreground: "#03694b",
      background: "#f6f6f7",
    },
    {
      name: "success badge on mint tint",
      foreground: "#03694b",
      background: "#cfebe4",
    },
    {
      name: "warning text (light)",
      foreground: "#b45309",
      background: "#ffffff",
    },
    {
      name: "danger text (light)",
      foreground: "#b91c1c",
      background: "#f6f6f7",
    },
    { name: "info text (light)", foreground: "#1d4ed8", background: "#f6f6f7" },
    { name: "sky text (light)", foreground: "#0369a1", background: "#f6f6f7" },
    {
      name: "violet text (light)",
      foreground: "#6d28d9",
      background: "#f6f6f7",
    },
    {
      name: "white on solid brand",
      foreground: "#ffffff",
      background: "#03694b",
    },
    {
      name: "white on red button",
      foreground: "#ffffff",
      background: "#dc2626",
    },
    {
      name: "white on blue button",
      foreground: "#ffffff",
      background: "#2563eb",
    },
    {
      name: "white on violet button",
      foreground: "#ffffff",
      background: "#6d28d9",
    },
    {
      name: "white on amber button",
      foreground: "#ffffff",
      background: "#b45309",
    },
    { name: "white on sky tag", foreground: "#ffffff", background: "#0369a1" },
    { name: "white on rose tag", foreground: "#ffffff", background: "#e11d48" },
    {
      name: "white on indigo button",
      foreground: "#ffffff",
      background: "#4f46e5",
    },
    { name: "CAP card text", foreground: "#3c3c43", background: "#f8fafc" },
    { name: "roadmap muted", foreground: "#5a5a75", background: "#f7f8fc" },
    { name: "roadmap level 1", foreground: "#0b7257", background: "#f7f8fc" },
    { name: "roadmap level 3", foreground: "#8a5510", background: "#f7f8fc" },
    { name: "roadmap level 4", foreground: "#a83220", background: "#f7f8fc" },
    { name: "roadmap level 5", foreground: "#0f6b52", background: "#f7f8fc" },
    { name: "roadmap level 8", foreground: "#8a6410", background: "#f7f8fc" },
    { name: "roadmap accent", foreground: "#5b4ce6", background: "#ffffff" },
    { name: "shiki red", foreground: "#b31d28", background: "#f6f6f7" },
    { name: "shiki orange", foreground: "#9a3412", background: "#f6f6f7" },
    { name: "shiki comment", foreground: "#4b5563", background: "#f6f6f7" },
  ];

  const darkPairs: ColorPair[] = [
    { name: "body text (dark)", foreground: "#dfdfd6", background: "#1b1b1f" },
    { name: "muted text (dark)", foreground: "#a6a6ae", background: "#202127" },
    {
      name: "success text (dark)",
      foreground: "#6ee7b7",
      background: "#1b1b1f",
    },
    {
      name: "warning text (dark)",
      foreground: "#fcd34d",
      background: "#1b1b1f",
    },
    {
      name: "danger text (dark)",
      foreground: "#fca5a5",
      background: "#1b1b1f",
    },
    { name: "info text (dark)", foreground: "#93c5fd", background: "#1b1b1f" },
    { name: "sky text (dark)", foreground: "#7dd3fc", background: "#1b1b1f" },
    {
      name: "violet text (dark)",
      foreground: "#c4b5fd",
      background: "#1b1b1f",
    },
    {
      name: "CAP card text (dark)",
      foreground: "#dfdfd6",
      background: "#26272d",
    },
    {
      name: "CAP card muted (dark)",
      foreground: "#a6a6ae",
      background: "#26272d",
    },
    {
      name: "roadmap muted (dark)",
      foreground: "#a6a6c0",
      background: "#111118",
    },
    {
      name: "roadmap accent (dark)",
      foreground: "#8f80ff",
      background: "#1b1832",
    },
    {
      name: "standalone roadmap muted",
      foreground: "#9a9abb",
      background: "#0a0a0f",
    },
    {
      name: "shiki comment (dark)",
      foreground: "#a6a6ae",
      background: "#1b1b1f",
    },
    {
      name: "white on solid brand (dark)",
      foreground: "#ffffff",
      background: "#03694b",
    },
  ];

  it("passes every light-theme pair", () => {
    expect(auditColorPairs(lightPairs)).toEqual([]);
  });

  it("passes every dark-theme pair", () => {
    expect(auditColorPairs(darkPairs)).toEqual([]);
  });

  it("keeps the previous failures below AA (regression guard)", () => {
    const before = auditColorPairs([
      { name: "old muted", foreground: "#929295", background: "#f6f6f7" },
      {
        name: "old emerald button",
        foreground: "#ffffff",
        background: "#10b981",
      },
      { name: "old dark muted", foreground: "#6a6a71", background: "#1b1b1f" },
      { name: "old amber text", foreground: "#f59e0b", background: "#ffffff" },
    ]);
    expect(before).toHaveLength(4);
  });
});

describe("Task 3.3.3 — source guard", () => {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const THEME = join(ROOT, ".vitepress/theme");

  function collect(): Array<{ path: string; source: string }> {
    const files: Array<{ path: string; source: string }> = [];
    const visit = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const absolute = join(dir, entry);
        if (statSync(absolute).isDirectory()) visit(absolute);
        else if (/\.(vue|css)$/.test(entry)) {
          files.push({
            path: relative(ROOT, absolute).replace(/\\/g, "/"),
            source: readFileSync(absolute, "utf8"),
          });
        }
      }
    };
    visit(THEME);
    return files;
  }

  it("finds a forbidden colour in a synthetic source but ignores neutrals", () => {
    expect(findForbiddenTextColors(".x { color: #10b981; }")).toEqual([
      "#10b981",
    ]);
    expect(
      findForbiddenTextColors(
        ".x { color: #fff; border-color: #ef4444; background: #f59e0b; }"
      )
    ).toEqual([]);
  });

  it("exposes a frozen denylist of the colours that were failing", () => {
    expect(Object.isFrozen(FORBIDDEN_TEXT_COLORS)).toBe(true);
    expect(FORBIDDEN_TEXT_COLORS).toContain("#10b981");
    expect(FORBIDDEN_TEXT_COLORS).toContain("#929295");
  });

  it("has no hardcoded low-contrast text colour left in the theme", () => {
    const offenders = collect().flatMap((file) =>
      findForbiddenTextColors(file.source).map((color) => ({
        file: file.path,
        color,
      }))
    );
    expect(offenders).toEqual([]);
  });

  it("defines the AA token palette in both themes", () => {
    const css = readFileSync(join(THEME, "custom.css"), "utf8");
    for (const token of [
      "--sdm-text-success",
      "--sdm-text-warning",
      "--sdm-text-danger",
      "--sdm-text-info",
      "--sdm-text-sky",
      "--sdm-text-violet",
      "--sdm-brand-solid",
      "--vp-c-bg-mute",
    ]) {
      expect(css).toContain(`${token}:`);
      // once in :root and once in .dark
      expect(
        css.match(new RegExp(`${token}\\s*:`, "g"))?.length
      ).toBeGreaterThanOrEqual(2);
    }
  });
});
