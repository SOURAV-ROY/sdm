import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import CDN from "../../.vitepress/theme/components/viz/CDN.vue";

describe("CDN component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(CDN);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("CDN");
  });

  it("renders client selector and delivery mode options", () => {
    const wrapper = mount(CDN);
    const select = wrapper.find("select.cdn-select");
    expect(select.exists()).toBe(true);

    const segButtons = wrapper.findAll(".seg-btn");
    expect(segButtons.length).toBe(3);
  });

  it("updates latency when switching delivery modes", async () => {
    const wrapper = mount(CDN);

    // Initial state is Cache HIT
    const hitPill = wrapper.find(".latency-pill");
    expect(hitPill.classes()).toContain("pill-hit");

    // Click Direct Origin
    const directBtn = wrapper
      .findAll(".seg-btn")
      .find((b) => b.text().includes("Direct Origin"));
    expect(directBtn).toBeDefined();

    await directBtn!.trigger("click");
    expect(wrapper.find(".latency-pill").classes()).toContain("pill-bypass");
  });

  it("updates metrics when changing client location", async () => {
    const wrapper = mount(CDN);
    const select = wrapper.find("select.cdn-select");

    await select.setValue("client-london");
    expect(wrapper.find(".client-label").text()).toContain("London");
  });

  it("renders SVG map with PoP markers and origin node", () => {
    const wrapper = mount(CDN);
    expect(wrapper.find("svg.world-map-svg").exists()).toBe(true);
    expect(wrapper.findAll(".pop-marker").length).toBeGreaterThanOrEqual(6);
    expect(wrapper.find(".origin-node").exists()).toBe(true);
    expect(wrapper.find(".client-node").exists()).toBe(true);
  });
});
