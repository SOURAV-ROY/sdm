import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from "vue";
import { XP_CHANGED_EVENT } from "./useXp";

/**
 * useAchievements — Task 3.2.3: gentle, opt-in achievement badges.
 *
 * Achievements are derived from real local state (XP awards, quiz records,
 * progress) rather than a second tracking system. Like XP/streak, tracking is
 * **off by default** via its own flag (`sdm:achievements:enabled`) so the
 * features stay independent. All state is local-only.
 *
 * Note: there are only 11 distinct visualizers in this site, so "interact with
 * 25 vizzes" is interpreted as 25 viz interactions (repeat interactions count,
 * unlike XP which is once-per-viz). This is documented in COMPONENTS.md.
 */

export const ACHIEVEMENTS_STORAGE_KEY = "sdm:achievements";
export const ACHIEVEMENTS_ENABLED_KEY = "sdm:achievements:enabled";
export const ACHIEVEMENTS_CHANGED_EVENT = "sdm:achievements-changed";

/** Number of distinct vizzes available in the site. */
export const VIZ_TOTAL = 11;
/** "Visualizer" goal: 25 interactions (repeat visits count). */
export const VISUALIZER_GOAL = 25;
/** "Quiz Whiz" goal: 10 perfect (100%) quizzes. */
export const QUIZ_WHIZ_GOAL = 10;
/** "Polyglot" goal: pages read across 3+ module categories. */
export const POLYGLOT_GOAL = 3;

export type AchievementId =
  | "first-steps"
  | "completionist"
  | "quiz-whiz"
  | "visualizer"
  | "polyglot";

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  icon: string;
  description: string;
  /** Human-readable goal, e.g. "10 perfect quizzes". */
  goalLabel: string;
}

/** Frozen achievement catalog — single source of truth for UI + logic. */
export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] =
  Object.freeze([
    Object.freeze({
      id: "first-steps",
      title: "First Steps",
      icon: "🌱",
      description: "Read your first page.",
      goalLabel: "Read 1 page",
    }),
    Object.freeze({
      id: "completionist",
      title: "Completionist",
      icon: "🏆",
      description: "Complete every page in one module.",
      goalLabel: "100% of one module",
    }),
    Object.freeze({
      id: "quiz-whiz",
      title: "Quiz Whiz",
      icon: "🧠",
      description: "Ace 10 quizzes with a perfect score.",
      goalLabel: "10 perfect quizzes",
    }),
    Object.freeze({
      id: "visualizer",
      title: "Visualizer",
      icon: "🎛️",
      description: "Interact with visualizers 25 times.",
      goalLabel: "25 viz interactions",
    }),
    Object.freeze({
      id: "polyglot",
      title: "Polyglot",
      icon: "🌍",
      description: "Read pages across 3+ categories.",
      goalLabel: "3+ categories",
    }),
  ]);

export interface AchievementState {
  /** Ids already/unlocked, keyed by achievement id. */
  unlocked: Record<string, number>;
  /** Total viz interactions observed (repeat interactions count). */
  vizInteractions: number;
}

export const EMPTY_ACHIEVEMENTS_STATE: Readonly<AchievementState> =
  Object.freeze({
    unlocked: {},
    vizInteractions: 0,
  });

function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readStorage(key: string): string | null {
  if (!hasLocalStorage()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* quota / private mode — ignore */
  }
}

/** Normalize any persisted value into a valid AchievementState. */
export function normalizeAchievementsState(value: unknown): AchievementState {
  if (!value || typeof value !== "object")
    return { ...EMPTY_ACHIEVEMENTS_STATE };
  const raw = value as Partial<AchievementState>;
  const unlocked: Record<string, number> = {};

  if (raw.unlocked && typeof raw.unlocked === "object") {
    for (const [key, value] of Object.entries(raw.unlocked)) {
      if (
        ACHIEVEMENT_DEFINITIONS.some((a) => a.id === key) &&
        typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0
      ) {
        unlocked[key] = value;
      }
    }
  }

  return {
    unlocked,
    vizInteractions:
      typeof raw.vizInteractions === "number" &&
      Number.isFinite(raw.vizInteractions)
        ? Math.max(0, Math.floor(raw.vizInteractions))
        : 0,
  };
}

/** Read achievement state from localStorage (SSR-safe, bad-JSON tolerant). */
export function readAchievementsState(): AchievementState {
  const raw = readStorage(ACHIEVEMENTS_STORAGE_KEY);
  if (!raw) return { ...EMPTY_ACHIEVEMENTS_STATE };
  try {
    return normalizeAchievementsState(JSON.parse(raw));
  } catch {
    return { ...EMPTY_ACHIEVEMENTS_STATE };
  }
}

/** Persist achievement state. */
export function writeAchievementsState(state: AchievementState): void {
  writeStorage(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(state));
}

/** Read the achievements opt-in flag (default false). */
export function readAchievementsEnabled(): boolean {
  return readStorage(ACHIEVEMENTS_ENABLED_KEY) === "true";
}

/** Persist the achievements opt-in flag. */
export function writeAchievementsEnabled(enabled: boolean): void {
  writeStorage(ACHIEVEMENTS_ENABLED_KEY, enabled ? "true" : "false");
}

/** Module/category key for a page path (first path segment). */
export function moduleFromPagePath(path: string): string {
  const clean = String(path ?? "")
    .replace(/^page:/, "")
    .replace(/^\/+/, "")
    .split("/")[0]
    .trim();
  return clean || "misc";
}

/** Number of distinct modules among XP `page:` award ids. */
export function countCategories(pageAwardIds: readonly string[]): number {
  const modules = new Set(
    pageAwardIds
      .filter((id) => id.startsWith("page:"))
      .map((id) => moduleFromPagePath(id))
  );
  return modules.size;
}

/** Number of quiz awards with a recorded id (passed quizzes). */
export function countQuizAwards(awardIds: readonly string[]): number {
  return awardIds.filter((id) => id.startsWith("quiz:")).length;
}

export interface AchievementProgress {
  unlocked: boolean;
  current: number;
  goal: number;
}

export type AchievementProgressMap = Record<AchievementId, AchievementProgress>;

/**
 * Pure evaluation of which achievements are met, from current counters.
 * `perfectQuizzes` comes from quiz records (percentage === 100); `moduleDone`
 * is true when any module reached 100% (computed by the caller from progress).
 */
export function evaluateAchievements(input: {
  pageAwardIds: readonly string[];
  perfectQuizzes: number;
  vizInteractions: number;
  moduleComplete: boolean;
  state: AchievementState;
}): AchievementProgressMap {
  const pages = input.pageAwardIds.filter((id) =>
    id.startsWith("page:")
  ).length;
  const categories = countCategories(input.pageAwardIds);
  const viz = Math.min(input.vizInteractions, VISUALIZER_GOAL);
  const quizzes = Math.min(input.perfectQuizzes, QUIZ_WHIZ_GOAL);

  const met: Record<AchievementId, { current: number; goal: number }> = {
    "first-steps": { current: Math.min(pages, 1), goal: 1 },
    completionist: {
      current: input.moduleComplete ? 1 : 0,
      goal: 1,
    },
    "quiz-whiz": { current: quizzes, goal: QUIZ_WHIZ_GOAL },
    visualizer: { current: viz, goal: VISUALIZER_GOAL },
    polyglot: { current: categories, goal: POLYGLOT_GOAL },
  };

  const map = {} as AchievementProgressMap;
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const { current, goal } = met[def.id];
    const already = input.state.unlocked[def.id] !== undefined;
    map[def.id] = {
      unlocked: already || current >= goal,
      current,
      goal,
    };
  }
  return map;
}

export interface UseAchievementsReturn {
  enabled: Ref<boolean>;
  unlockedCount: ComputedRef<number>;
  total: ComputedRef<number>;
  progress: ComputedRef<AchievementProgressMap>;
  /** Record one viz interaction (counts toward Visualizer). */
  recordVizInteraction: () => void;
  /** Re-evaluate achievements from persisted state; returns newly unlocked ids. */
  refresh: () => AchievementId[];
  enable: () => void;
  disable: () => void;
  reset: () => void;
}

/** Reactive achievement store, gated by the shared XP opt-in flag. */
export function useAchievements(): UseAchievementsReturn {
  const state = ref<AchievementState>({ ...EMPTY_ACHIEVEMENTS_STATE });
  const enabled = ref(false);
  let hydrated = false;

  function hydrate(): void {
    if (hydrated || !hasLocalStorage()) return;
    state.value = readAchievementsState();
    enabled.value = readAchievementsEnabled();
    hydrated = true;
  }

  function persist(): void {
    if (!hydrated) return;
    writeAchievementsState(state.value);
  }

  function readPerfectQuizzes(): number {
    if (!hasLocalStorage()) return 0;
    try {
      const raw = window.localStorage.getItem("sdm:quiz:records");
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as {
        records?: Record<string, { percentage?: number }>;
      };
      const records = parsed?.records;
      if (!records || typeof records !== "object") return 0;
      return Object.values(records).filter((r) => r?.percentage === 100).length;
    } catch {
      return 0;
    }
  }

  function readPageAwardIds(): string[] {
    if (!hasLocalStorage()) return [];
    try {
      const raw = window.localStorage.getItem("sdm:xp");
      if (!raw) return [];
      const parsed = JSON.parse(raw) as {
        awards?: Record<string, { id?: string; source?: string }>;
      };
      const awards = parsed?.awards;
      if (!awards || typeof awards !== "object") return [];
      return Object.values(awards)
        .filter((a) => a?.source === "page" && typeof a.id === "string")
        .map((a) => a.id as string);
    } catch {
      return [];
    }
  }

  function readModuleComplete(): boolean {
    if (!hasLocalStorage()) return false;
    try {
      const raw = window.localStorage.getItem("sdm:progress");
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        completed?: Record<string, unknown>;
      };
      const completed = parsed?.completed;
      if (!completed || typeof completed !== "object") return false;

      // No static manifest is shipped; infer a module as complete when every
      // distinct page seen in the XP awards for that module is also completed.
      const pageIds = readPageAwardIds().map((id) => id.replace(/^page:/, ""));
      const byModule = new Map<string, { seen: number; done: number }>();
      for (const page of pageIds) {
        const mod = moduleFromPagePath(page);
        const entry = byModule.get(mod) ?? { seen: 0, done: 0 };
        entry.seen += 1;
        if (Object.prototype.hasOwnProperty.call(completed, page))
          entry.done += 1;
        byModule.set(mod, entry);
      }
      return [...byModule.values()].some(
        (m) => m.seen > 0 && m.done === m.seen
      );
    } catch {
      return false;
    }
  }

  function refresh(): AchievementId[] {
    hydrate();
    if (!enabled.value) return [];

    const before = new Set(Object.keys(state.value.unlocked));
    const progress = evaluateAchievements({
      pageAwardIds: readPageAwardIds(),
      perfectQuizzes: readPerfectQuizzes(),
      vizInteractions: state.value.vizInteractions,
      moduleComplete: readModuleComplete(),
      state: state.value,
    });

    const now = Date.now();
    const unlocked: Record<string, number> = { ...state.value.unlocked };
    const newly: AchievementId[] = [];
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      if (progress[def.id].unlocked && unlocked[def.id] === undefined) {
        unlocked[def.id] = now;
        newly.push(def.id);
      }
    }
    state.value = { ...state.value, unlocked };
    persist();
    return newly;
  }

  function recordVizInteraction(): void {
    hydrate();
    if (!enabled.value) return;
    state.value = {
      ...state.value,
      vizInteractions: state.value.vizInteractions + 1,
    };
    persist();
    refresh();
  }

  function emitChanged(newly: AchievementId[]): void {
    if (
      typeof window === "undefined" ||
      typeof window.dispatchEvent !== "function" ||
      newly.length === 0
    ) {
      return;
    }
    window.dispatchEvent(
      new CustomEvent(ACHIEVEMENTS_CHANGED_EVENT, {
        detail: {
          unlocked: newly,
          count: Object.keys(state.value.unlocked).length,
        },
      })
    );
  }

  function handleXpChanged(): void {
    emitChanged(refresh());
  }

  function handleCompletion(): void {
    emitChanged(refresh());
  }

  function handleQuizPassed(): void {
    emitChanged(refresh());
  }

  function handleVizInteraction(event: Event): void {
    const target = event.target as {
      closest?: (s: string) => Element | null;
    } | null;
    if (!target || typeof target.closest !== "function") return;
    if (!target.closest("[data-viz]")) return;
    recordVizInteraction();
  }

  function handleVizCompleted(): void {
    recordVizInteraction();
  }

  function enable(): void {
    hydrate();
    enabled.value = true;
    writeAchievementsEnabled(true);
    emitChanged(refresh());
  }

  function disable(): void {
    enabled.value = false;
    writeAchievementsEnabled(false);
  }

  function reset(): void {
    state.value = { ...EMPTY_ACHIEVEMENTS_STATE };
    enabled.value = false;
    writeAchievementsState(state.value);
    writeAchievementsEnabled(false);
  }

  watch(enabled, (value) => {
    if (hydrated) writeAchievementsEnabled(value);
  });

  if (getCurrentInstance()) {
    onMounted(() => {
      hydrate();
      emitChanged(refresh());
      if (typeof window === "undefined") return;
      window.addEventListener(XP_CHANGED_EVENT, handleXpChanged);
      window.addEventListener("sdm:completion-changed", handleCompletion);
      window.addEventListener("sdm:quiz-passed", handleQuizPassed);
      window.addEventListener("sdm:viz-completed", handleVizCompleted);
      document.addEventListener("pointerdown", handleVizInteraction, true);
    });
    onBeforeUnmount(() => {
      if (typeof window === "undefined") return;
      window.removeEventListener(XP_CHANGED_EVENT, handleXpChanged);
      window.removeEventListener("sdm:completion-changed", handleCompletion);
      window.removeEventListener("sdm:quiz-passed", handleQuizPassed);
      window.removeEventListener("sdm:viz-completed", handleVizCompleted);
      document.removeEventListener("pointerdown", handleVizInteraction, true);
    });
  }

  const unlockedCount = computed(
    () => Object.keys(state.value.unlocked).length
  );
  const total = computed(() => ACHIEVEMENT_DEFINITIONS.length);
  const progress = computed(() =>
    evaluateAchievements({
      pageAwardIds: readPageAwardIds(),
      perfectQuizzes: readPerfectQuizzes(),
      vizInteractions: state.value.vizInteractions,
      moduleComplete: readModuleComplete(),
      state: state.value,
    })
  );

  return {
    enabled,
    unlockedCount,
    total,
    progress,
    recordVizInteraction,
    refresh,
    enable,
    disable,
    reset,
  };
}
