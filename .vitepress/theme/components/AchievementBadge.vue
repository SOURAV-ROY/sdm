<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  ACHIEVEMENTS_CHANGED_EVENT,
  ACHIEVEMENT_DEFINITIONS,
  useAchievements,
} from "../composables/useAchievements";

const {
  enabled,
  unlockedCount,
  total,
  progress,
  refresh,
  enable,
  disable,
  reset,
} = useAchievements();

const open = ref(false);
const panelId = "sdm-achievements-panel";
const recent = ref<string[]>([]);
let timer: ReturnType<typeof setTimeout> | null = null;

function handleChanged(event: Event) {
  const detail = (event as CustomEvent<{ unlocked?: string[] }>).detail;
  if (!detail?.unlocked?.length) return;
  recent.value = detail.unlocked;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    recent.value = [];
  }, 2600);
}

function toggle() {
  open.value = !open.value;
  if (open.value) refresh();
}

function handleOptIn() {
  enable();
  open.value = true;
}

function handleReset() {
  reset();
  open.value = false;
}

onMounted(() => {
  if (typeof window !== "undefined") {
    window.addEventListener(ACHIEVEMENTS_CHANGED_EVENT, handleChanged);
  }
});

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (typeof window !== "undefined") {
    window.removeEventListener(ACHIEVEMENTS_CHANGED_EVENT, handleChanged);
  }
});

const recentTitles = computed(() =>
  recent.value
    .map((id) => ACHIEVEMENT_DEFINITIONS.find((a) => a.id === id)?.title ?? id)
    .join(", ")
);
</script>

<template>
  <aside class="sdm-achievements" aria-label="Achievements">
    <div v-if="enabled" class="sdm-achievements__row">
      <button
        type="button"
        class="sdm-achievements__toggle"
        :aria-expanded="open"
        :aria-controls="panelId"
        @click="toggle"
      >
        <span aria-hidden="true">🏅</span>
        <span class="sdm-achievements__count"
          >{{ unlockedCount }}/{{ total }}</span
        >
        <span class="sdm-achievements__label">Achievements</span>
      </button>
      <button
        type="button"
        class="sdm-achievements__off"
        aria-label="Turn off achievements"
        title="Turn off achievements"
        @click="disable"
      >
        off
      </button>
    </div>
    <button
      v-else
      type="button"
      class="sdm-achievements__enable"
      title="Opt in to achievement badges (local only)"
      @click="handleOptIn"
    >
      <span aria-hidden="true">🏅</span> Enable achievements
    </button>

    <div
      v-if="enabled && open"
      :id="panelId"
      class="sdm-achievements__panel"
      role="dialog"
      aria-label="Achievement progress"
    >
      <header class="sdm-achievements__head">
        <h4 class="sdm-achievements__title">Achievements</h4>
        <button
          type="button"
          class="sdm-achievements__close"
          aria-label="Close achievements"
          @click="open = false"
        >
          ✕
        </button>
      </header>
      <ul class="sdm-achievements__list">
        <li
          v-for="a in ACHIEVEMENT_DEFINITIONS"
          :key="a.id"
          class="sdm-achievements__item"
          :class="{ 'is-unlocked': progress[a.id].unlocked }"
        >
          <span class="sdm-achievements__icon" aria-hidden="true">
            {{ progress[a.id].unlocked ? a.icon : "🔒" }}
          </span>
          <span class="sdm-achievements__info">
            <span class="sdm-achievements__name">{{ a.title }}</span>
            <span class="sdm-achievements__desc">{{ a.goalLabel }}</span>
          </span>
          <span class="sdm-achievements__progress">
            {{ progress[a.id].current }}/{{ progress[a.id].goal }}
          </span>
        </li>
      </ul>
      <button
        v-if="unlockedCount > 0"
        type="button"
        class="sdm-achievements__reset"
        @click="handleReset"
      >
        Reset achievements
      </button>
    </div>

    <span class="sdm-achievements__status" role="status" aria-live="polite">
      <template v-if="recentTitles">Unlocked: {{ recentTitles }}</template>
    </span>
  </aside>
</template>

<style scoped>
.sdm-achievements {
  position: fixed;
  bottom: 150px;
  left: 18px;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  font-size: 12px;
}

.sdm-achievements__row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.sdm-achievements__toggle,
.sdm-achievements__enable,
.sdm-achievements__off {
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  padding: 6px 11px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.sdm-achievements__enable {
  color: var(--vp-c-text-2);
}

.sdm-achievements__off {
  border: 0;
  box-shadow: none;
  color: var(--vp-c-text-3);
  font-size: 10px;
  text-decoration: underline;
}

.sdm-achievements__count {
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.sdm-achievements__label {
  color: var(--vp-c-text-2);
}

.sdm-achievements__toggle:focus-visible,
.sdm-achievements__enable:focus-visible,
.sdm-achievements__off:focus-visible,
.sdm-achievements__close:focus-visible,
.sdm-achievements__reset:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-achievements__panel {
  position: absolute;
  bottom: 100%;
  left: 0;
  margin-bottom: 8px;
  width: 300px;
  max-width: calc(100vw - 36px);
  padding: 14px 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.25);
}

.sdm-achievements__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sdm-achievements__title {
  margin: 0 0 8px;
  font-size: 14px;
}

.sdm-achievements__close {
  border: 0;
  background: none;
  color: var(--vp-c-text-2);
  cursor: pointer;
}

.sdm-achievements__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.sdm-achievements__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  opacity: 0.7;
}

.sdm-achievements__item.is-unlocked {
  opacity: 1;
}

.sdm-achievements__icon {
  font-size: 16px;
  flex: none;
}

.sdm-achievements__info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.sdm-achievements__name {
  font-weight: 600;
}

.sdm-achievements__desc {
  font-size: 10px;
  color: var(--vp-c-text-2);
}

.sdm-achievements__progress {
  font-size: 11px;
  color: var(--vp-c-brand-1);
  flex: none;
}

.sdm-achievements__reset {
  margin-top: 10px;
  border: 0;
  padding: 0;
  background: none;
  color: var(--vp-c-text-3);
  font-size: 11px;
  cursor: pointer;
  text-decoration: underline;
}

.sdm-achievements__status {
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
  transition: opacity 0.2s ease;
  pointer-events: none;
}

.sdm-achievements__status:not(:empty) {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .sdm-achievements__status {
    transition: none;
  }
}

@media print {
  .sdm-achievements {
    display: none !important;
  }
}
</style>
