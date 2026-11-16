import { isReducedMotion } from "./useReducedMotion";

export interface HeroGradientCoords {
  x: number;
  y: number;
  xPercent: number;
  yPercent: number;
}

/**
 * Calculates cursor coordinates relative to the hero section bounding box,
 * clamped within bounds.
 */
export function calculateHeroGradient(
  mouseX: number,
  mouseY: number,
  rect: { left: number; top: number; width: number; height: number }
): HeroGradientCoords {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0, xPercent: 50, yPercent: 50 };
  }

  const rawX = mouseX - rect.left;
  const rawY = mouseY - rect.top;

  const x = Math.max(0, Math.min(rect.width, Math.round(rawX)));
  const y = Math.max(0, Math.min(rect.height, Math.round(rawY)));

  const xPercent = Math.round((x / rect.width) * 100);
  const yPercent = Math.round((y / rect.height) * 100);

  return { x, y, xPercent, yPercent };
}

/**
 * Task 2.3.4: Cursor-following gradient on the hero section.
 * Tracks pointer movement on the homepage hero (`.VPHero` / `.VPHomeHero`)
 * and updates CSS variables `--hero-mouse-x`, `--hero-mouse-y`, and `--hero-glow-opacity`
 * via requestAnimationFrame for smooth 60fps rendering.
 * Automatically respects `prefers-reduced-motion`.
 */
export function initHeroGradient(
  root: Document | HTMLElement = typeof document !== "undefined"
    ? document
    : (null as any)
): () => void {
  if (typeof window === "undefined" || !root || isReducedMotion()) {
    return () => {};
  }

  const heroEl = root.querySelector<HTMLElement>(".VPHero, .VPHomeHero");
  if (!heroEl) return () => {};

  let isInside = false;
  let rAFId: number | null = null;

  const onPointerEnter = () => {
    isInside = true;
    heroEl.style.setProperty("--hero-glow-opacity", "1");
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // Touch devices don't have hover
    if (!isInside) {
      isInside = true;
      heroEl.style.setProperty("--hero-glow-opacity", "1");
    }

    if (rAFId !== null) {
      cancelAnimationFrame(rAFId);
    }

    rAFId = requestAnimationFrame(() => {
      const rect = heroEl.getBoundingClientRect();
      const { x, y } = calculateHeroGradient(e.clientX, e.clientY, rect);

      heroEl.style.setProperty("--hero-mouse-x", `${x}px`);
      heroEl.style.setProperty("--hero-mouse-y", `${y}px`);
      rAFId = null;
    });
  };

  const onPointerLeave = () => {
    isInside = false;
    if (rAFId !== null) {
      cancelAnimationFrame(rAFId);
      rAFId = null;
    }
    heroEl.style.setProperty("--hero-glow-opacity", "0");
  };

  heroEl.addEventListener("pointerenter", onPointerEnter);
  heroEl.addEventListener("pointermove", onPointerMove);
  heroEl.addEventListener("pointerleave", onPointerLeave);

  return () => {
    heroEl.removeEventListener("pointerenter", onPointerEnter);
    heroEl.removeEventListener("pointermove", onPointerMove);
    heroEl.removeEventListener("pointerleave", onPointerLeave);
    heroEl.style.removeProperty("--hero-mouse-x");
    heroEl.style.removeProperty("--hero-mouse-y");
    heroEl.style.removeProperty("--hero-glow-opacity");
    if (rAFId !== null) cancelAnimationFrame(rAFId);
  };
}
