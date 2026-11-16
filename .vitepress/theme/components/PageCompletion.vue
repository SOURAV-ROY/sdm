<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vitepress";
import { usePageCompletion } from "../composables/usePageCompletion";
import { fireCelebrationConfetti } from "../composables/useConfetti";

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
  }>(),
  {
    path: "",
    showConfetti: true,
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
}

.sdm-completion-card:hover {
  border-color: var(--vp-c-brand-1, #10b981);
  background-color: var(--vp-c-bg-mute, #f1f5f9);
  transform: translateY(-1px);
}

.sdm-completion-card:focus-visible {
  outline: 2px solid var(--vp-c-brand-1, #10b981);
  outline-offset: 2px;
}

.sdm-page-completion.is-completed .sdm-completion-card {
  background-color: color-mix(
    in srgb,
    var(--vp-c-brand-soft, rgba(16, 185, 129, 0.14)) 40%,
    var(--vp-c-bg-soft, #f8fafc)
  );
  border-color: var(--vp-c-brand-2, #10b981);
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.1);
}

.sdm-completion-checkbox {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 2px solid var(--vp-c-text-3, #94a3b8);
  background-color: var(--vp-c-bg, #ffffff);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.sdm-completion-card:hover .sdm-completion-checkbox:not(.is-checked) {
  border-color: var(--vp-c-brand-1, #10b981);
}

.sdm-completion-checkbox.is-checked {
  background-color: var(--vp-c-brand-1, #10b981);
  border-color: var(--vp-c-brand-1, #10b981);
  color: #ffffff;
  transform: scale(1.05);
}

.sdm-completion-check-icon {
  width: 16px;
  height: 16px;
}

.sdm-completion-info {
  flex: 1;
}

.sdm-completion-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sdm-completion-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--vp-c-text-1, #0f172a);
}

.sdm-page-completion.is-completed .sdm-completion-title {
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-completion-badge {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: var(--vp-c-brand-soft, rgba(16, 185, 129, 0.14));
  color: var(--vp-c-brand-1, #10b981);
}

.sdm-completion-desc {
  margin: 3px 0 0;
  font-size: 0.85rem;
  color: var(--vp-c-text-2, #64748b);
  line-height: 1.4;
}

.sdm-completion-date {
  font-weight: 500;
  color: var(--vp-c-text-1, #0f172a);
}

@media (max-width: 640px) {
  .sdm-completion-card {
    padding: 14px 16px;
    gap: 12px;
  }
}
</style>
