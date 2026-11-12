import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import LoadBalancer from "../../.vitepress/theme/components/viz/LoadBalancer.vue";

describe("LoadBalancer component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(LoadBalancer);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Load Balancer");
  });

  it("renders 4 algorithm tabs with Round Robin active by default", () => {
    const wrapper = mount(LoadBalancer);
    const tabs = wrapper.findAll(".algo-tab");
    expect(tabs.length).toBe(4);
    expect(tabs[0].classes()).toContain("active");
  });

  it("allows switching load balancing algorithms", async () => {
    const wrapper = mount(LoadBalancer);
    const tabs = wrapper.findAll(".algo-tab");

    // Click Weighted Round Robin
    await tabs[1].trigger("click");
    expect(tabs[1].classes()).toContain("active");
    expect(wrapper.text()).toContain("Weighted Round Robin");

    // Click Least Connections
    await tabs[2].trigger("click");
    expect(tabs[2].classes()).toContain("active");
    expect(wrapper.text()).toContain("Least Connections");
  });

  it("dispatches requests and updates live feed", async () => {
    const wrapper = mount(LoadBalancer);

    const sendBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Send Request"));
    expect(sendBtn).toBeDefined();

    await sendBtn!.trigger("click");
    expect(wrapper.text()).toContain("Total Handled: 1");
    expect(wrapper.findAll(".log-entry").length).toBe(1);
  });

  it("resets state when Reset button is clicked", async () => {
    const wrapper = mount(LoadBalancer);

    const sendBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Send Request"));
    await sendBtn!.trigger("click");
    expect(wrapper.text()).toContain("Total Handled: 1");

    const resetBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Reset"));
    await resetBtn!.trigger("click");

    expect(wrapper.text()).toContain("Total Handled: 0");
    expect(wrapper.findAll(".log-entry").length).toBe(0);
  });
});
