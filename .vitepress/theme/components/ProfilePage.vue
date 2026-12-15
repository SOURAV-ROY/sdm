<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useProfile } from "../composables/useProfile";
import XPBadge from "./XPBadge.vue";
import StreakBadge from "./StreakBadge.vue";
import AchievementBadge from "./AchievementBadge.vue";

const { data, refresh, exportJson } = useProfile();

const exported = ref(false);
const activityLimit = ref(8);

const summary = computed(() => data.value.summary);
const badges = computed(() => data.value.badges);
const activity = computed(() =>
  data.value.activity.slice(0, activityLimit.value)
);

function handleExport() {
  exported.value = exportJson();
  if (exported.value) setTimeout(() => (exported.value = false), 2400);
}

function formatWhen(at: number): string {
  if (!at) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(at));
  } catch {
    return "";
  }
}

function kindLabel(kind: string): string {
  const map: Record<string, string> = {
    page: "Page",
    quiz: "Quiz",
    viz: "Visualizer",
    achievement: "Badge",
    streak: "Visit",
  };
  return map[kind] ?? kind;
}

onMounted(refresh);
</script>

<template>
  <div class="sdm-profile">
    <p class="sdm-profile__lead">
      Your learning stats live entirely in this browser — nothing is sent to a
      server. Tracking is only active while this page is open, so enable it here
      to start earning.
    </p>

    <section
      class="sdm-profile__section"
      aria-labelledby="profile-tracking-title"
    >
      <h2 id="profile-tracking-title">Enable tracking</h2>
      <!-- Re-read the snapshot after any toggle so the summary below updates. -->
      <div class="sdm-profile__tracking" @click="refresh">
        <XPBadge />
        <StreakBadge />
        <AchievementBadge />
      </div>
    </section>

    <section class="sdm-profile__section" aria-labelledby="profile-stats-title">
      <h2 id="profile-stats-title">Summary</h2>
      <div class="sdm-profile__stats">
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">{{ summary.xp }}</span>
          <span class="sdm-profile__stat-label">⚡ Total XP</span>
        </div>
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">{{ summary.streak }}</span>
          <span class="sdm-profile__stat-label"
            >🔥 Day streak (best {{ summary.bestStreak }})</span
          >
        </div>
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">
            {{ summary.unlockedCount }}/{{ summary.achievementTotal }}
          </span>
          <span class="sdm-profile__stat-label">🏅 Badges</span>
        </div>
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">{{
            summary.quizzesPassed
          }}</span>
          <span class="sdm-profile__stat-label">🧠 Quizzes passed</span>
        </div>
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">{{
            summary.pagesCompleted
          }}</span>
          <span class="sdm-profile__stat-label">📄 Pages completed</span>
        </div>
        <div class="sdm-profile__stat">
          <span class="sdm-profile__stat-value">{{
            summary.vizInteractions
          }}</span>
          <span class="sdm-profile__stat-label">🎛️ Viz interactions</span>
        </div>
      </div>
    </section>

    <section
      class="sdm-profile__section"
      aria-labelledby="profile-badges-title"
    >
      <h2 id="profile-badges-title">Badges</h2>
      <ul class="sdm-profile__badges">
        <li
          v-for="badge in badges"
          :key="badge.id"
          class="sdm-profile__badge"
          :class="{ 'is-unlocked': badge.unlockedAt !== null }"
        >
          <span class="sdm-profile__badge-icon" aria-hidden="true">
            {{ badge.unlockedAt !== null ? badge.icon : "🔒" }}
          </span>
          <span class="sdm-profile__badge-info">
            <strong>{{ badge.title }}</strong>
            <span>{{ badge.description }}</span>
          </span>
          <span v-if="badge.unlockedAt" class="sdm-profile__badge-when">
            {{ formatWhen(badge.unlockedAt) }}
          </span>
        </li>
      </ul>
    </section>

    <section
      class="sdm-profile__section"
      aria-labelledby="profile-activity-title"
    >
      <h2 id="profile-activity-title">Recent activity</h2>
      <p v-if="activity.length === 0" class="sdm-profile__empty">
        No activity yet — read a page or take a quiz to get started.
      </p>
      <ol v-else class="sdm-profile__activity">
        <li
          v-for="(event, index) in activity"
          :key="index"
          class="sdm-profile__event"
        >
          <span class="sdm-profile__event-kind">{{
            kindLabel(event.kind)
          }}</span>
          <span class="sdm-profile__event-label">{{ event.label }}</span>
          <time
            class="sdm-profile__event-when"
            :datetime="new Date(event.at).toISOString()"
          >
            {{ formatWhen(event.at) }}
          </time>
        </li>
      </ol>
      <button
        v-if="data.activity.length > activityLimit"
        type="button"
        class="sdm-profile__more"
        @click="activityLimit += 8"
      >
        Show more
      </button>
    </section>

    <section class="sdm-profile__section">
      <ContributionHeatmap />
    </section>

    <section class="sdm-profile__section">
      <LeaderboardPanel />
    </section>

    <section
      class="sdm-profile__section"
      aria-labelledby="profile-export-title"
    >
      <h2 id="profile-export-title">Data &amp; privacy</h2>
      <p class="sdm-profile__note">
        Export a JSON copy of your XP, badges, streak and activity. Clearing
        browser storage resets everything — there is no account or remote
        backup.
      </p>
      <button type="button" class="sdm-profile__export" @click="handleExport">
        <span aria-hidden="true">⬇</span> Export JSON
      </button>
      <span class="sdm-profile__status" role="status" aria-live="polite">
        <template v-if="exported">Download started.</template>
      </span>
    </section>
  </div>
</template>

<style scoped>
.sdm-profile {
  max-width: 900px;
  margin: 0 auto;
}

.sdm-profile__lead {
  color: var(--vp-c-text-2);
  font-size: 14px;
}

.sdm-profile__section {
  margin-top: 28px;
  padding-top: 4px;
  border-top: 1px solid var(--vp-c-divider);
}

.sdm-profile__section h2 {
  margin-bottom: 14px;
}

.sdm-profile__tracking {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
}

.sdm-profile__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

.sdm-profile__stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.sdm-profile__stat-value {
  font-size: 26px;
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.sdm-profile__stat-label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.sdm-profile__badges,
.sdm-profile__activity {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sdm-profile__badge {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  opacity: 0.65;
}

.sdm-profile__badge.is-unlocked {
  opacity: 1;
}

.sdm-profile__badge-icon {
  font-size: 22px;
  flex: none;
}

.sdm-profile__badge-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 2px;
}

.sdm-profile__badge-info span {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.sdm-profile__badge-when,
.sdm-profile__event-when {
  font-size: 11px;
  color: var(--vp-c-text-3);
  white-space: nowrap;
}

.sdm-profile__event {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 13px;
}

.sdm-profile__event-kind {
  border-radius: 999px;
  padding: 2px 8px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 10px;
  flex: none;
}

.sdm-profile__event-label {
  flex: 1;
}

.sdm-profile__empty,
.sdm-profile__note {
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.sdm-profile__more,
.sdm-profile__export {
  margin-top: 12px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  padding: 7px 14px;
  background: var(--vp-c-bg);
  color: var(--vp-c-brand-1);
  font-size: 13px;
  cursor: pointer;
}

.sdm-profile__more:focus-visible,
.sdm-profile__export:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-profile__status {
  margin-left: 10px;
  font-size: 12px;
  color: var(--vp-c-brand-1);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-profile__more,
  .sdm-profile__export {
    transition: none;
  }
}

@media print {
  .sdm-profile__more,
  .sdm-profile__export,
  .sdm-profile__status {
    display: none !important;
  }
}
</style>
