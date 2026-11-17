import { describe, it, expect, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import SuggestEdit from "../../.vitepress/theme/components/SuggestEdit.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("<SuggestEdit /> Component (Task 3.1.8)", () => {
  it("renders a GitHub edit link for the given source path", () => {
    const wrapper = mount(SuggestEdit, {
      props: { path: "01-foundations/networking.md" },
    });

    const link = wrapper.find("a.sdm-suggest-edit");
    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toBe(
      "https://github.com/SOURAV-ROY/sdm/edit/sourav/01-foundations/networking.md"
    );
  });

  it("uses a safe external-link configuration", () => {
    const wrapper = mount(SuggestEdit, { props: { path: "a.md" } });
    const link = wrapper.find("a");

    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
  });

  it("has an accessible title and aria-label describing the target file", () => {
    const wrapper = mount(SuggestEdit, {
      props: { path: "02-scalability/README.md" },
    });
    const link = wrapper.find("a");

    expect(link.attributes("title")).toContain("02-scalability/README.md");
    expect(link.attributes("aria-label")).toBe(link.attributes("title"));
    expect(link.attributes("aria-label")).toContain("GitHub");
  });

  it("shows the default label and a decorative icon", () => {
    const wrapper = mount(SuggestEdit, { props: { path: "a.md" } });

    expect(wrapper.find(".sdm-suggest-edit__label").text()).toBe(
      "Suggest an edit"
    );
    expect(wrapper.find("svg").attributes("aria-hidden")).toBe("true");
  });

  it("honours repo, branch and label overrides", () => {
    const wrapper = mount(SuggestEdit, {
      props: {
        path: "a.md",
        repo: "me/docs",
        branch: "main",
        label: "Improve this page",
      },
    });

    expect(wrapper.find("a").attributes("href")).toBe(
      "https://github.com/me/docs/edit/main/a.md"
    );
    expect(wrapper.find(".sdm-suggest-edit__label").text()).toBe(
      "Improve this page"
    );
  });

  it("renders nothing when there is no source path", () => {
    const wrapper = mount(SuggestEdit, { props: { path: "" } });
    expect(wrapper.find("a").exists()).toBe(false);
    expect(wrapper.text()).toBe("");
  });

  it("mounts safely without a VitePress app context (SSR-safe)", () => {
    expect(() => mount(SuggestEdit, { props: { path: "a.md" } })).not.toThrow();
  });
});
