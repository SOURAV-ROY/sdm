/**
 * Task 4.1.7 — Mermaid chunk loaded only when the first `.mermaid` block
 * enters the viewport.
 *
 * Covers the shared lazy loader (single import, single observer on the first
 * block), the placeholder -> renderer swap, build wiring (no withMermaid() /
 * static app-entry import), and the generated HTML (no Mermaid module preload).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { FakeRenderer } = vi.hoisted(() => ({
  FakeRenderer: {
    name: "FakeMermaid",
    template: '<div class="mermaid"><svg></svg></div>',
  },
}));

vi.mock("vitepress-plugin-mermaid/Mermaid.vue", () => ({
  default: FakeRenderer,
}));

import {
  MERMAID_BLOCK_SELECTOR,
  MERMAID_ROOT_MARGIN,
  armMermaidLoader,
  createLazyMermaid,
  firstMermaidBlock,
  loadMermaidComponent,
  mermaidComponent,
  resetMermaidLoaderForTests,
} from "../../.vitepress/theme/composables/useMermaidLazy";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = join(ROOT, ".vitepress/dist");

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  disconnected = false;
  observed: Element[] = [];
  constructor(
    private callback: IntersectionObserverCallback,
    public options?: IntersectionObserverInit
  ) {
    FakeIntersectionObserver.instances.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  show(visible = true) {
    if (this.disconnected) return;
    const entry = {
      isIntersecting: visible,
      target: this.observed[0],
    } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

beforeEach(() => {
  resetMermaidLoaderForTests();
  FakeIntersectionObserver.instances = [];
  document.body.innerHTML = "";
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetMermaidLoaderForTests();
});

const addBlocks = (count: number) => {
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "mermaid";
    el.dataset.index = String(i);
    document.body.appendChild(el);
  }
  return [...document.querySelectorAll<HTMLElement>(MERMAID_BLOCK_SELECTOR)];
};

describe("useMermaidLazy — pure helpers", () => {
  it("exposes the stable selector and 300px preload margin", () => {
    expect(MERMAID_BLOCK_SELECTOR).toBe(".mermaid");
    expect(MERMAID_ROOT_MARGIN).toBe("300px");
  });

  it("finds the first Mermaid block in document order", () => {
    expect(firstMermaidBlock(document)).toBeNull();
    const blocks = addBlocks(3);
    expect(firstMermaidBlock(document)).toBe(blocks[0]);
    expect(firstMermaidBlock(document.body)).toBe(blocks[0]);
  });
});

describe("useMermaidLazy — loader gating", () => {
  it("does not import the chunk until the first block intersects", async () => {
    addBlocks(2);
    const dispose = armMermaidLoader(document);

    expect(FakeIntersectionObserver.instances).toHaveLength(1);
    expect(FakeIntersectionObserver.instances[0].options?.rootMargin).toBe(
      "300px"
    );
    expect(FakeIntersectionObserver.instances[0].observed).toEqual([
      document.querySelector(".mermaid"),
    ]);
    expect(mermaidComponent.value).toBeNull();

    FakeIntersectionObserver.instances[0].show(false);
    await flushPromises();
    expect(mermaidComponent.value).toBeNull();

    FakeIntersectionObserver.instances[0].show(true);
    await flushPromises();
    expect(mermaidComponent.value).toBe(FakeRenderer);
    expect(FakeIntersectionObserver.instances[0].disconnected).toBe(true);
    dispose();
  });

  it("never creates an observer or imports on a page without diagrams", () => {
    expect(armMermaidLoader(document)()).toBeUndefined();
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
    expect(mermaidComponent.value).toBeNull();
  });

  it("falls back to an immediate load when IntersectionObserver is absent", async () => {
    addBlocks(1);
    vi.stubGlobal("IntersectionObserver", undefined);
    armMermaidLoader(document);
    await flushPromises();
    expect(mermaidComponent.value).toBe(FakeRenderer);
  });

  it("caches the import across repeated loader calls", async () => {
    const first = loadMermaidComponent();
    const second = loadMermaidComponent();
    expect(second).toBe(first); // same promise -> one dynamic import()
    expect(await first).toBe(FakeRenderer);
    expect(mermaidComponent.value).toBe(FakeRenderer);
  });
});

describe("useMermaidLazy — placeholder component", () => {
  it("renders a .mermaid placeholder until the chunk resolves", async () => {
    addBlocks(1);
    const Lazy = createLazyMermaid();
    const wrapper = mount(Lazy, { attrs: { id: "mermaid-7", graph: "abc" } });

    const placeholder = wrapper.find('[data-sdm-lazy="Mermaid"]');
    expect(placeholder.exists()).toBe(true);
    expect(placeholder.classes()).toContain("mermaid");
    expect(placeholder.classes()).toContain("sdm-lazy--mermaid");
    expect(placeholder.attributes("aria-busy")).toBe("true");
    expect(mermaidComponent.value).toBeNull();

    armMermaidLoader(document);
    FakeIntersectionObserver.instances[0].show();
    await flushPromises();

    expect(wrapper.find("svg").exists()).toBe(true);
    expect(wrapper.find('[data-sdm-lazy="Mermaid"]').exists()).toBe(false);
  });

  it("upgrades every diagram from the single shared load", async () => {
    addBlocks(3);
    const Lazy = createLazyMermaid();
    const wrappers = [mount(Lazy), mount(Lazy), mount(Lazy)];
    expect(wrappers.every((w) => w.find(".mermaid").exists())).toBe(true);

    armMermaidLoader(document);
    expect(FakeIntersectionObserver.instances).toHaveLength(1);
    FakeIntersectionObserver.instances[0].show();
    await flushPromises();

    expect(wrappers.every((w) => w.find("svg").exists())).toBe(true);
  });
});

describe("Task 4.1.7 — build wiring", () => {
  const config = readFileSync(join(ROOT, ".vitepress/config.ts"), "utf8");
  const index = readFileSync(join(ROOT, ".vitepress/theme/index.ts"), "utf8");
  const composable = readFileSync(
    join(ROOT, ".vitepress/theme/composables/useMermaidLazy.ts"),
    "utf8"
  );

  it("keeps the fence rule but drops withMermaid()'s static app import", () => {
    expect(config).toContain("MermaidMarkdown(md");
    expect(config).toContain("createMermaidVirtualConfigPlugin()");
    expect(config).not.toContain("withMermaid(");
    expect(config).not.toContain("mermaid: {");
  });

  it("imports the renderer dynamically from the lazy composable", () => {
    expect(composable).toContain(
      'import("vitepress-plugin-mermaid/Mermaid.vue")'
    );
    expect(index).toContain('app.component("Mermaid", createLazyMermaid())');
    expect(index).toContain("armMermaidLoader(document)");
    expect(index).not.toContain('import("mermaid")');
  });
});

describe.skipIf(!existsSync(DIST))(
  "Task 4.1.7 — generated build output",
  () => {
    it("does not modulepreload any Mermaid chunk on any page", () => {
      const htmlFiles: string[] = [];
      const visit = (dir: string) => {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          if (entry.endsWith(".html")) htmlFiles.push(full);
        }
      };
      visit(DIST);
      expect(htmlFiles.length).toBeGreaterThan(0);

      const offenders: string[] = [];
      for (const file of htmlFiles) {
        const html = readFileSync(file, "utf8");
        const preloads = [
          ...html.matchAll(/rel="modulepreload" href="([^"]+)"/g),
        ]
          .map((m) => m[1])
          .filter((href) => /mermaid|diagram|katex|cytoscape/i.test(href));
        if (preloads.length) {
          offenders.push(`${file}: ${preloads.join(", ")}`);
        }
      }
      expect(offenders).toEqual([]);
    });

    it("still renders accessible Mermaid placeholders for diagram pages", () => {
      const html = readFileSync(
        join(DIST, "01-foundations/authentication-authorization.html"),
        "utf8"
      );
      expect(html).toContain('data-sdm-lazy="Mermaid"');
      expect(html).toContain('class="mermaid');
      expect(html).toContain("sdm-diagram-desc-");
    });
  }
);
