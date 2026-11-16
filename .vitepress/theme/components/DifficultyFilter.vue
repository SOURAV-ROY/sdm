<script setup lang="ts">
import { computed } from "vue";
import {
  useDifficultyFilter,
  type DifficultyFilter,
} from "../composables/useDifficultyFilter";

const props = withDefaults(
  defineProps<{
    /** Initial active filter */
    modelValue?: DifficultyFilter;
    /** Whether to show topic count badge */
    showCount?: boolean;
  }>(),
  {
    modelValue: undefined,
    showCount: true,
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: DifficultyFilter): void;
  (e: "change", value: DifficultyFilter): void;
}>();

const { currentFilter, stats, options, setFilter, resetFilter } =
  useDifficultyFilter();

if (props.modelValue !== undefined) {
  setFilter(props.modelValue);
}

function handleSelect(filter: DifficultyFilter) {
  setFilter(filter);
  emit("update:modelValue", filter);
  emit("change", filter);
}

const activeOption = computed(() => {
  return options.find((opt) => opt.id === currentFilter.value) || options[0];
});

defineExpose({
  currentFilter,
  stats,
  setFilter,
  resetFilter,
});
</script>

<template>
  <div
    class="sdm-difficulty-filter"
    role="region"
    aria-label="Sidebar difficulty filter"
  >
    <!-- Header: Title on Left, Reset on Right (Never Collide) -->
    <div class="sdm-difficulty-filter__header">
      <div class="sdm-difficulty-filter__title-wrap">
        <svg
          class="sdm-difficulty-filter__icon"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            d="M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.128.334L10 8.692V13.5a.5.5 0 0 1-.342.474l-3 1A.5.5 0 0 1 6 14.5V8.692L1.628 3.834A.5.5 0 0 1 1.5 3.5v-2z"
          />
        </svg>
        <span class="sdm-difficulty-filter__title">Difficulty</span>
      </div>

      <button
        v-if="currentFilter !== 'all'"
        type="button"
        class="sdm-difficulty-filter__reset"
        title="Reset filter to show all topics"
        @click="handleSelect('all')"
      >
        ✕ Reset
      </button>
    </div>

    <!-- Status counter line: clean separate row, impossible to overlap -->
    <div
      v-if="showCount && stats.total > 0"
      class="sdm-difficulty-filter__status-row"
    >
      <span class="sdm-difficulty-filter__status-label">
        {{
          currentFilter === "all"
            ? "All chapters"
            : `${activeOption.label} chapters`
        }}
      </span>
      <span
        class="sdm-difficulty-filter__count"
        :title="`Showing ${stats.visible} of ${stats.total} chapters`"
      >
        {{ stats.visible }}/{{ stats.total }}
      </span>
    </div>

    <!-- Options List (Vertical 1-Column, 100% full width, zero text cut off) -->
    <div
      class="sdm-difficulty-filter__buttons"
      role="radiogroup"
      aria-label="Filter chapters by difficulty"
    >
      <button
        v-for="opt in options"
        :key="opt.id"
        type="button"
        class="sdm-difficulty-filter__btn"
        :class="[`btn--${opt.id}`, { 'is-active': currentFilter === opt.id }]"
        role="radio"
        :aria-checked="currentFilter === opt.id"
        :title="opt.description"
        @click="handleSelect(opt.id)"
      >
        <div class="sdm-difficulty-filter__btn-left">
          <span class="sdm-difficulty-filter__btn-icon" aria-hidden="true">
            {{ opt.icon }}
          </span>
          <span class="sdm-difficulty-filter__btn-label">{{ opt.label }}</span>
        </div>

        <div class="sdm-difficulty-filter__btn-right">
          <span
            v-if="currentFilter === opt.id"
            class="sdm-difficulty-filter__check"
            aria-hidden="true"
          >
            ✓
          </span>
        </div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.sdm-difficulty-filter {
  margin: 6px 0 20px 0;
  padding: 12px;
  background-color: var(--vp-c-bg-soft, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  font-family: var(--vp-font-family-base, sans-serif);
  user-select: none;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

:root.dark .sdm-difficulty-filter {
  background-color: rgba(255, 255, 255, 0.03);
  border-color: rgba(255, 255, 255, 0.08);
}

/* Header */
.sdm-difficulty-filter__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  width: 100%;
  box-sizing: border-box;
}

.sdm-difficulty-filter__title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.sdm-difficulty-filter__icon {
  width: 13px;
  height: 13px;
  color: var(--vp-c-brand-1, #10b981);
  flex-shrink: 0;
}

.sdm-difficulty-filter__title {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  line-height: 1;
}

:root.dark .sdm-difficulty-filter__title {
  color: #f1f5f9;
}

.sdm-difficulty-filter__reset {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--vp-c-brand-1, #10b981);
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 4px;
  padding: 2px 7px;
  cursor: pointer;
  line-height: 1.3;
  transition: all 0.15s ease;
  flex-shrink: 0;
}

.sdm-difficulty-filter__reset:hover {
  background-color: var(--vp-c-brand-1, #10b981);
  color: #ffffff;
  border-color: var(--vp-c-brand-1, #10b981);
}

/* Separate Status Line */
.sdm-difficulty-filter__status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--vp-c-divider, rgba(255, 255, 255, 0.08));
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
  width: 100%;
  box-sizing: border-box;
}

.sdm-difficulty-filter__status-label {
  font-weight: 500;
  color: var(--vp-c-text-2, #64748b);
}

.sdm-difficulty-filter__count {
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
  background-color: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 999px;
  padding: 1px 7px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

:root.dark .sdm-difficulty-filter__count {
  background-color: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.12);
  color: #f1f5f9;
}

/* Vertical 1-Column Options List */
.sdm-difficulty-filter__buttons {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  box-sizing: border-box;
}

.sdm-difficulty-filter__btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 32px;
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--vp-c-text-2, #64748b);
  cursor: pointer;
  box-sizing: border-box;
  transition: all 0.15s ease;
  outline: none;
  text-align: left;
}

.sdm-difficulty-filter__btn:hover {
  background-color: var(--vp-c-bg, rgba(255, 255, 255, 0.06));
  color: var(--vp-c-text-1, #0f172a);
}

:root.dark .sdm-difficulty-filter__btn:hover {
  color: #f1f5f9;
}

.sdm-difficulty-filter__btn:focus-visible {
  box-shadow: 0 0 0 2px var(--vp-c-brand-1, #10b981);
}

.sdm-difficulty-filter__btn-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.sdm-difficulty-filter__btn-icon {
  font-size: 0.95rem;
  line-height: 1;
  flex-shrink: 0;
}

.sdm-difficulty-filter__btn-label {
  font-size: 0.78rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

.sdm-difficulty-filter__btn-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.sdm-difficulty-filter__check {
  font-size: 0.76rem;
  font-weight: 700;
  color: currentColor;
}

/* Active State Colors */
.sdm-difficulty-filter__btn.is-active {
  font-weight: 600;
}

.sdm-difficulty-filter__btn.btn--all.is-active {
  background-color: rgba(100, 116, 139, 0.12);
  border-color: rgba(100, 116, 139, 0.35);
  color: var(--vp-c-text-1, #0f172a);
}

:root.dark .sdm-difficulty-filter__btn.btn--all.is-active {
  background-color: rgba(148, 163, 184, 0.15);
  border-color: rgba(148, 163, 184, 0.3);
  color: #f1f5f9;
}

.sdm-difficulty-filter__btn.btn--beginner.is-active {
  background-color: rgba(16, 185, 129, 0.12);
  border-color: rgba(16, 185, 129, 0.45);
  color: #059669;
}

:root.dark .sdm-difficulty-filter__btn.btn--beginner.is-active {
  background-color: rgba(16, 185, 129, 0.18);
  border-color: rgba(16, 185, 129, 0.5);
  color: #34d399;
}

.sdm-difficulty-filter__btn.btn--intermediate.is-active {
  background-color: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.45);
  color: #d97706;
}

:root.dark .sdm-difficulty-filter__btn.btn--intermediate.is-active {
  background-color: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.5);
  color: #fbbf24;
}

.sdm-difficulty-filter__btn.btn--advanced.is-active {
  background-color: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.45);
  color: #dc2626;
}

:root.dark .sdm-difficulty-filter__btn.btn--advanced.is-active {
  background-color: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.5);
  color: #f87171;
}

@media (prefers-reduced-motion: reduce) {
  .sdm-difficulty-filter__btn,
  .sdm-difficulty-filter__reset {
    transition: none !important;
  }
}
</style>
