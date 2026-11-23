import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import HeroArchitecture from "../../.vitepress/theme/HeroArchitecture.vue";

const { animateMock } = vi.hoisted(() => ({
  animateMock: vi.fn(),
}));

vi.mock("animejs", () => ({
  animate: animateMock,
}));

function mockIdleScheduling() {
  const callbacks: IdleRequestCallback[] = [];
  vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => {
    callbacks.push(callback);
    return callbacks.length;
  });

  return async () => {
    callbacks
      .splice(0)
      .forEach((callback) =>
        callback({ didTimeout: false, timeRemaining: () => 50 })
      );
    await flushPromises();
  };
}

function mockReducedMotion(initialValue: boolean) {
  let reduced = initialValue;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query.includes("prefers-reduced-motion") && reduced,
        media: query,
        onchange: null,
        addEventListener: (
          _type: string,
          listener: (event: MediaQueryListEvent) => void
        ) => listeners.add(listener),
        removeEventListener: (
          _type: string,
          listener: (event: MediaQueryListEvent) => void
        ) => listeners.delete(listener),
        addListener: (listener: (event: MediaQueryListEvent) => void) =>
          listeners.add(listener),
        removeListener: (listener: (event: MediaQueryListEvent) => void) =>
          listeners.delete(listener),
        dispatchEvent: () => true,
      }) as MediaQueryList
  );

  return (value: boolean) => {
    reduced = value;
    listeners.forEach((listener) => {
      listener({ matches: value } as MediaQueryListEvent);
    });
  };
}

describe("HeroArchitecture", () => {
  const animation = {
    pause: vi.fn(),
    play: vi.fn(),
    revert: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    animateMock.mockReturnValue(animation);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders a semantic system-design diagram instead of a hero image", () => {
    mockReducedMotion(true);
    const wrapper = mount(HeroArchitecture);

    expect(wrapper.find("svg[role='img']").exists()).toBe(true);
    expect(wrapper.find("svg title").text()).toContain("System architecture");
    expect(wrapper.find("svg desc").text()).toContain("API gateway");
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.findAll(".architecture-node")).toHaveLength(6);
  });

  it("animates request packets with Anime.js when motion is allowed", async () => {
    mockReducedMotion(false);
    const flushIdle = mockIdleScheduling();
    const wrapper = mount(HeroArchitecture);
    await flushPromises();

    expect(animateMock).not.toHaveBeenCalled();
    await flushIdle();
    expect(animateMock).toHaveBeenCalledTimes(5);
    expect(animateMock).toHaveBeenCalledWith(
      expect.any(SVGCircleElement),
      expect.objectContaining({
        translateX: 42,
        translateY: 0,
        loop: true,
        alternate: true,
      })
    );
    wrapper.unmount();
    expect(animation.revert).toHaveBeenCalled();
  });

  it("keeps the diagram static for reduced motion and starts only after preference changes", async () => {
    const setReduced = mockReducedMotion(true);
    const flushIdle = mockIdleScheduling();
    const wrapper = mount(HeroArchitecture);
    await flushPromises();
    expect(animateMock).not.toHaveBeenCalled();

    setReduced(false);
    await flushPromises();
    await flushIdle();
    expect(animateMock).toHaveBeenCalledTimes(5);
    wrapper.unmount();
  });

  it("stops motion when reduced motion is enabled and cleans up on unmount", async () => {
    const setReduced = mockReducedMotion(false);
    const flushIdle = mockIdleScheduling();
    const wrapper = mount(HeroArchitecture);
    await flushPromises();
    await flushIdle();
    expect(animateMock).toHaveBeenCalledTimes(5);

    setReduced(true);
    await flushPromises();
    expect(animation.revert).toHaveBeenCalledTimes(5);

    setReduced(false);
    await flushPromises();
    await flushIdle();
    expect(animateMock).toHaveBeenCalledTimes(10);

    wrapper.unmount();
    expect(animation.revert).toHaveBeenCalledTimes(10);
  });
});
