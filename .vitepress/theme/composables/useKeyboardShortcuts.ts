import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  type ComputedRef,
  type Ref,
} from "vue";

/**
 * useKeyboardShortcuts — Task 3.1.10: `g h` = home, `g s` = search, `?` = help.
 *
 * The pure helpers (`isEditingContent`, `matchShortcut`, `KeyChordTracker`,
 * `dispatchSearchHotkey`) are browser-agnostic and fully unit-tested. The
 * reactive `useKeyboardShortcuts()` helper installs a single `window`
 * `keydown` listener with proper SSR / lifecycle cleanup.
 *
 * `g s` cannot call VitePress local search directly — the `showSearch` ref is
 * private to `VPNavBarSearch.vue`. Instead we dispatch the same Cmd/Ctrl+K
 * keydown that VitePress's own onKeyStroke handler listens for (the exact
 * technique VitePress uses for its Algolia integration).
 */

export interface ShortcutDefinition {
  /** Sequence of keys, e.g. ["g", "h"]. `?` uses ["?"]. */
  keys: readonly string[];
  /** Human-readable action description shown in the help dialog. */
  description: string;
}

/** Frozen shortcut manifest — single source of truth for behavior + help UI. */
export const KEYBOARD_SHORTCUTS: readonly ShortcutDefinition[] = Object.freeze([
  Object.freeze({
    keys: Object.freeze(["g", "h"]),
    description: "Go to home page",
  }),
  Object.freeze({
    keys: Object.freeze(["g", "s"]),
    description: "Open search",
  }),
  Object.freeze({ keys: Object.freeze(["?"]), description: "Show this help" }),
]);

/** Prefix key that starts a two-key chord. */
export const CHORD_PREFIX = "g";

/** How long the prefix stays armed before timing out (ms). */
export const CHORD_TIMEOUT_MS = 1500;

export type ShortcutAction = "home" | "search" | "help";

/** True when the event originated from a text-editing target. */
export function isEditingContent(target: unknown): boolean {
  const el = target as
    | {
        tagName?: string;
        isContentEditable?: boolean;
        closest?: (s: string) => unknown;
      }
    | null
    | undefined;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return true;
  if (el.isContentEditable === true) return true;
  if (typeof el.closest === "function") {
    return Boolean(
      el.closest('input, select, textarea, [contenteditable="true"]')
    );
  }
  return false;
}

/** Normalize a KeyboardEvent.key for matching (lowercase, no modifiers). */
export function normalizeKey(key: string): string {
  return String(key ?? "").toLowerCase();
}

/**
 * Resolve an action from a key sequence. Returns null when the sequence does
 * not match a registered shortcut.
 */
export function matchShortcut(keys: readonly string[]): ShortcutAction | null {
  const normalized = keys.map(normalizeKey);
  if (normalized.length === 2 && normalized[0] === CHORD_PREFIX) {
    if (normalized[1] === "h") return "home";
    if (normalized[1] === "s") return "search";
  }
  if (normalized.length === 1 && normalized[0] === "?") return "help";
  return null;
}

/**
 * Stateful tracker for the `g` prefix chord. Call `push(key)` per keydown;
 * it returns an action when a chord completes, or null otherwise.
 */
export class KeyChordTracker {
  private armed = false;

  /** Reset any armed prefix. */
  reset(): void {
    this.armed = false;
  }

  /** Whether the prefix is currently armed. */
  get isArmed(): boolean {
    return this.armed;
  }

  /** Process one normalized key. Returns a completed action, if any. */
  push(rawKey: string): ShortcutAction | null {
    const key = normalizeKey(rawKey);

    if (this.armed) {
      this.armed = false;
      return matchShortcut([CHORD_PREFIX, key]);
    }

    if (key === CHORD_PREFIX) {
      this.armed = true;
      return null;
    }

    return matchShortcut([key]);
  }
}

/**
 * Open VitePress local search by dispatching the Cmd+K keydown its own
 * onKeyStroke handler listens for. Uses `ctrlKey` on non-Mac platforms.
 * Returns whether the event was dispatched.
 */
export function dispatchSearchHotkey(): boolean {
  if (typeof window === "undefined") return false;
  const isMac = /Mac|iPhone|iPad|iPod/i.test(
    (typeof navigator !== "undefined" && navigator.platform) || ""
  );
  window.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "k",
      ...(isMac ? { metaKey: true } : { ctrlKey: true }),
      bubbles: true,
    })
  );
  return true;
}

export interface KeyboardShortcutHandlers {
  onHome: () => void;
  onSearch: () => void;
  onHelp: () => void;
  /** Optional callback when the `g` prefix is armed (for UI hint). */
  onChordStart?: () => void;
}

export interface UseKeyboardShortcutsReturn {
  /** Whether the `g` prefix is currently armed (reactive). */
  chordArmed: Ref<boolean>;
  /** Human-readable key labels for the help dialog. */
  displayShortcuts: ComputedRef<Array<{ keys: string[]; description: string }>>;
}

/** Reactive installer for the global keyboard listener. */
export function useKeyboardShortcuts(
  handlers: KeyboardShortcutHandlers
): UseKeyboardShortcutsReturn {
  const tracker = new KeyChordTracker();
  const chordArmed = ref(false);

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey) return;

    // Never intercept free-text typing, but let modifiers still work there.
    if (isEditingContent(event.target) && !event.metaKey && !event.ctrlKey) {
      return;
    }

    const wasArmed = tracker.isArmed;
    const action = tracker.push(event.key);

    if (!wasArmed && tracker.isArmed) {
      chordArmed.value = true;
      handlers.onChordStart?.();
      return;
    }

    chordArmed.value = false;

    if (!action) {
      // An armed prefix followed by an unrelated key cancels the chord.
      return;
    }

    event.preventDefault();
    if (action === "home") handlers.onHome();
    else if (action === "search") handlers.onSearch();
    else if (action === "help") handlers.onHelp();
  }

  onMounted(() => {
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", handleKeydown);
    }
  });

  onBeforeUnmount(() => {
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", handleKeydown);
    }
  });

  const displayShortcuts = computed(() =>
    KEYBOARD_SHORTCUTS.map((s) => ({
      keys: [...s.keys],
      description: s.description,
    }))
  );

  return { chordArmed, displayShortcuts };
}
