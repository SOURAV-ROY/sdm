# VitePress Interactive Component Catalog

> **System Design Mastery** custom Vue 3 components, composables, and authoring guidelines.

All components listed here are **globally registered** in [`.vitepress/theme/index.ts`](./index.ts). Content authors can drop them directly into any Markdown (`.md`) file across the repository without `import` statements or setup scripts.

---

## 📋 Architectural Principles

1. **SSR Safety**: All components guard browser-only APIs (`window`, `document`, `localStorage`, `IntersectionObserver`, `navigator.clipboard`) behind `typeof window !== 'undefined'`, Vue lifecycle hooks (`onMounted`), or `<ClientOnly>`. Server-side rendering during `vitepress build` produces zero hydration mismatches.
2. **Zero Bloat**: Interactive components rely on lightweight composables, pure CSS animations, and native Web APIs instead of heavy third-party runtimes.
3. **Accessibility (WAI-ARIA)**: Components ship with semantic roles (`role="region"`, `role="toolbar"`, `role="radiogroup"`), keyboard navigation (Tab, Enter, Space, arrow keys), `aria-expanded`, `aria-controls`, and `aria-live` feedback.
4. **Motion Preferences**: All animations adhere to the user's operating system preferences via `@media (prefers-reduced-motion: reduce)`.
5. **Mobile & Responsive**: Components collapse fluidly on smaller viewports with touch gesture support.

---

## 🗂️ Component Matrix

| Component                                         | Composable                                                           | Unit Test Spec                                                   | Primary Role                                                                       |
| :------------------------------------------------ | :------------------------------------------------------------------- | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| [`<ConceptCard>`](#conceptcard)                   | [`useConceptCard.ts`](./composables/useConceptCard.ts)               | `ConceptCard.spec.ts`                                            | Glassmorphic card for key concepts, architecture pillars, and design patterns      |
| [`<TradeOffTable>`](#tradeofftable)               | —                                                                    | `TradeOffTable.spec.ts`                                          | Two-column decision comparison with expandable "Why?" reasoning                    |
| [`<MathFormula>`](#mathformula)                   | —                                                                    | `MathFormula.spec.ts`                                            | Zero-dependency inline/block LaTeX renderer with plain-English tooltips & copy     |
| [`<EstimationCalculator>`](#estimationcalculator) | —                                                                    | `EstimationCalculator.spec.ts`                                   | Interactive capacity planning calculator for QPS, bandwidth, and storage           |
| [`<Quiz>`](#quiz)                                 | [`useQuiz.ts`](./composables/useQuiz.ts)                             | `Quiz.spec.ts`                                                   | Single/multi/boolean questions with score history and explanations                 |
| [`<CodePlayground>`](#codeplayground)             | —                                                                    | `CodePlayground.spec.ts`                                         | In-browser JavaScript sandbox with console logging and algorithms presets          |
| [`<ProgressTracker>`](#progresstracker)           | [`useProgress.ts`](./composables/useProgress.ts)                     | `ProgressTracker.spec.ts`                                        | Floating bottom-right progress ring and module completion drawer                   |
| [`<TimelineStep>`](#timelinestep)                 | [`useTimelineStep.ts`](./composables/useTimelineStep.ts)             | `TimelineStep.spec.ts`                                           | 8-step interview framework stepper with scroll-spy navigation                      |
| [`<RelatedConcepts>`](#relatedconcepts)           | [`useRelatedConcepts.ts`](./composables/useRelatedConcepts.ts)       | `RelatedConcepts.spec.ts`                                        | Cross-module navigation chip strip with hover preview cards                        |
| [`<DifficultyBadge>`](#difficultybadge)           | [`useDifficulty.ts`](./composables/useDifficulty.ts)                 | `DifficultyBadge.spec.ts`                                        | Color-coded chips (`beginner`, `intermediate`, `advanced`) with tooltips           |
| [`<MermaidBlock>`](#mermaidblock)                 | [`useMermaidEnhance.ts`](./composables/useMermaidEnhance.ts)         | `MermaidBlock.spec.ts`                                           | Pan & zoom, raw code copying, and accessible plain-text view for Mermaid diagrams  |
| [`<MermaidToolbar>`](#mermaidtoolbar)             | —                                                                    | `MermaidToolbar.spec.ts`                                         | Action bar hosting zoom percentage, copy trigger, and text fallback switch         |
| — (all 11 vizzes)                                 | [`useVizKeyboard.ts`](./composables/useVizKeyboard.ts)               | `useVizKeyboard.spec.ts`, `VizKeyboard.spec.ts`                  | Keyboard-equivalent controls, roving arrow keys, and an a11y audit                 |
| — (all animated sources)                          | [`useReducedMotionAudit.ts`](./composables/useReducedMotionAudit.ts) | `useReducedMotionAudit.spec.ts`, `SystemDesignParticles.spec.ts` | Source audit proving every animation has a reduced-motion fallback                 |
| — (all colour pairs)                              | [`useColorContrast.ts`](./composables/useColorContrast.ts)           | `useColorContrast.spec.ts`                                       | WCAG AA contrast maths, per-component pair audit, hardcoded-colour guard           |
| — (all diagrams)                                  | [`useDiagramA11y.ts`](./composables/useDiagramA11y.ts)               | `useDiagramA11y.spec.ts`, `VizDiagramA11y.spec.ts`               | Accessible names + `aria-describedby` hidden descriptions for every diagram        |
| — (all interactive pages)                         | [`useTabOrder.ts`](./composables/useTabOrder.ts)                     | `useTabOrder.spec.ts`, `InteractiveTabOrder.spec.ts`             | DOM-order tab audit, no positive tabindex, visible focus rings                     |
| — (heavy components)                              | [`useLazyOnVisible.ts`](./composables/useLazyOnVisible.ts)           | `useLazyOnVisible.spec.ts`                                       | Viewport-gated dynamic `import()` for the 11 visualizers and Mermaid               |
| `<OfflineReady>`                                  | [`useServiceWorker.ts`](./composables/useServiceWorker.ts)           | `OfflineReady.spec.ts`, `useServiceWorker.spec.ts`               | Workbox service-worker registration + offline/update status announcements          |
| [`<CAP>`](#cap)                                   | [`useCAP.ts`](./composables/useCAP.ts)                               | `CAP.spec.ts`                                                    | Interactive CAP/PACELC triangle, database taxonomy matching, and partition split   |
| [`<Raft>`](#raft)                                 | [`useRaft.ts`](./composables/useRaft.ts)                             | `Raft.spec.ts`                                                   | Distributed consensus step-through, term counters, leader elections & quorum logs  |
| [`<CDN>`](#cdn)                                   | [`useCDN.ts`](./composables/useCDN.ts)                               | `CDN.spec.ts`                                                    | World map Anycast edge routing, nearest PoP calculation, cache hit/miss latency    |
| [`<Sharding>`](#sharding)                         | [`useSharding.ts`](./composables/useSharding.ts)                     | `Sharding.spec.ts`                                               | 1024 hash-slot partitioning, scale-up/scale-down rebalancing, hotspot skew tester  |
| [`<BloomFilter>`](#bloomfilter)                   | [`useBloomFilter.ts`](./composables/useBloomFilter.ts)               | `BloomFilter.spec.ts`                                            | Bit array simulator, FP probability meter, and Count-Min Sketch frequency compare  |
| [`<PageCompletion>`](#pagecompletion)             | [`usePageCompletion.ts`](./composables/usePageCompletion.ts)         | `PageCompletion.spec.ts`                                         | End-of-page completion checkbox and auto-generated 5-question knowledge checks     |
| [`<Flashcards>`](#flashcards)                     | [`useFlashcards.ts`](./composables/useFlashcards.ts)                 | `Flashcards.spec.ts`                                             | 3D flip spaced-repetition flashcards using FSRS algorithm with daily review goal   |
| [`<ReadingTime>`](#readingtime)                   | [`useReadingTime.ts`](./composables/useReadingTime.ts)               | `ReadingTime.spec.ts`                                            | Top-of-page reading-time estimator pill based on words / 200wpm                    |
| [`<DifficultyFilter>`](#difficultyfilter)         | [`useDifficultyFilter.ts`](./composables/useDifficultyFilter.ts)     | `DifficultyFilter.spec.ts`                                       | Sidebar difficulty toggle (All, Beginner, Intermediate, Advanced) with item filter |
| [`<SearchSynonyms>`](#searchsynonyms)             | [`useSearch.ts`](./composables/useSearch.ts)                         | `SearchSynonyms.spec.ts`                                         | Sidebar search-tips panel with synonym groups and query highlighting               |
| [`<CodeCopyButton>`](#codecopybutton)             | [`useCodeCopy.ts`](./composables/useCodeCopy.ts)                     | `CodeCopyButton.spec.ts`                                         | Accessible copy button injected into js/ts/py/go code blocks with live status      |
| [`<SuggestEdit>`](#suggestedit)                   | [`useSuggestEdit.ts`](./composables/useSuggestEdit.ts)               | `SuggestEdit.spec.ts`                                            | Footer link that deep-links to the page source on GitHub for quick edits           |
| [`<ShortcutsHelp>`](#shortcutshelp)               | [`useKeyboardShortcuts.ts`](./composables/useKeyboardShortcuts.ts)   | `ShortcutsHelp.spec.ts`                                          | Global g-h/g-s/? keyboard shortcuts with an accessible help dialog                 |
| [`<XPBadge>`](#xpbadge)                           | [`useXp.ts`](./composables/useXp.ts)                                 | `XPBadge.spec.ts`                                                | Opt-in XP badge: 10/page, 25/quiz pass, 50/viz; once per item, local-only          |
| [`<StreakBadge>`](#streakbadge)                   | [`useStreak.ts`](./composables/useStreak.ts)                         | `StreakBadge.spec.ts`                                            | Opt-in daily-visit streak badge with best tracking; resets after a missed day      |
| [`<AchievementBadge>`](#achievementbadge)         | [`useAchievements.ts`](./composables/useAchievements.ts)             | `AchievementBadge.spec.ts`                                       | Opt-in achievement panel: 5 badges derived from XP, quizzes, progress, vizzes      |
| [`<ProfilePage>`](#profilepage)                   | [`useProfile.ts`](./composables/useProfile.ts)                       | `ProfilePage.spec.ts`                                            | Local-only /profile page: XP, badges, recent activity, JSON export                 |
| [`<ContributionHeatmap>`](#contributionheatmap)   | [`useHeatmap.ts`](./composables/useHeatmap.ts)                       | `ContributionHeatmap.spec.ts`                                    | Opt-in 90-day local contribution heatmap from stored activity                      |
| [`<LeaderboardPanel>`](#leaderboardpanel)         | [`useLeaderboard.ts`](./composables/useLeaderboard.ts)               | `LeaderboardPanel.spec.ts`                                       | Opt-in local-only rank ladder; cookie flag, XP-derived tiers                       |

---

## 🛠️ Component Reference

### `<ConceptCard>`

A glassmorphism card designed to highlight foundational concepts, architecture patterns, and key principles. Supports custom icons, difficulty pills, and tag chips.

#### Props

| Prop         | Type                                         | Default      | Description                                                                |
| :----------- | :------------------------------------------- | :----------- | :------------------------------------------------------------------------- |
| `title`      | `string`                                     | _(Required)_ | The heading displayed on the card.                                         |
| `icon`       | `string`                                     | `""`         | Emoji or glyph displayed next to or above the title (e.g. `"🔍"`, `"⚡"`). |
| `difficulty` | `"beginner" \| "intermediate" \| "advanced"` | `"beginner"` | Drives the difficulty badge styling in the header.                         |
| `tags`       | `string[]`                                   | `[]`         | Array of keyword tags displayed as chips below the content.                |
| `accent`     | `string`                                     | `""`         | Optional CSS color string (hex, rgb, hsl) to tint the card border.         |

#### Slots

- `default`: Body content of the card (supports Markdown paragraphs, lists, bold text).

#### Example

```html
<ConceptCard
  title="Consistent Hashing"
  icon="🔄"
  difficulty="intermediate"
  :tags="['distributed-systems', 'caching', 'load-balancing']"
>
  Consistent hashing minimizes key remapping when nodes are added or removed,
  using a hash ring topology and virtual nodes for uniform distribution.
</ConceptCard>
```

---

### `<TradeOffTable>`

An interactive two-column comparison table for system design decisions. Each row lets readers expand a "Why?" panel to read in-depth trade-off justifications.

#### Props

| Prop         | Type            | Default      | Description                                               |
| :----------- | :-------------- | :----------- | :-------------------------------------------------------- |
| `leftTitle`  | `string`        | _(Required)_ | Heading for the left comparison column (e.g. `"SQL"`).    |
| `rightTitle` | `string`        | _(Required)_ | Heading for the right comparison column (e.g. `"NoSQL"`). |
| `rows`       | `TradeOffRow[]` | _(Required)_ | Array of row objects: `{ label, left, right, why? }`.     |

#### Slots

- `#why="{ row }"`: Optional scoped slot to render custom HTML, Markdown, or code blocks inside the expanded reasoning row.

#### Example

```html
<TradeOffTable
  left-title="REST API"
  right-title="gRPC"
  :rows="[
    {
      label: 'Transport Protocol',
      left: 'HTTP/1.1 or HTTP/2',
      right: 'HTTP/2 mandatory',
      why: 'gRPC requires HTTP/2 for multiplexing and bidirectional streaming.'
    },
    {
      label: 'Payload Format',
      left: 'JSON (text-based, human-readable)',
      right: 'Protocol Buffers (binary, compact)',
      why: 'Protobuf serialization is 5-10x faster and requires 30-50% less network bandwidth than JSON.'
    },
    {
      label: 'Browser Support',
      left: 'Universal native support',
      right: 'Requires gRPC-Web proxy',
      why: 'Browsers cannot directly control HTTP/2 framing required by raw gRPC.'
    }
  ]"
/>
```

---

### `<MathFormula>`

An in-browser LaTeX formula renderer that produces clean mathematical typography without loading heavy external math runtimes. Includes accessible tooltips and a one-click LaTeX source copy button.

#### Props

| Prop      | Type      | Default      | Description                                                                     |
| :-------- | :-------- | :----------- | :------------------------------------------------------------------------------ |
| `latex`   | `string`  | _(Required)_ | LaTeX source string (fractions, roots, superscripts, Greek letters).            |
| `tooltip` | `string`  | `""`         | Plain-English explanation shown on hover and keyboard focus.                    |
| `display` | `boolean` | `false`      | When `true`, renders as a centered, larger display equation rather than inline. |

#### Supported Notation

- **Greek:** `\alpha`, `\beta`, `\gamma`, `\lambda`, `\theta`, `\pi`, `\sigma`, `\omega`
- **Operators:** `\times`, `\div`, `\cdot`, `\pm`, `\le`, `\ge`, `\approx`, `\infty`
- **Structures:** `\frac{a}{b}`, `\sqrt{x}`, `\sqrt[n]{x}`, `\sum_{i=1}^{n}`, `\int_{a}^{b}`
- **Sub/Super:** `x_i`, `x^{2}`, `O(n \log n)`

#### Example

```html
<!-- Inline formula -->
The system guarantees throughput bounded by
<MathFormula latex="O(\log N)" tooltip="Logarithmic time complexity" /> per
lookup.

<!-- Display formula with tooltip -->
<MathFormula
  latex="\text{QPS} = \frac{\text{DAU} \times \text{Requests/User}}{86400}"
  display
  tooltip="Average Queries Per Second calculated uniformly across seconds in a day."
/>
```

---

### `<EstimationCalculator>`

A live capacity planning tool for back-of-the-envelope calculations. Users tweak sliders for daily active users, requests, payload sizes, and server capacity to see derived QPS, bandwidth, and storage requirements in real time.

#### Props

| Prop                       | Type     | Default      | Description                                              |
| :------------------------- | :------- | :----------- | :------------------------------------------------------- |
| `initialDau`               | `number` | `50,000,000` | Starting Daily Active Users.                             |
| `initialRequestsPerUser`   | `number` | `20`         | Average requests per user per day.                       |
| `initialPayloadKb`         | `number` | `5`          | Average payload size in KB.                              |
| `initialPeakMultiplier`    | `number` | `3`          | Multiplier for peak traffic estimation.                  |
| `initialReplicationFactor` | `number` | `3`          | Storage replication factor (e.g. 3 copies).              |
| `serverCapacityQps`        | `number` | `1,000`      | Target QPS serviced comfortably by 1 application server. |

#### Example

```html
<!-- Standard capacity calculator -->
<EstimationCalculator />

<!-- Preconfigured for high-throughput messaging system -->
<EstimationCalculator
  :initial-dau="200000000"
  :initial-requests-per-user="50"
  :initial-payload-kb="2"
  :initial-peak-multiplier="4"
  :server-capacity-qps="2500"
/>
```

---

### `<Quiz>`

An interactive, self-scoring quiz widget. Supports single-choice, multiple-choice, and true/false questions. Features option randomization, explanations, and `localStorage` score persistence.

#### Props

| Prop           | Type             | Default     | Description                                                          |
| :------------- | :--------------- | :---------- | :------------------------------------------------------------------- |
| `quizId`       | `string`         | `""`        | Unique identifier used to persist user scores in `localStorage`.     |
| `title`        | `string`         | `""`        | Optional title override.                                             |
| `description`  | `string`         | `""`        | Optional description displayed below the title.                      |
| `questions`    | `QuizQuestion[]` | `undefined` | Inline question list. If omitted, loads from the predefined catalog. |
| `shuffle`      | `boolean`        | `true`      | Randomizes the presentation order of options on start/reset.         |
| `passingScore` | `number`         | `70`        | Passing threshold percentage (0–100).                                |

#### Usage Methods

##### 1. Predefined Catalog Quiz

```html
<Quiz quiz-id="01-foundations-networking" />
```

##### 2. Custom Inline Questions

```html
<Quiz
  quiz-id="cap-theorem-check"
  title="CAP Theorem Knowledge Check"
  :questions="[
    {
      id: 'cap-1',
      question: 'During a network partition, what does the CAP theorem state an architect must choose between?',
      options: [
        'Consistency and Availability',
        'Latency and Throughput',
        'Durability and Scalability',
        'Read performance and Write performance'
      ],
      answer: 0,
      explanation: 'In the presence of a network partition (P), a distributed system must sacrifice either Consistency (C) or Availability (A).'
    }
  ]"
/>
```

---

### `<CodePlayground>`

An in-browser JavaScript sandbox allowing readers to test and execute system design algorithms directly without using `eval()`. Includes presets for common interview patterns.

#### Props

| Prop           | Type                                           | Default   | Description                                                |
| :------------- | :--------------------------------------------- | :-------- | :--------------------------------------------------------- |
| `preset`       | `"base62" \| "token-bucket" \| "rate-limiter"` | `""`      | Built-in algorithm template to load.                       |
| `code`         | `string`                                       | `""`      | Custom initial JavaScript code. Overrides preset if given. |
| `title`        | `string`                                       | `""`      | Title shown on the editor header.                          |
| `description`  | `string`                                       | `""`      | Explanatory note rendered below the title.                 |
| `editorHeight` | `string`                                       | `"240px"` | Height of the code editor input area.                      |

#### Example

```html
<!-- Load Base62 encoding preset -->
<CodePlayground preset="base62" />

<!-- Custom algorithm playground -->
<CodePlayground
  title="Token Bucket Algorithm"
  code="class TokenBucket {
  constructor(capacity, refillRate) {
    this.capacity = capacity;
    this.tokens = capacity;
    this.refillRate = refillRate; // tokens per second
    this.lastRefill = Date.now();
  }

  allowRequest(tokens = 1) {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillRate);
    this.lastRefill = now;

    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return true;
    }
    return false;
  }
}

const bucket = new TokenBucket(5, 1);
console.log('Request 1 allowed:', bucket.allowRequest());
console.log('Request 2 allowed:', bucket.allowRequest());
"
/>
```

---

### `<ProgressTracker>`

Visualizes reading completion across the 12 core modules. Displays a floating circular badge in the bottom-right corner and opens a drawer showing granular module progress.

#### Props

| Prop          | Type             | Default | Description                                     |
| :------------ | :--------------- | :------ | :---------------------------------------------- |
| `manifest`    | `ModuleManifest` | `{}`    | Optional mapping of module names to page paths. |
| `currentPath` | `string`         | `""`    | Path of the currently viewed page.              |
| `showWidget`  | `boolean`        | `true`  | Toggles visibility of the floating widget.      |

#### Example

```html
<ClientOnly>
  <ProgressTracker />
</ClientOnly>
```

---

### `<TimelineStep>`

An interactive framework stepper designed for the 8-Step System Design Interview Framework. Integrates with `IntersectionObserver` to highlight the current section as the reader scrolls, and allows jump-to-section navigation on click.

#### Props

| Prop           | Type                        | Default                     | Description                                                         |
| :------------- | :-------------------------- | :-------------------------- | :------------------------------------------------------------------ |
| `steps`        | `TimelineStepConfig[]`      | `DEFAULT_TIMELINE_STEPS`    | Ordered array of step definitions (`id`, `label`, `short`, `icon`). |
| `title`        | `string`                    | `"System Design Framework"` | Title rendered above the stepper.                                   |
| `subtitle`     | `string`                    | `"Jump to any step"`        | Subtitle or hint text.                                              |
| `scrollOffset` | `number`                    | `80`                        | Offset in pixels for sticky header clearance.                       |
| `variant`      | `"horizontal" \| "compact"` | `"horizontal"`              | Visual layout style.                                                |

#### Example

```html
<TimelineStep />
```

---

### `<RelatedConcepts>`

A chip strip showing links to related topics across modules. It resolves relative slugs (e.g. `'scalability/caching'`) and displays hover preview popovers with brief topic summaries.

#### Props

| Prop      | Type                        | Default              | Description                                                            |
| :-------- | :-------------------------- | :------------------- | :--------------------------------------------------------------------- |
| `related` | `unknown`                   | `[]`                 | Array of slug strings or `{ slug, title, icon, description }` objects. |
| `title`   | `string`                    | `"Related concepts"` | Section heading. Pass `""` to hide.                                    |
| `max`     | `number`                    | `6`                  | Maximum number of chips to display (clamped 1–6).                      |
| `layout`  | `"auto" \| "grid" \| "row"` | `"auto"`             | Display layout style.                                                  |

#### Example

```html
<RelatedConcepts
  :related="[
    'scalability/load-balancing',
    'databases/database-sharding',
    'caching/redis'
  ]"
/>
```

> **Tip:** You can also populate related concepts directly via frontmatter:
>
> ```yaml
> ---
> title: Distributed Caching
> related:
>   - scalability/load-balancing
>   - databases/redis
> ---
> ```

---

### `<DifficultyBadge>`

A compact badge indicating the prerequisite depth and complexity of an article.

#### Props

| Prop              | Type                                         | Default          | Description                                                      |
| :---------------- | :------------------------------------------- | :--------------- | :--------------------------------------------------------------- |
| `level`           | `"beginner" \| "intermediate" \| "advanced"` | `"intermediate"` | Difficulty level.                                                |
| `showDescription` | `boolean`                                    | `false`          | When `true`, displays an explanatory description below the chip. |
| `size`            | `"sm" \| "lg"`                               | `"sm"`           | Size variant (`sm` for headings/lists, `lg` for hero banners).   |

#### Example

```html
<DifficultyBadge level="beginner" />
<DifficultyBadge level="intermediate" />
<DifficultyBadge level="advanced" size="lg" :show-description="true" />
```

---

### `<MermaidBlock>`

Enhances rendered Mermaid diagrams with pan & zoom controls, raw diagram code copying, and an accessible plain-text fallback summary. In standard Markdown, Mermaid diagrams are automatically wrapped, but this component is also available for direct programmatic use.

#### Props

| Prop               | Type      | Default      | Description                                   |
| :----------------- | :-------- | :----------- | :-------------------------------------------- |
| `code`             | `string`  | _(Required)_ | The raw Mermaid diagram source string.        |
| `collapsible`      | `boolean` | `true`       | Wraps the diagram in a `<details>` container. |
| `defaultCollapsed` | `boolean` | `false`      | When `true`, starts in collapsed state.       |
| `title`            | `string`  | `"Diagram"`  | Title shown on the `<summary>` element.       |

#### Example

```html
<MermaidBlock
  code="graph TD
    Client -->|HTTPS| CDN[Cloudflare CDN]
    CDN -->|Cache Miss| ALB[Application Load Balancer]
    ALB --> Web1[Web Server 1]
    ALB --> Web2[Web Server 2]"
/>
```

---

### `<MermaidToolbar>`

A floating control bar used by `<MermaidBlock>` to host pan/zoom actions, diagram code copying with 3-state clipboard feedback, and an accessible text description toggle.

#### Props

| Prop        | Type                            | Default  | Description                                                       |
| :---------- | :------------------------------ | :------- | :---------------------------------------------------------------- |
| `zoomLevel` | `number`                        | `1`      | Current zoom scale factor (clamped between 0.4× and 4×).          |
| `copyState` | `"idle" \| "copied" \| "error"` | `"idle"` | Clipboard feedback state.                                         |
| `showText`  | `boolean`                       | `false`  | Whether the plain-text diagram description is currently revealed. |

#### Events

| Event          | Payload | Description                                                          |
| :------------- | :------ | :------------------------------------------------------------------- |
| `@zoom-in`     | `void`  | Triggered when the "+" zoom button is clicked.                       |
| `@zoom-out`    | `void`  | Triggered when the "−" zoom button is clicked.                       |
| `@reset`       | `void`  | Triggered when the zoom percentage pill is clicked to reset to 100%. |
| `@copy`        | `void`  | Triggered when the Copy button is clicked.                           |
| `@toggle-text` | `void`  | Triggered when the "View text" button is toggled.                    |

---

### Visualizer keyboard equivalence (Task 3.3.1)

All 11 visualizers (`CAP`, `CDN`, `ConsistentHashRing`, `LoadBalancer`, `MQ`, `Raft`, `RateLimiter`, `Replication`, `Sharding`, `BloomFilter`, `CacheSim`) are operable without a pointer. Most controls are native `<button>` / `<input>` / `<select>` elements and are keyboard accessible by default; the remaining custom controls use the shared, dependency-free [`useVizKeyboard.ts`](./composables/useVizKeyboard.ts) helpers:

| Helper                                                                  | Role                                                                                   |
| :---------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| `isActivationKey` / `activateOnKeydown`                                 | Enter / Space activation for `role="button"` elements that are not native `<button>`s  |
| `rovingNavigationForKey` / `resolveRovingIndex` / `handleRovingKeydown` | Arrow / Home / End navigation for ARIA `tablist` and `radiogroup` widgets              |
| `auditKeyboardEquivalents`                                              | DOM audit that flags custom controls without a non-negative `tabindex` (used by tests) |

What changed per viz:

- **`<CAP>`** — the only viz with pointer-only custom controls. The SVG triangle now has `tabindex="0"`, a descriptive `aria-label`, and arrow-key weight nudging (`←/→` = Consistency, `↑/↓` = Availability, `PageUp/PageDown` = Partition tolerance, `Home` = balanced quorum). The SVG database dots and every database list card are focusable and activate with Enter/Space; the three native range sliders remain the primary keyboard equivalent for free-form coordinate exploration.
- **`<LoadBalancer>`, `<RateLimiter>`, `<CacheSim>`, `<BloomFilter>`** — algorithm/policy/mode `tablist`s now support `←/→`, `Home` and `End` with DOM focus following the selection.
- **`<CDN>`** — the delivery-mode `radiogroup` supports the same arrow-key navigation.
- **`<ConsistentHashRing>`** — server handles keep their existing `tabindex="0"` / `role="button"` and arrow-key dragging; all other controls are native.
- **`<Raft>`, `<MQ>`, `<Sharding>`, `<Replication>`** — every control is already a native button/input/select/checkbox, so no extra wiring was needed.

Visible `:focus-visible` rings were added to the newly focusable CAP controls. Tests: `useVizKeyboard.spec.ts` (28) covers the pure helpers, focus movement, modifier guards and the audit; `VizKeyboard.spec.ts` (37) mounts all 11 vizzes, asserts every custom control is keyboard reachable, and verifies arrow/Home/End navigation plus CAP's Enter/Space and triangle-keyboard behaviors.

---

### Reduced-motion coverage (Task 3.3.2)

Every animation in the site collapses to a static state when the OS reports `prefers-reduced-motion: reduce`. Coverage is layered:

1. **Global safety net** — [`custom.css`](./custom.css) keeps a universal `@media (prefers-reduced-motion: reduce)` rule that zeroes animation duration/iterations, transition duration and smooth scrolling for `*`, `::before` and `::after`.
2. **Scoped component fallbacks** — every source that declares `@keyframes`, `animation` or `transition` now carries its own root-scoped block that sets `animation: none`, `transition: none` and `scroll-behavior: auto`. This includes all 11 visualizers, the standalone `roadmap.html`, `Roadmap.vue`, `ReadingTime.vue`, `Quiz.vue` and `CodePlayground.vue`. Reveal animations (`fadeUp`, `sidebarItemReveal`, `sdm-check-pop`) additionally force their final visible state so content never stays hidden.
3. **JavaScript animation** — `SystemDesignParticles.vue` (home-page canvas) uses `useReducedMotion()` to skip its `requestAnimationFrame` loop entirely: reduced-motion users get one static topology frame, pointer ripples/pulses are disabled, and a live preference change stops/restarts the loop with a static repaint. Other JS motion composables (`useConfetti`, `useCardTilt`, `useHeroGradient`, `useDarkModeTransition`, `useScrollAnimation`, `useTimelineStep`) were already guarded.

The new [`useReducedMotionAudit.ts`](./composables/useReducedMotionAudit.ts) provides pure source-level helpers (`hasMotionDeclarations`, `extractReducedMotionBlocks`, `hasStaticMotionOverride`, `auditCssMotion`, `auditJsMotion`). Its spec scans the whole theme plus `roadmap.html` on every test run and fails if any animated file lacks a working fallback; `MEASUREMENT_RAF_ALLOWLIST` documents the one `requestAnimationFrame` use that only measures layout (`ReadingProgressBar.vue`, whose transition is covered in CSS). Behavioral coverage in `SystemDesignParticles.spec.ts` proves the reduced-motion path schedules exactly one frame while normal motion keeps the loop running. Tests: `useReducedMotionAudit.spec.ts` (16) and `SystemDesignParticles.spec.ts` (3).

---

### WCAG AA colour contrast (Task 3.3.3)

All new components now meet WCAG 2.1 AA (4.5:1 body text, 3:1 large text / UI). A real-browser audit of representative pages in both themes drove the fixes, which are centralised in [`custom.css`](./custom.css):

- **Theme tokens** — `--vp-c-text-3` raised to `#5c6672` / `#a6a6ae` (was 2.87:1 / 3.2:1), `--vp-c-brand-1` darkened to `#03694b` in light mode so branded text stays AA on the translucent brand tint, and `--vp-c-bg-mute` is now defined per theme (VitePress has no such token, so visualizer cards fell back to `#f8fafc` in dark mode with light text on it).
- **Semantic text tokens** — `--sdm-text-success|warning|danger|info|sky|violet` with light and dark values replace the hardcoded emerald/amber/red/blue/violet text colours that were failing (89 declarations across the component library).
- **Solid button fills** — `--sdm-brand-solid` / `--sdm-brand-solid-hover` are dark in both themes so white button text is always ≥5.48:1; other white-on-colour buttons were darkened (`#10b981 → #047857`, `#ef4444 → #dc2626`, `#3b82f6 → #2563eb`, etc.).
- **Code & roadmap** — Shiki's `--shiki-light` / `--shiki-dark` inline variables are overridden for the three sub-AA token colours, and the roadmap level/accent tokens were darkened for the light surface.

The new [`useColorContrast.ts`](./composables/useColorContrast.ts) supplies WCAG luminance/ratio maths (with alpha compositing), `auditColorPairs` and a source guard `findForbiddenTextColors`. Its 20 tests cover canonical WCAG examples, an explicit light+dark manifest of every shipped colour pair, and a scan of the theme source asserting no low-contrast hardcoded text colours remain. Verified in Chrome: zero contrast violations on the load-balancing, distributed-databases (CAP) and roadmap pages in both light and dark themes (the only remaining audit hits are SVG `<text>` elements, which paint via `fill`, not `color`).

---

### Diagram screen-reader labels (Task 3.3.4)

Every diagram now has both an accessible name and a plain-text description linked with `aria-describedby`:

- **Mermaid diagrams** — the Markdown fence renderer prepends a visually hidden `<p class="sdm-sr-only">` generated from the diagram source (`parseMermaidText` + `diagramToDescription`, now including sequence participants/messages). A client-side `MutationObserver` re-applies `role="img"`, `aria-label` and `aria-describedby` to each `.mermaid` container after the plugin asynchronously replaces the fence, and hides the inner SVG so it is announced once. Works without JS too: the description text is in the SSR HTML.
- **Hand-built SVG visualizers** — the CAP triangle, CDN world map and consistent-hash ring carry `role="img"`, a label and a live hidden description of their current state. The home-page canvas topology and the contribution heatmap grid do the same.
- **`<MermaidBlock>`** — its slotted SVG is labelled in `onMounted` with a stable `useId()`-based description that stays in sync when the diagram source changes.

The new [`useDiagramA11y.ts`](./composables/useDiagramA11y.ts) provides deterministic id generation, HTML injection, the client-side labeling pass and `auditDiagramLabels()`. Tests: `useDiagramA11y.spec.ts` (17), `VizDiagramA11y.spec.ts` (9), extended `MermaidBlock.spec.ts` (14) and `SystemDesignParticles.spec.ts` (4). Verified in Chrome: all 11 Mermaid diagrams on the load-balancing page expose `role="img"`, `aria-label`, a resolvable `aria-describedby` and hidden non-empty text.

---

### Tab-order sanity (Task 3.3.5)

Focus moves in DOM order on every interactive page: there are no positive `tabindex` values, no focus stops inside hidden/`aria-hidden`/inert subtrees, and every custom control that is focusable is reachable with Tab. The new [`useTabOrder.ts`](./composables/useTabOrder.ts) supplies `collectTabOrder()`, `isTabbable()`, `isNaturalTabOrder()` and `auditTabOrder()`; its source guard also rejects positive `tabindex` anywhere in the theme and requires every `outline: none` to be paired with a local `:focus-visible` style.

Four viz inputs (`MQ`, `CacheSim`, `LoadBalancer`, `Replication`) had removed the browser's default outline without a replacement; they now get a brand-coloured `:focus-visible` ring. Tests: `useTabOrder.spec.ts` (10) and `InteractiveTabOrder.spec.ts` (40) covering all 11 visualizers plus Quiz, Flashcards, calculators, playground, timeline, sidebar filters, completion card and MermaidBlock. Verified in Chrome by pressing Tab 70–80 times on the home, load-balancing, CAP and profile pages: the skip link comes first, focus follows DOM order, no positive tabindex or hidden focus stops occur, and every focused element shows a visible outline or focus ring (CAP's SVG dots use a 3px stroke highlight).

---

### Viewport-gated code splitting (Task 4.1.4)

The 11 heavy visualizers are no longer statically imported in `index.ts`. [`useLazyOnVisible.ts`](./composables/useLazyOnVisible.ts) provides `observeOnce()` and `createLazyComponent()`: each registered viz renders a small `.sdm-lazy` placeholder and only runs its dynamic `import()` when a 200 px `IntersectionObserver` margin is crossed. Mermaid keeps the plugin's proven renderer, but Task 4.1.7 moved the chunk import itself behind a single 300 px observer on the first `.mermaid` block — see [`useMermaidLazy.ts`](./composables/useMermaidLazy.ts) — so no Mermaid chunk is preloaded or fetched until a diagram nears the viewport. Screen-reader descriptions survive the extra wrapper because `labelRenderedDiagrams()` also checks the wrapper's preceding sibling. Tests: `useLazyOnVisible.spec.ts` (15), `useMermaidLazy.spec.ts` (12) and a nested-wrapper case in `useDiagramA11y.spec.ts` (18). Verified in Chrome: CAP shows a placeholder until scrolled into view and then mounts; all 11 Mermaid diagrams render SVGs with resolvable descriptions; `npm run build` is warning-free.

---

### Offline mode (Task 4.1.5)

Production builds emit a Workbox service worker (`sw.js`) and `manifest.webmanifest` through `vite-plugin-pwa`, configured by the pure [`scripts/pwa-config.ts`](../../scripts/pwa-config.ts) builder. VitePress renders HTML after the Vite build, so the builder derives precache entries for all 124 reader-facing pages from their Markdown sources (with content-hash revisions); hidden developer folders are excluded. Workbox uses a network-first navigation fallback and a 3 MB per-file limit (the search index is ~1.9 MB). `<OfflineReady>` registers `virtual:pwa-register` on the client with `immediate: true` and announces offline-ready / new-content states in an `aria-live` region; it is hidden in print. Tests: `pwa-config.spec.ts` (9), `useServiceWorker.spec.ts` (4), `OfflineReady.spec.ts` (3). Verified in Chrome: the SW activates and controls the page, and a documentation page loads with content while offline.

---

### `<CAP>`

An interactive SVG Simplex Triangle demonstrating the CAP Theorem (Consistency, Availability, Partition Tolerance) and the PACELC extension. Features draggable/clickable coordinates, real-time database matching across Spanner, CockroachDB, Cassandra, DynamoDB, MongoDB, PostgreSQL, and Redis, and an active network partition simulation.

```html
<ClientOnly>
  <CAP />
</ClientOnly>
```

---

### `<Raft>`

An interactive 5-node distributed consensus simulator modeling the Raft protocol. Features discrete timeline stepping, leader heartbeats, client command replication across quorum ($\lfloor N/2 \rfloor + 1 = 3$), leader crash and election timeout failover, and 3-vs-2 network partition split-brain isolation.

```html
<ClientOnly>
  <Raft />
</ClientOnly>
```

---

### `<CDN>`

An interactive SVG World Map visualizer modeling CDN Anycast Edge Routing. Features global Edge PoP location routing via the Haversine geodesic formula, Cache Hit vs Cache Miss latency comparison, and live TTFB savings benchmarks.

```html
<ClientOnly>
  <CDN />
</ClientOnly>
```

---

### `<Sharding>`

An interactive database sharding and rebalancing simulator demonstrating 1,024 hash-slot distribution. Features online scale-up/scale-down rebalancing migration diffing, deterministic key routing via FNV-1a hashing, and hotspot/celebrity traffic skew simulation.

```html
<ClientOnly>
  <Sharding />
</ClientOnly>
```

---

### `<BloomFilter>`

A probabilistic data structures workbench implementing both a Kirsch-Mitzenmacher double-hashing Bloom Filter with a 32-bit array and a multi-row Count-Min Sketch for stream frequency estimation. Includes theoretical false-positive probability gauges and side-by-side comparison tables.

```html
<ClientOnly>
  <BloomFilter />
</ClientOnly>
```

---

### `<PageCompletion>`

A learner feedback component mounted at `doc-footer-before` on all documentation pages. Automatically resolves and renders a 5-question knowledge check quiz for major pages mapped in `data/quizzes/` (stored in `data/quizzes/<page>.json`) unless an inline quiz is already present. Features a "Mark as complete" checkbox persisted to `localStorage` under `sdm:completed:<page-path>` with celebratory confetti bursts on completion.

```html
<!-- Usually injected automatically at doc-footer-before, but can be embedded manually -->
<PageCompletion :show-confetti="true" :show-auto-quiz="true" />
```

---

### `<Flashcards>`

An interactive 3D flip flashcard component powered by the open-source Free Spaced Repetition Scheduler (`ts-fsrs`). Provides 4 rating buttons (`Again`, `Hard`, `Good`, `Easy`), category filtering, keyboard shortcuts (`Space` to flip, `1`-`4` to rate, arrow keys to navigate), and an active daily "review 10 cards" challenge with progress tracking and celebratory confetti upon hitting the daily goal.

```html
<!-- Embed spaced-repetition key terms flashcards -->
<ClientOnly>
  <Flashcards category="All" mode="due" :daily-goal="10" />
</ClientOnly>
```

---

### `<ReadingTime>`

A reading-time estimator mounted at `doc-before` on every documentation page (injected automatically right above the chapter content). Computes word count and reading time using the standard formula: $\lceil \text{words} / 200\,\text{wpm} \rceil$. Features word count display, clean SVG stopwatch icon, and print-stylesheet auto-hide.

```html
<!-- Automatically mounted at doc-before, or manually placed in Markdown -->
<ReadingTime :wpm="200" :show-words="true" />
```

---

### `<DifficultyFilter>`

A sidebar filter control mounted at `sidebar-nav-before` directly above the sidebar navigation links. Allows learners to filter chapters by difficulty level (`All`, `Beginner`, `Intermediate`, `Advanced`). Integrates with `localStorage` (`sdm:difficulty-filter`), dynamically hides non-matching chapters and empty module groups, displays a real-time matched chapter counter (`visible/total`), and includes a quick one-click reset action.

```html
<!-- Automatically mounted at sidebar-nav-before, or manually placed -->
<DifficultyFilter :show-count="true" />
```

---

### `<SearchSynonyms>`

A compact, collapsible sidebar panel that surfaces the synonym dictionary powering VitePress local search (Task 3.1.6). Clicking a phrase emits `select` so a host app could prefill a search box. Query terms are highlighted with `<mark>` segments rendered through Vue templates (no `v-html`).

#### Props

| Prop    | Type      | Default | Description                                                |
| :------ | :-------- | :------ | :--------------------------------------------------------- |
| `query` | `string`  | `""`    | Optional query whose terms are highlighted in the entries. |
| `limit` | `number`  | `4`     | Maximum number of dictionary groups rendered.              |
| `open`  | `boolean` | `false` | Whether the `<details>` panel starts expanded.             |

#### Events

| Event    | Payload  | Description                                         |
| :------- | :------- | :-------------------------------------------------- |
| `select` | `string` | Emitted with the canonical phrase or alias clicked. |

#### Example

```html
<!-- Automatically mounted at sidebar-nav-before, or manually placed -->
<SearchSynonyms
  :limit="4"
  query="consistent hashing"
  @select="onSearchPhrase"
/>
```

#### How search synonyms work

The dictionary lives in [`useSearch.ts`](./composables/useSearch.ts) as the frozen `SEARCH_SYNONYM_GROUPS` map (`"consistent hashing"` → `"consistent hash ring"`, `"consistent hash"`, …). Two self-contained functions — `processSearchTerm` and `tokenizeWithSynonyms` — are passed to `themeConfig.search.options.miniSearch` in [`config.ts`](../config.ts). MiniSearch applies them at both index time and query time, so either spelling retrieves the same pages. They are generated from the dictionary so `Function.prototype.toString()` serialization (used by VitePress for the client bundle) keeps working — a plain closure would not.

Highlight colors come from `--vp-local-search-highlight-bg` / `--vp-local-search-highlight-text` in [`custom.css`](./custom.css), plus `.VPLocalSearchBox mark` polish. Unit tests live in `SearchSynonyms.spec.ts` and `useSearch.spec.ts` (the latter includes a `toString()` → `new Function` serialization round-trip test).

---

### `<CodeCopyButton>`

An accessible copy button injected at build time into `js` / `ts` / `py` / `go` code blocks (Task 3.1.7). VitePress already adds a bare `<button class="copy">` to every fence, but it is hover-only and has no accessible name or announcement. For the target languages the `markdown.config` hook in [`config.ts`](../config.ts) replaces that bare button with this component; all other languages keep VitePress's built-in button as-is.

#### Props

| Prop        | Type      | Default      | Description                                                 |
| :---------- | :-------- | :----------- | :---------------------------------------------------------- |
| `code`      | `string`  | _(Required)_ | Raw source injected from the fence by the markdown-it hook. |
| `lang`      | `string`  | `""`         | Fence language, used only in the accessible label.          |
| `showLabel` | `boolean` | `false`      | Show a text label next to the icon (defaults to icon-only). |

#### Example

```html
<!-- Injected automatically into js/ts/py/go fences — no author action needed. -->
<CodeCopyButton code="const answer = 42;" lang="js" />
```

#### Behavior

`useCodeCopy.ts` exposes the frozen `COPYABLE_LANGUAGES` set, fence-info parsing (`extractCodeLanguage` handles `js{1,3}` and `ts title="…"`), the markup injector (`injectCodeCopyButton`), and a 3-state copy machine using `navigator.clipboard` with a hidden-textarea fallback. Feedback lasts 1800 ms and is announced through an `aria-live="polite"` region linked by `aria-describedby`; the status ID uses Vue 3.5 `useId()` so SSR and hydration agree. Reduced-motion and print styles are honored. Tests live in `CodeCopyButton.spec.ts` and `useCodeCopy.spec.ts`.

---

### `<SuggestEdit>`

A "Suggest an edit" link mounted globally at `doc-footer-before` on every documentation page (Task 3.1.8). It deep-links to the exact Markdown source on GitHub (`https://github.com/SOURAV-ROY/sdm/edit/sourav/<page.filePath>`), using VitePress's `page.filePath` so the URL always matches the real file — including nested case-study READMEs. No per-page frontmatter or Markdown edits are needed.

#### Props

| Prop     | Type     | Default           | Description                                          |
| :------- | :------- | :---------------- | :--------------------------------------------------- |
| `path`   | `string` | `""`              | Override the source path (tests / manual placement). |
| `repo`   | `string` | `SOURAV-ROY/sdm`  | GitHub `owner/repo` to edit.                         |
| `branch` | `string` | `sourav`          | Branch to edit (the deployed docs branch).           |
| `label`  | `string` | `Suggest an edit` | Visible link text.                                   |

#### Example

```html
<!-- Automatically mounted at doc-footer-before; can also be placed manually. -->
<SuggestEdit />
<SuggestEdit repo="owner/fork" branch="main" label="Improve this page" />
```

#### Behavior

`useSuggestEdit.ts` keeps the repo/branch as exported constants (`GITHUB_REPO`, `GITHUB_EDIT_BRANCH`) and exposes pure, testable helpers: `normalizeSourcePath`, `encodeSourcePath` (per-segment encoding, slashes preserved), `buildGitHubEditUrl`, and `buildSuggestEditInfo`. The component guards `useData()` in a try/catch so it can be mounted outside a VitePress app (Vitest, SSR). Two pages with `prev: false, next: false` hide VitePress's doc footer entirely, so they include `<SuggestEdit />` explicitly. Tests live in `SuggestEdit.spec.ts` and `useSuggestEdit.spec.ts`.

---

## 🖨️ Print Styles

VitePress 1.6 ships no print stylesheet, so the site's print layout is defined in [`custom.css`](./custom.css) between the `/* PRINT-STYLES:START */` and `/* PRINT-STYLES:END */` markers (Task 3.1.9). The block is generated from [`usePrintStyle.ts`](./composables/usePrintStyle.ts) — the single source of truth for the selector manifests (`PRINT_HIDE_SELECTORS`, `PRINT_PADDING_RESET_SELECTORS`, `PRINT_CONTENT_SELECTORS`, `PRINT_SOLID_TEXT_SELECTORS`) and `buildPrintCss()`.

It hides the nav, both sidebar variants, the footer, aside/TOC and every floating widget (progress bar, progress tracker, particles, difficulty filter, search tips, completion card, copy buttons); removes the padding reserved for the fixed nav; widens `.VPDoc` content to the full page; forces a neutral white/black palette; makes gradient text solid so it stays visible; neutralizes dark table headers, callouts and code blocks to transparent/black so they stay legible and ink-light; strips motion/effects; keeps diagrams inside the printable area; prints external link targets; and avoids orphaned headings or split code blocks.

A **CSS sync-guard test** in `usePrintStyle.spec.ts` reads `custom.css` and asserts the marked block matches `buildPrintCss()` verbatim, so the manifest and the shipped CSS can never drift. Since happy-dom cannot emulate `@media print`, testing the pure generator plus this sync guard is the reliable way to verify print behavior here.

---

### `<ShortcutsHelp>`

Global keyboard shortcuts mounted at `layout-bottom` (Task 3.1.10): **`g h`** navigates home, **`g s`** opens VitePress local search, and **`?`** opens an accessible help dialog listing them. Shortcuts are ignored while typing in inputs, the `g` prefix shows a small hint and times out after 1.5s, and `Escape` closes the dialog.

#### Behavior

[`useKeyboardShortcuts.ts`](./composables/useKeyboardShortcuts.ts) holds the frozen `KEYBOARD_SHORTCUTS` manifest plus pure, tested helpers (`isEditingContent`, `normalizeKey`, `matchShortcut`, the `KeyChordTracker` state machine, `dispatchSearchHotkey`) and the reactive installer with `onMounted`/`onBeforeUnmount` cleanup. VitePress keeps local search's `showSearch` ref private, so `g s` dispatches the same Cmd/Ctrl+K keydown that VitePress itself listens for — no private API. The dialog uses `<Teleport to="body">`, `role="dialog"`/`aria-modal`, a labelled title, close button focus on open, body-scroll lock, backdrop click and Escape to close, plus reduced-motion/print styles.

```html
<!-- Mounted globally at layout-bottom; no author action needed. -->
<ShortcutsHelp />
```

---

### `<XPBadge>`

An inline control rendered inside the **Enable tracking** section of `<ProfilePage>` (Task 3.2.1) — it is no longer mounted globally. XP is **off by default** — visitors click "Enable XP" to join; turning it off keeps earned XP. Awards: **10 XP** per page read (completion), **25 XP** per quiz passed, **50 XP** per visualizer interaction. Each item is rewarded **once** (keyed `page:<path>`, `quiz:<id>`, `viz:<id>`), so XP cannot be farmed by re-reading or re-submitting. All state is local (`sdm:xp` + `sdm:xp:enabled`) — no server or leaderboard.

> **Tracking scope:** the three gamification stores only install their event listeners while a component that calls them is mounted. Since the badges now live on `/profile` alone, XP/streak/achievement events are recorded **only while the profile page is open** — reading a doc page or passing a quiz elsewhere does not award XP.

#### Example

```html
<!-- Rendered by ProfilePage; no author action needed. -->
<XPBadge />
```

#### Behavior

[`useXp.ts`](./composables/useXp.ts) exposes frozen `XP_AWARDS`, pure helpers (`makeAwardId`, `normalizeXpState`, `applyXpAward`, `vizIdFromEventTarget`), dispatch helpers (`dispatchQuizPassed`, `dispatchVizCompleted`), and the reactive `useXp()` store. It listens to existing app signals rather than reimplementing tracking: `sdm:completion-changed` (page read), a new `sdm:quiz-passed` event dispatched from `<Quiz>` on a passing score, and a new `sdm:viz-completed` event plus a delegated `[data-viz]` interaction listener (all 11 visualizers carry `data-viz`). Every award emits `sdm:xp-changed`, which the badge shows as a gentle `+XP` live-region toast. The badge is added to `PRINT_HIDE_SELECTORS` so it never appears on paper. Tests: `useXp.spec.ts` (32) and `XPBadge.spec.ts` (9), plus a `Quiz.spec.ts` case for the new event.

---

### `<StreakBadge>`

An inline control rendered inside the **Enable tracking** section of `<ProfilePage>` for the opt-in daily-visit streak (Task 3.2.2). Like XP, tracking is **off by default** (`sdm:streak:enabled`); opting in records today's visit immediately. Visiting on consecutive local days grows the streak; a missed day resets it to 1 while the historical `best` is preserved. Re-visiting on the same day is a no-op (idempotent).

```html
<!-- Rendered by ProfilePage; no author action needed. -->
<StreakBadge />
```

#### Behavior

[`useStreak.ts`](./composables/useStreak.ts) keeps all logic pure and injectable: `getLocalDayKey`, `previousDayKey` (DST-safe calendar-day arithmetic, local `YYYY-MM-DD` keys — consistent with `useFlashcards`), `isValidDayKey`, `normalizeStreakState`, and `recordVisit(state, todayKey)` which returns a NEW state and never mutates the input. The reactive `useStreak()` store hydrates `sdm:streak` + the opt-in flag lazily, records the daily visit on mount (and on enable), and emits `sdm:streak-changed` for a live-region toast. Tests inject explicit day keys rather than faking the clock. The badge is added to `PRINT_HIDE_SELECTORS` (committed print CSS regenerated, sync guard green). Tests: `useStreak.spec.ts` (28) and `StreakBadge.spec.ts` (9).

---

### `<AchievementBadge>`

An inline control rendered inside the **Enable tracking** section of `<ProfilePage>` that opens an achievement panel (Task 3.2.3). Opt-in is **off by default** via its own `sdm:achievements:enabled` flag; unlocking progress is derived from existing local state rather than a separate tracking system:

| Badge            | Unlocked when                                                                                |
| :--------------- | :------------------------------------------------------------------------------------------- |
| 🌱 First Steps   | 1 page read (an XP `page:` award)                                                            |
| 🏆 Completionist | Every page seen in a module is completed (heuristic from XP `page:` awards + `sdm:progress`) |
| 🧠 Quiz Whiz     | 10 perfect (100%) quizzes from `sdm:quiz:records`                                            |
| 🎛️ Visualizer    | 25 viz interactions (repeat interactions count)                                              |
| 🌍 Polyglot      | Pages read across 3+ module categories                                                       |

**Note on "25 vizzes":** the site has only 11 distinct visualizers (`VIZ_TOTAL`), and XP is once-per-viz, so "25" is interpreted as **25 viz interactions** rather than 25 distinct vizzes. Every viz interaction (via `[data-viz]` pointer/keyboard or `sdm:viz-completed`) increments a counter; the goal caps at 25.

```html
<!-- Rendered by ProfilePage; no author action needed. -->
<AchievementBadge />
```

#### Behavior

[`useAchievements.ts`](./composables/useAchievements.ts) exposes the frozen `ACHIEVEMENT_DEFINITIONS` catalog, pure helpers (`normalizeAchievementsState`, `moduleFromPagePath`, `countCategories`, `evaluateAchievements`), read/write helpers, and the reactive `useAchievements()` store. It re-evaluates on `sdm:xp-changed`, `sdm:completion-changed`, `sdm:quiz-passed` and viz interactions, and emits `sdm:achievements-changed` when new badges unlock (shown as a live-region toast). "Completionist" is necessarily a heuristic: the project ships no static module manifest, so a module is considered complete when every distinct page seen in that module's XP awards is also present in `sdm:progress.completed`. The badge is added to `PRINT_HIDE_SELECTORS` (committed print CSS regenerated, sync guard green). Tests: `useAchievements.spec.ts` (29) and `AchievementBadge.spec.ts` (10).

---

### `<ProfilePage>`

A local-only profile page at **`/profile`** (Task 3.2.4). Route shell is [`profile.md`](../../profile.md) (`layout: page`, wrapped in `<ClientOnly>` because the data is read from localStorage and a static SSG render would otherwise cause a hydration mismatch). Renders the **Enable tracking** section (the `<XPBadge>`, `<StreakBadge>` and `<AchievementBadge>` controls, which are no longer global chrome), six summary stats (XP, streak/best, badges, quizzes passed, pages completed, viz interactions), all five achievement badges with unlock dates, a merged recent-activity feed, and a JSON export. A "Profile" nav link is in `.vitepress/config.ts`.

#### Example

```md
<!-- profile.md -->
<ClientOnly>
  <ProfilePage />
</ClientOnly>
```

#### Behavior

[`useProfile.ts`](./composables/useProfile.ts) aggregates the stores already in localStorage — `readXpState()`, `readStreakState()`, `readAchievementsState()`, `readQuizStorage()`, `sdm:progress`, and `sdm:completed:*` keys — via pure helpers (`buildActivity`, `buildProfileData`, `buildExportPayload`) that merge timestamped records into a newest-first feed (capped at 30, de-duplicated across progress/page-completion mirrors) and build a versioned JSON payload. `exportJson()` uses `Blob` + `URL.createObjectURL` + a temporary anchor in a click handler, with SSR guards. The page is content, so it is **not** print-hidden (only its export controls are hidden in `@media print`). Tests: `useProfile.spec.ts` (14) and `ProfilePage.spec.ts` (9).

---

### `<ContributionHeatmap>`

An optional GitHub-style 90-day activity heatmap (Task 3.2.5), rendered as a section inside the profile page. **Off by default** (`sdm:heatmap:enabled`); enabling reads _all_ raw activity timestamps from the existing local stores (XP awards, achievement unlocks, quiz completions, page completions, last visit) — unlike the 30-event `buildActivity` feed, nothing is capped. Renders a 90-cell grid with intensity levels 0–4, per-day tooltips, totals / active days / the longest run, and an accessible `role="img"` label.

```html
<!-- Embedded in profile.md under <ClientOnly>; globally registered. -->
<ContributionHeatmap />
```

#### Behavior

[`useHeatmap.ts`](./composables/useHeatmap.ts) exposes pure `buildDayKeys(todayKey, days)` (DST-safe calendar-day arithmetic), `intensityFor(count)`, `buildHeatmap(timestamps, todayKey, days)` and `readRawActivityTimestamps()`. Dates are injected into the pure helpers so tests never fake the clock. The store is SSR-safe, independently opt-in, and emits `sdm:heatmap-changed` on enable. Tests: `useHeatmap.spec.ts` (20) and `ContributionHeatmap.spec.ts` (8).

---

### `<LeaderboardPanel>`

A **local-only** rank ladder (Task 3.2.6), disabled by default and opt-in via cookie. There is no server and no multiprofile system here, so a global/competitive board is impossible — instead this honestly shows this browser's own XP-derived tier (Novice → Learner → Explorer → Scholar → Master), the current tier highlighted, an accessible progress bar to the next tier, and local bests (streak / badges). The panel explicitly states "local-only, no global ranking" and never invents competitors.

```html
<!-- Embedded in profile.md under <ClientOnly>; globally registered. -->
<LeaderboardPanel />
```

#### Behavior

[`useLeaderboard.ts`](./composables/useLeaderboard.ts) exposes the frozen `RANK_TIERS` catalog, pure `resolveRank(xp)` (boundaries, progress, top-tier handling), cookie helpers (`readLeaderboardCookie` / `writeLeaderboardCookie`, SSR-guarded), and the reactive `useLeaderboard()` store. Opt-in is off by default: `sdm:leaderboard:enabled` in localStorage is the source of truth, mirrored to a dependency-free `sdm_leaderboard=1` cookie (`Max-Age` 1 year, `SameSite=Lax`) to honor the "via cookie" wording — nothing is sent to any server, and a stale cookie cannot override an explicit localStorage `false`. Emits `sdm:leaderboard-changed` on enable. Tests: `useLeaderboard.spec.ts` (22) and `LeaderboardPanel.spec.ts` (8).

---

## 💻 Local Development & Tooling

To ensure smooth authoring and verification of documentation:

### Available NPM Scripts

- **`npm run lint:md`**: Validates all Markdown documents with `markdownlint-cli` according to [`.markdownlint.json`](../../.markdownlint.json).
- **`npm run check:links`**: Runs the custom link checker ([`scripts/check-links.mjs`](../../scripts/check-links.mjs)) across all 120+ pages to verify internal links, anchors, and frontmatter. Fenced code blocks and inline code spans are ignored, so documentation examples such as `![](/logo.png)` do not need to resolve to real files.
- **`npm run test:components`**: Runs Vitest component unit tests under `tests/components/`.
- **`npm run test:composables`**: Runs Vitest composable unit tests under `tests/composables/`.
- **`npm run check:all`**: Comprehensive pre-push suite running format check, Markdown lint, link verification, unit tests, and bundle budget assertion.
- **`npm run check:bundle`**: Asserts per-route JS (<300 KB raw), theme CSS (<100 KB gzip) and lazy chunks in `assets/chunks/` (<2,000 KB raw, `--chunk-budget=` to override). The chunk budget mirrors VitePress's `chunkSizeWarningLimit` and covers the generated local-search index and Mermaid chunks that `vitepress build` warns about.
- **`npm run optimize:images` / `npm run check:images`**: Generate (or verify) AVIF + WebP variants of every PNG in `public/` using `sharp`. Runs automatically before `build`, `build:local` and `dev`; the committed variants let the site work even when VitePress is invoked directly. Markdown images are served through a `<picture>` (AVIF → WebP → PNG); fixed logo/favicon/hero references use the generated WebP file.

### VS Code Integration

- [`.vscode/launch.json`](../../.vscode/launch.json): Pre-configured debugging targets for Vitest test files and VitePress in Chrome/Edge.
- [`.vscode/settings.json`](../../.vscode/settings.json): File associations for Mermaid (`.mmd`, `.mermaid`) and MDX (`.mdx`), format on save, and search optimizations.
- [`.vscode/extensions.json`](../../.vscode/extensions.json): Recommended extensions for Markdownlint, Prettier, Volar, and Mermaid highlighting.
