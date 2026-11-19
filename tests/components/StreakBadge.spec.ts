import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import StreakBadge from "../../.vitepress/theme/components/StreakBadge.vue";
import {
  STREAK_CHANGED_EVENT,
  getLocalDayKey,
  writeStreakEnabled,
  writeStreakState,
} from "../../.vitepress/theme/composables/useStreak";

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

describe("<StreakBadge /> Component (Task 3.2.2)", () => {
  it("starts with an opt-in button and no streak shown", () => {
    wrapper = mount(StreakBadge);
    const btn = wrapper.find(".sdm-streak-badge__enable");
    expect(btn.exists()).toBe(true);
    expect(btn.text()).toContain("Enable streak");
    expect(wrapper.find(".sdm-streak-badge__on").exists()).toBe(false);
  });

  it("opt-in records today's visit and shows a 1-day streak", async () => {
    wrapper = mount(StreakBadge);
    await wrapper.find(".sdm-streak-badge__enable").trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-streak-badge__on").exists()).toBe(true);
    expect(wrapper.text()).toContain("1 day streak");
    expect(localStorage.getItem("sdm:streak:enabled")).toBe("true");
    expect(
      JSON.parse(localStorage.getItem("sdm:streak") || "{}").lastVisit
    ).toBe(getLocalDayKey());
  });

  it("hydrates a persisted streak on mount", async () => {
    writeStreakEnabled(true);
    writeStreakState({ count: 5, lastVisit: getLocalDayKey(), best: 9 });
    wrapper = mount(StreakBadge);
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("5 day streak");
    expect(wrapper.text()).toContain("best 9");
  });

  it("turning off restores the opt-in button but keeps the streak", async () => {
    writeStreakEnabled(true);
    writeStreakState({ count: 3, lastVisit: getLocalDayKey(), best: 3 });
    wrapper = mount(StreakBadge);
    await wrapper.vm.$nextTick();

    await wrapper.find(".sdm-streak-badge__toggle").trigger("click");
    expect(wrapper.find(".sdm-streak-badge__enable").exists()).toBe(true);
    expect(localStorage.getItem("sdm:streak:enabled")).toBe("false");
    expect(JSON.parse(localStorage.getItem("sdm:streak") || "{}").count).toBe(
      3
    );
  });

  it("shows a live toast on sdm:streak-changed and clears it", async () => {
    wrapper = mount(StreakBadge);
    window.dispatchEvent(
      new CustomEvent(STREAK_CHANGED_EVENT, {
        detail: { count: 2, best: 2, gained: 1 },
      })
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-streak-badge__status").text()).toContain(
      "Streak updated"
    );

    vi.advanceTimersByTime(2400);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-streak-badge__status").text()).toBe("");
  });

  it("has an accessible live status region", () => {
    wrapper = mount(StreakBadge);
    const status = wrapper.find(".sdm-streak-badge__status");
    expect(status.attributes("role")).toBe("status");
    expect(status.attributes("aria-live")).toBe("polite");
  });

  it("offers a reset only when a streak exists", async () => {
    writeStreakEnabled(true);
    writeStreakState({ count: 2, lastVisit: getLocalDayKey(), best: 2 });
    wrapper = mount(StreakBadge);
    await wrapper.vm.$nextTick();

    const reset = wrapper.find(".sdm-streak-badge__reset");
    expect(reset.exists()).toBe(true);
    await reset.trigger("click");
    expect(wrapper.find(".sdm-streak-badge__enable").exists()).toBe(true);
    expect(wrapper.find(".sdm-streak-badge__reset").exists()).toBe(false);
  });

  it("cleans up its listener and timer on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    wrapper = mount(StreakBadge);
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(
      STREAK_CHANGED_EVENT,
      expect.any(Function)
    );
    wrapper = undefined;
  });

  it("mounts safely without a VitePress app context", () => {
    expect(() => mount(StreakBadge)).not.toThrow();
  });
});
