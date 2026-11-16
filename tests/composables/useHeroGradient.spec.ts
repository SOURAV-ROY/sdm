import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  calculateHeroGradient,
  initHeroGradient,
} from "../../.vitepress/theme/composables/useHeroGradient";

describe("useHeroGradient composable (Task 2.3.4)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  describe("calculateHeroGradient()", () => {
    const rect = { left: 50, top: 100, width: 800, height: 400 };

    it("calculates exact coordinate relative to hero top-left", () => {
      const res = calculateHeroGradient(250, 300, rect);
      expect(res.x).toBe(200);
      expect(res.y).toBe(200);
      expect(res.xPercent).toBe(25);
      expect(res.yPercent).toBe(50);
    });

    it("clamps coordinates when cursor is outside the hero bounds", () => {
      const topNegative = calculateHeroGradient(0, 0, rect);
      expect(topNegative.x).toBe(0);
      expect(topNegative.y).toBe(0);
      expect(topNegative.xPercent).toBe(0);
      expect(topNegative.yPercent).toBe(0);

      const beyondBounds = calculateHeroGradient(2000, 1000, rect);
      expect(beyondBounds.x).toBe(800);
      expect(beyondBounds.y).toBe(400);
      expect(beyondBounds.xPercent).toBe(100);
      expect(beyondBounds.yPercent).toBe(100);
    });

    it("safely handles zero dimensions", () => {
      const zeroRect = { left: 0, top: 0, width: 0, height: 0 };
      const res = calculateHeroGradient(100, 100, zeroRect);
      expect(res.x).toBe(0);
      expect(res.y).toBe(0);
      expect(res.xPercent).toBe(50);
      expect(res.yPercent).toBe(50);
    });
  });

  describe("initHeroGradient()", () => {
    it("respects prefers-reduced-motion: reduce and attaches no listeners", () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      const hero = document.createElement("div");
      hero.className = "VPHero";
      document.body.appendChild(hero);

      const cleanup = initHeroGradient(document);
      hero.dispatchEvent(new Event("pointerenter"));

      expect(hero.style.getPropertyValue("--hero-glow-opacity")).toBe("");

      cleanup();
      document.body.removeChild(hero);
    });

    it("updates CSS variables on hover and pointer move", () => {
      let rAFCallback: FrameRequestCallback | null = null;
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        rAFCallback = cb;
        return 1;
      });

      const hero = document.createElement("div");
      hero.className = "VPHomeHero";
      vi.spyOn(hero, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        width: 1000,
        height: 500,
        right: 1000,
        bottom: 500,
        x: 0,
        y: 0,
        toJSON: () => {},
      });

      document.body.appendChild(hero);
      const cleanup = initHeroGradient(document);

      // Pointer enter
      hero.dispatchEvent(new Event("pointerenter"));
      expect(hero.style.getPropertyValue("--hero-glow-opacity")).toBe("1");

      // Pointer move
      const moveEvt = new Event("pointermove") as any;
      moveEvt.clientX = 400;
      moveEvt.clientY = 250;
      moveEvt.pointerType = "mouse";
      hero.dispatchEvent(moveEvt);

      // Trigger animation frame
      if (rAFCallback) (rAFCallback as FrameRequestCallback)(16);

      expect(hero.style.getPropertyValue("--hero-mouse-x")).toBe("400px");
      expect(hero.style.getPropertyValue("--hero-mouse-y")).toBe("250px");

      // Pointer leave
      hero.dispatchEvent(new Event("pointerleave"));
      expect(hero.style.getPropertyValue("--hero-glow-opacity")).toBe("0");

      cleanup();
      expect(hero.style.getPropertyValue("--hero-mouse-x")).toBe("");
      expect(hero.style.getPropertyValue("--hero-mouse-y")).toBe("");
      expect(hero.style.getPropertyValue("--hero-glow-opacity")).toBe("");

      document.body.removeChild(hero);
    });

    it("ignores touch pointer events", () => {
      const hero = document.createElement("div");
      hero.className = "VPHero";
      document.body.appendChild(hero);

      const cleanup = initHeroGradient(document);

      const touchEvt = new Event("pointermove") as any;
      touchEvt.clientX = 300;
      touchEvt.clientY = 200;
      touchEvt.pointerType = "touch";
      hero.dispatchEvent(touchEvt);

      expect(hero.style.getPropertyValue("--hero-glow-opacity")).toBe("");

      cleanup();
      document.body.removeChild(hero);
    });
  });
});
