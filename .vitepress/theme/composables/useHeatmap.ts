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
import { getLocalDayKey, isValidDayKey, previousDayKey } from "./useStreak";

/**
 * useHeatmap — Task 3.2.5: optional GitHub-style contribution heatmap.
 *
 * Renders a 90-day grid of activity counts. The data is derived from the same
 * raw localStorage timestamps already written by XP / achievements / quiz /
 * progress / completion stores — no new event stream is introduced. Unlike
 * `buildActivity()` (capped at 30 events) this reads *all* timestamps so the
 * grid stays accurate over the full 90 days.
 *
 * Opt-in, local-only, SSR-safe — consistent with the other gamification flags.
 */

export const HEATMAP_STORAGE_KEY = "sdm:heatmap";
export const HEATMAP_ENABLED_KEY = "sdm:heatmap:enabled";
export const HEATMAP_CHANGED_EVENT = "sdm:heatmap-changed";

/** Number of days in the grid (matching the "last 90 days" requirement). */
export const HEATMAP_DAYS = 90;

/** A single day cell in the grid. */
export interface HeatmapDay {
  /** Local day key "YYYY-MM-DD". */
  key: string;
  /** Number of contributions that day. */
  count: number;
  /** 0–4 intensity level for coloring. */
  level: 0 | 1 | 2 | 3 | 4;
}

export interface HeatmapData {
  days: HeatmapDay[];
  total: number;
  activeDays: number;
  /** Longest run of consecutive active days within the window. */
  longestRun: number;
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

/** Read the opt-in flag (default false). */
export function readHeatmapEnabled(): boolean {
  return readStorage(HEATMAP_ENABLED_KEY) === "true";
}

/** Persist the opt-in flag. */
export function writeHeatmapEnabled(enabled: boolean): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(
      HEATMAP_ENABLED_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    /* ignore */
  }
}

/**
 * Build the `HEATMAP_DAYS`-long day-key sequence ending at `todayKey`, oldest
 * first. Uses calendar-day arithmetic (DST-safe) rather than millisecond math.
 */
export function buildDayKeys(
  todayKey: string,
  days: number = HEATMAP_DAYS
): string[] {
  if (!isValidDayKey(todayKey)) return [];
  const keys: string[] = new Array(days);
  let cursor = todayKey;
  for (let i = days - 1; i >= 0; i -= 1) {
    keys[i] = cursor;
    cursor = previousDayKey(cursor);
  }
  return keys;
}

/** Map a contribution count to a 0–4 intensity level. */
export function intensityFor(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

/**
 * Pure heatmap builder. `timestamps` are raw epoch-ms activity times;
 * `todayKey` is injected so tests never need to fake the clock.
 */
export function buildHeatmap(
  timestamps: readonly number[],
  todayKey: string,
  days: number = HEATMAP_DAYS
): HeatmapData {
  const counts = new Map<string, number>();
  for (const at of timestamps) {
    if (typeof at !== "number" || !Number.isFinite(at) || at <= 0) continue;
    const key = getLocalDayKey(new Date(at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const keys = buildDayKeys(todayKey, days);
  const dayList: HeatmapDay[] = keys.map((key) => {
    const count = counts.get(key) ?? 0;
    return { key, count, level: intensityFor(count) };
  });

  let total = 0;
  let activeDays = 0;
  let run = 0;
  let longestRun = 0;
  for (const day of dayList) {
    total += day.count;
    if (day.count > 0) {
      activeDays += 1;
      run += 1;
      if (run > longestRun) longestRun = run;
    } else {
      run = 0;
    }
  }

  return { days: dayList, total, activeDays, longestRun };
}

/** Collect ALL raw activity timestamps from the local stores (uncapped). */
export function readRawActivityTimestamps(): number[] {
  const timestamps: number[] = [];
  if (!hasLocalStorage()) return timestamps;

  const push = (value: unknown) => {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      timestamps.push(value);
    }
  };

  const parse = (key: string): unknown => {
    const raw = readStorage(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  // XP awards
  const xp = parse("sdm:xp") as {
    awards?: Record<string, { awardedAt?: number }>;
  } | null;
  for (const award of Object.values(xp?.awards ?? {})) push(award?.awardedAt);

  // Achievement unlocks (value is the unlock timestamp)
  const ach = parse("sdm:achievements") as {
    unlocked?: Record<string, number>;
  } | null;
  for (const at of Object.values(ach?.unlocked ?? {})) push(at);

  // Quiz completions
  const quiz = parse("sdm:quiz:records") as {
    records?: Record<string, { completedAt?: number }>;
  } | null;
  for (const record of Object.values(quiz?.records ?? {}))
    push(record?.completedAt);

  // Page completions mirrored in progress
  const progress = parse("sdm:progress") as {
    completed?: Record<string, { completedAt?: number }>;
  } | null;
  for (const rec of Object.values(progress?.completed ?? {}))
    push(rec?.completedAt);

  // Per-page completion keys
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("sdm:completed:")) continue;
      const rec = parse(key) as {
        completed?: boolean;
        completedAt?: number;
      } | null;
      if (rec?.completed) push(rec.completedAt);
    }
  } catch {
    /* ignore */
  }

  // Streak's last visit (single day key → local midnight)
  const streak = parse("sdm:streak") as { lastVisit?: string } | null;
  if (streak?.lastVisit && isValidDayKey(streak.lastVisit)) {
    const at = new Date(`${streak.lastVisit}T00:00:00`).getTime();
    push(at);
  }

  return timestamps;
}

export interface UseHeatmapReturn {
  enabled: Ref<boolean>;
  data: ComputedRef<HeatmapData>;
  refresh: () => void;
  enable: () => void;
  disable: () => void;
  reset: () => void;
}

/** Reactive heatmap store. Data is recomputed on refresh, not on a timer. */
export function useHeatmap(): UseHeatmapReturn {
  const enabled = ref(false);
  const timestamps = ref<number[]>([]);
  let hydrated = false;

  function hydrate(): void {
    if (hydrated || !hasLocalStorage()) return;
    enabled.value = readHeatmapEnabled();
    hydrated = true;
  }

  function refresh(): void {
    hydrate();
    timestamps.value = enabled.value ? readRawActivityTimestamps() : [];
  }

  function enable(): void {
    hydrate();
    enabled.value = true;
    writeHeatmapEnabled(true);
    refresh();
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function"
    ) {
      window.dispatchEvent(
        new CustomEvent(HEATMAP_CHANGED_EVENT, { detail: { enabled: true } })
      );
    }
  }

  function disable(): void {
    enabled.value = false;
    writeHeatmapEnabled(false);
    timestamps.value = [];
  }

  function reset(): void {
    enabled.value = false;
    timestamps.value = [];
    writeHeatmapEnabled(false);
  }

  watch(enabled, (value) => {
    if (hydrated) writeHeatmapEnabled(value);
  });

  if (getCurrentInstance()) {
    onMounted(refresh);
    onBeforeUnmount(() => {
      /* no persistent listeners */
    });
  }

  const data = computed(() => buildHeatmap(timestamps.value, getLocalDayKey()));

  return { enabled, data, refresh, enable, disable, reset };
}
