---
# Internal optimization guide — not part of the learning content index.
search: false
---

# 🚀 SDM Optimization — Your Complete Guide

## 📍 Where You Are Right Now

**Project:** System Design Mastery — VitePress 1.6 + Vue 3 + Mermaid.js + TypeScript

**Current State (from code review):**

- ✅ VitePress site is running with content in 12 modules (01–12)
- ✅ `HomeContent.vue`, `Roadmap.vue`, `SystemDesignParticles.vue` already exist
- ✅ `custom.css` has a design system
- ✅ `mermaid` + `vitepress-plugin-mermaid` already installed
- ✅ `markdown-it-mathjax3` in devDeps
- ❌ **NO** component library yet (`/.vitepress/theme/components/` doesn't exist)
- ❌ **NO** test setup (`npm test` is still a placeholder echo)
- ❌ **NO** composables folder
- ❌ **NO** interactive visualizers

**Total Gap: 64 tasks across 6 phases.**

---

## 🗺️ Execution Roadmap — Phase by Phase

### 🔴 PHASE 1 — Quick Wins (Start Here, Week 1)

> **Highest ROI. Sets the foundation. Do this first.**

#### Step 1 — Scaffold the folder structure first

```bash
mkdir .vitepress/theme/components
mkdir .vitepress/theme/components/viz
mkdir .vitepress/theme/composables
mkdir .vitepress/theme/utils
mkdir .vitepress/theme/types
mkdir data/quizzes
mkdir tests/components
mkdir tests/composables
mkdir tests/utils
mkdir e2e
mkdir scripts
```

#### Step 2 — Build the 10 Core Components (Priority Order)

| #   | Component                | File                                  | Why First                                      |
| --- | ------------------------ | ------------------------------------- | ---------------------------------------------- |
| 1   | `<Quiz>`                 | `components/Quiz.vue`                 | Used in 10+ quizzes — everything depends on it |
| 2   | `<EstimationCalculator>` | `components/EstimationCalculator.vue` | Highest wow factor, unique                     |
| 3   | `<ConceptCard>`          | `components/ConceptCard.vue`          | Used on homepage + foundations                 |
| 4   | `<ProgressTracker>`      | `components/ProgressTracker.vue`      | Drives engagement loop                         |
| 5   | `<DifficultyBadge>`      | `components/DifficultyBadge.vue`      | Simple — 30 min                                |
| 6   | `<TradeOffTable>`        | `components/TradeOffTable.vue`        | Replaces 5+ plain tables                       |
| 7   | `<TimelineStep>`         | `components/TimelineStep.vue`         | Used in all 7 case studies                     |
| 8   | `<RelatedConcepts>`      | `components/RelatedConcepts.vue`      | Links pages together                           |
| 9   | `<MathFormula>`          | `components/MathFormula.vue`          | LaTeX already installed                        |
| 10  | `<CodePlayground>`       | `components/CodePlayground.vue`       | Complex — do last                              |

#### Step 3 — Write the composables

- `composables/useProgress.ts` — localStorage progress tracking
- `composables/useQuiz.ts` — score/shuffle logic
- `composables/useReducedMotion.ts` — `window.matchMedia('prefers-reduced-motion')`

#### Step 4 — Register all components globally in `index.ts`

```ts
// .vitepress/theme/index.ts
import Quiz from "./components/Quiz.vue";
import ConceptCard from "./components/ConceptCard.vue";
// etc...

export default {
  ...DefaultTheme,
  enhanceApp({ app }) {
    app.component("Quiz", Quiz);
    app.component("ConceptCard", ConceptCard);
    // register all components
  },
};
```

#### Step 5 — Mermaid enhancements (Tasks 1.2.x)

- Customize `mermaid.initialize()` in `index.ts` (brand colors, `curve: 'basis'`)
- Add pan & zoom wrapper using `svg-pan-zoom`
- Add "Copy code" button to every mermaid block

**Phase 1 Gate:** All 10 components work, no SSR warnings, Lighthouse ≥90.

---

### 🟡 PHASE 2 — Animations & Interactivity (Week 2)

> **Install `@vueuse/motion` first, then tackle vizzes.**

```bash
npm install @vueuse/motion canvas-confetti
```

#### Priority order within Phase 2:

1. **Scroll animations** (Tasks 2.1.x) — CSS-only where possible, no extra bundle cost
2. **Top 3 Interactive Visualizers first** (highest learning impact):
   - `ConsistentHashRing.vue` — iconic concept
   - `RateLimiter.vue` — 4 algorithms, sliders
   - `CacheSim.vue` — LRU/LFU step-through
3. Then remaining visualizers (CAP, Raft, Bloom Filter, etc.)
4. Page polish — confetti, 3D tilt, cursor gradient

> [!IMPORTANT]
> Every visualizer MUST have `prefers-reduced-motion` fallback and keyboard controls — or it won't pass Phase 3 accessibility gate.

---

### 🟢 PHASE 3 — Learning Effectiveness (Week 3)

> **After vizzes exist, wire in the learning loop.**

**Key items to prioritize:**

- `Mark as complete` checkbox — 1 hour of work, big psychological impact
- Reading-time estimator — `words / 200wpm`, 30-min task
- Spaced repetition cards (`ts-fsrs`) — install the library first:
  ```bash
  npm install ts-fsrs
  ```
- XP system + streak counter — tie into `useProgress.ts`
- Achievement badges — define 5, store in localStorage

---

### 🔵 PHASE 4 — Architecture & Performance (Week 4)

> **Run these in parallel with content work — they're mostly config.**

**Quickest wins:**

```bash
# Install all at once
npm install -D @vitepress/plugin-sitemap unplugin-vue-components
npm install -D eslint eslint-plugin-vue stylelint
npm install -D husky lint-staged
```

- SEO: add `@vitepress/plugin-sitemap` (30 min)
- OG meta tags via frontmatter `head` field
- Code-split heavy components with dynamic `import()`
- Self-host Inter font with `font-display: swap`

---

### 🟣 PHASE 5 — Testing (Week 5 — But Start the Skeleton in Week 1)

> [!CAUTION]
> The `npm test` script is currently a **placeholder that exits with code 1**. This is the biggest gap. Start the skeleton NOW even if you only write 3 tests.

**Install everything in one go:**

```bash
npm install -D vitest @vue/test-utils @playwright/test happy-dom
npm install -D axe-core @axe-core/playwright @lhci/cli
npm install -D markdownlint-cli markdown-link-check
```

**Minimum viable test skeleton (do in Week 1):**

1. `vitest.config.ts` — 30 min
2. `playwright.config.ts` — 30 min
3. 3 unit tests for Quiz component
4. 2 E2E tests for navigation + dark mode

Then grow coverage to ≥80% across all 11 unit test files.

---

### ⚪ PHASE 6 — DX & Documentation (Ongoing)

- Write `CONTENT-GUIDE.md` and `ARCHITECTURE.md`
- Add Storybook/Histoire for component isolation
- Add `npm run new:component` scaffolder (Plop.js)

---

## ⚡ Recommended "First 5" This Week

If you only have this week, do these in order:

| #   | Task                                   | Effort | Impact |
| --- | -------------------------------------- | ------ | ------ |
| 1   | `<Quiz>` component + 10 quiz entries   | ~4h    | 🔥🔥🔥 |
| 2   | `<EstimationCalculator>` with Chart.js | ~6h    | 🔥🔥🔥 |
| 3   | Vitest + Playwright skeleton (5 tests) | ~3h    | 🔥🔥   |
| 4   | Consistent Hashing Ring visualizer     | ~5h    | 🔥🔥🔥 |
| 5   | Mermaid pan/zoom + copy button         | ~2h    | 🔥🔥   |

---

## 🤝 How to Work With Me on This

Tell me which phase/task to start, and I will:

1. **Generate the full component code** (SSR-safe, typed, accessible)
2. **Write the unit tests** alongside it
3. **Update `index.ts`** to register it globally
4. **Drop usage examples** into the relevant markdown pages

> **Suggested first command:** "Build `<Quiz>` component with `useQuiz` composable and 3 unit tests"

---

## 📊 Current Package.json Gaps

These devDependencies need to be added:

```json
"@vueuse/motion": "latest",
"canvas-confetti": "latest",
"ts-fsrs": "latest",
"chart.js": "^4",
"vitest": "^2",
"@vue/test-utils": "^2",
"@playwright/test": "^1",
"happy-dom": "latest",
"axe-core": "^4",
"@axe-core/playwright": "^4",
"@lhci/cli": "^0.14",
"markdownlint-cli": "^0.44",
"unplugin-vue-components": "latest",
"svg-pan-zoom": "^3"
```
