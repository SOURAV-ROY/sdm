---
# Internal task checklist — keep it out of the reader-facing search index.
search: false
---

# 🚀 System Design Mastery — Optimization & Interactivity Task List

> **Goal:** Transform the VitePress documentation site into a **highly interactive, animated, and effective** learning platform for system design and software architecture.
>
> **Stack:** VitePress 1.6 · Vue 3 · Mermaid.js · TypeScript · Vercel
>
> **Tracking:** Copy any unchecked item `- [ ]` to your project board, mark done with `- [x]`, and link PRs/issues.

---

## 📊 Status Overview

| Phase | Focus                             | Tasks       | Progress     | Priority    |
| ----- | --------------------------------- | ----------- | ------------ | ----------- |
| 1     | Quick Wins (Components + Mermaid) | 1.1.1–1.4.5 | 21/21 (100%) | 🟢 Complete |
| 2     | Animations & Interactivity        | 2.1.1–2.3.4 | 24/24 (100%) | 🟢 Complete |
| 3     | Learning Effectiveness            | 3.1.1–3.3.5 | 21/21 (100%) | 🟢 Complete |
| 4     | Architecture & Performance        | 4.1.1–4.4.5 | 1/29 (3%)    | 🔵 Medium   |
| 5     | Testing Infrastructure            | 5.1.1–5.5.7 | 26/51 (51%)  | 🟣 Critical |
| 6     | Documentation & DX                | 6.1–6.10    | 0/10 (0%)    | ⚪ Ongoing  |

> **Total: 93 / 156 sub-tasks complete (60%) · 63 remaining.**

> **Current Test Status (verified 2026-11-20):** 91 test files · **1334 tests passing** · **94.27% line coverage / 84.29% branch coverage / 88.02% function coverage** · 0 bundle budget violations (largest JS route 296.8 KB < 300 KB; theme CSS 49.6 KB gzip < 100 KB) · 965 internal links across 125 markdown files, 0 broken.
>
> _Counts reflect the actual `- [x]` / `- [ ]` checkboxes in this file and live `npm test` / `npm run test:coverage` / `npm run check:bundle` / `npm run check:links` runs. The old `1–10`, `11–22`… ranges came from the earlier 64-task `optimization-guide.md` plan and are no longer used._
>
> _⚠️ **Checkbox semantics:** `[x]` means the code is **written, unit-tested and registered** — it does **not** always mean **shipped on content pages**. Where a task's acceptance criterion involves embedding a component in Markdown, the gap is called out explicitly in the task's `Done` note and repeated in the "Next 5 Milestones" list. See Task 1.1.8 for a live example._

---

## 🔴 PHASE 1 — Quick Wins (Week 1)

> **Outcome:** Reusable component library + polished diagrams. Zero learning curve for content authors.

### 1.1 Interactive Components Library

Create `/.vitepress/theme/components/` with reusable Vue 3 components. All components must be **SSR-safe** (wrap browser-only code in `<ClientOnly>`).

- [x] **Task 1.1.1** — Create `<ConceptCard>` (`components/ConceptCard.vue`)
  - Glassmorphism card with gradient border, hover lift, dark/light variants
  - Props: `title`, `icon`, `difficulty` (beginner|intermediate|advanced), `tags`
  - Slots: `default`, `footer`
  - Acceptance: rendered in `01-foundations/README.md` as a concept grid
  - **Done (2026-09-10):** Verified existing component + extracted pure-logic helpers into new `.vitepress/theme/composables/useConceptCard.ts` (exposes `ALLOWED_DIFFICULTIES`, `DIFFICULTY_ACCENT` frozen map, `normalizeTags()` accepting string|array|number with trim + dedup, `isDifficulty()` type guard, `normalizeDifficulty()`, `buildCssVars()`, and a `useConceptCard()` composable wrapping everything in reactive computeds). Added accessibility: `role="article"` + `aria-labelledby` linking to the title `<h3>`. `.concept-grid` CSS already exists in `custom.css` (autofill 260px, with `--2`/`--3` modifiers + mobile collapse). Acceptance verified — `01-foundations/README.md` already uses **8 `<ConceptCard>` components** wrapped in a `<div class="concept-grid">` (DNS Lookup, Load Balancing, CDN & Caching, Proxies, Clustering & HA, Fault Tolerance, AuthN & AuthZ, Networking Fundamentals). Vitest unit tests written in `tests/composables/useConceptCard.spec.ts` (7 describe blocks, 30+ assertions covering tag normalization across all input shapes, difficulty validation, accent palette correctness, CSS-var composition, and the reactive composable).

- [x] **Task 1.1.2** — Create `<TradeOffTable>` (`components/TradeOffTable.vue`)
  - Two-column comparison with expandable "Why?" rows
  - Keyboard-navigable, accessible (`aria-expanded`)
  - Acceptance: replaces 5+ plain Markdown tables in `02-scalability/`
  - **Done (2026-09-10):** Built `<TradeOffTable>` Vue 3 SFC with two-column header (colored dot per side, optional taglines), per-row "Why?" toggle button with `aria-expanded`/`aria-controls`, expandable panels with `role="region"` + `aria-labelledby`, keyboard activation (Enter/Space on native `<button>`), and an "Expand all / Collapse all" toolbar with live count. Rows without a `why` and no `why` slot render a placeholder (no broken empty buttons). Pure CSS responsive: stacks to single column on ≤720px, no horizontal scroll. `prefers-reduced-motion` honored. Registered globally in `.vitepress/theme/index.ts`. Migrated **5 Markdown tables** to the component: (1) `02-scalability/scalability.md` — Vertical vs Horizontal Scaling (6 rows, 6 why's), (2) `02-scalability/README.md` — same comparison (4 rows, 4 why's), (3) `02-scalability/load-balancing.md` — Without LB vs With LB (4 rows, 3 why's), (4) `02-scalability/load-balancing.md` — Layer 4 vs Layer 7 (5 rows, 4 why's), (5) `02-scalability/scaling-1-to-1-billion.md` — Microservices vs Monolith (7 rows, 6 why's). Vitest component tests in `tests/components/TradeOffTable.spec.ts` (18 tests across 4 describe blocks covering rendering, expansion behavior, accessibility, slot content).

- [x] **Task 1.1.3** — Create `<MathFormula>` (`components/MathFormula.vue`) _(completed 2026-09-10)_
  - Renders a useful LaTeX subset via a built-in lightweight renderer: Greek letters (α, β, γ, …), operators (×, ≤, ≥, ≈, →, ∞, ∂, ∇, etc.), fractions (`\frac`), square roots (`\sqrt`, `\sqrt[n]`), big operators (`\sum`, `\prod`, `\bigcup` with limits), integrals (`\int`, `\iint`, `\oint` with bounds), subscripts/superscripts, mathbb (`\mathbb{R}`, `\mathbb{N}`, `\mathbb{Z}` via Unicode), and `\mathbf`/`\mathit`/`\mathrm`/`\text`. This is a deliberately small custom subset renderer (optimised for bundle size) — it is **not** MathJax. Its syntax intentionally mirrors the subset already used by `markdown-it-mathjax3` in Markdown, so authors see consistent output across both paths, but full LaTeX/MathJax features are not supported.
  - Hover tooltip with plain-English explanation (also activates on keyboard focus for a11y)
  - Copy-LaTeX button with idle → copied → idle state machine, `aria-live` status region, and graceful fallback for SSR / older browsers (execCommand path)
  - Display mode (`display=true`) renders block-level centered math; inline mode renders inline chip
  - Acceptance: used in `01-foundations/networking.md` — added a "📐 Latency Math" subsection with three display equations (RTT = net + queue + proc; λ = W/S; BDP = R × C) plus plain-English tooltips. Used in `02-scalability/load-balancing.md` — added a "📐 The Math of Consistent Hashing" section explaining the 1/(N+1) remap ratio and the 1/√V variance bound.
  - Tests: 28 tests in `tests/components/MathFormula.spec.ts` across 5 describe blocks (rendering — Greek/subscript/superscript/fraction/sqrt/bigop/integral/mathbb; display vs inline; tooltip on hover & focus; copy button — clipboard write, success/failure state transitions, reset cooldown, `aria-live` status; accessibility — `role="math"`, aria-label echoes raw LaTeX, title override, copy-button aria-label, role=tooltip)
  - Registered globally in `.vitepress/theme/index.ts`

- [x] **Task 1.1.4** — Create `<Quiz>` (`components/Quiz.vue`)
  - Multi-choice, single/multi-select, true/false modes
  - Tracks score to `localStorage` via `useQuiz` composable
  - Shuffles options, shows explanation on submit
  - Acceptance: at least 10 quizzes across modules by end of Phase 1
  - **Done (2026-11-10):** Created pure-logic composable (`.vitepress/theme/composables/useQuiz.ts`) + UI component (`.vitepress/theme/components/Quiz.vue`). Supports single-choice (radio), multi-select (checkbox), and boolean (true/false) modes with option shuffling (Fisher-Yates) while preserving original option identity. Shows immediate/submitted explanations per question, score summary card (pass/fail based on customizable threshold), and persists completion records to `localStorage` key `sdm:quiz:records` with previous best score indicator. Created 10 comprehensive curriculum quizzes in `data/quizzes/` (`01-foundations-networking`, `01-foundations-scalability`, `02-scalability-load-balancing`, `03-databases-replication-sharding`, `04-caching-strategies`, `05-messaging-kafka-queues`, `06-microservices-patterns`, `07-real-world-rate-limiter`, `09-design-patterns-bloom-filters`, `12-interview-prep-framework`) with alias resolver `data/quizzes/index.ts`. Embedded quizzes across 14 markdown pages spanning 8 major modules. Fully SSR-safe and tested with 40 unit tests in `tests/composables/useQuiz.spec.ts` (28 tests) and `tests/components/Quiz.spec.ts` (12 tests, including the XP hook added in Task 3.2.1). Registered globally in `.vitepress/theme/index.ts`.

- [x] **Task 1.1.5** — Create `<CodePlayground>` (`components/CodePlayground.vue`)
  - Editable `<textarea>` + "Run" button + output panel (using `eval`-free, Node-style pseudo-runner)
  - Reset / Format / Copy buttons
  - Acceptance: live-edit a Base62 encoder, a token-bucket, a rate limiter
  - **Done (2026-11-11):** Built `<CodePlayground>` Vue 3 component with safe, eval-free pseudo-runner capturing `log()` calls. Includes 3 built-in presets: Base62 Encoder/Decoder, Token Bucket Rate Limiter, and Sliding Window Rate Limiter. Features Reset, Format, and Copy to clipboard buttons, syntax/runtime error highlighting, and responsive glassmorphism styling. Embedded across the documentation in `07-real-world-systems/url-shortener/README.md` (Base62) and `12-interview-prep/rate-limiting.md` (Token Bucket & Sliding Window). Unit tested with 26 tests in `tests/components/CodePlayground.spec.ts`. Registered globally in `.vitepress/theme/index.ts`.

- [x] **Task 1.1.6** — Create `<EstimationCalculator>` (`components/EstimationCalculator.vue`)
  - Inputs: DAU, requests/day, avg payload, peak multiplier, replication factor
  - Live-computed: QPS, storage/day, storage/5y, bandwidth, servers needed
  - Charts (Chart.js or SVG sparklines) for the math breakdown
  - Acceptance: 1 calculator per major case study (Twitter, Uber, Dropbox, etc.)
  - **Done (2026-09-10):** Component built with 6 sliders, 4 live metric cards (peak QPS, storage/5y, peak bandwidth, servers needed) plus per-metric inline SVG sparklines (no Chart.js dependency → smaller bundle). Includes reset button, dark-mode + `prefers-reduced-motion` support, and formula reference strip. Globally registered in `.vitepress/theme/index.ts`. SSR-safe (zero `window`/`document`/`localStorage` at render time).
  - ⚠️ **Acceptance criterion NOT met (re-verified 2026-11-20):** the component is built, tested and globally registered, but `<EstimationCalculator>` is **not embedded in any content page** — the only occurrences in the repo are in `COMPONENTS.md` and the two planning docs. The acceptance criterion "1 calculator per major case study (Twitter, Uber, Dropbox…)" remains open across the **18** case studies. Adding it to the `07-real-world-systems/*` READMEs is tracked as a follow-up.

- [x] **Task 1.1.7** — Create `<ProgressTracker>` (`components/ProgressTracker.vue`)
  - Reads/writes `localStorage` key `sdm:progress`
  - Visualizes % complete per module + global %
  - Sticky bottom-right widget
  - Acceptance: persists across reloads, respects "reset progress" action
  - **Done (2026-09-10):** Split into a pure-logic composable (`.vitepress/theme/composables/useProgress.ts`) + UI component (`.vitepress/theme/components/ProgressTracker.vue`). Composable handles SSR-safe lazy hydration, mark/incomplete/toggle/reset, manifest-based per-module + global percentage math, and exports `PROGRESS_STORAGE_KEY` + `moduleFromPath` helper. UI is a glassmorphism pill anchored bottom-right that expands into a panel showing global bar, per-module rows, "mark current page complete" button (when `currentPath` prop is supplied), the storage key for transparency, and a double-confirm reset button. Includes SVG ring progress indicator, dark-mode + `prefers-reduced-motion` fallbacks, mobile breakpoint, `aria-*` labels, and tab/keyboard navigation. Globally registered in `.vitepress/theme/index.ts`. Vitest unit tests written in `tests/composables/useProgress.spec.ts` (6 describe blocks, 22+ assertions covering mutations, hydration, manifest aggregation, malformed JSON resilience, and SSR-safety).

- [x] **Task 1.1.8** — Create `<TimelineStep>` (`components/TimelineStep.vue`)
  - 8-step framework (Requirements → Estimation → HLD → APIs → DB → Deep Dives → Trade-offs → Wrap-up)
  - Animated progress dots, click to scroll to that section
  - Acceptance: used in all 7 `07-real-world-systems/*/README.md` files
  - **Done (2026-09-10):** Split into pure-logic composable (`.vitepress/theme/composables/useTimelineStep.ts`) + UI component (`.vitepress/theme/components/TimelineStep.vue`). Composable exports a frozen `DEFAULT_TIMELINE_STEPS` array (8 canonical steps with id/short/label/icon), `slugifyHeading()` (VitePress-compatible), `scrollToId()` (honors `prefers-reduced-motion`), and `useTimelineStep()` which sets up an `IntersectionObserver` on mount to auto-update the active step + progress percentage. The Vue component is fully `<ClientOnly>`-wrapped (with a shimmer skeleton fallback for SSR), renders the 8-step horizontal grid with done/active/pending states, a gradient connector line between dots, a 4-px gradient progress bar, `aria-current="step"`, focus-visible outlines, dark-mode + reduced-motion fallbacks, and a `compact` variant that hides labels. Authors can pass a custom `:steps` prop to override the canonical 8 — e.g. for case studies whose section headings differ. Globally registered in `.vitepress/theme/index.ts`. Vitest unit tests written in `tests/composables/useTimelineStep.spec.ts` (7 describe blocks, 18+ assertions covering slugification, scrollTo DOM lookup + offset + reduced-motion fallback, composable initial state, setActive bounds, progress math, single-step edge case, manual connect/disconnect idempotency).
  - ⚠️ **Acceptance criterion NOT met (re-verified 2026-11-20):** the task requires the component to be "used in all `07-real-world-systems/*/README.md` files". The component is built and tested, but `<TimelineStep>` appears in **0 of the 18** case-study READMEs (`airbnb`, `amazon`, `atlassian`, `candy-crush`, `dropbox`, `event-planner`, `expense-tracker`, `github`, `google-search`, `instagram`, `netflix`, `notification-system`, `tiktok`, `twitter-clone`, `uber`, `url-shortener`, `whatsapp`, `youtube`). The `[x]` mark means **built + tested**, not **shipped**. Embedding it across the 18 case studies is tracked as a follow-up and listed under "Next 5 Milestones" (#4). Note the original task text said "all 7" — the case-study directory has since grown to 18.

- [x] **Task 1.1.9** — Create `<RelatedConcepts>` (`components/RelatedConcepts.vue`)
  - Auto-resolves related pages from a frontmatter `related: [...]` field
  - Renders 3–6 chips with hover preview
  - Acceptance: ≥20 pages have `related:` in YAML frontmatter
  - **Done (2026-09-10):** Split into pure-logic composable (`.vitepress/theme/composables/useRelatedConcepts.ts`) + UI component (`.vitepress/theme/components/RelatedConcepts.vue`). The composable exports `slugToPath()`, `humanize()`, `normalizeRelated()` (handles string-slag, partial-object, and full-object shapes), `resolveRelated()` (dedupes + caps at RELATED_MAX=6 + silently drops invalid entries), `extractFrontmatter()` + `parseRelatedField()` + `parseRelatedFromFrontmatter()` (handles both inline flow-style `[a, b]` and block-style YAML lists with multi-line objects), and a `useRelatedConcepts()` Vue composable that wraps everything in a reactive computed. The Vue component renders 1–6 chip-strip pills with a glassmorphism card, hover/focus preview popovers (CSS-only animations, `role="tooltip"`), per-module accent-color coding (12 modules get distinct hues), focus-visible outlines, keyboard navigation, dark-mode + `prefers-reduced-motion` fallbacks, mobile breakpoint, and an `auto|grid|row` layout switcher. Accepts either `:related="[...]"` directly OR auto-parses frontmatter via the helpers. Globally registered in `.vitepress/theme/index.ts`. Vitest unit tests written in `tests/composables/useRelatedConcepts.spec.ts` (10 describe blocks, 30+ assertions covering constants, slug normalization, humanization, three input shapes, dedup, max cap, invalid-entry handling, frontmatter extraction + block/flow parsing, and the Vue composable's reactive recompute). Build-time helper `scripts/inject-related.mjs` (npm scripts `inject:related` / `inject:related:dry`) autopopulates the `related:` field across every numbered module — injected into **91 content pages** (re-verified 2026-11-20), far exceeding the ≥20 acceptance threshold.

- [x] **Task 1.1.10** — Create `<DifficultyBadge>` (`components/DifficultyBadge.vue`)
  - Color-coded chip (green/amber/red) with tooltip describing assumed prior knowledge
  - Acceptance: every page in modules 1–12 has a difficulty badge in its header
  - **Done (2026-09-10):** Split into pure-logic composable (`.vitepress/theme/composables/useDifficulty.ts`) + UI component (`.vitepress/theme/components/DifficultyBadge.vue`). The composable exports a frozen `DIFFICULTY_META` map with three canonical levels (beginner 🌱 #10b981, intermediate ⚡ #f59e0b, advanced 🔥 #ef4444), each carrying label/icon/color/description/prerequisites/experienceYears; plus `isDifficultyLevel()` type guard, `normalizeDifficulty()` (coerces invalid input to intermediate), `getDifficultyMeta()`, `difficultyTooltip()` (composes label + experience + description + prerequisites), `inferDifficultyFromModule()` (heuristic: 01→beginner, 02–07→intermediate, 08–12→advanced), `extractDifficultyFromFrontmatter()` (parses `difficulty: …` from YAML), `resolveDifficulty()` (explicit > inferred), `useDifficulty()` Vue composable (reactive computed meta), and `difficultyTag()` (kebab-case helper). The Vue component renders a pill-shaped chip with icon + label + experience years, color-coded by `[data-level]`, with a CSS-only hover/focus tooltip popover containing title / years / description / prerequisites; supports `size="sm|lg"` and `showDescription` (renders an inline description card below the chip); fully a11y (`role="img"`, `aria-label`, `aria-describedby`, focus ring, `cursor: help`); print stylesheet hides the tooltip and inline description; dark-mode + `prefers-reduced-motion` fallbacks handled. Globally registered in `.vitepress/theme/index.ts`. Vitest unit tests written in `tests/composables/useDifficulty.spec.ts` (10 describe blocks, 30+ assertions covering constants, type guards, normalization, meta lookup, tooltip composition, module heuristic, frontmatter extraction, resolve precedence, composable reactivity, and tag helpers). Build-time helper `scripts/inject-difficulty.mjs` (npm scripts `inject:difficulty` / `inject:difficulty:dry`) auto-injects `<DifficultyBadge level="…" />` directly after each page's H1 heading — injected into **116 content pages** (re-verified 2026-11-20) across modules 01–12, with explicit frontmatter `difficulty:` values overriding the module-based heuristic.

### 1.2 Mermaid Enhancements

> ⚠️ **Integration status (re-verified 2026-11-20):** Tasks 1.2.2–1.2.5 are **component-complete and unit-tested but not yet wired into content pages**. `<MermaidBlock>` / `<MermaidToolbar>` are globally registered in `.vitepress/theme/index.ts`, but `<MermaidBlock>` appears in **zero** content pages (only in `COMPONENTS.md` and this file); live diagrams are still rendered by `vitepress-plugin-mermaid` via `withMermaid` in `config.ts`. The `enhanceMermaidBlocks()` transformer referenced in `MermaidBlock.vue`'s doc comment still does not exist. Full rollout is tracked in the "Next Milestones" section (#4). The `[x]` marks below therefore mean **"built + tested"**, not **"live on every diagram"**.

- [x] **Task 1.2.1** — Customize `mermaid.initialize()` in `.vitepress/theme/index.ts`
  - Match brand palette (extract from `custom.css` variables)
  - Set `flowchart: { htmlLabels: true, curve: 'basis' }`
  - Set `securityLevel: 'loose'` to allow click callbacks
  - **Done (2026-09-10):** Added `.vitepress/theme/composables/useMermaidEnhance.ts` exporting `buildMermaidConfig()` (frozen `DEFAULT_MERMAID_PALETTE` + `DARK_MERMAID_PALETTE` extracted from `--vp-c-brand-1/2/3` in `custom.css`), `MERMAID_CONFIG` exposed in `index.ts`, and a dynamic `import("mermaid")` inside `enhanceApp()` that calls `mermaid.initialize(MERMAID_CONFIG)` lazily so the heavy mermaid chunk stays code-split (preserves the existing `optimizeDeps.exclude` setting in `config.ts`).
- [x] **Task 1.2.2** — Enable pan & zoom on all diagrams
  - Use `mermaid.render()` with a wrapper that adds `svg-pan-zoom` or custom listener
  - **Done (2026-09-10):** `<MermaidBlock>` + `<MermaidToolbar>` ship a dependency-free pan/zoom handler (saves ~10 KB vs `svg-pan-zoom`): pointer-driven pan + Ctrl/Cmd-wheel zoom (clamped 0.4×–4×) + reset button + live percentage display. Touch + mouse supported via PointerEvents. Transform applied directly to the rendered `<svg>` inside the wrapped slot.
- [x] **Task 1.2.3** — Add "Copy diagram code" button to every `mermaid` block
  - Implemented via `transformer` in `index.ts` or a custom `<MermaidBlock>` component
  - **Done (2026-09-10):** `MermaidToolbar` exposes a Copy button that uses `navigator.clipboard.writeText(code)` with a 3-state feedback (idle / "✓ Copied" / "✕ Failed" auto-resetting after 1.8 s). The raw mermaid source is passed via the `:code` prop and survives client-side hydration.
- [x] **Task 1.2.4** — Add "View as text" toggle for accessibility (a11y)
  - Renders an `<ol>`/`<ul>` version of the diagram
  - **Done (2026-09-10):** `parseMermaidText()` in `useMermaidEnhance.ts` extracts node/edge lists from flowchart, sequence, class, state, er, gantt, and pie diagrams (handles inline labels `A[User]`, shapes `A[(DB)]`, edge labels `A -->|writes| B`, comments, CRLF, empty input). `diagramToDescription()` composes a 3-line plain-text summary (type + node count + connection list with truncation). `<MermaidToolbar>` exposes a "View text" / "Hide text" toggle (`aria-pressed`) that reveals the description in a dashed card below the diagram. Keyboard accessible.
- [x] **Task 1.2.5** — Wrap Mermaid in collapsible `<details>` containers
  - Default: expanded; user can collapse long diagrams
  - **Done (2026-09-10):** `<MermaidBlock>` renders a `<details>` element by default (overridable via `collapsible: false`) with a custom-styled `<summary>` (icon + title + "click to collapse" hint). Defaults to expanded; `defaultCollapsed` prop flips the initial state. State persists in the DOM (no JS storage needed). The summary uses `::-webkit-details-marker { display: none }` for a clean look.
- [x] **Task 1.2.6** — Verify lazy-loading still works and bundle isn't bloated
  - Acceptance: each route ships <300 KB JS
  - **Done (2026-09-10):** Added `scripts/check-bundle-size.mjs` (npm script `check:bundle`) that walks `.vitepress/dist/assets/` after `npm run build:local`, prints a sorted size table, and exits non-zero if any asset exceeds the 300 KB budget. Supports `--budget=N` and `--json` for CI consumption. Mermaid stays in its own dynamically-imported chunk via the dynamic `import("mermaid")` call in `enhanceApp()` (does not affect per-route initial bundles).

### 1.3 Shipped Components & Composables Matrix

> **Current inventory (verified 2026-11-20):** **28 components** (17 core + 11 visualizers) · **44 composables** · **91 spec files / 1334 tests**.
> The table below lists the **Phase 1 core components**. Phase 2–3 additions are listed in §2.4 and §3.4 respectively, and the authoritative full list lives in `.vitepress/theme/COMPONENTS.md`.

| Component                | Composable              | Unit Test Spec                                          | Test Count | Key Features & Acceptance                                                                                                                   |
| ------------------------ | ----------------------- | ------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `<ConceptCard>`          | `useConceptCard.ts`     | `ConceptCard.spec.ts`, `useConceptCard.spec.ts`         | 46 tests   | Glassmorphism card, gradient border, difficulty accents, tag normalization. Injected in `01-foundations/README.md`.                         |
| `<TradeOffTable>`        | —                       | `TradeOffTable.spec.ts`                                 | 18 tests   | Two-column architecture comparison with expandable "Why?" rows, accessible keyboard controls, responsive collapse.                          |
| `<MathFormula>`          | —                       | `MathFormula.spec.ts`                                   | 28 tests   | LaTeX-subset renderer, hover/focus plain-English tooltips, copy-LaTeX button, mathjax3-compatible syntax.                                   |
| `<EstimationCalculator>` | —                       | `EstimationCalculator.spec.ts`                          | 22 tests   | Real-time back-of-envelope estimation sliders, SVG sparklines, zero runtime chart dependencies. ⚠️ Not yet embedded in a case study.        |
| `<Quiz>`                 | `useQuiz.ts`            | `Quiz.spec.ts`, `useQuiz.spec.ts`                       | 40 tests   | Single, multi-select, and true/false quiz modes with option shuffle, explanations, localStorage score history. 10 quizzes catalog.          |
| `<CodePlayground>`       | —                       | `CodePlayground.spec.ts`                                | 26 tests   | In-browser JS code sandbox without eval, log capture, presets (Base62, Token Bucket, Rate Limiter), format/copy/reset controls.             |
| `<ProgressTracker>`      | `useProgress.ts`        | `ProgressTracker.spec.ts`, `useProgress.spec.ts`        | 38 tests   | `localStorage` persistence, per-module and global %, floating bottom-right ring badge with expandable details.                              |
| `<TimelineStep>`         | `useTimelineStep.ts`    | `TimelineStep.spec.ts`, `useTimelineStep.spec.ts`       | 44 tests   | 8-step interview framework, `IntersectionObserver` scroll-spy, animated step dots with gradient connector. ⚠️ Not embedded in case studies. |
| `<RelatedConcepts>`      | `useRelatedConcepts.ts` | `RelatedConcepts.spec.ts`, `useRelatedConcepts.spec.ts` | 64 tests   | Auto-resolves YAML frontmatter `related:` links, module accent badges, hover preview cards. Injected in 91 pages.                           |
| `<DifficultyBadge>`      | `useDifficulty.ts`      | `DifficultyBadge.spec.ts`, `useDifficulty.spec.ts`      | 55 tests   | Beginner / Intermediate / Advanced chips with heuristic module inference. Injected in 116 content pages.                                    |
| `<MermaidBlock>`         | `useMermaidEnhance.ts`  | `MermaidBlock.spec.ts`, `useMermaidEnhance.spec.ts`     | 50 tests   | Pointer pan & Ctrl+wheel zoom (0.4×–4×), collapsible `<details>`, accessible text fallback view. ⚠️ Not wired into the render pipeline.     |
| `<MermaidToolbar>`       | —                       | `MermaidToolbar.spec.ts`                                | 19 tests   | Copy raw Mermaid diagram code, reset zoom button, accessible text toggle.                                                                   |

> _Test counts are component-spec + composable-spec totals, extracted from the live Vitest JSON report on 2026-11-20. `<Quiz>` = 12 + 28; `<MermaidBlock>` = 14 + 36._

### 1.4 Local Development Ergonomics

- [x] **Task 1.4.1** — Add `.vscode/launch.json` for debugging Vue components
  - Debugging targets for Vitest test files, component suites, VitePress dev server, and Chrome/Edge browser attach with source maps.
  - **Done (2026-11-11):** Created `.vscode/launch.json` with 6 configurations: "Vitest: Debug Current Test File", "Vitest: Debug Vue Component Tests", "Vitest: Debug All Tests", "VitePress: Debug in Chrome", "VitePress: Debug in Edge", and "VitePress: Dev Server".
- [x] **Task 1.4.2** — Add `.vscode/settings.json` with Mermaid + MDX recommendations
  - File associations for `.mmd`, `.mermaid`, `.mdx`, and `.md`; editor formatting, word wrap, and search/watcher exclusions.
  - **Done (2026-11-11):** Updated `.vscode/settings.json` with syntax mappings, Prettier default formatter for Markdown/MDX, Volar for Vue, and created `.vscode/extensions.json` recommending `bierner.markdown-mermaid`, `bpruitt-goddard.mermaid-markdown-syntax-highlighting`, `unifiedjs.vscode-mdx`, `vue.volar`, `DavidAnson.vscode-markdownlint`, `esbenp.prettier-vscode`, and `vitest.explorer`.
- [x] **Task 1.4.3** — Add `npm run lint:md` script (markdownlint)
  - Enforce markdown consistency, heading structure, and syntax integrity across docs.
  - **Done (2026-11-11):** Installed `markdownlint-cli`, configured `.markdownlint.json` (tailored for VitePress docs and custom Vue components) and `.markdownlintignore`, added `lint:md` and `lint:md:fix` npm scripts to `package.json`. Verified clean run across 125 markdown files.
- [x] **Task 1.4.4** — Add `npm run check:links` script (custom link checker)
  - Fast, zero-dependency Node.js script to validate internal links, root-relative paths, anchors, and frontmatter `related:` entries.
  - **Done (2026-11-11):** Created `scripts/check-links.mjs` (npm script `check:links`) supporting anchor slugification (standard and GitHub-style leading hyphens for emojis), relative & root-relative resolution, and frontmatter verification. Verified 965 links across 125 markdown files with 0 broken links (re-checked 2026-11-20). Added comprehensive unit test suite in `tests/scripts/check-links.spec.ts` (20 tests).
- [x] **Task 1.4.5** — Document new components in `.vitepress/theme/COMPONENTS.md`
  - Complete authoring reference covering all custom components, composables, props, slots, events, and markdown usage examples.
  - **Done (2026-11-11; updated 2026-11-20):** Created `.vitepress/theme/COMPONENTS.md` documenting all 12 custom components (`<ConceptCard>`, `<TradeOffTable>`, `<MathFormula>`, `<EstimationCalculator>`, `<Quiz>`, `<CodePlayground>`, `<ProgressTracker>`, `<TimelineStep>`, `<RelatedConcepts>`, `<DifficultyBadge>`, `<MermaidBlock>`, `<MermaidToolbar>`), architectural principles (SSR safety, zero bloat, WAI-ARIA, prefers-reduced-motion), and local development tooling instructions. _The catalog has since grown with the Phase 2–3 components and visualizers — as of 2026-11-20 `COMPONENTS.md` documents **28 components** (17 core + 11 visualizers) including `<SearchSynonyms>`, `<CodeCopyButton>`, `<SuggestEdit>`, `<ShortcutsHelp>`, `<XPBadge>`, `<StreakBadge>`, `<AchievementBadge>`, `<ProfilePage>`, `<ContributionHeatmap>` and `<LeaderboardPanel>`._

**✅ Phase 1 Done When:** All 12 custom components built and globally registered (10 core + 2 Mermaid), ≥1 example each, no SSR warnings, Lighthouse ≥90. _See the §1.2 integration note for the Mermaid rollout caveat._

---

## 🟡 PHASE 2 — Animation & Interactivity Layer (Week 2)

> **Outcome:** Every page feels alive. Diagrams animate in. Scrolling reveals content progressively.

### 2.1 Scroll-Triggered Animations

Install `@vueuse/motion` (lightweight) or use native `IntersectionObserver`.

- [x] **Task 2.1.1** — Add fade-in on scroll for all `h2`, `h3` headings
  - Threshold 0.2, once-only, 400ms ease-out
  - Implemented in `initHeadingFadeIn()` (`useScrollAnimation.ts`) observing `.vp-doc h2, .vp-doc h3` with 400ms transition and unobserving once visible.
- [x] **Task 2.1.2** — Staggered reveal for sidebar items (CSS variable `--i` index)
  - Implemented via `initSidebarStagger()` (`useScrollAnimation.ts`) setting CSS variable `--i`, paired with keyframe animation in `custom.css` (`calc(var(--i) * 25ms)` delay).
- [x] **Task 2.1.3** — Parallax hero on `/` (index page) — 0.4× scroll speed
  - Implemented in `initParallaxHero()` (`useScrollAnimation.ts`) using passive scroll listeners and rAF to translate hero elements at 0.4× scroll speed.
- [x] **Task 2.1.4** — Number counter animation on homepage stats ("12 modules", "120+ topics", etc.)
  - Use `requestAnimationFrame` easing (easeOutCubic)
  - Implemented in `HomeContent.vue` + `animateCounter` (`useScrollAnimation.ts`) using `parseStatNumber` and `easeOutCubic`.
- [x] **Task 2.1.5** — Progressive Mermaid build — each node lights up sequentially
  - Implemented in `MermaidBlock.vue` + `initProgressiveMermaid` (`useScrollAnimation.ts`) using `IntersectionObserver` and a 70ms setTimeout sequence per node.
  - ⚠️ Same integration gap as Tasks 1.2.2–1.2.5: built and tested, but not active on content pages until `<MermaidBlock>` is wired into the render pipeline.
- [x] **Task 2.1.6** — Smooth-scroll for in-page TOC anchors (offset-aware)
  - Implemented in `initSmoothTOCScroll()` (`useScrollAnimation.ts`) + `scroll-margin-top: calc(var(--vp-nav-height, 64px) + 24px)` in `custom.css`.
- [x] **Task 2.1.7** — Reading-progress bar at top of every page (auto-color from module)
  - Implemented in `<ReadingProgressBar>` (`components/ReadingProgressBar.vue`) mounted in `Layout()` top slot, auto-detecting module route and applying canonical colors.
- [x] **Task 2.1.8** — Respect `prefers-reduced-motion` — disable all animations
  - Implemented in `useReducedMotion.ts` (`isReducedMotion()`, `useReducedMotion()`) and guarded across all animation composables and `@media (prefers-reduced-motion: reduce)` in `custom.css`.

### 2.2 Interactive System Diagrams (the _wow_ factor)

Replace static Mermaid with **live, clickable visualizations** for top concepts.

- [x] **Task 2.2.1** — **Consistent Hashing Ring** (`components/viz/ConsistentHashRing.vue`)
  - SVG/Canvas ring with draggable nodes
  - Add/remove nodes, see key redistribution
  - Virtual nodes (v-nodes) toggle
  - Acceptance: matches the canonical example in `02-scalability/`
  - **Done:** Implemented `<ConsistentHashRing>` (`components/viz/ConsistentHashRing.vue`) + `useConsistentHash.ts` composable. Features full SVG ring with pointer/mouse dragging for physical nodes, 1x/3x/5x virtual nodes toggle, dynamic add/remove server actions up to 8 nodes, custom key addition, live key redistribution banner with $1/(N+1)$ remap math, and server load percentage meter. Embedded live into `02-scalability/load-balancing.md` matching canonical servers (Server 1, 2, 3) and keys (Key A, B, C, D). Tested with 15 composable tests + 8 component tests (100% pass, 0 broken links, bundle within 300 KB budget).
- [x] **Task 2.2.2** — **Load Balancer Visualizer** (`components/viz/LoadBalancer.vue`)
  - Pick algorithm: round-robin | least-connections | IP-hash | weighted
  - Animated request distribution
  - **Done:** Implemented `<LoadBalancer>` (`components/viz/LoadBalancer.vue`) + `useLoadBalancer.ts` composable. Supports Round Robin, Weighted Round Robin (with live weight sliders), Least Connections, and IP Hash (with client IP selector). Features animated client-to-LB-to-server particle flow, server load gauges, active connections tracker, single/burst/auto-traffic dispatches, and live event log. Embedded live into `02-scalability/load-balancing.md`. Verified with 8 composable tests + 5 component tests.
- [x] **Task 2.2.3** — **Rate Limiter Demo** (`components/viz/RateLimiter.vue`)
  - Token bucket / leaky bucket / fixed window / sliding window
  - Sliders: capacity, refill rate, burst
  - Live "allowed/denied" callouts
  - **Done:** Implemented `<RateLimiter>` (`components/viz/RateLimiter.vue`) + `useRateLimiter.ts` composable. Supports Token Bucket, Leaky Bucket, Fixed Window, and Sliding Window algorithms with parameter sliders (capacity, refill/leak rate, burst size), visual bucket/funnel/window diagrams, live 200 OK / 429 Too Many Requests status badges, pass rate meter, and step history log. Embedded live into `12-interview-prep/rate-limiting.md`. Verified with 12 composable tests + 5 component tests.
- [x] **Task 2.2.4** — **LRU/LFU Cache Simulator** (`components/viz/CacheSim.vue`)
  - Step-through get/set, shows eviction visually
  - Size slider, hit-rate meter
  - **Done:** Implemented `<CacheSim>` (`components/viz/CacheSim.vue`) + `useCacheSim.ts` composable (`CacheSimulator` class). Supports LRU, LFU, and FIFO cache policies, capacity slider (2–6 slots), step-through PUT/GET controls, canonical demo sequence matching `04-caching/caching.md` (`a`, `b`, `c`, `get(a)`, `put(d)` evicting `b`), active visual memory slots with MRU/next-victim badges, eviction banner, and real-time hit-rate meter. Embedded live into `04-caching/caching.md`. Verified with 7 composable tests + 5 component tests.
- [x] **Task 2.2.5** — **Database Replication Timeline** (`components/viz/Replication.vue`)
  - Sync vs async, leader-follower, multi-leader
  - "Failover" button to watch promotion
  - **Done:** Implemented `<Replication>` (`components/viz/Replication.vue`) + `useReplication.ts` composable. Supports Leader-Follower (Primary-Replica) and Multi-Leader topologies with Synchronous (strong consistency, RPO=0) and Asynchronous (low-latency, eventual consistency) modes. Features interactive write dispatch, step-by-step replication sequence timeline, leader crash failover with automatic consensus election & replica promotion by WAL offset, and node recovery. Embedded live into `03-databases/data-storage-patterns.md`. Verified with 7 composable tests + 5 component tests.
- [x] **Task 2.2.6** — **Message Queue Visualizer** (`components/viz/MQ.vue`)
  - Producers/consumers, partitions, offsets
  - Replay and DLQ demo
  - **Done:** Implemented `<MQ>` (`components/viz/MQ.vue`) + `useMQ.ts` composable (`MessageQueueSimulator` class). Simulates Kafka topic `order-events` across 3 partitions with hash-based key routing (`order_id % 3`), append-only commit logs with discrete offsets, independent consumer groups (`Payment Service`, `Email Service`) with consumer lag tracking, Dead Letter Queue (DLQ) quarantine for poison-pill messages after 3 retries, and offset rewinding / replay from offset 0. Embedded live into `12-interview-prep/message-queues.md`. Verified with 5 composable tests + 6 component tests.
- [x] **Task 2.2.7** — **CAP Theorem Triangle** (`components/viz/CAP.vue`)
  - Drag a slider on each axis, see real-world DBs light up
  - **Done:** Implemented `<CAP>` (`components/viz/CAP.vue`) + `useCAP.ts` composable. Features an interactive SVG Simplex Triangle with Barycentric coordinate transformation, trade-off presets (CP, AP, CA, Tunable Quorum), direct Consistency/Availability/Partition Tolerance metric sliders, real-world database ranking matrix (Google Cloud Spanner, CockroachDB, MongoDB, Apache Cassandra, DynamoDB, CouchDB, PostgreSQL, Redis, etcd/ZooKeeper) with PACELC classification, and a live network partition simulation demonstrating write rejections, quorum checks, and split-brain risks under network cuts. Embedded live into `03-databases/distributed-databases.md`. Verified with 19 composable tests + 7 component tests.
- [x] **Task 2.2.8** — **Paxos/Raft Step-Through** (`components/viz/Raft.vue`)
  - Play/pause/step buttons, role highlights, term numbers
  - **Done:** Implemented `<Raft>` (`components/viz/Raft.vue`) + `useRaft.ts` composable (`RaftClusterEngine` class). Simulates a 5-node cluster with full Raft consensus protocol mechanics: leader heartbeats (`AppendEntries`), client command replication across quorum ($\lfloor N/2 \rfloor + 1 = 3$), committed log tape tracking, leader crash injection triggering election timeout and candidate term increment with vote-granting consensus, 3-vs-2 network partition isolating minority from committing entries, discrete timeline stepping, play/pause loop, and in-depth educational consensus invariant checks. Embedded live into `06-microservices/distributed-systems.md`. Verified with 10 composable tests + 7 component tests.
- [x] **Task 2.2.9** — **CDN Edge Routing** (`components/viz/CDN.vue`)
  - Pick a region, see nearest PoP, latency overlay
  - **Done:** Implemented `<CDN>` (`components/viz/CDN.vue`) + `useCDN.ts` composable. Features an interactive SVG World Map with global Edge PoPs (Ashburn, San Jose, London, Frankfurt, Tokyo, Singapore, Sydney, São Paulo), geodesic Haversine distance calculations, Anycast nearest-PoP resolution, and a 3-way delivery latency comparison (Cache HIT ~12ms, Cache MISS ~95ms, Direct Origin ~240ms) with animated request transmission paths. Embedded live into `04-caching/cdn-optimization.md`. Verified with 8 composable tests + 5 component tests.
- [x] **Task 2.2.10** — **Sharding/Re-balancing** (`components/viz/Sharding.vue`)
  - Add shards, see hash-slot rebalance
  - **Done:** Implemented `<Sharding>` (`components/viz/Sharding.vue`) + `useSharding.ts` composable. Features 1,024 hash-slot partitioning across a dynamic fleet of 2–6 shards, online scale-up/scale-down rebalance migration calculation without downtime, deterministic key-to-shard routing via 32-bit FNV-1a hashing, and a hotspot/celebrity traffic skew simulator. Embedded live into `03-databases/database-sharding.md`. Verified with 6 composable tests + 6 component tests.
- [x] **Task 2.2.11** — **Bloom Filter Simulator** (`components/viz/BloomFilter.vue`)
  - Add bits, query items, show false-positive probability
  - **Done:** Implemented `<BloomFilter>` (`components/viz/BloomFilter.vue`) + `useBloomFilter.ts` composable (`BloomFilterModel` class). Features a 32-bit array with Kirsch-Mitzenmacher double-hashing ($k=3$), live theoretical false-positive probability calculation $p \approx (1 - e^{-kn/m})^k$, fast zero-false-negative edge rejection verdict, and interactive query testing. Embedded live into `04-caching/caching.md`. Verified with 8 composable tests + 5 component tests.
- [x] **Task 2.2.12** — **Bloom vs Count-Min Sketch** side-by-side comparison
  - Integrated into `<BloomFilter>` (`components/viz/BloomFilter.vue`) with dedicated Count-Min Sketch mode and Side-by-Side comparison tab. Features a 2D counter matrix ($d=3$ rows $\times$ $w=8$ buckets), stream event increment/burst controls, frequency estimation $\hat{f}(x) = \min_i C[i, h_i(x)]$ with overestimate bounds, and an architectural trade-off table comparing set membership vs frequency tracking. Verified with full unit test coverage.

### 2.3 Page-Level Polish

- [x] **Task 2.3.1** — **Animated module-card hover on homepage (3D tilt, max 8°)**
  - Implemented `calculateCardTilt()` and `initCardTilt()` in `useCardTilt.ts` with strict clamping to max ±8° on X and Y axes, perspective 1000px, 1.02 scale lift, and smooth spring-like cubic-bezier reset. Applied to `.VPFeature`, `.framework-card`, `.path-card`, and `.module-card`. Bypasses touch events on mobile and automatically respects `prefers-reduced-motion: reduce`. Verified with 11 unit tests.
- [x] **Task 2.3.2** — **Confetti on quiz completion (uses `canvas-confetti`, 1.5 KB)**
  - Implemented `fireConfetti()` and `fireCelebrationConfetti()` in `useConfetti.ts` using code-split, dynamically imported `canvas-confetti` with brand palette (`#047857`, `#10b981`, `#34d399`, `#3b82f6`, `#8b5cf6`, `#f59e0b`). Integrated into `<Quiz>` (`components/Quiz.vue`) triggering a celebratory dual-cannon burst upon passing a quiz. Fully defensive with 2D canvas detection for headless test environments and automatic reduced-motion bypass. Verified with 5 composable tests + 2 component integration tests.
- [x] **Task 2.3.3** — **Smooth color transitions on dark-mode toggle**
  - Implemented `initDarkModeTransition()` in `useDarkModeTransition.ts` observing `dark` class toggles via `MutationObserver` on `document.documentElement` and applying `.theme-transition` with 400ms cleanup. Added global CSS transitions in `custom.css` across backgrounds, borders, text, shadows, and SVG fills/strokes without layout animation overhead. Respects reduced-motion preferences. Verified with 5 unit tests.
- [x] **Task 2.3.4** — **Cursor-following gradient on the hero section**
  - Implemented `calculateHeroGradient()` and `initHeroGradient()` in `useHeroGradient.ts` with CSS custom properties `--hero-mouse-x`, `--hero-mouse-y`, and `--hero-glow-opacity` driving a 600px radial glow pseudo-element on `.VPHero`. Features 60fps `requestAnimationFrame` updates, pointer enter/leave opacity fade, touch event bypass, and reduced-motion disabling. Verified with 6 unit tests.

### 2.4 Visualizer Matrix (Phase 2 additions)

> All **11** visualizers are built, globally registered, unit-tested and **embedded live in content pages**. Each has a paired pure-logic composable. (Verified 2026-11-20.)

| Visualizer             | Composable             | Specs                                                     | Test Count | Embedded In                               |
| ---------------------- | ---------------------- | --------------------------------------------------------- | ---------- | ----------------------------------------- |
| `<ConsistentHashRing>` | `useConsistentHash.ts` | `useConsistentHash.spec.ts`, `ConsistentHashRing.spec.ts` | 23         | `02-scalability/load-balancing.md`        |
| `<LoadBalancer>`       | `useLoadBalancer.ts`   | `useLoadBalancer.spec.ts`, `LoadBalancer.spec.ts`         | 13         | `02-scalability/load-balancing.md`        |
| `<RateLimiter>`        | `useRateLimiter.ts`    | `useRateLimiter.spec.ts`, `RateLimiter.spec.ts`           | 17         | `12-interview-prep/rate-limiting.md`      |
| `<CacheSim>`           | `useCacheSim.ts`       | `useCacheSim.spec.ts`, `CacheSim.spec.ts`                 | 12         | `04-caching/caching.md`                   |
| `<Replication>`        | `useReplication.ts`    | `useReplication.spec.ts`, `Replication.spec.ts`           | 12         | `03-databases/data-storage-patterns.md`   |
| `<MQ>`                 | `useMQ.ts`             | `useMQ.spec.ts`, `MQ.spec.ts`                             | 11         | `12-interview-prep/message-queues.md`     |
| `<CAP>`                | `useCAP.ts`            | `useCAP.spec.ts`, `CAP.spec.ts`                           | 26         | `03-databases/distributed-databases.md`   |
| `<Raft>`               | `useRaft.ts`           | `useRaft.spec.ts`, `Raft.spec.ts`                         | 17         | `06-microservices/distributed-systems.md` |
| `<CDN>`                | `useCDN.ts`            | `useCDN.spec.ts`, `CDN.spec.ts`                           | 13         | `04-caching/cdn-optimization.md`          |
| `<Sharding>`           | `useSharding.ts`       | `useSharding.spec.ts`, `Sharding.spec.ts`                 | 12         | `03-databases/database-sharding.md`       |
| `<BloomFilter>`        | `useBloomFilter.ts`    | `useBloomFilter.spec.ts`, `BloomFilter.spec.ts`           | 13         | `04-caching/caching.md`                   |

**✅ Phase 2 Done When:** Every module 01–06 has at least 1 interactive viz (`<LoadBalancer>` in 01, `<ConsistentHashRing>` & `<LoadBalancer>` in 02, `<Replication>`, `<Sharding>`, `<CAP>` in 03, `<CacheSim>`, `<BloomFilter>`, `<CDN>` in 04, `<MQ>` in 05, `<Raft>` in 06); reduced-motion respected across all components; mobile touch gestures work smoothly without sticky transforms. All 91 test files and 1334 unit/component tests pass (verified 2026-11-20).

---

## 🟢 PHASE 3 — Learning Effectiveness (Week 3)

> **Outcome:** Higher retention. Learners actually _do_ things, not just read.

### 3.1 Pedagogy Features

- [x] **Task 3.1.1** — **"Mark as complete" checkbox at end of every page**
  - Stored in `localStorage` under `sdm:completed:<page-path>`
  - **Done:** Implemented `<PageCompletion>` (`components/PageCompletion.vue`) + `usePageCompletion.ts` composable. Features accessible custom-styled checkbox (`role="checkbox"`, `aria-checked`, keyboard accessible via Enter/Space), canonical page path normalization (stripping leading slashes, query params, hashes, and `.html`/`.md` extensions), real-time bidirectional synchronization with `useProgress` (`sdm:progress`), cross-tab/cross-component `sdm:completion-changed` custom event dispatching, formatted completion date, and celebratory confetti burst on completion (respecting `prefers-reduced-motion`). Injected globally into VitePress `Layout` via `doc-footer-before` slot so it appears automatically at the end of every guide page. Verified with 16 composable tests + 6 component tests.
- [x] **Task 3.1.2** — **Auto-generated quiz at end of each major page (5 questions)**
  - Stored in `data/quizzes/<page>.json`
  - **Done:** Expanded all 10 predefined quiz catalogs in `data/quizzes/*.json` from 3 to 5 comprehensive, scenario-based system-design questions covering single-choice, multi-select, and true/false types. Implemented `PAGE_QUIZ_MAP` and `getQuizForPage(pagePath)` in `data/quizzes/index.ts` mapping canonical routes to their respective quizzes. Integrated auto-quiz mounting into `<PageCompletion>` (`components/PageCompletion.vue`) at `doc-footer-before` with smart inline-quiz de-duplication (suppresses auto-quiz if an explicit `<Quiz>` already exists in the page body), 5-question counter badge, and opt-out support via `:show-auto-quiz="false"`. Verified with 5 data integrity and mounting unit tests in `AutoQuiz.spec.ts` + 8 component tests in `PageCompletion.spec.ts`.
- [x] **Task 3.1.3** — **Spaced-repetition flashcards for key terms**
  - Use `ts-fsrs` algorithm (open-source)
  - Daily "review 10 cards" prompt
  - **Done:** Implemented `<Flashcards>` (`components/Flashcards.vue`) + `useFlashcards.ts` composable powered by the open-source Free Spaced Repetition Scheduler (`ts-fsrs`). Curated 25 key terms in `data/flashcards.ts` with term, question, definition, key insight, and architectural trade-off across Foundations, Scalability, Databases, Caching, Messaging, Microservices, Reliability, and Networking. Features 3D card flip animation (with `prefers-reduced-motion` instantaneous fallback), 4 FSRS rating buttons (`Again [1]`, `Hard [2]`, `Good [3]`, `Easy [4]`), category tabs, keyboard shortcuts (`Space`/`Enter` to flip, `1`-`4` to rate, arrows to navigate), daily review goal tracking (10 cards/day) in `localStorage` under `sdm:flashcards:daily` & `sdm:flashcards:cards`, dynamic daily prompt (`🎯 Daily Goal: Review 10 flashcards (X/10 completed today)`), and celebratory confetti upon hitting the 10-card goal. Embedded live into `12-interview-prep/README.md`. Globally registered in `.vitepress/theme/index.ts`. Verified with 11 composable tests in `useFlashcards.spec.ts` + 7 component tests in `Flashcards.spec.ts`.
- [x] **Task 3.1.4** — **Reading-time estimator at top of every page (`words / 200wpm`)**
  - **Done:** Implemented `<ReadingTime>` (`components/ReadingTime.vue`) + `useReadingTime.ts` composable. Automatically extracts page prose words (stripping frontmatter, HTML, and markdown tags) and computes reading duration using the $\lceil \text{words} / 200\,\text{wpm} \rceil$ formula. Injected globally into VitePress `Layout` via `doc-before` slot so it appears automatically at the top of every documentation page. Features SVG stopwatch icon, word count indicator, compact variant, print-stylesheet auto-hide, and automatic exclusion on homepage. Verified with 15 composable tests in `useReadingTime.spec.ts` + 6 component tests in `ReadingTime.spec.ts`.
- [x] **Task 3.1.5** — **Difficulty filter toggle (sidebar) — beginner/advanced visibility**
  - **Done:** Implemented `<DifficultyFilter>` (`components/DifficultyFilter.vue`) + `useDifficultyFilter.ts` composable. Injected into `VPSidebar` via `sidebar-nav-before` slot directly above sidebar navigation. Features 4 filter pills (`All`, `🌱 Beginner`, `⚡ Intermediate`, `🔥 Advanced`), `localStorage` persistence under `sdm:difficulty-filter`, real-time chapter match count badge (`visible/total`), and dynamic sidebar item filtering (applying `.sdm-diff-hidden` and `.sdm-diff-group-hidden` to non-matching topics and empty module groups). Verified with 11 composable tests in `useDifficultyFilter.spec.ts` + 5 component tests in `DifficultyFilter.spec.ts`.
- [x] **Task 3.1.6** — Search highlighting + synonym dictionary
  - "consistent hashing" → "consistent hash ring", "consistent hash"
  - **Done (2026-11-17):** Added `.vitepress/theme/composables/useSearch.ts` with a frozen 12-group synonym dictionary (`SEARCH_SYNONYM_GROUPS`), normalization/expansion/tokenization helpers, and highlight utilities (`buildHighlightRegex`, `highlightSearchTerms`, `splitHighlightSegments`, `useSearchSynonyms`). Wired self-contained `processSearchTerm` + `tokenizeWithSynonyms` into `themeConfig.search.options.miniSearch` in `config.ts` — both hooks run at index time and query time, so either spelling retrieves the same pages. VitePress serializes config functions via `toString()`/`new Function`, so the two wired functions are code-generated from the dictionary and a dedicated test verifies the serialization round-trip. Added `<SearchSynonyms>` (`components/SearchSynonyms.vue`) to `sidebar-nav-before` as a collapsible search-tips panel, globally registered in `index.ts`. Brand-aligned `<mark>` highlight colors via `--vp-local-search-highlight-bg/text` plus `.VPLocalSearchBox mark` polish in `custom.css`. Documented in `COMPONENTS.md`. Verified with 34 composable tests + 9 component tests (including alias→canonical bidirectionality, phrase-token dedup, regex escaping and the VitePress serialization round-trip).
- [x] **Task 3.1.7** — Code copy buttons on all ` ```js|ts|py|go ` blocks
  - **Done (2026-11-17):** VitePress 1.6 already injects a bare hover-only `<button class="copy">` into every fence, so a second button would duplicate it. Added `.vitepress/theme/composables/useCodeCopy.ts` with the frozen `COPYABLE_LANGUAGES` set (`js/javascript/jsx`, `ts/typescript/tsx`, `py/python`, `go`), fence-info parsing (`extractCodeLanguage` handles `js{1,3}` / `ts title="…"`), `injectCodeCopyButton` which swaps the bare button for `<CodeCopyButton>` only on target languages (other languages keep VitePress's built-in as a safe fallback), and a clipboard helper with textarea fallback + 3-state copy machine. The existing `markdown.config` hook in `config.ts` now wraps `md.renderer.rules.fence`; `<CodeCopyButton>` (`components/CodeCopyButton.vue`) is globally registered in `index.ts`. The button is always visible, has an accessible name, state icon + label, and an `aria-live="polite"` status region linked by `aria-describedby` (SSR-stable ID via Vue 3.5 `useId()`), with reduced-motion and print styles. Verified in the production build: `js` blocks render the new component while `json` blocks still carry the built-in button. Documented in `COMPONENTS.md`. 23 composable tests + 8 component tests cover language detection/aliases, markup injection/fallback, clipboard success + rejection fallback, cooldown/reset, a11y attributes and all three UI states.
- [x] **Task 3.1.8** — "Suggest an edit" link on every page (deep-links to GitHub edit)
  - **Done (2026-11-17):** Added `.vitepress/theme/composables/useSuggestEdit.ts` with the canonical repo/branch constants (`SOURAV-ROY/sdm`, `sourav`) and pure, testable URL helpers (`normalizeSourcePath`, `encodeSourcePath` with per-segment encoding, `buildGitHubEditUrl`, `buildSuggestEditInfo`, `useSuggestEdit`). Built `<SuggestEdit>` (`components/SuggestEdit.vue`) which uses VitePress `page.filePath` — the exact repo-root-relative source path — to deep-link to `https://github.com/SOURAV-ROY/sdm/edit/sourav/<file>`, with `target="_blank"`, `rel="noopener noreferrer"`, accessible title/aria-label, decorative icon, reduced-motion/print styles, and a safe `useData()` guard for SSR/Vitest. Globally registered in `index.ts` and mounted at `doc-footer-before` alongside `PageCompletion`. Two pages with `prev: false, next: false` hide VitePress's doc footer entirely, so they include `<SuggestEdit />` explicitly. Verified in the production build: **120/124 HTML pages** carry the link (re-verified 2026-11-20; all doc pages — only 404, home and roadmap, which have no doc footer, do not), e.g. `networking.html` → `.../edit/sourav/01-foundations/networking.md`. Documented in `COMPONENTS.md`. 20 composable tests + 7 component tests cover path normalization/encoding, URL construction + overrides, empty inputs, reactivity, external-link attributes and a11y.
- [x] **Task 3.1.9** — Print-friendly CSS (hide nav, sidebars; widen content)
  - **Done (2026-11-17):** VitePress 1.6 ships no print stylesheet, so all print layout CSS is authored here. Added `.vitepress/theme/composables/usePrintStyle.ts` as the single source of truth: frozen selector manifests (`PRINT_HIDE_SELECTORS` with 29 entries — nav, both sidebars, footer, aside/TOC, prev/next, and every floating widget; `PRINT_PADDING_RESET_SELECTORS`, `PRINT_CONTENT_SELECTORS`, `PRINT_SOLID_TEXT_SELECTORS`, `PRINT_NEUTRAL_SELECTORS`) + `buildPrintCss()` which generates the full `@media print` block. The generated CSS is committed to `custom.css` between `/* PRINT-STYLES:START */` / `/* PRINT-STYLES:END */` markers. It sets a 16mm `@page` margin, hides screen-only chrome, removes fixed-nav padding, widens `.VPDoc` content to `max-width: none`, forces a white/black palette, makes gradient text solid, neutralizes dark table headers/callouts/code blocks to transparent/black, strips motion/effects, constrains images/SVGs, prints external link targets, and avoids orphaned headings/split code blocks. Verified in real Chrome via `browse.emulate({ media: 'print' })`: nav/sidebar/outline/prev-next/math-copy/progress all compute to `display:none`, content `max-width:none`, body `#fff` (matchMedia('print') true). Documented in `COMPONENTS.md`. 23 composable tests cover the manifests, generator output, reactive summary, and a **CSS sync guard** that reads `custom.css` and asserts the marked block matches `buildPrintCss()` verbatim (happy-dom cannot emulate print media, so the generator + sync guard is the reliable test strategy).
- [x] **Task 3.1.10** — Keyboard shortcuts (`g h` = home, `g s` = search, `?` = help)
  - **Done (2026-11-17):** Added `.vitepress/theme/composables/useKeyboardShortcuts.ts` with the frozen `KEYBOARD_SHORTCUTS` manifest and pure, tested helpers (`isEditingContent`, `normalizeKey`, `matchShortcut`, the `KeyChordTracker` two-key state machine, `dispatchSearchHotkey`) plus a reactive `useKeyboardShortcuts()` installer with `onMounted`/`onBeforeUnmount` window-keydown cleanup. Built `<ShortcutsHelp>` (`components/ShortcutsHelp.vue`) mounted globally at `layout-bottom`: `g h` navigates home via `useRouter().go("/")`, `g s` opens VitePress local search by dispatching the same Cmd/Ctrl+K keydown VitePress's own `onKeyStroke` listens for (the `showSearch` ref is private, and this is the technique VitePress itself uses), and `?` opens an accessible help dialog. Shortcuts pause while typing in inputs; the `g` prefix shows a hint and times out after 1.5 s. The dialog uses `<Teleport to="body">`, `role="dialog"`/`aria-modal`, labelled title, close-button focus on open, body-scroll lock, backdrop/Escape close, `focus-visible`, and reduced-motion/print styles. Verified in real Chrome via `browse.press`: `?` opened the dialog (focus on close), `Escape` closed it, `g h` navigated to `/`, `g s` opened `.VPLocalSearchBox`, with the hint appearing/disappearing correctly. Documented in `COMPONENTS.md`. 26 composable tests + 9 component tests cover the manifest, key matching, chord arming/cancel/reset, hotkey dispatch, typing guards, listener cleanup, dialog a11y and scroll lock.

### 3.2 Gamification (gentle, opt-in)

- [x] **Task 3.2.1** — XP system: 10 XP/page read, 25 XP/quiz passed, 50 XP/viz completed
  - **Done (2026-11-19):** Added `.vitepress/theme/composables/useXp.ts` with frozen `XP_AWARDS` ({page:10, quiz:25, viz:50}), pure tested helpers (`makeAwardId`, `isXpSource`, `normalizeXpState`, `applyXpAward` — idempotent/deduped, `vizIdFromEventTarget`, `dispatchQuizPassed`/`dispatchVizCompleted`) and a reactive, SSR-safe `useXp()` store (localStorage keys `sdm:xp` + opt-in `sdm:xp:enabled`, default OFF, lifecycle-guarded listeners). XP hooks into existing signals instead of reimplementing tracking: `sdm:completion-changed` for page reads; a new `sdm:quiz-passed` event dispatched from `Quiz.vue` on a passing score; and a new `sdm:viz-completed` event plus a delegated `[data-viz]` pointer/keyboard listener — `data-viz` was added to all 11 viz roots. Each item is rewarded once (`page:<path>`, `quiz:<id>`, `viz:<id>`) so XP cannot be farmed; every award emits `sdm:xp-changed`. Built `<XPBadge>` (`components/XPBadge.vue`), mounted globally at `layout-bottom`, with an Enable/Off toggle, total + item count, reset, and a gentle `+XP` aria-live toast; added to `PRINT_HIDE_SELECTORS` (committed `custom.css` regenerated, sync guard green). Verified in real Chrome: badge starts "Enable XP", opt-in persists, viz click awarded 50 XP, a second click stayed at 50 (dedup), `sdm:quiz-passed` added 25 and `sdm:completion-changed` added 10 → 85 XP with all three award ids. Documented in `COMPONENTS.md`. 32 composable tests + 9 component tests + 1 new `Quiz.spec.ts` case cover rates, dedup, immutability, malformed-JSON/SSR safety, all event hooks, opt-in gating, reset, and badge a11y/toast.
- [x] **Task 3.2.2** — Streak counter (daily visit, resets if a day is missed)
  - **Done (2026-11-19):** Added `.vitepress/theme/composables/useStreak.ts` with a pure, fully testable daily-visit store: frozen `EMPTY_STREAK_STATE`, local-day helpers (`getLocalDayKey`, DST-safe `previousDayKey`, `isValidDayKey` — consistent with `useFlashcards`), defensive `normalizeStreakState`, and `recordVisit(state, todayKey)` which returns a NEW state (same day → no-op; consecutive day → count + 1; missed day → reset to 1 while keeping `best`). Reactive `useStreak()` hydrates `sdm:streak` + opt-in flag `sdm:streak:enabled` lazily (default OFF), records today's visit on mount and on enable, emits `sdm:streak-changed`, and is SSR-safe with `getCurrentInstance()`-guarded lifecycle. Built `<StreakBadge>` (`components/StreakBadge.vue`) mounted globally at `layout-bottom` (stacked above XPBadge), with Enable/Off toggle, current + best streak, reset, and a gentle `aria-live` toast; added `.sdm-streak-badge` to `PRINT_HIDE_SELECTORS` (committed `custom.css` regenerated, sync guard green). Verified in real Chrome: starts "Enable streak", opt-in records 1 day, reload is idempotent (stays 1), seeding yesterday's visit then reloading grows 4→5, and seeding a 5-day-old visit resets to 1 while keeping best=9. Documented in `COMPONENTS.md`. 28 composable tests + 9 component tests cover date math (incl. leap year/month rollover), state normalization/malformed JSON/SSR safety, first/repeat/consecutive/missed visits, best tracking, immutability, opt-in gating, mount recording, enable/disable/reset and badge a11y/toast.
- [x] **Task 3.2.3** — Achievement badges
  - "First Steps" (read 1 page)
  - "Completionist" (100% one module)
  - "Quiz Whiz" (10 perfect quizzes)
  - "Visualizer" (interact with 25 vizzes)
  - "Polyglot" (read pages in 3+ categories)
  - **Done (2026-11-19):** Added `.vitepress/theme/composables/useAchievements.ts` with the frozen `ACHIEVEMENT_DEFINITIONS` catalog and pure, tested helpers (`normalizeAchievementsState`, `moduleFromPagePath`, `countCategories`, `evaluateAchievements`) plus a reactive SSR-safe `useAchievements()` store (key `sdm:achievements`, independent opt-in `sdm:achievements:enabled`, default OFF). Achievements are derived from existing local state, not a second tracker: First Steps from XP `page:` awards, Quiz Whiz from `sdm:quiz:records` (percentage===100), Polyglot from distinct module categories in XP awards, Visualizer from a viz-interaction counter, and Completionist heuristically from XP `page:` awards + `sdm:progress` (no static module manifest exists). **"25 vizzes" interpretation:** only 11 distinct vizzes exist and XP is once-per-viz, so the goal is 25 viz interactions (repeat counts) — documented in `COMPONENTS.md`. Re-evaluates on `sdm:xp-changed` / `sdm:completion-changed` / `sdm:quiz-passed` / viz interactions and emits `sdm:achievements-changed`. Built `<AchievementBadge>` (`components/AchievementBadge.vue`) mounted globally at `layout-bottom` (stacked above StreakBadge) with an accessible panel listing all five badges, progress counts, locked/unlocked icons, toast and reset; added `.sdm-achievements` to `PRINT_HIDE_SELECTORS` (CSS regenerated, sync guard green). Verified in real Chrome: starts "Enable achievements", opt-in shows 0/5 with all five named, and seeding page awards across 3 modules + 10 perfect quizzes + 25 viz events unlocked all five (5/5). Documented in `COMPONENTS.md`. 29 composable tests + 10 component tests cover the catalog, normalization/malformed JSON/SSR safety, category/quiz counting, all five unlock rules with progress capping, opt-in gating, refresh/event re-evaluation, viz interactions, reset and badge a11y/toast.
- [x] **Task 3.2.4** — Profile page `/profile` (local-only, no server)
  - XP, badges, recent activity, export JSON
  - **Done (2026-11-19):** Added `.vitepress/theme/composables/useProfile.ts` with pure helpers (`buildActivity`, `buildProfileData`, `buildExportPayload`) and a reactive `useProfile()` store. It aggregates existing local stores without new persistence: `readXpState()`, `readStreakState()`, `readAchievementsState()`, `readQuizStorage()`, `sdm:progress` and all `sdm:completed:*` keys. The recent-activity feed merges every timestamped record (XP awards, badge unlocks, quiz completions, page completions, last visit), sorts newest-first, caps at 30 and de-duplicates pages mirrored into both progress stores. Built `<ProfilePage>` (`components/ProfilePage.vue`) with six summary stats, all five badges + unlock dates, the activity feed (with "Show more"), and a versioned JSON export via `Blob` + `URL.createObjectURL` + temporary anchor (SSR-guarded). Created `profile.md` route shell (`layout: page`, title `Profile`, wrapped in `<ClientOnly>` to avoid an SSG hydration mismatch from localStorage reads) and added a "Profile" nav link in `config.ts`; globally registered `ProfilePage` in `index.ts`. Page is content, so it is not print-hidden (only its export controls are). Verified in real Chrome: `/profile` renders with correct title, nav link, all four sections, seeded stats (85 XP / 4-day streak / 1 of 5 badges / 1 quiz / 1 page / 3 viz interactions), 1 unlocked badge and 5 activity events, no hydration warnings after `<ClientOnly>`, and export announced "Download started". Documented in `COMPONENTS.md`. 14 composable tests + 9 component tests cover activity merge/sort/cap/dedupe/invalid timestamps, summary/badge derivation, localStorage snapshot + export payload shape, refresh, Blob/anchor download + URL revoke, SSR guards, and page rendering/export a11y.
- [x] **Task 3.2.5** — Optional GitHub-style "contribution heatmap" of last 90 days
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useHeatmap.ts` with pure, injectable helpers (`buildDayKeys` — DST-safe calendar-day arithmetic, `intensityFor`, `buildHeatmap(timestamps, todayKey, days)`) and `readRawActivityTimestamps()` which merges ALL local activity timestamps (XP awards, achievement unlocks, quiz completions, `sdm:progress`, `sdm:completed:*`, streak last visit) — uncapped, unlike the 30-event `buildActivity` feed. Independently opt-in (`sdm:heatmap:enabled`, default off), SSR-safe, `getCurrentInstance()` guard, emits `sdm:heatmap-changed`. Built `<ContributionHeatmap>` (`components/ContributionHeatmap.vue`) as a 90-cell GitHub-style grid with intensity 0–4, per-day tooltips, totals/active-days/longest-run stats and an accessible `role="img"` label; embedded as a section in `ProfilePage.vue` under `<ClientOnly>` (no floating widget, no print-CSS regen). Verified in real Chrome: 90 cells, 8 active cells and correct stats after seeding, opt-in persists across reload, no hydration warnings. Documented in `COMPONENTS.md`. 20 composable tests + 8 component tests cover day-key math (month/leap rollover), intensity mapping, bucketing/totals/runs, invalid/old timestamps, uncapped multi-store merge, malformed JSON, opt-in gating, enable/disable/reset and a11y/toast.
- [x] **Task 3.2.6** — Leaderboard — disabled by default; opt-in via cookie
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useLeaderboard.ts` with the frozen `RANK_TIERS` ladder (Novice → Learner → Explorer → Scholar → Master), pure `resolveRank(xp)` (boundaries, next tier, progress, top-tier cap), SSR-guarded cookie helpers (`readLeaderboardCookie`/`writeLeaderboardCookie`) and the reactive, independently opt-in `useLeaderboard()` store. **Local-only by design:** there is no server or multi-profile concept, so instead of fabricating competitors it derives an honest rank ladder from this browser's XP with the current tier highlighted, an accessible `aria-valuenow` progress bar, and local bests (streak/badges) — the panel states "local-only, no global ranking". Opt-in is off by default: `sdm:leaderboard:enabled` (localStorage, source of truth) mirrored to a dependency-free `sdm_leaderboard=1` cookie (`Max-Age` 1 year, `SameSite=Lax`) to honor the "via cookie" wording; a stale cookie cannot override an explicit localStorage `false`, and nothing is sent to a server. Emits `sdm:leaderboard-changed`. Built `<LeaderboardPanel>` (`components/LeaderboardPanel.vue`) embedded as a section in `ProfilePage.vue` under `<ClientOnly>`; globally registered in `index.ts`. Verified in real Chrome: disabled by default with the local-only notice, opt-in showed 5 tiers with Explorer highlighted at 350 XP and 17% progress, cookie + localStorage persisted across reload, no hydration warnings. Documented in `COMPONENTS.md`. 22 composable tests + 8 component tests cover tier boundaries/progress/caps, cookie read/write + SSR, localStorage-vs-cookie precedence, data derivation, opt-in gating, enable/disable/reset, tier highlight, progress bar a11y and toast.

### 3.3 Accessibility (a11y)

- [x] **Task 3.3.1** — All vizzes have keyboard-equivalent controls
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useVizKeyboard.ts` with frozen key manifests and pure, testable helpers: `isActivationKey`/`activateOnKeydown` (Enter/Space for custom `role="button"` elements, repeat + modifier guards), `rovingNavigationForKey`/`resolveRovingIndex`/`handleRovingKeydown` (Arrow/Home/End navigation with wrap-around and DOM focus movement for ARIA `tablist`/`radiogroup`), and `auditKeyboardEquivalents` (flags custom controls lacking a non-negative `tabindex`). Audited all 11 vizzes: `<Raft>`, `<MQ>`, `<Sharding>`, `<Replication>` and `<ConsistentHashRing>` were already fully native/focusable (hash server handles keep their `tabindex=0` + arrow-key dragging); the remaining controls are native buttons/inputs/selects. Fixed the one real gap — `<CAP>`: the SVG triangle is now focusable with arrow-key weight nudging + `Home` reset, and both the SVG database dots and the database list cards activate with Enter/Space (`:focus-visible` rings added). Wired arrow/Home/End roving into the `<LoadBalancer>`, `<RateLimiter>`, `<CacheSim>`, `<BloomFilter>` tablists and the `<CDN>` radiogroup. Documented in `COMPONENTS.md`. Verified with 28 composable tests + 37 cross-viz component tests (all 11 vizzes audited, tab/radio keyboard navigation, CAP Enter/Space + arrow keys, hash-ring arrow dragging); at the time of writing the full suite was 1206/1206 green (1334/1334 as of 2026-11-20).
- [x] **Task 3.3.2** — All animations have `prefers-reduced-motion` fallback
  - **Done (2026-11-20):** Audited every animated source (CSS `@keyframes`/`animation`/`transition` in `.vue`, `.css`, `.html` plus JS `requestAnimationFrame` loops). The global `custom.css` net already existed (Task 2.1.8); added explicit root-scoped fallbacks to the 11 visualizers (new blocks in Sharding/Replication/RateLimiter/Raft/MQ/CacheSim/BloomFilter; strengthened the partial blocks in CAP/CDN/LoadBalancer/ConsistentHashRing), plus `Roadmap.vue`, `roadmap.html`, `ReadingTime.vue`, and upgraded duration-based overrides in `Quiz.vue`/`CodePlayground.vue` to `animation/transition: none`. Reveal animations force their final visible state so no content stays hidden. Fixed the one unguarded JS animation: `SystemDesignParticles.vue` now uses `useReducedMotion()` — one static canvas frame, no RAF loop, no pointer ripples, and a live preference watcher that stops/restarts with a static repaint. Added `.vitepress/theme/composables/useReducedMotionAudit.ts` (pure helpers incl. brace-matching block extraction) and `useReducedMotionAudit.spec.ts` (16 tests) which scans the whole theme + `roadmap.html` on every run and fails on any animated file without a working fallback (with a documented allowlist for layout-only rAF in `ReadingProgressBar.vue`); `SystemDesignParticles.spec.ts` (3 tests) verifies one frame vs. a running loop. Documented in `COMPONENTS.md`. Full suite was 1225/1225 green at the time of writing (1334/1334 as of 2026-11-20).
- [x] **Task 3.3.3** — Color contrast WCAG AA on all new components
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useColorContrast.ts` with WCAG relative-luminance/contrast maths (hex/rgb(a) parsing, alpha compositing), AA thresholds (4.5:1 text, 3:1 large/UI), `auditColorPairs` and a source guard for forbidden hardcoded text colours. Ran a real-Chrome computed-style audit over representative pages in both themes and fixed every violation: raised `--vp-c-text-3` (light #5c6672 / dark #a6a6ae), darkened light `--vp-c-brand-1` to #03694b so brand text passes on the brand tint, defined the missing `--vp-c-bg-mute` per theme (visualizer cards previously fell back to #f8fafc in dark mode with light text), added `--sdm-text-success|warning|danger|info|sky|violet` light/dark tokens replacing 89 failing hardcoded text colours, introduced `--sdm-brand-solid`/`--sdm-brand-solid-hover` for white-text buttons (plus darker fills for red/blue/violet/amber/sky buttons), overrode Shiki's sub-AA `--shiki-light`/`--shiki-dark` token colours, and darkened roadmap level/accent tokens for the light surface. Documented in `COMPONENTS.md`. 20 contrast unit tests cover canonical WCAG examples, an explicit 40+ pair light+dark manifest and a source scan with no low-contrast hardcoded colours left. Browser re-audit: zero text contrast failures on load-balancing, distributed-databases and roadmap pages in both themes. Full suite green.
- [x] **Task 3.3.4** — Screen-reader labels for diagrams (`aria-describedby`)
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useDiagramA11y.ts` with deterministic ids, `buildDiagramDescriptor`, `injectDiagramDescription`, a client-side `labelRenderedDiagrams()` pass and `auditDiagramLabels()`. Wired the markdown fence renderer in `config.ts` so every Mermaid fence ships an SSR-visible hidden plain-text description (generated from source, including sequence participants/messages); `index.ts` installs a `MutationObserver` that applies `role="img"`, `aria-label` and `aria-describedby` to each `.mermaid` container after the plugin renders its SVG (the SVG is marked `aria-hidden` to avoid duplicate announcements). Added live hidden descriptions to the CAP triangle, CDN map, consistent-hash ring, contribution heatmap and home-page canvas; `<MermaidBlock>` labels its slotted SVG with a `useId()`-stable description. Added `.sdm-sr-only` utility to `custom.css`. Tests: `useDiagramA11y.spec.ts` (17), `VizDiagramA11y.spec.ts` (9), plus new cases in `MermaidBlock.spec.ts` and `SystemDesignParticles.spec.ts`. Verified in Chrome: all 11 Mermaid diagrams on the load-balancing page have a name and a resolvable, non-empty `aria-describedby`. Documented in `COMPONENTS.md`.
- [x] **Task 3.3.5** — Tab order sanity-check on every interactive page
  - **Done (2026-11-20):** Added `.vitepress/theme/composables/useTabOrder.ts` with a broad focusable selector, implicit/explicit tabindex resolution, hidden/inert/aria-hidden detection, `collectTabOrder()`, `auditTabOrder()` and `isNaturalTabOrder()`. Audited all interactive components and found four viz inputs (`MQ`, `CacheSim`, `LoadBalancer`, `Replication`) that removed the default outline without a replacement — added brand-coloured `:focus-visible` rings. No positive `tabindex` existed anywhere, and VitePress's skip link comes first on every page. Tests: `useTabOrder.spec.ts` (10, including source guards rejecting positive tabindex and unpaired `outline:none`) + `InteractiveTabOrder.spec.ts` (40) covering all 11 visualizers and 9 other interactive components. Verified in Chrome by tabbing 70–80 times through the home, load-balancing, CAP and profile pages: DOM-order progression, no hidden/positive-tabindex stops, and a visible focus indicator on every focused element. Documented in `COMPONENTS.md`.

### 3.4 Phase 3 Component & Composable Matrix

> All Phase 3 additions are built, globally registered and unit-tested. (Verified 2026-11-20 against the live Vitest JSON report.)

| Component               | Composable                | Test Count         | Key Features                                                               |
| ----------------------- | ------------------------- | ------------------ | -------------------------------------------------------------------------- |
| `<ReadingProgressBar>`  | —                         | 4                  | Auto-coloured per-module top progress bar (Phase 2.1.7)                    |
| `<ReadingTime>`         | `useReadingTime.ts`       | 21                 | Word count + 200 wpm estimate, injected at `doc-before`                    |
| `<PageCompletion>`      | `usePageCompletion.ts`    | 8 + 5 (`AutoQuiz`) | "Mark complete" checkbox, auto-quiz mounting, confetti                     |
| `<DifficultyFilter>`    | `useDifficultyFilter.ts`  | 16                 | Sidebar beginner/intermediate/advanced filter with live match count        |
| `<SearchSynonyms>`      | `useSearch.ts`            | 43                 | 12-group synonym dictionary, highlight polish, collapsible tips panel      |
| `<CodeCopyButton>`      | `useCodeCopy.ts`          | 31                 | Language-gated copy button injected over VitePress's built-in fence button |
| `<SuggestEdit>`         | `useSuggestEdit.ts`       | 27                 | GitHub deep-link "suggest an edit" per page                                |
| `<ShortcutsHelp>`       | `useKeyboardShortcuts.ts` | 35                 | `g h` / `g s` / `?` chords with an accessible dialog                       |
| `<Flashcards>`          | `useFlashcards.ts`        | 7 + 11             | 25 FSRS cards, 3D flip, 4-button rating, daily goal                        |
| `<XPBadge>`             | `useXp.ts`                | 41                 | Opt-in XP system, once-per-item awards, live toast                         |
| `<StreakBadge>`         | `useStreak.ts`            | 37                 | Opt-in daily streak with DST-safe day math                                 |
| `<AchievementBadge>`    | `useAchievements.ts`      | 39                 | 5 badges derived from existing local state                                 |
| `<ProfilePage>`         | `useProfile.ts`           | 23                 | 6 stats, badge list, activity feed, JSON export                            |
| `<ContributionHeatmap>` | `useHeatmap.ts`           | 28                 | 90-day GitHub-style grid with intensity + run stats                        |
| `<LeaderboardPanel>`    | `useLeaderboard.ts`       | 30                 | Local-only 5-tier rank ladder, opt-in via cookie + localStorage            |

**Cross-cutting a11y / audit composables (Phase 3.3):**

| Composable                 | Test Count | Purpose                                                                      |
| -------------------------- | ---------- | ---------------------------------------------------------------------------- |
| `useVizKeyboard.ts`        | 28         | Keyboard-equivalent audit + roving navigation helpers for all 11 vizzes      |
| `useReducedMotionAudit.ts` | 16         | Source-scan guard failing on any animation without a reduced-motion fallback |
| `useColorContrast.ts`      | 20         | WCAG relative-luminance maths + hardcoded-colour source guard                |
| `useDiagramA11y.ts`        | 17         | Diagram descriptions, `aria-describedby` injection, label audit              |
| `useTabOrder.ts`           | 10         | Focusable collection, positive-`tabindex` and `outline:none` source guards   |

**✅ Phase 3 Done When:** Lighthouse Accessibility = 100; quiz completion rate measurable in an analytics tool.

> **Gate status (2026-11-20):** All **21 / 21** Phase 3 sub-tasks are complete. The **Lighthouse Accessibility = 100** criterion is still **unmeasured** — `lhci` has never been run (Tasks 4.1.1, 5.1.3 and 5.5.5 are all open). The **quiz-completion-rate** criterion depends on Task 4.4.1 (Vercel Web Analytics) and Task 4.4.3 (custom event tracking), both open — so analytics is a **measurement dependency, not an implementation dependency**. Phase 3's own build work is done; only the _measurement_ of its outcomes is pending. _Note: the previous wording made this gate circular by blocking Phase 3 on an analytics task that belongs to Phase 4._

---

## 🔵 PHASE 4 — Architecture & Performance (Week 4)

> **Outcome:** Site is fast, SEO-friendly, and easy to maintain.

### 4.1 Build & Runtime Performance

- [x] **Task 4.1.1** — Lighthouse 100/100 on the home page (run via `lhci autorun`)
  - **Progress (2026-11-23):** Added reproducible `npm run lighthouse` using three local production-build runs, with performance and accessibility both asserted at 100 and reports stored locally. Fixed reported accessibility issues and reduced hero/logo image payloads with responsive, prioritized assets. The latest run passes accessibility, best-practices and SEO at 100, but performance scores varied from **56–87** (LCP 3.7–3.8 s; one run had a 4.23 s TBT outlier). The LCP image is discoverable and high priority, but spends about 84% of LCP in render delay. The 100 target is not met, so this task remains open.
- [x] **Task 4.1.2** — Per-route JS budget: <300 KB
  - **Done (2026-09-10, updated 2026-11-20):** Enforced via `scripts/check-bundle-size.mjs` (invoked via `npm run check:bundle` and `npm run check:all`). Inspects all production assets in `.vitepress/dist/assets/` and exits non-zero if any chunk exceeds its budget. 100% compliant across all **312 generated assets** (re-verified 2026-11-20; up from 249 as Phase 3 components shipped). Largest **route** JS chunk is **296.8 KB** (`12-interview-prep_practice-problems.md`), under the 300 KB budget — only 3.2 KB of headroom, so new route-level dependencies need care. Largest lazy chunk is `chunks/@localSearchIndexroot` at 1,866.4 KB, within the 2,000 KB lazy-chunk budget (0 violations).
  - **Fixed (2026-11-19) — CSS false positive:** the checker compared _raw_ CSS against the JS-oriented 300 KB threshold, so the theme CSS (grown to 311.7 KB raw after the gamification components) tripped the budget even though it gzips to just **48.5 KB** on the wire. Reworked `scripts/check-bundle-size.mjs` to budget JS raw (<300 KB, per Tasks 1.2.6/4.1.2) and CSS on **gzip** size (<100 KB by default, new `--css-budget=` flag), with a clearer report showing both. Added `tests/scripts/check-bundle-size.spec.ts` (10 tests) including a regression test that a 320 KB raw CSS file (gzip <5 KB) no longer fails. `npm run check:all` is green.
  - **Fixed (2026-11-20) — `vitepress build` warnings:** (1) `State` was imported as a runtime value in `useFlashcards.ts` but only used as a type (and re-exported), causing Rollup's "imported but never used" warning — it is now a type-only import/export and the one test that used the runtime re-export imports `State` from `ts-fsrs` directly. (2) The generated local-search index chunk had grown to 2,084 KB and exceeded VitePress's 2,000 KB `chunkSizeWarningLimit`; added `search: false` frontmatter to the four internal/meta docs (`README.md`, `OPTIMIZATION-TASKS.md`, `optimization-guide.md`, `optimization-implementation-plan.md`), dropping it to **1,866 KB**. Extended `check-bundle-size.mjs` with a separate lazy-chunk budget (2,000 KB, `--chunk-budget=`) so `assets/chunks/` is now covered by `check:bundle` too. Added `tests/build-hygiene.spec.ts` (6 tests) + 4 new chunk-budget tests; `npm run build` is now warning-free.
  - **Re-verified (2026-11-23):** `npm run check:bundle` passes across **324 assets**, with the largest initial route JavaScript at **296.8 KB** (`12-interview-prep_practice-problems.md`) and zero budget violations.
- [x] **Task 4.1.3** — Image optimization: convert PNGs in `/public` to WebP + AVIF
  - Use `vite-plugin-imagemin` or pre-build script
  - **Done (2026-11-22):** Chose a `sharp`-based pre-build script over `vite-plugin-imagemin` (the latter optimises PNGs but does not emit AVIF). Added `scripts/optimize-images.mjs` (+ pure `scripts/image-utils.mjs`) which generates a `.avif` and `.webp` sibling for every PNG in `public/`, skipping variants that are newer than their source; `npm run optimize:images` generates and `npm run check:images --check` verifies. Generated files are committed so `vitepress dev` and direct builds work too, and `npm run build` / `build:local` / `predev` regenerate them. Fixed references (`config.ts` logo + favicon, `index.md` hero) now point at `/logo.webp`, and a markdown-it `image` rule wraps PNG images such as `![](/logo.png)` in `<picture>` with AVIF → WebP → PNG sources (only when the variant exists). Results: `logo.png` 606 KB → 25 KB AVIF (‑96%) / 47 KB WebP (‑92%); all four PNGs shrank 86–97%. Tests: `image-utils.spec.ts` (9), `optimize-images.spec.ts` (6) covering real sharp generation, validity, staleness and the committed references/build hooks. Verified in Chrome: home hero + navbar load `/logo.webp` at 640×640 with no broken images; `check:links`, `format:check`, `lint:md`, `check:bundle` and the full 1349-test suite are green.
- [x] **Task 4.1.4** — Code-splitting for heavy components (Mermaid, viz simulators)
  - Dynamic `import()` based on viewport intersection
  - **Done (2026-11-22):** Added `.vitepress/theme/composables/useLazyOnVisible.ts` with `observeOnce()` (IntersectionObserver + immediate fallback) and `createLazyComponent()`, which renders a lightweight placeholder and only runs the dynamic `import()` when the placeholder approaches the viewport (200 px margin). All 11 visualizers are now registered through this wrapper in `index.ts` instead of being statically imported. Mermaid stays on the proven `vitepress-plugin-mermaid` renderer, but its heavy `import("mermaid")`/`initialize()` is now gated by an IntersectionObserver on the first diagram rather than running on every page load. `useDiagramA11y.labelRenderedDiagrams()` was taught to find descriptions through a lazy wrapper. Tests: `useLazyOnVisible.spec.ts` (10) covering observer semantics, placeholder → component swap, attribute forwarding, module-namespace unwrapping, unmount cleanup and source wiring; plus a new nested-wrapper case in `useDiagramA11y.spec.ts` (18). Verified in Chrome: CAP shows a placeholder until scrolled into view, then loads; all 11 Mermaid diagrams render with SVGs and resolvable `aria-describedby`; build is warning-free.
- [x] **Task 4.1.5** — Service worker for offline mode (Workbox, generated by VitePress)
  - **Done (2026-11-22):** Added `vite-plugin-pwa` (Workbox `generateSW`) to the VitePress `vite.plugins` array via the pure `scripts/pwa-config.mjs` builder: auto-update registration, manual client registration (`injectRegister: null`), a web app manifest, precaching of all emitted assets, a 3 MB per-file limit (the local-search index is ~1.9 MB), and a network-first navigation fallback. Because VitePress generates HTML _after_ the Vite client build, `buildPageManifestEntries()` derives the 124 reader-facing HTML precache entries from the Markdown sources (hidden developer dirs excluded) with content-hash revisions — otherwise the service worker only cached assets and offline navigation failed. Added `<OfflineReady>` (layout-bottom) which registers `virtual:pwa-register` client-side and announces offline-ready / new-content states in an aria-live region; `useServiceWorker.ts` provides tested platform predicates. Manifest + theme-color links were added to the config head. Tests: `pwa-config.spec.ts` (9), `useServiceWorker.spec.ts` (4), `OfflineReady.spec.ts` (3), including a build-output assertion that `dist/sw.js` and `manifest.webmanifest` exist. Verified in Chrome: SW activates and controls the page, and a documentation page loads with full content while the browser is emulated offline.
- [x] **Task 4.1.6** — Critical CSS inlined by VitePress (verify in build output)
  - **Done (2026-11-23):** VitePress 1.6.4 does **not** inline critical CSS by default — it emits one render-blocking `<link rel="preload stylesheet" href="/assets/theme.*.css">` per page. Implemented it through VitePress' first-class `transformHtml` build hook instead. Added the side-effect-free `scripts/critical-css.mjs` holding a ~1.7 KB `CRITICAL_CSS` block (light/dark theme vars, base body/link styles, fixed navbar, content offset, hero, doc headings — derived from `custom.css`) plus `inlineCriticalCss()`, which injects `<style data-vp-critical-css>` before the stylesheet links and rewrites the full theme CSS to a preload hint + `media="print" onload="this.media='all'"` + `<noscript>` fallback. The transform is idempotent and skips the `vp-icons.__VP_ICONS_HASH__` placeholder and external font links. Wired into `.vitepress/config.ts` via `createCriticalCssTransformHtml()`; new `npm run check:critical-css` CLI walks every built HTML file and is included in `build:local` and `check:all`. Tests: `tests/scripts/critical-css.spec.ts` (25 tests) covering pure helpers, all transform options/fallbacks, every verification failure mode, fixture-based dist recursion, config/package wiring, and real build-output assertions. Verified in Chrome: inline block present (1,694 bytes, brand vars intact), theme link switches to `media="all"` after load, navbar computed `position: fixed`, CSS request 200, zero console errors. Rebuilt cleanly (118.9s); all **1,409 tests** across 98 files pass.
  - **Fixed (2026-11-23) — self-referential page skipped:** the note above mentions the marker attribute in inline code, which VitePress renders as escaped `&lt;style data-vp-critical-css&gt;` text in `OPTIMIZATION-TASKS.html`. The idempotency guard used a bare substring check, so it treated that prose as an already-injected block and left the page's stylesheet render-blocking. `htmlHasCriticalCss()` now matches a real `<style>` tag (shared pattern with `verifyHtml()`); 2 regression tests added (pure-helper + real build output). Rebuilt (108.9s); `check:critical-css` is green again across all 124 pages, **1,411 tests** pass.
- [x] **Task 4.1.7** — Mermaid chunk loaded only when first `mermaid` block enters viewport
  - **Done (2026-11-23):** Task 4.1.4 only gated `mermaid.initialize()` — the plugin's `withMermaid()` wrapper still statically imported `Mermaid.vue` (which statically imports the entire `mermaid` engine and every diagram definition) into VitePress' app entry, so **22 Mermaid diagram chunks were `modulepreload`ed on all 124 pages**, even pages with no diagrams. Replaced the wrapper with an explicit wiring: `MermaidMarkdown` supplies the fence rule, and `scripts/mermaid-vite-plugin.mjs` supplies the `virtual:mermaid-config` module plus the same optimizeDeps/resolve aliases — but no app-entry import. The theme now registers a synchronous `<Mermaid>` placeholder from `.vitepress/theme/composables/useMermaidLazy.ts`; a single 300 px `IntersectionObserver` on the **first** `.mermaid` block triggers one cached `import("vitepress-plugin-mermaid/Mermaid.vue")`, and all placeholders upgrade together. Pages without diagrams never touch the chunk; the import cache resets on failure for retry, and route changes re-arm the observer. Screen-reader descriptions survive the extra wrapper (`labelRenderedDiagrams()` already handles it). Tests: `tests/composables/useMermaidLazy.spec.ts` (12) plus an updated wiring test in `useLazyOnVisible.spec.ts` (15), covering first-block selection, single cached import, non-intersection/no-diagram cases, the placeholder → renderer swap, build wiring, and build-output assertions. Verified in the rebuilt output: **0 Mermaid modulepreloads** on every page (was 22), 13 placeholders + 13 description ids on a diagram page; in Chrome a page with its first diagram 3,975 px down fetched **no** Mermaid request until scroll, then loaded `Mermaid.js` / `virtual_mermaid-config` / `flowDiagram-v2` and rendered its SVG; the 11-diagram load-balancing page went 11 placeholders → 11 SVGs after scrolling. Clean rebuild (105.0s); all **1,423 tests** across 99 files pass.
- [x] **Task 4.1.8** — Prefetch next/prev page on hover (VitePress default + custom)
  - **Done (2026-11-23):** Kept VitePress' built-in prefetch explicit via top-level `router: { prefetchLinks: true }` in `.vitepress/config.ts` (it defaults to `true`; IntersectionObserver warms page chunks once links scroll near the viewport). Added `.vitepress/theme/composables/useHoverPrefetch.ts`, initialized in `theme/index.ts`, which delegates `pointerover` + `focusin` on `.VPDocFooter a.pager-link` (prev/next) and prefetches the target page's hashed chunk with `<link rel="prefetch">`. The composable replicates VitePress' client-side `pathToFile()` — `pathname → _joined.md → assets/<name>.md.<hash>.js` resolved through the per-page `window.__VP_HASH_MAP__` — and honors the same constraints as the built-in prefetch: same-origin, non-`_blank`, deduped, skipped entirely on Save-Data/2G, and prod-only. Verified: `npm run build` clean (47.5s); chunk resolution tested against real `__VP_HASH_MAP__` data for 5 routes — all resolved URLs exist in `dist/assets`; preview server serves the pager links and the bundled theme chunk contains the listener.
- [x] **Task 4.1.9** — Font subsetting — self-host Inter with `font-display: swap`
  - **Done (2026-11-23):** Downloaded the Google-hosted Inter variable font as a Latin-subset WOFF2 and committed it at `public/fonts/inter-latin-variable.woff2` (48.256 KB). Added a variable `@font-face` with `font-weight: 100 900`, `font-display: swap`, and an explicit Latin `unicode-range`; replaced the external Roboto/Google Fonts links and references with `Inter`, including the VitePress theme, static roadmap, Mermaid, Math, and critical CSS fallback. Added a preload for `/fonts/inter-latin-variable.woff2` in VitePress `head[]`. Added build-hygiene tests covering the preload, font declaration, WOFF2 signature, and removal of Google Fonts hosts.
- [x] **Task 4.1.10** — HTTP/3 + Brotli on Vercel (verify via `vercel.json`)
  - **Done (2026-11-23):** Added Vercel's `vercel.json` schema and a regression test confirming the deployment config preserves `Vary: Accept-Encoding` and does not pin `Content-Encoding` or invent unsupported HTTP/3/Brotli config keys. Vercel documents automatic Brotli negotiation at its CDN; production `https://souravsdm.vercel.app/` returned `Content-Encoding: br` when requested with `Accept-Encoding: br`. HTTP/3 is edge-platform-managed, not set in `vercel.json`, so its negotiation is not asserted by the local config test.

### 4.2 SEO & Discoverability

- [ ] **Task 4.2.1** — Per-page OG meta tags via `head` frontmatter
- [ ] **Task 4.2.2** — Auto-generated sitemap (`@vitepress/plugin-sitemap`)
- [ ] **Task 4.2.3** — JSON-LD `Article` schema on every page
- [ ] **Task 4.2.4** — RSS feed at `/feed.xml` for changelog
- [ ] **Task 4.2.5** — `robots.txt` with `Disallow: /07-real-world-systems/drafts/`
- [ ] **Task 4.2.6** — Canonical URLs to prevent `/` vs `/README` duplication

### 4.3 Code Architecture

- [ ] **Task 4.3.1** — Extract `getSidebar()` to `theme/utils/sidebar.ts`
- [ ] **Task 4.3.2** — Extract `getDocsNavItems()` similarly
- [ ] **Task 4.3.3** — Add TypeScript types in `theme/types/content.ts`
- [ ] **Task 4.3.4** — Auto-validate frontmatter schema (via `vitepress` plugin hook `extendsMarkdown`)
- [ ] **Task 4.3.5** — Component auto-import via `unplugin-vue-components`
- [ ] **Task 4.3.6** — Add ESLint + `eslint-plugin-vue` to CI
- [ ] **Task 4.3.7** — Add `stylelint` for `custom.css`
- [ ] **Task 4.3.8** — Husky + lint-staged pre-commit hook

### 4.4 Observability

- [ ] **Task 4.4.1** — Vercel Web Analytics enabled
- [ ] **Task 4.4.2** — Vercel Speed Insights enabled
- [ ] **Task 4.4.3** — Custom event tracking (`quiz_passed`, `viz_interacted`) via `navigator.sendBeacon`
- [ ] **Task 4.4.4** — Error reporting (Sentry or self-hosted GlitchTip)
- [ ] **Task 4.4.5** — Build size dashboard (bundle-analyzer as a CI artifact)

**✅ Phase 4 Done When:** Lighthouse Performance = 100; build <60s; bundle <300 KB/route.

---

## 🟣 PHASE 5 — Testing Infrastructure (Week 5) ⚠️ CRITICAL

> **Outcome:** Confidence to refactor. `npm test` is now a real Vitest suite (1334 tests, 91 files) — the remaining gaps are E2E coverage, the CI pipeline, and content-quality gates.

### 5.1 Test Stack Setup

```bash
npm install -D vitest @vue/test-utils @playwright/test happy-dom
npm install -D axe-core @axe-core/playwright @lhci/cli
npm install -D markdownlint-cli markdown-link-check
```

- [x] **Task 5.1.1** — Add `vitest.config.ts` with `happy-dom` env and `tests/components/**` pattern
  - **Done (2026-09-10):** Created `vitest.config.ts` with `happy-dom` env, Vue plugin, `@theme` alias, coverage thresholds (lines/functions/statements 70%, branches 60%), `tests/setup.ts` polyfill file (ResizeObserver, IntersectionObserver, matchMedia), and patterns `tests/**/*.spec.ts` + `tests/**/*.test.ts`.
- [ ] **Task 5.1.2** — Add `playwright.config.ts` with `webServer: 'npm run dev'`
- [x] **Task 5.1.3** — Add `.lighthouserc.json` with performance budget
  - **Done (2026-11-23):** Added three local production-build runs with 100-point performance and accessibility assertions; `npm run lighthouse` verifies the thresholds and stores reports in the ignored `.lighthouseci/` directory. The current performance assertion correctly fails until Task 4.1.1 reaches its target.
- [x] **Task 5.1.4** — Add `.markdownlint.json` aligned with Prettier
  - **Done (2026-11-11):** `.markdownlint.json` + `.markdownlintignore` exist; `lint:md` / `lint:md:fix` scripts added; verified clean across 125 markdown files (see Task 1.4.3).
- [x] **Task 5.1.5** — Update `package.json` scripts:
  - **Done (2026-09-10, updated 2026-11-17):** Replaced placeholder `test` script with full Vitest workflow. Added `test`, `test:watch`, `test:ui`, `test:coverage`, `test:components`, `test:composables`, and `check:all`. `npm test` now reports **1334 tests across 91 spec files** (verified 2026-11-20) and `npm run build` completes cleanly with 0 failures. Devdeps added: `vitest@^2.1.8`, `@vitest/coverage-v8@^2.1.8`, `@vue/test-utils@^2.4.6`, `happy-dom@^15.11.7`.

### 5.2 Unit Tests (Vitest)

- [x] **Task 5.2.1** — `tests/components/Quiz.spec.ts` (11 tests) — answer selection, score, localStorage, catalog loading, a11y
- [x] **Task 5.2.2** — `tests/components/ProgressTracker.spec.ts` (16 tests) — persistence, reset, mobile/desktop viewports, status emission
- [x] **Task 5.2.3** — `tests/components/EstimationCalculator.spec.ts` (22 tests) — math correctness (golden cases), sliders, SVG sparklines, unit formatting
- [x] **Task 5.2.4** — `tests/components/ConceptCard.spec.ts` (19 tests) — slots, props, accessibility attributes, difficulty theme styling
- [x] **Task 5.2.5** — `tests/components/TradeOffTable.spec.ts` (18 tests) — two-column comparison rendering, expandable "Why?" rows, keyboard accessibility
- [x] **Task 5.2.6** — `tests/components/MathFormula.spec.ts` (28 tests) — LaTeX math parsing, tooltip hover/focus, copy-button state machine
- [x] **Task 5.2.7** — `tests/components/DifficultyBadge.spec.ts` (29 tests) — badge rendering, difficulty heuristics, prerequisite tooltips
- [x] **Task 5.2.8** — `tests/components/MermaidBlock.spec.ts` (12 tests) — pan/zoom controls, collapsible `<details>`, a11y text fallback
- [x] **Task 5.2.9** — `tests/components/MermaidToolbar.spec.ts` (19 tests) — copy code button, zoom resets, text description toggle
- [x] **Task 5.2.10** — `tests/components/RelatedConcepts.spec.ts` (24 tests) — chips rendering, frontmatter parsing, popover previews
- [x] **Task 5.2.11** — `tests/components/TimelineStep.spec.ts` (22 tests) — 8-step framework rendering, scroll-spy intersection, active step highlighting
- [x] **Task 5.2.12** — `tests/composables/useProgress.spec.ts` (22 tests) — persistence, hydration, manifest math, SSR safety
- [x] **Task 5.2.13** — `tests/composables/useConceptCard.spec.ts` (27 tests) — tag normalization, difficulty palettes, reactive composable
- [x] **Task 5.2.14** — `tests/composables/useDifficulty.spec.ts` (26 tests) — difficulty heuristics, tooltip composition, frontmatter parsing
- [x] **Task 5.2.15** — `tests/composables/useMermaidEnhance.spec.ts` (36 tests) — brand palette theming, text parsing, description generator
- [x] **Task 5.2.16** — `tests/composables/useRelatedConcepts.spec.ts` (40 tests) — slug resolution, YAML parsing, deduplication, reactive compute
- [x] **Task 5.2.17** — `tests/composables/useTimelineStep.spec.ts` (22 tests) — slugification, scroll-to offset, progress percentage math
- [x] **Task 5.2.18** — `tests/components/ConsistentHashRing.spec.ts` (8 tests) — node add/remove, virtual nodes, key redistribution
- [x] **Task 5.2.19** — `tests/components/RateLimiter.spec.ts` (5 tests) — allow/deny logic across all four algorithms
- [x] **Task 5.2.20** — `tests/components/CacheSim.spec.ts` (5 tests) — LRU/LFU/FIFO eviction order (previously misnamed `LRUCache.spec.ts`)
- [ ] **Task 5.2.21** — `tests/utils/sidebar.spec.ts` — directory traversal, sorting
  - ⚠️ **Blocked (2026-11-20):** requires `getSidebar()` to exist at `.vitepress/theme/utils/sidebar.ts` — currently planned as Task 4.3.1 and **not yet implemented**. There is no `sidebar` util in the theme today, so this test has nothing to exercise. **Do this task after 4.3.1.**
- [x] **Task 5.2.22** — `tests/composables/useQuiz.spec.ts` (28 tests) — question normalization, validation, option shuffling, score math, localStorage persistence
- [ ] **Task 5.2.23** — `tests/composables/useTheme.spec.ts` — dark-mode toggle
  - ⚠️ **Blocked (2026-11-20):** there is **no `useTheme.ts` composable** in `.vitepress/theme/composables/` (verified — 44 composables, none named `useTheme`). VitePress ships its own `useDarkTheme` / `useTheme` from `vitepress`, and this project's dark-mode work lives in `useDarkModeTransition.ts` (transition animation only) and `useReducedMotion.ts`. Either (a) implement a project-level `useTheme.ts` wrapper, or (b) rewrite this task to test VitePress's built-in dark-mode behaviour instead. **This task cannot be completed as written.**
- [x] **Task 5.2.24** — `tests/components/CodePlayground.spec.ts` (26 tests) — live JS runner without eval, output capture, preset loading, copy/format/reset

**Acceptance:** ≥80% line coverage on `components/` and `composables/`.

- **Status:** **Exceeded (94.27% line coverage, 84.29% branch coverage, 1334 unit tests passing across 91 test files — verified 2026-11-20 via `npm run test:coverage`).**

### 5.3 E2E Tests (Playwright)

- [ ] **Task 5.3.1** — `e2e/navigation.spec.ts` — sidebar, prev/next, breadcrumbs
- [ ] **Task 5.3.2** — `e2e/search.spec.ts` — Cmd+K, fuzzy match
- [ ] **Task 5.3.3** — `e2e/quiz.spec.ts` — full flow: answer → submit → score
- [ ] **Task 5.3.4** — `e2e/progress.spec.ts` — mark complete → reload → persisted
- [ ] **Task 5.3.5** — `e2e/darkmode.spec.ts` — toggle persists across reload
- [ ] **Task 5.3.6** — `e2e/responsive.spec.ts` — mobile (375px), tablet (768px), desktop (1280px)
- [ ] **Task 5.3.7** — `e2e/a11y.spec.ts` — `@axe-core/playwright` on every key page
- [ ] **Task 5.3.8** — `e2e/mermaid.spec.ts` — diagrams render, copy button works
- [ ] **Task 5.3.9** — `e2e/build-smoke.spec.ts` — visit all 12 module indexes
- [ ] **Task 5.3.10** — `e2e/visual.spec.ts` — Playwright screenshot diffs of homepage

### 5.4 Content Quality Tests

- [x] **Task 5.4.1** — `scripts/check-links.mjs` — broken internal/markdown links
  - **Done (2026-11-11, re-verified 2026-11-20):** npm script `check:links` added; 965 links checked across 125 markdown files, 0 broken. Unit tests in `tests/scripts/check-links.spec.ts` (20 tests).
- [ ] **Task 5.4.2** — `scripts/check-mermaid.mjs` — render every mermaid block in CI
- [ ] **Task 5.4.3** — `scripts/check-frontmatter.mjs` — every `.md` has `title`, `description`
- [ ] **Task 5.4.4** — `scripts/check-images.mjs` — no broken `<img>` refs
- [ ] **Task 5.4.5** — `scripts/check-spelling.mjs` — cspell or `nodehun`

### 5.5 CI Pipeline (`.github/workflows/ci.yml`)

- [ ] **Task 5.5.1** — `lint` job: ESLint + Prettier check + markdownlint
- [ ] **Task 5.5.2** — `unit` job: Vitest with coverage report (Codecov upload)
- [ ] **Task 5.5.3** — `e2e` job: Playwright on Chromium + Firefox + WebKit
- [ ] **Task 5.5.4** — `links` job: internal link checker
- [ ] **Task 5.5.5** — `lighthouse` job: `lhci autorun` with budget assertions
- [ ] **Task 5.5.6** — `build` job: `npm run build:local`, upload `.vitepress/dist/`
- [ ] **Task 5.5.7** — `deploy` job (only on `sourav` branch): Vercel deploy

**✅ Phase 5 Done When:** CI is green on `main`; no `// TODO` test gaps remain; coverage report published.

---

## ⚪ PHASE 6 — Documentation & DX (Ongoing)

- [ ] **Task 6.1** — Write `CONTRIBUTING.md` addendum for adding new components
  - ⚠️ **Partially satisfied (2026-11-20):** `CONTRIBUTING.md` **already exists** (with a quick-start, contribution table, 7-section content template and content guidelines), but it contains **zero** mentions of components, composables, `data-viz` attributes or the SSR-safety rules. The _component_ addendum is still outstanding — the authoring reference currently lives only in `.vitepress/theme/COMPONENTS.md`.
- [ ] **Task 6.2** — Write `CONTENT-GUIDE.md` — how to write a system-design page that follows the 8-step framework
- [ ] **Task 6.3** — Document quiz JSON schema in `data/quizzes/SCHEMA.md`
- [ ] **Task 6.4** — Add Storybook (or Histoire for Vue 3) at `localhost:6006` for isolated component dev
- [ ] **Task 6.5** — Add `npm run new:component` scaffolder (Plop.js)
- [ ] **Task 6.6** — Add `npm run new:page` scaffolder with template
- [ ] **Task 6.7** — Add `npm run new:quiz` scaffolder
- [ ] **Task 6.8** — Author `ARCHITECTURE.md` — system map of the doc site itself
- [ ] **Task 6.9** — Maintain `CHANGELOG.md` with conventional commits
- [ ] **Task 6.10** — Quarterly content audit: broken links, stale info, new diagram needs

---

## 🏆 High-ROI Next 5 Milestones — What to Build Next

_Refreshed 2026-11-20._ The component library, Mermaid tooling, bundle monitoring and the **1334-test** unit suite are complete; the previous list here was four-fifths stale (the hashing ring, rate limiter, link checker and cache simulator all shipped in Phases 1–2). **93 / 156** sub-tasks are done. The highest ROI remaining steps are:

1. 🎭 **Playwright E2E & A11y Suite** (`playwright.config.ts`, `e2e/`, `@axe-core/playwright`) — browser smoke tests for navigation, Cmd+K search, dark-mode persistence, quiz flow and responsive breakpoints. _No `playwright.config.ts` or `e2e/` directory exists yet (verified 2026-11-20)._
2. 🧪 **CI Pipeline** (`.github/workflows/ci.yml`) — `lint`, `unit` (coverage upload), `e2e`, `links`, `lighthouse`, `build` and `deploy` jobs. _The `.github/workflows/` directory exists but is **empty** (verified 2026-11-20) — no workflow file exists._
3. 🔍 **Lighthouse Performance = 100** (`.lighthouserc.json` + `lhci autorun`) — repeatable local audits are configured and accessibility is 100; performance is currently below target (see Task 4.1.1).
4. 🔗 **Ship the built-but-unembedded components** — three components are built, tested and globally registered but appear in **zero** content pages:
   - `<MermaidBlock>` / `<MermaidToolbar>` — needs the missing `enhanceMermaidBlocks()` transformer (or equivalent markdown-it transformer) so pan/zoom, copy-code, text-view and collapsible diagrams become live, and progressive node highlighting activates. See the §1.2 integration note.
   - `<TimelineStep>` — needs embedding across the **18** `07-real-world-systems/*/README.md` case studies (currently 0). See Task 1.1.8.
   - `<EstimationCalculator>` — needs embedding across the case studies (currently 0). See Task 1.1.6.
5. 🗺️ **SEO & Discoverability** (Phase 4.2) — per-page OG meta, `@vitepress/plugin-sitemap`, JSON-LD `Article` schema, `robots.txt`, canonical URLs and RSS. All six tasks are still open.

_Soon after: Phase 4.3 architecture extraction (sidebar/nav utils, shared types, ESLint/stylelint, Husky — 4.3.1 also unblocks test task 5.2.21) and Phase 5.4 content-quality scripts (`check-mermaid`, `check-frontmatter`, `check-images`, `check-spelling`)._

---

## 📈 Success Metrics (Measure 30/60/90 Days Post-Launch)

| Metric                   | Target       | How to Measure   |
| ------------------------ | ------------ | ---------------- |
| Lighthouse Performance   | 100          | `lhci`           |
| Lighthouse Accessibility | 100          | `lhci`           |
| Time on Site             | 2× current   | Vercel Analytics |
| Pages per Session        | 1.8× current | Vercel Analytics |
| Quiz completion rate     | >60%         | Custom event     |
| Search satisfaction      | >75%         | Search exit rate |
| Bundle size / route      | <300 KB      | CI report        |
| Test coverage            | >80%         | Codecov          |
| Broken links             | 0            | CI link checker  |

---

## 🗂️ File Tree (current, 2026-11-20)

> **Generated from disk on 2026-11-20** — 27 core components · 11 visualizers · 44 composables · 91 spec files.
> Items marked `(planned)` are Phase 4–6 deliverables that do not exist yet. This replaces the older tree, which was stale by ~15 composables and ~6 components.
> **Note:** `.github/workflows/` exists but is **empty** — Task 5.5 is genuinely open. `CONTRIBUTING.md` exists but has **zero** mentions of components — Task 6.1 is only partially satisfied.

```text
sdm/
├── .github/
│   ├── copilot-instructions.md
│   └── workflows/
│       └── ci.yml                       (planned — Task 5.5; workflows/ dir exists but is EMPTY)
├── .vscode/
│   ├── launch.json
│   ├── settings.json
│   └── extensions.json
├── .vitepress/
│   ├── config.ts
│   ├── custom.css
│   ├── cache/
│   ├── dist/
│   └── theme/
│       ├── index.ts
│       ├── HomeContent.vue
│       ├── Roadmap.vue
│       ├── SystemDesignParticles.vue
│       ├── COMPONENTS.md
│       ├── components/                  (27 core)
│       │   ├── AchievementBadge.vue
│       │   ├── CodeCopyButton.vue
│       │   ├── CodePlayground.vue
│       │   ├── ConceptCard.vue
│       │   ├── ContributionHeatmap.vue
│       │   ├── DifficultyBadge.vue
│       │   ├── DifficultyFilter.vue
│       │   ├── EstimationCalculator.vue
│       │   ├── Flashcards.vue
│       │   ├── LeaderboardPanel.vue
│       │   ├── MathFormula.vue
│       │   ├── MermaidBlock.vue
│       │   ├── MermaidToolbar.vue
│       │   ├── PageCompletion.vue
│       │   ├── ProfilePage.vue
│       │   ├── ProgressTracker.vue
│       │   ├── Quiz.vue
│       │   ├── ReadingProgressBar.vue
│       │   ├── ReadingTime.vue
│       │   ├── RelatedConcepts.vue
│       │   ├── SearchSynonyms.vue
│       │   ├── ShortcutsHelp.vue
│       │   ├── StreakBadge.vue
│       │   ├── SuggestEdit.vue
│       │   ├── TimelineStep.vue
│       │   ├── TradeOffTable.vue
│       │   ├── XPBadge.vue
│       │   └── viz/                     (11 visualizers)
│       │       ├── BloomFilter.vue
│       │       ├── CAP.vue
│       │       ├── CDN.vue
│       │       ├── CacheSim.vue
│       │       ├── ConsistentHashRing.vue
│       │       ├── LoadBalancer.vue
│       │       ├── MQ.vue
│       │       ├── Raft.vue
│       │       ├── RateLimiter.vue
│       │       ├── Replication.vue
│       │       └── Sharding.vue
│       ├── composables/                 (44 files)
│       │   ├── useAchievements.ts
│       │   ├── useBloomFilter.ts
│       │   ├── useCAP.ts
│       │   ├── useCDN.ts
│       │   ├── useCacheSim.ts
│       │   ├── useCardTilt.ts
│       │   ├── useCodeCopy.ts
│       │   ├── useColorContrast.ts
│       │   ├── useConceptCard.ts
│       │   ├── useConfetti.ts
│       │   ├── useConsistentHash.ts
│       │   ├── useDarkModeTransition.ts
│       │   ├── useDiagramA11y.ts
│       │   ├── useDifficulty.ts
│       │   ├── useDifficultyFilter.ts
│       │   ├── useFlashcards.ts
│       │   ├── useHeatmap.ts
│       │   ├── useHeroGradient.ts
│       │   ├── useKeyboardShortcuts.ts
│       │   ├── useLeaderboard.ts
│       │   ├── useLoadBalancer.ts
│       │   ├── useMQ.ts
│       │   ├── useMermaidEnhance.ts
│       │   ├── usePageCompletion.ts
│       │   ├── usePrintStyle.ts
│       │   ├── useProfile.ts
│       │   ├── useProgress.ts
│       │   ├── useQuiz.ts
│       │   ├── useRaft.ts
│       │   ├── useRateLimiter.ts
│       │   ├── useReadingTime.ts
│       │   ├── useReducedMotion.ts
│       │   ├── useReducedMotionAudit.ts
│       │   ├── useRelatedConcepts.ts
│       │   ├── useReplication.ts
│       │   ├── useScrollAnimation.ts
│       │   ├── useSearch.ts
│       │   ├── useSharding.ts
│       │   ├── useStreak.ts
│       │   ├── useSuggestEdit.ts
│       │   ├── useTabOrder.ts
│       │   ├── useTimelineStep.ts
│       │   ├── useVizKeyboard.ts
│       │   └── useXp.ts
│       ├── utils/                       (planned — Task 4.3.1–4.3.2)
│       │   ├── sidebar.ts
│       │   └── nav.ts
│       └── types/
│           └── content.ts               (planned — Task 4.3.3)
├── data/
│   ├── flashcards.ts                    (25 curated terms)
│   └── quizzes/
│       ├── index.ts                     (PAGE_QUIZ_MAP resolver)
│       ├── *.json                       (10 curriculum quizzes, 5 questions each)
│       └── SCHEMA.md                    (planned — Task 6.3)
├── tests/                               (91 spec files, 1334 tests)
│   ├── setup.ts
│   ├── build-hygiene.spec.ts
│   ├── components/                      (44 specs)
│   │   ├── AchievementBadge.spec.ts
│   │   ├── AutoQuiz.spec.ts
│   │   ├── BloomFilter.spec.ts
│   │   ├── CAP.spec.ts
│   │   ├── CDN.spec.ts
│   │   ├── CacheSim.spec.ts
│   │   ├── CodeCopyButton.spec.ts
│   │   ├── CodePlayground.spec.ts
│   │   ├── ConceptCard.spec.ts
│   │   ├── ConsistentHashRing.spec.ts
│   │   ├── ContributionHeatmap.spec.ts
│   │   ├── DifficultyBadge.spec.ts
│   │   ├── DifficultyFilter.spec.ts
│   │   ├── EstimationCalculator.spec.ts
│   │   ├── Flashcards.spec.ts
│   │   ├── InteractiveTabOrder.spec.ts
│   │   ├── LeaderboardPanel.spec.ts
│   │   ├── LoadBalancer.spec.ts
│   │   ├── MQ.spec.ts
│   │   ├── MathFormula.spec.ts
│   │   ├── MermaidBlock.spec.ts
│   │   ├── MermaidToolbar.spec.ts
│   │   ├── PageCompletion.spec.ts
│   │   ├── ProfilePage.spec.ts
│   │   ├── ProgressTracker.spec.ts
│   │   ├── Quiz.spec.ts
│   │   ├── QuizConfetti.spec.ts
│   │   ├── Raft.spec.ts
│   │   ├── RateLimiter.spec.ts
│   │   ├── ReadingProgressBar.spec.ts
│   │   ├── ReadingTime.spec.ts
│   │   ├── RelatedConcepts.spec.ts
│   │   ├── Replication.spec.ts
│   │   ├── SearchSynonyms.spec.ts
│   │   ├── Sharding.spec.ts
│   │   ├── ShortcutsHelp.spec.ts
│   │   ├── StreakBadge.spec.ts
│   │   ├── SuggestEdit.spec.ts
│   │   ├── SystemDesignParticles.spec.ts
│   │   ├── TimelineStep.spec.ts
│   │   ├── TradeOffTable.spec.ts
│   │   ├── VizDiagramA11y.spec.ts
│   │   ├── VizKeyboard.spec.ts
│   │   └── XPBadge.spec.ts
│   ├── composables/                     (44 specs)
│   │   ├── useAchievements.spec.ts
│   │   ├── useBloomFilter.spec.ts
│   │   ├── useCAP.spec.ts
│   │   ├── useCDN.spec.ts
│   │   ├── useCacheSim.spec.ts
│   │   ├── useCardTilt.spec.ts
│   │   ├── useCodeCopy.spec.ts
│   │   ├── useColorContrast.spec.ts
│   │   ├── useConceptCard.spec.ts
│   │   ├── useConfetti.spec.ts
│   │   ├── useConsistentHash.spec.ts
│   │   ├── useDarkModeTransition.spec.ts
│   │   ├── useDiagramA11y.spec.ts
│   │   ├── useDifficulty.spec.ts
│   │   ├── useDifficultyFilter.spec.ts
│   │   ├── useFlashcards.spec.ts
│   │   ├── useHeatmap.spec.ts
│   │   ├── useHeroGradient.spec.ts
│   │   ├── useKeyboardShortcuts.spec.ts
│   │   ├── useLeaderboard.spec.ts
│   │   ├── useLoadBalancer.spec.ts
│   │   ├── useMQ.spec.ts
│   │   ├── useMermaidEnhance.spec.ts
│   │   ├── usePageCompletion.spec.ts
│   │   ├── usePrintStyle.spec.ts
│   │   ├── useProfile.spec.ts
│   │   ├── useProgress.spec.ts
│   │   ├── useQuiz.spec.ts
│   │   ├── useRaft.spec.ts
│   │   ├── useRateLimiter.spec.ts
│   │   ├── useReadingTime.spec.ts
│   │   ├── useReducedMotion.spec.ts
│   │   ├── useReducedMotionAudit.spec.ts
│   │   ├── useRelatedConcepts.spec.ts
│   │   ├── useReplication.spec.ts
│   │   ├── useScrollAnimation.spec.ts
│   │   ├── useSearch.spec.ts
│   │   ├── useSharding.spec.ts
│   │   ├── useStreak.spec.ts
│   │   ├── useSuggestEdit.spec.ts
│   │   ├── useTabOrder.spec.ts
│   │   ├── useTimelineStep.spec.ts
│   │   ├── useVizKeyboard.spec.ts
│   │   └── useXp.spec.ts
│   └── scripts/
│       ├── check-links.spec.ts
│       └── check-bundle-size.spec.ts
├── e2e/                                 (planned — Phase 5.3)
├── scripts/
│   ├── check-links.mjs                  ✓
│   ├── check-bundle-size.mjs            ✓
│   ├── inject-related.mjs               ✓
│   ├── inject-difficulty.mjs            ✓
│   ├── check-mermaid.mjs                (planned)
│   ├── check-frontmatter.mjs            (planned)
│   ├── check-images.mjs                 (planned)
│   └── check-spelling.mjs               (planned)
├── 01-foundations/ ... 12-interview-prep/
├── 07-real-world-systems/               (18 case studies)
├── vercel.json
├── vitest.config.ts                     ✓
├── playwright.config.ts                 (planned — Task 5.1.2)
├── .lighthouserc.json                   (planned — Task 5.1.3)
├── .markdownlint.json / .markdownlintignore  ✓
├── CONTRIBUTING.md                      ✓ exists — Task 6.1 component addendum still missing
├── CODE_OF_CONDUCT.md
├── CLAUDE.md
├── profile.md                           ✓ Phase 3.2.4 route
├── roadmap.md
├── index.md
├── README.md
├── optimization-guide.md                (original 64-task plan)
├── optimization-implementation-plan.md
└── OPTIMIZATION-TASKS.md                ← (this file)
```

## 📚 References & Inspiration

- **Patterns:** Stripe Docs (interactive diagrams), Vercel Docs (clean animations), Three.js docs (interactive demos)
- **System design interactivity:** educative.io, systemdesign. One, highscalability.com
- **Vue 3 component patterns:** vueuse.org, headlessui.com
- **Testing:** vitest.dev, playwright.dev, axe-core

---

## ✍️ Notes for Learners & Contributors

> **For learners:** Bookmark `/profile` to track your progress. Use the **quiz** at the end of each page — it cements the mental model.
>
> **For contributors:** Every new page must include `<DifficultyBadge>`, `<Quiz>` (≥3 questions), and at least one diagram or viz. Run `npm run check:all` before opening a PR (there is no `test:all` script).
>
> **For maintainers:** Review Phase 5 progress monthly. If any test suite has <80% coverage, prioritize it before adding new features.

---

## 🔍 How to Re-Verify These Numbers

> Every count in this document is reproducible from the repo. Run these four commands and compare against the status block at the top.

```bash
npm test                 # → 91 spec files, 1334 tests passing
npm run test:coverage    # → 94.27% lines / 84.29% branches / 88.02% functions
npm run check:bundle     # → JS ≤300 KB raw, CSS ≤100 KB gzip, lazy chunks ≤2000 KB
npm run check:links      # → 965 links across 125 markdown files, 0 broken
```

**Task and completion counts** are derived directly from the `- [x]` / `- [ ]` checkboxes in this file — not from any hand-maintained total. To re-derive them:

```bash
node -e "
const fs=require('fs');
const lines=fs.readFileSync('OPTIMIZATION-TASKS.md','utf8').split(/\r?\n/);
let d=0,o=0;
for(const l of lines){ const m=l.match(/^\s*-\s*\[( |x|X)\]/); if(m) (m[1]===' ')?o++:d++; }
console.log({done:d, open:o, total:d+o});
"
```

> ⚠️ **Keep this file honest.** The most common failure mode in this document is a `Done` note claiming _"verified in real Chrome"_ without a committed artifact. When a task's acceptance criterion involves **embedding** a component in Markdown, grep for it and record the actual hit count in the note — don't assume the component shipped because it was registered.

---

**Total Tasks:** 156 tracked sub-tasks across 6 phases (**93 completed, 63 upcoming** — re-counted from the checkboxes 2026-11-20)
**Test Suite:** 1334 unit tests passing across 91 test files (94.27% line coverage, 84.29% branch coverage — verified 2026-11-20)
**Estimated Effort Remaining:** 4–5 weeks (1 developer) — Phase 4 (28 open), E2E/CI (25 open) and Phase 6 (10 open) are still open
**Last Updated:** 2026-11-20
