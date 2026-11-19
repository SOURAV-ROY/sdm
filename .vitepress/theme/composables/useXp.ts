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
import { COMPLETION_CHANGED_EVENT } from "./usePageCompletion";

/**
 * useXp — Task 3.2.1: gentle, opt-in gamification.
 *
 * Award rates: 10 XP / page read (completion), 25 XP / quiz passed,
 * 50 XP / viz interaction ("completed"). XP is **disabled by default** and
 * each item is rewarded at most once, so it cannot be farmed by re-reading or
 * re-submitting. All state is local (localStorage) — no server component.
 *
 * The pure helpers are browser-agnostic and fully unit-tested; the reactive
 * `useXp()` installs event listeners with proper SSR / lifecycle cleanup.
 */

export const XP_STORAGE_KEY = "sdm:xp";
export const XP_ENABLED_KEY = "sdm:xp:enabled";
export const XP_CHANGED_EVENT = "sdm:xp-changed";
export const QUIZ_PASSED_EVENT = "sdm:quiz-passed";
export const VIZ_COMPLETED_EVENT = "sdm:viz-completed";

/** Frozen award rates — single source of truth for the UI and logic. */
export const XP_AWARDS = Object.freeze({
  page: 10,
  quiz: 25,
  viz: 50,
} as const);

export type XpSource = keyof typeof XP_AWARDS;

export interface XpAward {
  /** Stable id of the rewarded item (e.g. "page:01-foundations/networking"). */
  id: string;
  source: XpSource;
  amount: number;
  awardedAt: number;
}

export interface XpState {
  total: number;
  awards: Record<string, XpAward>;
}

export const EMPTY_XP_STATE: Readonly<XpState> = Object.freeze({
  total: 0,
  awards: {},
});

/** Build the dedup key for an award. */
export function makeAwardId(source: XpSource, id: string): string {
  return `${source}:${String(id ?? "").trim()}`;
}

/** Whether a source string is a valid award category. */
export function isXpSource(value: unknown): value is XpSource {
  return typeof value === "string" && value in XP_AWARDS;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readStorage<T>(key: string): string | null {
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

/** Normalize any persisted value into a valid XpState, dropping bad records. */
export function normalizeXpState(value: unknown): XpState {
  if (!value || typeof value !== "object") return { total: 0, awards: {} };
  const raw = value as Partial<XpState>;
  const awards: Record<string, XpAward> = {};

  if (raw.awards && typeof raw.awards === "object") {
    for (const [key, entry] of Object.entries(raw.awards)) {
      if (!entry || typeof entry !== "object") continue;
      const a = entry as Partial<XpAward>;
      if (
        typeof a.id === "string" &&
        isXpSource(a.source) &&
        typeof a.amount === "number" &&
        Number.isFinite(a.amount)
      ) {
        awards[key] = {
          id: a.id,
          source: a.source,
          amount: a.amount,
          awardedAt:
            typeof a.awardedAt === "number" && Number.isFinite(a.awardedAt)
              ? a.awardedAt
              : 0,
        };
      }
    }
  }

  return {
    total:
      typeof raw.total === "number" && Number.isFinite(raw.total)
        ? raw.total
        : 0,
    awards,
  };
}

/** Read XP state from localStorage (SSR-safe, resilient to malformed JSON). */
export function readXpState(): XpState {
  const raw = readStorage(XP_STORAGE_KEY);
  if (!raw) return { total: 0, awards: {} };
  try {
    return normalizeXpState(JSON.parse(raw));
  } catch {
    return { total: 0, awards: {} };
  }
}

/** Persist XP state. */
export function writeXpState(state: XpState): void {
  writeStorage(XP_STORAGE_KEY, JSON.stringify(state));
}

/** Read the opt-in flag (default false). */
export function readXpEnabled(): boolean {
  return readStorage(XP_ENABLED_KEY) === "true";
}

/** Persist the opt-in flag. */
export function writeXpEnabled(enabled: boolean): void {
  writeStorage(XP_ENABLED_KEY, enabled ? "true" : "false");
}

export interface AwardResult {
  state: XpState;
  /** Points actually awarded (0 when the item was already rewarded). */
  delta: number;
}

/**
 * Pure award application. Returns a NEW state; never mutates the input.
 * Re-applying the same (source, id) is a no-op (delta 0).
 */
export function applyXpAward(
  state: XpState,
  source: XpSource,
  id: string,
  awardedAt = Date.now()
): AwardResult {
  const cleanId = String(id ?? "").trim();
  if (!cleanId) return { state, delta: 0 };
  const key = makeAwardId(source, cleanId);
  if (state.awards[key]) return { state, delta: 0 };

  const amount = XP_AWARDS[source];
  const award: XpAward = { id: key, source, amount, awardedAt };
  return {
    state: {
      total: state.total + amount,
      awards: { ...state.awards, [key]: award },
    },
    delta: amount,
  };
}

/** Resolve a viz id from an event target via its `[data-viz]` root. */
export function vizIdFromEventTarget(target: unknown): string {
  const el = target as {
    closest?: (selector: string) => Element | null;
  } | null;
  if (!el || typeof el.closest !== "function") return "";
  const root = el.closest("[data-viz]");
  return root?.getAttribute("data-viz")?.trim() ?? "";
}

/** Dispatch the quiz-passed signal that `useXp` listens for. */
export function dispatchQuizPassed(
  quizId: string,
  details: Record<string, unknown> = {}
): boolean {
  if (typeof window === "undefined") return false;
  window.dispatchEvent(
    new CustomEvent(QUIZ_PASSED_EVENT, { detail: { quizId, ...details } })
  );
  return true;
}

/** Dispatch the viz-completed signal that `useXp` listens for. */
export function dispatchVizCompleted(vizId: string): boolean {
  if (typeof window === "undefined" || !vizId) return false;
  window.dispatchEvent(
    new CustomEvent(VIZ_COMPLETED_EVENT, { detail: { vizId } })
  );
  return true;
}

export interface UseXpReturn {
  /** Whether XP tracking is currently enabled (reactive). */
  enabled: Ref<boolean>;
  /** Current XP total (reactive). */
  total: Ref<number>;
  /** Number of distinct items rewarded (reactive). */
  awardCount: ComputedRef<number>;
  /** Turn tracking on (persists the opt-in flag). */
  enable: () => void;
  /** Turn tracking off (keeps earned XP). */
  disable: () => void;
  /** Reset all XP to zero and clear the opt-in flag. */
  reset: () => void;
  /** Award XP for an item if enabled; returns points actually granted. */
  award: (source: XpSource, id: string) => number;
}

/** Reactive XP store + event installer. */
export function useXp(): UseXpReturn {
  const state = ref<XpState>({ total: 0, awards: {} });
  const enabled = ref(false);
  let hydrated = false;

  function hydrate(): void {
    if (hydrated || !hasLocalStorage()) return;
    state.value = readXpState();
    enabled.value = readXpEnabled();
    hydrated = true;
  }

  function persist(): void {
    if (!hydrated) return;
    writeXpState(state.value);
  }

  function emitChanged(delta: number, source: XpSource, id: string): void {
    if (
      typeof window === "undefined" ||
      typeof window.dispatchEvent !== "function"
    ) {
      return;
    }
    window.dispatchEvent(
      new CustomEvent(XP_CHANGED_EVENT, {
        detail: { total: state.value.total, delta, source, id },
      })
    );
  }

  function award(source: XpSource, id: string): number {
    if (!enabled.value || !id) return 0;
    hydrate();
    if (!enabled.value) return 0;

    const result = applyXpAward(state.value, source, id);
    if (result.delta === 0) return 0;

    state.value = result.state;
    persist();
    emitChanged(result.delta, source, id);
    return result.delta;
  }

  function enable(): void {
    hydrate();
    enabled.value = true;
    writeXpEnabled(true);
  }

  function disable(): void {
    enabled.value = false;
    writeXpEnabled(false);
  }

  function reset(): void {
    state.value = { total: 0, awards: {} };
    enabled.value = false;
    writeXpState(state.value);
    writeXpEnabled(false);
  }

  function handleCompletion(event: Event): void {
    const detail = (
      event as CustomEvent<{ path?: string; completed?: boolean }>
    ).detail;
    if (detail?.completed && detail.path) award("page", detail.path);
  }

  function handleQuizPassed(event: Event): void {
    const detail = (event as CustomEvent<{ quizId?: string }>).detail;
    if (detail?.quizId) award("quiz", detail.quizId);
  }

  function handleVizCompleted(event: Event): void {
    const detail = (event as CustomEvent<{ vizId?: string }>).detail;
    if (detail?.vizId) award("viz", detail.vizId);
  }

  function handleVizInteraction(event: Event): void {
    const vizId = vizIdFromEventTarget(event.target);
    if (vizId) award("viz", vizId);
  }

  watch(enabled, (value) => {
    if (hydrated) writeXpEnabled(value);
  });

  if (getCurrentInstance()) {
    onMounted(() => {
      hydrate();
      if (typeof window === "undefined") return;
      window.addEventListener(COMPLETION_CHANGED_EVENT, handleCompletion);
      window.addEventListener(QUIZ_PASSED_EVENT, handleQuizPassed);
      window.addEventListener(VIZ_COMPLETED_EVENT, handleVizCompleted);
      document.addEventListener("pointerdown", handleVizInteraction, true);
      document.addEventListener("keydown", handleVizInteraction, true);
    });

    onBeforeUnmount(() => {
      if (typeof window === "undefined") return;
      window.removeEventListener(COMPLETION_CHANGED_EVENT, handleCompletion);
      window.removeEventListener(QUIZ_PASSED_EVENT, handleQuizPassed);
      window.removeEventListener(VIZ_COMPLETED_EVENT, handleVizCompleted);
      document.removeEventListener("pointerdown", handleVizInteraction, true);
      document.removeEventListener("keydown", handleVizInteraction, true);
    });
  }

  const total = computed(() => state.value.total);
  const awardCount = computed(() => Object.keys(state.value.awards).length);

  return { enabled, total, awardCount, enable, disable, reset, award };
}
