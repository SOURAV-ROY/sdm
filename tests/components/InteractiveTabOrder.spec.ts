/**
 * Task 3.3.5 — every interactive component must have a predictable tab order:
 * no positive tabindex, no focusable hidden elements, and all custom controls
 * reachable with Tab in DOM order.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import type { Component } from "vue";
import {
  auditTabOrder,
  collectTabOrder,
  getTabIndex,
  isNaturalTabOrder,
} from "../../.vitepress/theme/composables/useTabOrder";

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

import Quiz from "../../.vitepress/theme/components/Quiz.vue";
import Flashcards from "../../.vitepress/theme/components/Flashcards.vue";
import EstimationCalculator from "../../.vitepress/theme/components/EstimationCalculator.vue";
import CodePlayground from "../../.vitepress/theme/components/CodePlayground.vue";
import TimelineStep from "../../.vitepress/theme/components/TimelineStep.vue";
import DifficultyFilter from "../../.vitepress/theme/components/DifficultyFilter.vue";
import SearchSynonyms from "../../.vitepress/theme/components/SearchSynonyms.vue";
import PageCompletion from "../../.vitepress/theme/components/PageCompletion.vue";
import MermaidBlock from "../../.vitepress/theme/components/MermaidBlock.vue";

const SAMPLE_QUESTIONS = [
  {
    id: "q1",
    question: "Which record maps a hostname to IPv4?",
    type: "single",
    options: ["CNAME", "A", "AAAA"],
    answer: 1,
    explanation: "A records map hostnames to IPv4 addresses.",
  },
];

const INTERACTIVE: ReadonlyArray<{
  name: string;
  component: Component;
  props?: Record<string, unknown>;
}> = [
  { name: "CAP", component: CAP },
  { name: "CDN", component: CDN },
  { name: "ConsistentHashRing", component: ConsistentHashRing },
  { name: "LoadBalancer", component: LoadBalancer },
  { name: "MQ", component: MQ },
  { name: "Raft", component: Raft },
  { name: "RateLimiter", component: RateLimiter },
  { name: "Replication", component: Replication },
  { name: "Sharding", component: Sharding },
  { name: "BloomFilter", component: BloomFilter },
  { name: "CacheSim", component: CacheSim },
  {
    name: "Quiz",
    component: Quiz,
    props: { quizId: "tab-order", questions: SAMPLE_QUESTIONS },
  },
  { name: "Flashcards", component: Flashcards },
  { name: "EstimationCalculator", component: EstimationCalculator },
  { name: "CodePlayground", component: CodePlayground },
  { name: "TimelineStep", component: TimelineStep },
  { name: "DifficultyFilter", component: DifficultyFilter },
  { name: "SearchSynonyms", component: SearchSynonyms },
  {
    name: "PageCompletion",
    component: PageCompletion,
    props: { path: "01-foundations/tab-order" },
  },
  {
    name: "MermaidBlock",
    component: MermaidBlock,
    props: { code: "graph TD\nA-->B" },
  },
];

beforeEach(() => localStorage.clear());

describe.each(INTERACTIVE)("$name tab order", ({ component, props }) => {
  const mountComponent = () =>
    mount(component, {
      props: props ?? {},
      global: { stubs: { ClientOnly: { template: "<div><slot /></div>" } } },
    });

  it("has no tab-order violations", () => {
    const wrapper = mountComponent();
    expect(auditTabOrder(wrapper.element)).toEqual([]);
    expect(isNaturalTabOrder(wrapper.element)).toBe(true);
  });

  it("exposes at least one tab stop and keeps custom controls reachable", () => {
    const wrapper = mountComponent();
    const tabbable = collectTabOrder(wrapper.element);
    expect(tabbable.length).toBeGreaterThan(0);

    const customControls = wrapper.findAll(
      '[role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"]'
    );
    for (const control of customControls) {
      const index = getTabIndex(control.element);
      if (index === null || index < 0) continue;
      expect(tabbable).toContain(control.element);
    }
  });
});
