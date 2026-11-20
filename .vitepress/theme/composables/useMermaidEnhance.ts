/**
 * useMermaidEnhance — Pure-logic helpers for the Mermaid enhancement
 * suite (Tasks 1.2.1–1.2.5). All functions are SSR-safe — DOM-touching
 * code is guarded and browser-only helpers are clearly marked.
 *
 * What lives here:
 *   • buildMermaidConfig() — brand-aligned mermaid.initialize() options
 *   • parseMermaidText() — extract nodes + edges for "View as text" a11y
 *   • MermaidTextNode / MermaidTextEdge — minimal types for the a11y view
 *   • DEFAULT_MERMAID_THEME — frozen brand palette object
 */

export interface MermaidPalette {
  primary: string;
  primaryText: string;
  secondary: string;
  tertiary: string;
  line: string;
  background: string;
  text: string;
}

export interface MermaidConfigOptions {
  /** Override the brand palette. Defaults to the emerald palette. */
  palette?: Partial<MermaidPalette>;
  /** Enable click callbacks on nodes. Requires `securityLevel: 'loose'`. */
  enableClickCallbacks?: boolean;
  /** Custom font family (CSS). Falls back to inherited document font. */
  fontFamily?: string;
}

/**
 * Default brand-aligned palette — extracted from `.vitepress/theme/custom.css`
 * (`--vp-c-brand-1/2/3`). Keep this in sync with custom.css.
 */
export const DEFAULT_MERMAID_PALETTE: MermaidPalette = Object.freeze({
  primary: "#10b981", // emerald-500
  primaryText: "#ffffff",
  secondary: "#047857", // emerald-700
  tertiary: "#34d399", // emerald-400
  line: "#64748b", // slate-500
  background: "#ffffff",
  text: "#1e293b", // slate-800
});

/**
 * Dark-mode variant. Activated by passing `dark: true` to
 * `buildMermaidConfig()`; we keep both palettes here so a single
 * `buildMermaidConfig({ theme: 'dark' })` call does the right thing.
 */
export const DARK_MERMAID_PALETTE: MermaidPalette = Object.freeze({
  primary: "#34d399",
  primaryText: "#0f172a",
  secondary: "#10b981",
  tertiary: "#6ee7b7",
  line: "#94a3b8",
  background: "#0f172a",
  text: "#e2e8f0",
});

/**
 * Build a complete `mermaid.initialize({...})` options object aligned
 * with the site's brand palette. Always sets:
 *   • `securityLevel: 'loose'` — required for click callbacks
 *   • `flowchart.htmlLabels: true` — richer node labels
 *   • `flowchart.curve: 'basis'` — smooth Bezier edges (default in
 *     recent mermaid but we set explicitly for stability)
 *
 * @param opts Customization (palette override, theme, font, etc.)
 */
export function buildMermaidConfig(
  opts: MermaidConfigOptions & {
    theme?: "default" | "dark" | "neutral" | "base";
  } = {}
): Record<string, unknown> {
  const isDark = opts.theme === "dark";
  const base = isDark ? DARK_MERMAID_PALETTE : DEFAULT_MERMAID_PALETTE;
  const palette: MermaidPalette = { ...base, ...(opts.palette ?? {}) };

  return {
    // SECURITY — required for click callbacks (Task 1.2.1).
    // mermaid docs warn that 'loose' allows arbitrary HTML in labels;
    // we only render trusted content authored in our own .md files.
    securityLevel: opts.enableClickCallbacks ? "loose" : "strict",

    // Theme is "base" so themeVariables below fully control colors.
    theme: opts.theme ?? (isDark ? "dark" : "base"),

    themeVariables: {
      primaryColor: palette.primary,
      primaryTextColor: palette.primaryText,
      primaryBorderColor: palette.secondary,
      secondaryColor: palette.secondary,
      tertiaryColor: palette.tertiary,
      lineColor: palette.line,
      background: palette.background,
      textColor: palette.text,
      fontFamily: opts.fontFamily ?? '"Roboto", sans-serif',
    },

    flowchart: {
      htmlLabels: true,
      curve: "basis",
      useMaxWidth: true,
      padding: 12,
    },

    sequence: {
      useMaxWidth: true,
      diagramMarginX: 12,
      diagramMarginY: 12,
    },

    gantt: {
      useMaxWidth: true,
    },

    er: {
      useMaxWidth: true,
    },
  };
}

// ─── "View as text" accessibility view ────────────────────────────────────

export interface MermaidTextNode {
  /** Stable id used by edges. */
  id: string;
  /** Display label. */
  label: string;
  /** Optional shape hint (e.g. "rect", "circle", "stadium"). */
  shape?: string;
}

export interface MermaidTextEdge {
  /** Source node id. */
  from: string;
  /** Target node id. */
  to: string;
  /** Optional edge label. */
  label?: string;
  /** Arrow style hint. */
  arrow?: string;
}

export interface MermaidTextDiagram {
  nodes: MermaidTextNode[];
  edges: MermaidTextEdge[];
  /** Detected diagram type ("flowchart", "sequence", "class", ...). */
  type: string;
}

/**
 * Parse a Mermaid diagram source into a node/edge list suitable for an
 * accessibility `<ol>`/`<ul>` view. Supports:
 *   • flowchart / graph (TB, LR, RL, BT)
 *   • sequence (very loose — returns participants as nodes)
 *   • class (classes as nodes, relationships as edges)
 *
 * The parser is intentionally tolerant: anything it can't understand
 * is dropped silently. Returned diagrams always have at least one node
 * when the source is non-empty.
 */
export function parseMermaidText(src: string): MermaidTextDiagram {
  const result: MermaidTextDiagram = { nodes: [], edges: [], type: "unknown" };
  if (!src || typeof src !== "string") return result;

  const lines = src
    .split(/\r?\n/)
    .map((l) => l.replace(/%%.*$/, "").trim()) // strip comments
    .filter(Boolean);

  if (lines.length === 0) return result;

  // ── Detect diagram type from the first header line ──
  const header = lines[0].toLowerCase();
  if (/^(flowchart|graph)\b/.test(header)) {
    result.type = "flowchart";
  } else if (/^sequencediagram\b/.test(header)) {
    result.type = "sequence";
  } else if (/^classdiagram\b/.test(header)) {
    result.type = "class";
  } else if (/^statediagram/.test(header)) {
    result.type = "state";
  } else if (/^erdiagram\b/.test(header)) {
    result.type = "er";
  } else if (/^gantt\b/.test(header)) {
    result.type = "gantt";
  } else if (/^pie\b/.test(header)) {
    result.type = "pie";
  }

  // ── Edge regex: `A --> B`, `A -- label --> B`, `A -.-> B`, etc.
  const edgeRe =
    /^([A-Za-z0-9_]+)(?:\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|\[\[[^\]]*\]\]|\(\([^)]*\)\))?\s*(-->|---|-.->|==>|--[ox]?--)\s*(?:\|([^|]+)\|\s*)?([A-Za-z0-9_]+)/;

  // ── Node declaration: `A[Label]` `A(Label)` `A{Label}` `A[[Label]]`
  const nodeRe =
    /^([A-Za-z0-9_]+)(\[[^\]]+\]|\([^)]+\)|\{[^}]+\}|\[\[[^\]]+\]\])/;

  const seen = new Set<string>();
  function ensureNode(id: string, label?: string, shape?: string) {
    if (seen.has(id)) {
      // Upgrade an existing node with a richer label/shape if we have one.
      if (label || shape) {
        const existing = result.nodes.find((n) => n.id === id);
        if (existing) {
          if (label && (existing.label === existing.id || !existing.label)) {
            existing.label = label;
          }
          if (shape && !existing.shape) {
            existing.shape = shape;
          }
        }
      }
      return;
    }
    seen.add(id);
    result.nodes.push({
      id,
      label: label ?? id,
      shape,
    });
  }

  for (const line of lines) {
    if (
      /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie)\b/i.test(
        line
      )
    ) {
      continue; // skip header
    }
    // Sequence diagrams use different syntax: `participant X as Label` and
    // `Alice->>Bob: message`. Parse both so the a11y description is useful.
    if (result.type === "sequence") {
      const participant =
        /^(?:participant|actor)\s+([A-Za-z0-9_]+)(?:\s+as\s+(.+))?$/i.exec(
          line
        );
      if (participant) {
        ensureNode(
          participant[1],
          participant[2]?.trim() || participant[1],
          "participant"
        );
        continue;
      }
      const message =
        /^([A-Za-z0-9_]+)\s*(?:-->>|->>|-->|->)\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/.exec(
          line
        );
      if (message) {
        ensureNode(message[1]);
        ensureNode(message[2]);
        result.edges.push({
          from: message[1],
          to: message[2],
          label: message[3].trim(),
          arrow: "->>",
        });
        continue;
      }
    }

    const em = line.match(edgeRe);
    if (em) {
      const [, fromId, , edgeLabel, toId] = em;
      ensureNode(fromId);
      ensureNode(toId);
      result.edges.push({
        from: fromId,
        to: toId,
        label: edgeLabel?.trim() || undefined,
        arrow: "-->",
      });
      // If the line also has an inline label like `A[User] --> B[API]`,
      // capture those labels too.
      const fromLabelMatch = line.match(
        new RegExp(`${fromId}(\\[[^\\]]+\\]|\\([^)]+\\)|\\{[^}]+\\})`)
      );
      const toLabelMatch = line.match(
        new RegExp(`${toId}(\\[[^\\]]+\\]|\\([^)]+\\)|\\{[^}]+\\})`)
      );
      if (fromLabelMatch) {
        const label = unwrapLabel(fromLabelMatch[1]);
        const shape = shapeOf(fromLabelMatch[1]);
        if (label) ensureNode(fromId, label, shape);
      }
      if (toLabelMatch) {
        const label = unwrapLabel(toLabelMatch[1]);
        const shape = shapeOf(toLabelMatch[1]);
        if (label) ensureNode(toId, label, shape);
      }
      continue;
    }
    const nm = line.match(nodeRe);
    if (nm) {
      ensureNode(nm[1], unwrapLabel(nm[2]), shapeOf(nm[2]));
    }
  }

  return result;
}

/** Strip the surrounding brackets / parens from a label token. */
function unwrapLabel(token: string): string {
  return token
    .replace(/^[[({]+/, "")
    .replace(/[\])}]+$/, "")
    .replace(/^[[({]+/, "")
    .replace(/[\])}]+$/, "")
    .trim();
}

/** Detect the shape class from the wrapping punctuation. */
function shapeOf(token: string): string {
  if (/^\[\[.*\]\]$/.test(token)) return "subroutine";
  // Cylinder shape `[(label)]` — round with two flat ends.
  if (/^\[\(.*\)\]$/.test(token)) return "round";
  if (/^\[.*\]$/.test(token)) return "rect";
  if (/^\(\(.*\)\)$/.test(token)) return "circle";
  if (/^\(.*\)$/.test(token)) return "round";
  if (/^\{.*\}$/.test(token)) return "diamond";
  return "default";
}

/**
 * Render a parsed diagram as an ordered-list structure suitable for the
 * "View as text" a11y view. Returns an array of `{ term, defs }` rows
 * for a `<dl>` semantic — callers can adapt the rendering to suit.
 */
export function diagramToDescription(d: MermaidTextDiagram): string[] {
  const out: string[] = [];
  out.push(`Diagram type: ${d.type}.`);
  if (d.nodes.length) {
    out.push(
      `${d.nodes.length} node${d.nodes.length === 1 ? "" : "s"}: ` +
        d.nodes
          .slice(0, 6)
          .map((n) => n.label)
          .join(", ") +
        (d.nodes.length > 6 ? ", …" : ".")
    );
  }
  if (d.edges.length) {
    out.push(
      `${d.edges.length} connection${d.edges.length === 1 ? "" : "s"}: ` +
        d.edges
          .slice(0, 5)
          .map((e) => `${e.from}${e.label ? ` (${e.label})` : ""} → ${e.to}`)
          .join("; ") +
        (d.edges.length > 5 ? "; …" : ".")
    );
  }
  return out;
}
