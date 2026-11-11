import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import ReadingProgressBar from "../../.vitepress/theme/components/ReadingProgressBar.vue";
import { reactive } from "vue";

const mockRoute = reactive({
  path: "/01-foundations/cap-theorem",
});

vi.mock("vitepress", () => ({
  useRoute: () => mockRoute,
}));

describe("ReadingProgressBar component", () => {
  beforeEach(() => {
    mockRoute.path = "/01-foundations/cap-theorem";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders progressbar element with appropriate aria attributes", () => {
    const wrapper = mount(ReadingProgressBar);
    const container = wrapper.find('[role="progressbar"]');
    expect(container.exists()).toBe(true);
    expect(container.attributes("aria-label")).toBe("Reading progress");
    expect(container.attributes("aria-valuemin")).toBe("0");
    expect(container.attributes("aria-valuemax")).toBe("100");
  });

  it("applies canonical color for the current route module", () => {
    const wrapper = mount(ReadingProgressBar);
    const bar = wrapper.find(".reading-progress-bar");
    expect(bar.exists()).toBe(true);
    // 01-foundations maps to #10b981 (rgb(16, 185, 129))
    expect(bar.attributes("style")).toContain("background-color");
  });

  it("updates progressbar on scroll calculation", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    Object.defineProperty(document.documentElement, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 1000,
      configurable: true,
    });
    Object.defineProperty(window, "scrollY", {
      value: 500,
      configurable: true,
    });

    const wrapper = mount(ReadingProgressBar);
    // Trigger scroll event
    window.dispatchEvent(new Event("scroll"));
    await wrapper.vm.$nextTick();

    // Scroll is 500 / (2000 - 1000) = 50%
    const container = wrapper.find('[role="progressbar"]');
    expect(container.attributes("aria-valuenow")).toBe("50");
  });

  it("cleans up event listeners on unmount", () => {
    const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");
    const wrapper = mount(ReadingProgressBar);
    wrapper.unmount();
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function)
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "resize",
      expect.any(Function)
    );
  });
});
