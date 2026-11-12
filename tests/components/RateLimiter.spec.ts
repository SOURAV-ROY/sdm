import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import RateLimiter from "../../.vitepress/theme/components/viz/RateLimiter.vue";

describe("RateLimiter component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(RateLimiter);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Rate Limiter");
  });

  it("renders 4 algorithm tabs with Token Bucket active by default", () => {
    const wrapper = mount(RateLimiter);
    const tabs = wrapper.findAll(".algo-tab");
    expect(tabs.length).toBe(4);
    expect(tabs[0].classes()).toContain("active");
  });

  it("switches algorithm and updates description", async () => {
    const wrapper = mount(RateLimiter);
    const tabs = wrapper.findAll(".algo-tab");

    // Click Leaky Bucket
    await tabs[1].trigger("click");
    expect(tabs[1].classes()).toContain("active");
    expect(wrapper.text()).toContain("Leaky Bucket");

    // Click Fixed Window
    await tabs[2].trigger("click");
    expect(tabs[2].classes()).toContain("active");
    expect(wrapper.text()).toContain("Fixed Window");
  });

  it("dispatches requests and updates allowed count", async () => {
    const wrapper = mount(RateLimiter);

    const sendBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Send Request"));
    expect(sendBtn).toBeDefined();

    await sendBtn!.trigger("click");
    expect(wrapper.text()).toContain("Allowed: 1");
    expect(wrapper.find(".status-callout").exists()).toBe(true);
  });

  it("resets state when Reset button is clicked", async () => {
    const wrapper = mount(RateLimiter);

    const sendBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Send Request"));
    await sendBtn!.trigger("click");
    expect(wrapper.text()).toContain("Allowed: 1");

    const resetBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Reset"));
    await resetBtn!.trigger("click");

    expect(wrapper.text()).toContain("Allowed: 0");
    expect(wrapper.text()).toContain("Denied (429): 0");
  });
});
