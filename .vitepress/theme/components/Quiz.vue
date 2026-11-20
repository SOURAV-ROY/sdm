<script setup lang="ts">
import { computed } from "vue";
import { useQuiz, type QuizQuestion } from "../composables/useQuiz";
import { getPredefinedQuiz } from "../../../data/quizzes";
import { fireCelebrationConfetti } from "../composables/useConfetti";
import { dispatchQuizPassed } from "../composables/useXp";

/**
 * Quiz — An interactive, accessible, and self-contained system-design quiz
 * component for VitePress. Supports Single-choice, Multi-select, and True/False
 * modes with real-time score tracking, localStorage persistence, and explanations.
 *
 * Usage in markdown:
 *
 *   <!-- 1. Using a predefined catalog quiz -->
 *   <Quiz quiz-id="01-foundations-networking" />
 *
 *   <!-- 2. Using inline questions -->
 *   <Quiz
 *     quiz-id="dns-check"
 *     title="DNS Resolution Check"
 *     :questions="[
 *       {
 *         id: 'q1',
 *         question: 'Which DNS record points to an IPv4 address?',
 *         options: ['CNAME', 'A', 'AAAA', 'MX'],
 *         answer: 1,
 *         explanation: 'An A record resolves hostnames to IPv4 addresses.'
 *       }
 *     ]"
 *   />
 */

const props = defineProps({
  /** Unique ID for score tracking in localStorage. */
  quizId: {
    type: String,
    default: "",
  },
  /** Optional title override */
  title: {
    type: String,
    default: "",
  },
  /** Optional description override */
  description: {
    type: String,
    default: "",
  },
  /** Explicit questions array. If omitted, loads from predefined catalog. */
  questions: {
    type: Array as () => QuizQuestion[],
    default: undefined,
  },
  /** Whether to shuffle options on mount/reset. Default: true. */
  shuffle: {
    type: Boolean,
    default: true,
  },
  /** Passing score percentage (0-100). Default: 70. */
  passingScore: {
    type: Number,
    default: 70,
  },
});

// Resolve questions, title, and description from prop or predefined catalog
const predefined = computed(() => {
  return props.quizId ? getPredefinedQuiz(props.quizId) : null;
});

const resolvedQuizId = computed(() => {
  return props.quizId || predefined.value?.id || "quiz-instance";
});

const resolvedTitle = computed(() => {
  if (props.title) return props.title;
  return predefined.value?.title || "Knowledge Check";
});

const resolvedDescription = computed(() => {
  if (props.description) return props.description;
  return predefined.value?.description || "";
});

const resolvedQuestions = computed<QuizQuestion[]>(() => {
  if (props.questions && props.questions.length > 0) {
    return props.questions;
  }
  if (predefined.value?.questions) {
    return predefined.value.questions;
  }
  return [];
});

const {
  questions,
  userAnswers,
  isSubmitted,
  showHints,
  savedRecord,
  answeredCount,
  allAnswered,
  results,
  score,
  isAnswered,
  selectOption,
  toggleHint,
  submitQuiz,
  resetQuiz,
} = useQuiz({
  quizId: resolvedQuizId,
  questions: resolvedQuestions,
  shuffle: () => props.shuffle,
  passingScore: () => props.passingScore,
});

function isOptionSelected(questionId: string, optionId: string): boolean {
  const ans = userAnswers.value[questionId];
  return Array.isArray(ans) && ans.includes(optionId);
}

function getQuestionResult(questionId: string) {
  return results.value.find((r) => r.questionId === questionId);
}

function isOptionCorrect(questionId: string, optionId: string): boolean {
  const q = questions.value.find((item) => item.id === questionId);
  return Boolean(q && q.correctAnswerIds.includes(optionId));
}

function handleSubmitQuiz() {
  const finalScore = submitQuiz();
  if (finalScore.passed) {
    void fireCelebrationConfetti();
    // Notify the opt-in XP system (Task 3.2.1) — 25 XP per quiz, once each.
    dispatchQuizPassed(resolvedQuizId.value, {
      percentage: finalScore.percentage,
      score: finalScore.score,
      total: finalScore.total,
    });
  }
  return finalScore;
}

defineExpose({
  handleSubmitQuiz,
  submitQuiz,
  resetQuiz,
  fireCelebrationConfetti,
});
</script>

<template>
  <div
    class="sdm-quiz"
    role="region"
    :aria-label="`Quiz: ${resolvedTitle}`"
    :data-submitted="isSubmitted"
  >
    <!-- Header -->
    <header class="sdm-quiz__header">
      <div class="sdm-quiz__header-top">
        <span class="sdm-quiz__badge">
          <span class="sdm-quiz__badge-icon">🧠</span> Knowledge Check
        </span>
        <span
          v-if="savedRecord && !isSubmitted"
          class="sdm-quiz__saved-pill"
          :class="{ 'is-passed': savedRecord.passed }"
        >
          Previous Best: {{ savedRecord.percentage }}%
          {{ savedRecord.passed ? "✓ Passed" : "" }}
        </span>
      </div>

      <h3 class="sdm-quiz__title">{{ resolvedTitle }}</h3>
      <p v-if="resolvedDescription" class="sdm-quiz__desc">
        {{ resolvedDescription }}
      </p>
    </header>

    <!-- Questions list -->
    <div v-if="questions.length > 0" class="sdm-quiz__body">
      <section
        v-for="(q, qIndex) in questions"
        :key="q.id"
        class="sdm-quiz__question"
        :class="{
          'is-answered': isAnswered(q.id),
          'is-correct': isSubmitted && getQuestionResult(q.id)?.isCorrect,
          'is-incorrect': isSubmitted && !getQuestionResult(q.id)?.isCorrect,
        }"
      >
        <!-- Question Meta Bar -->
        <div class="sdm-quiz__q-meta">
          <span class="sdm-quiz__q-number">
            Question {{ qIndex + 1 }} of {{ questions.length }}
          </span>

          <span class="sdm-quiz__q-type">
            <template v-if="q.type === 'multiple'">☑️ Multi-Select</template>
            <template v-else-if="q.type === 'boolean'"
              >⚖️ True / False</template
            >
            <template v-else>🔘 Single Choice</template>
          </span>

          <button
            v-if="q.hint"
            type="button"
            class="sdm-quiz__hint-btn"
            :aria-expanded="Boolean(showHints[q.id])"
            :aria-controls="`hint-${q.id}`"
            @click="toggleHint(q.id)"
          >
            💡 Hint
          </button>
        </div>

        <!-- Hint Box -->
        <div
          v-if="q.hint && showHints[q.id]"
          :id="`hint-${q.id}`"
          class="sdm-quiz__hint-box"
          role="note"
        >
          <strong>💡 Hint:</strong> {{ q.hint }}
        </div>

        <!-- Question Title -->
        <h4 class="sdm-quiz__q-text">{{ q.question }}</h4>

        <!-- Options Container -->
        <div
          class="sdm-quiz__options"
          :role="q.type === 'multiple' ? 'group' : 'radiogroup'"
          :aria-label="`Options for Question ${qIndex + 1}`"
        >
          <button
            v-for="opt in q.options"
            :key="opt.id"
            type="button"
            class="sdm-quiz__option"
            :class="{
              'is-selected': isOptionSelected(q.id, opt.id),
              'is-submitted': isSubmitted,
              'is-correct': isSubmitted && isOptionCorrect(q.id, opt.id),
              'is-incorrect':
                isSubmitted &&
                isOptionSelected(q.id, opt.id) &&
                !isOptionCorrect(q.id, opt.id),
              'is-missed':
                isSubmitted &&
                !isOptionSelected(q.id, opt.id) &&
                isOptionCorrect(q.id, opt.id),
            }"
            :role="q.type === 'multiple' ? 'checkbox' : 'radio'"
            :aria-checked="isOptionSelected(q.id, opt.id)"
            :disabled="isSubmitted"
            @click="selectOption(q.id, opt.id)"
            @keydown.enter.prevent="selectOption(q.id, opt.id)"
            @keydown.space.prevent="selectOption(q.id, opt.id)"
          >
            <!-- Checkbox / Radio Icon Indicator -->
            <span
              class="sdm-quiz__indicator"
              :class="{
                'is-round': q.type !== 'multiple',
                'is-square': q.type === 'multiple',
              }"
              aria-hidden="true"
            >
              <svg
                v-if="isOptionSelected(q.id, opt.id)"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                class="sdm-quiz__check-svg"
              >
                <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
              </svg>
            </span>

            <!-- Option Text -->
            <span class="sdm-quiz__option-text">{{ opt.text }}</span>

            <!-- Status Label after submit -->
            <span v-if="isSubmitted" class="sdm-quiz__opt-status">
              <span
                v-if="
                  isOptionCorrect(q.id, opt.id) &&
                  isOptionSelected(q.id, opt.id)
                "
                class="sdm-quiz__tag sdm-quiz__tag--correct"
              >
                ✓ Correct
              </span>
              <span
                v-else-if="
                  !isOptionCorrect(q.id, opt.id) &&
                  isOptionSelected(q.id, opt.id)
                "
                class="sdm-quiz__tag sdm-quiz__tag--incorrect"
              >
                ✕ Incorrect
              </span>
              <span
                v-else-if="
                  isOptionCorrect(q.id, opt.id) &&
                  !isOptionSelected(q.id, opt.id)
                "
                class="sdm-quiz__tag sdm-quiz__tag--missed"
              >
                (Correct Answer)
              </span>
            </span>
          </button>
        </div>

        <!-- Explanation Revealed On Submit -->
        <div
          v-if="isSubmitted && q.explanation"
          class="sdm-quiz__explanation"
          role="region"
          aria-live="polite"
        >
          <div class="sdm-quiz__explanation-header">
            <span class="sdm-quiz__explanation-icon">
              {{ getQuestionResult(q.id)?.isCorrect ? "✅" : "💡" }}
            </span>
            <strong>
              {{
                getQuestionResult(q.id)?.isCorrect ? "Correct!" : "Explanation:"
              }}
            </strong>
          </div>
          <p class="sdm-quiz__explanation-body">{{ q.explanation }}</p>
        </div>
      </section>
    </div>

    <div v-else class="sdm-quiz__empty">
      <p>No questions configured for this quiz.</p>
    </div>

    <!-- Footer Action & Score Bar -->
    <footer v-if="questions.length > 0" class="sdm-quiz__footer">
      <!-- Unsubmitted controls -->
      <div v-if="!isSubmitted" class="sdm-quiz__action-bar">
        <span class="sdm-quiz__progress-text">
          {{ answeredCount }} of {{ questions.length }} answered
        </span>

        <button
          type="button"
          class="sdm-quiz__submit-btn"
          :disabled="answeredCount === 0"
          @click="handleSubmitQuiz"
        >
          Submit Answers ({{ answeredCount }}/{{ questions.length }})
        </button>
      </div>

      <!-- Submitted score summary card -->
      <div
        v-else
        class="sdm-quiz__result-card"
        :class="{ 'is-passed': score.passed }"
      >
        <div class="sdm-quiz__result-main">
          <div class="sdm-quiz__result-badge">
            <span class="sdm-quiz__score-num">{{ score.percentage }}%</span>
            <span class="sdm-quiz__score-label">Score</span>
          </div>

          <div class="sdm-quiz__result-details">
            <h4 class="sdm-quiz__result-title">
              {{
                score.passed
                  ? "🎉 Outstanding! You passed this quiz."
                  : "💪 Good effort! Review the explanations above."
              }}
            </h4>
            <p class="sdm-quiz__result-sub">
              You answered <strong>{{ score.score }}</strong> out of
              <strong>{{ score.total }}</strong> questions correctly. (Passing
              grade: {{ passingScore }}%)
            </p>
          </div>
        </div>

        <button
          type="button"
          class="sdm-quiz__reset-btn"
          @click="resetQuiz(true)"
        >
          🔄 Retake Quiz
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.sdm-quiz {
  margin: 28px 0;
  padding: 24px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
  font-family: var(--vp-font-family-base, sans-serif);
}

.sdm-quiz__header {
  margin-bottom: 24px;
  border-bottom: 1px solid var(--vp-c-divider-light, rgba(128, 128, 128, 0.15));
  padding-bottom: 16px;
}

.sdm-quiz__header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  gap: 12px;
  flex-wrap: wrap;
}

.sdm-quiz__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(16, 185, 129, 0.12);
  color: var(--vp-c-brand-1, #10b981);
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-radius: 9999px;
}

.sdm-quiz__saved-pill {
  font-size: 0.78rem;
  padding: 3px 8px;
  background: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-2);
}

.sdm-quiz__saved-pill.is-passed {
  border-color: rgba(16, 185, 129, 0.35);
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-quiz__title {
  margin: 4px 0 6px 0;
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.sdm-quiz__desc {
  margin: 0;
  font-size: 0.95rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

.sdm-quiz__body {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.sdm-quiz__question {
  padding: 18px;
  background: var(--vp-c-bg-alt, rgba(0, 0, 0, 0.02));
  border: 1px solid var(--vp-c-divider-light, rgba(128, 128, 128, 0.15));
  border-radius: 10px;
  transition: border-color 0.2s ease;
}

.sdm-quiz__question.is-correct {
  border-left: 4px solid #10b981;
}

.sdm-quiz__question.is-incorrect {
  border-left: 4px solid #ef4444;
}

.sdm-quiz__q-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8rem;
  color: var(--vp-c-text-2);
  margin-bottom: 8px;
}

.sdm-quiz__q-number {
  font-weight: 600;
}

.sdm-quiz__q-type {
  background: var(--vp-c-bg);
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--vp-c-divider);
}

.sdm-quiz__hint-btn {
  margin-left: auto;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--vp-c-brand-1, #10b981);
  font-size: 0.82rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
}

.sdm-quiz__hint-btn:hover {
  background: rgba(16, 185, 129, 0.1);
}

.sdm-quiz__hint-box {
  margin-bottom: 12px;
  padding: 10px 14px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 6px;
  font-size: 0.88rem;
  color: var(--vp-c-text-1);
}

.sdm-quiz__q-text {
  margin: 0 0 16px 0;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
  line-height: 1.45;
}

.sdm-quiz__options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sdm-quiz__option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  text-align: left;
  background: var(--vp-c-bg);
  border: 1.5px solid var(--vp-c-divider);
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.95rem;
  color: var(--vp-c-text-1);
  transition: all 0.18s ease;
}

.sdm-quiz__option:hover:not(:disabled) {
  border-color: var(--vp-c-brand-1, #10b981);
  background: rgba(16, 185, 129, 0.04);
}

.sdm-quiz__option:focus-visible {
  outline: 2px solid var(--vp-c-brand-1, #10b981);
  outline-offset: 2px;
}

.sdm-quiz__option.is-selected {
  border-color: var(--vp-c-brand-1, #10b981);
  background: rgba(16, 185, 129, 0.08);
}

/* Submitted states */
.sdm-quiz__option.is-correct {
  border-color: #10b981 !important;
  background: rgba(16, 185, 129, 0.15) !important;
}

.sdm-quiz__option.is-incorrect {
  border-color: #ef4444 !important;
  background: rgba(239, 68, 68, 0.15) !important;
}

.sdm-quiz__option.is-missed {
  border-color: #10b981 !important;
  border-style: dashed !important;
  background: rgba(16, 185, 129, 0.05) !important;
}

.sdm-quiz__indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border: 2px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  transition: all 0.15s ease;
}

.sdm-quiz__indicator.is-round {
  border-radius: 50%;
}

.sdm-quiz__indicator.is-square {
  border-radius: 4px;
}

.sdm-quiz__option.is-selected .sdm-quiz__indicator {
  border-color: var(--vp-c-brand-1, #10b981);
  background: var(--sdm-brand-solid);
  color: white;
}

.sdm-quiz__check-svg {
  width: 14px;
  height: 14px;
}

.sdm-quiz__option-text {
  flex-grow: 1;
}

.sdm-quiz__opt-status {
  font-size: 0.8rem;
  font-weight: 700;
}

.sdm-quiz__tag {
  padding: 3px 8px;
  border-radius: 4px;
}

.sdm-quiz__tag--correct {
  color: var(--sdm-text-success);
  background: rgba(16, 185, 129, 0.2);
}

.sdm-quiz__tag--incorrect {
  color: var(--sdm-text-danger);
  background: rgba(239, 68, 68, 0.2);
}

.sdm-quiz__tag--missed {
  color: var(--sdm-text-success);
  background: rgba(16, 185, 129, 0.12);
  font-weight: 600;
}

.sdm-quiz__explanation {
  margin-top: 14px;
  padding: 12px 16px;
  background: var(--vp-c-bg);
  border-left: 3px solid var(--vp-c-brand-1, #10b981);
  border-radius: 4px;
  font-size: 0.92rem;
}

.sdm-quiz__explanation-header {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  color: var(--vp-c-text-1);
}

.sdm-quiz__explanation-body {
  margin: 0;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

.sdm-quiz__footer {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--vp-c-divider-light, rgba(128, 128, 128, 0.15));
}

.sdm-quiz__action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.sdm-quiz__progress-text {
  font-size: 0.9rem;
  color: var(--vp-c-text-2);
  font-weight: 500;
}

.sdm-quiz__submit-btn {
  padding: 10px 22px;
  background: var(--sdm-brand-solid);
  color: white;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
  transition:
    opacity 0.2s ease,
    transform 0.15s ease;
}

.sdm-quiz__submit-btn:hover:not(:disabled) {
  opacity: 0.92;
  transform: translateY(-1px);
}

.sdm-quiz__submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sdm-quiz__result-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 20px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  flex-wrap: wrap;
}

.sdm-quiz__result-card.is-passed {
  border-color: rgba(16, 185, 129, 0.5);
  background: rgba(16, 185, 129, 0.05);
}

.sdm-quiz__result-main {
  display: flex;
  align-items: center;
  gap: 18px;
}

.sdm-quiz__result-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  background: var(--sdm-brand-solid);
  color: white;
  border-radius: 50%;
  font-weight: 700;
  flex-shrink: 0;
}

.sdm-quiz__score-num {
  font-size: 1.15rem;
  line-height: 1;
}

.sdm-quiz__score-label {
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.85;
}

.sdm-quiz__result-title {
  margin: 0 0 4px 0;
  font-size: 1.05rem;
  color: var(--vp-c-text-1);
}

.sdm-quiz__result-sub {
  margin: 0;
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
}

.sdm-quiz__reset-btn {
  padding: 8px 18px;
  background: var(--vp-c-bg-alt);
  color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sdm-quiz__reset-btn:hover {
  border-color: var(--vp-c-brand-1, #10b981);
  color: var(--vp-c-brand-1, #10b981);
}

@media (max-width: 640px) {
  .sdm-quiz {
    padding: 16px;
  }
  .sdm-quiz__action-bar,
  .sdm-quiz__result-card {
    flex-direction: column;
    align-items: stretch;
  }
  .sdm-quiz__submit-btn,
  .sdm-quiz__reset-btn {
    width: 100%;
    text-align: center;
  }
}

/* Task 3.3.2: skip all quiz feedback transitions/spinner entirely. */
@media (prefers-reduced-motion: reduce) {
  .sdm-quiz,
  .sdm-quiz *,
  .sdm-quiz *::before,
  .sdm-quiz *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
