import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  easeOutCubic,
  parseStatNumber,
  animateCounter,
  MODULE_COLOR_MAP,
  DEFAULT_THEME_COLOR,
  getModuleThemeColor,
  initHeadingFadeIn,
  initSidebarStagger,
  initParallaxHero,
  initSmoothTOCScroll,
  initProgressiveMermaid,
} from "../../.vitepress/theme/composables/useScrollAnimation";

describe("useScrollAnimation composable", () => {
  describe("easeOutCubic", () => {
    it("returns 0 at t=0 and 1 at t=1", () => {
      expect(easeOutCubic(0)).toBe(0);
      expect(easeOutCubic(1)).toBe(1);
    });

    it("evaluates correctly at t=0.5", () => {
      // 1 - (1 - 0.5)^3 = 1 - 0.125 = 0.875
      expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 4);
    });

    it("clamps values outside [0, 1]", () => {
      expect(easeOutCubic(-0.5)).toBe(0);
      expect(easeOutCubic(1.5)).toBe(1);
    });
  });

  describe("parseStatNumber", () => {
    it("parses numeric stat with suffix like 12+", () => {
      const res = parseStatNumber("12+");
      expect(res.target).toBe(12);
      expect(res.prefix).toBe("");
      expect(res.suffix).toBe("+");
    });

    it("parses stat with prefix and suffix like $50M", () => {
      const res = parseStatNumber("$50M");
      expect(res.target).toBe(50);
      expect(res.prefix).toBe("$");
      expect(res.suffix).toBe("M");
    });

    it("parses floating point percentage like 99.99%", () => {
      const res = parseStatNumber("99.99%");
      expect(res.target).toBe(99.99);
      expect(res.prefix).toBe("");
      expect(res.suffix).toBe("%");
    });

    it("handles non-numeric strings gracefully", () => {
      const res = parseStatNumber("Free");
      expect(res.target).toBe(0);
      expect(res.suffix).toBe("Free");
    });
  });

  describe("animateCounter", () => {
    it("immediately triggers target when reduced motion is preferred", () => {
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      const onUpdate = vi.fn();
      const onComplete = vi.fn();

      animateCounter({
        from: 0,
        to: 100,
        onUpdate,
        onComplete,
      });

      expect(onUpdate).toHaveBeenCalledWith(100);
      expect(onComplete).toHaveBeenCalled();

      window.matchMedia = originalMatchMedia;
    });

    it("animates via requestAnimationFrame in standard mode", () => {
      let rAFCallback: FrameRequestCallback | null = null;
      vi.spyOn(window, "requestAnimationFrame").mockImplementation(
        (cb: FrameRequestCallback) => {
          rAFCallback = cb;
          return 1;
        }
      );

      const onUpdate = vi.fn();
      const onComplete = vi.fn();

      const cancel = animateCounter({
        from: 0,
        to: 100,
        duration: 1000,
        onUpdate,
        onComplete,
      });

      expect(window.requestAnimationFrame).toHaveBeenCalled();
      // rAFCallback is assigned inside the mock above; TS narrows the
      // captured variable to `null`, so cast before invoking.
      const raf = rAFCallback as unknown as FrameRequestCallback | null;
      if (raf) {
        // Step 1: Start at t=0
        raf(1000);
        expect(onUpdate).toHaveBeenCalledWith(0);

        // Step 2: Halfway at t=500ms
        raf(1500);
        expect(onUpdate).toHaveBeenCalled();

        // Step 3: Finish at t=1000ms
        raf(2000);
        expect(onUpdate).toHaveBeenCalledWith(100);
        expect(onComplete).toHaveBeenCalled();
      }

      cancel();
    });
  });

  describe("getModuleThemeColor", () => {
    it("returns correct color for canonical modules", () => {
      expect(getModuleThemeColor("/01-foundations/cap-theorem")).toBe(
        MODULE_COLOR_MAP["01-foundations"]
      );
      expect(getModuleThemeColor("/02-scalability/load-balancing")).toBe(
        MODULE_COLOR_MAP["02-scalability"]
      );
      expect(getModuleThemeColor("/07-real-world-systems/netflix")).toBe(
        MODULE_COLOR_MAP["07-real-world-systems"]
      );
    });

    it("returns default theme color for root or unrecognized routes", () => {
      expect(getModuleThemeColor("/")).toBe(DEFAULT_THEME_COLOR);
      expect(getModuleThemeColor("/index.html")).toBe(DEFAULT_THEME_COLOR);
      expect(getModuleThemeColor("/unknown-section/foo")).toBe(
        DEFAULT_THEME_COLOR
      );
    });
  });

  describe("DOM animation initializers", () => {
    let container: HTMLElement;

    beforeEach(() => {
      container = document.createElement("div");
      document.body.appendChild(container);
    });

    afterEach(() => {
      container.remove();
      vi.restoreAllMocks();
    });

    it("initHeadingFadeIn marks headings with scroll-fade-heading", () => {
      container.innerHTML = `
        <div class="vp-doc">
          <h2>Heading 2</h2>
          <h3>Heading 3</h3>
        </div>
      `;

      let observedTargets: Element[] = [];
      window.IntersectionObserver = vi.fn().mockImplementation((cb) => ({
        observe: vi.fn((el) => observedTargets.push(el)),
        unobserve: vi.fn(),
        disconnect: vi.fn(),
      })) as unknown as typeof IntersectionObserver;

      const cleanup = initHeadingFadeIn(container);
      const h2 = container.querySelector("h2");
      const h3 = container.querySelector("h3");

      expect(h2?.classList.contains("scroll-fade-heading")).toBe(true);
      expect(h3?.classList.contains("scroll-fade-heading")).toBe(true);
      expect(observedTargets.length).toBe(2);

      cleanup();
    });

    it("initSidebarStagger sets CSS variable --i on sidebar items", () => {
      container.innerHTML = `
        <div class="VPSidebar">
          <div class="VPSidebarItem">Item 0</div>
          <div class="VPSidebarItem">Item 1</div>
          <div class="VPSidebarItem">Item 2</div>
        </div>
      `;

      initSidebarStagger(container);
      const items = container.querySelectorAll<HTMLElement>(".VPSidebarItem");

      expect(items[0].style.getPropertyValue("--i")).toBe("0");
      expect(items[1].style.getPropertyValue("--i")).toBe("1");
      expect(items[2].style.getPropertyValue("--i")).toBe("2");
    });

    it("initProgressiveMermaid sets up progressive node illumination", () => {
      container.innerHTML = `
        <svg class="mermaid">
          <g class="node" id="node1"></g>
          <g class="node" id="node2"></g>
        </svg>
      `;

      let observerCb: IntersectionObserverCallback | null = null;
      window.IntersectionObserver = vi.fn().mockImplementation((cb) => {
        observerCb = cb;
        return {
          observe: vi.fn(),
          unobserve: vi.fn(),
          disconnect: vi.fn(),
        };
      }) as unknown as typeof IntersectionObserver;

      const svg = container.querySelector("svg")!;
      const cleanup = initProgressiveMermaid(svg);

      const nodes = svg.querySelectorAll<HTMLElement>(".node");
      expect(nodes[0].style.opacity).toBe("0");

      if (observerCb) {
        (observerCb as IntersectionObserverCallback)(
          [
            {
              isIntersecting: true,
              target: svg,
            } as unknown as IntersectionObserverEntry,
          ],
          { unobserve: vi.fn() } as unknown as IntersectionObserver
        );
      }

      cleanup();
    });

    it("initSmoothTOCScroll handles anchor clicks without throwing", () => {
      container.innerHTML = `
        <a href="#test-section" class="header-anchor">Link</a>
        <div id="test-section" style="margin-top: 100px;">Target</div>
      `;

      const scrollToSpy = vi.fn();
      window.scrollTo = scrollToSpy;

      const cleanup = initSmoothTOCScroll();
      const link = container.querySelector("a")!;

      link.dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(scrollToSpy).toHaveBeenCalled();
      cleanup();
    });

    it("initParallaxHero attaches without throwing", () => {
      const cleanup = initParallaxHero();
      expect(typeof cleanup).toBe("function");
      cleanup();
    });
  });
});
