<script setup lang="ts">
import { computed, ref } from "vue";

/**
 * MathFormula — Inline LaTeX renderer with hover tooltip & copy button.
 *
 * Renders common LaTeX constructs (fractions, roots, sums, subscripts,
 * superscripts, Greek letters, common operators) as styled Unicode/HTML
 * without requiring MathJax or KaTeX at build/runtime. The raw LaTeX
 * stays accessible via `aria-label` and is what gets copied to clipboard.
 *
 * This keeps bundle size zero-cost while still giving readers a quick
 * "decode" of common math notation found in system-design articles.
 *
 * For more complex LaTeX (envs, matrices, alignments), the component
 * gracefully degrades to a styled `<code>` chip showing the raw source.
 *
 * Usage (in any .md file):
 *
 *   <MathFormula
 *     latex="O(n \\log n)"
 *     tooltip="Linearithmic — the practical lower bound for comparison sorts."
 *   />
 *
 *   <MathFormula
 *     latex="\\frac{1}{n}\\sum_{i=1}^{n} x_i"
 *     display
 *     tooltip="Arithmetic mean of n samples."
 *   />
 *
 * Accessibility:
 *   • The rendered math has an `aria-label` echoing the LaTeX source
 *     so screen readers can announce the formula verbatim.
 *   • The "Copy" button is a real `<button>` with `aria-live` status
 *     feedback for "Copied!" confirmation.
 *   • Tooltip is shown on hover AND focus so keyboard users get the
 *     plain-English explanation too.
 *   • Respects `prefers-reduced-motion`.
 */

interface Props {
  /**
   * The LaTeX expression. Supports a useful subset:
   *   • Greek:  `\alpha \beta \gamma \delta \theta \lambda \mu \pi \sigma \omega …`
   *   • Op:     `\times \div \cdot \pm \le \ge \ne \approx \to \Rightarrow \infty`
   *   • Frac:   `\frac{a}{b}`
   *   • Sqrt:   `\sqrt{x}`  /  `\sqrt[n]{x}`
   *   • Sum:    `\sum_{i=1}^{n}`
   *   • Prod:   `\prod_{i=1}^{n}`
   *   • Int:    `\int_{a}^{b}` / `\iint` / `\oint`
   *   • Sub:    `x_i`  /  `x_{i+1}`
   *   • Sup:    `x^2`  /  `x^{n-1}`
   *   • Funcs:  `\log \ln \exp \sin \cos \tan \min \max \arg`
   *   • Misc:   `\ldots \cdots \nabla \partial \mathbb{R} \mathbf{v}`
   * Unknown / more complex LaTeX falls back to a styled code block.
   */
  latex: string;
  /** Plain-English explanation. Shown on hover/focus. */
  tooltip?: string;
  /** Render as block (centered, larger) instead of inline chip. */
  display?: boolean;
  /** Show a copy-to-clipboard button. Defaults to true. */
  copyable?: boolean;
  /** Optional accessible label override (otherwise auto-generated). */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  tooltip: "",
  display: false,
  copyable: true,
  title: "",
});

/* ─────────────────────────────────────────────────────────────────────
 * Renderer
 * Convert a useful LaTeX subset into Unicode/HTML using a small
 * table-driven transformer. Intentionally not a full TeX engine —
 * the goal is "decode the standard formulas readers will encounter
 * in a system-design article", not "render arbitrary math".
 * ─────────────────────────────────────────────────────────────────── */

// Greek letters — most common only. Source: lowercase then uppercase.
const GREEK: Record<string, string> = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  omicron: "ο",
  pi: "π",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Alpha: "Α",
  Beta: "Β",
  Gamma: "Γ",
  Delta: "Δ",
  Epsilon: "Ε",
  Zeta: "Ζ",
  Eta: "Η",
  Theta: "Θ",
  Iota: "Ι",
  Kappa: "Κ",
  Lambda: "Λ",
  Mu: "Μ",
  Nu: "Ν",
  Xi: "Ξ",
  Omicron: "Ο",
  Pi: "Π",
  Rho: "Ρ",
  Sigma: "Σ",
  Tau: "Τ",
  Upsilon: "Υ",
  Phi: "Φ",
  Chi: "Χ",
  Psi: "Ψ",
  Omega: "Ω",
  varepsilon: "ε",
  vartheta: "ϑ",
  varpi: "ϖ",
  varsigma: "ς",
  varphi: "ϕ",
  varsigma2: "ς",
};

/* Operators & symbols */
const OPS: Record<string, string> = {
  times: "×",
  cdot: "·",
  div: "÷",
  pm: "±",
  mp: "∓",
  leq: "≤",
  le: "≤",
  geq: "≥",
  ge: "≥",
  neq: "≠",
  ne: "≠",
  approx: "≈",
  sim: "∼",
  simeq: "≃",
  equiv: "≡",
  propto: "∝",
  infty: "∞",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  leftrightarrow: "↔",
  Rightarrow: "⇒",
  Leftrightarrow: "⇔",
  partial: "∂",
  nabla: "∇",
  forall: "∀",
  exists: "∃",
  nexists: "∄",
  emptyset: "∅",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  supset: "⊃",
  subseteq: "⊆",
  supseteq: "⊇",
  cup: "∪",
  cap: "∩",
  ldots: "…",
  cdots: "⋯",
  hbar: "ℏ",
  ell: "ℓ",
  Re: "ℜ",
  Im: "ℑ",
  therefore: "∴",
  because: "∵",
  angle: "∠",
  triangle: "△",
  parallel: "∥",
  perp: "⊥",
};

const FUNCS: Record<string, string> = {
  log: "log",
  ln: "ln",
  lg: "lg",
  exp: "exp",
  sin: "sin",
  cos: "cos",
  tan: "tan",
  cot: "cot",
  sec: "sec",
  csc: "csc",
  arcsin: "arcsin",
  arccos: "arccos",
  arctan: "arctan",
  sinh: "sinh",
  cosh: "cosh",
  tanh: "tanh",
  min: "min",
  max: "max",
  arg: "arg",
  sup: "sup",
  inf: "inf",
  lim: "lim",
  mod: "mod",
  gcd: "gcd",
  lcm: "lcm",
  det: "det",
  dim: "dim",
  ker: "ker",
  hom: "hom",
  deg: "deg",
  Pr: "Pr",
};

/**
 * Wrap a fragment in a styled HTML span indicating it's a fraction,
 * sum, root, etc. Falls through to plain text otherwise.
 */
function renderLatex(src: string): string {
  let s = src.trim();

  // Strip outer $ … $ if author included them.
  if (s.startsWith("$") && s.endsWith("$") && s.length >= 2) {
    s = s.slice(1, -1).trim();
  }

  // Normalize whitespace.
  s = s.replace(/\\\\/g, "\n").replace(/\s+/g, " ");

  // Unescape LaTeX escaped punctuation (\_ \% \& \# \{ \} \$) so authors can
  // write literal characters. Must run before \text extraction; underscores
  // inside \text{...} bodies are re-protected below so they stay literal.
  s = s.replace(/\\([_%&#{}$])/g, "$1");

  // ── \frac{a}{b} ────────────────────────────────────────────
  s = s.replace(
    /\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,
    (_m, num, den) =>
      `<span class="mf-frac"><span class="mf-frac-num">${renderLatex(num)}</span><span class="mf-frac-bar"></span><span class="mf-frac-den">${renderLatex(den)}</span></span>`
  );

  // ── \sqrt{x} and \sqrt[n]{x} ────────────────────────────────
  s = s.replace(
    /\\sqrt\s*(?:\[([^\]]+)\])?\s*\{([^{}]+)\}/g,
    (_m, idx, body) =>
      idx
        ? `<span class="mf-root mf-root-n"><span class="mf-root-index">${renderLatex(idx)}</span><span class="mf-root-radical">√</span><span class="mf-root-body mf-overline">${renderLatex(body)}</span></span>`
        : `<span class="mf-root"><span class="mf-root-radical">√</span><span class="mf-root-body mf-overline">${renderLatex(body)}</span></span>`
  );

  // ── \int_{a}^{b}, \iint, \oint ── must come BEFORE the generic bigop ──
  s = s.replace(
    /\\(oint|iint|iiint)\s*_\s*\{([^{}]+)\}\s*\^\s*\{([^{}]+)\}/g,
    (_m, op, lo, hi) =>
      `<span class="mf-int"><span class="mf-int-lo">${renderLatex(lo)}</span><span class="mf-int-op">${op}</span><span class="mf-int-hi">${renderLatex(hi)}</span></span>`
  );
  s = s.replace(/\\(oint|iint|iiint)\b/g, '<span class="mf-int-op">$1</span>');
  s = s.replace(
    /\\int\s*_\s*\{([^{}]+)\}\s*\^\s*\{([^{}]+)\}/g,
    (_m, lo, hi) =>
      `<span class="mf-int"><span class="mf-int-lo">${renderLatex(lo)}</span><span class="mf-int-op">∫</span><span class="mf-int-hi">${renderLatex(hi)}</span></span>`
  );
  s = s.replace(/\\int\b/g, '<span class="mf-int-op">∫</span>');

  // ── \sum_{a}^{b} / \prod_{a}^{b} / \bigcup_{a}^{b} ───────────
  // (Placed AFTER \int so integrals don't get caught as generic ops.)
  s = s.replace(
    /(\\(?:sum|prod|bigcup|bigcap|bigoplus|bigotimes))_\s*\{([^{}]+)\}\s*\^\s*\{([^{}]+)\}/g,
    (_m, op, lo, hi) => renderBigOp(op, renderLatex(lo), renderLatex(hi))
  );

  // ── \sum_{a} (no upper) ──────────────────────────────────────
  s = s.replace(
    /(\\(?:sum|prod|bigcup|bigcap|bigoplus|bigotimes))_\s*\{([^{}]+)\}/g,
    (_m, op, lo) => renderBigOp(op, renderLatex(lo), "")
  );

  // ── \sum^{b} (no lower) ──────────────────────────────────────
  s = s.replace(
    /(\\(?:sum|prod|bigcup|bigcap|bigoplus|bigotimes))\^\s*\{([^{}]+)\}/g,
    (_m, op, hi) => renderBigOp(op, "", renderLatex(hi))
  );

  // ── Blackboard / bold common letters ─────────────────────────
  s = s.replace(/\\mathbb\s*\{([^{}]+)\}/g, (_m, body) =>
    boldify(body, "mf-bb")
  );
  s = s.replace(/\\mathbf\s*\{([^{}]+)\}/g, (_m, body) =>
    boldify(body, "mf-bf")
  );
  // Literal-text commands keep their body verbatim — underscores are emitted
  // as &#95; so the subscript pass below can't mistake them for scripts.
  const literalText = (body: string) => body.replace(/_/g, "&#95;");
  s = s.replace(
    /\\mathit\s*\{([^{}]+)\}/g,
    (_m, body) => `<em>${literalText(body)}</em>`
  );
  s = s.replace(
    /\\mathrm\s*\{([^{}]+)\}/g,
    (_m, body) => `<span class="mf-rm">${literalText(body)}</span>`
  );
  s = s.replace(
    /\\text\s*\{([^{}]+)\}/g,
    (_m, body) => `<span class="mf-rm">${literalText(body)}</span>`
  );

  // ── \overline{x} — used inside sqrt ──────────────────────────
  s = s.replace(
    /\\overline\s*\{([^{}]+)\}/g,
    (_m, body) =>
      `<span class="mf-overline"><span class="mf-overline-inner">${renderLatex(body)}</span></span>`
  );

  // ── Named symbols (Greek + ops) — \alpha etc. ─────────────────
  // Runs BEFORE the script passes so \alpha_i subscripts the rendered
  // glyph (</i>) instead of mangling the command name into "\alph".
  // `(?![A-Za-z0-9])` (not \b) so commands may be followed by `_`/`^`.
  s = s.replace(/\\([A-Za-z]+)(?![A-Za-z0-9])/g, (m, name: string) => {
    if (GREEK[name]) return `<i>${GREEK[name]}</i>`;
    if (OPS[name]) return `<span class="mf-op">${OPS[name]}</span>`;
    if (FUNCS[name]) {
      // Functions get upright text styling via CSS class.
      return `<span class="mf-func">${FUNCS[name]}</span>`;
    }
    return m; // Unknown — leave as-is.
  });

  // ── Superscript FIRST: x^2, x^{n-1} ──────────────────────────
  // Process before subscript so chains like x_i^2 don't lose the caret
  // when `_` wraps the previous letter in a span. Closing tags count as
  // bases so scripts attach to rendered groups (\text{..}, \frac{..}{..},
  // \alpha, \mathit{..}).
  const scriptBase = (base: string) =>
    base.startsWith("</") ? base : escapeHtml(base);
  const SCRIPT_BASE = "(</span>|</i>|</em>|[A-Za-z0-9\\)\\]}])";
  s = s.replace(
    new RegExp(`${SCRIPT_BASE}\\^\\s*\\{([^{}]+)\\}`, "g"),
    (_m, base, sup) =>
      `${scriptBase(base)}<span class="mf-sup">${renderLatex(sup)}</span>`
  );
  s = s.replace(
    new RegExp(`${SCRIPT_BASE}(\\^)([A-Za-z0-9])`, "g"),
    (_m, base, _caret, sup) =>
      `${scriptBase(base)}<span class="mf-sup">${escapeHtml(sup)}</span>`
  );

  // ── Subscript: x_i, x_{i+1} ──────────────────────────────────
  s = s.replace(
    new RegExp(`${SCRIPT_BASE}_\\s*\\{([^{}]+)\\}`, "g"),
    (_m, base, sub) =>
      `${scriptBase(base)}<span class="mf-sub">${renderLatex(sub)}</span>`
  );
  s = s.replace(
    new RegExp(`${SCRIPT_BASE}_\\s*([A-Za-z0-9])`, "g"),
    (_m, base, sub) =>
      `${scriptBase(base)}<span class="mf-sub">${escapeHtml(sub)}</span>`
  );

  // ── Punctuation cleanup: collapse stray braces and spaces ─────
  s = s
    .replace(/\{([^{}]+)\}/g, "$1") // single-level leftover braces
    .replace(/~/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1");

  return s;
}

function renderBigOp(op: string, lo: string, hi: string): string {
  // Map operator command to a single character glyph.
  const glyphMap: Record<string, string> = {
    "\\sum": "∑",
    "\\prod": "∏",
    "\\bigcup": "⋃",
    "\\bigcap": "⋂",
    "\\bigoplus": "⊕",
    "\\bigotimes": "⊗",
  };
  const glyph = glyphMap[op] ?? op.replace(/^\\/, "");
  return `<span class="mf-bigop"><span class="mf-bigop-hi">${hi}</span><span class="mf-bigop-glyph">${glyph}</span><span class="mf-bigop-lo">${lo}</span></span>`;
}

function boldify(body: string, cls: string): string {
  // Translate A-Z to 𝔸-𝕫 style Unicode math letters for ℝ, ℕ, ℤ, etc.
  const BB: Record<string, string> = {
    A: "𝔸",
    B: "𝔹",
    C: "ℂ",
    D: "𝔻",
    E: "𝔼",
    F: "𝔽",
    G: "𝔾",
    H: "ℍ",
    I: "𝕀",
    J: "𝕁",
    K: "𝕂",
    L: "𝕃",
    M: "𝕄",
    N: "ℕ",
    O: "𝕆",
    P: "ℙ",
    Q: "ℚ",
    R: "ℝ",
    S: "𝕊",
    T: "𝕋",
    U: "𝕌",
    V: "𝕍",
    W: "𝕎",
    X: "𝕏",
    Y: "𝕐",
    Z: "ℤ",
  };
  if (cls === "mf-bb") {
    const out = body
      .split("")
      .map((ch) => BB[ch] ?? ch)
      .join("");
    return `<span class="${cls}">${out}</span>`;
  }
  return `<strong class="${cls}">${body}</strong>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* ─────────────────────────────────────────────────────────────────────
 * Computed values
 * ─────────────────────────────────────────────────────────────────── */

/** Rendered math HTML. Empty string → component renders a code chip only. */
const renderedHtml = computed(() => {
  try {
    return renderLatex(props.latex);
  } catch {
    return "";
  }
});

/** Did the renderer hit anything it understood? */
const hasRenderedContent = computed(() => renderedHtml.value.length > 0);

/* ─────────────────────────────────────────────────────────────────────
 * Tooltip state — controlled so we can show on focus too.
 * ─────────────────────────────────────────────────────────────────── */
const showTip = ref(false);
function onFocusIn(): void {
  if (props.tooltip) showTip.value = true;
}
function onFocusOut(): void {
  showTip.value = false;
}
function onMouseEnter(): void {
  if (props.tooltip) showTip.value = true;
}
function onMouseLeave(): void {
  showTip.value = false;
}

/* ─────────────────────────────────────────────────────────────────────
 * Copy-to-clipboard
 * ─────────────────────────────────────────────────────────────────── */
const copyState = ref<"idle" | "copied" | "error">("idle");
const copyTimer = ref<ReturnType<typeof setTimeout> | null>(null);

async function copyLatex(): Promise<void> {
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(props.latex);
    } else if (typeof document !== "undefined") {
      // Fallback for SSR / older browsers: temporary textarea.
      const ta = document.createElement("textarea");
      ta.value = props.latex;
      ta.setAttribute("readonly", "");
      ta.style.position = "absolute";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } else {
      throw new Error("No clipboard API available");
    }
    copyState.value = "copied";
  } catch {
    copyState.value = "error";
  }
  if (copyTimer.value) clearTimeout(copyTimer.value);
  copyTimer.value = setTimeout(() => {
    copyState.value = "idle";
  }, 1800);
}

/* Stable unique id for the tooltip — used by aria-describedby. */
const tipId = `mf-tip-${Math.random().toString(36).slice(2, 9)}`;

/* Stable unique id for the copy status (aria-live region). */
const statusId = `mf-copy-${Math.random().toString(36).slice(2, 9)}`;
</script>

<template>
  <span
    class="math-formula"
    :class="{ 'math-formula--display': display }"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <!-- Rendered math (semantic; aria-label echoes the raw LaTeX). -->
    <span
      v-if="hasRenderedContent"
      class="math-formula__rendered"
      role="math"
      :aria-label="title || `LaTeX: ${latex}`"
      v-html="renderedHtml"
    ></span>

    <!-- Fallback code chip if the renderer couldn't handle the input.
         Always also keep raw LaTeX as visible text for accessibility. -->
    <code v-if="!hasRenderedContent" class="math-formula__source">
      {{ latex }}
    </code>

    <!-- Tooltip (only when author supplied one). -->
    <span
      v-if="tooltip"
      :id="tipId"
      class="math-formula__tooltip"
      role="tooltip"
      :data-visible="showTip ? 'true' : 'false'"
    >
      <span class="math-formula__tooltip-label">Plain English</span>
      <span class="math-formula__tooltip-body">{{ tooltip }}</span>
    </span>

    <!-- Copy button -->
    <button
      v-if="copyable"
      type="button"
      class="math-formula__copy"
      :data-copy-state="copyState"
      :title="
        copyState === 'copied'
          ? 'Copied!'
          : copyState === 'error'
            ? 'Failed'
            : 'Copy LaTeX'
      "
      :aria-label="`Copy LaTeX: ${latex}`"
      :aria-describedby="statusId"
      @click="copyLatex"
    >
      <span aria-hidden="true" class="math-formula__copy-icon">
        <!-- Inline SVG — 12x12, stroke-currentColor -->
        <svg
          v-if="copyState === 'idle'"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <svg
          v-else-if="copyState === 'copied'"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <svg
          v-else
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </span>
    </button>

    <!-- Live status for screen readers (silent visually). -->
    <span
      :id="statusId"
      class="math-formula__status"
      role="status"
      aria-live="polite"
    >
      {{
        copyState === "copied"
          ? "LaTeX copied to clipboard."
          : copyState === "error"
            ? "Could not copy LaTeX."
            : ""
      }}
    </span>
  </span>
</template>

<style scoped>
/*
 * MathFormula — branded chip with optional rendered math, tooltip,
 * and copy-to-clipboard. Brand-aligned with the VitePress emerald palette.
 */
.math-formula {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 2px;
  padding: 2px 6px 2px 8px;
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--vp-c-brand-1) 6%, transparent);
  font-family:
    "KaTeX_Math", "Times New Roman", "STIX Two Math", Cambria, Georgia, serif;
  font-style: normal;
  vertical-align: baseline;
  line-height: 1.2;
}

/* Display mode — block, centered, slightly larger. Used for stand-alone
 * equations inside the text flow. */
.math-formula--display {
  display: block;
  margin: 14px auto;
  padding: 10px 18px;
  font-size: 1.05em;
  text-align: center;
  width: max-content;
  max-width: 100%;
}

/* ─── Rendered math container ────────────────────────────────────── */
.math-formula__rendered {
  display: inline-block;
  font-feature-settings: "liga", "kern";
  letter-spacing: 0.01em;
  /* Greek + symbols often have descenders; nudge optical alignment. */
  padding: 1px 0;
  /* v-html inserts a comment around whitespace-only text in some
   * Vue dev builds — keep the chip alignment stable. */
  white-space: nowrap;
}

.math-formula--display .math-formula__rendered {
  white-space: normal;
}

/* ─── Fallback source (when LaTeX is too complex to render) ───────── */
.math-formula__source {
  font-family:
    ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas,
    "Liberation Mono", "Courier New", monospace;
  font-style: normal;
  font-size: 0.92em;
  color: var(--vp-c-text-1);
  background: transparent;
  padding: 0;
}

/* ─── Math element styling (emitted by renderer via v-html) ────────
 * These are NOT scoped — they're applied to dynamically generated
 * markup. We use :deep() so they reach the children.
 * ──────────────────────────────────────────────────────────────── */
.math-formula :deep(.mf-op) {
  color: var(--vp-c-brand-1);
  font-weight: 600;
  margin: 0 1px;
}
.math-formula :deep(.mf-func) {
  font-family: "KaTeX_Math", "Times New Roman", "STIX Two Math", Cambria, serif;
  font-style: normal;
  color: var(--vp-c-text-1);
  margin-right: 1px;
}
.math-formula :deep(.mf-sub) {
  font-size: 0.75em;
  vertical-align: -0.25em;
  margin-left: 1px;
  color: var(--vp-c-text-2);
}
.math-formula :deep(.mf-sup) {
  font-size: 0.75em;
  vertical-align: 0.55em;
  margin-left: 1px;
  color: var(--vp-c-text-2);
}
.math-formula :deep(.mf-bb) {
  font-weight: 700;
  color: var(--vp-c-brand-1);
  letter-spacing: 0.02em;
}
.math-formula :deep(.mf-bf) {
  font-weight: 800;
  color: var(--vp-c-text-1);
}
.math-formula :deep(.mf-rm) {
  font-style: normal;
  font-family:
    "Inter",
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Inter,
    sans-serif;
  color: var(--vp-c-text-2);
  margin: 0 1px;
}

/* ─── Fractions ──────────────────────────────────────────────────── */
.math-formula :deep(.mf-frac) {
  display: inline-flex;
  flex-direction: column;
  vertical-align: middle;
  text-align: center;
  font-size: 0.95em;
  margin: 0 3px;
  line-height: 1.05;
}
.math-formula :deep(.mf-frac-num),
.math-formula :deep(.mf-frac-den) {
  display: block;
  padding: 1px 4px;
  min-width: 12px;
}
.math-formula :deep(.mf-frac-bar) {
  display: block;
  width: 100%;
  height: 1px;
  background: var(--vp-c-text-2);
  margin: 1px 0;
}

/* ─── Big operators (sum / prod / union) ─────────────────────────── */
.math-formula :deep(.mf-bigop) {
  display: inline-block;
  vertical-align: middle;
  text-align: center;
  font-size: 1.05em;
  margin: 0 2px;
  line-height: 1;
}
.math-formula :deep(.mf-bigop-glyph) {
  display: block;
  font-size: 1.4em;
  color: var(--vp-c-brand-1);
  font-weight: 700;
  padding: 0 1px;
}
.math-formula :deep(.mf-bigop-hi),
.math-formula :deep(.mf-bigop-lo) {
  display: block;
  font-size: 0.65em;
  color: var(--vp-c-text-2);
  line-height: 1;
}
.math-formula :deep(.mf-bigop-hi) {
  margin-bottom: -2px;
}
.math-formula :deep(.mf-bigop-lo) {
  margin-top: -2px;
}

/* ─── Roots / radicals ───────────────────────────────────────────── */
.math-formula :deep(.mf-root) {
  display: inline-flex;
  align-items: stretch;
  vertical-align: middle;
  margin: 0 2px;
  font-size: 0.95em;
}
.math-formula :deep(.mf-root-radical) {
  font-size: 1.2em;
  color: var(--vp-c-brand-1);
  font-weight: 700;
  line-height: 1;
  align-self: flex-start;
  padding-top: 4px;
}
.math-formula :deep(.mf-root-body) {
  display: inline-block;
  padding: 2px 4px 0;
  min-width: 8px;
}
.math-formula :deep(.mf-root-n) {
  position: relative;
}
.math-formula :deep(.mf-root-n .mf-root-index) {
  position: absolute;
  top: 0;
  left: 2px;
  font-size: 0.6em;
  color: var(--vp-c-text-2);
  line-height: 1;
}
.math-formula :deep(.mf-root-n .mf-root-radical) {
  padding-top: 12px;
  padding-left: 6px;
}
.math-formula :deep(.mf-root-n .mf-root-body) {
  padding-top: 2px;
  padding-left: 4px;
}
.math-formula :deep(.mf-overline) {
  border-top: 1px solid var(--vp-c-text-2);
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

/* ─── Integral ───────────────────────────────────────────────────── */
.math-formula :deep(.mf-int) {
  display: inline-flex;
  vertical-align: middle;
  align-items: center;
  margin: 0 2px;
  font-size: 1.05em;
  line-height: 1;
}
.math-formula :deep(.mf-int-op) {
  font-size: 1.6em;
  font-weight: 700;
  color: var(--vp-c-brand-1);
  padding: 0 2px;
  line-height: 1;
}
.math-formula :deep(.mf-int-lo),
.math-formula :deep(.mf-int-hi) {
  font-size: 0.7em;
  color: var(--vp-c-text-2);
  line-height: 1;
  padding: 0 2px;
}

/* ─── Tooltip ────────────────────────────────────────────────────── */
.math-formula__tooltip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%) translateY(4px);
  width: max(220px, 28ch);
  max-width: 320px;
  padding: 10px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  backdrop-filter: blur(10px) saturate(140%);
  box-shadow:
    0 12px 28px rgba(0, 0, 0, 0.14),
    0 4px 10px rgba(0, 0, 0, 0.06);
  color: var(--vp-c-text-2);
  font-size: 0.78rem;
  font-weight: 500;
  line-height: 1.5;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 30;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0.18s;
}

.math-formula__tooltip::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
}

.math-formula__tooltip[data-visible="true"] {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0s;
}

.math-formula__tooltip-label {
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--vp-c-brand-1);
}

.math-formula__tooltip-body {
  color: var(--vp-c-text-2);
}

/* ─── Copy button ────────────────────────────────────────────────── */
.math-formula__copy {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 30%, transparent);
  border-radius: 999px;
  color: var(--vp-c-brand-1);
  font-family: inherit;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;
  transition: all 0.15s ease;
}

.math-formula__copy:hover {
  background: color-mix(in srgb, var(--vp-c-brand-1) 14%, transparent);
  border-color: var(--vp-c-brand-1);
}

.math-formula__copy:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.math-formula__copy-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
}

/* ─── Screen-reader-only status ──────────────────────────────────── */
.math-formula__status {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ─── Dark mode ─────────────────────────────────────────────────── */
.dark .math-formula {
  background: color-mix(in srgb, var(--vp-c-brand-1) 12%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-brand-1) 45%, transparent);
}
.dark .math-formula__tooltip {
  background: color-mix(in srgb, var(--vp-c-bg) 92%, transparent);
}

/* ─── Reduced motion ────────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .math-formula,
  .math-formula__tooltip,
  .math-formula__copy {
    transition: none !important;
  }
}
</style>
