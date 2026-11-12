import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import Raft from "../../.vitepress/theme/components/viz/Raft.vue";

describe("Raft component", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with proper accessibility role and label", () => {
    const wrapper = mount(Raft);
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Raft");
  });

  it("renders 5 cluster node cards with initial leader and followers", () => {
    const wrapper = mount(Raft);
    const nodeCards = wrapper.findAll(".node-card");
    expect(nodeCards.length).toBe(5);

    expect(wrapper.find(".pill-leader").exists()).toBe(true);
    expect(wrapper.findAll(".pill-follower").length).toBe(4);
  });

  it("replicates log command across cluster and shows committed status", async () => {
    const wrapper = mount(Raft);
    const replicateBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Replicate Log"));
    expect(replicateBtn).toBeDefined();

    await replicateBtn!.trigger("click");

    const committedEntries = wrapper.findAll(".log-entry-pill.committed");
    expect(committedEntries.length).toBeGreaterThan(5); // Across all nodes
  });

  it("crashes leader when crash button is triggered", async () => {
    const wrapper = mount(Raft);
    const crashBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Crash Leader"));
    expect(crashBtn).toBeDefined();

    await crashBtn!.trigger("click");
    expect(wrapper.find(".pill-crashed").exists()).toBe(true);
  });

  it("steps the consensus simulation", async () => {
    const wrapper = mount(Raft);
    // Crash leader first to give step something to elect
    const crashBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Crash Leader"));
    await crashBtn!.trigger("click");

    const stepBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Step"));
    expect(stepBtn).toBeDefined();

    await stepBtn!.trigger("click");

    // After step, new leader should emerge
    expect(wrapper.find(".pill-leader").exists()).toBe(true);
  });

  it("toggles 3 vs 2 network partition and shows partition banner", async () => {
    const wrapper = mount(Raft);
    const splitBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Split 3 vs 2"));
    expect(splitBtn).toBeDefined();

    await splitBtn!.trigger("click");
    expect(wrapper.find(".partition-banner").exists()).toBe(true);

    const healBtn = wrapper
      .findAll("button")
      .find(
        (b) =>
          b.text().includes("Heal Network") ||
          b.text().includes("Heal Partition")
      );
    expect(healBtn).toBeDefined();

    await healBtn!.trigger("click");
    expect(wrapper.find(".partition-banner").exists()).toBe(false);
  });

  it("toggles play and pause state", async () => {
    const wrapper = mount(Raft);
    const playBtn = wrapper.find(".play-btn");
    expect(playBtn.text()).toContain("Play");

    await playBtn.trigger("click");
    expect(playBtn.text()).toContain("Pause");

    await playBtn.trigger("click");
    expect(playBtn.text()).toContain("Play");
  });
});
