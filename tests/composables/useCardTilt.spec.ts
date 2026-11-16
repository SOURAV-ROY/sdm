import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  calculateCardTilt,
  initCardTilt,
  DEFAULT_MAX_TILT,
  DEFAULT_PERSPECTIVE,
} from "../../.vitepress/theme/composables/useCardTilt";

describe("useCardTilt composable (Task 2.3.1)", () => {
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

  describe("calculateCardTilt()", () => {
    const rect = { left: 100, top: 100, width: 200, height: 100 };

    it("returns zero rotation when pointer is exactly centered on the card", () => {
      const res = calculateCardTilt(200, 150, rect);
      expect(res.tiltX).toBe(0);
      expect(res.tiltY).toBe(0);
      expect(res.transform).toContain("rotateX(0deg)");
      expect(res.transform).toContain("rotateY(0deg)");
    });

    it("tilts backwards on X axis when pointer is at the top edge", () => {
      const res = calculateCardTilt(200, 100, rect);
      // At top (py = 0, dy = -1), tiltX = -(-1) * 8 = 8
      expect(res.tiltX).toBe(8);
      expect(res.tiltY).toBe(0);
      expect(res.transform).toContain("rotateX(8deg)");
    });

    it("tilts forward on X axis when pointer is at the bottom edge", () => {
      const res = calculateCardTilt(200, 200, rect);
      // At bottom (py = 1, dy = 1), tiltX = -(1) * 8 = -8
      expect(res.tiltX).toBe(-8);
      expect(res.tiltY).toBe(0);
      expect(res.transform).toContain("rotateX(-8deg)");
    });

    it("tilts right on Y axis when pointer is at the right edge", () => {
      const res = calculateCardTilt(300, 150, rect);
      // At right (px = 1, dx = 1), tiltY = 1 * 8 = 8
      expect(res.tiltX).toBe(0);
      expect(res.tiltY).toBe(8);
      expect(res.transform).toContain("rotateY(8deg)");
    });

    it("tilts left on Y axis when pointer is at the left edge", () => {
      const res = calculateCardTilt(100, 150, rect);
      // At left (px = 0, dx = -1), tiltY = -1 * 8 = -8
      expect(res.tiltX).toBe(0);
      expect(res.tiltY).toBe(-8);
      expect(res.transform).toContain("rotateY(-8deg)");
    });

    it("strictly clamps rotation to max 8° even if cursor is outside bounding box", () => {
      const farTopLeft = calculateCardTilt(0, 0, rect);
      expect(Math.abs(farTopLeft.tiltX)).toBeLessThanOrEqual(DEFAULT_MAX_TILT);
      expect(Math.abs(farTopLeft.tiltY)).toBeLessThanOrEqual(DEFAULT_MAX_TILT);

      const farBottomRight = calculateCardTilt(9999, 9999, rect);
      expect(farBottomRight.tiltX).toBe(-DEFAULT_MAX_TILT);
      expect(farBottomRight.tiltY).toBe(DEFAULT_MAX_TILT);
    });

    it("handles zero dimensions safely without division by zero or NaN", () => {
      const zeroRect = { left: 0, top: 0, width: 0, height: 0 };
      const res = calculateCardTilt(50, 50, zeroRect);
      expect(res.tiltX).toBe(0);
      expect(res.tiltY).toBe(0);
      expect(res.transform).toContain("rotateX(0deg)");
    });

    it("supports custom maxTilt and perspective", () => {
      const res = calculateCardTilt(300, 100, rect, {
        maxTilt: 5,
        perspective: 800,
        scale: 1.05,
      });
      expect(res.tiltX).toBe(5);
      expect(res.tiltY).toBe(5);
      expect(res.transform).toContain("perspective(800px)");
      expect(res.transform).toContain("scale3d(1.05, 1.05, 1.05)");
    });
  });

  describe("initCardTilt()", () => {
    it("respects prefers-reduced-motion: reduce and attaches no tilt", () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      const container = document.createElement("div");
      const card = document.createElement("div");
      card.className = "VPFeature";
      container.appendChild(card);
      document.body.appendChild(container);

      const cleanup = initCardTilt(container);
      card.dispatchEvent(new MouseEvent("pointerenter"));
      expect(card.style.transform).toBe("");

      cleanup();
      document.body.removeChild(container);
    });

    it("attaches pointer listeners and updates transform on hover", () => {
      let rAFCallback: FrameRequestCallback | null = null;
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        rAFCallback = cb;
        return 1;
      });

      const container = document.createElement("div");
      const card = document.createElement("div");
      card.className = "framework-card";
      vi.spyOn(card, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        width: 200,
        height: 100,
        right: 200,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => {},
      });

      container.appendChild(card);
      document.body.appendChild(container);

      const cleanup = initCardTilt(container);

      // Enter
      card.dispatchEvent(new Event("pointerenter"));
      expect(card.style.transition).toContain("transform");

      // Move mouse to top-right
      const moveEvt = new Event("pointermove") as any;
      moveEvt.clientX = 200;
      moveEvt.clientY = 0;
      moveEvt.pointerType = "mouse";
      card.dispatchEvent(moveEvt);

      // Trigger requestAnimationFrame
      if (rAFCallback) (rAFCallback as FrameRequestCallback)(16);

      expect(card.style.transform).toContain("rotateX(8deg)");
      expect(card.style.transform).toContain("rotateY(8deg)");
      expect(card.style.getPropertyValue("--tilt-x")).toBe("8deg");
      expect(card.style.getPropertyValue("--tilt-y")).toBe("8deg");

      // Leave
      card.dispatchEvent(new Event("pointerleave"));
      expect(card.style.transform).toContain("rotateX(0deg)");
      expect(card.style.transform).toContain("rotateY(0deg)");

      cleanup();
      document.body.removeChild(container);
    });

    it("ignores touch events to prevent sticky mobile gestures", () => {
      const container = document.createElement("div");
      const card = document.createElement("div");
      card.className = "VPFeature";
      container.appendChild(card);
      document.body.appendChild(container);

      const cleanup = initCardTilt(container);

      card.dispatchEvent(new Event("pointerenter"));
      const touchEvt = new Event("pointermove") as any;
      touchEvt.clientX = 50;
      touchEvt.clientY = 50;
      touchEvt.pointerType = "touch";
      card.dispatchEvent(touchEvt);

      expect(card.style.transform).toBe("");

      cleanup();
      document.body.removeChild(container);
    });
  });
});
