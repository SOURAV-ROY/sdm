<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { XP_AWARDS, XP_CHANGED_EVENT, useXp } from "../composables/useXp";

const { enabled, total, awardCount, enable, disable, reset } = useXp();

const recent = ref<{ delta: number; source: string; id: string } | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;
const toastId = "sdm-xp-toast";

function handleXpChanged(event: Event) {
  const detail = (
    event as CustomEvent<{ delta: number; source: string; id: string }>
  ).detail;
  recent.value = { delta: detail.delta, source: detail.source, id: detail.id };
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    recent.value = null;
  }, 2400);
}

onMounted(() => {
  if (typeof window !== "undefined") {
    window.addEventListener(XP_CHANGED_EVENT, handleXpChanged);
  }
});

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (typeof window !== "undefined") {
    window.removeEventListener(XP_CHANGED_EVENT, handleXpChanged);
  }
});

const sourceLabel: Record<string, string> = {
  page: "Page read",
  quiz: "Quiz passed",
  viz: "Visualizer",
};
</script>

<template>
  <aside class="sdm-xp-badge" aria-label="Experience points">
    <div v-if="enabled" class="sdm-xp-badge__on">
      <span class="sdm-xp-badge__bolt" aria-hidden="true">⚡</span>
      <span class="sdm-xp-badge__total">{{ total }} XP</span>
      <span class="sdm-xp-badge__count" :title="`${awardCount} items rewarded`">
        {{ awardCount }}
      </span>
      <button
        type="button"
        class="sdm-xp-badge__toggle"
        aria-label="Turn off XP tracking"
        title="Turn off XP tracking"
        @click="disable"
      >
        off
      </button>
    </div>
    <button
      v-else
      type="button"
      class="sdm-xp-badge__enable"
      :title="`Opt in to XP: ${XP_AWARDS.page} per page, ${XP_AWARDS.quiz} per quiz, ${XP_AWARDS.viz} per visualizer`"
      @click="enable"
    >
      <span aria-hidden="true">⚡</span> Enable XP
    </button>

    <span
      :id="toastId"
      class="sdm-xp-badge__status"
      role="status"
      aria-live="polite"
    >
      <template v-if="recent">
        +{{ recent.delta }} XP ·
        {{ sourceLabel[recent.source] || recent.source }}
      </template>
    </span>

    <button
      v-if="enabled && awardCount > 0"
      type="button"
      class="sdm-xp-badge__reset"
      aria-label="Reset all XP"
      title="Reset all XP"
      @click="reset"
    >
      reset
    </button>
  </aside>
</template>

<style scoped>
.sdm-xp-badge {
  position: fixed;
  bottom: 18px;
  left: 18px;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  font-size: 12px;
}

.sdm-xp-badge__on,
.sdm-xp-badge__enable {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  padding: 6px 11px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.sdm-xp-badge__enable {
  cursor: pointer;
  color: var(--vp-c-text-2);
}

.sdm-xp-badge__bolt {
  color: var(--sdm-text-warning);
}

.sdm-xp-badge__total {
  font-weight: 700;
}

.sdm-xp-badge__count {
  border-radius: 999px;
  padding: 0 6px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 10px;
}

.sdm-xp-badge__toggle,
.sdm-xp-badge__reset {
  border: 0;
  padding: 0;
  background: none;
  color: var(--vp-c-text-3);
  font-size: 10px;
  cursor: pointer;
  text-decoration: underline;
}

.sdm-xp-badge__toggle:hover,
.sdm-xp-badge__reset:hover,
.sdm-xp-badge__enable:hover {
  color: var(--vp-c-brand-1);
}

.sdm-xp-badge__toggle:focus-visible,
.sdm-xp-badge__reset:focus-visible,
.sdm-xp-badge__enable:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-xp-badge__status {
  position: absolute;
  bottom: 100%;
  left: 0;
  margin-bottom: 6px;
  border-radius: 6px;
  padding: 4px 8px;
  background: var(--sdm-brand-solid);
  color: #fff;
  font-size: 11px;
  white-space: nowrap;
  opacity: 0;
  transform: translateY(4px);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
  pointer-events: none;
}

.sdm-xp-badge__status:not(:empty) {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-xp-badge__status {
    transition: none;
  }
}

@media print {
  .sdm-xp-badge {
    display: none !important;
  }
}
</style>
