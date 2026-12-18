import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import DifficultyFilter from "../../.vitepress/theme/components/DifficultyFilter.vue";

describe("<DifficultyFilter /> Component (Task 3.1.5)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
  });

  it("renders all 4 difficulty filter buttons", () => {
    const wrapper = mount(DifficultyFilter);

    const buttons = wrapper.findAll(".sdm-difficulty-filter__btn");
    expect(buttons.length).toBe(4);

    expect(wrapper.find(".btn--all").text()).toContain("All");
    expect(wrapper.find(".btn--beginner").text()).toContain("Beginner");
    expect(wrapper.find(".btn--intermediate").text()).toContain("Intermediate");
    expect(wrapper.find(".btn--advanced").text()).toContain("Advanced");
  });

  it("has accessible radiogroup attributes", () => {
    const wrapper = mount(DifficultyFilter);

    const group = wrapper.find('[role="radiogroup"]');
    expect(group.exists()).toBe(true);

    const allBtn = wrapper.find(".btn--all");
    expect(allBtn.attributes("role")).toBe("radio");
    expect(allBtn.attributes("aria-checked")).toBe("true");

    const begBtn = wrapper.find(".btn--beginner");
    expect(begBtn.attributes("aria-checked")).toBe("false");
  });

  it("switches filter on click and emits update events", async () => {
    const wrapper = mount(DifficultyFilter);

    const begBtn = wrapper.find(".btn--beginner");
    await begBtn.trigger("click");

    expect(wrapper.vm.currentFilter).toBe("beginner");
    expect(begBtn.classes()).toContain("is-active");
    expect(begBtn.attributes("aria-checked")).toBe("true");

    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["beginner"]);
    expect(wrapper.emitted("change")?.[0]).toEqual(["beginner"]);
  });

  it("shows reset button when filter is not 'all', and resets on click", async () => {
    const wrapper = mount(DifficultyFilter);

    expect(wrapper.find(".sdm-difficulty-filter__reset").exists()).toBe(false);

    // Click advanced
    await wrapper.find(".btn--advanced").trigger("click");
    expect(wrapper.find(".sdm-difficulty-filter__reset").exists()).toBe(true);

    // Click reset
    await wrapper.find(".sdm-difficulty-filter__reset").trigger("click");
    expect(wrapper.vm.currentFilter).toBe("all");
    expect(wrapper.find(".btn--all").classes()).toContain("is-active");
    expect(wrapper.find(".sdm-difficulty-filter__reset").exists()).toBe(false);
  });

  it("displays chapter counter and filter keyword without 'chapters' word", async () => {
    const wrapper = mount(DifficultyFilter);

    (wrapper.vm as any).stats = { total: 120, visible: 45 };
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-difficulty-filter__count").text()).toBe("45/120");
    expect(wrapper.find(".sdm-difficulty-filter__status-label").text()).toBe(
      "All"
    );
    expect(
      wrapper.find(".sdm-difficulty-filter__status-label").text()
    ).not.toContain("chapters");

    // Click beginner
    await wrapper.find(".btn--beginner").trigger("click");
    expect(wrapper.find(".sdm-difficulty-filter__status-label").text()).toBe(
      "Beginner"
    );
    expect(
      wrapper.find(".sdm-difficulty-filter__status-label").text()
    ).not.toContain("chapters");

    // Click intermediate
    await wrapper.find(".btn--intermediate").trigger("click");
    expect(wrapper.find(".sdm-difficulty-filter__status-label").text()).toBe(
      "Intermediate"
    );
    expect(
      wrapper.find(".sdm-difficulty-filter__status-label").text()
    ).not.toContain("chapters");

    // Click advanced
    await wrapper.find(".btn--advanced").trigger("click");
    expect(wrapper.find(".sdm-difficulty-filter__status-label").text()).toBe(
      "Advanced"
    );
    expect(
      wrapper.find(".sdm-difficulty-filter__status-label").text()
    ).not.toContain("chapters");

    // Click reset to return to All
    await wrapper.find(".sdm-difficulty-filter__reset").trigger("click");
    expect(wrapper.find(".sdm-difficulty-filter__status-label").text()).toBe(
      "All"
    );
    expect(
      wrapper.find(".sdm-difficulty-filter__status-label").text()
    ).not.toContain("chapters");
  });
});
