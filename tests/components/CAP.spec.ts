import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import CAP from "../../.vitepress/theme/components/viz/CAP.vue";

describe("CAP component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(CAP);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("CAP");
  });

  it("renders presets and defaults to CP archetype", () => {
    const wrapper = mount(CAP);
    const pill = wrapper.find(".archetype-pill");
    expect(pill.exists()).toBe(true);
    expect(pill.text()).toContain("CP");

    const presetBtns = wrapper.findAll(".preset-btn");
    expect(presetBtns.length).toBe(4);
  });

  it("switches presets to AP and CA and updates archetype", async () => {
    const wrapper = mount(CAP);

    const apBtn = wrapper
      .findAll(".preset-btn")
      .find((b) => b.text().includes("Availability + Partition"));
    expect(apBtn).toBeDefined();
    await apBtn!.trigger("click");

    expect(wrapper.find(".archetype-pill").text()).toContain("AP");

    const caBtn = wrapper
      .findAll(".preset-btn")
      .find((b) => b.text().includes("Consistency + Availability"));
    expect(caBtn).toBeDefined();
    await caBtn!.trigger("click");

    expect(wrapper.find(".archetype-pill").text()).toContain("CA");
  });

  it("renders SVG triangle and vertices", () => {
    const wrapper = mount(CAP);
    expect(wrapper.find("svg.triangle-svg").exists()).toBe(true);
    expect(wrapper.find(".vertex-c").exists()).toBe(true);
    expect(wrapper.find(".vertex-a").exists()).toBe(true);
    expect(wrapper.find(".vertex-p").exists()).toBe(true);
  });

  it("renders real-world database list and highlights matching candidates", () => {
    const wrapper = mount(CAP);
    const dbCards = wrapper.findAll(".db-card");
    expect(dbCards.length).toBeGreaterThanOrEqual(8);

    const highlighted = wrapper.findAll(".db-card.highlighted");
    expect(highlighted.length).toBeGreaterThan(0);
  });

  it("toggles network partition simulation panel", async () => {
    const wrapper = mount(CAP);
    expect(wrapper.find(".cluster-split-diagram").exists()).toBe(true);

    const checkbox = wrapper.find(".toggle-checkbox");
    await checkbox.setValue(false);
    expect(wrapper.find(".cluster-split-diagram").exists()).toBe(false);
    expect(wrapper.find(".sim-inactive").exists()).toBe(true);

    await checkbox.setValue(true);
    expect(wrapper.find(".cluster-split-diagram").exists()).toBe(true);
  });

  it("focuses database when clicked in matrix", async () => {
    const wrapper = mount(CAP);
    const cassandraCard = wrapper
      .findAll(".db-card")
      .find((c) => c.text().includes("Cassandra"));
    expect(cassandraCard).toBeDefined();

    await cassandraCard!.trigger("click");
    expect(wrapper.find(".archetype-pill").text()).toContain("AP");
  });
});
