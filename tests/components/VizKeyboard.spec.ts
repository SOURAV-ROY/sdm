/**
 * Task 3.3.1 — cross-viz keyboard-equivalence guard.
 *
 * Every visualizer must be operable without a pointer. Native buttons/inputs/
 * selects cover most of it; the custom `role="button"` controls (CAP's database
 * dots/cards and the consistent-hash server handles) must carry a tabindex, and
 * every ARIA tablist/radiogroup must respond to arrow/Home/End keys.
 */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import type { Component } from "vue";
import { auditKeyboardEquivalents } from "../../.vitepress/theme/composables/useVizKeyboard";

import CAP from "../../.vitepress/theme/components/viz/CAP.vue";
import CDN from "../../.vitepress/theme/components/viz/CDN.vue";
import ConsistentHashRing from "../../.vitepress/theme/components/viz/ConsistentHashRing.vue";
import LoadBalancer from "../../.vitepress/theme/components/viz/LoadBalancer.vue";
import MQ from "../../.vitepress/theme/components/viz/MQ.vue";
import Raft from "../../.vitepress/theme/components/viz/Raft.vue";
import RateLimiter from "../../.vitepress/theme/components/viz/RateLimiter.vue";
import Replication from "../../.vitepress/theme/components/viz/Replication.vue";
import Sharding from "../../.vitepress/theme/components/viz/Sharding.vue";
import BloomFilter from "../../.vitepress/theme/components/viz/BloomFilter.vue";
import CacheSim from "../../.vitepress/theme/components/viz/CacheSim.vue";

interface VizEntry {
  name: string;
  id: string;
  component: Component;
}

/** The full viz catalogue — keep in sync with the 11 `data-viz` roots. */
const VIZES: readonly VizEntry[] = Object.freeze([
  { name: "CAP", id: "cap-theorem", component: CAP },
  { name: "CDN", id: "cdn-routing", component: CDN },
  {
    name: "ConsistentHashRing",
    id: "consistent-hash-ring",
    component: ConsistentHashRing,
  },
  { name: "LoadBalancer", id: "load-balancer", component: LoadBalancer },
  { name: "MQ", id: "message-queue", component: MQ },
  { name: "Raft", id: "raft-consensus", component: Raft },
  { name: "RateLimiter", id: "rate-limiter", component: RateLimiter },
  { name: "Replication", id: "replication", component: Replication },
  { name: "Sharding", id: "sharding", component: Sharding },
  { name: "BloomFilter", id: "bloom-filter", component: BloomFilter },
  { name: "CacheSim", id: "cache-sim", component: CacheSim },
]);

describe.each(VIZES)("$name keyboard equivalence", ({ id, component }) => {
  it("is an accessible labelled region with a stable viz id", () => {
    const wrapper = mount(component);
    expect(wrapper.attributes("data-viz")).toBe(id);

    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toBeTruthy();
  });

  it("keeps every custom control keyboard reachable", () => {
    const wrapper = mount(component);
    const issues = auditKeyboardEquivalents(wrapper.element);
    expect(issues).toEqual([]);

    // Each viz must expose at least one natively keyboard-operable control.
    expect(
      wrapper.findAll("button, input, select, [tabindex='0']").length
    ).toBeGreaterThan(0);
  });
});

describe("ARIA tablists support arrow/Home/End navigation", () => {
  const tablistCases = [
    {
      name: "LoadBalancer algorithms",
      component: LoadBalancer,
      selector: ".algo-tabs",
      selected: '[role="tab"][aria-selected="true"]',
      secondText: "Weighted Round Robin",
      lastText: "IP Hash",
    },
    {
      name: "RateLimiter algorithms",
      component: RateLimiter,
      selector: ".algo-tabs",
      selected: '[role="tab"][aria-selected="true"]',
      secondText: "Leaky Bucket",
      lastText: "Sliding Window",
    },
    {
      name: "CacheSim policies",
      component: CacheSim,
      selector: ".policy-tabs",
      selected: '[role="tab"][aria-selected="true"]',
      secondText: "LFU",
      lastText: "FIFO",
    },
    {
      name: "BloomFilter modes",
      component: BloomFilter,
      selector: ".mode-tabs",
      selected: '[role="tab"][aria-selected="true"]',
      secondText: "Count-Min Sketch",
      lastText: "Side-by-Side",
    },
  ];

  it.each(tablistCases)(
    "$name: ArrowRight selects the next tab",
    async ({ component, selector, secondText }) => {
      const wrapper = mount(component);
      const list = wrapper.find(selector);
      expect(list.exists()).toBe(true);

      await list.trigger("keydown", { key: "ArrowRight" });
      expect(
        wrapper.find('[role="tab"][aria-selected="true"]').text()
      ).toContain(secondText);
    }
  );

  it.each(tablistCases)(
    "$name: End selects the last tab and ArrowRight wraps to the first",
    async ({ component, selector, lastText }) => {
      const wrapper = mount(component);
      const firstText = wrapper
        .find('[role="tab"][aria-selected="true"]')
        .text();

      await wrapper.find(selector).trigger("keydown", { key: "End" });
      expect(
        wrapper.find('[role="tab"][aria-selected="true"]').text()
      ).toContain(lastText);

      await wrapper.find(selector).trigger("keydown", { key: "ArrowRight" });
      expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe(
        firstText
      );
    }
  );

  it("BloomFilter: Home returns to the first mode", async () => {
    const wrapper = mount(BloomFilter);
    await wrapper.find(".mode-tabs").trigger("keydown", { key: "End" });
    await wrapper.find(".mode-tabs").trigger("keydown", { key: "Home" });
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toContain(
      "Bloom Filter"
    );
  });
});

describe("ARIA radiogroup supports arrow keys", () => {
  it("CDN delivery mode moves to Cache MISS with ArrowRight", async () => {
    const wrapper = mount(CDN);
    const group = wrapper.find('[role="radiogroup"]');

    await group.trigger("keydown", { key: "ArrowRight" });

    const radios = wrapper.findAll('[role="radio"]');
    expect(radios[0].attributes("aria-checked")).toBe("false");
    expect(radios[1].attributes("aria-checked")).toBe("true");
    expect(wrapper.find(".latency-pill").classes()).toContain("pill-miss");
  });

  it("CDN delivery mode wraps from last to first with ArrowRight", async () => {
    const wrapper = mount(CDN);
    const group = wrapper.find('[role="radiogroup"]');

    await group.trigger("keydown", { key: "ArrowLeft" });
    expect(
      wrapper.findAll('[role="radio"]')[2].attributes("aria-checked")
    ).toBe("true");
    await group.trigger("keydown", { key: "ArrowRight" });
    expect(
      wrapper.findAll('[role="radio"]')[0].attributes("aria-checked")
    ).toBe("true");
  });
});

describe("CAP keyboard equivalents for pointer-only controls", () => {
  it("focuses a database with Enter on a list card", async () => {
    const wrapper = mount(CAP);
    const cassandra = wrapper
      .findAll(".db-card")
      .find((card) => card.text().includes("Cassandra"));
    expect(cassandra).toBeDefined();

    await cassandra!.trigger("keydown", { key: "Enter" });
    expect(wrapper.find(".archetype-pill").text()).toContain("AP");
  });

  it("focuses a database with Space on an SVG dot", async () => {
    const wrapper = mount(CAP);
    const cassandra = wrapper
      .findAll(".db-node")
      .find((node) => node.attributes("aria-label")?.includes("Cassandra"));
    expect(cassandra).toBeDefined();

    await cassandra!.trigger("keydown", { key: " " });
    expect(wrapper.find(".archetype-pill").text()).toContain("AP");
  });

  it("nudges weights with arrow keys on the triangle and resets with Home", async () => {
    const wrapper = mount(CAP);
    const triangle = wrapper.find(".svg-container");
    const consistency = () => wrapper.findAll(".slider-val")[0].text();

    const before = consistency();
    await triangle.trigger("keydown", { key: "ArrowRight" });
    const after = consistency();
    expect(after).not.toBe(before);

    await triangle.trigger("keydown", { key: "Home" });
    expect(consistency()).toContain("33");
  });
});

describe("ConsistentHashRing keyboard dragging", () => {
  it("moves a server handle with arrow keys", async () => {
    const wrapper = mount(ConsistentHashRing);
    const server = wrapper.find('.server-node[role="button"]');
    const before = server.attributes("aria-label");

    await server.trigger("keydown", { key: "ArrowRight" });

    expect(
      wrapper.find('.server-node[role="button"]').attributes("aria-label")
    ).not.toBe(before);
  });
});
