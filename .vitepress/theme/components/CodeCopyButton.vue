<script setup lang="ts">
import { computed, onBeforeUnmount, useId } from "vue";
import { useCodeCopy } from "../composables/useCodeCopy";

const props = withDefaults(
  defineProps<{
    /** Raw source of the code block, injected at build time. */
    code: string;
    /** Fence language, used only for the accessible label. */
    lang?: string;
    /** Whether to show a text label next to the icon (defaults to icon-only). */
    showLabel?: boolean;
  }>(),
  {
    lang: "",
    showLabel: false,
  }
);

const { copyState, statusMessage, copy, reset } = useCodeCopy();

const label = computed(() => {
  if (copyState.value === "copied") return "Copied!";
  if (copyState.value === "error") return "Failed";
  return "Copy code";
});

const ariaLabel = computed(() => {
  const langPart = props.lang ? ` ${props.lang}` : "";
  return `Copy${langPart} code to clipboard`;
});

// useId() is stable across SSR and hydration (Vue 3.5+).
const statusId = `sdm-code-copy-${useId()}`;

async function handleCopy() {
  await copy(props.code);
}

onBeforeUnmount(reset);
</script>

<template>
  <span class="sdm-code-copy">
    <button
      type="button"
      class="sdm-code-copy__button"
      :class="`sdm-code-copy__button--${copyState}`"
      :title="ariaLabel"
      :aria-label="ariaLabel"
      :aria-describedby="statusId"
      @click="handleCopy"
    >
      <svg
        v-if="copyState === 'copied'"
        class="sdm-code-copy__icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path
          d="m3.5 8.5 3 3 6-7"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <svg
        v-else-if="copyState === 'error'"
        class="sdm-code-copy__icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round" />
      </svg>
      <svg
        v-else
        class="sdm-code-copy__icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        aria-hidden="true"
      >
        <rect x="5.25" y="5.25" width="8" height="8" rx="1.5" />
        <path
          d="M10.75 5.25V4A1.5 1.5 0 0 0 9.25 2.5h-5A1.5 1.5 0 0 0 2.75 4v5A1.5 1.5 0 0 0 4.25 10.5H5"
        />
      </svg>
      <span v-if="showLabel" class="sdm-code-copy__label">{{ label }}</span>
    </button>
    <span
      :id="statusId"
      class="sdm-code-copy__status"
      role="status"
      aria-live="polite"
    >
      {{ statusMessage }}
    </span>
  </span>
</template>

<style scoped>
.sdm-code-copy {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
}

.sdm-code-copy__button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--vp-code-copy-code-border-color, var(--vp-c-divider));
  border-radius: 6px;
  padding: 5px 8px;
  min-height: 28px;
  color: var(--vp-c-text-2);
  background: var(--vp-code-copy-code-bg, var(--vp-c-bg));
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  opacity: 1;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background-color 0.2s ease;
}

.sdm-code-copy__button:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.sdm-code-copy__button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-code-copy__button--copied {
  color: var(--sdm-text-success);
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.08);
}

.sdm-code-copy__button--error {
  color: var(--sdm-text-danger);
  border-color: #ef4444;
}

.sdm-code-copy__icon {
  width: 13px;
  height: 13px;
  flex: none;
}

.sdm-code-copy__status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@media (max-width: 640px) {
  .sdm-code-copy__label {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sdm-code-copy__button {
    transition: none;
  }
}

@media print {
  .sdm-code-copy {
    display: none;
  }
}
</style>
