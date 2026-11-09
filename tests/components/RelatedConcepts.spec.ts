/**
 * Component tests for <RelatedConcepts> — covers the chip strip that
 * links to related pages resolved from a frontmatter `related:` field.
 *
 * Run with:  npx vitest run tests/components/RelatedConcepts.spec.ts
 *
 * What's verified:
 *   • Renders nothing when fewer than RELATED_MIN items (empty array)
 *   • Renders <aside> when items meet the threshold
 *   • Title shown / hidden based on prop
 *   • Chip count badge matches number of rendered items
 *   • Each chip has correct href
 *   • Chip label shows concept title
 *   • Layout classes (rc--grid / rc--row)
 *   • max prop limits number of rendered chips
 *   • Icon span shown only when concept has icon
 *   • Description tooltip (.rc__preview) shown when concept has description
 *   • .rc__item--active added when chip is focused
 *   • role="complementary" on root aside
 */

import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import RelatedConcepts from "../../.vitepress/theme/components/RelatedConcepts.vue";

/** Three valid string slugs — resolves to 3 RelatedConcept items. */
const THREE_SLUGS = [
  "01-foundations/scalability",
  "02-scalability/load-balancing",
  "03-databases/sql-vs-nosql",
];

/** Seven slugs for testing the max prop. */
const SEVEN_SLUGS = [
  "01-foundations/scalability",
  "02-scalability/load-balancing",
  "03-databases/sql-vs-nosql",
  "04-caching/redis",
  "05-messaging/kafka",
  "06-storage/blob-storage",
  "07-real-world-systems/twitter-clone",
];

/** Rich object items with icons and descriptions. */
const RICH_ITEMS = [
  {
    slug: "01-foundations/scalability",
    title: "Scalability",
    icon: "⚡",
    description: "How systems grow under load",
  },
  {
    slug: "02-scalability/load-balancing",
    title: "Load Balancing",
    description: "Distributing requests evenly",
  },
  {
    slug: "03-databases/sql-vs-nosql",
    title: "SQL vs NoSQL",
    // no icon, no description
  },
];

describe("RelatedConcepts — rendering threshold", () => {
  it("renders nothing (no aside) when related is empty", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: [] },
    });
    expect(wrapper.find("aside").exists()).toBe(false);
  });

  it("renders nothing when related is not provided (default empty)", () => {
    const wrapper = mount(RelatedConcepts);
    expect(wrapper.find("aside").exists()).toBe(false);
  });

  it("renders <aside> when at least 1 item provided (RELATED_MIN=1)", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: ["01-foundations/scalability"] },
    });
    expect(wrapper.find("aside").exists()).toBe(true);
  });

  it("renders <aside> when 3 or more items provided", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    expect(wrapper.find("aside").exists()).toBe(true);
  });

  it("root aside has role='complementary'", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const aside = wrapper.find("aside");
    expect(aside.attributes("role")).toBe("complementary");
  });
});

describe("RelatedConcepts — header / title", () => {
  it("shows title in header when title prop is set (default)", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, title: "Related concepts" },
    });
    expect(wrapper.find(".rc__head").exists()).toBe(true);
    expect(wrapper.find(".rc__title").text()).toBe("Related concepts");
  });

  it("hides header when title is empty string", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, title: "" },
    });
    // v-if="title" on header — empty string is falsy
    expect(wrapper.find(".rc__head").exists()).toBe(false);
  });

  it("shows custom title text", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, title: "See also" },
    });
    expect(wrapper.find(".rc__title").text()).toBe("See also");
  });

  it("chip count badge matches number of rendered concepts", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const count = wrapper.find(".rc__count");
    expect(count.exists()).toBe(true);
    expect(count.text()).toBe("3");
  });
});

describe("RelatedConcepts — chip list", () => {
  it("renders a chip (li + a) for each concept", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const items = wrapper.findAll(".rc__item");
    expect(items).toHaveLength(3);
  });

  it("each chip <a> has the correct href derived from slug", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const links = wrapper.findAll(".rc__chip");
    // "01-foundations/scalability" → "/01-foundations/scalability"
    expect(links[0].attributes("href")).toBe("/01-foundations/scalability");
    // "02-scalability/load-balancing" → "/02-scalability/load-balancing"
    expect(links[1].attributes("href")).toBe("/02-scalability/load-balancing");
    // "03-databases/sql-vs-nosql" → "/03-databases/sql-vs-nosql"
    expect(links[2].attributes("href")).toBe("/03-databases/sql-vs-nosql");
  });

  it("chip label (.rc__chip-label) shows the humanized concept title", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const labels = wrapper.findAll(".rc__chip-label");
    // "01-foundations/scalability" → last segment "scalability" → "Scalability"
    expect(labels[0].text()).toBe("Scalability");
    // "02-scalability/load-balancing" → "Load Balancing"
    expect(labels[1].text()).toBe("Load Balancing");
    // "03-databases/sql-vs-nosql" → "Sql Vs Nosql"
    expect(labels[2].text()).toMatch(/Sql|sql/i);
  });
});

describe("RelatedConcepts — layout classes", () => {
  it("adds rc--grid class when layout='grid'", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, layout: "grid" },
    });
    expect(wrapper.find("aside").classes()).toContain("rc--grid");
  });

  it("adds rc--row class when layout='row'", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, layout: "row" },
    });
    expect(wrapper.find("aside").classes()).toContain("rc--row");
  });

  it("auto layout uses rc--row for 4 or fewer concepts", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS, layout: "auto" },
    });
    // 3 items ≤ 4, so auto → rc--row
    expect(wrapper.find("aside").classes()).toContain("rc--row");
  });

  it("auto layout uses rc--grid for more than 4 concepts", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: SEVEN_SLUGS.slice(0, 5), layout: "auto" },
    });
    // 5 items > 4, so auto → rc--grid
    expect(wrapper.find("aside").classes()).toContain("rc--grid");
  });
});

describe("RelatedConcepts — max prop", () => {
  it("max prop limits number of rendered chips (7 items, max=4 → 4 chips)", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: SEVEN_SLUGS, max: 4 },
    });
    const items = wrapper.findAll(".rc__item");
    expect(items).toHaveLength(4);
  });

  it("count badge reflects the actual capped count", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: SEVEN_SLUGS, max: 4 },
    });
    expect(wrapper.find(".rc__count").text()).toBe("4");
  });
});

describe("RelatedConcepts — icon and description", () => {
  it("shows .rc__chip-icon span when concept has an icon", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: RICH_ITEMS },
    });
    const items = wrapper.findAll(".rc__item");
    // First item has icon "⚡"
    expect(items[0].find(".rc__chip-icon").exists()).toBe(true);
    expect(items[0].find(".rc__chip-icon").text()).toBe("⚡");
  });

  it("does NOT show .rc__chip-icon when concept has no icon", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: RICH_ITEMS },
    });
    const items = wrapper.findAll(".rc__item");
    // Second item has no icon
    expect(items[1].find(".rc__chip-icon").exists()).toBe(false);
    // Third item has no icon
    expect(items[2].find(".rc__chip-icon").exists()).toBe(false);
  });

  it("shows .rc__preview tooltip when concept has description", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: RICH_ITEMS },
    });
    const items = wrapper.findAll(".rc__item");
    // First item has description
    expect(items[0].find(".rc__preview").exists()).toBe(true);
    expect(items[0].find(".rc__preview").text()).toContain(
      "How systems grow under load"
    );
    // Second item has description
    expect(items[1].find(".rc__preview").exists()).toBe(true);
  });

  it("does NOT show .rc__preview when concept has no description", () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: RICH_ITEMS },
    });
    const items = wrapper.findAll(".rc__item");
    // Third item has no description
    expect(items[2].find(".rc__preview").exists()).toBe(false);
  });
});

describe("RelatedConcepts — focus tracking", () => {
  it("adds .rc__item--active class when chip is focused", async () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const items = wrapper.findAll(".rc__item");
    expect(items[0].classes()).not.toContain("rc__item--active");

    // Trigger focus on the anchor inside item[0]
    await items[0].find(".rc__chip").trigger("focus");
    expect(wrapper.findAll(".rc__item")[0].classes()).toContain(
      "rc__item--active"
    );
  });

  it("removes .rc__item--active class when chip is blurred", async () => {
    const wrapper = mount(RelatedConcepts, {
      props: { related: THREE_SLUGS },
    });
    const items = wrapper.findAll(".rc__item");

    await items[0].find(".rc__chip").trigger("focus");
    expect(wrapper.findAll(".rc__item")[0].classes()).toContain(
      "rc__item--active"
    );

    await items[0].find(".rc__chip").trigger("blur");
    expect(wrapper.findAll(".rc__item")[0].classes()).not.toContain(
      "rc__item--active"
    );
  });
});
