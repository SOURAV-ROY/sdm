<script setup lang="ts">
import { computed, ref } from "vue";

/**
 * TradeOffTable — A two-column comparison table that turns a plain
 * markdown table into an interactive trade-off explorer. Each row shows
 * a label and the two competing options; clicking the "Why?" button
 * reveals an inline explanation that pushes the row open.
 *
 * Designed for system-design decision making — readers should be able
 * to compare options side-by-side and drill into the reasoning behind
 * each pair without leaving the page.
 *
 * Usage (in any .md file):
 *
 *   <TradeOffTable
 *     left-title="Vertical Scaling"
 *     right-title="Horizontal Scaling"
 *     :rows="[
 *       { label: 'Cost',     left: 'Expensive hardware', right: 'Commodity servers',  why: '...' },
 *       { label: 'Limit',    left: 'Hardware ceiling',   right: 'Nearly unlimited',   why: '...' },
 *     ]"
 *   />
 *
 * Or with slot content for rich "why" blocks (mermaid, code, etc):
 *
 *   <TradeOffTable left-title="A" right-title="B" :rows="[{ label: 'x', left: 'foo', right: 'bar' }]">
 *     <template #why="{ row }">
 *       <p>Detailed reasoning for <strong>{{ row.label }}</strong>…</p>
 *     </template>
 *   </TradeOffTable>
 *
 * Accessibility:
 *   • Each expandable row is a `<button>` with `aria-expanded` + `aria-controls`.
 *   • The expanded panel has `role="region"` + `aria-labelledby` linking back to the button.
 *   • Full keyboard support: Tab to focus, Enter / Space to toggle.
 *   • Honors `prefers-reduced-motion` — the expand animation collapses to a plain swap.
 */

interface TradeOffRow {
  /** Row label shown in the leftmost column (e.g. "Cost", "Limit"). */
  label: string;
  /** Value/description for the LEFT side of the comparison. */
  left: string;
  /** Value/description for the RIGHT side of the comparison. */
  right: string;
  /**
   * Optional plain-text explanation. When the row is expanded, this is
   * rendered as a single paragraph below the row. Ignored if a `why`
   * slot is provided.
   */
  why?: string;
}

const props = withDefaults(
  defineProps<{
    /** Heading for the left column. */
    leftTitle: string;
    /** Heading for the right column. */
    rightTitle: string;
    /** Optional tagline / subtitle shown beneath the left heading. */
    leftTagline?: string;
    /** Optional tagline / subtitle shown beneath the right heading. */
    rightTagline?: string;
    /**
     * Override the accent color for the LEFT column (any valid CSS color).
     * Defaults to the brand emerald palette.
     */
    leftAccent?: string;
    /** Override accent for the RIGHT column. */
    rightAccent?: string;
    /** Comparison rows — see `TradeOffRow` above. */
    rows: TradeOffRow[];
    /**
     * If true, all "why" panels start expanded. Useful for SEO/print views
     * where collapsing adds no value.
     */
    defaultExpanded?: boolean;
  }>(),
  {
    leftTagline: "",
    rightTagline: "",
    leftAccent: "",
    rightAccent: "",
    defaultExpanded: false,
  }
);

defineSlots<{
  /** Optional rich content override for a row's "why" panel. */
  why(props: { row: TradeOffRow; index: number }): unknown;
}>();

// Stable id for the table region — used by screen readers to announce it.
const tableId = `tradeoff-table-${Math.random().toString(36).slice(2, 9)}`;

/** Set of expanded row indices — tracked as a reactive Set for O(1) lookup. */
const expanded = ref<Set<number>>(
  new Set(
    props.defaultExpanded
      ? props.rows.map((r, i) => (r.why ? i : -1)).filter((i) => i >= 0)
      : []
  )
);

/** Computed CSS variables for per-column accents. */
const leftCssVars = computed(() =>
  props.leftAccent ? { "--tot-accent-left": props.leftAccent } : {}
);
const rightCssVars = computed(() =>
  props.rightAccent ? { "--tot-accent-right": props.rightAccent } : {}
);

function rowId(idx: number): string {
  return `${tableId}-row-${idx}`;
}

function isExpanded(idx: number): boolean {
  return expanded.value.has(idx);
}

/** Toggle a row's expansion state. Pure UI — no side effects. */
function toggle(idx: number): void {
  // Mutable Set works because Vue 3 tracks Set/Map mutations via a Proxy.
  if (expanded.value.has(idx)) {
    expanded.value.delete(idx);
  } else {
    expanded.value.add(idx);
  }
  // Force reactivity update for the Set reference.
  expanded.value = new Set(expanded.value);
}

/** Expand all rows — keyboard shortcut helper. */
function expandAll(): void {
  // Only expand rows that actually have a toggle (i.e. have a `why`).
  expanded.value = new Set(
    props.rows.map((r, i) => (r.why ? i : -1)).filter((i) => i >= 0)
  );
}

/** Collapse all rows. */
function collapseAll(): void {
  expanded.value = new Set();
}

/** Total expanded count for the header badge. */
const expandedCount = computed(() => expanded.value.size);

/** Number of rows that have a `why` (or a `why` slot) — used in the toolbar. */
const expandableCount = computed(
  () => props.rows.filter((r) => Boolean(r.why)).length
);
</script>

<template>
  <div
    class="tradeoff-table"
    :id="tableId"
    role="region"
    :aria-label="`Comparison: ${leftTitle} vs ${rightTitle}`"
  >
    <!-- ─── Header ─────────────────────────────────────────────── -->
    <header class="tradeoff-table__head" :style="leftCssVars">
      <div class="tradeoff-table__col tradeoff-table__col--label">
        <span class="tradeoff-table__eyebrow">Comparing</span>
      </div>
      <div class="tradeoff-table__col tradeoff-table__col--left">
        <h3 class="tradeoff-table__title">{{ leftTitle }}</h3>
        <p v-if="leftTagline" class="tradeoff-table__tagline">
          {{ leftTagline }}
        </p>
      </div>
      <div
        class="tradeoff-table__col tradeoff-table__col--right"
        :style="rightCssVars"
      >
        <h3 class="tradeoff-table__title">{{ rightTitle }}</h3>
        <p v-if="rightTagline" class="tradeoff-table__tagline">
          {{ rightTagline }}
        </p>
      </div>
    </header>

    <!-- ─── Toolbar ────────────────────────────────────────────── -->
    <div
      class="tradeoff-table__toolbar"
      role="toolbar"
      aria-label="Row controls"
    >
      <span class="tradeoff-table__count" aria-live="polite">
        {{ expandedCount }} of {{ expandableCount }} reasoning panels open
      </span>
      <div class="tradeoff-table__actions">
        <button
          type="button"
          class="tradeoff-table__action"
          @click="expandAll"
          :disabled="expandedCount === expandableCount"
        >
          Expand all
        </button>
        <button
          type="button"
          class="tradeoff-table__action"
          @click="collapseAll"
          :disabled="expandedCount === 0"
        >
          Collapse all
        </button>
      </div>
    </div>

    <!-- ─── Body rows ──────────────────────────────────────────── -->
    <ul class="tradeoff-table__body" role="list">
      <li
        v-for="(row, idx) in rows"
        :key="rowId(idx)"
        class="tradeoff-table__row"
        :class="{ 'is-expanded': isExpanded(idx) }"
      >
        <div class="tradeoff-table__row-main">
          <div class="tradeoff-table__col tradeoff-table__col--label">
            <span class="tradeoff-table__label">{{ row.label }}</span>
          </div>
          <div class="tradeoff-table__col tradeoff-table__col--left">
            <span class="tradeoff-table__value">{{ row.left }}</span>
          </div>
          <div class="tradeoff-table__col tradeoff-table__col--right">
            <span class="tradeoff-table__value">{{ row.right }}</span>
          </div>
          <button
            v-if="row.why || $slots.why"
            :id="rowId(idx) + '-toggle'"
            type="button"
            class="tradeoff-table__toggle"
            :aria-expanded="isExpanded(idx)"
            :aria-controls="rowId(idx) + '-panel'"
            :aria-label="`Why ${row.label} differs — ${isExpanded(idx) ? 'collapse' : 'expand'}`"
            @click="toggle(idx)"
          >
            <span class="tradeoff-table__toggle-text">Why?</span>
            <span class="tradeoff-table__toggle-icon" aria-hidden="true">
              {{ isExpanded(idx) ? "−" : "+" }}
            </span>
          </button>
          <span
            v-else
            class="tradeoff-table__toggle tradeoff-table__toggle--placeholder"
            aria-hidden="true"
          ></span>
        </div>

        <div
          v-if="row.why || $slots.why"
          :id="rowId(idx) + '-panel'"
          class="tradeoff-table__panel"
          role="region"
          :aria-labelledby="rowId(idx) + '-toggle'"
          :hidden="!isExpanded(idx)"
        >
          <div class="tradeoff-table__why">
            <slot name="why" :row="row" :index="idx">
              <p>{{ row.why }}</p>
            </slot>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/*
 * TradeOffTable — Two-column comparison with expandable "Why?" rows.
 * Brand-aligned with the VitePress emerald palette + glassmorphism.
 *
 * Layout uses CSS grid so the three columns (label / left / right)
 * stay perfectly aligned regardless of content length.
 */
.tradeoff-table {
  /* Per-instance accent overrides — set via inline style from props. */
  --tot-accent-left: var(--vp-c-brand-2);
  --tot-accent-right: var(--vp-c-brand-1);

  position: relative;
  margin: 1.5rem 0;
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  overflow: hidden;
  /* Subtle accent border-top so the component feels intentional. */
  box-shadow:
    0 1px 0 color-mix(in srgb, var(--tot-accent-left) 35%, transparent) inset,
    0 12px 28px color-mix(in srgb, var(--vp-c-text-1) 5%, transparent);
}

/* ─── Header ─────────────────────────────────────────────────── */
.tradeoff-table__head {
  display: grid;
  grid-template-columns: minmax(110px, 0.9fr) 1fr 1fr;
  gap: 0;
  padding: 14px 14px 14px 18px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--tot-accent-left) 10%, transparent) 0%,
    transparent 50%,
    color-mix(in srgb, var(--tot-accent-right) 10%, transparent) 100%
  );
}

.tradeoff-table__eyebrow {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--vp-c-text-3);
  align-self: center;
}

.tradeoff-table__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

/* The colored dot in front of each column heading reinforces which
 * side is which when scanning the page. */
.tradeoff-table__col--left .tradeoff-table__title::before,
.tradeoff-table__col--right .tradeoff-table__title::before {
  content: "";
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.tradeoff-table__col--left .tradeoff-table__title::before {
  background: var(--tot-accent-left);
}
.tradeoff-table__col--right .tradeoff-table__title::before {
  background: var(--tot-accent-right);
}

.tradeoff-table__tagline {
  margin: 4px 0 0;
  font-size: 0.78rem;
  color: var(--vp-c-text-3);
  line-height: 1.4;
}

/* ─── Toolbar ────────────────────────────────────────────────── */
.tradeoff-table__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px 8px 18px;
  border-bottom: 1px dashed var(--vp-c-divider);
  background: var(--vp-c-bg);
}

.tradeoff-table__count {
  font-size: 0.75rem;
  color: var(--vp-c-text-3);
  font-weight: 500;
}

.tradeoff-table__actions {
  display: inline-flex;
  gap: 6px;
}

.tradeoff-table__action {
  appearance: none;
  background: transparent;
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
  font-size: 0.72rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.tradeoff-table__action:hover:not(:disabled) {
  background: var(--vp-c-brand-soft);
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.tradeoff-table__action:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.tradeoff-table__action:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ─── Body rows ──────────────────────────────────────────────── */
.tradeoff-table__body {
  list-style: none;
  margin: 0;
  padding: 0;
}

.tradeoff-table__row {
  border-bottom: 1px solid
    color-mix(in srgb, var(--vp-c-divider) 70%, transparent);
  transition: background 0.2s ease;
}

.tradeoff-table__row:last-child {
  border-bottom: 0;
}

.tradeoff-table__row:hover {
  background: var(--vp-c-bg);
}

.tradeoff-table__row.is-expanded {
  background: var(--vp-c-bg);
}

.tradeoff-table__row-main {
  display: grid;
  grid-template-columns: minmax(110px, 0.9fr) 1fr 1fr auto;
  gap: 0;
  padding: 12px 14px 12px 18px;
  align-items: start;
}

.tradeoff-table__col {
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--vp-c-text-1);
  padding-right: 12px;
}

.tradeoff-table__col--label {
  font-weight: 700;
  color: var(--vp-c-text-2);
}

.tradeoff-table__col--left {
  border-left: 3px solid
    color-mix(in srgb, var(--tot-accent-left) 30%, transparent);
  padding-left: 12px;
}

.tradeoff-table__col--right {
  border-left: 3px solid
    color-mix(in srgb, var(--tot-accent-right) 30%, transparent);
  padding-left: 12px;
}

.tradeoff-table__label {
  font-weight: 700;
  letter-spacing: 0.01em;
}

.tradeoff-table__value {
  display: block;
}

/* ─── Why? toggle button ─────────────────────────────────────── */
.tradeoff-table__toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent);
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 4px 10px 4px 12px;
  cursor: pointer;
  white-space: nowrap;
  align-self: center;
  transition: all 0.2s ease;
  /* Strip default button focus outline; we use :focus-visible below. */
}

.tradeoff-table__toggle:hover {
  background: color-mix(in srgb, var(--vp-c-brand-1) 18%, transparent);
  transform: translateY(-1px);
}

.tradeoff-table__toggle:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.tradeoff-table__toggle[aria-expanded="true"] {
  background: var(--sdm-brand-solid);
  color: #fff;
  border-color: var(--vp-c-brand-1);
}

.tradeoff-table__toggle--placeholder {
  background: transparent !important;
  border: 0 !important;
  cursor: default;
  pointer-events: none;
  width: 0;
  padding: 4px 0;
}

.tradeoff-table__toggle-icon {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: currentColor;
  color: var(--vp-c-brand-soft);
  font-size: 0.85rem;
  line-height: 14px;
  text-align: center;
  font-weight: 900;
}

.tradeoff-table__toggle[aria-expanded="true"] .tradeoff-table__toggle-icon {
  color: var(--vp-c-brand-1);
}

/* ─── Expanded panel ─────────────────────────────────────────── */
.tradeoff-table__panel {
  padding: 0 14px 14px 18px;
  background: linear-gradient(
    180deg,
    transparent 0%,
    color-mix(in srgb, var(--vp-c-brand-1) 4%, transparent) 100%
  );
  border-top: 1px dashed
    color-mix(in srgb, var(--vp-c-brand-1) 25%, transparent);
}

.tradeoff-table__panel[hidden] {
  display: none;
}

.tradeoff-table__why {
  padding: 12px 14px;
  font-size: 0.88rem;
  line-height: 1.65;
  color: var(--vp-c-text-2);
  border-left: 3px solid var(--vp-c-brand-1);
  background: color-mix(in srgb, var(--vp-c-brand-1) 6%, transparent);
  border-radius: 0 8px 8px 0;
}

.tradeoff-table__why :deep(p) {
  margin: 0 0 8px;
}

.tradeoff-table__why :deep(p:last-child) {
  margin-bottom: 0;
}

.tradeoff-table__why :deep(strong) {
  color: var(--vp-c-text-1);
}

.tradeoff-table__why :deep(code) {
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 0.85em;
}

/* ─── Responsive — stack to single column on narrow screens ── */
@media (max-width: 720px) {
  .tradeoff-table__head,
  .tradeoff-table__row-main {
    grid-template-columns: 1fr;
    gap: 6px;
  }

  .tradeoff-table__col {
    padding: 0;
    border-left: 0 !important;
  }

  .tradeoff-table__col--left,
  .tradeoff-table__col--right {
    padding: 4px 0 4px 12px;
  }

  .tradeoff-table__col--left {
    border-left: 3px solid var(--tot-accent-left) !important;
  }

  .tradeoff-table__col--right {
    border-left: 3px solid var(--tot-accent-right) !important;
  }

  .tradeoff-table__toggle {
    justify-self: start;
    margin-top: 6px;
  }
}

/* ─── Reduced motion ─────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .tradeoff-table,
  .tradeoff-table__row,
  .tradeoff-table__toggle,
  .tradeoff-table__action {
    transition: none !important;
  }
}

/* ─── Dark mode adjustments ───────────────────────────────────── */
.dark .tradeoff-table {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 90%, transparent);
}

.dark .tradeoff-table__why {
  background: color-mix(in srgb, var(--vp-c-brand-1) 10%, transparent);
}
</style>
