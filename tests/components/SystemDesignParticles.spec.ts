import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { reactive } from "vue";
import SystemDesignParticles from "../../.vitepress/theme/SystemDesignParticles.vue";
import { auditDiagramLabels } from "../../.vitepress/theme/composables/useDiagramA11y";

const mockFrontmatter = reactive<{ value: { layout?: string } }>({
  value: { layout: "home" },
});

vi.mock("vitepress", () => ({
  useData: () => ({ frontmatter: mockFrontmatter }),
}));

/** Run with `reduced = true` to emulate prefers-reduced-motion: reduce. */
function mockReducedMotion(reduced: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return reduced && query.includes("prefers-reduced-motion");
    },
    media: query,
    onchange: null,
    addEventListener: (
      _: string,
      listener: (e: { matches: boolean }) => void
    ) => listeners.add(listener),
    removeEventListener: (
      _: string,
      listener: (e: { matches: boolean }) => void
    ) => listeners.delete(listener),
    addListener: (listener: (e: { matches: boolean }) => void) =>
      listeners.add(listener),
    removeListener: (listener: (e: { matches: boolean }) => void) =>
      listeners.delete(listener),
    dispatchEvent: () => true,
  }));
}

function mockCanvasAndFrame() {
  const frames: FrameRequestCallback[] = [];
  let executed = 0;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    frames.push(cb);
    // Execute a bounded number of frames so draw() actually runs, but the
    // infinite loop cannot outlive the test.
    if (executed++ < 3) queueMicrotask(() => cb(0));
    return frames.length;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

  // requestIdleCallback runs synchronously so the setup frame is scheduled
  // within a microtask instead of a 200 ms timer.
  Object.defineProperty(window, "requestIdleCallback", {
    configurable: true,
    value: (cb: () => void) => cb(),
  });

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 800,
    height: 400,
    top: 0,
    left: 0,
    right: 800,
    bottom: 400,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);

  const noop = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    scale: noop,
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    arc: noop,
    fill: noop,
    setLineDash: noop,
    roundRect: noop,
    fillText: noop,
  } as unknown as CanvasRenderingContext2D);

  return frames;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("SystemDesignParticles — reduced motion", () => {
  beforeEach(() => {
    mockFrontmatter.value.layout = "home";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "requestIdleCallback");
  });

  it("renders an active canvas container on the home page", async () => {
    mockReducedMotion(true);
    mockCanvasAndFrame();
    const wrapper = mount(SystemDesignParticles);

    expect(wrapper.find(".system-particles-container").exists()).toBe(true);
    expect(wrapper.find(".particles-active").exists()).toBe(true);
    await flush();
    wrapper.unmount();
  });

  it("gives the topology canvas a name and hidden description", async () => {
    mockReducedMotion(true);
    mockCanvasAndFrame();
    const wrapper = mount(SystemDesignParticles);
    await flush();

    const canvas = wrapper.find("canvas");
    expect(canvas.attributes("role")).toBe("img");
    const id = canvas.attributes("aria-describedby");
    expect(id).toBeTruthy();
    expect(wrapper.find(`[id="${id}"]`).text()).toContain("topology");
    expect(auditDiagramLabels(wrapper.element)).toEqual([]);
    wrapper.unmount();
  });

  it("reduced motion: renders one static frame and never loops", async () => {
    mockReducedMotion(true);
    const frames = mockCanvasAndFrame();
    const wrapper = mount(SystemDesignParticles);
    await flush();

    // Only the initial setup rAF is scheduled; draw() does not schedule a
    // follow-up frame because isReduced.value is true.
    expect(frames.length).toBe(1);
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("normal motion: keeps the RAF loop running", async () => {
    mockReducedMotion(false);
    const frames = mockCanvasAndFrame();
    const wrapper = mount(SystemDesignParticles);
    await flush();

    // Setup frame + at least one follow-up frame from draw().
    expect(frames.length).toBeGreaterThan(1);
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(frames.length);
    wrapper.unmount();
  });
});
