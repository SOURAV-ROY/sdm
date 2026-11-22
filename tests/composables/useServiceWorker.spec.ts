import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isServiceWorkerSupported,
  shouldRegisterServiceWorker,
} from "../../.vitepress/theme/composables/useServiceWorker";

afterEach(() => vi.unstubAllGlobals());

describe("useServiceWorker — platform checks", () => {
  it("accepts a secure context with the serviceWorker API", () => {
    expect(isServiceWorkerSupported({ serviceWorker: {} } as never, true)).toBe(
      true
    );
  });

  it("treats an undefined isSecureContext as secure", () => {
    expect(
      isServiceWorkerSupported(
        { serviceWorker: {} } as never,
        undefined as unknown as boolean
      )
    ).toBe(true);
  });

  it("rejects insecure contexts and missing APIs", () => {
    expect(
      isServiceWorkerSupported({ serviceWorker: {} } as never, false)
    ).toBe(false);
    expect(isServiceWorkerSupported(undefined, true)).toBe(false);
    expect(isServiceWorkerSupported({} as never, true)).toBe(false);
  });

  it("gates registration on support and production builds", () => {
    expect(shouldRegisterServiceWorker(true, true)).toBe(true);
    expect(shouldRegisterServiceWorker(true, false)).toBe(false);
    expect(shouldRegisterServiceWorker(false, true)).toBe(false);
    expect(shouldRegisterServiceWorker(false, false)).toBe(false);
  });

  it("defaults to the real platform check", () => {
    vi.stubGlobal("navigator", { serviceWorker: {} });
    expect(isServiceWorkerSupported()).toBe(true);
    expect(shouldRegisterServiceWorker(true, true)).toBe(true);
  });
});
