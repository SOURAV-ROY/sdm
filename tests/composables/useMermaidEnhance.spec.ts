/**
 * Unit tests for useMermaidEnhance composable — pure-logic helpers
 * for the Mermaid enhancement suite (Tasks 1.2.1–1.2.5).
 *
 * Run with:  npx vitest run tests/composables/useMermaidEnhance.spec.ts
 */

import { describe, expect, it } from "vitest";
import {
  buildMermaidConfig,
  DARK_MERMAID_PALETTE,
  DEFAULT_MERMAID_PALETTE,
  diagramToDescription,
  parseMermaidText,
  type MermaidTextDiagram,
} from "../../.vitepress/theme/composables/useMermaidEnhance";

describe("palettes", () => {
  it("DEFAULT_MERMAID_PALETTE is frozen", () => {
    expect(Object.isFrozen(DEFAULT_MERMAID_PALETTE)).toBe(true);
  });

  it("DARK_MERMAID_PALETTE is frozen", () => {
    expect(Object.isFrozen(DARK_MERMAID_PALETTE)).toBe(true);
  });

  it("every palette has all six required keys", () => {
    for (const palette of [DEFAULT_MERMAID_PALETTE, DARK_MERMAID_PALETTE]) {
      expect(palette.primary).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.primaryText).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.secondary).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.tertiary).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.line).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.background).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.text).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("brand colors match the site palette", () => {
    // Custom CSS uses #047857 / #10b981 / #34d399.
    expect(DEFAULT_MERMAID_PALETTE.primary.toLowerCase()).toBe("#10b981");
    expect(DEFAULT_MERMAID_PALETTE.secondary.toLowerCase()).toBe("#047857");
    expect(DEFAULT_MERMAID_PALETTE.tertiary.toLowerCase()).toBe("#34d399");
  });
});

describe("buildMermaidConfig", () => {
  it("sets flowchart.htmlLabels and curve=basis", () => {
    const cfg = buildMermaidConfig() as Record<string, Record<string, unknown>>;
    expect(cfg.flowchart).toBeDefined();
    const fc = cfg.flowchart as Record<string, unknown>;
    expect(fc.htmlLabels).toBe(true);
    expect(fc.curve).toBe("basis");
  });

  it("sets securityLevel to 'loose' when enableClickCallbacks=true", () => {
    const cfg = buildMermaidConfig({ enableClickCallbacks: true });
    expect(cfg.securityLevel).toBe("loose");
  });

  it("sets securityLevel to 'strict' when enableClickCallbacks=false", () => {
    const cfg = buildMermaidConfig({ enableClickCallbacks: false });
    expect(cfg.securityLevel).toBe("strict");
  });

  it("defaults to strict when enableClickCallbacks is omitted", () => {
    const cfg = buildMermaidConfig();
    expect(cfg.securityLevel).toBe("strict");
  });

  it("uses 'dark' theme when theme='dark'", () => {
    const cfg = buildMermaidConfig({ theme: "dark" });
    expect(cfg.theme).toBe("dark");
  });

  it("uses 'base' theme by default (so themeVariables fully control colors)", () => {
    const cfg = buildMermaidConfig();
    expect(cfg.theme).toBe("base");
  });

  it("emits themeVariables with primaryColor + fontFamily", () => {
    const cfg = buildMermaidConfig() as {
      themeVariables: Record<string, string>;
    };
    expect(cfg.themeVariables.primaryColor.toLowerCase()).toBe("#10b981");
    expect(cfg.themeVariables.fontFamily).toContain("Roboto");
  });

  it("respects a palette override", () => {
    const cfg = buildMermaidConfig({
      palette: { primary: "#ff00ff", line: "#cccccc" },
    }) as { themeVariables: Record<string, string> };
    expect(cfg.themeVariables.primaryColor.toLowerCase()).toBe("#ff00ff");
    expect(cfg.themeVariables.lineColor.toLowerCase()).toBe("#cccccc");
    // Non-overridden values come from the default palette.
    expect(cfg.themeVariables.tertiaryColor.toLowerCase()).toBe("#34d399");
  });

  it("respects a custom font family", () => {
    const cfg = buildMermaidConfig({ fontFamily: "Comic Sans MS" }) as {
      themeVariables: Record<string, string>;
    };
    expect(cfg.themeVariables.fontFamily).toBe("Comic Sans MS");
  });

  it("configures sequence/gantt/er diagrams with useMaxWidth", () => {
    const cfg = buildMermaidConfig() as Record<string, Record<string, unknown>>;
    expect((cfg.sequence as Record<string, unknown>).useMaxWidth).toBe(true);
    expect((cfg.gantt as Record<string, unknown>).useMaxWidth).toBe(true);
    expect((cfg.er as Record<string, unknown>).useMaxWidth).toBe(true);
  });
});

describe("parseMermaidText — flowchart", () => {
  it("extracts the diagram type from the header", () => {
    const d = parseMermaidText("flowchart TD\nA --> B");
    expect(d.type).toBe("flowchart");
  });

  it("handles `graph` as a synonym for `flowchart`", () => {
    const d = parseMermaidText("graph LR\nA --> B");
    expect(d.type).toBe("flowchart");
  });

  it("extracts two nodes + one edge from a simple chain", () => {
    const d = parseMermaidText("flowchart TD\nA --> B");
    expect(d.nodes.map((n) => n.id)).toEqual(["A", "B"]);
    expect(d.edges).toHaveLength(1);
    expect(d.edges[0]).toMatchObject({ from: "A", to: "B" });
  });

  it("captures inline node labels", () => {
    const d = parseMermaidText(
      "flowchart TD\nA[User] --> B[API Server]\nB --> C[(Postgres)]",
    );
    const user = d.nodes.find((n) => n.id === "A")!;
    expect(user.label).toBe("User");
    expect(user.shape).toBe("rect");
    const pg = d.nodes.find((n) => n.id === "C")!;
    expect(pg.label).toBe("Postgres");
    expect(pg.shape).toBe("round");
  });

  it("captures edge labels", () => {
    const d = parseMermaidText("flowchart TD\nA -->|writes| B");
    expect(d.edges[0].label).toBe("writes");
  });

  it("ignores comments", () => {
    const d = parseMermaidText(
      "flowchart TD\n%% this is a comment\nA --> B\n%% another comment",
    );
    expect(d.nodes).toHaveLength(2);
    expect(d.edges).toHaveLength(1);
  });

  it("returns empty arrays for empty input", () => {
    const d = parseMermaidText("");
    expect(d.nodes).toEqual([]);
    expect(d.edges).toEqual([]);
    expect(d.type).toBe("unknown");
  });

  it("returns empty arrays for whitespace-only input", () => {
    const d = parseMermaidText("   \n\n  \n");
    expect(d.nodes).toEqual([]);
  });

  it("returns empty arrays for non-string input", () => {
    const d = parseMermaidText(null as unknown as string);
    expect(d.nodes).toEqual([]);
    const d2 = parseMermaidText(undefined as unknown as string);
    expect(d2.nodes).toEqual([]);
  });

  it("handles a multi-step graph", () => {
    const src = [
      "flowchart LR",
      "Client[Client] --> CDN[CDN Edge]",
      "CDN --> LB[Load Balancer]",
      "LB --> App1[App Server 1]",
      "LB --> App2[App Server 2]",
      "App1 --> DB[(Database)]",
    ].join("\n");
    const d = parseMermaidText(src);
    expect(d.nodes.length).toBeGreaterThanOrEqual(6);
    expect(d.edges.length).toBe(6);
  });
});

describe("parseMermaidText — other types", () => {
  it("detects sequenceDiagram", () => {
    const d = parseMermaidText("sequenceDiagram\nAlice->>Bob: hi");
    expect(d.type).toBe("sequence");
  });

  it("detects classDiagram", () => {
    expect(parseMermaidText("classDiagram\nclass Foo").type).toBe("class");
  });

  it("detects stateDiagram", () => {
    expect(parseMermaidText("stateDiagram\n[*] --> A").type).toBe("state");
  });

  it("detects erDiagram", () => {
    expect(parseMermaidText("erDiagram\nUSER ||--o{ ORDER : places").type).toBe(
      "er",
    );
  });

  it("detects gantt", () => {
    expect(parseMermaidText("gantt\ntitle Foo").type).toBe("gantt");
  });

  it("detects pie", () => {
    expect(parseMermaidText("pie title Pets\n\"Dogs\" : 10").type).toBe("pie");
  });
});

describe("diagramToDescription", () => {
  it("includes the diagram type", () => {
    const d: MermaidTextDiagram = {
      type: "flowchart",
      nodes: [{ id: "A", label: "A" }],
      edges: [],
    };
    const out = diagramToDescription(d);
    expect(out[0]).toContain("flowchart");
  });

  it("describes node counts", () => {
    const d: MermaidTextDiagram = {
      type: "flowchart",
      nodes: [
        { id: "A", label: "A" },
        { id: "B", label: "B" },
        { id: "C", label: "C" },
      ],
      edges: [],
    };
    const out = diagramToDescription(d);
    expect(out.some((l) => l.includes("3 node"))).toBe(true);
  });

  it("uses singular 'node' for exactly 1 node", () => {
    const d: MermaidTextDiagram = {
      type: "flowchart",
      nodes: [{ id: "A", label: "A" }],
      edges: [],
    };
    expect(diagramToDescription(d).some((l) => /\b1 node\b/.test(l))).toBe(
      true,
    );
  });

  it("summarizes edges with arrow notation", () => {
    const d: MermaidTextDiagram = {
      type: "flowchart",
      nodes: [
        { id: "A", label: "A" },
        { id: "B", label: "B" },
      ],
      edges: [{ from: "A", to: "B", label: "calls" }],
    };
    const out = diagramToDescription(d);
    expect(out.some((l) => l.includes("A") && l.includes("B"))).toBe(true);
    expect(out.some((l) => l.includes("calls"))).toBe(true);
  });

  it("uses singular 'connection' for exactly 1 edge", () => {
    const d: MermaidTextDiagram = {
      type: "flowchart",
      nodes: [
        { id: "A", label: "A" },
        { id: "B", label: "B" },
      ],
      edges: [{ from: "A", to: "B" }],
    };
    expect(
      diagramToDescription(d).some((l) => /\b1 connection\b/.test(l)),
    ).toBe(true);
  });

  it("truncates long node/edge lists with an ellipsis", () => {
    const nodes = Array.from({ length: 20 }, (_, i) => ({
      id: `n${i}`,
      label: `Node ${i}`,
    }));
    const d: MermaidTextDiagram = { type: "flowchart", nodes, edges: [] };
    const out = diagramToDescription(d);
    expect(out.some((l) => l.includes("…"))).toBe(true);
  });
});
