/**
 * Component tests for <ProgressTracker> — covers the floating progress
 * widget that reads/writes localStorage to track reading progress.
 *
 * Run with:  npx vitest run tests/components/ProgressTracker.spec.ts
 *
 * What's verified:
 *   • Renders when showWidget=true
 *   • Renders nothing when showWidget=false
 *   • Panel hidden by default (isOpen=false)
 *   • Clicking pill opens/closes the panel
 *   • Panel role and aria attributes
 *   • currentPath button visibility
 *   • Mark current page complete / incomplete toggle
 *   • Empty state when no pages completed
 *   • Reset button two-step confirmation
 *   • globalPercent shown in pill
 */

import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import ProgressTracker from "../../.vitepress/theme/components/ProgressTracker.vue";

/** Helper: open the panel by clicking the pill button. */
async function openPanel(wrapper: ReturnType<typeof mount>) {
  await wrapper.find(".prog-tracker__pill").trigger("click");
}

beforeEach(() => {
  localStorage.clear();
});

describe("ProgressTracker — rendering", () => {
  it("renders root element with role='complementary' when showWidget=true", () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    const root = wrapper.find('[role="complementary"]');
    expect(root.exists()).toBe(true);
    expect(root.attributes("aria-label")).toBe("Reading progress");
  });

  it("renders nothing when showWidget=false", () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: false },
    });
    // v-if="showWidget" means the outer div is not rendered at all
    expect(wrapper.find(".prog-tracker").exists()).toBe(false);
  });

  it("shows globalPercent (0%) in pill text when nothing is complete", () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    const pillText = wrapper.find(".prog-tracker__pill-text");
    expect(pillText.text()).toContain("0%");
  });
});

describe("ProgressTracker — panel visibility", () => {
  it("panel is hidden by default (no prog-tracker-panel element)", () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    expect(wrapper.find("#prog-tracker-panel").exists()).toBe(false);
  });

  it("clicking the pill button opens the panel", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    expect(wrapper.find("#prog-tracker-panel").exists()).toBe(true);
  });

  it("pill button aria-expanded is false by default", () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    const pill = wrapper.find(".prog-tracker__pill");
    expect(pill.attributes("aria-expanded")).toBe("false");
  });

  it("pill button aria-expanded becomes true when panel is open", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    expect(
      wrapper.find(".prog-tracker__pill").attributes("aria-expanded")
    ).toBe("true");
  });

  it("panel has role='dialog' when open", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    const panel = wrapper.find("#prog-tracker-panel");
    expect(panel.attributes("role")).toBe("dialog");
    expect(panel.attributes("aria-label")).toBe("Progress details");
  });

  it("close button in header closes the panel", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    expect(wrapper.find("#prog-tracker-panel").exists()).toBe(true);
    await wrapper.find(".prog-tracker__close").trigger("click");
    expect(wrapper.find("#prog-tracker-panel").exists()).toBe(false);
  });
});

describe("ProgressTracker — currentPath button", () => {
  it("mark button NOT shown when currentPath is empty (default)", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true, currentPath: "" },
    });
    await openPanel(wrapper);
    expect(wrapper.find(".prog-tracker__mark").exists()).toBe(false);
  });

  it("mark button IS shown when currentPath is set", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true, currentPath: "/some/path" },
    });
    await openPanel(wrapper);
    expect(wrapper.find(".prog-tracker__mark").exists()).toBe(true);
  });

  it("mark button shows 'Mark current page complete' initially", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true, currentPath: "/01-foundations/readme" },
    });
    await openPanel(wrapper);
    const markBtn = wrapper.find(".prog-tracker__mark");
    expect(markBtn.text()).toBe("Mark current page complete");
  });

  it("clicking mark button changes text to '✓ Mark current page incomplete'", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true, currentPath: "/01-foundations/readme" },
    });
    await openPanel(wrapper);
    const markBtn = wrapper.find(".prog-tracker__mark");
    await markBtn.trigger("click");
    expect(wrapper.find(".prog-tracker__mark").text()).toBe(
      "✓ Mark current page incomplete"
    );
  });
});

describe("ProgressTracker — empty state", () => {
  it("shows empty state when no pages completed and no manifest provided", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    expect(wrapper.find(".prog-tracker__empty").exists()).toBe(true);
    expect(wrapper.find(".prog-tracker__empty").text()).toContain(
      "Mark a page complete to start tracking your progress."
    );
  });
});

describe("ProgressTracker — reset behavior", () => {
  it("reset button first click shows 'Click again to confirm'", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true },
    });
    await openPanel(wrapper);
    const resetBtn = wrapper.find(".prog-tracker__reset");
    expect(resetBtn.text()).toBe("Reset progress");
    await resetBtn.trigger("click");
    expect(wrapper.find(".prog-tracker__reset").text()).toBe(
      "Click again to confirm"
    );
  });

  it("reset button second click (confirmReset=true) calls resetAll — completedPaths become empty", async () => {
    const wrapper = mount(ProgressTracker, {
      props: { showWidget: true, currentPath: "/01-foundations/readme" },
    });
    await openPanel(wrapper);

    // Mark current page complete so there's something to reset
    await wrapper.find(".prog-tracker__mark").trigger("click");
    // Confirm the page is now marked (button text changes)
    expect(wrapper.find(".prog-tracker__mark").text()).toBe(
      "✓ Mark current page incomplete"
    );

    // First reset click — arms confirm
    await wrapper.find(".prog-tracker__reset").trigger("click");
    expect(wrapper.find(".prog-tracker__reset").text()).toBe(
      "Click again to confirm"
    );

    // Second reset click — actually resets
    await wrapper.find(".prog-tracker__reset").trigger("click");

    // After reset, button text returns to normal
    expect(wrapper.find(".prog-tracker__reset").text()).toBe("Reset progress");
    // Mark button should now show "complete" again (not "incomplete") proving reset worked
    expect(wrapper.find(".prog-tracker__mark").text()).toBe(
      "Mark current page complete"
    );
  });
});
