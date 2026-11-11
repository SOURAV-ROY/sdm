import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import CacheSim from "../../.vitepress/theme/components/viz/CacheSim.vue";

describe("CacheSim component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(CacheSim);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Cache Eviction");
  });

  it("renders 3 policy tabs with LRU active by default", () => {
    const wrapper = mount(CacheSim);
    const tabs = wrapper.findAll(".policy-tab");
    expect(tabs.length).toBe(3);
    expect(tabs[0].classes()).toContain("active");
  });

  it("allows switching eviction policies", async () => {
    const wrapper = mount(CacheSim);
    const tabs = wrapper.findAll(".policy-tab");

    // Click LFU
    await tabs[1].trigger("click");
    expect(tabs[1].classes()).toContain("active");
    expect(wrapper.text()).toContain("Least Frequently Used");

    // Click FIFO
    await tabs[2].trigger("click");
    expect(tabs[2].classes()).toContain("active");
    expect(wrapper.text()).toContain("First In, First Out");
  });

  it("allows PUT and GET operations on cache slots", async () => {
    const wrapper = mount(CacheSim);

    const keyInput = wrapper.find(".key-input");
    const valInput = wrapper.find(".val-input");
    const putBtn = wrapper.findAll("button").find((b) => b.text() === "PUT");
    const getBtn = wrapper.findAll("button").find((b) => b.text() === "GET");

    // PUT "item1" = "100"
    await keyInput.setValue("item1");
    await valInput.setValue("100");
    await putBtn!.trigger("click");

    expect(wrapper.findAll(".active-slot").length).toBe(1);
    expect(wrapper.text()).toContain('"item1"');

    // GET "item1" -> should HIT
    await keyInput.setValue("item1");
    await getBtn!.trigger("click");

    expect(wrapper.text()).toContain("Hits: 1");
    expect(wrapper.text()).toContain("Hit Rate: 100%");
  });

  it("resets state when Clear button is clicked", async () => {
    const wrapper = mount(CacheSim);

    const keyInput = wrapper.find(".key-input");
    const valInput = wrapper.find(".val-input");
    const putBtn = wrapper.findAll("button").find((b) => b.text() === "PUT");

    await keyInput.setValue("item1");
    await valInput.setValue("100");
    await putBtn!.trigger("click");

    expect(wrapper.findAll(".active-slot").length).toBe(1);

    const clearBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Clear"));
    await clearBtn!.trigger("click");

    expect(wrapper.findAll(".active-slot").length).toBe(0);
    expect(wrapper.text()).toContain("Hits: 0");
  });
});
