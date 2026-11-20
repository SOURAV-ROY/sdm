/**
 * useVizKeyboard — Task 3.3.1: keyboard-equivalent controls for every viz.
 *
 * The interactive visualizers are a mix of native controls (buttons, inputs,
 * selects) and custom controls rendered as `<div>` / SVG `<g>` elements. Native
 * controls are keyboard operable for free, but custom ones need an explicit
 * `tabindex` plus an Enter/Space handler, and ARIA `tablist` / `radiogroup`
 * widgets additionally need arrow-key navigation (WAI-ARIA APG).
 *
 * This module centralises those behaviors as small, browser-agnostic, fully
 * testable helpers so all 11 visualizers stay consistent:
 *
 *   • `isActivationKey` / `activateOnKeydown` — Enter/Space activation for
 *     `role="button"` elements that are not native `<button>`s.
 *   • `rovingNavigationForKey` / `resolveRovingIndex` / `handleRovingKeydown`
 *     — arrow / Home / End navigation for tablists and radiogroups.
 *   • `auditKeyboardEquivalents` — a DOM audit used by the cross-viz test to
 *     prove every custom control is reachable with the keyboard.
 *
 * No global listeners and no Vue lifecycle hooks are installed here — every
 * handler is bound directly on the element that owns the interaction.
 */

/** Keys that activate a button-like control (Spacebar is the legacy IE key). */
export const ACTIVATION_KEYS: readonly string[] = Object.freeze([
  "Enter",
  " ",
  "Spacebar",
]);

/** Keys that navigate a horizontal/vertical tablist or radiogroup. */
export const ROVING_KEYS: Readonly<Record<string, RovingNavigation>> =
  Object.freeze({
    ArrowRight: "next",
    ArrowDown: "next",
    ArrowLeft: "previous",
    ArrowUp: "previous",
    Home: "first",
    End: "last",
  });

/** Default selector for items inside a roving tablist/radiogroup. */
export const DEFAULT_ROVING_SELECTOR: string = '[role="tab"], [role="radio"]';

/** Tags that are focusable and activatable by the browser without extra help. */
export const NATIVE_INTERACTIVE_TAGS: readonly string[] = Object.freeze([
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "A",
]);

export type RovingNavigation = "next" | "previous" | "first" | "last";

export interface ActivationOptions {
  /** Cancel the browser default (e.g. Space scrolling). Default: true. */
  preventDefault?: boolean;
  /** Re-trigger while the key is held down. Default: false. */
  allowRepeat?: boolean;
}

export interface RovingKeydownOptions {
  /** Index of the currently selected item. */
  currentIndex: number;
  /** Total number of items in the group. */
  count: number;
  /** Called with the index that should become selected. */
  onSelect: (index: number) => void;
  /** Group container used to move DOM focus (usually `event.currentTarget`). */
  container?: EventTarget | null;
  /** Selector for the focusable items inside `container`. */
  itemSelector?: string;
  /** Move DOM focus to the newly selected item. Default: true. */
  focus?: boolean;
}

export interface KeyboardIssue {
  /** Human-readable locator for the offending element. */
  selector: string;
  /** Why the element is not keyboard reachable. */
  description: string;
}

/** True when a key should activate a `role="button"` control. */
export function isActivationKey(key: string): boolean {
  return ACTIVATION_KEYS.includes(String(key ?? ""));
}

/** True for modifier-only events (Shift alone is not a modifier here). */
function hasBlockingModifier(event: KeyboardEvent): boolean {
  return (
    event.altKey === true || event.ctrlKey === true || event.metaKey === true
  );
}

/**
 * Activate a custom button on Enter/Space. Returns whether the key was handled
 * so callers can decide whether to stop propagation.
 */
export function activateOnKeydown(
  event: KeyboardEvent,
  onActivate: () => void,
  options: ActivationOptions = {}
): boolean {
  if (hasBlockingModifier(event) || !isActivationKey(event.key)) return false;
  if (event.repeat && options.allowRepeat !== true) return true;
  if (options.preventDefault !== false) event.preventDefault();
  onActivate();
  return true;
}

/** Map a key to a roving-navigation direction, or null for unrelated keys. */
export function rovingNavigationForKey(key: string): RovingNavigation | null {
  return ROVING_KEYS[String(key ?? "")] ?? null;
}

/**
 * Resolve the next selected index with wrap-around. Invalid `currentIndex`
 * values fall back to 0; empty groups return -1.
 */
export function resolveRovingIndex(
  currentIndex: number,
  count: number,
  navigation: RovingNavigation
): number {
  if (!Number.isFinite(count) || count <= 0) return -1;
  const current =
    Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < count
      ? currentIndex
      : 0;
  switch (navigation) {
    case "next":
      return (current + 1) % count;
    case "previous":
      return (current - 1 + count) % count;
    case "first":
      return 0;
    case "last":
      return count - 1;
    default:
      return current;
  }
}

/**
 * Handle arrow / Home / End keys on a `role="tablist"` or `role="radiogroup"`.
 * Returns true when the event was consumed. The DOM focus move is best-effort:
 * in SSR / unit tests without a real container the selection still updates.
 */
export function handleRovingKeydown(
  event: KeyboardEvent,
  options: RovingKeydownOptions
): boolean {
  if (hasBlockingModifier(event) || event.shiftKey === true) return false;
  const navigation = rovingNavigationForKey(event.key);
  if (navigation === null) return false;

  event.preventDefault();
  const next = resolveRovingIndex(
    options.currentIndex,
    options.count,
    navigation
  );
  if (next < 0) return true;

  options.onSelect(next);

  const container = options.container ?? event.currentTarget;
  if (options.focus !== false && container) {
    const group = container as {
      querySelectorAll?: (selector: string) => ArrayLike<Element>;
    };
    const items = group.querySelectorAll?.(
      options.itemSelector ?? DEFAULT_ROVING_SELECTOR
    );
    const target = items?.[next] as { focus?: () => void } | undefined;
    target?.focus?.();
  }
  return true;
}

function describeElement(element: Element): string {
  const tag = element.tagName.toUpperCase();
  const role = element.getAttribute("role") ?? "";
  const label = element.getAttribute("aria-label") ?? "";
  const cls = String(element.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join(".");
  return `${tag}${cls ? `.${cls}` : ""}[role="${role}"]${
    label ? ` "${label}"` : ""
  }`;
}

function resolveTabIndex(element: Element): number | null {
  const raw = element.getAttribute("tabindex");
  if (raw !== null) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const property = (element as HTMLElement).tabIndex;
  return typeof property === "number" && Number.isFinite(property)
    ? property
    : null;
}

/**
 * Audit a viz root for custom controls that are not keyboard reachable.
 * Native interactive tags are always fine; custom `role="button"` / `tab` /
 * `radio` / `checkbox` / `switch` elements need a non-negative `tabindex`.
 * Returns an empty array when every custom control is reachable.
 */
export function auditKeyboardEquivalents(
  root: Element | null
): KeyboardIssue[] {
  if (!root) return [];
  const issues: KeyboardIssue[] = [];
  const controls = root.querySelectorAll(
    '[role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"]'
  );
  controls.forEach((element) => {
    const tag = element.tagName.toUpperCase();
    if (NATIVE_INTERACTIVE_TAGS.includes(tag)) return;
    const tabIndex = resolveTabIndex(element);
    if (tabIndex === null || tabIndex < 0) {
      issues.push({
        selector: describeElement(element),
        description: "custom control is not keyboard reachable (no tabindex)",
      });
    }
  });
  return issues;
}
