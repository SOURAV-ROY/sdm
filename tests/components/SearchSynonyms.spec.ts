import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import SearchSynonyms from "../../.vitepress/theme/components/SearchSynonyms.vue";
import { SEARCH_SYNONYM_GROUPS } from "../../.vitepress/theme/composables/useSearch";

describe("<SearchSynonyms /> Component (Task 3.1.6)", () => {
  it("renders a collapsed <details> panel with a labelled summary", () => {
    const wrapper = mount(SearchSynonyms);

    const details = wrapper.find("details.sdm-search-synonyms");
    expect(details.exists()).toBe(true);
    expect(details.attributes("open")).toBeUndefined();

    const summary = wrapper.find("summary");
    expect(summary.exists()).toBe(true);
    expect(summary.text()).toContain("Search tips");
    expect(summary.text()).toContain(String(SEARCH_SYNONYM_GROUPS.length));
  });

  it("honours the open prop", () => {
    const wrapper = mount(SearchSynonyms, { props: { open: true } });
    expect(wrapper.find("details").attributes("open")).toBeDefined();
  });

  it("renders only `limit` dictionary groups", () => {
    const wrapper = mount(SearchSynonyms, { props: { limit: 3 } });
    expect(wrapper.findAll(".sdm-search-synonyms__item").length).toBe(3);

    const all = mount(SearchSynonyms, {
      props: { limit: SEARCH_SYNONYM_GROUPS.length + 5 },
    });
    expect(all.findAll(".sdm-search-synonyms__item").length).toBe(
      SEARCH_SYNONYM_GROUPS.length
    );
  });

  it("shows the task's canonical example and its aliases", () => {
    const wrapper = mount(SearchSynonyms);
    const text = wrapper.text();

    expect(text).toContain("consistent hashing");
    expect(text).toContain("consistent hash");
    expect(wrapper.find(".sdm-search-synonyms__hint").text()).toContain(
      "consistent hash ring"
    );
  });

  it("highlights query terms with <mark> instead of v-html", () => {
    const wrapper = mount(SearchSynonyms, {
      props: { query: "consistent hashing", open: true },
    });

    const marks = wrapper.findAll("mark.sdm-search-synonyms__mark");
    expect(marks.length).toBeGreaterThan(0);
    expect(marks[0].text().toLowerCase()).toContain("consistent");
    expect(wrapper.html()).not.toContain("<script");
  });

  it("emits select with the canonical phrase on click", async () => {
    const wrapper = mount(SearchSynonyms);

    await wrapper.find(".sdm-search-synonyms__canonical").trigger("click");
    expect(wrapper.emitted("select")?.[0]).toEqual([
      SEARCH_SYNONYM_GROUPS[0].canonical,
    ]);
  });

  it("emits select with an alias phrase on click", async () => {
    const wrapper = mount(SearchSynonyms);

    const alias = SEARCH_SYNONYM_GROUPS[0].aliases[0];
    await wrapper.find(".sdm-search-synonyms__alias").trigger("click");
    expect(wrapper.emitted("select")?.[0]).toEqual([alias]);
  });

  it("uses native buttons with descriptive title attributes", () => {
    const wrapper = mount(SearchSynonyms);

    const canonical = wrapper.find(".sdm-search-synonyms__canonical");
    expect(canonical.element.tagName).toBe("BUTTON");
    expect(canonical.attributes("type")).toBe("button");
    expect(canonical.attributes("title")).toMatch(/^Search for /);

    const alias = wrapper.find(".sdm-search-synonyms__alias");
    expect(alias.element.tagName).toBe("BUTTON");
    expect(alias.attributes("title")).toMatch(/^Search for /);
  });

  it("mounts without browser globals (SSR-safe markup)", () => {
    expect(() => mount(SearchSynonyms)).not.toThrow();
    expect(wrapperHtmlContainsList()).toBe(true);
  });
});

function wrapperHtmlContainsList() {
  const wrapper = mount(SearchSynonyms);
  return wrapper.find("ul[role='list']").exists();
}
