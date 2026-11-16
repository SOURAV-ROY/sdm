import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import ReadingTime from "../../.vitepress/theme/components/ReadingTime.vue";

describe("<ReadingTime /> Component (Task 3.1.4)", () => {
  it("renders with manual words and minutes props", () => {
    const wrapper = mount(ReadingTime, {
      props: {
        words: 800,
        minutes: 4,
      },
    });

    expect(wrapper.find(".sdm-reading-time").exists()).toBe(true);
    expect(wrapper.find(".sdm-reading-time__minutes").text()).toBe(
      "4 min read"
    );
    expect(wrapper.find(".sdm-reading-time__words").text()).toContain(
      "800 words"
    );
    expect(wrapper.find(".sdm-reading-time__wpm-hint").text()).toContain(
      "(200 wpm)"
    );
    expect(wrapper.attributes("role")).toBe("status");
    expect(wrapper.attributes("aria-label")).toContain("4 minutes");
  });

  it("calculates reading time from content prop using words / 200wpm", () => {
    const content = new Array(600).fill("microservices").join(" ");
    const wrapper = mount(ReadingTime, {
      props: {
        content,
        wpm: 200,
      },
    });

    expect(wrapper.find(".sdm-reading-time__minutes").text()).toBe(
      "3 min read"
    );
    expect(wrapper.find(".sdm-reading-time__words").text()).toContain(
      "600 words"
    );
  });

  it("hides word count when showWords is false", () => {
    const wrapper = mount(ReadingTime, {
      props: {
        words: 450,
        minutes: 3,
        showWords: false,
      },
    });

    expect(wrapper.find(".sdm-reading-time__minutes").text()).toBe(
      "3 min read"
    );
    expect(wrapper.find(".sdm-reading-time__words").exists()).toBe(false);
  });

  it("applies compact variant when compact prop is true", () => {
    const wrapper = mount(ReadingTime, {
      props: {
        words: 300,
        minutes: 2,
        compact: true,
      },
    });

    expect(wrapper.classes()).toContain("sdm-reading-time--compact");
    expect(wrapper.find(".sdm-reading-time__wpm-hint").exists()).toBe(false);
  });

  it("renders 1 min read for single-minute content", () => {
    const wrapper = mount(ReadingTime, {
      props: {
        words: 120,
      },
    });

    expect(wrapper.find(".sdm-reading-time__minutes").text()).toBe(
      "1 min read"
    );
  });

  it("does not render when path is homepage ('/' or 'index')", () => {
    const wrapperSlash = mount(ReadingTime, {
      props: {
        path: "/",
        words: 500,
        minutes: 3,
      },
    });
    expect(wrapperSlash.find(".sdm-reading-time").exists()).toBe(false);

    const wrapperIndex = mount(ReadingTime, {
      props: {
        path: "index",
        words: 500,
        minutes: 3,
      },
    });
    expect(wrapperIndex.find(".sdm-reading-time").exists()).toBe(false);
  });
});
