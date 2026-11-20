<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vitepress";
import {
  useReadingTime,
  calculateReadingTime,
  DEFAULT_WORDS_PER_MINUTE,
} from "../composables/useReadingTime";

const props = withDefaults(
  defineProps<{
    /** Words per minute (defaults to 200) */
    wpm?: number;
    /** Manual word count override */
    words?: number;
    /** Manual minutes override */
    minutes?: number;
    /** Whether to display word count alongside reading time */
    showWords?: boolean;
    /** Compact variant (hides wpm hint) */
    compact?: boolean;
    /** Custom text content to measure */
    content?: string;
    /** Current route path (optional override) */
    path?: string;
  }>(),
  {
    wpm: DEFAULT_WORDS_PER_MINUTE,
    words: undefined,
    minutes: undefined,
    showWords: true,
    compact: false,
    content: undefined,
    path: "",
  }
);

let route: { path: string } | undefined;
try {
  route = useRoute();
} catch {
  route = undefined;
}

const targetPath = computed(() => {
  if (props.path) return props.path;
  return route?.path || "";
});

const isHome = computed(() => {
  if (!targetPath.value && !route?.path) {
    // In unit test environments without route, do not treat as home
    return false;
  }
  const p = targetPath.value.trim();
  return p === "" || p === "/" || p === "index" || p === "/index.html";
});

const autoMeasurement = useReadingTime({
  wpm: props.wpm,
  sourceText: props.content,
});

const resolvedWords = computed(() => {
  if (props.words !== undefined) return props.words;
  if (props.content !== undefined) {
    return calculateReadingTime(props.content, props.wpm).words;
  }
  return autoMeasurement.words.value;
});

const resolvedMinutes = computed(() => {
  if (props.minutes !== undefined) return props.minutes;
  if (props.words !== undefined) {
    return calculateReadingTime(props.words, props.wpm).minutes;
  }
  if (props.content !== undefined) {
    return calculateReadingTime(props.content, props.wpm).minutes;
  }
  return autoMeasurement.minutes.value;
});

const resolvedText = computed(() => {
  const mins = resolvedMinutes.value;
  return mins === 1 ? "1 min read" : `${mins} min read`;
});

defineExpose({
  words: resolvedWords,
  minutes: resolvedMinutes,
  text: resolvedText,
  isHome,
});
</script>

<template>
  <div
    v-if="!isHome && resolvedMinutes > 0"
    class="sdm-reading-time"
    :class="{ 'sdm-reading-time--compact': compact }"
    role="status"
    :aria-label="`Estimated reading time: ${resolvedMinutes} minutes, ${resolvedWords} words`"
  >
    <span class="sdm-reading-time__badge">
      <svg
        class="sdm-reading-time__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
      <span class="sdm-reading-time__minutes">{{ resolvedText }}</span>
    </span>

    <span v-if="showWords && resolvedWords > 0" class="sdm-reading-time__words">
      • {{ resolvedWords.toLocaleString() }} words
    </span>

    <span
      v-if="!compact"
      class="sdm-reading-time__wpm-hint"
      title="Based on standard reading speed of 200 words per minute"
    >
      (200 wpm)
    </span>
  </div>
</template>

<style scoped>
.sdm-reading-time {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--vp-font-family-base, sans-serif);
  font-size: 0.82rem;
  color: var(--vp-c-text-2, #64748b);
  margin: 12px 0 16px 0;
  padding: 4px 10px;
  background-color: var(--vp-c-bg-soft, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 999px;
  width: fit-content;
  user-select: none;
  transition: border-color 0.2s ease;
}

.sdm-reading-time:hover {
  border-color: var(--vp-c-brand-1, #10b981);
}

.sdm-reading-time__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 500;
  color: var(--vp-c-text-1, #0f172a);
}

.sdm-reading-time__icon {
  width: 14px;
  height: 14px;
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-reading-time__minutes {
  font-weight: 600;
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-reading-time__words {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #64748b);
}

.sdm-reading-time__wpm-hint {
  font-size: 0.72rem;
  color: var(--vp-c-text-3, #94a3b8);
  cursor: help;
}

.sdm-reading-time--compact {
  padding: 2px 8px;
  font-size: 0.78rem;
}

@media print {
  .sdm-reading-time {
    display: none !important;
  }
}

/* Task 3.3.2: reduced-motion fallback for the pill's hover transition. */
@media (prefers-reduced-motion: reduce) {
  .sdm-reading-time,
  .sdm-reading-time * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
