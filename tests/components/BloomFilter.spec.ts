import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import BloomFilter from "../../.vitepress/theme/components/viz/BloomFilter.vue";

describe("BloomFilter component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(BloomFilter);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Bloom Filter");
  });

  it("renders mode tabs and defaults to Bloom Filter view", () => {
    const wrapper = mount(BloomFilter);
    const tabs = wrapper.findAll(".mode-tab");
    expect(tabs.length).toBe(3);

    expect(wrapper.find(".bloom-container").exists()).toBe(true);
    expect(wrapper.find(".bit-grid").exists()).toBe(true);
  });

  it("adds and queries items in Bloom Filter mode", async () => {
    const wrapper = mount(BloomFilter);
    const addInput = wrapper.find("input#bf-add-input");
    await addInput.setValue("test_item_99");

    const addBtn = wrapper.find("button.btn-add");
    await addBtn.trigger("click");

    const queryInput = wrapper.find("input#bf-query-input");
    await queryInput.setValue("test_item_99");

    const queryBtn = wrapper.find("button.btn-query");
    await queryBtn.trigger("click");

    expect(wrapper.find(".verdict-banner").exists()).toBe(true);
    expect(wrapper.find(".verdict-title").text()).toContain("Possibly in Set");
  });

  it("switches to Count-Min Sketch mode and estimates event frequency", async () => {
    const wrapper = mount(BloomFilter);
    const cmsTab = wrapper
      .findAll(".mode-tab")
      .find((t) => t.text().includes("Count-Min Sketch"));
    expect(cmsTab).toBeDefined();

    await cmsTab!.trigger("click");
    expect(wrapper.find(".cms-container").exists()).toBe(true);
    expect(wrapper.find("table.cms-table").exists()).toBe(true);

    const burstBtn = wrapper.find("button.btn-burst");
    await burstBtn.trigger("click");

    expect(wrapper.find(".verdict-banner").exists()).toBe(true);
    expect(wrapper.find(".verdict-title").text()).toContain(
      "Frequency Estimation"
    );
  });

  it("switches to Side-by-Side Comparison mode and displays comparison table", async () => {
    const wrapper = mount(BloomFilter);
    const compareTab = wrapper
      .findAll(".mode-tab")
      .find((t) => t.text().includes("Side-by-Side"));
    expect(compareTab).toBeDefined();

    await compareTab!.trigger("click");
    expect(wrapper.find(".comparison-container").exists()).toBe(true);
    expect(wrapper.find("table.compare-table").exists()).toBe(true);
  });
});
