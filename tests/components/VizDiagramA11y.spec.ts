/**
 * Task 3.3.4 — every hand-built diagram graphic carries an accessible name
 * and an aria-describedby reference to a non-empty hidden text description.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import type { Component } from "vue";
import { auditDiagramLabels } from "../../.vitepress/theme/composables/useDiagramA11y";

import CAP from "../../.vitepress/theme/components/viz/CAP.vue";
import CDN from "../../.vitepress/theme/components/viz/CDN.vue";
import ConsistentHashRing from "../../.vitepress/theme/components/viz/ConsistentHashRing.vue";
import ContributionHeatmap from "../../.vitepress/theme/components/ContributionHeatmap.vue";

const DIAGRAM_COMPONENTS: ReadonlyArray<{
  name: string;
  component: Component;
}> = [
  { name: "CAP triangle", component: CAP },
  { name: "CDN world map", component: CDN },
  { name: "consistent-hash ring", component: ConsistentHashRing },
];

/** The heatmap is opt-in, so enable it before auditing its grid. */
async function mountHeatmap() {
  const wrapper = mount(ContributionHeatmap);
  await wrapper.find(".sdm-heatmap__enable").trigger("click");
  return wrapper;
}

beforeEach(() => localStorage.clear());

describe.each(DIAGRAM_COMPONENTS)(
  "$name screen-reader labels",
  ({ component }) => {
    it("has at least one labelled graphic", () => {
      const wrapper = mount(component);
      const graphics = wrapper.findAll('[role="img"]');
      expect(graphics.length).toBeGreaterThan(0);
    });

    it("links every graphic to a non-empty description via aria-describedby", () => {
      const wrapper = mount(component);
      const graphics = wrapper.findAll('[role="img"]');
      expect(graphics.length).toBeGreaterThan(0);

      for (const graphic of graphics) {
        const id = graphic.attributes("aria-describedby");
        expect(id).toBeTruthy();
        const description = wrapper.find(`[id="${id}"]`);
        expect(description.exists()).toBe(true);
        expect(description.text().trim().length).toBeGreaterThan(10);
      }

      expect(auditDiagramLabels(wrapper.element)).toEqual([]);
    });
  }
);

describe("contribution heatmap screen-reader labels", () => {
  it("links the grid to a non-empty hidden description", async () => {
    const wrapper = await mountHeatmap();
    const grid = wrapper.find(".sdm-heatmap__grid");
    expect(grid.attributes("role")).toBe("img");

    const id = grid.attributes("aria-describedby");
    expect(id).toBeTruthy();
    expect(wrapper.find(`[id="${id}"]`).text()).toContain("90 days");
    expect(auditDiagramLabels(wrapper.element)).toEqual([]);
  });
});

describe("diagram descriptions reflect live state", () => {
  it("CAP updates its hidden triangle description when a preset changes", async () => {
    const wrapper = mount(CAP);
    const id = wrapper.find("svg.triangle-svg").attributes("aria-describedby")!;
    const before = wrapper.find(`[id="${id}"]`).text();
    expect(before).toContain("45");

    const ap = wrapper
      .findAll(".preset-btn")
      .find((b) => b.text().includes("Availability + Partition"));
    await ap!.trigger("click");

    const after = wrapper.find(`[id="${id}"]`).text();
    expect(after).not.toBe(before);
    expect(after).toContain("AP");
  });

  it("CDN describes the selected client and delivery mode", () => {
    const wrapper = mount(CDN);
    const id = wrapper
      .find("svg.world-map-svg")
      .attributes("aria-describedby")!;
    const text = wrapper.find(`[id="${id}"]`).text();
    expect(text).toContain("Tokyo");
    expect(text).toContain("hit");
  });
});
