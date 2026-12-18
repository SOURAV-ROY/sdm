import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  initDiagramThemeTransition,
  DIAGRAM_FADE_CLASS,
  DIAGRAM_FADE_HOLD_MS,
} from "../../.vitepress/theme/composables/useDiagramThemeTransition";

describe("useDiagramThemeTransition composable", () => {
  const originalMatchMedia = window.matchMedia;

  const addDiagram = (className = "mermaid") => {
    const el = document.createElement("div");
    el.className = className;
    document.body.appendChild(el);
    return el;
  };

  beforeEach(() => {
    document.documentElement.className = "";
    document.documentElement.classList.remove("dark");
    document.body.innerHTML = "";
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    document.documentElement.className = "";
    document.body.innerHTML = "";
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it("fades all .mermaid elements when dark mode toggles on", async () => {
    const d1 = addDiagram();
    const d2 = addDiagram("mermaid other");
    addDiagram("not-mermaid"); // should be ignored

    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 50,
    });

    document.documentElement.classList.add("dark");
    await new Promise((r) => setTimeout(r, 15));

    expect(d1.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);
    expect(d2.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);
    expect(
      document.body
        .querySelector(".not-mermaid")!
        .classList.contains(DIAGRAM_FADE_CLASS)
    ).toBe(false);

    await new Promise((r) => setTimeout(r, 70));
    expect(d1.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);
    expect(d2.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);

    cleanup();
  });

  it("fades diagrams when dark mode toggles off", async () => {
    document.documentElement.classList.add("dark");
    const d = addDiagram();

    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 50,
    });

    document.documentElement.classList.remove("dark");
    await new Promise((r) => setTimeout(r, 15));

    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);
    cleanup();
  });

  it("does not fade on unrelated class changes", async () => {
    const d = addDiagram();
    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 50,
    });

    document.documentElement.classList.add("sidebar-open");
    await new Promise((r) => setTimeout(r, 15));

    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);
    cleanup();
  });

  it("re-fades on repeated toggles and resets the hold timer", async () => {
    const d = addDiagram();
    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 80,
    });

    document.documentElement.classList.add("dark");
    await new Promise((r) => setTimeout(r, 15));
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);

    // Toggle back before the hold expires — timer must restart
    document.documentElement.classList.remove("dark");
    await new Promise((r) => setTimeout(r, 15));
    await new Promise((r) => setTimeout(r, 50)); // 65ms total > would have expired at 80? still within new window
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);

    await new Promise((r) => setTimeout(r, 50));
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);
    cleanup();
  });

  it("respects prefers-reduced-motion and never fades", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion: reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const d = addDiagram();
    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 50,
    });

    document.documentElement.classList.add("dark");
    await new Promise((r) => setTimeout(r, 15));

    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);
    cleanup();
  });

  it("cleanup removes fade classes and stops observing", async () => {
    const d = addDiagram();
    const cleanup = initDiagramThemeTransition(document.documentElement, {
      fadeHoldMs: 500,
    });

    document.documentElement.classList.add("dark");
    await new Promise((r) => setTimeout(r, 15));
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(true);

    cleanup();
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);

    document.documentElement.classList.remove("dark");
    await new Promise((r) => setTimeout(r, 15));
    expect(d.classList.contains(DIAGRAM_FADE_CLASS)).toBe(false);
  });

  it("uses the default hold duration", () => {
    expect(DIAGRAM_FADE_HOLD_MS).toBeGreaterThan(0);
  });

  it("custom.css keeps mermaid's temporary render node out of flow", () => {
    // Mermaid v11 appends <div id="dmermaid-N"> to <body> while rendering;
    // without this rule its height extends the document and the page
    // appears to auto-scroll on theme switches.
    const css = readFileSync(
      path.resolve(__dirname, "../../.vitepress/theme/custom.css"),
      "utf8"
    );
    expect(css).toMatch(/\[id\^="dmermaid-"\][\s\S]*?position:\s*fixed/);
    expect(css).toMatch(/\[id\^="dmermaid-"\][\s\S]*?visibility:\s*hidden/);
  });

  describe("height freezing", () => {
    const addRenderedDiagram = (height = 120) => {
      const el = document.createElement("div");
      el.className = "mermaid";
      el.innerHTML = "<svg></svg>";
      el.getBoundingClientRect = () => ({ height }) as DOMRect;
      document.body.appendChild(el);
      return el;
    };

    it("freezes rendered diagram heights and releases once SVGs return", async () => {
      const d = addRenderedDiagram(120);
      const cleanup = initDiagramThemeTransition(document.documentElement, {
        fadeHoldMs: 50,
      });

      document.documentElement.classList.add("dark");
      await new Promise((r) => setTimeout(r, 15));

      expect(d.style.height).toBe("120px");
      expect(d.style.overflow).toBe("hidden");

      // Simulate Mermaid.vue clearing the SVG mid re-render
      d.innerHTML = "";
      await new Promise((r) => setTimeout(r, 150));
      expect(d.style.height).toBe("120px"); // still frozen while SVG absent

      d.innerHTML = "<svg></svg>";
      await new Promise((r) => setTimeout(r, 200));
      expect(d.style.height).toBe(""); // released after SVG restored
      expect(d.style.overflow).toBe("");

      cleanup();
    });

    it("does not freeze lazy placeholders or zero-height elements", async () => {
      const lazy = document.createElement("div");
      lazy.className = "mermaid sdm-lazy";
      lazy.innerHTML = "<svg></svg>";
      lazy.getBoundingClientRect = () => ({ height: 300 }) as DOMRect;
      document.body.appendChild(lazy);

      const cleanup = initDiagramThemeTransition(document.documentElement, {
        fadeHoldMs: 50,
      });

      document.documentElement.classList.add("dark");
      await new Promise((r) => setTimeout(r, 15));

      expect(lazy.style.height).toBe("");
      expect(lazy.style.overflow).toBe("");
      cleanup();
    });

    it("cleanup restores frozen heights immediately", async () => {
      const d = addRenderedDiagram(200);
      d.innerHTML = ""; // SVG gone → height stays frozen
      const cleanup = initDiagramThemeTransition(document.documentElement, {
        fadeHoldMs: 500,
      });

      document.documentElement.classList.add("dark");
      await new Promise((r) => setTimeout(r, 15));
      expect(d.style.height).toBe("200px");

      cleanup();
      expect(d.style.height).toBe("");
      expect(d.style.overflow).toBe("");
    });
  });
});
