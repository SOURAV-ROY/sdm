<script setup lang="ts">
import { computed } from "vue";
import { useData } from "vitepress";
import { useSuggestEdit } from "../composables/useSuggestEdit";

const props = withDefaults(
  defineProps<{
    /** Override the source path (mainly for tests / manual placement). */
    path?: string;
    /** GitHub owner/repo. Defaults to SOURAV-ROY/sdm. */
    repo?: string;
    /** Branch to edit. Defaults to the deployed docs branch. */
    branch?: string;
    /** Visible link text. */
    label?: string;
  }>(),
  {
    path: "",
    repo: undefined,
    branch: undefined,
    label: "Suggest an edit",
  }
);

// useData() is only available inside a VitePress app. The try/catch keeps the
// component SSR/test safe (mounting standalone in Vitest has no app context).
let page: { value?: { filePath?: string; isNotFound?: boolean } } | undefined;
try {
  page = useData().page;
} catch {
  page = undefined;
}

const sourcePath = computed(() => {
  if (props.path) return props.path;
  if (page?.value?.isNotFound) return "";
  return page?.value?.filePath ?? "";
});

const info = useSuggestEdit(() => sourcePath.value, {
  repo: props.repo,
  branch: props.branch,
});
</script>

<template>
  <a
    v-if="info.url"
    class="sdm-suggest-edit"
    :href="info.url"
    :title="info.label"
    :aria-label="info.label"
    target="_blank"
    rel="noopener noreferrer"
  >
    <svg
      class="sdm-suggest-edit__icon"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      aria-hidden="true"
    >
      <path
        d="M13.25 3.75 16.25 6.75M4 16l4.25-.75L16.1 7.4a1.77 1.77 0 0 0 0-2.5l-.5-.5a1.77 1.77 0 0 0-2.5 0L5.25 12.25 4.5 16H4Z"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    <span class="sdm-suggest-edit__label">{{ label }}</span>
  </a>
</template>

<style scoped>
.sdm-suggest-edit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 12px 0 4px;
  color: var(--vp-c-brand-1, #047857);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.2s ease;
}

.sdm-suggest-edit:hover {
  color: var(--vp-c-brand-2, #10b981);
  text-decoration: underline;
}

.sdm-suggest-edit:focus-visible {
  outline: 2px solid var(--vp-c-brand-1, #047857);
  outline-offset: 3px;
  border-radius: 3px;
}

.sdm-suggest-edit__icon {
  width: 15px;
  height: 15px;
  flex: none;
}

@media (prefers-reduced-motion: reduce) {
  .sdm-suggest-edit {
    transition: none;
  }
}

@media print {
  .sdm-suggest-edit {
    display: none;
  }
}
</style>
