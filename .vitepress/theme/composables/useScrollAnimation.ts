import { isReducedMotion } from "./useReducedMotion";

/**
 * Standard cubic ease-out function: 1 - (1 - t)^3
 * Provides a natural deceleration for numbers and motion.
 */
export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

/**
 * Parses a string stat like "12+", "1000+", or "99.9%" into a numeric target,
 * prefix, and suffix so it can be animated smoothly.
 */
export function parseStatNumber(raw: string): {
  target: number;
  prefix: string;
  suffix: string;
} {
  const match = String(raw).match(/^([^0-9.]*)([0-9.]+)(.*)$/);
  if (!match) {
    return { target: 0, prefix: "", suffix: raw };
  }
  const prefix = match[1] || "";
  const target = parseFloat(match[2]) || 0;
  const suffix = match[3] || "";
  return { target, prefix, suffix };
}

export interface AnimateCounterOptions {
  from?: number;
  to: number;
  duration?: number;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}

/**
 * Animates a numeric counter from `from` to `to` using requestAnimationFrame
 * and easeOutCubic. If the user prefers reduced motion, updates immediately.
 */
export function animateCounter(options: AnimateCounterOptions): () => void {
  const from = options.from ?? 0;
  const to = options.to;
  const duration = options.duration ?? 1200;

  if (isReducedMotion() || duration <= 0 || from === to) {
    options.onUpdate(to);
    options.onComplete?.();
    return () => {};
  }

  let animationFrameId: number;
  let startTime: number | null = null;
  let isCancelled = false;

  function step(timestamp: number) {
    if (isCancelled) return;
    if (startTime === null) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutCubic(progress);
    const current = Math.round(from + (to - from) * eased);

    options.onUpdate(current);

    if (progress < 1) {
      animationFrameId = requestAnimationFrame(step);
    } else {
      options.onUpdate(to);
      options.onComplete?.();
    }
  }

  animationFrameId = requestAnimationFrame(step);

  return () => {
    isCancelled = true;
    if (typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(animationFrameId);
    }
  };
}

/**
 * Maps any page route to its canonical module accent color.
 * Used by the reading progress bar and theme elements.
 */
export const MODULE_COLOR_MAP: Record<string, string> = {
  "01-foundations": "#10b981", // Emerald
  "02-scalability": "#3b82f6", // Blue
  "03-databases": "#8b5cf6", // Purple
  "04-caching": "#f59e0b", // Amber
  "05-messaging": "#ec4899", // Pink
  "06-microservices": "#06b6d4", // Cyan
  "07-real-world-systems": "#ef4444", // Red
  "08-case-studies": "#6366f1", // Indigo
  "09-design-patterns": "#14b8a6", // Teal
  "10-monitoring": "#f97316", // Orange
  "11-academic-research": "#a855f7", // Violet
  "12-interview-prep": "#e11d48", // Rose
};

export const DEFAULT_THEME_COLOR = "#10b981";

/**
 * Returns the accent color for a given route path.
 */
export function getModuleThemeColor(pathname: string): string {
  if (!pathname || pathname === "/" || pathname === "/index.html") {
    return DEFAULT_THEME_COLOR;
  }
  for (const [modKey, color] of Object.entries(MODULE_COLOR_MAP)) {
    if (pathname.includes(modKey)) {
      return color;
    }
  }
  return DEFAULT_THEME_COLOR;
}

/**
 * Task 2.1.1: Fade-in on scroll for all h2, h3 headings.
 * Threshold 0.2, once-only, 400ms ease-out.
 */
export function initHeadingFadeIn(
  root: Document | HTMLElement = document
): () => void {
  if (
    typeof window === "undefined" ||
    typeof IntersectionObserver === "undefined"
  ) {
    return () => {};
  }

  const headings = root.querySelectorAll(
    ".vp-doc h2, .vp-doc h3, .content-container h2, .content-container h3"
  );

  if (headings.length === 0) return () => {};

  if (isReducedMotion()) {
    headings.forEach((h) => {
      h.classList.add("scroll-fade-heading", "is-visible");
    });
    return () => {};
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs?.unobserve?.(entry.target);
        }
      });
    },
    { threshold: 0.2 }
  );

  headings.forEach((h) => {
    h.classList.add("scroll-fade-heading");
    observer.observe(h);
  });

  return () => {
    observer.disconnect();
  };
}

/**
 * Task 2.1.2: Staggered reveal for sidebar items using CSS variable `--i`.
 */
export function initSidebarStagger(
  root: Document | HTMLElement = document
): void {
  if (typeof window === "undefined") return;

  const sidebarItems = root.querySelectorAll<HTMLElement>(
    ".VPSidebar .VPSidebarItem, .VPSidebarGroup .VPSidebarItem"
  );

  sidebarItems.forEach((el, index) => {
    el.style.setProperty("--i", String(index % 30));
  });
}

/**
 * Task 2.1.3: Parallax hero on `/` (index page) — 0.4x scroll speed.
 */
export function initParallaxHero(): () => void {
  if (typeof window === "undefined") return () => {};

  const isHome =
    window.location.pathname === "/" ||
    window.location.pathname === "/index.html" ||
    window.location.pathname === "";

  if (!isHome || isReducedMotion()) return () => {};

  const heroImage = document.querySelector<HTMLElement>(
    ".VPHero .image, .VPHero .image-container, .VPHero .main"
  );

  if (!heroImage) return () => {};

  let ticking = false;

  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(() => {
        const scrolled = window.scrollY;
        if (scrolled < 1000) {
          heroImage!.style.transform = `translateY(${Math.round(scrolled * 0.4)}px)`;
        }
        ticking = false;
      });
      ticking = true;
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });

  return () => {
    window.removeEventListener("scroll", onScroll);
    if (heroImage) {
      heroImage.style.transform = "";
    }
  };
}

/**
 * Task 2.1.6: Offset-aware smooth scroll for in-page TOC anchors and hash links.
 */
export function initSmoothTOCScroll(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  function handleAnchorClick(e: MouseEvent) {
    const target = (e.target as HTMLElement)?.closest<HTMLAnchorElement>(
      "a[href^='#'], .outline-link, .header-anchor"
    );
    if (!target) return;

    const href = target.getAttribute("href");
    if (!href || href === "#" || !href.startsWith("#")) return;

    const targetEl = document.querySelector(decodeURIComponent(href));
    if (!targetEl) return;

    e.preventDefault();

    const navHeight =
      parseInt(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--vp-nav-height"
        ) || "64",
        10
      ) || 64;

    const rect = targetEl.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const targetY = rect.top + scrollTop - (navHeight + 24);

    window.scrollTo({
      top: Math.max(0, targetY),
      behavior: isReducedMotion() ? "auto" : "smooth",
    });

    history.pushState(null, "", href);
  }

  document.addEventListener("click", handleAnchorClick);

  return () => {
    document.removeEventListener("click", handleAnchorClick);
  };
}

/**
 * Task 2.1.5: Progressive Mermaid build — each node lights up sequentially.
 * Sets initial opacity/scale and illuminates nodes one by one via a setTimeout chain.
 */
export function initProgressiveMermaid(
  container: HTMLElement | SVGSVGElement,
  options: { stepDelay?: number } = {}
): () => void {
  if (typeof window === "undefined" || !container) return () => {};
  if (isReducedMotion()) return () => {};

  const nodes = Array.from(
    container.querySelectorAll<SVGGraphicsElement | HTMLElement>(
      ".node, .actor, .statediagram-state, .cluster"
    )
  );

  if (nodes.length === 0) return () => {};

  // Initially hide each node
  nodes.forEach((node) => {
    node.style.opacity = "0";
    node.style.transform = "scale(0.96)";
    node.style.transformOrigin = "center center";
    node.style.transition = "opacity 0.35s ease-out, transform 0.35s ease-out";
  });

  const stepDelay = options.stepDelay ?? 70;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const triggerReveal = () => {
    nodes.forEach((node, idx) => {
      const timer = setTimeout(() => {
        node.style.opacity = "1";
        node.style.transform = "scale(1)";
      }, idx * stepDelay);
      timers.push(timer);
    });
  };

  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            triggerReveal();
            obs?.unobserve?.(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      timers.forEach((t) => clearTimeout(t));
    };
  }

  // Fallback if no IntersectionObserver
  triggerReveal();
  return () => {
    timers.forEach((t) => clearTimeout(t));
  };
}
