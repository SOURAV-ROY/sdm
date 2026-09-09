<script setup lang="ts">
import { computed } from "vue";

/**
 * ConceptCard — A reusable glassmorphism card for displaying a single
 * system-design concept. Designed to be embedded directly inside
 * VitePress markdown pages.
 *
 * Usage (in any .md file):
 *
 *   <ConceptCard
 *     title="DNS Lookup"
 *     icon="🔍"
 *     difficulty="beginner"
 *     :tags="['networking', 'infrastructure']"
 *   >
 *     Domain Name System resolves human-readable names to IP addresses.
 *   </ConceptCard>
 *
 * The component is SSR-safe: no browser-only APIs are touched at render
 * time. Hover / animation behavior is pure CSS, so pre-rendered HTML
 * matches the hydrated result.
 */

const props = defineProps({
  /** Concept title — shown as the card heading. */
  title: {
    type: String,
    required: true,
  },
  /** Emoji or short glyph rendered above the title. */
  icon: {
    type: String,
    default: "",
  },
  /**
   * Difficulty level — drives the color-coded pill in the card header.
   * Allowed values: "beginner" | "intermediate" | "advanced".
   */
  difficulty: {
    type: String,
    default: "beginner",
    validator: (value: string) =>
      ["beginner", "intermediate", "advanced"].includes(value),
  },
  /** Optional list of free-form tags rendered as chips. */
  tags: {
    type: Array as () => string[],
    default: () => [],
  },
  /**
   * Optional accent color (any valid CSS color). Overrides the default
   * emerald gradient when provided — useful when grouping concepts by
   * module color.
   */
  accent: {
    type: String,
    default: "",
  },
});

// Normalize tags so authors can pass `tags="a, b, c"` (rare) OR :tags="['a','b']".
const tagList = computed<string[]>(() => {
  if (Array.isArray(props.tags)) return props.tags;
  if (typeof props.tags === "string") {
    return (props.tags as unknown as string)
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
});

// Stable custom-property string used by the scoped style block.
// We avoid injecting a `style` attribute to keep SSR output minimal.
const cssVars = computed(() => {
  const vars: Record<string, string> = {};
  if (props.accent) vars["--cc-accent"] = props.accent;
  return vars;
});
</script>

<template>
  <div class="concept-card" :data-difficulty="difficulty" :style="cssVars">
    <div class="concept-card__inner">
      <header v-if="icon || title || difficulty" class="concept-card__head">
        <span v-if="icon" class="concept-card__icon" aria-hidden="true">{{
          icon
        }}</span>

        <div class="concept-card__heading">
          <h3 v-if="title" class="concept-card__title">{{ title }}</h3>
          <span
            v-if="difficulty"
            class="concept-card__diff"
            :title="`Difficulty: ${difficulty}`"
            >{{ difficulty }}</span
          >
        </div>
      </header>

      <div v-if="$slots.default" class="concept-card__body">
        <slot />
      </div>

      <footer v-if="$slots.footer || tagList.length" class="concept-card__foot">
        <ul v-if="tagList.length" class="concept-card__tags" aria-label="Tags">
          <li v-for="tag in tagList" :key="tag" class="concept-card__tag">
            {{ tag }}
          </li>
        </ul>
        <div v-if="$slots.footer" class="concept-card__actions">
          <slot name="footer" />
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/*
 * Glassmorphism card. Variables fall back to the VitePress brand palette
 * defined in custom.css so the card automatically picks up light / dark
 * variants via prefers-color-scheme + .dark class.
 */
.concept-card {
  /* Default accent — overridden by inline style when `accent` prop is set. */
  --cc-accent: var(--vp-c-brand-1);
  --cc-accent-soft: color-mix(in srgb, var(--cc-accent) 15%, transparent);
  --cc-accent-strong: color-mix(in srgb, var(--cc-accent) 90%, #000 0%);

  position: relative;
  display: block;
  border-radius: 16px;
  padding: 1px; /* Gradient border via background-clip trick */
  background: linear-gradient(
    135deg,
    var(--cc-accent) 0%,
    color-mix(in srgb, var(--cc-accent) 40%, transparent) 50%,
    var(--vp-c-brand-2, #10b981) 100%
  );
  transition:
    transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 0.35s ease;
  will-change: transform;
  /* Allow the card to size to its grid cell */
  height: 100%;
}

.concept-card__inner {
  position: relative;
  height: 100%;
  border-radius: 15px;
  padding: 22px 22px 18px;
  background: var(--vp-c-bg-soft);
  /* Glassmorphism — subtle blur over content scrolling behind the card. */
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow: hidden;
}

/* Soft accent glow in the top-right corner — matches .framework-card aesthetic */
.concept-card__inner::after {
  content: "";
  position: absolute;
  top: -40px;
  right: -40px;
  width: 140px;
  height: 140px;
  background: radial-gradient(circle, var(--cc-accent-soft), transparent 70%);
  border-radius: 50%;
  pointer-events: none;
  transition: opacity 0.35s ease;
  opacity: 0.7;
}

/* Hover lift — pure CSS, works without JS hydration */
.concept-card:hover {
  transform: translateY(-6px);
  box-shadow:
    0 18px 40px color-mix(in srgb, var(--cc-accent) 18%, transparent),
    0 6px 12px rgba(0, 0, 0, 0.08);
}

.concept-card:hover .concept-card__inner::after {
  opacity: 1;
}

/* ───────── Header ───────── */
.concept-card__head {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.concept-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  font-size: 1.5rem;
  line-height: 1;
  border-radius: 12px;
  background: var(--cc-accent-soft);
  border: 1px solid color-mix(in srgb, var(--cc-accent) 30%, transparent);
}

.concept-card__heading {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.concept-card__title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--vp-c-text-1);
  /* Truncate neatly when wrapped in tight grids */
  word-break: break-word;
}

.concept-card__diff {
  align-self: flex-start;
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  background: var(--cc-accent-soft);
  color: var(--cc-accent-strong);
  border: 1px solid color-mix(in srgb, var(--cc-accent) 35%, transparent);
}

/* Difficulty color overrides — only the pill colors change */
.concept-card[data-difficulty="beginner"] {
  --cc-accent: #10b981;
}
.concept-card[data-difficulty="intermediate"] {
  --cc-accent: #f59e0b;
}
.concept-card[data-difficulty="advanced"] {
  --cc-accent: #ef4444;
}

/* ───────── Body ───────── */
.concept-card__body {
  font-size: 0.92rem;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.concept-card__body :deep(p) {
  margin: 0 0 8px;
}
.concept-card__body :deep(p:last-child) {
  margin-bottom: 0;
}
.concept-card__body :deep(ul),
.concept-card__body :deep(ol) {
  margin: 6px 0;
  padding-left: 1.2em;
}
.concept-card__body :deep(code) {
  font-size: 0.85em;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  padding: 1px 5px;
}
.concept-card__body :deep(a) {
  color: var(--vp-c-brand-1);
  text-decoration: none;
  border-bottom: 1px dashed
    color-mix(in srgb, var(--vp-c-brand-1) 50%, transparent);
}
.concept-card__body :deep(a:hover) {
  border-bottom-style: solid;
}

/* ───────── Footer ───────── */
.concept-card__foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px dashed var(--vp-c-divider);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.concept-card__tags {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.concept-card__tag {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
}

.concept-card__actions {
  display: inline-flex;
  gap: 8px;
}
.concept-card__actions :deep(a) {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--cc-accent-strong);
  text-decoration: none;
}
.concept-card__actions :deep(a:hover) {
  text-decoration: underline;
}

/* ───────── Dark mode ───────── */
.dark .concept-card__inner {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 90%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-divider) 60%, transparent);
}
.dark .concept-card__inner::after {
  opacity: 0.9;
}

/* Reduce motion preference — keep the lift, drop the transition */
@media (prefers-reduced-motion: reduce) {
  .concept-card,
  .concept-card__inner::after {
    transition: none;
  }
  .concept-card:hover {
    transform: none;
  }
}
</style>
