<script setup lang="ts">
import {
  useTimelineStep,
  DEFAULT_TIMELINE_STEPS,
  type TimelineStepConfig,
} from "../composables/useTimelineStep";

/**
 * TimelineStep — An interactive 8-step framework navigator. Renders
 * an animated horizontal stepper that highlights the section the reader
 * is currently viewing and lets them click to jump.
 *
 * Usage (in any case study or framework-driven .md):
 *
 *   <TimelineStep />
 *
 * Or with a custom step list:
 *
 *   <TimelineStep :steps="[
 *     { id: 'requirements', short: '1', label: 'Requirements', icon: '📋' },
 *     ...
 *   ]" />
 *
 * The component is self-wrapping with <ClientOnly> internally so it
 * never touches the DOM during SSR. Heading anchors must already exist
 * in the page — the component only observes them and scrolls to them.
 */

withDefaults(
  defineProps<{
    /**
     * Ordered list of steps to render. Defaults to the canonical
     * 8-step framework from OPTIMIZATION-TASKS.md.
     */
    steps?: readonly TimelineStepConfig[];
    /** Heading rendered above the stepper. */
    title?: string;
    /** Subtitle / hint shown next to the title. */
    subtitle?: string;
    /** Sticky offset (px) when the user clicks a step. */
    scrollOffset?: number;
    /** Visual variant — `horizontal` (default) or `compact`. */
    variant?: "horizontal" | "compact";
  }>(),
  {
    steps: () => DEFAULT_TIMELINE_STEPS,
    title: "System Design Framework",
    subtitle: "Jump to any step",
    scrollOffset: 80,
    variant: "horizontal",
  }
);

const timeline = useTimelineStep(DEFAULT_TIMELINE_STEPS);

function handleClick(idx: number) {
  timeline.scrollTo(idx);
  timeline.setActive(idx);
}
</script>

<template>
  <ClientOnly>
    <nav
      class="tl-stepper"
      :class="[`tl-stepper--${variant}`]"
      role="navigation"
      :aria-label="title"
    >
      <header v-if="title || subtitle" class="tl-stepper__head">
        <h4 v-if="title" class="tl-stepper__title">{{ title }}</h4>
        <p v-if="subtitle" class="tl-stepper__subtitle">{{ subtitle }}</p>
      </header>

      <ol class="tl-stepper__list">
        <li
          v-for="(step, idx) in steps"
          :key="step.id"
          class="tl-stepper__item"
          :class="{
            'tl-stepper__item--active': timeline.activeIndex.value === idx,
            'tl-stepper__item--done': timeline.activeIndex.value > idx,
          }"
        >
          <button
            type="button"
            class="tl-stepper__dot"
            :aria-current="
              timeline.activeIndex.value === idx ? 'step' : undefined
            "
            :aria-label="`Jump to step ${idx + 1}: ${step.label}`"
            :title="`${idx + 1}. ${step.label}`"
            @click="handleClick(idx)"
          >
            <span class="tl-stepper__dot-inner">
              <span
                v-if="step.icon"
                class="tl-stepper__icon"
                aria-hidden="true"
              >
                {{ step.icon }}
              </span>
              <span v-else class="tl-stepper__num">{{ step.short }}</span>
            </span>
          </button>
          <span class="tl-stepper__label">{{ step.label }}</span>
        </li>
      </ol>

      <div class="tl-stepper__progress" aria-hidden="true">
        <div
          class="tl-stepper__progress-fill"
          :style="{ width: `${timeline.progressPercent.value}%` }"
        />
      </div>
    </nav>

    <template #fallback>
      <!-- SSR placeholder — minimal markup, no client-only logic -->
      <div class="tl-stepper tl-stepper--placeholder" aria-hidden="true">
        <div class="tl-stepper__skeleton" />
      </div>
    </template>
  </ClientOnly>
</template>

<style scoped>
/*
 * Horizontal stepper — glassmorphism card that sits at the top of a
 * case study. Animates dot fills + a progress bar as the reader
 * scrolls through the 8 sections.
 */
.tl-stepper {
  --tl-accent: var(--vp-c-brand-1, #10b981);
  --tl-accent-soft: color-mix(in srgb, var(--tl-accent) 18%, transparent);
  --tl-accent-strong: color-mix(in srgb, var(--tl-accent) 85%, #000 0%);
  --tl-divider: var(--vp-c-divider);

  position: relative;
  margin: 24px 0 32px;
  padding: 18px 20px 14px;
  border: 1px solid var(--tl-divider);
  border-radius: 16px;
  background: color-mix(in srgb, var(--vp-c-bg-soft) 92%, transparent);
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.04);
}

/* ─── Header ───────────────────────────────────────────────────────────── */
.tl-stepper__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 16px;
  margin: 0 0 14px;
}

.tl-stepper__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: var(--vp-c-text-1);
}

.tl-stepper__subtitle {
  margin: 0;
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
}

/* ─── List ─────────────────────────────────────────────────────────────── */
.tl-stepper__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  /* Auto-fit: collapses gracefully on narrow screens. */
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 0;
  position: relative;
}

.tl-stepper__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 0 2px;
  position: relative;
  z-index: 1;
}

/* Connector line between dots — drawn via pseudo-element */
.tl-stepper__item::before {
  content: "";
  position: absolute;
  top: 16px;
  left: -50%;
  width: 100%;
  height: 2px;
  background: var(--tl-divider);
  z-index: -1;
}

.tl-stepper__item:first-child::before {
  display: none;
}

.tl-stepper__item--done::before {
  background: var(--tl-accent);
}

/* ─── Dot button ───────────────────────────────────────────────────────── */
.tl-stepper__dot {
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  transition: transform 0.2s ease;
}

.tl-stepper__dot:hover {
  transform: scale(1.08);
}

.tl-stepper__dot:focus-visible {
  outline: 2px solid var(--tl-accent);
  outline-offset: 3px;
}

.tl-stepper__dot-inner {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--vp-c-bg);
  border: 2px solid var(--tl-divider);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--vp-c-text-2);
  transition: all 0.25s ease;
}

.tl-stepper__item--done .tl-stepper__dot-inner {
  background: var(--tl-accent);
  border-color: var(--tl-accent);
  color: #fff;
}

.tl-stepper__item--active .tl-stepper__dot-inner {
  background: var(--vp-c-bg);
  border-color: var(--tl-accent);
  color: var(--tl-accent-strong);
  box-shadow:
    0 0 0 4px var(--tl-accent-soft),
    0 4px 10px color-mix(in srgb, var(--tl-accent) 25%, transparent);
  transform: scale(1.05);
}

.tl-stepper__icon {
  font-size: 0.95rem;
  line-height: 1;
}

.tl-stepper__num {
  font-variant-numeric: tabular-nums;
}

/* ─── Label ────────────────────────────────────────────────────────────── */
.tl-stepper__label {
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--vp-c-text-2);
  max-width: 90px;
  word-break: break-word;
}

.tl-stepper__item--active .tl-stepper__label {
  color: var(--vp-c-text-1);
}

.tl-stepper__item--done .tl-stepper__label {
  color: var(--vp-c-text-1);
}

/* ─── Progress bar ─────────────────────────────────────────────────────── */
.tl-stepper__progress {
  margin-top: 12px;
  height: 4px;
  border-radius: 999px;
  background: var(--tl-divider);
  overflow: hidden;
}

.tl-stepper__progress-fill {
  height: 100%;
  background: linear-gradient(
    90deg,
    var(--tl-accent) 0%,
    var(--vp-c-brand-2, #6366f1) 100%
  );
  border-radius: 999px;
  transition: width 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* ─── Compact variant — hides labels, smaller dots ─────────────────────── */
.tl-stepper--compact .tl-stepper__label {
  display: none;
}

.tl-stepper--compact .tl-stepper__dot {
  width: 28px;
  height: 28px;
}

.tl-stepper--compact .tl-stepper__dot-inner {
  width: 24px;
  height: 24px;
  font-size: 0.72rem;
}

.tl-stepper--compact .tl-stepper__item::before {
  top: 13px;
}

/* ─── Skeleton (SSR fallback) ──────────────────────────────────────────── */
.tl-stepper--placeholder .tl-stepper__skeleton {
  height: 78px;
  border-radius: 16px;
  background: linear-gradient(
    90deg,
    var(--vp-c-divider) 0%,
    color-mix(in srgb, var(--vp-c-divider) 50%, transparent) 50%,
    var(--vp-c-divider) 100%
  );
  background-size: 200% 100%;
  animation: tl-shimmer 1.6s ease-in-out infinite;
}

@keyframes tl-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* ─── Dark mode ─── */
.dark .tl-stepper {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 86%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-divider) 60%, transparent);
}

.dark .tl-stepper__dot-inner {
  background: color-mix(in srgb, var(--vp-c-bg) 80%, transparent);
}

/* ─── Reduced motion ─── */
@media (prefers-reduced-motion: reduce) {
  .tl-stepper__dot,
  .tl-stepper__dot-inner,
  .tl-stepper__progress-fill {
    transition: none;
  }
  .tl-stepper__dot:hover,
  .tl-stepper__item--active .tl-stepper__dot-inner {
    transform: none;
  }
  .tl-stepper--placeholder .tl-stepper__skeleton {
    animation: none;
  }
}

/* ─── Mobile ─── */
@media (max-width: 540px) {
  .tl-stepper {
    padding: 14px 12px 10px;
  }
  .tl-stepper__list {
    /* 4 columns × 2 rows when squeezed — keeps everything readable */
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px 0;
  }
  .tl-stepper__label {
    font-size: 0.65rem;
    max-width: 60px;
  }
}
</style>
