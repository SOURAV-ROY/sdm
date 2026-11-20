/**
 * Component tests for <MermaidBlock> — covers the collapsible diagram wrapper
 * that hosts a MermaidToolbar, an optional text view, and a <slot /> for the
 * rendered SVG.
 *
 * Run with:  npx vitest run tests/components/MermaidBlock.spec.ts
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import MermaidBlock from "../../.vitepress/theme/components/MermaidBlock.vue";
import { auditDiagramLabels } from "../../.vitepress/theme/composables/useDiagramA11y";

// ─── navigator.clipboard stub ─────────────────────────────────────────────────
// The component guards against missing clipboard API, so we don't strictly
// need this — but providing a stub prevents any unexpected throws.
beforeEach(() => {
  if (typeof navigator !== "undefined") {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  }
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

const SIMPLE_CODE = "graph TD\nA-->B";

function mountBlock(
  props: {
    code?: string;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    title?: string;
  } = {}
) {
  return mount(MermaidBlock, {
    props: {
      code: props.code ?? SIMPLE_CODE,
      ...(props.collapsible !== undefined
        ? { collapsible: props.collapsible }
        : {}),
      ...(props.defaultCollapsed !== undefined
        ? { defaultCollapsed: props.defaultCollapsed }
        : {}),
      ...(props.title !== undefined ? { title: props.title } : {}),
    },
  });
}

// ─── Basic rendering ──────────────────────────────────────────────────────────

describe("MermaidBlock — basic rendering", () => {
  it("renders without crashing with minimal props", () => {
    const wrapper = mountBlock({ code: SIMPLE_CODE });
    expect(wrapper.find(".mermaid-block").exists()).toBe(true);
  });

  it('renders MermaidToolbar (finds [role="toolbar"])', () => {
    const wrapper = mountBlock();
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(true);
  });

  it("text view is NOT visible by default (showText starts false)", () => {
    const wrapper = mountBlock();
    expect(wrapper.find(".mermaid-block__text-view").exists()).toBe(false);
  });
});

// ─── Collapsible behaviour ────────────────────────────────────────────────────

describe("MermaidBlock — collapsible=true (default)", () => {
  it("renders a <details> element when collapsible=true", () => {
    const wrapper = mountBlock({ collapsible: true });
    expect(wrapper.find("details").exists()).toBe(true);
  });

  it("<details> has the open attribute when defaultCollapsed=false", () => {
    const wrapper = mountBlock({ collapsible: true, defaultCollapsed: false });
    expect(wrapper.find("details").attributes("open")).toBeDefined();
  });

  it("<details> does NOT have the open attribute when defaultCollapsed=true", () => {
    const wrapper = mountBlock({ collapsible: true, defaultCollapsed: true });
    // The :open="!collapsed" binding sets open only when !collapsed=true,
    // so with defaultCollapsed=true the attribute should be absent / falsy.
    const details = wrapper.find("details");
    expect(details.exists()).toBe(true);
    expect(details.attributes("open")).toBeUndefined();
  });

  it("renders WITHOUT <details> when collapsible=false", () => {
    const wrapper = mountBlock({ collapsible: false });
    expect(wrapper.find("details").exists()).toBe(false);
  });
});

// ─── Summary title & hint ─────────────────────────────────────────────────────

describe("MermaidBlock — summary content", () => {
  it("shows the title in the summary when collapsible=true", () => {
    const wrapper = mountBlock({ collapsible: true, title: "My Diagram" });
    const summaryText = wrapper.find(".mermaid-block__summary-text");
    expect(summaryText.exists()).toBe(true);
    expect(summaryText.text()).toContain("My Diagram");
  });

  it('shows "click to collapse" hint when not collapsed (open by default)', () => {
    const wrapper = mountBlock({ collapsible: true, defaultCollapsed: false });
    const hint = wrapper.find(".mermaid-block__summary-hint");
    expect(hint.text()).toContain("click to collapse");
  });

  it('shows "click to expand" hint when collapsed (defaultCollapsed=true)', () => {
    const wrapper = mountBlock({ collapsible: true, defaultCollapsed: true });
    const hint = wrapper.find(".mermaid-block__summary-hint");
    expect(hint.text()).toContain("click to expand");
  });
});

// ─── Text toggle ─────────────────────────────────────────────────────────────

describe("MermaidBlock — text view toggle", () => {
  it("shows .mermaid-block__text-view after clicking the toggle-text toolbar button", async () => {
    const wrapper = mountBlock();
    // Before toggling, text view should not exist.
    expect(wrapper.find(".mermaid-block__text-view").exists()).toBe(false);

    // Find and click the toggle-text button (the aria-pressed button in the toolbar).
    const toggleBtn = wrapper.find("[aria-pressed]");
    expect(toggleBtn.exists()).toBe(true);
    await toggleBtn.trigger("click");

    // After toggling, text view should appear.
    expect(wrapper.find(".mermaid-block__text-view").exists()).toBe(true);
  });

  it("hides .mermaid-block__text-view after clicking toggle twice", async () => {
    const wrapper = mountBlock();
    const toggleBtn = wrapper.find("[aria-pressed]");
    await toggleBtn.trigger("click");
    expect(wrapper.find(".mermaid-block__text-view").exists()).toBe(true);
    await toggleBtn.trigger("click");
    expect(wrapper.find(".mermaid-block__text-view").exists()).toBe(false);
  });
});

// ─── Screen-reader labels (Task 3.3.4) ─────────────────────────────────────

describe("MermaidBlock — diagram screen-reader labels", () => {
  function mountWithSvg() {
    return mount(MermaidBlock, {
      props: { code: SIMPLE_CODE, title: "Request flow" },
      slots: { default: '<svg viewBox="0 0 10 10"></svg>' },
    });
  }

  it("renders a hidden description linked by aria-describedby on the SVG", async () => {
    const wrapper = mountWithSvg();
    await flushPromises();
    const hidden = wrapper.find(".sdm-sr-only");
    expect(hidden.exists()).toBe(true);
    expect(hidden.text()).toContain("Diagram type: flowchart");

    const id = hidden.attributes("id");
    expect(id).toBeTruthy();

    const svg = wrapper.find("svg");
    expect(svg.attributes("role")).toBe("img");
    expect(svg.attributes("aria-label")).toContain("Request flow");
    expect(svg.attributes("aria-describedby")).toBe(id);
    expect(svg.attributes("focusable")).toBe("false");
  });

  it("passes the diagram-label audit", () => {
    const wrapper = mountWithSvg();
    expect(auditDiagramLabels(wrapper.element)).toEqual([]);
  });
});
