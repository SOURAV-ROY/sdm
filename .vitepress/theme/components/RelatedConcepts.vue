<script setup lang="ts">
import { computed, ref } from "vue";
import {
  useRelatedConcepts,
  type RelatedConcept,
  RELATED_MAX,
  RELATED_MIN,
} from "../composables/useRelatedConcepts";

/**
 * RelatedConcepts — A chip strip that links to 3–6 related pages,
 * resolved from a frontmatter `related: [...]` field.
 *
 * Usage (in any .md file):
 *
 *   <RelatedConcepts :related="[
 *     'scalability/caching',
 *     'scalability/load-balancing',
 *     'microservices/api-gateway',
 *   ]" />
 *
 * Or with rich objects:
 *
 *   <RelatedConcepts :related="[
 *     { slug: 'scalability/caching', title: 'Caching Strategies',
 *       icon: '⚡', description: 'Read-through, write-through, ...' },
 *     { slug: 'databases/redis', title: 'Redis',
 *       description: 'In-memory store for hot data' },
 *   ]" />
 *
 * The component renders nothing if `related` is empty or every entry is
 * invalid. Hover (or focus) on a chip reveals a preview popover with
 * the description text. Pure-CSS animations — no JS hover listeners.
 */

const props = withDefaults(
  defineProps<{
    /**
     * Raw `related:` array from frontmatter. Accepts strings, partial
     * objects, or fully-resolved objects (see `RelatedInput`).
     */
    related?: unknown;
    /** Optional section heading. Set to `""` to hide. */
    title?: string;
    /** Maximum chips to render (1–6). Default: 6. */
    max?: number;
    /** Force a layout — auto picks based on chip count. */
    layout?: "auto" | "grid" | "row";
  }>(),
  {
    related: () => [],
    title: "Related concepts",
    max: RELATED_MAX,
    layout: "auto",
  }
);

const concepts = useRelatedConcepts(() => props.related, props.max);

// ─── Layout choice ───────────────────────────────────────────────────────
const layoutClass = computed(() => {
  if (props.layout !== "auto") return `rc--${props.layout}`;
  return concepts.value.length > 4 ? "rc--grid" : "rc--row";
});

// ─── Hover preview tracking ──────────────────────────────────────────────
// We track `hoveredIndex` in JS (not pure CSS) so that screen readers
// using keyboard navigation can also trigger the preview when the chip
// is focused. CSS handles the visual reveal based on a data attribute.
const focusedIndex = ref<number>(-1);

function onFocus(idx: number) {
  focusedIndex.value = idx;
}
function onBlur() {
  focusedIndex.value = -1;
}
</script>

<template>
  <aside
    v-if="concepts.length >= RELATED_MIN"
    class="rc"
    :class="layoutClass"
    role="complementary"
    :aria-label="title || 'Related concepts'"
  >
    <header v-if="title" class="rc__head">
      <span class="rc__icon" aria-hidden="true">🔗</span>
      <h4 class="rc__title">{{ title }}</h4>
      <span class="rc__count" aria-hidden="true">{{ concepts.length }}</span>
    </header>

    <ul class="rc__list" role="list">
      <li
        v-for="(c, idx) in concepts"
        :key="c.path"
        class="rc__item"
        :data-module="c.module"
        :class="{ 'rc__item--active': focusedIndex === idx }"
      >
        <a
          :href="c.path"
          class="rc__chip"
          :aria-describedby="c.description ? `rc-desc-${idx}` : undefined"
          @focus="onFocus(idx)"
          @blur="onBlur"
        >
          <span v-if="c.icon" class="rc__chip-icon" aria-hidden="true">{{
            c.icon
          }}</span>
          <span class="rc__chip-label">{{ c.title }}</span>
          <span class="rc__chip-arrow" aria-hidden="true">→</span>

          <!-- Hover/focus preview popover -->
          <span
            v-if="c.description"
            :id="`rc-desc-${idx}`"
            class="rc__preview"
            role="tooltip"
          >
            {{ c.description }}
          </span>
        </a>
      </li>
    </ul>
  </aside>
</template>

<style scoped>
/*
 * Chip strip with hover/focus preview popovers. Glassmorphism aesthetic
 * matches the rest of the components (ConceptCard, EstimationCalculator).
 */
.rc {
  --rc-accent: var(--vp-c-brand-1, #10b981);
  --rc-accent-soft: color-mix(in srgb, var(--rc-accent) 18%, transparent);
  --rc-accent-strong: color-mix(in srgb, var(--rc-accent) 85%, #000 0%);

  position: relative;
  margin: 28px 0;
  padding: 18px 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  background: color-mix(in srgb, var(--vp-c-bg-soft) 92%, transparent);
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.04);
}

.rc::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 16px;
  pointer-events: none;
  background: linear-gradient(
    135deg,
    var(--rc-accent-soft) 0%,
    transparent 40%
  );
}

/* ─── Header ─── */
.rc__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px;
  position: relative;
}

.rc__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--rc-accent-soft);
  border: 1px solid color-mix(in srgb, var(--rc-accent) 30%, transparent);
  font-size: 0.95rem;
}

.rc__title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  letter-spacing: 0.01em;
  flex: 1;
}

.rc__count {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--rc-accent-soft);
  color: var(--rc-accent-strong);
  border: 1px solid color-mix(in srgb, var(--rc-accent) 30%, transparent);
  font-variant-numeric: tabular-nums;
}

/* ─── List ─── */
.rc__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  position: relative;
}

.rc--grid .rc__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.rc__item {
  position: relative;
  /* Module-based accent colors — kept simple, matches the sidebar palette */
}
.rc__item[data-module^="01-"] {
  --rc-accent: #10b981;
}
.rc__item[data-module^="02-"] {
  --rc-accent: #6366f1;
}
.rc__item[data-module^="03-"] {
  --rc-accent: #f59e0b;
}
.rc__item[data-module^="04-"] {
  --rc-accent: #ec4899;
}
.rc__item[data-module^="05-"] {
  --rc-accent: #06b6d4;
}
.rc__item[data-module^="06-"] {
  --rc-accent: #8b5cf6;
}
.rc__item[data-module^="07-"] {
  --rc-accent: #ef4444;
}
.rc__item[data-module^="08-"] {
  --rc-accent: #14b8a6;
}
.rc__item[data-module^="09-"] {
  --rc-accent: #f97316;
}
.rc__item[data-module^="10-"] {
  --rc-accent: #3b82f6;
}
.rc__item[data-module^="11-"] {
  --rc-accent: #a855f7;
}
.rc__item[data-module^="12-"] {
  --rc-accent: #84cc16;
}

/* ─── Chip ─── */
.rc__chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  white-space: nowrap;
  max-width: 100%;
}

.rc--grid .rc__chip {
  white-space: normal;
  width: 100%;
}

.rc__chip:hover,
.rc__item--active .rc__chip {
  transform: translateY(-2px);
  border-color: var(--rc-accent);
  color: var(--rc-accent-strong);
  background: color-mix(in srgb, var(--rc-accent) 10%, var(--vp-c-bg));
  box-shadow:
    0 6px 14px color-mix(in srgb, var(--rc-accent) 18%, transparent),
    0 2px 4px rgba(0, 0, 0, 0.04);
}

.rc__chip:focus-visible {
  outline: 2px solid var(--rc-accent);
  outline-offset: 3px;
}

.rc__chip-icon {
  font-size: 0.95rem;
  line-height: 1;
}

.rc__chip-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rc__chip-arrow {
  font-size: 0.85rem;
  opacity: 0.5;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.rc__chip:hover .rc__chip-arrow,
.rc__item--active .rc__chip-arrow {
  transform: translateX(2px);
  opacity: 1;
}

/* ─── Preview popover (hover/focus) ─── */
.rc__preview {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%) translateY(4px);
  width: max(220px, 100%);
  max-width: 320px;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
  font-size: 0.78rem;
  font-weight: 500;
  line-height: 1.5;
  color: var(--vp-c-text-2);
  text-align: left;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 5;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0.18s;
}

/* Tooltip arrow */
.rc__preview::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
}

.rc__chip:hover ~ .rc__preview,
.rc__chip:focus-visible ~ .rc__preview,
.rc__item--active .rc__preview {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0s;
}

/* ─── Dark mode ─── */
.dark .rc {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 86%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-divider) 60%, transparent);
}

.dark .rc__chip {
  background: color-mix(in srgb, var(--vp-c-bg) 80%, transparent);
}

.dark .rc__preview {
  background: color-mix(in srgb, var(--vp-c-bg) 92%, transparent);
}

/* ─── Reduced motion ─── */
@media (prefers-reduced-motion: reduce) {
  .rc__chip,
  .rc__chip-arrow,
  .rc__preview {
    transition: none;
  }
  .rc__chip:hover,
  .rc__item--active .rc__chip {
    transform: none;
  }
}

/* ─── Mobile ─── */
@media (max-width: 540px) {
  .rc {
    padding: 14px 14px 12px;
  }
  .rc--grid .rc__list {
    grid-template-columns: 1fr;
  }
  .rc__chip {
    font-size: 0.8rem;
    padding: 7px 12px;
  }
}
</style>
