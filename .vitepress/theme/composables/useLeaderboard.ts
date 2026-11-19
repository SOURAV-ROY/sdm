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
import { readXpState } from "./useXp";
import { readStreakState } from "./useStreak";
import { readAchievementsState } from "./useAchievements";

/**
 * useLeaderboard — Task 3.2.6: leaderboard, disabled by default, opt-in via
 * cookie. There is no server and no multi-profile concept in this project, so
 * a global/competitive leaderboard cannot exist. Instead this renders an
 * honest, **local-only** rank ladder derived from this browser's own XP, with
 * the user's row highlighted and progress toward the next tier.
 *
 * Opt-in is off by default. localStorage is the source of truth; a dependency-
 * free, SSR-guarded `document.cookie` mirror is written/read to honor the
 * literal "opt-in via cookie" wording. Nothing is ever sent to a server.
 */

export const LEADERBOARD_STORAGE_KEY = "sdm:leaderboard";
export const LEADERBOARD_ENABLED_KEY = "sdm:leaderboard:enabled";
export const LEADERBOARD_COOKIE = "sdm_leaderboard";
export const LEADERBOARD_CHANGED_EVENT = "sdm:leaderboard-changed";

export interface RankTier {
  id: string;
  title: string;
  icon: string;
  /** Minimum XP required to reach this tier. */
  minXp: number;
}

/** Fixed rank ladder — single source of truth for the panel. */
export const RANK_TIERS: readonly RankTier[] = Object.freeze([
  Object.freeze({ id: "novice", title: "Novice", icon: "🌱", minXp: 0 }),
  Object.freeze({ id: "learner", title: "Learner", icon: "📘", minXp: 100 }),
  Object.freeze({ id: "explorer", title: "Explorer", icon: "🧭", minXp: 300 }),
  Object.freeze({ id: "scholar", title: "Scholar", icon: "🎓", minXp: 600 }),
  Object.freeze({ id: "master", title: "Master", icon: "👑", minXp: 1000 }),
]);

export interface RankResult {
  tier: RankTier;
  index: number;
  next: RankTier | null;
  /** XP still needed to reach the next tier (0 at the top tier). */
  toNext: number;
  /** Percentage progress to the next tier (100 at the top tier). */
  progress: number;
}

/** Resolve the tier for an XP total, with progress to the next one. */
export function resolveRank(xp: number): RankResult {
  const safeXp =
    typeof xp === "number" && Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let index = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (safeXp >= RANK_TIERS[i].minXp) index = i;
  }
  const tier = RANK_TIERS[index];
  const next = RANK_TIERS[index + 1] ?? null;
  if (!next) return { tier, index, next: null, toNext: 0, progress: 100 };

  const span = next.minXp - tier.minXp;
  const progress = Math.round(((safeXp - tier.minXp) / span) * 100);
  return {
    tier,
    index,
    next,
    toNext: next.minXp - safeXp,
    progress: Math.max(0, Math.min(100, progress)),
  };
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

/** Read the cookie mirror defensively (never throws when document is absent). */
export function readLeaderboardCookie(): boolean {
  if (typeof document === "undefined") return false;
  try {
    return document.cookie
      .split(";")
      .some((part) => part.trim() === `${LEADERBOARD_COOKIE}=1`);
  } catch {
    return false;
  }
}

/** Write/clear the cookie mirror (1 year, SameSite=Lax, no server use). */
export function writeLeaderboardCookie(enabled: boolean): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = enabled
      ? `${LEADERBOARD_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax`
      : `${LEADERBOARD_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

/** Read the opt-in flag (localStorage source of truth, cookie fallback). */
export function readLeaderboardEnabled(): boolean {
  const stored = readStorage(LEADERBOARD_ENABLED_KEY);
  if (stored !== null) return stored === "true";
  return readLeaderboardCookie();
}

/** Persist the opt-in flag to both localStorage and the cookie mirror. */
export function writeLeaderboardEnabled(enabled: boolean): void {
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(
        LEADERBOARD_ENABLED_KEY,
        enabled ? "true" : "false"
      );
    } catch {
      /* ignore */
    }
  }
  writeLeaderboardCookie(enabled);
}

export interface LeaderboardData {
  xp: number;
  rank: RankResult;
  bestStreak: number;
  unlockedCount: number;
}

/** Build the local-only leaderboard view from persisted stores. */
export function buildLeaderboardData(): LeaderboardData {
  const xp = readXpState().total;
  return {
    xp,
    rank: resolveRank(xp),
    bestStreak: readStreakState().best,
    unlockedCount: Object.keys(readAchievementsState().unlocked).length,
  };
}

export interface UseLeaderboardReturn {
  enabled: Ref<boolean>;
  data: ComputedRef<LeaderboardData>;
  refresh: () => void;
  enable: () => void;
  disable: () => void;
  reset: () => void;
}

/** Reactive local leaderboard store. */
export function useLeaderboard(): UseLeaderboardReturn {
  const enabled = ref(false);
  const data = ref<LeaderboardData>(buildLeaderboardData());
  let hydrated = false;

  function hydrate(): void {
    if (hydrated || !hasLocalStorage()) return;
    enabled.value = readLeaderboardEnabled();
    hydrated = true;
  }

  function refresh(): void {
    hydrate();
    data.value = buildLeaderboardData();
  }

  function enable(): void {
    hydrate();
    enabled.value = true;
    writeLeaderboardEnabled(true);
    refresh();
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function"
    ) {
      window.dispatchEvent(
        new CustomEvent(LEADERBOARD_CHANGED_EVENT, {
          detail: { enabled: true },
        })
      );
    }
  }

  function disable(): void {
    enabled.value = false;
    writeLeaderboardEnabled(false);
  }

  function reset(): void {
    enabled.value = false;
    writeLeaderboardEnabled(false);
  }

  watch(enabled, (value) => {
    if (hydrated) writeLeaderboardEnabled(value);
  });

  if (getCurrentInstance()) {
    onMounted(refresh);
    onBeforeUnmount(() => {
      /* no persistent listeners */
    });
  }

  return {
    enabled,
    data: computed(() => data.value),
    refresh,
    enable,
    disable,
    reset,
  };
}
