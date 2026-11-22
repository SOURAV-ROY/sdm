import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DIAGRAM_DESCRIPTION_ATTR,
  DIAGRAM_SR_CLASS,
  auditDiagramLabels,
  buildDiagramDescriptor,
  diagramId,
  escapeHtml,
  injectDiagramDescription,
  labelRenderedDiagrams,
} from "../../.vitepress/theme/composables/useDiagramA11y";

const SIMPLE = "graph TD\nA[Client] --> B[API]";

describe("useDiagramA11y — pure helpers", () => {
  it("produces stable, unique ids", () => {
    expect(diagramId(SIMPLE)).toBe(diagramId(SIMPLE));
    expect(diagramId(SIMPLE)).not.toBe(diagramId("graph TD\nX-->Y"));
    expect(diagramId("")).toMatch(/^sdm-diagram-desc-[0-9a-z]+$/);
  });

  it("builds a label and plain-text description from Mermaid source", () => {
    const descriptor = buildDiagramDescriptor(SIMPLE, "Request flow");
    expect(descriptor.id).toBe(diagramId(SIMPLE));
    expect(descriptor.label).toContain("Request flow");
    expect(descriptor.label).toContain("flowchart");
    expect(descriptor.description).toContain("Diagram type: flowchart");
    expect(descriptor.description).toContain("Client");
    expect(descriptor.description).toContain("API");
  });

  it("describes sequence-diagram participants and messages", () => {
    const descriptor = buildDiagramDescriptor(
      "sequenceDiagram\nparticipant A as Client\nA->>B: Hello"
    );
    expect(descriptor.description).toContain("sequence");
    expect(descriptor.description).toContain("Client");
    expect(descriptor.description).toContain("Hello");
  });

  it("escapes attribute and text content safely", () => {
    expect(escapeHtml(`A & "B" <c>`)).toBe("A &amp; &quot;B&quot; &lt;c&gt;");
  });

  it("injects a hidden description and ARIA attributes into fence HTML", () => {
    const html = injectDiagramDescription(
      '<div class="mermaid"></div>',
      SIMPLE,
      "Request flow"
    );
    const id = diagramId(SIMPLE);
    expect(html).toContain(`<p id="${id}" class="sdm-sr-only">`);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Request flow: flowchart diagram"');
    expect(html).toContain(`aria-describedby="${id}"`);
    expect(html).toContain(`${DIAGRAM_DESCRIPTION_ATTR}="${id}"`);
  });

  it("annotates multiple mermaid containers with the same source id", () => {
    const html = injectDiagramDescription(
      '<div class="mermaid"></div><div class="mermaid"></div>',
      SIMPLE
    );
    expect(html.match(/role="img"/g)).toHaveLength(2);
    expect(html.match(new RegExp(DIAGRAM_DESCRIPTION_ATTR, "g"))).toHaveLength(
      2
    );
  });

  it("leaves non-mermaid HTML untouched apart from the description", () => {
    const html = injectDiagramDescription("<pre><code>x</code></pre>", SIMPLE);
    expect(html).not.toContain('role="img"');
    expect(html).toContain("sdm-sr-only");
  });
});

describe("useDiagramA11y — DOM helpers", () => {
  function makeContainer(withSvg: boolean): HTMLElement {
    const root = document.createElement("div");
    root.innerHTML = `<p id="sdm-diagram-desc-1" class="${DIAGRAM_SR_CLASS}">A described diagram.</p><div class="mermaid">${
      withSvg ? '<svg viewBox="0 0 10 10"></svg>' : ""
    }</div>`;
    document.body.appendChild(root);
    return root;
  }

  it("hides rendered SVGs so the labelled container is announced once", () => {
    const root = makeContainer(true);
    expect(labelRenderedDiagrams(root)).toBe(1);
    const container = root.querySelector(".mermaid")!;
    expect(container.getAttribute("role")).toBe("img");
    expect(container.getAttribute("aria-describedby")).toBe(
      "sdm-diagram-desc-1"
    );
    expect(container.getAttribute(DIAGRAM_DESCRIPTION_ATTR)).toBe(
      "sdm-diagram-desc-1"
    );
    const svg = root.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    // Idempotent — a second pass must not re-mutate the DOM.
    expect(labelRenderedDiagrams(root)).toBe(0);
    root.remove();
  });

  it("skips containers whose SVG has not rendered yet", () => {
    const root = makeContainer(false);
    expect(labelRenderedDiagrams(root)).toBe(0);
    root.remove();
  });

  it("labels a lazily-loaded Mermaid diagram nested in a wrapper", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<p id="sdm-diagram-desc-lazy" class="sdm-sr-only">Diagram type: flowchart. Nodes.</p>' +
      '<div class="sdm-lazy"><div class="mermaid"><svg></svg></div></div>';
    labelRenderedDiagrams(root);

    const container = root.querySelector(".mermaid")!;
    expect(container.getAttribute("role")).toBe("img");
    expect(container.getAttribute("aria-describedby")).toBe(
      "sdm-diagram-desc-lazy"
    );
    expect(root.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("audits described diagrams without issues", () => {
    const root = makeContainer(true);
    labelRenderedDiagrams(root);
    expect(auditDiagramLabels(root)).toEqual([]);
    root.remove();
  });

  it("flags a diagram without aria-describedby", () => {
    const root = document.createElement("div");
    root.innerHTML = '<svg role="img" aria-label="Map"></svg>';
    const issues = auditDiagramLabels(root);
    expect(issues).toHaveLength(1);
    expect(issues[0].description).toContain("missing aria-describedby");
    expect(issues[0].target).toContain("svg");
  });

  it("flags a dangling aria-describedby reference", () => {
    const root = document.createElement("div");
    root.innerHTML = '<svg role="img" aria-describedby="missing"></svg>';
    const issues = auditDiagramLabels(root);
    expect(issues[0].description).toContain("missing id");
  });

  it("flags an empty description element", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<canvas role="img" aria-describedby="desc"></canvas><p id="desc"></p>';
    const issues = auditDiagramLabels(root);
    expect(issues[0].description).toContain("empty");
  });

  it("returns no issues for a null root", () => {
    expect(auditDiagramLabels(null)).toEqual([]);
  });
});

describe("useDiagramA11y — wiring in the real codebase", () => {
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

  it("is used by the markdown fence renderer for Mermaid blocks", () => {
    const config = read(".vitepress/config.ts");
    expect(config).toContain("injectDiagramDescription");
    expect(config).toContain('lang === "mermaid"');
  });

  it("is installed client-side for asynchronously rendered SVGs", () => {
    const index = read(".vitepress/theme/index.ts");
    expect(index).toContain("labelRenderedDiagrams");
    expect(index).toContain("MutationObserver");
  });

  it("ships the visually-hidden utility class", () => {
    expect(read(".vitepress/theme/custom.css")).toContain(".sdm-sr-only");
  });
});
