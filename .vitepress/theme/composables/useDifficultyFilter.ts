import {
  ref,
  computed,
  onMounted,
  onBeforeUnmount,
  watch,
  getCurrentInstance,
} from "vue";
import { useRoute } from "vitepress";
import {
  type DifficultyLevel,
  inferDifficultyFromModule,
  getDifficultyMeta,
} from "./useDifficulty";

export type DifficultyFilter = "all" | DifficultyLevel;

export const DIFFICULTY_FILTER_STORAGE_KEY = "sdm:difficulty-filter";
export const DIFFICULTY_FILTER_CHANGED_EVENT = "sdm:difficulty-filter-changed";

export interface FilterOption {
  id: DifficultyFilter;
  label: string;
  icon: string;
  color: string;
  description: string;
}

export const DIFFICULTY_FILTER_OPTIONS: FilterOption[] = [
  {
    id: "all",
    label: "All",
    icon: "🌐",
    color: "#64748b",
    description: "Show all topics across all modules",
  },
  {
    id: "beginner",
    label: "Beginner",
    icon: "🌱",
    color: "#10b981",
    description: "Foundational topics (Module 01)",
  },
  {
    id: "intermediate",
    label: "Intermediate",
    icon: "⚡",
    color: "#f59e0b",
    description: "Scalability, databases & caching (Modules 02–07)",
  },
  {
    id: "advanced",
    label: "Advanced",
    icon: "🔥",
    color: "#ef4444",
    description: "Case studies, patterns & interview prep (Modules 08–12)",
  },
];

/**
 * Resolves difficulty level for a sidebar URL/path.
 */
export function resolvePathDifficulty(pathOrHref: string): DifficultyLevel {
  if (!pathOrHref) return "intermediate";
  const clean = pathOrHref.replace(/^\/+/, "");

  // Module 01 foundations -> beginner
  if (/^01-/.test(clean)) return "beginner";
  // Modules 02-07 core -> intermediate
  if (/^0[2-7]-/.test(clean)) return "intermediate";
  // Modules 08-12 advanced -> advanced
  if (/^(0[89]|1[0-2])-/.test(clean)) return "advanced";

  return inferDifficultyFromModule(clean);
}

/**
 * Reads stored filter from localStorage.
 */
export function loadStoredFilter(): DifficultyFilter {
  if (typeof localStorage === "undefined") return "all";
  try {
    const val = localStorage.getItem(DIFFICULTY_FILTER_STORAGE_KEY);
    if (
      val === "all" ||
      val === "beginner" ||
      val === "intermediate" ||
      val === "advanced"
    ) {
      return val;
    }
    return "all";
  } catch {
    return "all";
  }
}

/**
 * Persists filter to localStorage.
 */
export function saveStoredFilter(filter: DifficultyFilter): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(DIFFICULTY_FILTER_STORAGE_KEY, filter);
  } catch {
    // Ignore sandbox errors
  }
}

/**
 * Scans the sidebar DOM and tags all sidebar items with difficulty attributes.
 * Hides non-matching items and empty section groups when an active filter is selected.
 */
export function applyDifficultyFilterToDOM(
  filter: DifficultyFilter,
  container?: Element | null
): { total: number; visible: number } {
  if (typeof document === "undefined") {
    return { total: 0, visible: 0 };
  }

  const root =
    container ||
    document.getElementById("VPSidebarNav") ||
    document.querySelector(".VPSidebar");

  if (!root) {
    return { total: 0, visible: 0 };
  }

  root.setAttribute("data-difficulty-filter", filter);

  // Find all distinct sidebar links
  const allLinks = root.querySelectorAll("a.VPLink");
  let totalLinks = 0;
  let visibleLinks = 0;

  for (const link of Array.from(allLinks)) {
    const item = link.closest(".VPSidebarItem");
    if (!item) continue;

    totalLinks++;
    const href = link.getAttribute("href") || "";
    const itemDiff = resolvePathDifficulty(href);
    item.setAttribute("data-difficulty", itemDiff);

    const matches = filter === "all" || itemDiff === filter;
    if (matches) {
      item.classList.remove("sdm-diff-hidden");
      item.classList.add("sdm-diff-visible");
      item.setAttribute("data-diff-match", "true");
      visibleLinks++;
    } else {
      item.classList.add("sdm-diff-hidden");
      item.classList.remove("sdm-diff-visible");
      item.setAttribute("data-diff-match", "false");
    }
  }

  // Handle section groups (e.g. section.VPSidebarItem.level-0)
  const sections = root.querySelectorAll("section.VPSidebarItem.level-0");
  for (const section of Array.from(sections)) {
    if (filter === "all") {
      section.classList.remove("sdm-diff-group-hidden");
      continue;
    }

    // Check if section has any visible child links
    const visibleChildren = section.querySelectorAll(".sdm-diff-visible");
    if (visibleChildren.length === 0) {
      section.classList.add("sdm-diff-group-hidden");
    } else {
      section.classList.remove("sdm-diff-group-hidden");
    }
  }

  return { total: totalLinks, visible: visibleLinks };
}

/**
 * useDifficultyFilter composable:
 * Manages reactive difficulty filter state and synchronizes with localStorage and sidebar DOM.
 */
export function useDifficultyFilter() {
  const currentFilter = ref<DifficultyFilter>(loadStoredFilter());
  const stats = ref<{ total: number; visible: number }>({
    total: 0,
    visible: 0,
  });

  let route: { path: string } | undefined;
  try {
    route = useRoute();
  } catch {
    route = undefined;
  }

  let observer: MutationObserver | null = null;

  function syncDOM() {
    if (typeof document === "undefined") return;
    stats.value = applyDifficultyFilterToDOM(currentFilter.value);
  }

  function setFilter(filter: DifficultyFilter): void {
    currentFilter.value = filter;
    saveStoredFilter(filter);
    syncDOM();

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(DIFFICULTY_FILTER_CHANGED_EVENT, {
          detail: { filter },
        })
      );
    }
  }

  function resetFilter(): void {
    setFilter("all");
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      syncDOM();

      // Observe sidebar changes (e.g. expanding/collapsing groups)
      if (
        typeof MutationObserver !== "undefined" &&
        typeof document !== "undefined"
      ) {
        const root =
          document.getElementById("VPSidebarNav") ||
          document.querySelector(".VPSidebar");

        if (root) {
          observer = new MutationObserver(() => {
            // Temporarily disconnect to avoid infinite loop on class mutation
            observer?.disconnect();
            syncDOM();
            if (root) {
              observer?.observe(root, { childList: true, subtree: true });
            }
          });
          observer.observe(root, { childList: true, subtree: true });
        }
      }
    });

    onBeforeUnmount(() => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    });
  }

  if (route) {
    watch(
      () => route?.path,
      () => {
        // Re-sync after route change
        if (typeof window !== "undefined") {
          setTimeout(syncDOM, 50);
        }
      }
    );
  }

  return {
    currentFilter,
    stats,
    options: DIFFICULTY_FILTER_OPTIONS,
    setFilter,
    resetFilter,
    syncDOM,
  };
}
