import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isReducedMotion,
  useReducedMotion,
} from "../../.vitepress/theme/composables/useReducedMotion";
import { mount } from "@vue/test-utils";
import { defineComponent } from "vue";

describe("useReducedMotion composable", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  describe("isReducedMotion()", () => {
    it("returns false by default when prefers-reduced-motion is not matched", () => {
      window.matchMedia = vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      });
      expect(isReducedMotion()).toBe(false);
    });

    it("returns true when prefers-reduced-motion: reduce matches", () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      expect(isReducedMotion()).toBe(true);
    });

    it("returns false safely if matchMedia throws", () => {
      window.matchMedia = vi.fn().mockImplementation(() => {
        throw new Error("unsupported");
      });
      expect(isReducedMotion()).toBe(false);
    });
  });

  describe("useReducedMotion() in Vue component", () => {
    it("initializes reactive isReduced ref and responds to changes", async () => {
      let changeHandler: ((e: MediaQueryListEvent) => void) | null = null;
      const mql = {
        matches: false,
        addEventListener: vi.fn(
          (event: string, handler: (e: MediaQueryListEvent) => void) => {
            if (event === "change") changeHandler = handler;
          }
        ),
        removeEventListener: vi.fn(),
      };
      window.matchMedia = vi.fn().mockReturnValue(mql);

      const TestComponent = defineComponent({
        setup() {
          const { isReduced } = useReducedMotion();
          return { isReduced };
        },
        template: `<div>{{ isReduced }}</div>`,
      });

      const wrapper = mount(TestComponent);
      expect(wrapper.vm.isReduced).toBe(false);

      if (changeHandler) {
        (changeHandler as unknown as (e: MediaQueryListEvent) => void)({
          matches: true,
        } as MediaQueryListEvent);
        expect(wrapper.vm.isReduced).toBe(true);
      }

      wrapper.unmount();
      expect(mql.removeEventListener).toHaveBeenCalled();
    });
  });
});
