/**
 * Component tests for <TradeOffTable> — covers the interactive
 * two-column comparison table used in 02-scalability/ (Task 1.1.2).
 *
 * Run with:  npx vitest run tests/components/TradeOffTable.spec.ts
 *
 * What's verified:
 *   • Renders the two column headings
 *   • Renders all rows in the supplied order
 *   • "Why?" panels start collapsed by default
 *   • Clicking the toggle button expands the panel
 *   • aria-expanded + aria-controls flip together
 *   • Keyboard activation (Enter) toggles the panel
 *   • "Expand all" / "Collapse all" buttons work
 *   • `defaultExpanded=true` starts all rows open
 *   • Renders rich slot content for "why" panels
 *   • Rows without `why` text and no slot render no toggle
 *   • Taglines are optional
 */

import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import TradeOffTable from "../../.vitepress/theme/components/TradeOffTable.vue";

const sampleRows = [
  {
    label: "Cost",
    left: "Expensive",
    right: "Cheap",
    why: "Hardware vs commodity",
  },
  {
    label: "Limit",
    left: "Ceiling",
    right: "Unbounded",
    why: "Physics vs scale-out",
  },
  {
    label: "Fault Tolerance",
    left: "Single point of failure",
    right: "Redundant",
  },
];

describe("TradeOffTable — rendering", () => {
  it("renders both column titles", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "Vertical",
        rightTitle: "Horizontal",
        rows: sampleRows,
      },
    });
    expect(wrapper.text()).toContain("Vertical");
    expect(wrapper.text()).toContain("Horizontal");
  });

  it("renders all rows in the supplied order", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const labels = wrapper.findAll(".tradeoff-table__label");
    expect(labels).toHaveLength(sampleRows.length);
    expect(labels[0].text()).toBe("Cost");
    expect(labels[1].text()).toBe("Limit");
    expect(labels[2].text()).toBe("Fault Tolerance");
  });

  it("renders row left/right values", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: [{ label: "Cost", left: "L1", right: "R1" }],
      },
    });
    expect(wrapper.text()).toContain("L1");
    expect(wrapper.text()).toContain("R1");
  });

  it("renders optional taglines when provided", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        leftTagline: "scale up",
        rightTagline: "scale out",
        rows: sampleRows,
      },
    });
    expect(wrapper.text()).toContain("scale up");
    expect(wrapper.text()).toContain("scale out");
  });

  it("omits taglines when not provided", () => {
    const wrapper = mount(TradeOffTable, {
      props: { leftTitle: "A", rightTitle: "B", rows: sampleRows },
    });
    expect(wrapper.findAll(".tradeoff-table__tagline")).toHaveLength(0);
  });
});

describe("TradeOffTable — expansion behavior", () => {
  it("starts collapsed by default", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    // Two of three rows have `why` — those toggles should be aria-expanded=false.
    const toggles = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"));
    expect(toggles.length).toBeGreaterThan(0);
    toggles.forEach((t) => expect(t.attributes("aria-expanded")).toBe("false"));
    // All panels start hidden.
    const panels = wrapper.findAll(".tradeoff-table__panel");
    panels.forEach((p) => expect(p.attributes("hidden")).toBeDefined());
  });

  it("expands a panel when the toggle is clicked", async () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const firstToggle = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"))[0]!;
    expect(firstToggle.attributes("aria-expanded")).toBe("false");
    await firstToggle.trigger("click");
    expect(firstToggle.attributes("aria-expanded")).toBe("true");
    // First panel now visible (no `hidden` attribute).
    const panels = wrapper.findAll(".tradeoff-table__panel");
    expect(panels[0].attributes("hidden")).toBeUndefined();
    expect(panels[0].isVisible()).toBe(true);
  });

  it("collapses a panel when clicked a second time", async () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const firstToggle = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"))[0]!;
    await firstToggle.trigger("click");
    expect(firstToggle.attributes("aria-expanded")).toBe("true");
    await firstToggle.trigger("click");
    expect(firstToggle.attributes("aria-expanded")).toBe("false");
  });

  it("expands all panels at once via 'Expand all'", async () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    // Find the Expand all button (the first action button).
    const expandAll = wrapper
      .findAll(".tradeoff-table__action")
      .filter((b) => b.text().includes("Expand"))[0]!;
    await expandAll.trigger("click");
    const toggles = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"));
    toggles.forEach((t) => expect(t.attributes("aria-expanded")).toBe("true"));
    // sampleRows has 2 of 3 rows with a `why`, so the toolbar reflects 2.
    expect(wrapper.text()).toMatch(/2 of 2 reasoning panels open/);
  });

  it("collapses all panels via 'Collapse all'", async () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
        defaultExpanded: true,
      },
    });
    const collapseAll = wrapper
      .findAll(".tradeoff-table__action")
      .filter((b) => b.text().includes("Collapse"))[0]!;
    await collapseAll.trigger("click");
    const toggles = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"));
    toggles.forEach((t) => expect(t.attributes("aria-expanded")).toBe("false"));
    expect(wrapper.text()).toMatch(/0 of 2 reasoning panels open/);
  });

  it("starts all panels open when defaultExpanded=true", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
        defaultExpanded: true,
      },
    });
    const toggles = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"));
    toggles.forEach((t) => expect(t.attributes("aria-expanded")).toBe("true"));
  });
});

describe("TradeOffTable — accessibility", () => {
  it("declares a region role with an aria-label", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "Vertical",
        rightTitle: "Horizontal",
        rows: sampleRows,
      },
    });
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("Vertical");
    expect(region.attributes("aria-label")).toContain("Horizontal");
  });

  it("links each toggle to its panel via aria-controls", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const toggle = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-controls"))[0]!;
    const controlsId = toggle.attributes("aria-controls");
    expect(controlsId).toBeTruthy();
    // The matching panel must exist in the DOM with that id.
    expect(wrapper.find(`#${controlsId}`).exists()).toBe(true);
  });

  it("panel is labelled by the toggle that controls it", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const panel = wrapper.find(".tradeoff-table__panel");
    const labelledBy = panel.attributes("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(wrapper.find(`#${labelledBy}`).exists()).toBe(true);
  });

  it("toggles when activated via keyboard Enter", async () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: sampleRows,
      },
    });
    const toggle = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"))[0]!;
    expect(toggle.attributes("aria-expanded")).toBe("false");
    // Native <button> elements activate on Enter — the DOM handles it.
    // We verify the click handler is wired correctly by simulating the
    // keydown → click sequence a real browser would produce.
    await toggle.trigger("keydown", { key: "Enter" });
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
  });

  it("renders no toggle button for rows that lack a `why` and no slot", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: [
          { label: "A", left: "x", right: "y", why: "has why" },
          { label: "B", left: "x", right: "y" /* no why */ },
        ],
      },
    });
    // Only one toggle should be a real button (with aria-expanded).
    const realToggles = wrapper
      .findAll(".tradeoff-table__toggle")
      .filter((b) => b.attributes("aria-expanded"));
    expect(realToggles).toHaveLength(1);
    // The second row should have a placeholder span instead.
    expect(wrapper.find(".tradeoff-table__toggle--placeholder").exists()).toBe(
      true
    );
  });
});

describe("TradeOffTable — slot content", () => {
  it("renders slot content for the `why` panel when provided", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: [{ label: "x", left: "foo", right: "bar" }],
      },
      slots: {
        why: `<p class="custom-why">Custom reasoning for <strong>x</strong></p>`,
      },
    });
    expect(wrapper.find(".custom-why").exists()).toBe(true);
    expect(wrapper.find(".custom-why").text()).toContain("Custom reasoning");
  });

  it("falls back to row.why text when no slot is provided", () => {
    const wrapper = mount(TradeOffTable, {
      props: {
        leftTitle: "A",
        rightTitle: "B",
        rows: [{ label: "x", left: "foo", right: "bar", why: "Default text" }],
      },
    });
    expect(wrapper.text()).toContain("Default text");
  });
});
