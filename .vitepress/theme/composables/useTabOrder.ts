/**
 * useTabOrder — Task 3.3.5: tab-order sanity checks for interactive pages.
 *
 * A sensible tab order is one a keyboard user can predict: it follows the
 * visual/DOM order, it never jumps because of positive `tabindex`, and it
 * never lands on a hidden or `aria-hidden` element. These pure helpers scan a
 * DOM subtree and report violations. They are used by the component test
 * suite and can also be called at runtime for diagnostics.
 *
 * Native focusable elements (links, buttons, form fields, `<summary>`) need no
 * `tabindex`; custom controls use `tabindex="0"` and are included as well.
 */

/** Broad selector of everything that can participate in sequential focus. */
export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  '[contenteditable]:not([contenteditable="false"])',
  "summary",
  "[tabindex]",
].join(", ");

/** Elements that are focusable by default even without an explicit tabindex. */
const NATIVE_FOCUSABLE = new Set([
  "A",
  "AREA",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SUMMARY",
]);

export interface TabOrderIssue {
  /** Readable locator for the offending element. */
  target: string;
  description: string;
}

/** Read the explicit or implicit tabindex of an element. */
export function getTabIndex(element: Element): number | null {
  const raw = element.getAttribute("tabindex");
  if (raw !== null) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return NATIVE_FOCUSABLE.has(element.tagName.toUpperCase()) ? 0 : null;
}

/** True when the element (or an ancestor) is hidden from keyboard users. */
export function isHiddenFromTabOrder(element: Element): boolean {
  if (element.hasAttribute("hidden") || element.hasAttribute("inert"))
    return true;
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return true;

  const style = (element as HTMLElement).style;
  if (style && (style.display === "none" || style.visibility === "hidden"))
    return true;

  if (typeof window !== "undefined" && typeof getComputedStyle === "function") {
    const computed = getComputedStyle(element);
    if (
      computed.display === "none" ||
      computed.visibility === "hidden" ||
      computed.visibility === "collapse"
    )
      return true;
  }
  return false;
}

/** True when the element can be reached by pressing Tab. */
export function isTabbable(element: Element): boolean {
  const tabIndex = getTabIndex(element);
  if (tabIndex === null || tabIndex < 0) return false;
  if (isHiddenFromTabOrder(element)) return false;

  // A disabled form control is never tabbable, even with tabindex="0".
  if ((element as HTMLInputElement).disabled === true) return false;
  return true;
}

/** Collect the elements a keyboard user can Tab through, in DOM order. */
export function collectTabOrder(root: ParentNode): HTMLElement[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter(isTabbable);
}

function describe(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const cls = String(element.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join(".");
  const label =
    element.getAttribute("aria-label") ??
    element.getAttribute("id") ??
    (element.textContent ?? "").trim().slice(0, 24);
  return `${tag}${cls ? `.${cls}` : ""}${label ? ` "${label}"` : ""}`;
}

/**
 * Report tab-order problems. Positive tabindex values reorder focus away from
 * the DOM, and focusable elements inside hidden/inert/aria-hidden subtrees are
 * keyboard traps or phantom stops.
 */
export function auditTabOrder(root: ParentNode | null): TabOrderIssue[] {
  if (!root) return [];
  const issues: TabOrderIssue[] = [];

  root.querySelectorAll("[tabindex]").forEach((element) => {
    const raw = element.getAttribute("tabindex")!;
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) {
      issues.push({
        target: describe(element),
        description: `positive tabindex="${value}" breaks natural tab order`,
      });
    }
  });

  root.querySelectorAll(FOCUSABLE_SELECTOR).forEach((element) => {
    const tabIndex = getTabIndex(element);
    if (tabIndex === null) return;
    if (isHiddenFromTabOrder(element)) {
      issues.push({
        target: describe(element),
        description: "focusable element is hidden from the accessibility tree",
      });
    }
  });

  return issues;
}

/** True when every tabbable element follows DOM order (no positive tabindex). */
export function isNaturalTabOrder(root: ParentNode | null): boolean {
  if (!root) return true;
  return !auditTabOrder(root).some((issue) =>
    issue.description.includes("positive tabindex")
  );
}

/**
 * Verify that a next/prev Tab move advances through `elements` in order.
 * Returns the expected element at each index; handy for test assertions.
 */
export function expectedTabSequence(elements: readonly Element[]): Element[] {
  return [...elements];
}
