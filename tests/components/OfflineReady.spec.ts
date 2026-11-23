import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import OfflineReady from "../../.vitepress/theme/components/OfflineReady.vue";

const registerSW = vi.fn();
vi.mock("virtual:pwa-register", () => ({
  registerSW: (options: unknown) => registerSW(options),
}));

beforeEach(() => {
  registerSW.mockReset();
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {},
  });
});

describe("OfflineReady — Workbox registration", () => {
  it("registers immediately with offline/refresh callbacks", async () => {
    const wrapper = mount(OfflineReady);
    await flushPromises();

    expect(registerSW).toHaveBeenCalledTimes(1);
    const options = registerSW.mock.calls[0][0] as {
      immediate: boolean;
      onOfflineReady: () => void;
      onNeedRefresh: () => void;
    };
    expect(options.immediate).toBe(true);
    expect(wrapper.find(".sdm-offline").exists()).toBe(false);

    options.onOfflineReady();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".sdm-offline").text()).toContain("offline reading");
  });

  it("shows a refresh action that invokes the Workbox updater", async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    registerSW.mockImplementation(() => update);
    const wrapper = mount(OfflineReady);
    await flushPromises();

    const options = registerSW.mock.calls[0][0] as {
      onNeedRefresh: () => void;
    };
    options.onNeedRefresh();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".sdm-offline").text()).toContain("New content");
    await wrapper.find(".sdm-offline__action").trigger("click");
    await flushPromises();
    expect(update).toHaveBeenCalledTimes(1);
    expect(wrapper.find(".sdm-offline").exists()).toBe(false);
  });

  it("does not register when the platform has no service worker API", async () => {
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: undefined,
    });
    mount(OfflineReady);
    await flushPromises();
    expect(registerSW).not.toHaveBeenCalled();
  });
});
