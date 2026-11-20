<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { HEATMAP_CHANGED_EVENT, useHeatmap } from "../composables/useHeatmap";

const { enabled, data, refresh, enable, disable, reset } = useHeatmap();

// Task 3.3.4 — stable id for the hidden heatmap description.
const heatmapDescriptionId = `sdm-heatmap-${useId()}`;

const justEnabled = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

function handleChanged() {
  justEnabled.value = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => (justEnabled.value = false), 2000);
}

const levelLabel = (level: number) => `Contribution level ${level}`;

const tooltipFor = (day: { key: string; count: number }) =>
  `${day.key}: ${day.count} contribution${day.count === 1 ? "" : "s"}`;

onMounted(() => {
  refresh();
  if (typeof window !== "undefined") {
    window.addEventListener(HEATMAP_CHANGED_EVENT, handleChanged);
  }
});

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (typeof window !== "undefined") {
    window.removeEventListener(HEATMAP_CHANGED_EVENT, handleChanged);
  }
});

const weekdayLabels = computed(() => ["Mon", "Wed", "Fri"]);
</script>

<template>
  <section class="sdm-heatmap" aria-labelledby="sdm-heatmap-title">
    <header class="sdm-heatmap__head">
      <h3 id="sdm-heatmap-title">Contribution heatmap</h3>
      <button
        v-if="!enabled"
        type="button"
        class="sdm-heatmap__enable"
        @click="enable"
      >
        <span aria-hidden="true">📊</span> Enable heatmap
      </button>
      <button
        v-else
        type="button"
        class="sdm-heatmap__disable"
        @click="disable"
      >
        Disable
      </button>
    </header>

    <p class="sdm-heatmap__note">
      Optional, local-only activity over the last 90 days. Nothing leaves this
      browser.
    </p>

    <template v-if="enabled">
      <div class="sdm-heatmap__stats">
        <span
          ><strong>{{ data.total }}</strong> contributions</span
        >
        <span
          ><strong>{{ data.activeDays }}</strong> active days</span
        >
        <span
          ><strong>{{ data.longestRun }}</strong> day best run</span
        >
      </div>

      <p :id="heatmapDescriptionId" class="sdm-sr-only">
        Contribution heatmap for the last 90 days: {{ data.total }} total
        contributions across {{ data.activeDays }} active days, with a longest
        streak of {{ data.longestRun }} days. Darker cells mean more activity on
        that day.
      </p>
      <div
        class="sdm-heatmap__grid"
        role="img"
        :aria-label="`Contribution heatmap: ${data.total} contributions over 90 days`"
        :aria-describedby="heatmapDescriptionId"
      >
        <div class="sdm-heatmap__weekdays" aria-hidden="true">
          <span v-for="label in weekdayLabels" :key="label">{{ label }}</span>
        </div>
        <div class="sdm-heatmap__cells">
          <span
            v-for="day in data.days"
            :key="day.key"
            class="sdm-heatmap__cell"
            :class="`sdm-heatmap__cell--${day.level}`"
            :title="tooltipFor(day)"
            :aria-label="tooltipFor(day)"
          />
        </div>
      </div>

      <div class="sdm-heatmap__legend" aria-hidden="true">
        <span>Less</span>
        <span
          v-for="level in 5"
          :key="level"
          class="sdm-heatmap__cell"
          :class="`sdm-heatmap__cell--${level - 1}`"
          :title="levelLabel(level - 1)"
        />
        <span>More</span>
      </div>

      <button
        v-if="data.total > 0"
        type="button"
        class="sdm-heatmap__reset"
        @click="reset"
      >
        Reset heatmap
      </button>
    </template>

    <span class="sdm-heatmap__status" role="status" aria-live="polite">
      <template v-if="justEnabled">Heatmap enabled.</template>
    </span>
  </section>
</template>

<style scoped>
.sdm-heatmap {
  margin-top: 24px;
}

.sdm-heatmap__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sdm-heatmap__head h3 {
  margin: 0;
}

.sdm-heatmap__enable,
.sdm-heatmap__disable,
.sdm-heatmap__reset {
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  padding: 6px 12px;
  background: var(--vp-c-bg);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  cursor: pointer;
}

.sdm-heatmap__disable,
.sdm-heatmap__reset {
  border-color: var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.sdm-heatmap__enable:focus-visible,
.sdm-heatmap__disable:focus-visible,
.sdm-heatmap__reset:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-heatmap__note {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.sdm-heatmap__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-bottom: 12px;
}

.sdm-heatmap__stats strong {
  color: var(--vp-c-text-1);
  font-size: 15px;
}

.sdm-heatmap__grid {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.sdm-heatmap__weekdays {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  font-size: 9px;
  color: var(--vp-c-text-3);
  padding: 1px 0;
  flex: none;
}

.sdm-heatmap__cells {
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(7, 11px);
  gap: 3px;
}

.sdm-heatmap__cell {
  width: 11px;
  height: 11px;
  border-radius: 2px;
  background: var(--vp-c-bg-soft);
  outline: 1px solid var(--vp-c-divider);
}

.sdm-heatmap__cell--1 {
  background: rgba(16, 185, 129, 0.28);
}
.sdm-heatmap__cell--2 {
  background: rgba(16, 185, 129, 0.5);
}
.sdm-heatmap__cell--3 {
  background: rgba(16, 185, 129, 0.75);
}
.sdm-heatmap__cell--4 {
  background: #047857;
}

.sdm-heatmap__legend {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: 10px;
  color: var(--vp-c-text-3);
}

.sdm-heatmap__status {
  font-size: 12px;
  color: var(--vp-c-brand-1);
}

@media print {
  .sdm-heatmap__enable,
  .sdm-heatmap__disable,
  .sdm-heatmap__reset,
  .sdm-heatmap__status {
    display: none !important;
  }
}
</style>
