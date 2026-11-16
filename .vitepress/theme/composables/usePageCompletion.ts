import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  unref,
  getCurrentInstance,
} from "vue";
import type { MaybeRefOrGetter } from "vue";
import { useProgress } from "./useProgress";

export const PAGE_COMPLETED_KEY_PREFIX = "sdm:completed:";
export const COMPLETION_CHANGED_EVENT = "sdm:completion-changed";

export interface PageCompletionRecord {
  completed: boolean;
  completedAt?: number;
}

/**
 * Normalizes a route path or file path into a clean, canonical page slug.
 * E.g.:
 * - "/01-foundations/clustering-fundamentals.html" -> "01-foundations/clustering-fundamentals"
 * - "/02-scalability/load-balancing" -> "02-scalability/load-balancing"
 * - "/01-foundations/README.md" -> "01-foundations/README"
 * - "/" -> "index"
 */
export function normalizePagePath(rawPath: string): string {
  if (!rawPath) return "";
  let clean = String(rawPath).trim();
  if (!clean) return "";
  if (clean === "/" || clean === "/index.html" || clean === "index.html") {
    return "index";
  }
  // Strip scheme + host if full URL passed
  clean = clean.replace(/^[a-zA-Z]+:\/\/[^/]+/, "");
  // Strip query string and hash
  clean = clean.split("?")[0].split("#")[0];
  // Strip leading slashes
  clean = clean.replace(/^\/+/, "");
  // Strip trailing .html or .md
  clean = clean.replace(/\.(html|md)$/, "");
  // Strip trailing slashes
  clean = clean.replace(/\/+$/, "");
  return clean || "index";
}

/**
 * Returns the exact localStorage key for a page path.
 * E.g. "sdm:completed:01-foundations/clustering-fundamentals"
 */
export function getPageCompletionKey(path: string): string {
  const normalized = normalizePagePath(path);
  return `${PAGE_COMPLETED_KEY_PREFIX}${normalized}`;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

/**
 * Reads completion record from localStorage for a given page path.
 * Supports boolean strings ("true"/"false") as well as JSON objects ({ completed: true, completedAt: ... }).
 */
export function readPageCompletion(path: string): PageCompletionRecord {
  if (!hasLocalStorage()) {
    return { completed: false };
  }
  const key = getPageCompletionKey(path);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return { completed: false };
    }
    if (raw === "true") {
      return { completed: true };
    }
    if (raw === "false") {
      return { completed: false };
    }
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      return {
        completed: Boolean(parsed.completed ?? true),
        completedAt:
          typeof parsed.completedAt === "number"
            ? parsed.completedAt
            : undefined,
      };
    }
    return { completed: Boolean(parsed) };
  } catch {
    return { completed: false };
  }
}

/**
 * Writes or removes the completion record from localStorage and broadcasts the change.
 */
export function writePageCompletion(
  path: string,
  completed: boolean,
  completedAt: number = Date.now()
): PageCompletionRecord {
  const normalized = normalizePagePath(path);
  const key = getPageCompletionKey(normalized);
  const record: PageCompletionRecord = completed
    ? { completed: true, completedAt }
    : { completed: false };

  if (hasLocalStorage()) {
    try {
      if (completed) {
        window.localStorage.setItem(key, JSON.stringify(record));
      } else {
        window.localStorage.removeItem(key);
      }

      // Also sync to useProgress store so global stats/ProgressTracker reflect this
      try {
        const progress = useProgress();
        if (completed) {
          progress.markComplete(normalized);
        } else {
          progress.markIncomplete(normalized);
        }
      } catch {
        // useProgress sync optional
      }

      // Broadcast event for local reactive updates across components and tabs
      if (typeof window.dispatchEvent === "function") {
        window.dispatchEvent(
          new CustomEvent(COMPLETION_CHANGED_EVENT, {
            detail: { path: normalized, completed, completedAt },
          })
        );
      }
    } catch {
      // Quota exceeded or restricted storage
    }
  }

  return record;
}

/**
 * Vue composable for tracking completion state of a page.
 *
 * @param pathInput Optional reactive or raw page path. If omitted, callers can set or pass dynamically.
 */
export function usePageCompletion(pathInput?: MaybeRefOrGetter<string>) {
  const currentPath = computed(() => {
    if (!pathInput) return "";
    if (typeof pathInput === "function") {
      return normalizePagePath(pathInput());
    }
    return normalizePagePath(unref(pathInput));
  });

  const isCompleted = ref(false);
  const completedAt = ref<number | undefined>(undefined);

  function syncFromStorage() {
    if (!currentPath.value) {
      isCompleted.value = false;
      completedAt.value = undefined;
      return;
    }
    const record = readPageCompletion(currentPath.value);
    isCompleted.value = record.completed;
    completedAt.value = record.completedAt;
  }

  function markComplete(timestamp = Date.now()) {
    if (!currentPath.value) return;
    const record = writePageCompletion(currentPath.value, true, timestamp);
    isCompleted.value = record.completed;
    completedAt.value = record.completedAt;
  }

  function markIncomplete() {
    if (!currentPath.value) return;
    const record = writePageCompletion(currentPath.value, false);
    isCompleted.value = record.completed;
    completedAt.value = undefined;
  }

  function toggle() {
    if (isCompleted.value) {
      markIncomplete();
      return false;
    } else {
      markComplete();
      return true;
    }
  }

  // Watch currentPath changes synchronously so reactive updates are immediate
  watch(
    currentPath,
    () => {
      syncFromStorage();
    },
    { immediate: true, flush: "sync" }
  );

  // Sync with window events (cross-component and cross-tab)
  function handleCustomEvent(e: Event) {
    const custom = e as CustomEvent<{
      path: string;
      completed: boolean;
      completedAt?: number;
    }>;
    if (custom.detail && custom.detail.path === currentPath.value) {
      isCompleted.value = custom.detail.completed;
      completedAt.value = custom.detail.completedAt;
    }
  }

  function handleStorageEvent(e: StorageEvent) {
    if (e.key === getPageCompletionKey(currentPath.value)) {
      syncFromStorage();
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      syncFromStorage();
      if (typeof window !== "undefined") {
        window.addEventListener(COMPLETION_CHANGED_EVENT, handleCustomEvent);
        window.addEventListener("storage", handleStorageEvent);
      }
    });

    onBeforeUnmount(() => {
      if (typeof window !== "undefined") {
        window.removeEventListener(COMPLETION_CHANGED_EVENT, handleCustomEvent);
        window.removeEventListener("storage", handleStorageEvent);
      }
    });
  }

  return {
    currentPath,
    isCompleted,
    completedAt,
    markComplete,
    markIncomplete,
    toggle,
    syncFromStorage,
  };
}
