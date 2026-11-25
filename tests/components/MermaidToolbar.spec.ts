/**
 * Component tests for <MermaidToolbar> — covers the small floating action bar
 * that appears inside <MermaidBlock> (zoom controls, copy button, text toggle).
 *
 * Run with:  npx vitest run tests/components/MermaidToolbar.spec.ts
 */

import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import MermaidToolbar from "../../.vitepress/theme/components/MermaidToolbar.vue";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mountToolbar(
  props: {
    zoomLevel?: number;
    copyState?: "idle" | "copied" | "error";
    showText?: boolean;
  } = {}
) {
  return mount(MermaidToolbar, {
    props: {
      zoomLevel: props.zoomLevel ?? 1,
      copyState: props.copyState ?? "idle",
      showText: props.showText ?? false,
    },
  });
}

// ─── Rendering ───────────────────────────────────────────────────────────────

describe("MermaidToolbar — rendering", () => {
  it('renders with role="toolbar"', () => {
    const wrapper = mountToolbar();
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(true);
  });

  it("displays 100% when zoomLevel=1", () => {
    const wrapper = mountToolbar({ zoomLevel: 1 });
    const zoomBtn = wrapper.find(".mermaid-toolbar__btn--zoom");
    expect(zoomBtn.text()).toContain("100%");
  });

  it("displays 150% when zoomLevel=1.5", () => {
    const wrapper = mountToolbar({ zoomLevel: 1.5 });
    const zoomBtn = wrapper.find(".mermaid-toolbar__btn--zoom");
    expect(zoomBtn.text()).toContain("150%");
  });

  it("displays 50% when zoomLevel=0.5", () => {
    const wrapper = mountToolbar({ zoomLevel: 0.5 });
    const zoomBtn = wrapper.find(".mermaid-toolbar__btn--zoom");
    expect(zoomBtn.text()).toContain("50%");
  });
});

// ─── Copy button states ───────────────────────────────────────────────────────

describe("MermaidToolbar — icon-only copy button states", () => {
  it('renders an icon only (no visible text) when copyState="idle"', () => {
    const wrapper = mountToolbar({ copyState: "idle" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.text().trim()).toBe("");
    expect(copyBtn.find("svg.mermaid-toolbar__icon").exists()).toBe(true);
    expect(copyBtn.attributes("data-copy-state")).toBe("idle");
    expect(copyBtn.attributes("title")).toBe("Copy diagram source");
  });

  it('renders copied icon state (no visible text) when copyState="copied"', () => {
    const wrapper = mountToolbar({ copyState: "copied" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.text().trim()).toBe("");
    expect(copyBtn.find("svg.mermaid-toolbar__icon").exists()).toBe(true);
    expect(copyBtn.attributes("data-copy-state")).toBe("copied");
    expect(copyBtn.attributes("title")).toBe("Copied!");
  });

  it('renders error icon state (no visible text) when copyState="error"', () => {
    const wrapper = mountToolbar({ copyState: "error" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.text().trim()).toBe("");
    expect(copyBtn.find("svg.mermaid-toolbar__icon").exists()).toBe(true);
    expect(copyBtn.attributes("data-copy-state")).toBe("error");
    expect(copyBtn.attributes("title")).toBe("Failed");
  });
});

// ─── Copy button CSS classes ──────────────────────────────────────────────────

describe("MermaidToolbar — copy button classes", () => {
  it('has class mermaid-toolbar__btn--ok when copyState="copied"', () => {
    const wrapper = mountToolbar({ copyState: "copied" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.classes()).toContain("mermaid-toolbar__btn--ok");
  });

  it('has class mermaid-toolbar__btn--err when copyState="error"', () => {
    const wrapper = mountToolbar({ copyState: "error" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.classes()).toContain("mermaid-toolbar__btn--err");
  });

  it('has no extra state class when copyState="idle"', () => {
    const wrapper = mountToolbar({ copyState: "idle" });
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    expect(copyBtn.classes()).not.toContain("mermaid-toolbar__btn--ok");
    expect(copyBtn.classes()).not.toContain("mermaid-toolbar__btn--err");
  });
});

// ─── Text toggle button ───────────────────────────────────────────────────────

describe("MermaidToolbar — text toggle button", () => {
  it('shows "View text" when showText=false', () => {
    const wrapper = mountToolbar({ showText: false });
    const toggleBtn = wrapper.find("[aria-pressed]");
    expect(toggleBtn.text()).toContain("View text");
  });

  it('shows "Hide text" when showText=true', () => {
    const wrapper = mountToolbar({ showText: true });
    const toggleBtn = wrapper.find("[aria-pressed]");
    expect(toggleBtn.text()).toContain("Hide text");
  });

  it("aria-pressed is false when showText=false", () => {
    const wrapper = mountToolbar({ showText: false });
    const toggleBtn = wrapper.find("[aria-pressed]");
    expect(toggleBtn.attributes("aria-pressed")).toBe("false");
  });

  it("aria-pressed is true when showText=true", () => {
    const wrapper = mountToolbar({ showText: true });
    const toggleBtn = wrapper.find("[aria-pressed]");
    expect(toggleBtn.attributes("aria-pressed")).toBe("true");
  });
});

// ─── Emits ────────────────────────────────────────────────────────────────────

describe("MermaidToolbar — emits", () => {
  it('emits "zoom-in" when the + button is clicked', async () => {
    const wrapper = mountToolbar();
    const zoomInBtn = wrapper.find('[aria-label="Zoom in"]');
    await zoomInBtn.trigger("click");
    expect(wrapper.emitted("zoom-in")).toHaveLength(1);
  });

  it('emits "zoom-out" when the − button is clicked', async () => {
    const wrapper = mountToolbar();
    const zoomOutBtn = wrapper.find('[aria-label="Zoom out"]');
    await zoomOutBtn.trigger("click");
    expect(wrapper.emitted("zoom-out")).toHaveLength(1);
  });

  it('emits "reset" when the zoom-percent button is clicked', async () => {
    const wrapper = mountToolbar();
    const resetBtn = wrapper.find(".mermaid-toolbar__btn--zoom");
    await resetBtn.trigger("click");
    expect(wrapper.emitted("reset")).toHaveLength(1);
  });

  it('emits "copy" when the copy button is clicked', async () => {
    const wrapper = mountToolbar();
    const copyBtn = wrapper.find('[aria-label="Copy diagram source code"]');
    await copyBtn.trigger("click");
    expect(wrapper.emitted("copy")).toHaveLength(1);
  });

  it('emits "toggle-text" when the text-toggle button is clicked', async () => {
    const wrapper = mountToolbar();
    const toggleBtn = wrapper.find("[aria-pressed]");
    await toggleBtn.trigger("click");
    expect(wrapper.emitted("toggle-text")).toHaveLength(1);
  });
});
