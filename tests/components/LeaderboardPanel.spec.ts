import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import LeaderboardPanel from "../../.vitepress/theme/components/LeaderboardPanel.vue";
import {
  LEADERBOARD_CHANGED_EVENT,
  RANK_TIERS,
} from "../../.vitepress/theme/composables/useLeaderboard";

let wrapper: VueWrapper | undefined;

function clearCookies() {
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  });
}

beforeEach(() => {
  localStorage.clear();
  clearCookies();
  vi.restoreAllMocks();
  vi.useFakeTimers();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  localStorage.clear();
  clearCookies();
  vi.useRealTimers();
});

describe("<LeaderboardPanel /> Component (Task 3.2.6)", () => {
  it("is disabled by default with no tiers shown", () => {
    wrapper = mount(LeaderboardPanel);
    expect(wrapper.find(".sdm-leaderboard__enable").exists()).toBe(true);
    expect(wrapper.find(".sdm-leaderboard__tiers").exists()).toBe(false);
    expect(wrapper.text()).toContain("local-only");
    expect(wrapper.text()).toContain("no global ranking");
  });

  it("renders the full local rank ladder after opt-in", async () => {
    wrapper = mount(LeaderboardPanel);
    await wrapper.find(".sdm-leaderboard__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const tiers = wrapper.findAll(".sdm-leaderboard__tier");
    expect(tiers).toHaveLength(RANK_TIERS.length);
    expect(wrapper.text()).toContain("Novice");
    expect(wrapper.text()).toContain("Master");
    expect(localStorage.getItem("sdm:leaderboard:enabled")).toBe("true");
  });

  it("highlights the current tier derived from XP", async () => {
    localStorage.setItem("sdm:xp", JSON.stringify({ total: 350, awards: {} }));
    wrapper = mount(LeaderboardPanel);
    await wrapper.find(".sdm-leaderboard__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const current = wrapper.find(".sdm-leaderboard__tier.is-current");
    expect(current.text()).toContain("Explorer");
    expect(current.attributes("aria-current")).toBe("step");
    expect(wrapper.text()).toContain("350 XP");
  });

  it("renders an accessible progress bar", async () => {
    localStorage.setItem("sdm:xp", JSON.stringify({ total: 150, awards: {} }));
    wrapper = mount(LeaderboardPanel);
    await wrapper.find(".sdm-leaderboard__enable").trigger("click");
    await wrapper.vm.$nextTick();

    const bar = wrapper.find(".sdm-leaderboard__bar");
    expect(bar.attributes("role")).toBe("progressbar");
    expect(bar.attributes("aria-valuenow")).toBe("25");
    expect(bar.attributes("aria-valuemax")).toBe("100");
  });

  it("announces enablement in a live region", async () => {
    wrapper = mount(LeaderboardPanel);
    window.dispatchEvent(
      new CustomEvent(LEADERBOARD_CHANGED_EVENT, { detail: { enabled: true } })
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-leaderboard__status").text()).toContain(
      "Leaderboard enabled"
    );
    expect(
      wrapper.find(".sdm-leaderboard__status").attributes("aria-live")
    ).toBe("polite");

    vi.advanceTimersByTime(2000);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-leaderboard__status").text()).toBe("");
  });

  it("reset opts out and hides the ladder", async () => {
    wrapper = mount(LeaderboardPanel);
    await wrapper.find(".sdm-leaderboard__enable").trigger("click");
    await wrapper.find(".sdm-leaderboard__reset").trigger("click");
    expect(wrapper.find(".sdm-leaderboard__enable").exists()).toBe(true);
    expect(localStorage.getItem("sdm:leaderboard:enabled")).toBe("false");
  });

  it("cleans up its listener on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    wrapper = mount(LeaderboardPanel);
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(
      LEADERBOARD_CHANGED_EVENT,
      expect.any(Function)
    );
    wrapper = undefined;
  });

  it("mounts safely without a VitePress app context", () => {
    expect(() => mount(LeaderboardPanel)).not.toThrow();
  });
});
