import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import Replication from "../../.vitepress/theme/components/viz/Replication.vue";

describe("Replication component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(Replication);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Replication");
  });

  it("renders leader and follower cards by default", () => {
    const wrapper = mount(Replication);
    expect(wrapper.findAll(".db-node-card").length).toBe(3);
    expect(wrapper.find(".node-leader").exists()).toBe(true);
    expect(wrapper.findAll(".node-replica").length).toBe(2);
  });

  it("switches topology and updates node layout", async () => {
    const wrapper = mount(Replication);

    const mlBtn = wrapper
      .findAll(".seg-btn")
      .find((b) => b.text().includes("Multi-Leader"));
    expect(mlBtn).toBeDefined();

    await mlBtn!.trigger("click");
    expect(wrapper.findAll(".node-leader").length).toBe(2);
  });

  it("executes write and logs timeline steps", async () => {
    const wrapper = mount(Replication);

    const writeBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Write to Leader"));
    expect(writeBtn).toBeDefined();

    await writeBtn!.trigger("click");
    expect(wrapper.findAll(".timeline-step").length).toBeGreaterThan(0);
  });

  it("triggers failover and promotes a replica", async () => {
    const wrapper = mount(Replication);

    const failoverBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Trigger Failover"));
    expect(failoverBtn).toBeDefined();

    await failoverBtn!.trigger("click");
    expect(wrapper.find(".node-failed").exists()).toBe(true);
    expect(wrapper.text()).toContain("promoted to NEW LEADER");
  });
});
