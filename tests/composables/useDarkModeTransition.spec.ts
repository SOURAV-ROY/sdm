import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  initDarkModeTransition,
  DEFAULT_TRANSITION_DURATION,
} from "../../.vitepress/theme/composables/useDarkModeTransition";

describe("useDarkModeTransition composable (Task 2.3.3)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    document.documentElement.className = "";
    document.documentElement.classList.remove("dark", "theme-transition");
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    document.documentElement.className = "";
    document.documentElement.classList.remove("dark", "theme-transition");
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it("adds .theme-transition when .dark class is added, then removes it after timeout", async () => {
    const el = document.documentElement;
    el.className = "";
    const cleanup = initDarkModeTransition(el, { transitionDuration: 60 });

    expect(el.classList.contains("theme-transition")).toBe(false);

    // Toggle dark mode on
    el.classList.add("dark");

    // Wait for HappyDOM MutationObserver immediate task to fire
    await new Promise((resolve) => setTimeout(resolve, 15));

    expect(el.classList.contains("theme-transition")).toBe(true);

    // Wait for duration to expire (60ms)
    await new Promise((resolve) => setTimeout(resolve, 75));
    expect(el.classList.contains("theme-transition")).toBe(false);

    cleanup();
  });

  it("adds .theme-transition when .dark class is removed (dark to light)", async () => {
    const el = document.documentElement;
    el.className = "dark";

    const cleanup = initDarkModeTransition(el, { transitionDuration: 60 });

    // Toggle dark mode off
    el.classList.remove("dark");
    await new Promise((resolve) => setTimeout(resolve, 15));

    expect(el.classList.contains("theme-transition")).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 75));
    expect(el.classList.contains("theme-transition")).toBe(false);

    cleanup();
  });

  it("does not trigger transition when unrelated classes change", async () => {
    const el = document.documentElement;
    el.className = "";
    const cleanup = initDarkModeTransition(el, { transitionDuration: 60 });

    el.classList.add("some-unrelated-class");
    await new Promise((resolve) => setTimeout(resolve, 15));

    expect(el.classList.contains("theme-transition")).toBe(false);

    cleanup();
  });

  it("respects prefers-reduced-motion: reduce and skips transition class", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion: reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const el = document.documentElement;
    el.className = "";
    const cleanup = initDarkModeTransition(el, { transitionDuration: 60 });

    el.classList.add("dark");
    await new Promise((resolve) => setTimeout(resolve, 15));

    expect(el.classList.contains("theme-transition")).toBe(false);

    cleanup();
  });

  it("cleans up observer and resets class on cleanup()", async () => {
    const el = document.documentElement;
    el.className = "";
    const cleanup = initDarkModeTransition(el, { transitionDuration: 100 });

    el.classList.add("dark");
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(el.classList.contains("theme-transition")).toBe(true);

    cleanup();
    expect(el.classList.contains("theme-transition")).toBe(false);

    // Further changes should do nothing
    el.classList.remove("dark");
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(el.classList.contains("theme-transition")).toBe(false);
  });
});
