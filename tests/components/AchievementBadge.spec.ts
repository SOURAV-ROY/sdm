import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import AchievementBadge from "../../.vitepress/theme/components/AchievementBadge.vue";
import {
  ACHIEVEMENTS_CHANGED_EVENT,
  ACHIEVEMENT_DEFINITIONS,
} from "../../.vitepress/theme/composables/useAchievements";

let wrapper: VueWrapper | undefined;

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useFakeTimers();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  localStorage.clear();
  vi.useRealTimers();
});

describe("<AchievementBadge /> Component (Task 3.2.3)", () => {
  it("starts with an opt-in button and no panel", () => {
    wrapper = mount(AchievementBadge);
    expect(wrapper.find(".sdm-achievements__enable").exists()).toBe(true);
    expect(wrapper.find(".sdm-achievements__panel").exists()).toBe(false);
  });

  it("opt-in opens the panel listing all five achievements", async () => {
    wrapper = mount(AchievementBadge);
    await wrapper.find(".sdm-achievements__enable").trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-achievements__row").exists()).toBe(true);
    const items = wrapper.findAll(".sdm-achievements__item");
    expect(items).toHaveLength(ACHIEVEMENT_DEFINITIONS.length);
    expect(wrapper.text()).toContain("First Steps");
    expect(wrapper.text()).toContain("Completionist");
    expect(wrapper.text()).toContain("Quiz Whiz");
    expect(wrapper.text()).toContain("Visualizer");
    expect(wrapper.text()).toContain("Polyglot");
    expect(localStorage.getItem("sdm:achievements:enabled")).toBe("true");
  });

  it("renders progress counts and a locked icon for unmet badges", async () => {
    wrapper = mount(AchievementBadge);
    await wrapper.find(".sdm-achievements__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const texts = wrapper
      .findAll(".sdm-achievements__progress")
      .map((n) => n.text());
    expect(texts).toContain("0/1");
    expect(texts).toContain("0/10");
    expect(texts).toContain("0/25");
    expect(texts).toContain("0/3");
    expect(wrapper.find(".sdm-achievements__icon").text()).toBe("🔒");
  });

  it("shows an unlocked icon and count when achievements are earned", async () => {
    localStorage.setItem(
      "sdm:xp",
      JSON.stringify({
        total: 10,
        awards: {
          "page:01-foundations/a": {
            id: "page:01-foundations/a",
            source: "page",
          },
        },
      })
    );
    wrapper = mount(AchievementBadge);
    await wrapper.find(".sdm-achievements__enable").trigger("click");
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-achievements__count").text()).toMatch(/[1-5]\/5/);
    expect(
      wrapper.findAll(".sdm-achievements__item.is-unlocked").length
    ).toBeGreaterThan(0);
  });

  it("toggles the panel open and closed with aria-expanded", async () => {
    localStorage.setItem("sdm:achievements:enabled", "true");
    wrapper = mount(AchievementBadge);
    await wrapper.vm.$nextTick();

    const toggle = wrapper.find(".sdm-achievements__toggle");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(toggle.attributes("aria-controls")).toBe("sdm-achievements-panel");

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(wrapper.find(".sdm-achievements__panel").exists()).toBe(true);

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("false");
  });

  it("has an accessible dialog with a labelled title and close button", async () => {
    localStorage.setItem("sdm:achievements:enabled", "true");
    wrapper = mount(AchievementBadge);
    await wrapper.vm.$nextTick();
    await wrapper.find(".sdm-achievements__toggle").trigger("click");

    const panel = wrapper.find(".sdm-achievements__panel");
    expect(panel.attributes("role")).toBe("dialog");
    expect(panel.attributes("aria-label")).toBe("Achievement progress");
    expect(wrapper.find('[aria-label="Close achievements"]').exists()).toBe(
      true
    );
  });

  it("announces newly unlocked achievements in a live region", async () => {
    wrapper = mount(AchievementBadge);
    window.dispatchEvent(
      new CustomEvent(ACHIEVEMENTS_CHANGED_EVENT, {
        detail: { unlocked: ["first-steps"], count: 1 },
      })
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-achievements__status").text()).toContain(
      "Unlocked: First Steps"
    );
    expect(
      wrapper.find(".sdm-achievements__status").attributes("aria-live")
    ).toBe("polite");

    vi.advanceTimersByTime(2600);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-achievements__status").text()).toBe("");
  });

  it("turning off restores the opt-in button", async () => {
    localStorage.setItem("sdm:achievements:enabled", "true");
    wrapper = mount(AchievementBadge);
    await wrapper.vm.$nextTick();
    await wrapper.find(".sdm-achievements__off").trigger("click");
    expect(wrapper.find(".sdm-achievements__enable").exists()).toBe(true);
    expect(localStorage.getItem("sdm:achievements:enabled")).toBe("false");
  });

  it("cleans up its listener and timer on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    wrapper = mount(AchievementBadge);
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(
      ACHIEVEMENTS_CHANGED_EVENT,
      expect.any(Function)
    );
    wrapper = undefined;
  });

  it("mounts safely without a VitePress app context", () => {
    expect(() => mount(AchievementBadge)).not.toThrow();
  });
});
