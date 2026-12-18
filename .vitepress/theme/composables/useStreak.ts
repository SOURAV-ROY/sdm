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

/**
 * useStreak — Task 3.2.2: daily-visit streak counter (gentle, opt-in).
 *
 * A streak is recorded once per local calendar day: visiting on consecutive
 * days grows it; missing a day resets it to 1. All logic is pure and takes an
 * explicit day key so it is fully unit-testable without faking the clock. Day
 * keys use local time (`YYYY-MM-DD`), matching `useFlashcards.getTodayDateString`.
 *
 * Like the XP system, tracking is **off by default** (`sdm:streak:enabled`)
 * and all state is local-only — no server.
 */

export const STREAK_STORAGE_KEY = "sdm:streak";
export const STREAK_ENABLED_KEY = "sdm:streak:enabled";
export const STREAK_CHANGED_EVENT = "sdm:streak-changed";

export interface StreakState {
  /** Consecutive days visited (0 when never recorded). */
  count: number;
  /** Local day key of the most recent visit ("YYYY-MM-DD"), or "". */
  lastVisit: string;
  /** Longest streak ever reached. */
  best: number;
}

export const EMPTY_STREAK_STATE: Readonly<StreakState> = Object.freeze({
  count: 0,
  lastVisit: "",
  best: 0,
});

/** Today's local date as "YYYY-MM-DD" (mirrors useFlashcards' helper). */
export function getLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Parse a "YYYY-MM-DD" key into a local-midnight Date. */
function parseDayKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** The day key for the calendar day before `dayKey` (DST-safe). */
export function previousDayKey(dayKey: string): string {
  const date = parseDayKey(dayKey);
  if (!date) return "";
  date.setDate(date.getDate() - 1);
  return getLocalDayKey(date);
}

/** Whether `dayKey` is a valid "YYYY-MM-DD" local date key. */
export function isValidDayKey(dayKey: string): boolean {
  const date = parseDayKey(dayKey);
  return Boolean(date && getLocalDayKey(date) === dayKey);
}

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

/** Normalize any persisted value into a valid StreakState. */
export function normalizeStreakState(value: unknown): StreakState {
  if (!value || typeof value !== "object") return { ...EMPTY_STREAK_STATE };
  const raw = value as Partial<StreakState>;

  const count =
    typeof raw.count === "number" && Number.isFinite(raw.count)
      ? Math.max(0, Math.floor(raw.count))
      : 0;
  const best =
    typeof raw.best === "number" && Number.isFinite(raw.best)
      ? Math.max(count, Math.floor(raw.best))
      : count;
  const lastVisit =
    typeof raw.lastVisit === "string" && isValidDayKey(raw.lastVisit)
      ? raw.lastVisit
      : "";

  return { count, lastVisit, best };
}

/** Read streak state from localStorage (SSR-safe, resilient to bad JSON). */
export function readStreakState(): StreakState {
  const raw = readStorage(STREAK_STORAGE_KEY);
  if (!raw) return { ...EMPTY_STREAK_STATE };
  try {
    return normalizeStreakState(JSON.parse(raw));
  } catch {
    return { ...EMPTY_STREAK_STATE };
  }
}

/** Persist streak state. */
export function writeStreakState(state: StreakState): void {
  writeStorage(STREAK_STORAGE_KEY, JSON.stringify(state));
}

/** Read the opt-in flag (default false). */
export function readStreakEnabled(): boolean {
  return readStorage(STREAK_ENABLED_KEY) === "true";
}

/** Persist the opt-in flag. */
export function writeStreakEnabled(enabled: boolean): void {
  writeStorage(STREAK_ENABLED_KEY, enabled ? "true" : "false");
}

export interface RecordVisitResult {
  state: StreakState;
  /** Points of streak gained: 1 for a new day, 0 for a repeat visit. */
  gained: number;
}

/**
 * Pure daily-visit update. Returns a NEW state; never mutates the input.
 *  - same day        → no change (gained 0)
 *  - consecutive day → count + 1 (gained 1)
 *  - missed day(s)   → count resets to 1 (gained 1)
 *  - first ever      → count 1 (gained 1)
 */
export function recordVisit(
  state: StreakState,
  todayKey: string
): RecordVisitResult {
  if (!isValidDayKey(todayKey)) return { state, gained: 0 };
  if (state.lastVisit === todayKey) return { state, gained: 0 };

  const continued = state.lastVisit === previousDayKey(todayKey);
  const count = continued ? state.count + 1 : 1;
  const next: StreakState = {
    count,
    lastVisit: todayKey,
    best: Math.max(count, state.best),
  };
  return { state: next, gained: 1 };
}

export interface UseStreakReturn {
  /** Whether streak tracking is enabled (reactive). */
  enabled: Ref<boolean>;
  /** Current streak count (reactive). */
  count: Ref<number>;
  /** Longest streak ever reached (reactive). */
  best: ComputedRef<number>;
  /** Whether a visit has been recorded today (reactive). */
  visitedToday: ComputedRef<boolean>;
  /** Record today's visit; returns the points gained (1 or 0). */
  recordToday: (now?: Date) => number;
  enable: () => void;
  disable: () => void;
  reset: () => void;
}

/** Reactive streak store. Records the daily visit on mount. */
export function useStreak(): UseStreakReturn {
  const state = ref<StreakState>({ ...EMPTY_STREAK_STATE });
  const enabled = ref(false);
  let hydrated = false;

  function hydrate(): void {
    if (hydrated || !hasLocalStorage()) return;
    state.value = readStreakState();
    enabled.value = readStreakEnabled();
    hydrated = true;
  }

  function persist(): void {
    if (!hydrated) return;
    writeStreakState(state.value);
  }

  function emitChanged(gained: number): void {
    if (
      typeof window === "undefined" ||
      typeof window.dispatchEvent !== "function"
    ) {
      return;
    }
    window.dispatchEvent(
      new CustomEvent(STREAK_CHANGED_EVENT, {
        detail: { count: state.value.count, best: state.value.best, gained },
      })
    );
  }

  function recordToday(now: Date = new Date()): number {
    if (!enabled.value) return 0;
    hydrate();
    if (!enabled.value) return 0;

    const result = recordVisit(state.value, getLocalDayKey(now));
    if (result.gained === 0) return 0;

    state.value = result.state;
    persist();
    emitChanged(result.gained);
    return result.gained;
  }

  function enable(): void {
    hydrate();
    enabled.value = true;
    writeStreakEnabled(true);
    // Opting in counts as a visit for today.
    recordToday();
  }

  function disable(): void {
    enabled.value = false;
    writeStreakEnabled(false);
  }

  function reset(): void {
    state.value = { ...EMPTY_STREAK_STATE };
    enabled.value = false;
    writeStreakState(state.value);
    writeStreakEnabled(false);
  }

  watch(enabled, (value) => {
    if (hydrated) writeStreakEnabled(value);
  });

  if (getCurrentInstance()) {
    onMounted(() => {
      hydrate();
      recordToday();
    });
    // No persistent listeners — the visit is recorded once on mount.
    onBeforeUnmount(() => {
      /* reserved for future listeners */
    });
  }

  const count = computed(() => state.value.count);
  const best = computed(() => state.value.best);
  const todayKey = getLocalDayKey();
  const visitedToday = computed(() => state.value.lastVisit === todayKey);

  return {
    enabled,
    count,
    best,
    visitedToday,
    recordToday,
    enable,
    disable,
    reset,
  };
}
