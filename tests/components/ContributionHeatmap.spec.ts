import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import ContributionHeatmap from "../../.vitepress/theme/components/ContributionHeatmap.vue";
import { HEATMAP_CHANGED_EVENT } from "../../.vitepress/theme/composables/useHeatmap";

let wrapper: VueWrapper | undefined;

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useFakeTimers();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  localStorage.clear();
  vi.useRealTimers();
});

describe("<ContributionHeatmap /> Component (Task 3.2.5)", () => {
  it("starts with an opt-in button and no grid", () => {
    wrapper = mount(ContributionHeatmap);
    expect(wrapper.find(".sdm-heatmap__enable").exists()).toBe(true);
    expect(wrapper.find(".sdm-heatmap__grid").exists()).toBe(false);
  });

  it("renders 90 cells and stats after opt-in", async () => {
    wrapper = mount(ContributionHeatmap);
    await wrapper.find(".sdm-heatmap__enable").trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-heatmap__grid").exists()).toBe(true);
    expect(
      wrapper.findAll(".sdm-heatmap__cells .sdm-heatmap__cell")
    ).toHaveLength(90);
    expect(wrapper.text()).toContain("contributions");
    expect(wrapper.text()).toContain("active days");
    expect(localStorage.getItem("sdm:heatmap:enabled")).toBe("true");
  });

  it("shows contribution cells for seeded activity", async () => {
    const recent = Date.now();
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 10,
        awards: {
          a: { id: "page:a", source: "page", amount: 10, awardedAt: recent },
        },
      })
    );
    wrapper = mount(ContributionHeatmap);
    await wrapper.find(".sdm-heatmap__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const active = wrapper.findAll(
      ".sdm-heatmap__cell--1, .sdm-heatmap__cell--2, .sdm-heatmap__cell--3, .sdm-heatmap__cell--4"
    );
    expect(active.length).toBeGreaterThan(0);
    expect(wrapper.text()).toContain("1 contributions");
  });

  it("has an accessible grid label and per-cell tooltips", async () => {
    wrapper = mount(ContributionHeatmap);
    await wrapper.find(".sdm-heatmap__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const grid = wrapper.find(".sdm-heatmap__grid");
    expect(grid.attributes("role")).toBe("img");
    expect(grid.attributes("aria-label")).toContain("Contribution heatmap");
    expect(
      wrapper.find(".sdm-heatmap__cells .sdm-heatmap__cell").attributes("title")
    ).toContain("2026-");
  });

  it("announces enablement in a live region", async () => {
    wrapper = mount(ContributionHeatmap);
    window.dispatchEvent(
      new CustomEvent(HEATMAP_CHANGED_EVENT, { detail: { enabled: true } })
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-heatmap__status").text()).toContain(
      "Heatmap enabled"
    );
    expect(wrapper.find(".sdm-heatmap__status").attributes("aria-live")).toBe(
      "polite"
    );

    vi.advanceTimersByTime(2000);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-heatmap__status").text()).toBe("");
  });

  it("disables back to the opt-in button", async () => {
    wrapper = mount(ContributionHeatmap);
    await wrapper.find(".sdm-heatmap__enable").trigger("click");
    await wrapper.find(".sdm-heatmap__disable").trigger("click");
    expect(wrapper.find(".sdm-heatmap__enable").exists()).toBe(true);
    expect(localStorage.getItem("sdm:heatmap:enabled")).toBe("false");
  });

  it("cleans up its listener on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    wrapper = mount(ContributionHeatmap);
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(
      HEATMAP_CHANGED_EVENT,
      expect.any(Function)
    );
    wrapper = undefined;
  });

  it("mounts safely without a VitePress app context", () => {
    expect(() => mount(ContributionHeatmap)).not.toThrow();
  });
});
