/**
 * Component tests for <DifficultyBadge> — covers the color-coded difficulty
 * chip used throughout VitePress pages.
 *
 * Run with:  npx vitest run tests/components/DifficultyBadge.spec.ts
 *
 * What's verified:
 *   • Renders without crashing with default props
 *   • role="img" on root element
 *   • data-level attribute set to normalized level
 *   • diff-badge--beginner class for beginner level
 *   • diff-badge--intermediate class for intermediate (default)
 *   • diff-badge--advanced class for advanced level
 *   • diff-badge--sm by default, diff-badge--lg when size="lg"
 *   • aria-label contains "Difficulty:" and "experience"
 *   • .diff-badge__label text matches the level label
 *   • .diff-badge__tooltip exists and has role="tooltip"
 *   • .diff-badge__inline NOT shown when showDescription=false
 *   • .diff-badge__inline IS shown when showDescription=true
 *   • Invalid level defaults to "intermediate"
 */

import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import DifficultyBadge from "../../.vitepress/theme/components/DifficultyBadge.vue";

describe("DifficultyBadge — rendering", () => {
  it("renders without crashing with default props", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.exists()).toBe(true);
  });

  it("has role='img' on the root element", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.attributes("role")).toBe("img");
  });

  it("sets data-level attribute to the normalized level", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "beginner" } });
    expect(wrapper.attributes("data-level")).toBe("beginner");
  });

  it("sets data-level='intermediate' by default", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.attributes("data-level")).toBe("intermediate");
  });

  it("applies diff-badge--beginner class for beginner level", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "beginner" } });
    expect(wrapper.classes()).toContain("diff-badge--beginner");
  });

  it("applies diff-badge--intermediate class for intermediate level (default)", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.classes()).toContain("diff-badge--intermediate");
  });

  it("applies diff-badge--intermediate when level='intermediate'", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "intermediate" },
    });
    expect(wrapper.classes()).toContain("diff-badge--intermediate");
  });

  it("applies diff-badge--advanced class for advanced level", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "advanced" } });
    expect(wrapper.classes()).toContain("diff-badge--advanced");
  });

  it("applies diff-badge--sm class by default", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.classes()).toContain("diff-badge--sm");
  });

  it("applies diff-badge--lg class when size='lg'", () => {
    const wrapper = mount(DifficultyBadge, { props: { size: "lg" } });
    expect(wrapper.classes()).toContain("diff-badge--lg");
  });

  it("does not apply diff-badge--lg when size is default", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.classes()).not.toContain("diff-badge--lg");
  });
});

describe("DifficultyBadge — aria & accessibility", () => {
  it("aria-label contains 'Difficulty:'", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.attributes("aria-label")).toContain("Difficulty:");
  });

  it("aria-label contains 'experience'", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.attributes("aria-label")).toContain("experience");
  });

  it("aria-label contains the level label for beginner", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "beginner" } });
    expect(wrapper.attributes("aria-label")).toContain("Beginner");
  });

  it("aria-label contains the level label for advanced", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "advanced" } });
    expect(wrapper.attributes("aria-label")).toContain("Advanced");
  });
});

describe("DifficultyBadge — label content", () => {
  it(".diff-badge__label text is 'Beginner' for beginner level", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "beginner" } });
    const label = wrapper.find(".diff-badge__label");
    expect(label.exists()).toBe(true);
    expect(label.text()).toBe("Beginner");
  });

  it(".diff-badge__label text is 'Intermediate' for intermediate level", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "intermediate" },
    });
    const label = wrapper.find(".diff-badge__label");
    expect(label.text()).toBe("Intermediate");
  });

  it(".diff-badge__label text is 'Advanced' for advanced level", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "advanced" } });
    const label = wrapper.find(".diff-badge__label");
    expect(label.text()).toBe("Advanced");
  });
});

describe("DifficultyBadge — tooltip", () => {
  it(".diff-badge__tooltip exists in the DOM", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.find(".diff-badge__tooltip").exists()).toBe(true);
  });

  it(".diff-badge__tooltip has role='tooltip'", () => {
    const wrapper = mount(DifficultyBadge);
    const tooltip = wrapper.find(".diff-badge__tooltip");
    expect(tooltip.attributes("role")).toBe("tooltip");
  });

  it(".diff-badge__tooltip contains the level label", () => {
    const wrapper = mount(DifficultyBadge, { props: { level: "advanced" } });
    const tooltip = wrapper.find(".diff-badge__tooltip");
    expect(tooltip.text()).toContain("Advanced");
  });
});

describe("DifficultyBadge — showDescription", () => {
  it(".diff-badge__inline is NOT rendered when showDescription=false (default)", () => {
    const wrapper = mount(DifficultyBadge);
    expect(wrapper.find(".diff-badge__inline").exists()).toBe(false);
  });

  it(".diff-badge__inline is NOT rendered when showDescription explicitly false", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { showDescription: false },
    });
    expect(wrapper.find(".diff-badge__inline").exists()).toBe(false);
  });

  it(".diff-badge__inline IS rendered when showDescription=true", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { showDescription: true },
    });
    expect(wrapper.find(".diff-badge__inline").exists()).toBe(true);
  });

  it(".diff-badge__inline contains description text when showDescription=true", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "beginner", showDescription: true },
    });
    const inline = wrapper.find(".diff-badge__inline");
    // Beginner description: "Foundational concepts explained from first principles..."
    expect(inline.text()).toContain("Foundational");
  });

  it(".diff-badge__inline description text changes with level", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "intermediate", showDescription: true },
    });
    const inline = wrapper.find(".diff-badge__inline");
    // Intermediate description: "Builds on the foundations..."
    expect(inline.text()).toContain("Builds on the foundations");
  });
});

describe("DifficultyBadge — invalid level handling", () => {
  it("invalid level string defaults to 'intermediate'", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "expert" as any },
    });
    expect(wrapper.attributes("data-level")).toBe("intermediate");
    expect(wrapper.classes()).toContain("diff-badge--intermediate");
  });

  it("empty string level defaults to 'intermediate'", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "" as any },
    });
    expect(wrapper.attributes("data-level")).toBe("intermediate");
  });

  it("label shows 'Intermediate' for invalid level", () => {
    const wrapper = mount(DifficultyBadge, {
      props: { level: "unknown" as any },
    });
    expect(wrapper.find(".diff-badge__label").text()).toBe("Intermediate");
  });
});
