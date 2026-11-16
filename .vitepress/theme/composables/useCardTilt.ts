import { isReducedMotion } from "./useReducedMotion";

export interface CardTiltResult {
  tiltX: number;
  tiltY: number;
  transform: string;
}

export interface CardTiltOptions {
  maxTilt?: number;
  perspective?: number;
  scale?: number;
}

export const DEFAULT_MAX_TILT = 8; // Max 8° as specified in Task 2.3.1
export const DEFAULT_PERSPECTIVE = 1000;
export const DEFAULT_SCALE = 1.02;

/**
 * Calculates 3D tilt rotation angles (max ±8°) based on the cursor position
 * relative to the card's bounding rectangle.
 *
 * - When cursor is at top of card (dy < 0), card tilts away on X axis (positive rotateX).
 * - When cursor is at bottom of card (dy > 0), card tilts down on X axis (negative rotateX).
 * - When cursor is at left of card (dx < 0), card tilts down on Y axis (negative rotateY).
 * - When cursor is at right of card (dx > 0), card tilts right on Y axis (positive rotateY).
 */
export function calculateCardTilt(
  mouseX: number,
  mouseY: number,
  rect: { left: number; top: number; width: number; height: number },
  options: CardTiltOptions = {}
): CardTiltResult {
  const maxTilt = options.maxTilt ?? DEFAULT_MAX_TILT;
  const perspective = options.perspective ?? DEFAULT_PERSPECTIVE;
  const scale = options.scale ?? DEFAULT_SCALE;

  if (rect.width <= 0 || rect.height <= 0) {
    return {
      tiltX: 0,
      tiltY: 0,
      transform: `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`,
    };
  }

  // Normalized relative coordinate within [-1, 1]
  const px = (mouseX - rect.left) / rect.width;
  const py = (mouseY - rect.top) / rect.height;

  const clampedX = Math.max(0, Math.min(1, px));
  const clampedY = Math.max(0, Math.min(1, py));

  const dx = (clampedX - 0.5) * 2;
  const dy = (clampedY - 0.5) * 2;

  // Rotation angles: tiltX reacts to Y offset (press down), tiltY reacts to X offset
  const rawTiltX = -dy * maxTilt;
  const rawTiltY = dx * maxTilt;

  // Strictly clamp to [-maxTilt, maxTilt], avoiding JS -0 signed zero
  const clampedTiltX = Math.max(
    -maxTilt,
    Math.min(maxTilt, Math.round(rawTiltX * 100) / 100)
  );
  const clampedTiltY = Math.max(
    -maxTilt,
    Math.min(maxTilt, Math.round(rawTiltY * 100) / 100)
  );

  const tiltX = Object.is(clampedTiltX, -0) ? 0 : clampedTiltX;
  const tiltY = Object.is(clampedTiltY, -0) ? 0 : clampedTiltY;

  const transform = `perspective(${perspective}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(${scale}, ${scale}, ${scale})`;

  return {
    tiltX,
    tiltY,
    transform,
  };
}

/**
 * Initializes 3D card tilt hover animation on module and feature cards.
 * Automatically respects `prefers-reduced-motion` (bypasses effect).
 *
 * Default target cards:
 * - `.VPFeature` (homepage module features)
 * - `.framework-card` (8-step system design framework)
 * - `.path-card` (learning paths)
 * - `.start-step` (getting started steps)
 * - `.module-card` (author-defined module cards)
 */
export function initCardTilt(
  root: Document | HTMLElement = typeof document !== "undefined"
    ? document
    : (null as any),
  options: { selector?: string; maxTilt?: number } = {}
): () => void {
  if (typeof window === "undefined" || !root || isReducedMotion()) {
    return () => {};
  }

  const selector =
    options.selector ||
    ".VPFeature, .framework-card, .path-card, .module-card, .start-step";

  const cards = Array.from(root.querySelectorAll<HTMLElement>(selector));
  if (cards.length === 0) return () => {};

  const cleanups: (() => void)[] = [];

  cards.forEach((card) => {
    let isHovering = false;
    let rAFId: number | null = null;

    const onPointerEnter = () => {
      isHovering = true;
      card.style.transition = "transform 0.1s ease-out";
      card.style.willChange = "transform";
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isHovering) return;
      if (e.pointerType === "touch") return; // Skip touch devices to avoid sticky tilt

      if (rAFId !== null) {
        cancelAnimationFrame(rAFId);
      }

      rAFId = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const { transform, tiltX, tiltY } = calculateCardTilt(
          e.clientX,
          e.clientY,
          rect,
          { maxTilt: options.maxTilt ?? DEFAULT_MAX_TILT }
        );

        card.style.transform = transform;
        card.style.setProperty("--tilt-x", `${tiltX}deg`);
        card.style.setProperty("--tilt-y", `${tiltY}deg`);
        rAFId = null;
      });
    };

    const onPointerLeave = () => {
      isHovering = false;
      if (rAFId !== null) {
        cancelAnimationFrame(rAFId);
        rAFId = null;
      }
      card.style.transition = "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)";
      card.style.transform = `perspective(${DEFAULT_PERSPECTIVE}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
    };

    card.addEventListener("pointerenter", onPointerEnter);
    card.addEventListener("pointermove", onPointerMove);
    card.addEventListener("pointerleave", onPointerLeave);

    cleanups.push(() => {
      card.removeEventListener("pointerenter", onPointerEnter);
      card.removeEventListener("pointermove", onPointerMove);
      card.removeEventListener("pointerleave", onPointerLeave);
      card.style.transform = "";
      card.style.transition = "";
      card.style.willChange = "";
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
      if (rAFId !== null) cancelAnimationFrame(rAFId);
    });
  });

  return () => {
    cleanups.forEach((c) => c());
  };
}
