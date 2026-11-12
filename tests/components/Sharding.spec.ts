import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import Sharding from "../../.vitepress/theme/components/viz/Sharding.vue";

describe("Sharding component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(Sharding);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Sharding");
  });

  it("renders initial 3 shard cards and slot bar", () => {
    const wrapper = mount(Sharding);
    const shardCards = wrapper.findAll(".shard-card");
    expect(shardCards.length).toBe(3);

    const slotSegments = wrapper.findAll(".slot-segment");
    expect(slotSegments.length).toBe(3);
  });

  it("scales up fleet and displays rebalance migration banner", async () => {
    const wrapper = mount(Sharding);

    const addBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Add Shard"));
    expect(addBtn).toBeDefined();

    await addBtn!.trigger("click");
    expect(wrapper.findAll(".shard-card").length).toBe(4);
    expect(wrapper.find(".migration-banner").exists()).toBe(true);
  });

  it("scales down fleet when Remove Shard is clicked", async () => {
    const wrapper = mount(Sharding);

    // Initial is 3, remove one -> 2
    const removeBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Remove Shard"));
    expect(removeBtn).toBeDefined();

    await removeBtn!.trigger("click");
    expect(wrapper.findAll(".shard-card").length).toBe(2);
  });

  it("routes input key and highlights destination shard", async () => {
    const wrapper = mount(Sharding);
    const input = wrapper.find("input.key-input");
    await input.setValue("custom_order_999");

    const routeBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Route Key"));
    expect(routeBtn).toBeDefined();

    await routeBtn!.trigger("click");
    expect(wrapper.find(".target-badge").exists()).toBe(true);
    expect(wrapper.find(".shard-card.highlighted").exists()).toBe(true);
  });

  it("toggles hotspot skew mode and updates fleet keys", async () => {
    const wrapper = mount(Sharding);
    const checkbox = wrapper.find("input.skew-checkbox");

    await checkbox.setValue(true);
    const allChips = wrapper.findAll(".key-chip");
    expect(allChips.length).toBeGreaterThan(5);
  });
});
