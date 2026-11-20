<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import {
  useFlashcards,
  Rating,
  type FlashcardItem,
} from "../composables/useFlashcards";
import { fireCelebrationConfetti } from "../composables/useConfetti";

const props = withDefaults(
  defineProps<{
    /** Initial category filter (defaults to "All") */
    category?: string;
    /** Initial review mode: "due" or "all" (defaults to "due") */
    mode?: "due" | "all";
    /** Daily review goal (defaults to 10) */
    dailyGoal?: number;
    /** Custom card list (optional override) */
    items?: FlashcardItem[];
  }>(),
  {
    category: "All",
    mode: "due",
    dailyGoal: 10,
    items: undefined,
  }
);

const {
  activeQueue,
  currentCard,
  currentIndex,
  isFlipped,
  selectedCategory,
  categories,
  reviewMode,
  stats,
  dailyStatus,
  flip,
  nextCard,
  prevCard,
  setCategory,
  setReviewMode,
  reviewCard,
  resetAll,
} = useFlashcards({
  initialItems: props.items,
  dailyGoal: props.dailyGoal,
});

if (props.category && props.category !== "All") {
  setCategory(props.category);
}
if (props.mode) {
  setReviewMode(props.mode);
}

const cardElementRef = ref<HTMLElement | null>(null);

async function handleRating(rating: Rating) {
  if (!currentCard.value) return;
  const result = reviewCard(currentCard.value.id, rating);
  if (result.justCompletedDailyGoal) {
    try {
      await fireCelebrationConfetti();
    } catch {
      // Confetti error ignored
    }
  }
}

function handleCardKeydown(e: KeyboardEvent) {
  // If typing in input or textfield, ignore
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
    return;
  }

  if (e.key === " " || e.key === "Enter") {
    // Only flip if not currently focused on a button
    if (target?.tagName !== "BUTTON") {
      e.preventDefault();
      flip();
    }
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    nextCard();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    prevCard();
  } else if (isFlipped.value) {
    // Numeric ratings 1-4 when flipped
    if (e.key === "1") {
      e.preventDefault();
      void handleRating(Rating.Again);
    } else if (e.key === "2") {
      e.preventDefault();
      void handleRating(Rating.Hard);
    } else if (e.key === "3") {
      e.preventDefault();
      void handleRating(Rating.Good);
    } else if (e.key === "4") {
      e.preventDefault();
      void handleRating(Rating.Easy);
    }
  }
}

const statusBadgeText = computed(() => {
  if (!currentCard.value) return "";
  if (currentCard.value.isNew) return "New Card";
  if (currentCard.value.isDue) return "Due for Review";
  return `Review #${currentCard.value.card.reps}`;
});

const statusBadgeClass = computed(() => {
  if (!currentCard.value) return "";
  if (currentCard.value.isNew) return "badge--new";
  if (currentCard.value.isDue) return "badge--due";
  return "badge--learned";
});

defineExpose({
  currentCard,
  isFlipped,
  dailyStatus,
  stats,
  flip,
  nextCard,
  prevCard,
  handleRating,
  resetAll,
});
</script>

<template>
  <div
    class="sdm-flashcards"
    role="region"
    aria-label="System Design Spaced Repetition Flashcards"
    @keydown="handleCardKeydown"
  >
    <!-- Daily Goal Prompt & Progress Header -->
    <header class="sdm-flashcards__header">
      <div class="sdm-flashcards__prompt-row">
        <div class="sdm-flashcards__prompt-text">
          <span class="sdm-flashcards__prompt-icon" aria-hidden="true">
            {{ dailyStatus.isGoalMet ? "🏆" : "🎯" }}
          </span>
          <span class="sdm-flashcards__prompt-title">
            {{ dailyStatus.prompt }}
          </span>
        </div>
        <div class="sdm-flashcards__meta-stats">
          <span class="sdm-flashcards__stat-pill" title="Total learned terms">
            Learned: <strong>{{ stats.learnedCount }}</strong
            >/{{ stats.total }}
          </span>
          <span
            v-if="stats.dueCount > 0"
            class="sdm-flashcards__stat-pill sdm-flashcards__stat-pill--due"
            title="Cards due for review"
          >
            Due: <strong>{{ stats.dueCount }}</strong>
          </span>
        </div>
      </div>

      <!-- Progress bar -->
      <div
        class="sdm-flashcards__progress-track"
        role="progressbar"
        :aria-valuenow="dailyStatus.reviewedToday"
        :aria-valuemin="0"
        :aria-valuemax="dailyStatus.goal"
        :aria-label="dailyStatus.prompt"
      >
        <div
          class="sdm-flashcards__progress-fill"
          :class="{ 'is-complete': dailyStatus.isGoalMet }"
          :style="{ width: `${dailyStatus.percent}%` }"
        />
      </div>
    </header>

    <!-- Category Filters & Mode Selector -->
    <div class="sdm-flashcards__controls">
      <div class="sdm-flashcards__categories" role="tablist">
        <button
          v-for="cat in categories"
          :key="cat"
          type="button"
          class="sdm-flashcards__cat-btn"
          :class="{ 'is-active': selectedCategory === cat }"
          role="tab"
          :aria-selected="selectedCategory === cat"
          @click="setCategory(cat)"
        >
          {{ cat }}
        </button>
      </div>

      <div class="sdm-flashcards__mode-toggle">
        <button
          type="button"
          class="sdm-flashcards__mode-btn"
          :class="{ 'is-active': reviewMode === 'due' }"
          @click="setReviewMode('due')"
        >
          Due Only ({{ stats.dueCount }})
        </button>
        <button
          type="button"
          class="sdm-flashcards__mode-btn"
          :class="{ 'is-active': reviewMode === 'all' }"
          @click="setReviewMode('all')"
        >
          All Cards ({{ stats.total }})
        </button>
      </div>
    </div>

    <!-- Active Card or Empty State -->
    <div v-if="currentCard" class="sdm-flashcards__stage">
      <div
        ref="cardElementRef"
        class="sdm-flashcards__card"
        :class="{ 'is-flipped': isFlipped }"
        tabindex="0"
        role="button"
        :aria-expanded="isFlipped"
        :aria-label="`Flashcard: ${currentCard.term}. Press Space or click to flip.`"
        @click="flip"
      >
        <div class="sdm-flashcards__card-inner">
          <!-- FRONT FACE -->
          <div class="sdm-flashcards__face sdm-flashcards__face--front">
            <div class="sdm-flashcards__card-header">
              <span class="sdm-flashcards__category-badge">
                {{ currentCard.category }}
              </span>
              <span
                class="sdm-flashcards__status-badge"
                :class="statusBadgeClass"
              >
                {{ statusBadgeText }}
              </span>
            </div>

            <div class="sdm-flashcards__card-body">
              <h3 class="sdm-flashcards__term">
                {{ currentCard.term }}
              </h3>
              <p class="sdm-flashcards__question">
                {{ currentCard.question }}
              </p>
            </div>

            <div class="sdm-flashcards__card-footer">
              <span class="sdm-flashcards__flip-hint">
                <svg
                  class="sdm-flashcards__flip-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"
                  />
                  <path d="M3 3v5h5" />
                  <path
                    d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"
                  />
                  <path d="M16 21h5v-5" />
                </svg>
                Click or press Space to reveal answer
              </span>
            </div>
          </div>

          <!-- BACK FACE -->
          <div class="sdm-flashcards__face sdm-flashcards__face--back">
            <div class="sdm-flashcards__card-header">
              <span class="sdm-flashcards__category-badge">
                {{ currentCard.category }}
              </span>
              <h4 class="sdm-flashcards__back-title">
                {{ currentCard.term }}
              </h4>
            </div>

            <div class="sdm-flashcards__card-body">
              <div class="sdm-flashcards__section">
                <p class="sdm-flashcards__definition">
                  {{ currentCard.definition }}
                </p>
              </div>

              <div
                class="sdm-flashcards__callout sdm-flashcards__callout--insight"
              >
                <div class="sdm-flashcards__callout-title">💡 Key Insight</div>
                <p class="sdm-flashcards__callout-text">
                  {{ currentCard.keyInsight }}
                </p>
              </div>

              <div
                class="sdm-flashcards__callout sdm-flashcards__callout--tradeoff"
              >
                <div class="sdm-flashcards__callout-title">
                  ⚖️ Architectural Trade-off
                </div>
                <p class="sdm-flashcards__callout-text">
                  {{ currentCard.tradeOff }}
                </p>
              </div>
            </div>

            <!-- FSRS Ratings -->
            <div class="sdm-flashcards__rating-bar" @click.stop>
              <span class="sdm-flashcards__rating-label">
                How well did you recall this?
              </span>
              <div class="sdm-flashcards__rating-buttons">
                <button
                  type="button"
                  class="sdm-flashcards__rate-btn sdm-flashcards__rate-btn--again"
                  title="Complete lapse (Press 1)"
                  @click="handleRating(Rating.Again)"
                >
                  <span class="sdm-flashcards__rate-num">1</span>
                  <span class="sdm-flashcards__rate-text">Again</span>
                </button>
                <button
                  type="button"
                  class="sdm-flashcards__rate-btn sdm-flashcards__rate-btn--hard"
                  title="Recalled with effort (Press 2)"
                  @click="handleRating(Rating.Hard)"
                >
                  <span class="sdm-flashcards__rate-num">2</span>
                  <span class="sdm-flashcards__rate-text">Hard</span>
                </button>
                <button
                  type="button"
                  class="sdm-flashcards__rate-btn sdm-flashcards__rate-btn--good"
                  title="Correct recall (Press 3)"
                  @click="handleRating(Rating.Good)"
                >
                  <span class="sdm-flashcards__rate-num">3</span>
                  <span class="sdm-flashcards__rate-text">Good</span>
                </button>
                <button
                  type="button"
                  class="sdm-flashcards__rate-btn sdm-flashcards__rate-btn--easy"
                  title="Instant effortless recall (Press 4)"
                  @click="handleRating(Rating.Easy)"
                >
                  <span class="sdm-flashcards__rate-num">4</span>
                  <span class="sdm-flashcards__rate-text">Easy</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Queue Navigation Bar -->
      <footer class="sdm-flashcards__footer">
        <button
          type="button"
          class="sdm-flashcards__nav-btn"
          aria-label="Previous card"
          @click="prevCard"
        >
          ← Prev
        </button>

        <span class="sdm-flashcards__counter">
          Card {{ currentIndex + 1 }} of {{ activeQueue.length }}
        </span>

        <button
          type="button"
          class="sdm-flashcards__flip-action-btn"
          @click="flip"
        >
          {{ isFlipped ? "Show Question" : "Reveal Answer" }}
        </button>

        <button
          type="button"
          class="sdm-flashcards__nav-btn"
          aria-label="Next card"
          @click="nextCard"
        >
          Next →
        </button>
      </footer>
    </div>

    <!-- Empty State (e.g. All due cards reviewed!) -->
    <div v-else class="sdm-flashcards__empty">
      <div class="sdm-flashcards__empty-icon">🎉</div>
      <h3 class="sdm-flashcards__empty-title">All Caught Up!</h3>
      <p class="sdm-flashcards__empty-desc">
        You have no cards due for review in this category right now. Come back
        tomorrow for your next spaced review session, or switch to "All Cards"
        mode to browse freely.
      </p>
      <div class="sdm-flashcards__empty-actions">
        <button
          type="button"
          class="sdm-flashcards__mode-btn is-active"
          @click="setReviewMode('all')"
        >
          Browse All Cards ({{ stats.total }})
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sdm-flashcards {
  margin: 2rem 0;
  padding: 1.5rem;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  font-family: var(--vp-font-family-base);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
}

.sdm-flashcards__header {
  margin-bottom: 1.25rem;
}

.sdm-flashcards__prompt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.sdm-flashcards__prompt-text {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.sdm-flashcards__prompt-icon {
  font-size: 1.25rem;
}

.sdm-flashcards__prompt-title {
  font-weight: 600;
  font-size: 0.95rem;
  color: var(--vp-c-text-1);
}

.sdm-flashcards__meta-stats {
  display: flex;
  gap: 0.5rem;
}

.sdm-flashcards__stat-pill {
  font-size: 0.8rem;
  padding: 0.2rem 0.55rem;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  color: var(--vp-c-text-2);
}

.sdm-flashcards__stat-pill--due {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.4);
  color: var(--sdm-text-warning);
}

:root.dark .sdm-flashcards__stat-pill--due {
  color: var(--sdm-text-warning);
}

.sdm-flashcards__progress-track {
  width: 100%;
  height: 8px;
  background: var(--vp-c-bg);
  border-radius: 999px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
}

.sdm-flashcards__progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #10b981, #059669);
  transition: width 0.35s ease;
  border-radius: 999px;
}

.sdm-flashcards__progress-fill.is-complete {
  background: linear-gradient(90deg, #34d399, #10b981);
}

/* Controls */
.sdm-flashcards__controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--vp-c-divider);
}

.sdm-flashcards__categories {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.sdm-flashcards__cat-btn,
.sdm-flashcards__mode-btn {
  font-size: 0.8rem;
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: all 0.2s ease;
}

.sdm-flashcards__cat-btn:hover,
.sdm-flashcards__mode-btn:hover {
  border-color: var(--vp-c-brand-1, #10b981);
  color: var(--vp-c-text-1);
}

.sdm-flashcards__cat-btn.is-active,
.sdm-flashcards__mode-btn.is-active {
  background: var(--sdm-brand-solid);
  border-color: var(--vp-c-brand-1, #10b981);
  color: #ffffff;
  font-weight: 500;
}

.sdm-flashcards__mode-toggle {
  display: flex;
  gap: 0.35rem;
}

/* 3D Card Stage */
.sdm-flashcards__stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

.sdm-flashcards__card {
  width: 100%;
  max-width: 680px;
  min-height: 380px;
  perspective: 1200px;
  cursor: pointer;
  outline: none;
}

.sdm-flashcards__card:focus-visible .sdm-flashcards__card-inner {
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.4);
}

.sdm-flashcards__card-inner {
  position: relative;
  width: 100%;
  min-height: 380px;
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.4, 0.2, 0.2, 1);
  border-radius: 12px;
}

.sdm-flashcards__card.is-flipped .sdm-flashcards__card-inner {
  transform: rotateY(180deg);
}

.sdm-flashcards__face {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  min-height: 380px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border-radius: 12px;
  padding: 1.5rem;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: border-box;
}

.sdm-flashcards__face--front {
  z-index: 2;
  transform: rotateY(0deg);
}

.sdm-flashcards__face--back {
  transform: rotateY(180deg);
  z-index: 1;
}

/* Front Face */
.sdm-flashcards__card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.sdm-flashcards__category-badge {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.25rem 0.6rem;
  border-radius: 4px;
  background: rgba(16, 185, 129, 0.12);
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-flashcards__status-badge {
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.badge--new {
  background: rgba(59, 130, 246, 0.12);
  border-color: rgba(59, 130, 246, 0.4);
  color: var(--sdm-text-info);
}

.badge--due {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.4);
  color: var(--sdm-text-warning);
}

.badge--learned {
  background: rgba(16, 185, 129, 0.12);
  border-color: rgba(16, 185, 129, 0.4);
  color: var(--sdm-text-success);
}

.sdm-flashcards__card-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.sdm-flashcards__term {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin: 0 0 0.75rem 0;
  line-height: 1.3;
}

.sdm-flashcards__question {
  font-size: 1.05rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
  margin: 0;
}

.sdm-flashcards__card-footer {
  margin-top: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sdm-flashcards__flip-hint {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.82rem;
  color: var(--vp-c-text-3, #9ca3af);
}

.sdm-flashcards__flip-icon {
  width: 15px;
  height: 15px;
}

/* Back Face */
.sdm-flashcards__back-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.sdm-flashcards__definition {
  font-size: 0.95rem;
  line-height: 1.55;
  color: var(--vp-c-text-1);
  margin: 0 0 0.85rem 0;
}

.sdm-flashcards__callout {
  padding: 0.75rem;
  border-radius: 8px;
  margin-bottom: 0.75rem;
  font-size: 0.85rem;
  line-height: 1.45;
}

.sdm-flashcards__callout--insight {
  background: rgba(16, 185, 129, 0.08);
  border-left: 3px solid #10b981;
}

.sdm-flashcards__callout--tradeoff {
  background: rgba(245, 158, 11, 0.08);
  border-left: 3px solid #f59e0b;
}

.sdm-flashcards__callout-title {
  font-weight: 600;
  margin-bottom: 0.25rem;
  color: var(--vp-c-text-1);
}

.sdm-flashcards__callout-text {
  margin: 0;
  color: var(--vp-c-text-2);
}

/* Rating Bar */
.sdm-flashcards__rating-bar {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sdm-flashcards__rating-label {
  font-size: 0.8rem;
  color: var(--vp-c-text-2);
  text-align: center;
}

.sdm-flashcards__rating-buttons {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.sdm-flashcards__rate-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  padding: 0.5rem 0.25rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  cursor: pointer;
  transition: all 0.2s ease;
  min-height: 48px;
}

.sdm-flashcards__rate-num {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}

.sdm-flashcards__rate-text {
  font-size: 0.85rem;
  font-weight: 600;
}

.sdm-flashcards__rate-btn--again:hover {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
  color: var(--sdm-text-danger);
}

.sdm-flashcards__rate-btn--hard:hover {
  border-color: #f59e0b;
  background: rgba(245, 158, 11, 0.1);
  color: var(--sdm-text-warning);
}

.sdm-flashcards__rate-btn--good:hover {
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.1);
  color: var(--sdm-text-success);
}

.sdm-flashcards__rate-btn--easy:hover {
  border-color: #3b82f6;
  background: rgba(59, 130, 246, 0.1);
  color: var(--sdm-text-info);
}

/* Footer Navigation */
.sdm-flashcards__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  max-width: 680px;
  gap: 0.75rem;
}

.sdm-flashcards__nav-btn,
.sdm-flashcards__flip-action-btn {
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: all 0.2s ease;
}

.sdm-flashcards__nav-btn:hover,
.sdm-flashcards__flip-action-btn:hover {
  border-color: var(--vp-c-brand-1, #10b981);
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-flashcards__flip-action-btn {
  background: var(--sdm-brand-solid);
  color: #ffffff;
  border-color: var(--vp-c-brand-1, #10b981);
}

.sdm-flashcards__flip-action-btn:hover {
  background: var(--vp-c-brand-2, #059669);
  color: #ffffff;
}

.sdm-flashcards__counter {
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}

/* Empty State */
.sdm-flashcards__empty {
  text-align: center;
  padding: 3rem 1.5rem;
}

.sdm-flashcards__empty-icon {
  font-size: 3rem;
  margin-bottom: 0.75rem;
}

.sdm-flashcards__empty-title {
  font-size: 1.3rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: var(--vp-c-text-1);
}

.sdm-flashcards__empty-desc {
  max-width: 480px;
  margin: 0 auto 1.5rem auto;
  font-size: 0.95rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

/* Reduced Motion Override */
@media (prefers-reduced-motion: reduce) {
  .sdm-flashcards__card {
    perspective: none;
  }
  .sdm-flashcards__card-inner {
    transition: none !important;
    transform: none !important;
  }
  .sdm-flashcards__face {
    transition: none !important;
  }
  .sdm-flashcards__face--front {
    display: flex;
  }
  .sdm-flashcards__face--back {
    display: none;
    transform: none !important;
  }
  .sdm-flashcards__card.is-flipped .sdm-flashcards__face--front {
    display: none;
  }
  .sdm-flashcards__card.is-flipped .sdm-flashcards__face--back {
    display: flex;
  }
  .sdm-flashcards__progress-fill {
    transition: none !important;
  }
}

/* Responsive adjustments */
@media (max-width: 640px) {
  .sdm-flashcards {
    padding: 1rem;
  }
  .sdm-flashcards__card,
  .sdm-flashcards__card-inner,
  .sdm-flashcards__face {
    min-height: 420px;
  }
  .sdm-flashcards__term {
    font-size: 1.25rem;
  }
  .sdm-flashcards__rating-buttons {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
