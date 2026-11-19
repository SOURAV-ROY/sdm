<script setup lang="ts">
import { computed } from "vue";
import {
  SEARCH_SYNONYM_GROUPS,
  splitHighlightSegments,
} from "../composables/useSearch";

const props = withDefaults(
  defineProps<{
    /** Optional query used to highlight matching synonym entries. */
    query?: string;
    /** How many dictionary groups to display (max is clamped to available). */
    limit?: number;
    /** Whether the panel starts expanded. */
    open?: boolean;
  }>(),
  {
    query: "",
    limit: 4,
    open: false,
  }
);

const emit = defineEmits<{
  (e: "select", phrase: string): void;
}>();

const groups = computed(() =>
  SEARCH_SYNONYM_GROUPS.slice(0, Math.max(0, props.limit))
);

const queryTerms = computed(() => [
  props.query,
  ...String(props.query ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean),
]);

function segmentsFor(text: string) {
  return splitHighlightSegments(text, queryTerms.value);
}

function select(phrase: string) {
  emit("select", phrase);
}
</script>

<template>
  <details class="sdm-search-synonyms" :open="open">
    <summary class="sdm-search-synonyms__summary">
      <svg
        class="sdm-search-synonyms__icon"
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          d="M8 3a5 5 0 1 0 3.09 8.93l3.49 3.49a1 1 0 0 0 1.42-1.42l-3.49-3.49A5 5 0 0 0 8 3Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"
        />
      </svg>
      <span class="sdm-search-synonyms__label">Search tips &amp; synonyms</span>
      <span class="sdm-search-synonyms__count" aria-hidden="true">
        {{ SEARCH_SYNONYM_GROUPS.length }}
      </span>
    </summary>

    <p class="sdm-search-synonyms__hint">
      Search is synonym-aware — “consistent hashing” also finds “consistent hash
      ring”.
    </p>

    <ul class="sdm-search-synonyms__list" role="list">
      <li
        v-for="group in groups"
        :key="group.canonical"
        class="sdm-search-synonyms__item"
      >
        <button
          type="button"
          class="sdm-search-synonyms__canonical"
          :title="`Search for ${group.canonical}`"
          @click="select(group.canonical)"
        >
          <template
            v-for="(seg, index) in segmentsFor(group.canonical)"
            :key="index"
          >
            <mark v-if="seg.match" class="sdm-search-synonyms__mark">{{
              seg.text
            }}</mark>
            <span v-else>{{ seg.text }}</span>
          </template>
        </button>
        <span class="sdm-search-synonyms__arrow" aria-hidden="true">→</span>
        <span class="sdm-search-synonyms__aliases">
          <button
            v-for="alias in group.aliases.slice(0, 2)"
            :key="alias"
            type="button"
            class="sdm-search-synonyms__alias"
            :title="`Search for ${alias}`"
            @click="select(alias)"
          >
            {{ alias }}
          </button>
        </span>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.sdm-search-synonyms {
  margin: 10px 0 4px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  overflow: hidden;
}

.sdm-search-synonyms__summary {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  cursor: pointer;
  list-style: none;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.sdm-search-synonyms__summary::-webkit-details-marker {
  display: none;
}

.sdm-search-synonyms__icon {
  width: 14px;
  height: 14px;
  color: var(--vp-c-brand-1);
  flex: none;
}

.sdm-search-synonyms__label {
  flex: 1;
}

.sdm-search-synonyms__count {
  border-radius: 999px;
  padding: 1px 6px;
  font-size: 10px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.sdm-search-synonyms__hint {
  margin: 0;
  padding: 0 10px 8px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.sdm-search-synonyms__list {
  margin: 0;
  padding: 4px 10px 10px;
  list-style: none;
}

.sdm-search-synonyms__item {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px 0;
  font-size: 11px;
}

.sdm-search-synonyms__canonical,
.sdm-search-synonyms__alias {
  border: 0;
  padding: 0;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.sdm-search-synonyms__canonical {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}

.sdm-search-synonyms__alias {
  color: var(--vp-c-text-2);
}

.sdm-search-synonyms__canonical:hover,
.sdm-search-synonyms__alias:hover {
  text-decoration: underline;
}

.sdm-search-synonyms__arrow {
  color: var(--vp-c-text-3);
}

.sdm-search-synonyms__aliases {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

.sdm-search-synonyms__mark {
  border-radius: 2px;
  padding: 0 1px;
  background: var(--vp-local-search-highlight-bg, var(--vp-c-brand-1));
  color: var(--vp-local-search-highlight-text, #fff);
}

@media (prefers-reduced-motion: reduce) {
  .sdm-search-synonyms__canonical,
  .sdm-search-synonyms__alias {
    transition: none;
  }
}
</style>
