<script setup lang="ts">
import { computed } from "vue";
import {
  DIFFICULTY_LEVELS,
  difficultyTooltip,
  getDifficultyMeta,
  normalizeDifficulty,
  type DifficultyLevel,
} from "../composables/useDifficulty";

/**
 * DifficultyBadge — A small color-coded chip that summarizes how hard
 * a page is. Renders an icon + short label, plus a hover/focus tooltip
 * describing the assumed prior knowledge.
 *
 * Usage (in any .md file):
 *
 *   <DifficultyBadge level="beginner" />
 *   <DifficultyBadge level="intermediate" />
 *   <DifficultyBadge level="advanced" />
 *
 * Or just:
 *
 *   <DifficultyBadge />  <!-- defaults to "intermediate" -->
 *
 * The chip is fully accessible (keyboard-focusable, `aria-describedby`
 * for screen readers) and respects `prefers-reduced-motion`.
 */

const props = withDefaults(
  defineProps<{
    /**
     * Difficulty level. One of `"beginner" | "intermediate" | "advanced"`.
     * Invalid values are coerced to `"intermediate"`.
     */
    level?: DifficultyLevel | string;
    /** Render the longer description inline below the chip. */
    showDescription?: boolean;
    /** Visual size — `sm` (default) or `lg` for hero headers. */
    size?: "sm" | "lg";
  }>(),
  {
    level: "intermediate",
    showDescription: false,
    size: "sm",
  }
);

const meta = computed(() =>
  getDifficultyMeta(normalizeDifficulty(props.level))
);
const tooltip = computed(() =>
  difficultyTooltip(normalizeDifficulty(props.level))
);
const normalizedLevel = computed(() => normalizeDifficulty(props.level));

// Stable id for `aria-describedby` linkage. Vue 3's `useId()` would
// work too, but we keep zero extra imports for bundle size.
const tooltipId = `diff-badge-tooltip-${Math.random().toString(36).slice(2, 9)}`;

// Surface the canonical list for any consumers who want to enumerate.
defineExpose({ DIFFICULTY_LEVELS });
</script>

<template>
  <span
    class="diff-badge"
    :class="[`diff-badge--${normalizedLevel}`, `diff-badge--${size}`]"
    :data-level="normalizedLevel"
    role="img"
    :aria-label="`Difficulty: ${meta.label} — ${meta.experienceYears} experience`"
    :aria-describedby="showDescription ? undefined : tooltipId"
  >
    <span class="diff-badge__icon" aria-hidden="true">{{ meta.icon }}</span>
    <span class="diff-badge__label">{{ meta.label }}</span>
    <span class="diff-badge__years" aria-hidden="true">
      · {{ meta.experienceYears }}
    </span>

    <!-- Tooltip — always rendered, shown on hover/focus via CSS. -->
    <span :id="tooltipId" class="diff-badge__tooltip" role="tooltip">
      <strong class="diff-badge__tooltip-title">{{ meta.label }}</strong>
      <span class="diff-badge__tooltip-years">
        {{ meta.experienceYears }} experience
      </span>
      <span class="diff-badge__tooltip-desc">{{ meta.description }}</span>
      <span class="diff-badge__tooltip-prereq">
        <em>Prerequisites:</em> {{ meta.prerequisites }}
      </span>
    </span>

    <!-- Optional inline description below the chip -->
    <span v-if="showDescription" class="diff-badge__inline">
      {{ meta.description }}
    </span>
  </span>
</template>

<style scoped>
/*
 * Difficulty chip — color-coded by level via the --badge-color custom
 * property set inline by the [data-level] selectors below.
 */
.diff-badge {
  --badge-color: var(--vp-c-text-2);
  --badge-color-soft: color-mix(in srgb, var(--badge-color) 18%, transparent);
  --badge-color-strong: color-mix(in srgb, var(--badge-color) 85%, #000 0%);

  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: var(--badge-color-soft);
  color: var(--badge-color-strong);
  border: 1px solid color-mix(in srgb, var(--badge-color) 32%, transparent);
  cursor: help;
  vertical-align: middle;
  white-space: nowrap;
  line-height: 1.4;
  /* Prevent layout shift on hover. */
  transform-origin: center;
  transition: transform 0.15s ease;
}

.diff-badge:hover,
.diff-badge:focus-within {
  transform: translateY(-1px);
}

/* Focus ring — only on keyboard focus, not click. */
.diff-badge:focus-within {
  outline: 2px solid var(--badge-color);
  outline-offset: 3px;
}

/* ─── Color variants ─── */
.diff-badge[data-level="beginner"] {
  --badge-color: #10b981; /* emerald */
}
.diff-badge[data-level="intermediate"] {
  --badge-color: #f59e0b; /* amber */
}
.diff-badge[data-level="advanced"] {
  --badge-color: #ef4444; /* red */
}

/* ─── Sizes ─── */
.diff-badge--sm {
  font-size: 0.7rem;
  padding: 3px 9px;
}
.diff-badge--lg {
  font-size: 0.95rem;
  padding: 6px 16px;
  border-radius: 999px;
}
.diff-badge--lg .diff-badge__icon {
  font-size: 1.05rem;
}

.diff-badge__icon {
  font-size: 0.85rem;
  line-height: 1;
  /* Slightly dimmed so it doesn't overpower the label */
  opacity: 0.9;
}

.diff-badge__label {
  font-variant-numeric: tabular-nums;
}

.diff-badge__years {
  font-weight: 600;
  opacity: 0.7;
  font-size: 0.95em;
  letter-spacing: 0;
  text-transform: none;
}

/* ─── Tooltip ─── */
.diff-badge__tooltip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%) translateY(4px);
  width: max(240px, 22ch);
  max-width: 320px;
  padding: 12px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
  backdrop-filter: blur(12px) saturate(140%);
  -webkit-backdrop-filter: blur(12px) saturate(140%);
  box-shadow:
    0 12px 28px rgba(0, 0, 0, 0.14),
    0 4px 10px rgba(0, 0, 0, 0.06);
  color: var(--vp-c-text-2);
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  text-align: left;
  line-height: 1.5;
  white-space: normal;
  display: flex;
  flex-direction: column;
  gap: 6px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 30;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0.18s;
}

/* Arrow */
.diff-badge__tooltip::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
}

.diff-badge:hover .diff-badge__tooltip,
.diff-badge:focus-within .diff-badge__tooltip {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease,
    visibility 0s linear 0s;
}

.diff-badge__tooltip-title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--badge-color-strong);
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.diff-badge__tooltip-years {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--vp-c-text-2);
  opacity: 0.85;
}

.diff-badge__tooltip-desc {
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
}

.diff-badge__tooltip-prereq {
  font-size: 0.74rem;
  padding-top: 6px;
  border-top: 1px dashed var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.diff-badge__tooltip-prereq em {
  font-style: normal;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin-right: 4px;
}

/* ─── Inline description (when showDescription=true) ─── */
.diff-badge__inline {
  display: block;
  margin-top: 8px;
  padding: 8px 12px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  line-height: 1.5;
  width: 100%;
  white-space: normal;
}

/* ─── Dark mode ─── */
.dark .diff-badge__tooltip {
  background: color-mix(in srgb, var(--vp-c-bg) 92%, transparent);
}

/* ─── Reduced motion ─── */
@media (prefers-reduced-motion: reduce) {
  .diff-badge,
  .diff-badge__tooltip {
    transition: none;
  }
  .diff-badge:hover,
  .diff-badge:focus-within {
    transform: none;
  }
}

/* ─── Print ─── */
@media print {
  .diff-badge__tooltip,
  .diff-badge__inline {
    display: none;
  }
}
</style>
