import { isReducedMotion } from "./useReducedMotion";
import type { Options as ConfettiOptions } from "canvas-confetti";

export const BRAND_CONFETTI_COLORS = [
  "#047857", // Brand emerald dark
  "#10b981", // Brand emerald
  "#34d399", // Brand emerald light
  "#3b82f6", // Scalability blue
  "#8b5cf6", // Databases purple
  "#f59e0b", // Caching amber
];

/**
 * Helper to check whether HTML5 2D canvas context is supported in the current environment.
 * Prevents errors in headless or simulated DOM test runners (e.g. HappyDOM).
 */
export function hasCanvas2DSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext && canvas.getContext("2d"));
  } catch {
    return false;
  }
}

/**
 * Fires celebratory confetti using `canvas-confetti`.
 * Automatically respects `prefers-reduced-motion` (silent no-op if user requested reduced motion).
 * Dynamic import ensures `canvas-confetti` stays code-split and SSR-safe.
 */
export async function fireConfetti(
  options: ConfettiOptions = {}
): Promise<void> {
  if (
    typeof window === "undefined" ||
    isReducedMotion() ||
    !hasCanvas2DSupport()
  ) {
    return;
  }

  try {
    const confettiModule = await import("canvas-confetti");
    const confetti = confettiModule.default || confettiModule;

    const mergedOptions: ConfettiOptions = {
      particleCount: options.particleCount ?? 80,
      spread: options.spread ?? 70,
      origin: options.origin ?? { y: 0.65 },
      colors: options.colors ?? BRAND_CONFETTI_COLORS,
      disableForReducedMotion: true,
      ...options,
    };

    confetti(mergedOptions);
  } catch (err) {
    // Graceful fallback for test or restricted canvas environments
    // eslint-disable-next-line no-console
    console.debug("[confetti] Skipped or failed to render:", err);
  }
}

/**
 * Fires a dual-cannon celebration burst (left and right) for quiz passing or milestone completions.
 */
export async function fireCelebrationConfetti(): Promise<void> {
  if (
    typeof window === "undefined" ||
    isReducedMotion() ||
    !hasCanvas2DSupport()
  ) {
    return;
  }

  try {
    const confettiModule = await import("canvas-confetti");
    const confetti = confettiModule.default || confettiModule;

    // Left cannon
    confetti({
      particleCount: 50,
      angle: 60,
      spread: 55,
      origin: { x: 0.1, y: 0.7 },
      colors: BRAND_CONFETTI_COLORS,
      disableForReducedMotion: true,
    });

    // Right cannon
    confetti({
      particleCount: 50,
      angle: 120,
      spread: 55,
      origin: { x: 0.9, y: 0.7 },
      colors: BRAND_CONFETTI_COLORS,
      disableForReducedMotion: true,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.debug("[confetti] Celebration burst skipped:", err);
  }
}
