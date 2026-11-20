<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { STREAK_CHANGED_EVENT, useStreak } from "../composables/useStreak";

const { enabled, count, best, visitedToday, enable, disable, reset } =
  useStreak();

const recent = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;
const statusId = "sdm-streak-toast";

function handleStreakChanged(event: Event) {
  const detail = (event as CustomEvent<{ gained?: number }>).detail;
  if (!detail?.gained) return;
  recent.value = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    recent.value = false;
  }, 2400);
}

onMounted(() => {
  if (typeof window !== "undefined") {
    window.addEventListener(STREAK_CHANGED_EVENT, handleStreakChanged);
  }
});

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (typeof window !== "undefined") {
    window.removeEventListener(STREAK_CHANGED_EVENT, handleStreakChanged);
  }
});

const label = computed(() =>
  count.value === 1 ? "1 day streak" : `${count.value} day streak`
);
</script>

<template>
  <aside class="sdm-streak-badge" aria-label="Daily visit streak">
    <div v-if="enabled && count > 0" class="sdm-streak-badge__on">
      <span class="sdm-streak-badge__flame" aria-hidden="true">🔥</span>
      <span class="sdm-streak-badge__count">{{ label }}</span>
      <span
        v-if="best > count"
        class="sdm-streak-badge__best"
        :title="`Best streak: ${best} days`"
      >
        best {{ best }}
      </span>
      <button
        type="button"
        class="sdm-streak-badge__toggle"
        aria-label="Turn off streak tracking"
        title="Turn off streak tracking"
        @click="disable"
      >
        off
      </button>
    </div>
    <button
      v-else-if="!enabled"
      type="button"
      class="sdm-streak-badge__enable"
      title="Opt in to a daily-visit streak (local only)"
      @click="enable"
    >
      <span aria-hidden="true">🔥</span> Enable streak
    </button>

    <span
      :id="statusId"
      class="sdm-streak-badge__status"
      role="status"
      aria-live="polite"
    >
      <template v-if="recent">
        {{ visitedToday ? "Streak recorded" : "Streak updated" }} · {{ label }}
      </template>
    </span>

    <button
      v-if="enabled && count > 0"
      type="button"
      class="sdm-streak-badge__reset"
      aria-label="Reset streak"
      title="Reset streak"
      @click="reset"
    >
      reset
    </button>
  </aside>
</template>

<style scoped>
.sdm-streak-badge {
  position: fixed;
  bottom: 84px;
  left: 18px;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  font-size: 12px;
}

.sdm-streak-badge__on,
.sdm-streak-badge__enable {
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

.sdm-streak-badge__enable {
  cursor: pointer;
  color: var(--vp-c-text-2);
}

.sdm-streak-badge__flame {
  font-size: 13px;
}

.sdm-streak-badge__count {
  font-weight: 700;
}

.sdm-streak-badge__best {
  border-radius: 999px;
  padding: 0 6px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 10px;
}

.sdm-streak-badge__toggle,
.sdm-streak-badge__reset {
  border: 0;
  padding: 0;
  background: none;
  color: var(--vp-c-text-3);
  font-size: 10px;
  cursor: pointer;
  text-decoration: underline;
}

.sdm-streak-badge__toggle:hover,
.sdm-streak-badge__reset:hover,
.sdm-streak-badge__enable:hover {
  color: var(--vp-c-brand-1);
}

.sdm-streak-badge__toggle:focus-visible,
.sdm-streak-badge__reset:focus-visible,
.sdm-streak-badge__enable:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-streak-badge__status {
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

.sdm-streak-badge__status:not(:empty) {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-streak-badge__status {
    transition: none;
  }
}

@media print {
  .sdm-streak-badge {
    display: none !important;
  }
}
</style>
