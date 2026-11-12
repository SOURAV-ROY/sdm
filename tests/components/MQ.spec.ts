import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import MQ from "../../.vitepress/theme/components/viz/MQ.vue";

describe("MQ component", () => {
  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(MQ);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Message Queue");
  });

  it("renders 3 partitions by default", () => {
    const wrapper = mount(MQ);
    expect(wrapper.findAll(".partition-row").length).toBe(3);
  });

  it("produces a message to the target partition", async () => {
    const wrapper = mount(MQ);

    const form = wrapper.find(".producer-form");
    await form.trigger("submit.prevent");

    expect(wrapper.text()).toContain("Published: 1");
    expect(wrapper.findAll(".msg-block").length).toBe(1);
  });

  it("consumes message and updates consumer card offsets", async () => {
    const wrapper = mount(MQ);

    // Produce message
    const form = wrapper.find(".producer-form");
    await form.trigger("submit.prevent");

    // Click Consume on first consumer card
    const consumeBtn = wrapper.find(".btn-consume");
    await consumeBtn.trigger("click");

    expect(wrapper.find(".msg-consumed").exists()).toBe(true);
  });

  it("replays partition from offset 0 when Replay button clicked", async () => {
    const wrapper = mount(MQ);

    const form = wrapper.find(".producer-form");
    await form.trigger("submit.prevent");

    const consumeBtn = wrapper.find(".btn-consume");
    await consumeBtn.trigger("click");

    const replayBtn = wrapper.find(".replay-btn");
    await replayBtn.trigger("click");

    // After replay, consumer offset is 0 again
    expect(wrapper.text()).toContain("Offset: 0");
  });

  it("routes failed poison pill message to DLQ after 3 retries", async () => {
    const wrapper = mount(MQ);

    const orderInput = wrapper.find("#order-id-input");
    const payloadSelect = wrapper.find("#payload-select");

    await orderInput.setValue(3); // Partition 0
    await payloadSelect.setValue("PaymentFail");

    const form = wrapper.find(".producer-form");
    await form.trigger("submit.prevent");

    const consumeBtn = wrapper.find(".btn-consume");

    // Retry 1, 2, 3
    await consumeBtn.trigger("click");
    await consumeBtn.trigger("click");
    await consumeBtn.trigger("click");

    expect(wrapper.text()).toContain("DLQ: 1");
    expect(wrapper.find(".dlq-entry").exists()).toBe(true);
  });
});
