import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import ConsistentHashRing from "../../.vitepress/theme/components/viz/ConsistentHashRing.vue";

describe("ConsistentHashRing component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(ConsistentHashRing);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Consistent Hashing");
  });

  it("renders canonical 3 servers and 4 keys by default", () => {
    const wrapper = mount(ConsistentHashRing);

    const servers = wrapper.findAll(".server-node");
    expect(servers.length).toBe(3);

    const keys = wrapper.findAll(".key-node");
    expect(keys.length).toBe(4);

    expect(wrapper.find(".center-title").text()).toBe("3 NODES");
  });

  it("allows adding a physical server up to 8 servers", async () => {
    const wrapper = mount(ConsistentHashRing);

    const addBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Add Server"));
    expect(addBtn).toBeDefined();

    await addBtn!.trigger("click");
    expect(wrapper.findAll(".server-node").length).toBe(4);
    expect(wrapper.find(".center-title").text()).toBe("4 NODES");
  });

  it("allows removing a physical server down to 2", async () => {
    const wrapper = mount(ConsistentHashRing);

    const removeBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Remove Server"));
    expect(removeBtn).toBeDefined();

    // Remove 1 server: from 3 down to 2
    await removeBtn!.trigger("click");
    expect(wrapper.findAll(".server-node").length).toBe(2);

    // Below 2, remove button must be disabled
    expect(removeBtn!.attributes("disabled")).toBeDefined();
  });

  it("toggles virtual nodes (v-nodes) via segmented control", async () => {
    const wrapper = mount(ConsistentHashRing);

    expect(wrapper.findAll(".vnode-group").length).toBe(0);

    const seg3x = wrapper
      .findAll(".seg-btn")
      .find((b) => b.text().includes("3x"));
    expect(seg3x).toBeDefined();

    await seg3x!.trigger("click");
    // 3 physical servers * 3 v-nodes = 9 vnode groups
    expect(wrapper.findAll(".vnode-group").length).toBe(9);
  });

  it("allows adding custom keys to the ring", async () => {
    const wrapper = mount(ConsistentHashRing);

    const input = wrapper.find(".key-input");
    await input.setValue("user:999");

    const form = wrapper.find(".add-key-form");
    await form.trigger("submit.prevent");

    const keys = wrapper.findAll(".key-node");
    expect(keys.length).toBe(5);
    expect(wrapper.text()).toContain("user:999");
  });

  it("resets to the canonical 3-server state on reset click", async () => {
    const wrapper = mount(ConsistentHashRing);

    // Add server
    const addBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Add Server"));
    await addBtn!.trigger("click");
    expect(wrapper.findAll(".server-node").length).toBe(4);

    // Click Reset
    const resetBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Reset"));
    await resetBtn!.trigger("click");

    expect(wrapper.findAll(".server-node").length).toBe(3);
    expect(wrapper.find(".center-title").text()).toBe("3 NODES");
  });

  it("supports keyboard navigation for server nodes", async () => {
    const wrapper = mount(ConsistentHashRing);

    const firstServer = wrapper.find(".server-node");
    const initialText = firstServer.text();

    await firstServer.trigger("keydown", { key: "ArrowRight" });
    const updatedText = firstServer.text();
    expect(updatedText).not.toBe(initialText);
  });
});
