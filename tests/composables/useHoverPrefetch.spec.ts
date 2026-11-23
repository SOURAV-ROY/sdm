import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Task 4.1.8 — the composable is prod-gated, so each test stubs the env and
// re-imports the module to reset its `initialized` / `prefetched` state.
async function loadModule() {
  vi.resetModules();
  return import("../../.vitepress/theme/composables/useHoverPrefetch");
}

function setHashMap(map: Record<string, string>) {
  (
    window as unknown as { __VP_HASH_MAP__?: Record<string, string> }
  ).__VP_HASH_MAP__ = map;
}

function addPagerLink(
  href: string,
  opts: { cls?: string; target?: string; insideFooter?: boolean } = {}
) {
  const footer = document.createElement("div");
  footer.className = "VPDocFooter";
  const a = document.createElement("a");
  a.href = href;
  a.className = opts.cls ?? "pager-link next";
  if (opts.target) a.target = opts.target;
  footer.appendChild(a);
  document.body.appendChild(footer);
  return a;
}

function prefetchLinks() {
  return Array.from(
    document.head.querySelectorAll<HTMLLinkElement>('link[rel="prefetch"]')
  ).map((l) => l.href);
}

describe("useHoverPrefetch (Task 4.1.8)", () => {
  beforeEach(() => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("BASE_URL", "/");
    setHashMap({
      index: "H0",
      "index.md": "H0",
      "01-foundations_readme.md": "R1",
      "01-foundations_networking.md": "N1",
    });
    document.body.innerHTML = "";
    document.head
      .querySelectorAll('link[rel="prefetch"]')
      .forEach((l) => l.remove());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as unknown as { __VP_HASH_MAP__?: unknown }).__VP_HASH_MAP__;
  });

  describe("resolvePageChunk()", () => {
    it("maps a clean URL path to its hashed page chunk", async () => {
      const { resolvePageChunk } = await loadModule();
      expect(resolvePageChunk("/01-foundations/README")).toBe(
        "/assets/01-foundations_README.md.R1.js"
      );
    });

    it("maps the site root to index.md", async () => {
      const { resolvePageChunk } = await loadModule();
      expect(resolvePageChunk("/")).toBe("/assets/index.md.H0.js");
    });

    it("returns null for unknown pages", async () => {
      const { resolvePageChunk } = await loadModule();
      expect(resolvePageChunk("/no/such/page")).toBeNull();
    });
  });

  describe("initHoverPrefetch()", () => {
    it("adds a prefetch link when hovering a next pager link", async () => {
      const { initHoverPrefetch } = await loadModule();
      initHoverPrefetch();
      const a = addPagerLink("/01-foundations/networking");
      a.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      expect(prefetchLinks()).toContain(
        `${window.location.origin}/assets/01-foundations_networking.md.N1.js`
      );
    });

    it("dedupes repeated hovers on the same target", async () => {
      const { initHoverPrefetch } = await loadModule();
      initHoverPrefetch();
      // Unique target: the module-level `prefetched` set survives across
      // tests (window-guarded singleton), so reuse would dedupe to zero.
      const a = addPagerLink("/01-foundations/README");
      a.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      a.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      a.dispatchEvent(new window.Event("focusin", { bubbles: true }));
      expect(prefetchLinks()).toHaveLength(1);
    });

    it("ignores links outside the doc footer pager", async () => {
      const { initHoverPrefetch } = await loadModule();
      initHoverPrefetch();
      const a = addPagerLink("/01-foundations/networking", {
        cls: "VPLink",
        insideFooter: false,
      });
      document.body.appendChild(a);
      a.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      expect(prefetchLinks()).toHaveLength(0);
    });

    it("ignores external and _blank links", async () => {
      const { initHoverPrefetch } = await loadModule();
      initHoverPrefetch();
      const ext = addPagerLink("https://example.com/x");
      const blank = addPagerLink("/01-foundations/networking", {
        target: "_blank",
      });
      ext.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      blank.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      expect(prefetchLinks()).toHaveLength(0);
    });

    it("is a no-op outside production builds", async () => {
      // import.meta.env values are strings under stubEnv — "" is falsy
      vi.stubEnv("PROD", false);
      const { initHoverPrefetch } = await loadModule();
      initHoverPrefetch();
      const a = addPagerLink("/01-foundations/networking");
      a.dispatchEvent(new window.Event("pointerover", { bubbles: true }));
      expect(prefetchLinks()).toHaveLength(0);
    });
  });
});
