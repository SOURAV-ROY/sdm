import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLazyComponent,
  observeOnce,
} from "../../.vitepress/theme/composables/useLazyOnVisible";

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  disconnected = false;
  constructor(
    private callback: IntersectionObserverCallback,
    public options?: IntersectionObserverInit
  ) {
    FakeIntersectionObserver.instances.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  show(visible = true) {
    if (this.disconnected) return;
    this.callback(
      [{ isIntersecting: visible } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
}

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useLazyOnVisible — observeOnce", () => {
  it("calls back once when the element intersects", () => {
    const target = document.createElement("div");
    const onVisible = vi.fn();
    observeOnce(target, onVisible, "100px");

    expect(FakeIntersectionObserver.instances).toHaveLength(1);
    expect(FakeIntersectionObserver.instances[0].options?.rootMargin).toBe(
      "100px"
    );
    FakeIntersectionObserver.instances[0].show();
    expect(onVisible).toHaveBeenCalledTimes(1);
    expect(FakeIntersectionObserver.instances[0].disconnected).toBe(true);
  });

  it("uses default rootMargin 200px", () => {
    observeOnce(document.createElement("div"), vi.fn());
    expect(FakeIntersectionObserver.instances[0].options?.rootMargin).toBe(
      "200px"
    );
  });

  it("ignores non-intersecting entries", () => {
    const onVisible = vi.fn();
    observeOnce(document.createElement("div"), onVisible);
    FakeIntersectionObserver.instances[0].show(false);
    expect(onVisible).not.toHaveBeenCalled();
  });

  it("calls back only once even on multiple intersections", () => {
    const onVisible = vi.fn();
    observeOnce(document.createElement("div"), onVisible);
    const inst = FakeIntersectionObserver.instances[0];
    inst.show();
    inst.show();
    expect(onVisible).toHaveBeenCalledTimes(1);
  });

  it("loads immediately when IntersectionObserver is unavailable", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const onVisible = vi.fn();
    const dispose = observeOnce(document.createElement("div"), onVisible);
    expect(onVisible).toHaveBeenCalledTimes(1);
    expect(dispose()).toBeUndefined();
  });
});

describe("useLazyOnVisible — createLazyComponent", () => {
  it("renders a placeholder and only imports when visible", async () => {
    const loader = vi.fn().mockResolvedValue({
      name: "FakeViz",
      template: '<div class="loaded">Loaded</div>',
    });
    const Lazy = createLazyComponent(loader, {
      name: "Demo",
      minHeight: "200px",
    });
    const wrapper = mount(Lazy);

    expect(wrapper.find('[data-sdm-lazy="Demo"]').exists()).toBe(true);
    expect(wrapper.find('[data-sdm-lazy="Demo"]').attributes("aria-busy")).toBe(
      "true"
    );
    expect(loader).not.toHaveBeenCalled();

    FakeIntersectionObserver.instances[0].show();
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(wrapper.find(".loaded").exists()).toBe(true);
    expect(wrapper.find('[data-sdm-lazy="Demo"]').exists()).toBe(false);
  });

  it("forwards attrs to the real component once loaded", async () => {
    const loader = vi.fn().mockResolvedValue({
      name: "FakeViz",
      props: ["data-viz"],
      template: '<div class="loaded">{{ dataViz }}</div>',
    });
    const Lazy = createLazyComponent(loader, { name: "Attrs" });
    const wrapper = mount(Lazy, { attrs: { "data-viz": "demo" } });
    FakeIntersectionObserver.instances[0].show();
    await flushPromises();
    expect(wrapper.find(".loaded").text()).toBe("demo");
  });

  it("unwraps a dynamic import() module namespace", async () => {
    const loader = vi.fn().mockResolvedValue({
      default: { template: '<div class="loaded">from module</div>' },
    });
    const Lazy = createLazyComponent(loader, { name: "Module" });
    const wrapper = mount(Lazy);
    FakeIntersectionObserver.instances[0].show();
    await flushPromises();
    expect(wrapper.find(".loaded").text()).toBe("from module");
  });

  it("disconnects its observer on unmount", () => {
    const Lazy = createLazyComponent(vi.fn(), { name: "Unmount" });
    const wrapper = mount(Lazy);
    const observer = FakeIntersectionObserver.instances[0];
    wrapper.unmount();
    expect(observer.disconnected).toBe(true);
  });

  it("applies placeholderClass to the placeholder", () => {
    const Lazy = createLazyComponent(vi.fn(), {
      name: "Cls",
      placeholderClass: "my-placeholder",
    });
    const wrapper = mount(Lazy);
    expect(wrapper.find(".my-placeholder").exists()).toBe(true);
  });

  it("loads only once when triggered multiple times", async () => {
    const loader = vi.fn().mockResolvedValue({
      template: '<div class="loaded">once</div>',
    });
    const Lazy = createLazyComponent(loader, { name: "Once" });
    const wrapper = mount(Lazy);
    const inst = FakeIntersectionObserver.instances[0];
    inst.show();
    inst.show();
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(wrapper.find(".loaded").exists()).toBe(true);
  });

  it("loads immediately when IntersectionObserver is unavailable", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const loader = vi.fn().mockResolvedValue({
      template: '<div class="loaded">fallback</div>',
    });
    const Lazy = createLazyComponent(loader, { name: "Fallback" });
    const wrapper = mount(Lazy);
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(wrapper.find(".loaded").exists()).toBe(true);
  });
});

describe("Task 4.1.4 — wiring", () => {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const index = readFileSync(join(ROOT, ".vitepress/theme/index.ts"), "utf8");

  it("registers all 11 visualizers as lazy components", () => {
    for (const name of [
      "CAP",
      "CDN",
      "ConsistentHashRing",
      "LoadBalancer",
      "MQ",
      "Raft",
      "RateLimiter",
      "Replication",
      "Sharding",
      "BloomFilter",
      "CacheSim",
    ]) {
      expect(index).toMatch(new RegExp(`lazyViz\\(\\s*"${name}"`));
    }
    expect(index).toContain("createLazyComponent");
  });

  it("gates the Mermaid renderer behind an intersection observer", () => {
    // Task 4.1.7 moved the chunk import into useMermaidLazy.ts so the engine
    // is no longer a static dependency of the app entry (no modulepreload).
    expect(index).toContain("initMermaidOnIntersection");
    expect(index).toContain("armMermaidLoader(document)");
    expect(index).toContain('app.component("Mermaid", createLazyMermaid())');
    expect(index).not.toContain('import("mermaid")');
    expect(index).not.toContain("MermaidRenderer.vue");
  });

  it("does not eagerly import any visualizer at the top level", () => {
    for (const name of [
      "CAP",
      "CDN",
      "ConsistentHashRing",
      "LoadBalancer",
      "MQ",
      "Raft",
      "RateLimiter",
      "Replication",
      "Sharding",
      "BloomFilter",
      "CacheSim",
    ]) {
      expect(index).not.toMatch(new RegExp(`import\\s+${name}\\s+from`));
    }
  });
});
