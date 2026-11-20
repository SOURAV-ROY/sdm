---
# Internal implementation plan — not part of the learning content index.
search: false
---

# 🚀 SDM Full Optimization — Implementation Plan

## Overview

Transform the VitePress SDM site from a static doc site into a **highly interactive, animated, and gamified** learning platform. All 64 tasks across 6 phases will be implemented in execution order.

**Stack:** VitePress 1.6 · Vue 3 · TypeScript · Mermaid.js · Vercel  
**Existing:** `HomeContent.vue`, `Roadmap.vue`, `SystemDesignParticles.vue`, `custom.css`, `config.ts`  
**Brand colors:** Emerald palette (`#047857` → `#10b981` → `#34d399`)

---

## Execution Order (Dependency-aware)

```
Phase 1 (Foundation) → Phase 5-skeleton (Tests) → Phase 2 (Vizzes)
→ Phase 3 (Learning Loop) → Phase 4 (Perf/SEO) → Phase 5-full → Phase 6
```

> [!IMPORTANT]
> Test skeleton (Phase 5.1) is installed in Phase 1 so components can be tested as they're built. The full test suite is completed after all features are in place.

---

## Phase 1 — Component Library + Mermaid Enhancements

### New Dependencies to Install

```bash
npm install @vueuse/motion canvas-confetti chart.js
npm install -D vitest @vue/test-utils @playwright/test happy-dom
npm install -D axe-core @axe-core/playwright @lhci/cli
npm install -D markdownlint-cli svg-pan-zoom
```

---

### Composables (must exist before components)

#### [NEW] `.vitepress/theme/composables/useProgress.ts`

- Reads/writes `localStorage` key `sdm:progress`
- Tracks: completed pages, XP, streak, badges, last-visit date
- Exports: `markComplete`, `resetProgress`, `getProgress`, `addXP`, `checkStreak`

#### [NEW] `.vitepress/theme/composables/useQuiz.ts`

- Manages quiz state: answers, score, shuffle, `localStorage` persistence
- Exports: `submitAnswer`, `getScore`, `resetQuiz`, `shuffleOptions`

#### [NEW] `.vitepress/theme/composables/useReducedMotion.ts`

- Wraps `window.matchMedia('prefers-reduced-motion: reduce')`
- Reactive ref updated on system change
- SSR-safe (returns `false` on server)

---

### Components (built in dependency order)

#### [NEW] `.vitepress/theme/components/DifficultyBadge.vue`

- Props: `level: 'beginner' | 'intermediate' | 'advanced'`
- Color: green/amber/red chip with tooltip
- `<ClientOnly>` not needed — pure CSS

#### [NEW] `.vitepress/theme/components/ConceptCard.vue`

- Glassmorphism card, gradient border, hover lift animation
- Props: `title`, `icon`, `difficulty`, `tags: string[]`
- Slots: `default`, `footer`
- Dark/light variants from CSS vars

#### [NEW] `.vitepress/theme/components/TradeOffTable.vue`

- Two-column comparison table
- Expandable "Why?" rows with `aria-expanded`
- Keyboard navigable (Enter/Space to toggle)

#### [NEW] `.vitepress/theme/components/MathFormula.vue`

- LaTeX rendered via `markdown-it-mathjax3` (already installed)
- Hover tooltip with plain-English explanation
- "Copy LaTeX" button

#### [NEW] `.vitepress/theme/components/Quiz.vue`

- Multi-choice / true-false / multi-select modes
- Shuffles options on mount (via `useQuiz`)
- Shows explanation on submit
- Confetti on perfect score (via `canvas-confetti`)
- XP award on pass

#### [NEW] `.vitepress/theme/components/EstimationCalculator.vue`

- Inputs: DAU, req/day, avg payload, peak multiplier, replication factor
- Live outputs: QPS, storage/day, storage/5y, bandwidth, servers
- SVG sparkline charts (no external lib needed)
- Supports Twitter/Uber/Dropbox presets

#### [NEW] `.vitepress/theme/components/ProgressTracker.vue`

- Sticky bottom-right widget (floating)
- Reads `sdm:progress` from `useProgress`
- Shows: % complete per module + global %, XP bar, streak
- "Reset progress" action

#### [NEW] `.vitepress/theme/components/TimelineStep.vue`

- 8-step system design framework
- Animated progress dots, clickable scroll-to
- Props: `currentStep: number`, `steps: string[]`

#### [NEW] `.vitepress/theme/components/RelatedConcepts.vue`

- Reads `related: [...]` frontmatter
- 3–6 chip links with hover preview tooltip
- Auto-resolves from VitePress `useData()`

#### [NEW] `.vitepress/theme/components/CodePlayground.vue`

- Editable textarea + "Run" button + output panel
- Safe eval using `Function()` in try/catch
- Reset / Format / Copy buttons
- `<ClientOnly>` wrapped

---

### Interactive Visualizers (`viz/` folder)

#### [NEW] `.vitepress/theme/components/viz/ConsistentHashRing.vue`

- SVG canvas ring with animated node placement
- Add/remove nodes button, key redistribution shown
- Virtual nodes (v-nodes) toggle

#### [NEW] `.vitepress/theme/components/viz/LoadBalancer.vue`

- Algorithm picker: round-robin | least-connections | IP-hash | weighted
- Animated request packets flowing to servers
- Request counter per server

#### [NEW] `.vitepress/theme/components/viz/RateLimiter.vue`

- 4 algorithms: Token Bucket / Leaky Bucket / Fixed Window / Sliding Window
- Sliders: capacity, refill rate, burst
- Live "allowed ✅ / denied ❌" callout stream

#### [NEW] `.vitepress/theme/components/viz/CacheSim.vue`

- LRU and LFU modes
- Step-through get/set with visual eviction highlight
- Size slider, hit-rate meter

#### [NEW] `.vitepress/theme/components/viz/Replication.vue`

- Sync vs async, leader-follower, multi-leader modes
- Animated write propagation timeline
- "Failover" button triggers promotion animation

#### [NEW] `.vitepress/theme/components/viz/MQ.vue`

- Producers, consumers, partitions, offsets
- Replay messages, dead-letter queue demo

#### [NEW] `.vitepress/theme/components/viz/CAP.vue`

- Triangle with draggable sliders on each axis
- Real-world DBs light up based on selection (MongoDB, Cassandra, etc.)

#### [NEW] `.vitepress/theme/components/viz/Raft.vue`

- Play/pause/step buttons
- Role labels (Leader/Follower/Candidate), term numbers
- Heartbeat and vote animations

#### [NEW] `.vitepress/theme/components/viz/CDN.vue`

- World map SVG with PoP locations
- Click a region → nearest PoP highlights, latency shown

#### [NEW] `.vitepress/theme/components/viz/Sharding.vue`

- Add shards, see hash-slot rebalancing animation
- Key distribution bar chart

#### [NEW] `.vitepress/theme/components/viz/BloomFilter.vue`

- Add items, hash them to bits array
- Query items, show false-positive probability meter
- Side-by-side Count-Min Sketch comparison toggle

---

### Mermaid Enhancements

#### [MODIFY] `.vitepress/theme/index.ts`

- Register all new components globally via `enhanceApp`
- Add Mermaid custom theme colors from brand palette
- Add pan/zoom wrapper injection after Mermaid renders
- Add "Copy code" button injector via `MutationObserver`
- Add reading progress bar injection
- Add scroll-animation observer

#### [MODIFY] `.vitepress/config.ts`

- Populate `mermaid: {}` block with brand theme config
- Add `@vitepress/plugin-sitemap` (Phase 4 SEO)

---

### Phase 1 Utility Files

#### [NEW] `.vitepress/theme/utils/sidebar.ts`

- Extract `getSidebar()` from `config.ts` into typed util

#### [NEW] `.vitepress/theme/utils/nav.ts`

- Extract `getDocsNavItems()` similarly

#### [NEW] `.vitepress/theme/types/content.ts`

- TypeScript interfaces: `QuizQuestion`, `ConceptMeta`, `ProgressState`, `Badge`, `Achievement`

#### [NEW] `.vitepress/theme/COMPONENTS.md`

- Usage docs for all components

---

### VS Code Ergonomics

#### [NEW] `.vscode/launch.json` — Vue component debugger

#### [MODIFY] `.vscode/settings.json` — Mermaid + MDX file associations

---

## Phase 2 — Scroll Animations & Polish

#### [MODIFY] `.vitepress/theme/custom.css`

- Add animation classes: `fade-in-up`, `stagger-reveal`, `number-counter`
- Add reading progress bar CSS
- Add 3D tilt card CSS
- Add confetti styles
- Add `prefers-reduced-motion` override block
- Add cursor-gradient hero CSS

#### [MODIFY] `.vitepress/theme/index.ts`

- Add `IntersectionObserver` for heading fade-ins
- Add number counter animation for homepage stats
- Add `prefers-reduced-motion` listener

---

## Phase 3 — Learning Effectiveness

#### [NEW] `data/quizzes/foundations.json`

#### [NEW] `data/quizzes/scalability.json`

#### [NEW] `data/quizzes/databases.json`

#### [NEW] `data/quizzes/caching.json`

#### [NEW] `data/quizzes/messaging.json`

- Each file: 10+ questions in JSON quiz schema
- Format: `{ id, question, options, correct, explanation, difficulty }`

#### [NEW] `.vitepress/theme/composables/useGamification.ts`

- XP system: 10 XP/page, 25 XP/quiz pass, 50 XP/viz interaction
- Streak counter (daily visit tracking)
- Badge unlock logic (5 achievement types)

#### [MODIFY] `.vitepress/theme/components/ProgressTracker.vue`

- Add XP bar, streak display, badge showcase

---

## Phase 4 — Performance & SEO

#### [MODIFY] `package.json`

- Add all test scripts
- Add lint scripts
- Add `new:component`, `new:page`, `new:quiz` scaffolders

#### [NEW] `vercel.json` (partial update)

- Confirm HTTP/3 + Brotli config is in place

#### [NEW] `public/robots.txt`

#### [NEW] `.lighthouserc.json`

#### [NEW] `.markdownlint.json`

---

## Phase 5 — Full Test Suite

#### [NEW] `vitest.config.ts`

#### [NEW] `playwright.config.ts`

**Unit tests (Vitest):**

- `tests/components/Quiz.spec.ts`
- `tests/components/ProgressTracker.spec.ts`
- `tests/components/EstimationCalculator.spec.ts`
- `tests/components/ConceptCard.spec.ts`
- `tests/composables/useProgress.spec.ts`
- `tests/composables/useQuiz.spec.ts`

**E2E tests (Playwright):**

- `e2e/navigation.spec.ts`
- `e2e/quiz.spec.ts`
- `e2e/darkmode.spec.ts`
- `e2e/responsive.spec.ts`
- `e2e/a11y.spec.ts`

**Content quality scripts:**

- `scripts/check-links.mjs`
- `scripts/check-frontmatter.mjs`
- `scripts/check-mermaid.mjs`

---

## Phase 6 — DX & Documentation

#### [NEW] `CONTENT-GUIDE.md`

#### [NEW] `ARCHITECTURE.md`

#### [NEW] `data/quizzes/SCHEMA.md`

#### [MODIFY] `CONTRIBUTING.md`

#### [NEW] `CHANGELOG.md`

---

## Verification Plan

### Automated

```bash
npm run dev          # Site loads, no SSR errors
npm run build:local  # Build completes <60s
npm test             # Vitest passes
npm run test:e2e     # Playwright E2E green
npm run test:links   # No broken links
```

### Manual

- All 10 components render correctly in `/01-foundations/README.md`
- Progress tracker persists across page reload
- Quiz scores save to localStorage
- Mermaid diagrams have copy + pan/zoom
- Dark mode toggle animates smoothly
- Lighthouse ≥90 on home page
