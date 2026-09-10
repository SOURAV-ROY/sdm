import { computed, ref, watch } from "vue";

/**
 * useProgress — A composable that tracks per-page completion state
 * across the site using `localStorage`.
 *
 * Storage shape (single key `sdm:progress`):
 *   {
 *     "completed": {
 *       "01-foundations/README": { "completedAt": 1700000000000 },
 *       "02-scalability/caching": { "completedAt": 1700000001000 },
 *       ...
 *     }
 *   }
 *
 * The composable is intentionally decoupled from any UI so it can be
 * unit-tested in isolation. Browser-only APIs (`localStorage`,
 * `window`) are guarded so the composable is safe to import on the
 * server during SSR — reads return empty, writes are no-ops.
 */

/** localStorage key — exported so tests + components share the source of truth. */
export const PROGRESS_STORAGE_KEY = "sdm:progress";

/** A single completion record — extensible for future fields (e.g. score). */
export interface CompletionRecord {
  /** Unix epoch ms when the page was first marked complete. */
  completedAt: number;
}

/** Full persisted progress state. */
export interface ProgressState {
  completed: Record<string, CompletionRecord>;
}

/** Module-level stats used by the UI. */
export interface ModuleStats {
  /** Module slug, e.g. "01-foundations". */
  module: string;
  /** Total pages declared for this module. */
  total: number;
  /** Number of completed pages in this module. */
  done: number;
  /** Percentage 0..100, rounded to one decimal. */
  percent: number;
}

/**
 * Optional per-module page manifest. If provided, per-module percentages
 * are accurate. If not provided, the composable still works but only
 * returns global stats.
 */
export type ModuleManifest = Record<string, string[]>;

const EMPTY_STATE: ProgressState = { completed: {} };

/** True if we are running in a browser with `localStorage`. */
function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

/** Safe getter that always returns a valid state, even on the server. */
function readFromStorage(): ProgressState {
  if (!hasLocalStorage()) return { ...EMPTY_STATE, completed: {} };
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE, completed: {} };
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    if (!parsed || typeof parsed !== "object" || !parsed.completed) {
      return { ...EMPTY_STATE, completed: {} };
    }
    // Normalize — drop any malformed entries.
    const completed: Record<string, CompletionRecord> = {};
    for (const [k, v] of Object.entries(parsed.completed)) {
      if (v && typeof v === "object" && typeof v.completedAt === "number") {
        completed[k] = { completedAt: v.completedAt };
      }
    }
    return { completed };
  } catch {
    return { ...EMPTY_STATE, completed: {} };
  }
}

function writeToStorage(state: ProgressState): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or storage disabled — silently ignore.
  }
}

function removeFromStorage(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Derive the module slug from a page path. The convention used across
 * this site is `{module-number}-{name}/...`, e.g.
 * "01-foundations/README" → "01-foundations".
 *
 * Falls back to the first path segment if the path does not start with
 * a numbered module.
 */
export function moduleFromPath(path: string): string {
  if (!path) return "";
  const segment = path.split("/")[0] ?? "";
  // "01-foundations" → matches our convention.
  if (/^\d{2}-/.test(segment)) return segment;
  return segment || "misc";
}

/**
 * Vue composable. Always returns refs/computeds — never throws.
 *
 * @param manifest Optional map of `module-slug → page-paths` so per-module
 *                 percentages are accurate.
 */
export function useProgress(manifest: ModuleManifest = {}) {
  // Reactive copy of persisted state. Seeded lazily so SSR returns empty.
  const state = ref<ProgressState>({ ...EMPTY_STATE, completed: {} });
  const hydrated = ref(false);

  // Lazy hydration — must run on the client. We do it inside a function
  // call rather than at module top-level so the composable can be
  // imported on the server without side effects.
  function hydrate(): void {
    if (hydrated.value || !hasLocalStorage()) return;
    state.value = readFromStorage();
    hydrated.value = true;
  }

  // ─── Mutations ───────────────────────────────────────────────────────
  function markComplete(path: string): void {
    hydrate();
    if (!path) return;
    // Don't downgrade an earlier completion timestamp.
    const existing = state.value.completed[path];
    if (existing && typeof existing.completedAt === "number") return;
    state.value = {
      completed: {
        ...state.value.completed,
        [path]: { completedAt: Date.now() },
      },
    };
  }

  function markIncomplete(path: string): void {
    hydrate();
    if (!path) return;
    if (!(path in state.value.completed)) return;
    const next = { ...state.value.completed };
    delete next[path];
    state.value = { completed: next };
  }

  /** Toggle the completion state for a path. Returns the new state. */
  function toggle(path: string): boolean {
    hydrate();
    if (state.value.completed[path]) {
      markIncomplete(path);
      return false;
    }
    markComplete(path);
    return true;
  }

  /** Wipe all progress after confirmation. */
  function resetAll(): void {
    state.value = { ...EMPTY_STATE, completed: {} };
    removeFromStorage();
  }

  // Persist on every change — but only after hydration, otherwise we'd
  // overwrite a real user's saved state with an empty seed.
  if (hasLocalStorage()) {
    watch(
      state,
      (next) => {
        if (!hydrated.value) return;
        writeToStorage(next);
      },
      { deep: true, flush: "sync" }
    );
  }

  // ─── Queries ─────────────────────────────────────────────────────────
  function isComplete(path: string): boolean {
    return Boolean(state.value.completed[path]);
  }

  /** All completed page paths. */
  const completedPaths = computed<string[]>(() =>
    Object.keys(state.value.completed)
  );

  /** Total pages across the manifest (0 if no manifest). */
  const totalPages = computed<number>(() => {
    if (!manifest) return 0;
    return Object.values(manifest).reduce(
      (sum, pages) => sum + pages.length,
      0
    );
  });

  /** Unique modules declared in the manifest. */
  const modules = computed<string[]>(() => Object.keys(manifest));

  /** Per-module completion stats. */
  const moduleStats = computed<ModuleStats[]>(() => {
    return modules.value.map((module) => {
      const pages = manifest[module] ?? [];
      const total = pages.length;
      const done = pages.reduce(
        (count, p) => count + (state.value.completed[p] ? 1 : 0),
        0
      );
      const percent = total === 0 ? 0 : (done / total) * 100;
      return {
        module,
        total,
        done,
        percent: Math.round(percent * 10) / 10,
      };
    });
  });

  /** Global completion percentage (0..100). */
  const globalPercent = computed<number>(() => {
    const total = totalPages.value;
    if (total === 0) return 0;
    const done = moduleStats.value.reduce((s, m) => s + m.done, 0);
    return Math.round((done / total) * 1000) / 10;
  });

  return {
    // state
    state,
    hydrated,
    // mutations
    hydrate,
    markComplete,
    markIncomplete,
    toggle,
    resetAll,
    // queries
    isComplete,
    completedPaths,
    totalPages,
    modules,
    moduleStats,
    globalPercent,
  };
}
