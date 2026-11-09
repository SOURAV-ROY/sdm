/**
 * Component tests for <ConceptCard> — covers the glassmorphism concept
 * card used in VitePress markdown pages.
 *
 * Run with:  npx vitest run tests/components/ConceptCard.spec.ts
 *
 * What's verified:
 *   • Renders title text
 *   • Renders icon when provided, absent when not
 *   • Sets data-difficulty attribute correctly
 *   • Difficulty badge text and title attribute
 *   • Tags rendered as <li> items
 *   • No footer when no tags and no footer slot
 *   • Footer present when tags provided
 *   • Default slot content in .concept-card__body
 *   • role="article" on root
 *   • aria-labelledby matches the h3's id
 *   • No icon element when icon prop is empty
 *   • Footer slot renders inside .concept-card__actions
 */

import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ConceptCard from "../../.vitepress/theme/components/ConceptCard.vue";

describe("ConceptCard — rendering", () => {
  it("renders title text", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "DNS Lookup" },
    });
    expect(wrapper.text()).toContain("DNS Lookup");
  });

  it("renders icon span when icon prop is provided", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", icon: "🔍" },
    });
    const icon = wrapper.find(".concept-card__icon");
    expect(icon.exists()).toBe(true);
    expect(icon.text()).toBe("🔍");
  });

  it("does not render icon span when icon prop is empty string", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", icon: "" },
    });
    expect(wrapper.find(".concept-card__icon").exists()).toBe(false);
  });

  it("does not render icon span when icon prop is omitted", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
    });
    expect(wrapper.find(".concept-card__icon").exists()).toBe(false);
  });

  it("sets data-difficulty attribute to the provided difficulty value", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", difficulty: "advanced" },
    });
    expect(wrapper.attributes("data-difficulty")).toBe("advanced");
  });

  it("sets data-difficulty to 'beginner' by default", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
    });
    expect(wrapper.attributes("data-difficulty")).toBe("beginner");
  });

  it("renders difficulty badge .concept-card__diff with difficulty text", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", difficulty: "intermediate" },
    });
    const badge = wrapper.find(".concept-card__diff");
    expect(badge.exists()).toBe(true);
    expect(badge.text()).toBe("intermediate");
  });

  it("difficulty badge has correct title attribute", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", difficulty: "advanced" },
    });
    const badge = wrapper.find(".concept-card__diff");
    expect(badge.attributes("title")).toBe("Difficulty: advanced");
  });

  it("renders tags as <li> items inside .concept-card__tags", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", tags: ["networking", "dns", "infrastructure"] },
    });
    const tagList = wrapper.find(".concept-card__tags");
    expect(tagList.exists()).toBe(true);
    const items = tagList.findAll(".concept-card__tag");
    expect(items).toHaveLength(3);
    expect(items[0].text()).toBe("networking");
    expect(items[1].text()).toBe("dns");
    expect(items[2].text()).toBe("infrastructure");
  });

  it("renders default slot content inside .concept-card__body", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
      slots: { default: "<p>Body content here</p>" },
    });
    const body = wrapper.find(".concept-card__body");
    expect(body.exists()).toBe(true);
    expect(body.text()).toContain("Body content here");
  });

  it("does not render .concept-card__body when no default slot is provided", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
    });
    expect(wrapper.find(".concept-card__body").exists()).toBe(false);
  });
});

describe("ConceptCard — footer behavior", () => {
  it("does not render footer when no tags and no footer slot", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", tags: [] },
    });
    expect(wrapper.find(".concept-card__foot").exists()).toBe(false);
  });

  it("renders footer when tags are provided", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", tags: ["cache"] },
    });
    expect(wrapper.find(".concept-card__foot").exists()).toBe(true);
  });

  it("renders footer slot content inside .concept-card__actions", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
      slots: { footer: `<a href="/read-more">Read more</a>` },
    });
    const actions = wrapper.find(".concept-card__actions");
    expect(actions.exists()).toBe(true);
    expect(actions.text()).toContain("Read more");
  });

  it("renders both tags and footer slot when both provided", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", tags: ["distributed"] },
      slots: { footer: `<a href="#">Link</a>` },
    });
    expect(wrapper.find(".concept-card__tags").exists()).toBe(true);
    expect(wrapper.find(".concept-card__actions").exists()).toBe(true);
  });
});

describe("ConceptCard — accessibility", () => {
  it("has role='article' on the root element", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test" },
    });
    expect(wrapper.attributes("role")).toBe("article");
  });

  it("aria-labelledby on root matches the h3's id", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "My Concept" },
    });
    const labelledBy = wrapper.attributes("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    const h3 = wrapper.find("h3.concept-card__title");
    expect(h3.exists()).toBe(true);
    expect(h3.attributes("id")).toBe(labelledBy);
  });

  it("icon span has aria-hidden='true'", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", icon: "🔍" },
    });
    const icon = wrapper.find(".concept-card__icon");
    expect(icon.attributes("aria-hidden")).toBe("true");
  });

  it("tags list has aria-label='Tags'", () => {
    const wrapper = mount(ConceptCard, {
      props: { title: "Test", tags: ["foo"] },
    });
    const ul = wrapper.find(".concept-card__tags");
    expect(ul.attributes("aria-label")).toBe("Tags");
  });
});
