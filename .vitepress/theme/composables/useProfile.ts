import { computed, ref, type ComputedRef } from "vue";
import {
  ACHIEVEMENT_DEFINITIONS,
  ACHIEVEMENTS_STORAGE_KEY,
  readAchievementsState,
  type AchievementState,
} from "./useAchievements";
import { XP_STORAGE_KEY, readXpState, type XpState } from "./useXp";
import {
  STREAK_STORAGE_KEY,
  readStreakState,
  type StreakState,
} from "./useStreak";
import { QUIZ_STORAGE_KEY, readQuizStorage } from "./useQuiz";
import { PROGRESS_STORAGE_KEY } from "./useProgress";
import { PAGE_COMPLETED_KEY_PREFIX } from "./usePageCompletion";

/**
 * useProfile — Task 3.2.4: local-only profile page data.
 *
 * Aggregates the gamification state already persisted by XP / streak /
 * achievements / quiz / progress stores into one read-only view, plus a
 * merge of their timestamped records into a "recent activity" feed and a
 * JSON export payload. No server, no new storage — everything is derived.
 */

export type ActivityKind = "page" | "quiz" | "viz" | "achievement" | "streak";

export interface ActivityEvent {
  /** Epoch milliseconds of the event. */
  at: number;
  kind: ActivityKind;
  /** Human-readable one-line description. */
  label: string;
}

export interface ProfileSummary {
  xp: number;
  awards: number;
  streak: number;
  bestStreak: number;
  unlockedCount: number;
  achievementTotal: number;
  quizzesPassed: number;
  pagesCompleted: number;
  vizInteractions: number;
}

export interface ProfileData {
  summary: ProfileSummary;
  activity: ActivityEvent[];
  badges: Array<{
    id: string;
    title: string;
    icon: string;
    description: string;
    unlockedAt: number | null;
  }>;
}

export interface ExportPayload {
  exportedAt: string;
  version: 1;
  summary: ProfileSummary;
  xp: XpState;
  streak: StreakState;
  achievements: AchievementState;
  activity: ActivityEvent[];
  raw: {
    quizRecords: ReturnType<typeof readQuizStorage>["records"];
    progress: unknown;
    pageCompletions: Record<string, unknown>;
  };
}

const MAX_ACTIVITY = 30;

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

/** Read raw progress without importing a private helper. */
function readProgress(): {
  completed: Record<string, { completedAt?: number }>;
} {
  const raw = readStorage(PROGRESS_STORAGE_KEY);
  if (!raw) return { completed: {} };
  try {
    const parsed = JSON.parse(raw) as {
      completed?: Record<string, { completedAt?: number }>;
    };
    return {
      completed:
        parsed?.completed && typeof parsed.completed === "object"
          ? parsed.completed
          : {},
    };
  } catch {
    return { completed: {} };
  }
}

/** Read all `sdm:completed:*` page records from localStorage. */
function readPageCompletions(): Record<
  string,
  { completed?: boolean; completedAt?: number }
> {
  const out: Record<string, { completed?: boolean; completedAt?: number }> = {};
  if (!hasLocalStorage()) return out;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(PAGE_COMPLETED_KEY_PREFIX)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as {
          completed?: boolean;
          completedAt?: number;
        };
        out[key.slice(PAGE_COMPLETED_KEY_PREFIX.length)] = parsed;
      } catch {
        /* ignore a single malformed record */
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}

function humanizeId(id: string): string {
  return String(id ?? "")
    .replace(/^(page|quiz|viz):/, "")
    .replace(/[-_/]/g, " ")
    .trim();
}

/** Merge all timestamped records into a sorted, capped activity feed. */
export function buildActivity(input: {
  xp: XpState;
  streak: StreakState;
  achievements: AchievementState;
  quizRecords: ReturnType<typeof readQuizStorage>["records"];
  progress: { completed: Record<string, { completedAt?: number }> };
  pageCompletions: Record<
    string,
    { completed?: boolean; completedAt?: number }
  >;
}): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  for (const award of Object.values(input.xp.awards ?? {})) {
    if (
      typeof award?.awardedAt !== "number" ||
      !Number.isFinite(award.awardedAt)
    ) {
      continue;
    }
    const label =
      award.source === "page"
        ? `Read: ${humanizeId(award.id)}`
        : award.source === "quiz"
          ? `Passed quiz: ${humanizeId(award.id)}`
          : `Used visualizer: ${humanizeId(award.id)}`;
    events.push({ at: award.awardedAt, kind: award.source, label });
  }

  for (const [id, at] of Object.entries(input.achievements.unlocked ?? {})) {
    if (typeof at !== "number" || !Number.isFinite(at)) continue;
    const def = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === id);
    events.push({
      at,
      kind: "achievement",
      label: `Unlocked: ${def?.title ?? humanizeId(id)}`,
    });
  }

  for (const record of Object.values(input.quizRecords ?? {})) {
    if (
      typeof record?.completedAt !== "number" ||
      !Number.isFinite(record.completedAt)
    ) {
      continue;
    }
    events.push({
      at: record.completedAt,
      kind: "quiz",
      label: `Quiz: ${humanizeId(record.quizId)} (${record.percentage}%)`,
    });
  }

  for (const [path, rec] of Object.entries(input.progress.completed ?? {})) {
    if (
      typeof rec?.completedAt !== "number" ||
      !Number.isFinite(rec.completedAt)
    ) {
      continue;
    }
    events.push({
      at: rec.completedAt,
      kind: "page",
      label: `Completed: ${humanizeId(path)}`,
    });
  }

  for (const [path, rec] of Object.entries(input.pageCompletions ?? {})) {
    if (
      rec?.completed !== true ||
      typeof rec.completedAt !== "number" ||
      !Number.isFinite(rec.completedAt)
    ) {
      continue;
    }
    // De-duplicate the same page+timestamp mirrored into both stores.
    if (
      events.some(
        (e) =>
          e.kind === "page" &&
          e.at === rec.completedAt &&
          e.label.includes(humanizeId(path))
      )
    ) {
      continue;
    }
    events.push({
      at: rec.completedAt,
      kind: "page",
      label: `Completed: ${humanizeId(path)}`,
    });
  }

  if (input.streak.lastVisit) {
    const at = new Date(`${input.streak.lastVisit}T00:00:00`).getTime();
    if (Number.isFinite(at)) {
      events.push({
        at,
        kind: "streak",
        label: `Visit — ${input.streak.count} day streak`,
      });
    }
  }

  return events.sort((a, b) => b.at - a.at).slice(0, MAX_ACTIVITY);
}

/** Build the complete profile view model from a single localStorage snapshot. */
export function buildProfileData(data: {
  xp: XpState;
  streak: StreakState;
  achievements: AchievementState;
  quizRecords: ReturnType<typeof readQuizStorage>["records"];
  progress: { completed: Record<string, { completedAt?: number }> };
  pageCompletions: Record<
    string,
    { completed?: boolean; completedAt?: number }
  >;
}): ProfileData {
  const quizRecords = data.quizRecords ?? {};
  const summary: ProfileSummary = {
    xp: data.xp.total,
    awards: Object.keys(data.xp.awards ?? {}).length,
    streak: data.streak.count,
    bestStreak: data.streak.best,
    unlockedCount: Object.keys(data.achievements.unlocked ?? {}).length,
    achievementTotal: ACHIEVEMENT_DEFINITIONS.length,
    quizzesPassed: Object.values(quizRecords).filter((r) => r?.passed).length,
    pagesCompleted: Object.keys(data.progress.completed ?? {}).length,
    vizInteractions: data.achievements.vizInteractions ?? 0,
  };

  const badges = ACHIEVEMENT_DEFINITIONS.map((def) => ({
    id: def.id,
    title: def.title,
    icon: def.icon,
    description: def.description,
    unlockedAt: data.achievements.unlocked?.[def.id] ?? null,
  }));

  return {
    summary,
    activity: buildActivity(data),
    badges,
  };
}

/** Read a fresh profile snapshot from localStorage (SSR-safe). */
export function readProfileData(): ProfileData {
  const quiz = readQuizStorage();
  return buildProfileData({
    xp: readXpState(),
    streak: readStreakState(),
    achievements: readAchievementsState(),
    quizRecords: quiz.records,
    progress: readProgress(),
    pageCompletions: readPageCompletions(),
  });
}

/** Build the JSON export payload from a snapshot. */
export function buildExportPayload(
  data: ProfileData,
  now = new Date()
): ExportPayload {
  return {
    exportedAt: now.toISOString(),
    version: 1,
    summary: data.summary,
    xp: readXpState(),
    streak: readStreakState(),
    achievements: readAchievementsState(),
    activity: data.activity,
    raw: {
      quizRecords: readQuizStorage().records,
      progress: (() => {
        try {
          return JSON.parse(readStorage(PROGRESS_STORAGE_KEY) || "{}");
        } catch {
          return {};
        }
      })(),
      pageCompletions: readPageCompletions(),
    },
  };
}

export interface UseProfileReturn {
  data: ComputedRef<ProfileData>;
  /** Refresh the snapshot from localStorage. */
  refresh: () => void;
  /** Build the JSON export payload for the current snapshot. */
  buildExport: () => ExportPayload;
  /** Trigger a client-side JSON download of the current profile. */
  exportJson: () => boolean;
}

/** Reactive profile store — re-reads localStorage on refresh. */
export function useProfile(): UseProfileReturn {
  const snapshot = ref(readProfileData());

  function refresh(): void {
    snapshot.value = readProfileData();
  }

  function buildExport(): ExportPayload {
    return buildExportPayload(snapshot.value);
  }

  function exportJson(): boolean {
    if (
      typeof document === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      return false;
    }
    try {
      const payload = buildExport();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `sdm-profile-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  }

  return {
    data: computed(() => snapshot.value),
    refresh,
    buildExport,
    exportJson,
  };
}
