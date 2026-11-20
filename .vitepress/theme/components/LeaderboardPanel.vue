<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  LEADERBOARD_CHANGED_EVENT,
  RANK_TIERS,
  useLeaderboard,
} from "../composables/useLeaderboard";

const { enabled, data, refresh, enable, disable, reset } = useLeaderboard();

const justEnabled = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

function handleChanged() {
  justEnabled.value = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => (justEnabled.value = false), 2000);
}

onMounted(() => {
  refresh();
  if (typeof window !== "undefined") {
    window.addEventListener(LEADERBOARD_CHANGED_EVENT, handleChanged);
  }
});

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (typeof window !== "undefined") {
    window.removeEventListener(LEADERBOARD_CHANGED_EVENT, handleChanged);
  }
});

const tiers = computed(() => RANK_TIERS);
</script>

<template>
  <section class="sdm-leaderboard" aria-labelledby="sdm-leaderboard-title">
    <header class="sdm-leaderboard__head">
      <h3 id="sdm-leaderboard-title">Local rank</h3>
      <button
        v-if="!enabled"
        type="button"
        class="sdm-leaderboard__enable"
        @click="enable"
      >
        <span aria-hidden="true">🏆</span> Enable leaderboard
      </button>
      <button
        v-else
        type="button"
        class="sdm-leaderboard__disable"
        @click="disable"
      >
        Disable
      </button>
    </header>

    <p class="sdm-leaderboard__notice">
      Disabled by default. This is a <strong>local-only</strong> rank ladder —
      there is no server and no global ranking. Your data never leaves this
      browser. Opting in is remembered in a cookie on this device.
    </p>

    <template v-if="enabled">
      <p class="sdm-leaderboard__you">
        You:
        <strong>{{ data.rank.tier.icon }} {{ data.rank.tier.title }}</strong> ·
        {{ data.xp }} XP
        <span v-if="data.rank.next">
          · {{ data.rank.toNext }} XP to {{ data.rank.next.title }}</span
        >
      </p>

      <div
        class="sdm-leaderboard__bar"
        role="progressbar"
        :aria-valuenow="data.rank.progress"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`Progress to next rank: ${data.rank.progress}%`"
      >
        <span
          class="sdm-leaderboard__bar-fill"
          :style="{ width: `${data.rank.progress}%` }"
        />
      </div>

      <ol class="sdm-leaderboard__tiers">
        <li
          v-for="(tier, index) in tiers"
          :key="tier.id"
          class="sdm-leaderboard__tier"
          :class="{
            'is-current': index === data.rank.index,
            'is-reached': index <= data.rank.index,
          }"
          :aria-current="index === data.rank.index ? 'step' : undefined"
        >
          <span class="sdm-leaderboard__tier-icon" aria-hidden="true">{{
            tier.icon
          }}</span>
          <span class="sdm-leaderboard__tier-name">{{ tier.title }}</span>
          <span class="sdm-leaderboard__tier-xp">{{ tier.minXp }}+ XP</span>
          <span
            v-if="index === data.rank.index"
            class="sdm-leaderboard__you-tag"
            >you</span
          >
        </li>
      </ol>

      <p class="sdm-leaderboard__bests">
        Local bests: 🔥 {{ data.bestStreak }}-day streak · 🏅
        {{ data.unlockedCount }} badges
      </p>

      <button type="button" class="sdm-leaderboard__reset" @click="reset">
        Reset &amp; opt out
      </button>
    </template>

    <span class="sdm-leaderboard__status" role="status" aria-live="polite">
      <template v-if="justEnabled">Leaderboard enabled.</template>
    </span>
  </section>
</template>

<style scoped>
.sdm-leaderboard {
  margin-top: 24px;
}

.sdm-leaderboard__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sdm-leaderboard__head h3 {
  margin: 0;
}

.sdm-leaderboard__enable,
.sdm-leaderboard__disable,
.sdm-leaderboard__reset {
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  padding: 6px 12px;
  background: var(--vp-c-bg);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  cursor: pointer;
}

.sdm-leaderboard__disable,
.sdm-leaderboard__reset {
  border-color: var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.sdm-leaderboard__enable:focus-visible,
.sdm-leaderboard__disable:focus-visible,
.sdm-leaderboard__reset:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-leaderboard__notice,
.sdm-leaderboard__bests {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.sdm-leaderboard__you {
  font-size: 13px;
}

.sdm-leaderboard__bar {
  height: 8px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  overflow: hidden;
  margin: 8px 0 14px;
}

.sdm-leaderboard__bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--vp-c-brand-2), var(--vp-c-brand-1));
  transition: width 0.3s ease;
}

.sdm-leaderboard__tiers {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sdm-leaderboard__tier {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 13px;
  opacity: 0.55;
}

.sdm-leaderboard__tier.is-reached {
  opacity: 1;
}

.sdm-leaderboard__tier.is-current {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.sdm-leaderboard__tier-name {
  flex: 1;
}

.sdm-leaderboard__tier-xp {
  font-size: 11px;
  color: var(--vp-c-text-3);
}

.sdm-leaderboard__you-tag {
  border-radius: 999px;
  padding: 1px 7px;
  background: var(--sdm-brand-solid);
  color: #fff;
  font-size: 10px;
}

.sdm-leaderboard__status {
  font-size: 12px;
  color: var(--vp-c-brand-1);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-leaderboard__bar-fill {
    transition: none;
  }
}

@media print {
  .sdm-leaderboard__enable,
  .sdm-leaderboard__disable,
  .sdm-leaderboard__reset,
  .sdm-leaderboard__status {
    display: none !important;
  }
}
</style>
