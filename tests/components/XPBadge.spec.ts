import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import XPBadge from "../../.vitepress/theme/components/XPBadge.vue";
import {
  XP_CHANGED_EVENT,
  writeXpEnabled,
  writeXpState,
} from "../../.vitepress/theme/composables/useXp";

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

describe("<XPBadge /> Component (Task 3.2.1)", () => {
  it("starts with an opt-in button and no XP shown", () => {
    wrapper = mount(XPBadge);
    const btn = wrapper.find(".sdm-xp-badge__enable");
    expect(btn.exists()).toBe(true);
    expect(btn.text()).toContain("Enable XP");
    expect(wrapper.find(".sdm-xp-badge__on").exists()).toBe(false);
  });

  it("opt-in via the button enables tracking and persists the flag", async () => {
    wrapper = mount(XPBadge);
    await wrapper.find(".sdm-xp-badge__enable").trigger("click");
    expect(wrapper.find(".sdm-xp-badge__on").exists()).toBe(true);
    expect(wrapper.text()).toContain("0 XP");
    expect(localStorage.getItem("sdm:xp:enabled")).toBe("true");
  });

  it("turning off restores the opt-in button but keeps XP", async () => {
    writeXpEnabled(true);
    writeXpState({
      total: 60,
      awards: {
        "viz:v": { id: "viz:v", source: "viz", amount: 50, awardedAt: 1 },
      },
    });
    wrapper = mount(XPBadge);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain("60 XP");

    await wrapper.find(".sdm-xp-badge__toggle").trigger("click");
    expect(wrapper.find(".sdm-xp-badge__enable").exists()).toBe(true);
    expect(localStorage.getItem("sdm:xp:enabled")).toBe("false");
    expect(localStorage.getItem("sdm:xp")).toContain('"total":60');
  });

  it("hydrates persisted XP on mount", async () => {
    writeXpEnabled(true);
    writeXpState({
      total: 85,
      awards: {
        "page:p": { id: "page:p", source: "page", amount: 10, awardedAt: 1 },
      },
    });
    wrapper = mount(XPBadge);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain("85 XP");
    expect(wrapper.text()).toContain("1");
  });

  it("shows a live +XP toast on sdm:xp-changed and clears it", async () => {
    wrapper = mount(XPBadge);
    window.dispatchEvent(
      new CustomEvent(XP_CHANGED_EVENT, {
        detail: { delta: 25, total: 25, source: "quiz", id: "q1" },
      })
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-xp-badge__status").text()).toContain("+25 XP");
    expect(wrapper.find(".sdm-xp-badge__status").text()).toContain(
      "Quiz passed"
    );

    vi.advanceTimersByTime(2400);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-xp-badge__status").text()).toBe("");
  });

  it("exposes an accessible live status region", () => {
    wrapper = mount(XPBadge);
    const status = wrapper.find(".sdm-xp-badge__status");
    expect(status.attributes("role")).toBe("status");
    expect(status.attributes("aria-live")).toBe("polite");
  });

  it("offers a reset button only when XP has been earned", async () => {
    writeXpEnabled(true);
    writeXpState({
      total: 10,
      awards: {
        "page:p": { id: "page:p", source: "page", amount: 10, awardedAt: 1 },
      },
    });
    wrapper = mount(XPBadge);
    await wrapper.vm.$nextTick();
    const reset = wrapper.find(".sdm-xp-badge__reset");
    expect(reset.exists()).toBe(true);

    await reset.trigger("click");
    expect(wrapper.find(".sdm-xp-badge__enable").exists()).toBe(true);
    expect(wrapper.find(".sdm-xp-badge__reset").exists()).toBe(false);
    expect(localStorage.getItem("sdm:xp:enabled")).toBe("false");
  });

  it("cleans up its listener and timer on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    wrapper = mount(XPBadge);
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith(XP_CHANGED_EVENT, expect.any(Function));
    wrapper = undefined;
  });

  it("mounts safely without a VitePress app context", () => {
    expect(() => mount(XPBadge)).not.toThrow();
  });
});
