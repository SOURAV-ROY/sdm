<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useRoute } from "vitepress";
import { usePageCompletion } from "../composables/usePageCompletion";
import { fireCelebrationConfetti } from "../composables/useConfetti";
import Quiz from "./Quiz.vue";
import { getQuizForPage, type PredefinedQuiz } from "../../../data/quizzes";

const props = withDefaults(
  defineProps<{
    /**
     * Optional custom path override. If omitted, defaults to the current route.
     */
    path?: string;
    /**
     * Whether to fire celebratory confetti when marked complete. Default: true.
     */
    showConfetti?: boolean;
    /**
     * Whether to render an auto-generated 5-question quiz at the end of the page if mapped.
     * Default: true.
     */
    showAutoQuiz?: boolean;
  }>(),
  {
    path: "",
    showConfetti: true,
    showAutoQuiz: true,
  }
);

// Fallback to route path if available, or prop
let route: { path: string } | undefined;
try {
  route = useRoute();
} catch {
  // SSR or test context where useRoute() might not be injected
  route = undefined;
}

const targetPath = computed(() => {
  if (props.path) return props.path;
  return route?.path || "";
});

const isHome = computed(() => {
  const p = targetPath.value.trim();
  return p === "" || p === "/" || p === "index" || p === "/index.html";
});

const { isCompleted, completedAt, toggle } = usePageCompletion(targetPath);

const formattedDate = computed(() => {
  if (!completedAt.value) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(completedAt.value));
  } catch {
    return "";
  }
});

const autoQuiz = computed<PredefinedQuiz | null>(() => {
  if (!props.showAutoQuiz || isHome.value) return null;
  return getQuizForPage(targetPath.value);
});

const hasInlineQuiz = ref(false);

function checkInlineQuiz() {
  if (typeof document === "undefined") {
    hasInlineQuiz.value = false;
    return;
  }
  // Check if an inline quiz exists in the document outside this auto-quiz
  const allQuizzes = document.querySelectorAll(".sdm-quiz");
  let foundInline = false;
  for (const el of allQuizzes) {
    if (!el.closest(".sdm-auto-quiz-container")) {
      foundInline = true;
      break;
    }
  }
  hasInlineQuiz.value = foundInline;
}

// Check synchronously if DOM is available
if (typeof document !== "undefined") {
  checkInlineQuiz();
}

onMounted(() => {
  checkInlineQuiz();
});

watch(targetPath, () => {
  if (typeof window !== "undefined") {
    setTimeout(checkInlineQuiz, 50);
  }
});

const shouldRenderAutoQuiz = computed(() => {
  return Boolean(autoQuiz.value && !hasInlineQuiz.value);
});

async function handleToggle() {
  const willBeComplete = !isCompleted.value;
  toggle();
  if (willBeComplete && props.showConfetti) {
    try {
      await fireCelebrationConfetti();
    } catch {
      // Ignored if confetti fails
    }
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    void handleToggle();
  }
}

defineExpose({
  isCompleted,
  completedAt,
  autoQuiz,
  shouldRenderAutoQuiz,
  handleToggle,
});
</script>

<template>
  <div
    v-if="!isHome"
    class="sdm-page-completion"
    :class="{ 'is-completed': isCompleted }"
    role="region"
    aria-label="Page completion tracker"
  >
    <!-- Auto-generated 5-question Quiz for Major Page (Task 3.1.2) -->
    <div
      v-if="shouldRenderAutoQuiz && autoQuiz"
      class="sdm-auto-quiz-container"
    >
      <div class="sdm-auto-quiz-badge-bar">
        <span class="sdm-auto-quiz-badge">
          <span class="sdm-auto-quiz-icon" aria-hidden="true">🧠</span>
          Knowledge Check
        </span>
        <span class="sdm-auto-quiz-count">5 Questions</span>
      </div>
      <Quiz class="sdm-auto-quiz" :quiz-id="autoQuiz.id" />
    </div>

    <!-- Mark as Complete Card (Task 3.1.1) -->
    <div
      class="sdm-completion-card"
      tabindex="0"
      role="checkbox"
      :aria-checked="isCompleted"
      aria-label="Mark page as complete"
      @click="handleToggle"
      @keydown="handleKeydown"
    >
      <div
        class="sdm-completion-checkbox"
        :class="{ 'is-checked': isCompleted }"
      >
        <svg
          v-if="isCompleted"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="sdm-completion-check-icon"
          aria-hidden="true"
        >
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
        </svg>
      </div>

      <div class="sdm-completion-info">
        <div class="sdm-completion-header">
          <span class="sdm-completion-title">
            {{ isCompleted ? "Page Completed!" : "Mark as complete" }}
          </span>
          <span v-if="isCompleted" class="sdm-completion-badge"> ✓ Done </span>
        </div>

        <p class="sdm-completion-desc">
          <template v-if="isCompleted">
            Great job! You finished reading this chapter
            <span v-if="formattedDate" class="sdm-completion-date">
              on {{ formattedDate }} </span
            >.
          </template>
          <template v-else>
            Finished reading? Check this box to update your learning progress.
          </template>
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sdm-page-completion {
  margin: 36px 0 24px;
  font-family: var(--vp-font-family-base, sans-serif);
}

.sdm-auto-quiz-container {
  margin-bottom: 28px;
}

.sdm-auto-quiz-badge-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.sdm-auto-quiz-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--vp-c-brand-1, #10b981);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sdm-auto-quiz-count {
  font-size: 0.75rem;
  font-weight: 500;
  padding: 2px 8px;
  background: var(--vp-c-bg-soft, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 999px;
  color: var(--vp-c-text-2, #64748b);
}

.sdm-completion-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-radius: 12px;
  background-color: var(--vp-c-bg-soft, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  cursor: pointer;
  user-select: none;
  transition:
    border-color 0.25s ease,
    background-color 0.25s ease,
    box-shadow 0.25s ease,
    transform 0.15s ease;
  position: relative;
  outline: none;
}

.sdm-completion-card:hover {
  border-color: var(--vp-c-brand-1, #10b981);
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.08);
  transform: translateY(-1px);
}

.sdm-completion-card:focus-visible {
  border-color: var(--vp-c-brand-1, #10b981);
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25);
}

.sdm-page-completion.is-completed .sdm-completion-card {
  border-color: rgba(16, 185, 129, 0.45);
  background: linear-gradient(
    135deg,
    rgba(16, 185, 129, 0.06) 0%,
    var(--vp-c-bg-soft, #f8fafc) 100%
  );
}

.sdm-completion-checkbox {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 2px solid var(--vp-c-text-3, #94a3b8);
  background-color: var(--vp-c-bg, #ffffff);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.sdm-completion-card:hover .sdm-completion-checkbox:not(.is-checked) {
  border-color: var(--vp-c-brand-1, #10b981);
  transform: scale(1.05);
}

.sdm-completion-checkbox.is-checked {
  background-color: var(--vp-c-brand-1, #10b981);
  border-color: var(--vp-c-brand-1, #10b981);
}

.sdm-completion-check-icon {
  width: 16px;
  height: 16px;
  color: #ffffff;
  animation: sdm-check-pop 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes sdm-check-pop {
  0% {
    transform: scale(0.3) rotate(-15deg);
    opacity: 0;
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}

.sdm-completion-info {
  flex: 1;
  min-width: 0;
}

.sdm-completion-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 2px;
}

.sdm-completion-title {
  font-size: 0.98rem;
  font-weight: 600;
  color: var(--vp-c-text-1, #0f172a);
}

.sdm-completion-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  font-size: 0.72rem;
  font-weight: 600;
  border-radius: 999px;
  background-color: rgba(16, 185, 129, 0.15);
  color: var(--vp-c-brand-1, #10b981);
  letter-spacing: 0.02em;
}

.sdm-completion-desc {
  margin: 0;
  font-size: 0.85rem;
  color: var(--vp-c-text-2, #64748b);
  line-height: 1.4;
}

.sdm-completion-date {
  font-weight: 500;
  color: var(--vp-c-text-1, #0f172a);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-completion-card,
  .sdm-completion-checkbox,
  .sdm-completion-check-icon {
    transition: none !important;
    animation: none !important;
    transform: none !important;
  }
}

@media (max-width: 640px) {
  .sdm-completion-card {
    padding: 12px 14px;
    gap: 12px;
  }

  .sdm-completion-checkbox {
    width: 22px;
    height: 22px;
  }

  .sdm-completion-check-icon {
    width: 14px;
    height: 14px;
  }

  .sdm-completion-title {
    font-size: 0.92rem;
  }

  .sdm-completion-desc {
    font-size: 0.8rem;
  }
}
</style>
