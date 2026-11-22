/**
 * useDiagramA11y — Task 3.3.4: screen-reader labels for diagrams.
 *
 * A picture is worth a thousand words only when those words are available to
 * assistive technology. Every diagram in this site therefore gets:
 *
 *   • a short `aria-label` naming the graphic, and
 *   • an `aria-describedby` reference to a visually-hidden plain-text
 *     description generated from the Mermaid source (or authored explicitly
 *     for the hand-built SVG visualizers).
 *
 * `injectDiagramDescription()` runs at build time in `config.ts` for Mermaid
 * fences; `labelRenderedDiagrams()` runs client-side after Mermaid replaces
 * the fence with an SVG. `auditDiagramLabels()` powers the test suite and can
 * also be used as a runtime sanity check.
 */

import { diagramToDescription, parseMermaidText } from "./useMermaidEnhance";

/** Class applied to the visually-hidden description paragraph. */
export const DIAGRAM_SR_CLASS = "sdm-sr-only";

/** Attribute carrying the description id from build time to the client. */
export const DIAGRAM_DESCRIPTION_ATTR = "data-sdm-describedby";

/** Selector for a Mermaid container that was annotated at build time. */
export const DIAGRAM_CONTAINER_SELECTOR = `.mermaid[${DIAGRAM_DESCRIPTION_ATTR}]`;

export interface DiagramDescriptor {
  /** Stable, unique id shared by the hidden text and the described element. */
  id: string;
  /** Short accessible name for the graphic. */
  label: string;
  /** Full plain-text description. */
  description: string;
}

export interface DiagramLabelIssue {
  /** Locator for the unlabelled element. */
  target: string;
  description: string;
}

/** Deterministic FNV-1a hash — SSR/client stable, no random ids. */
export function diagramId(source: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `sdm-diagram-desc-${(hash >>> 0).toString(36)}`;
}

/** Build the label + plain-text description for a Mermaid source string. */
export function buildDiagramDescriptor(
  source: string,
  title = "Diagram"
): DiagramDescriptor {
  const parsed = parseMermaidText(String(source ?? ""));
  const description = diagramToDescription(parsed).join(" ");
  return {
    id: diagramId(String(source ?? "")),
    label: `${title}: ${parsed.type} diagram`,
    description,
  };
}

/** Escape text placed inside an HTML attribute or element body. */
export function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Annotate the SSR HTML produced for a Mermaid fence: prepend a visually
 * hidden description and add role/label/description attributes to the
 * `.mermaid` container so the diagram is accessible even before JavaScript
 * renders the SVG.
 */
export function injectDiagramDescription(
  html: string,
  source: string,
  title = "Diagram"
): string {
  const descriptor = buildDiagramDescriptor(source, title);
  const hidden = `<p id="${descriptor.id}" class="${DIAGRAM_SR_CLASS}">${escapeHtml(
    descriptor.description
  )}</p>`;

  const annotated = String(html ?? "").replace(
    /<div class="mermaid"(?=[\s>])/g,
    (match) =>
      `<div class="mermaid" role="img" aria-label="${escapeHtml(
        descriptor.label
      )}" aria-describedby="${descriptor.id}" ${DIAGRAM_DESCRIPTION_ATTR}="${descriptor.id}"`
  );
  return `${hidden}${annotated}`;
}

/**
 * After Mermaid renders, hide its SVG from the accessibility tree so the
 * labelled `.mermaid` container is announced exactly once. Returns the
 * number of SVGs annotated (handy for tests and diagnostics).
 */
export function labelRenderedDiagrams(root: ParentNode = document): number {
  let count = 0;
  root.querySelectorAll<HTMLElement>(".mermaid").forEach((container) => {
    // The Mermaid plugin replaces the fence markup after the markdown hook,
    // so recover the build-time description from the preceding hidden <p>.
    // The diagram may be nested inside a lazy-loading wrapper (Task 4.1.4),
    // so look on the wrapper as well as on the element itself.
    const sibling =
      container.previousElementSibling ??
      container.parentElement?.previousElementSibling;
    const description =
      sibling?.classList.contains(DIAGRAM_SR_CLASS) &&
      sibling.id.startsWith("sdm-diagram-desc-")
        ? (sibling as HTMLElement)
        : null;
    if (description) {
      const type = /^Diagram type:\s*([^.]+)/.exec(
        description.textContent ?? ""
      )?.[1];
      container.setAttribute("role", "img");
      container.setAttribute(
        "aria-label",
        type ? `Diagram: ${type.trim()}` : "Diagram"
      );
      container.setAttribute("aria-describedby", description.id);
      container.setAttribute(DIAGRAM_DESCRIPTION_ATTR, description.id);
    }

    const svg = container.querySelector("svg");
    if (!svg || svg.getAttribute("aria-hidden") === "true") return;
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    count++;
  });
  return count;
}

/** Short, readable locator for an element in audit messages. */
function describeTarget(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const cls = String(element.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join(".");
  const label = element.getAttribute("aria-label") ?? "";
  return `${tag}${cls ? `.${cls}` : ""}${label ? ` "${label}"` : ""}`;
}

/**
 * Verify that every diagram-like element carries a resolvable
 * `aria-describedby`. Used by tests; returns an empty array when all diagrams
 * are described.
 */
export function auditDiagramLabels(
  root: ParentNode | null
): DiagramLabelIssue[] {
  if (!root) return [];
  const issues: DiagramLabelIssue[] = [];
  const elements = root.querySelectorAll(
    '[role="img"], svg[role="img"], canvas[role="img"]'
  );
  elements.forEach((element) => {
    const id = element.getAttribute("aria-describedby");
    if (!id) {
      issues.push({
        target: describeTarget(element),
        description: 'missing aria-describedby on a role="img" element',
      });
      return;
    }
    // Generated ids are alphanumeric/dashes, so an attribute selector is safe
    // and works in happy-dom too (which does not implement CSS.escape).
    const target = root.querySelector(`[id="${id}"]`);
    if (!target) {
      issues.push({
        target: describeTarget(element),
        description: `aria-describedby references missing id "${id}"`,
      });
      return;
    }
    if (!(target.textContent ?? "").trim()) {
      issues.push({
        target: describeTarget(element),
        description: `description element "${id}" is empty`,
      });
    }
  });
  return issues;
}
