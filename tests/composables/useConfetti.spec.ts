import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  fireConfetti,
  fireCelebrationConfetti,
  BRAND_CONFETTI_COLORS,
} from "../../.vitepress/theme/composables/useConfetti";

// Mock canvas-confetti module
const mockConfettiFn = vi.fn();
vi.mock("canvas-confetti", () => ({
  default: (...args: any[]) => mockConfettiFn(...args),
}));

describe("useConfetti composable (Task 2.3.2)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    mockConfettiFn.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as any
    );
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

  describe("fireConfetti()", () => {
    it("calls canvas-confetti with default brand colors and parameters", async () => {
      await fireConfetti();

      expect(mockConfettiFn).toHaveBeenCalledTimes(1);
      const callArg = mockConfettiFn.mock.calls[0][0];
      expect(callArg.particleCount).toBe(80);
      expect(callArg.spread).toBe(70);
      expect(callArg.colors).toEqual(BRAND_CONFETTI_COLORS);
      expect(callArg.origin).toEqual({ y: 0.65 });
    });

    it("allows custom overrides for particleCount and origin", async () => {
      await fireConfetti({ particleCount: 150, origin: { x: 0.5, y: 0.5 } });

      expect(mockConfettiFn).toHaveBeenCalledTimes(1);
      const callArg = mockConfettiFn.mock.calls[0][0];
      expect(callArg.particleCount).toBe(150);
      expect(callArg.origin).toEqual({ x: 0.5, y: 0.5 });
    });

    it("respects prefers-reduced-motion: reduce and skips confetti completely", async () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      await fireConfetti();
      expect(mockConfettiFn).not.toHaveBeenCalled();
    });
  });

  describe("fireCelebrationConfetti()", () => {
    it("fires dual-cannon celebratory burst from left and right angles", async () => {
      await fireCelebrationConfetti();

      expect(mockConfettiFn).toHaveBeenCalledTimes(2);

      // Left cannon call
      const leftCall = mockConfettiFn.mock.calls[0][0];
      expect(leftCall.angle).toBe(60);
      expect(leftCall.origin).toEqual({ x: 0.1, y: 0.7 });
      expect(leftCall.particleCount).toBe(50);

      // Right cannon call
      const rightCall = mockConfettiFn.mock.calls[1][0];
      expect(rightCall.angle).toBe(120);
      expect(rightCall.origin).toEqual({ x: 0.9, y: 0.7 });
      expect(rightCall.particleCount).toBe(50);
    });

    it("respects prefers-reduced-motion: reduce on celebration burst", async () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      await fireCelebrationConfetti();
      expect(mockConfettiFn).not.toHaveBeenCalled();
    });
  });
});
