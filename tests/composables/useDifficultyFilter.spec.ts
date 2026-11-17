import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  resolvePathDifficulty,
  loadStoredFilter,
  saveStoredFilter,
  applyDifficultyFilterToDOM,
  useDifficultyFilter,
  DIFFICULTY_FILTER_STORAGE_KEY,
  DIFFICULTY_FILTER_CHANGED_EVENT,
} from "../../.vitepress/theme/composables/useDifficultyFilter";

describe("useDifficultyFilter Composable (Task 3.1.5)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
  });

  describe("resolvePathDifficulty", () => {
    it("resolves module 01 paths to beginner", () => {
      expect(resolvePathDifficulty("/01-foundations/networking")).toBe(
        "beginner"
      );
      expect(
        resolvePathDifficulty("01-foundations/clustering-fundamentals")
      ).toBe("beginner");
    });

    it("resolves modules 02-07 paths to intermediate", () => {
      expect(resolvePathDifficulty("/02-scalability/load-balancing")).toBe(
        "intermediate"
      );
      expect(resolvePathDifficulty("/03-databases/database-sharding")).toBe(
        "intermediate"
      );
      expect(resolvePathDifficulty("/04-caching/caching")).toBe("intermediate");
      expect(resolvePathDifficulty("/05-messaging/dead-letter-queues")).toBe(
        "intermediate"
      );
      expect(
        resolvePathDifficulty("/06-microservices/distributed-systems")
      ).toBe("intermediate");
      expect(
        resolvePathDifficulty("/07-real-world-systems/twitter-clone")
      ).toBe("intermediate");
    });

    it("resolves modules 08-12 paths to advanced", () => {
      expect(resolvePathDifficulty("/08-case-studies/01-url-shortener")).toBe(
        "advanced"
      );
      expect(resolvePathDifficulty("/09-design-patterns/bloom-filters")).toBe(
        "advanced"
      );
      expect(resolvePathDifficulty("/10-monitoring/prometheus-grafana")).toBe(
        "advanced"
      );
      expect(resolvePathDifficulty("/11-academic-research/papers")).toBe(
        "advanced"
      );
      expect(resolvePathDifficulty("/12-interview-prep/framework")).toBe(
        "advanced"
      );
    });

    it("falls back to intermediate for unspecified or empty paths", () => {
      expect(resolvePathDifficulty("")).toBe("intermediate");
      expect(resolvePathDifficulty("/unknown")).toBe("intermediate");
    });
  });

  describe("loadStoredFilter & saveStoredFilter", () => {
    it("defaults to 'all' when nothing is in localStorage", () => {
      expect(loadStoredFilter()).toBe("all");
    });

    it("saves and recovers valid filters", () => {
      saveStoredFilter("beginner");
      expect(loadStoredFilter()).toBe("beginner");

      saveStoredFilter("advanced");
      expect(loadStoredFilter()).toBe("advanced");
    });

    it("falls back to 'all' on invalid stored values", () => {
      localStorage.setItem(DIFFICULTY_FILTER_STORAGE_KEY, "invalid_level");
      expect(loadStoredFilter()).toBe("all");
    });
  });

  describe("applyDifficultyFilterToDOM", () => {
    function createMockSidebarDOM(): HTMLElement {
      const nav = document.createElement("nav");
      nav.id = "VPSidebarNav";
      nav.innerHTML = `
        <section class="VPSidebarItem level-0 group-1">
          <div class="VPSidebarItem level-1 item-1">
            <a class="VPLink" href="/01-foundations/networking">Networking</a>
          </div>
        </section>
        <section class="VPSidebarItem level-0 group-2">
          <div class="VPSidebarItem level-1 item-2">
            <a class="VPLink" href="/02-scalability/load-balancing">Load Balancing</a>
          </div>
        </section>
        <section class="VPSidebarItem level-0 group-3">
          <div class="VPSidebarItem level-1 item-3">
            <a class="VPLink" href="/12-interview-prep/framework">Interview Prep</a>
          </div>
        </section>
      `;
      document.body.appendChild(nav);
      return nav;
    }

    it("applies 'all' filter making all items visible", () => {
      const nav = createMockSidebarDOM();
      const result = applyDifficultyFilterToDOM("all", nav);

      expect(result.total).toBe(3);
      expect(result.visible).toBe(3);
      expect(nav.getAttribute("data-difficulty-filter")).toBe("all");
      expect(nav.querySelectorAll(".sdm-diff-hidden").length).toBe(0);
      expect(nav.querySelectorAll(".sdm-diff-group-hidden").length).toBe(0);
    });

    it("filters DOM for 'beginner' difficulty", () => {
      const nav = createMockSidebarDOM();
      const result = applyDifficultyFilterToDOM("beginner", nav);

      expect(result.total).toBe(3);
      expect(result.visible).toBe(1);

      const item1 = nav.querySelector(".item-1")!;
      const item2 = nav.querySelector(".item-2")!;
      const item3 = nav.querySelector(".item-3")!;

      expect(item1.classList.contains("sdm-diff-visible")).toBe(true);
      expect(item2.classList.contains("sdm-diff-hidden")).toBe(true);
      expect(item3.classList.contains("sdm-diff-hidden")).toBe(true);

      // Group 1 remains visible; Groups 2 & 3 get hidden
      const group1 = nav.querySelector(".group-1")!;
      const group2 = nav.querySelector(".group-2")!;
      const group3 = nav.querySelector(".group-3")!;

      expect(group1.classList.contains("sdm-diff-group-hidden")).toBe(false);
      expect(group2.classList.contains("sdm-diff-group-hidden")).toBe(true);
      expect(group3.classList.contains("sdm-diff-group-hidden")).toBe(true);
    });

    it("filters DOM for 'advanced' difficulty", () => {
      const nav = createMockSidebarDOM();
      const result = applyDifficultyFilterToDOM("advanced", nav);

      expect(result.total).toBe(3);
      expect(result.visible).toBe(1);

      const item3 = nav.querySelector(".item-3")!;
      expect(item3.classList.contains("sdm-diff-visible")).toBe(true);
      expect(item3.getAttribute("data-difficulty")).toBe("advanced");
    });
  });

  describe("useDifficultyFilter Composable Operations", () => {
    it("updates reactive state and dispatches event on setFilter", () => {
      const eventSpy = vi.fn();
      window.addEventListener(DIFFICULTY_FILTER_CHANGED_EVENT, eventSpy);

      const { currentFilter, setFilter, resetFilter } = useDifficultyFilter();
      expect(currentFilter.value).toBe("all");

      setFilter("beginner");
      expect(currentFilter.value).toBe("beginner");
      expect(localStorage.getItem(DIFFICULTY_FILTER_STORAGE_KEY)).toBe(
        "beginner"
      );
      expect(eventSpy).toHaveBeenCalledTimes(1);

      resetFilter();
      expect(currentFilter.value).toBe("all");
      expect(localStorage.getItem(DIFFICULTY_FILTER_STORAGE_KEY)).toBe("all");

      window.removeEventListener(DIFFICULTY_FILTER_CHANGED_EVENT, eventSpy);
    });
  });
});
