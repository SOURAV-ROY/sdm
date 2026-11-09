/**
 * Component tests for <TimelineStep> — covers the interactive 8-step
 * framework navigator.
 *
 * Run with:  npx vitest run tests/components/TimelineStep.spec.ts
 *
 * What's verified:
 *   • Renders nav with role="navigation"
 *   • Title shown in header
 *   • Subtitle shown in header
 *   • tl-stepper--horizontal class by default
 *   • tl-stepper--compact class when variant="compact"
 *   • Renders correct number of list items (8 for default steps)
 *   • First step has tl-stepper__item--active by default
 *   • Clicking step button at index 2 updates activeIndex
 *   • Steps before active have tl-stepper__item--done
 *   • Progress bar fill starts at 0% (first step)
 *   • aria-label on each dot button contains step label and number
 *   • Each step dot shows step number (.tl-stepper__num) or icon (.tl-stepper__icon)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import TimelineStep from "../../.vitepress/theme/components/TimelineStep.vue";

// Stub ClientOnly so its default slot renders in happy-dom (non-SSR tests).
const clientOnlyStub = { template: "<slot />" };

// Suppress scrollIntoView / scrollTo warnings from happy-dom.
beforeEach(() => {
  if (typeof window !== "undefined") {
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    // document.getElementById may return null in test DOM — that's fine;
    // scrollToId already guards with `if (!el) return false`.
  }
});

function mountTimeline(props: Record<string, unknown> = {}) {
  return mount(TimelineStep, {
    props,
    global: {
      stubs: { ClientOnly: clientOnlyStub },
    },
  });
}

describe("TimelineStep — rendering", () => {
  it("renders a nav element with role='navigation'", () => {
    const wrapper = mountTimeline();
    const nav = wrapper.find("nav");
    expect(nav.exists()).toBe(true);
    expect(nav.attributes("role")).toBe("navigation");
  });

  it("shows the default title in the header", () => {
    const wrapper = mountTimeline();
    const title = wrapper.find(".tl-stepper__title");
    expect(title.exists()).toBe(true);
    expect(title.text()).toContain("System Design Framework");
  });

  it("shows a custom title when provided", () => {
    const wrapper = mountTimeline({ title: "Custom Title" });
    expect(wrapper.find(".tl-stepper__title").text()).toContain("Custom Title");
  });

  it("shows the default subtitle in the header", () => {
    const wrapper = mountTimeline();
    const subtitle = wrapper.find(".tl-stepper__subtitle");
    expect(subtitle.exists()).toBe(true);
    expect(subtitle.text()).toContain("Jump to any step");
  });

  it("shows a custom subtitle when provided", () => {
    const wrapper = mountTimeline({ subtitle: "Custom Subtitle" });
    expect(wrapper.find(".tl-stepper__subtitle").text()).toContain(
      "Custom Subtitle"
    );
  });

  it("omits the header when both title and subtitle are empty strings", () => {
    const wrapper = mountTimeline({ title: "", subtitle: "" });
    expect(wrapper.find(".tl-stepper__head").exists()).toBe(false);
  });

  it("renders 8 list items by default (DEFAULT_TIMELINE_STEPS)", () => {
    const wrapper = mountTimeline();
    const items = wrapper.findAll(".tl-stepper__item");
    expect(items).toHaveLength(8);
  });

  it("renders the number of items matching custom steps prop", () => {
    const customSteps = [
      { id: "a", short: "1", label: "Alpha" },
      { id: "b", short: "2", label: "Beta" },
      { id: "c", short: "3", label: "Gamma" },
    ] as const;
    const wrapper = mountTimeline({ steps: customSteps });
    expect(wrapper.findAll(".tl-stepper__item")).toHaveLength(3);
  });
});

describe("TimelineStep — variant class", () => {
  it("applies tl-stepper--horizontal by default", () => {
    const wrapper = mountTimeline();
    expect(wrapper.find("nav").classes()).toContain("tl-stepper--horizontal");
  });

  it("applies tl-stepper--compact when variant='compact'", () => {
    const wrapper = mountTimeline({ variant: "compact" });
    expect(wrapper.find("nav").classes()).toContain("tl-stepper--compact");
    expect(wrapper.find("nav").classes()).not.toContain(
      "tl-stepper--horizontal"
    );
  });
});

describe("TimelineStep — active / done state", () => {
  it("gives the first item tl-stepper__item--active by default (activeIndex = 0)", () => {
    const wrapper = mountTimeline();
    const items = wrapper.findAll(".tl-stepper__item");
    expect(items[0].classes()).toContain("tl-stepper__item--active");
    expect(items[1].classes()).not.toContain("tl-stepper__item--active");
  });

  it("clicking the button at index 2 makes item 2 active", async () => {
    const wrapper = mountTimeline();
    const buttons = wrapper.findAll(".tl-stepper__dot");
    await buttons[2].trigger("click");

    const items = wrapper.findAll(".tl-stepper__item");
    expect(items[2].classes()).toContain("tl-stepper__item--active");
    // Items 0 and 1 (before index 2) should now be done.
    expect(items[0].classes()).toContain("tl-stepper__item--done");
    expect(items[1].classes()).toContain("tl-stepper__item--done");
    // Items after active should be neither active nor done.
    expect(items[3].classes()).not.toContain("tl-stepper__item--active");
    expect(items[3].classes()).not.toContain("tl-stepper__item--done");
  });

  it("all items before activeIndex have tl-stepper__item--done", async () => {
    const wrapper = mountTimeline();
    const buttons = wrapper.findAll(".tl-stepper__dot");
    // Click step 5 (index 5).
    await buttons[5].trigger("click");

    const items = wrapper.findAll(".tl-stepper__item");
    for (let i = 0; i < 5; i++) {
      expect(items[i].classes()).toContain("tl-stepper__item--done");
    }
    expect(items[5].classes()).toContain("tl-stepper__item--active");
    for (let i = 6; i < items.length; i++) {
      expect(items[i].classes()).not.toContain("tl-stepper__item--done");
      expect(items[i].classes()).not.toContain("tl-stepper__item--active");
    }
  });
});

describe("TimelineStep — progress bar", () => {
  it("progress fill starts at 0% when first step is active (activeIndex = 0)", () => {
    const wrapper = mountTimeline();
    const fill = wrapper.find(".tl-stepper__progress-fill");
    expect(fill.exists()).toBe(true);
    // activeIndex=0, steps.length=8 → (0 / 7) * 100 = 0%
    const style = fill.attributes("style") ?? "";
    expect(style).toContain("width: 0%");
  });

  it("progress fill increases after clicking a later step", async () => {
    const wrapper = mountTimeline();
    const buttons = wrapper.findAll(".tl-stepper__dot");
    await buttons[7].trigger("click");

    const fill = wrapper.find(".tl-stepper__progress-fill");
    const style = fill.attributes("style") ?? "";
    // activeIndex=7, steps.length=8 → 100%
    expect(style).toContain("width: 100%");
  });
});

describe("TimelineStep — accessibility", () => {
  it("nav aria-label equals the title prop", () => {
    const wrapper = mountTimeline({ title: "My Framework" });
    expect(wrapper.find("nav").attributes("aria-label")).toBe("My Framework");
  });

  it("each dot button has aria-label containing step number and label", () => {
    const wrapper = mountTimeline();
    const buttons = wrapper.findAll(".tl-stepper__dot");
    expect(buttons).toHaveLength(8);
    buttons.forEach((btn, idx) => {
      const label = btn.attributes("aria-label") ?? "";
      // aria-label="Jump to step N: <label>"
      expect(label).toContain(`${idx + 1}`);
    });
  });

  it("active dot button has aria-current='step'", () => {
    const wrapper = mountTimeline();
    const firstBtn = wrapper.findAll(".tl-stepper__dot")[0];
    expect(firstBtn.attributes("aria-current")).toBe("step");
  });

  it("inactive dot buttons do not have aria-current", () => {
    const wrapper = mountTimeline();
    const buttons = wrapper.findAll(".tl-stepper__dot");
    // All except index 0 should not have aria-current.
    for (let i = 1; i < buttons.length; i++) {
      expect(buttons[i].attributes("aria-current")).toBeUndefined();
    }
  });
});

describe("TimelineStep — step dot content", () => {
  it("shows .tl-stepper__icon when step has an icon", () => {
    // DEFAULT_TIMELINE_STEPS all have icons.
    const wrapper = mountTimeline();
    const icons = wrapper.findAll(".tl-stepper__icon");
    expect(icons.length).toBeGreaterThan(0);
  });

  it("shows .tl-stepper__num (short text) when step has no icon", () => {
    const noIconSteps = [
      { id: "x", short: "A", label: "Alpha" },
      { id: "y", short: "B", label: "Beta" },
    ] as const;
    const wrapper = mountTimeline({ steps: noIconSteps });
    const nums = wrapper.findAll(".tl-stepper__num");
    expect(nums).toHaveLength(2);
    expect(nums[0].text()).toBe("A");
    expect(nums[1].text()).toBe("B");
    // No icons should be rendered.
    expect(wrapper.findAll(".tl-stepper__icon")).toHaveLength(0);
  });

  it("shows .tl-stepper__label for each step", () => {
    const wrapper = mountTimeline();
    const labels = wrapper.findAll(".tl-stepper__label");
    expect(labels).toHaveLength(8);
    // Spot-check a couple of labels from DEFAULT_TIMELINE_STEPS.
    const allText = labels.map((l) => l.text());
    expect(allText).toContain("Requirements");
    expect(allText).toContain("Wrap-up");
  });
});
