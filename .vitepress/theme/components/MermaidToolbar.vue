<script setup lang="ts">
import { computed } from "vue";

/**
 * MermaidToolbar — The small floating action bar that appears in
 * `<MermaidBlock>`. Hosts zoom controls, the copy button, and the
 * "View as text" toggle.
 */
const props = defineProps<{
  zoomLevel: number;
  copyState: "idle" | "copied" | "error";
  showText: boolean;
}>();

const emit = defineEmits<{
  (e: "zoom-in"): void;
  (e: "zoom-out"): void;
  (e: "reset"): void;
  (e: "copy"): void;
  (e: "toggle-text"): void;
}>();

const zoomPct = computed(() => Math.round(props.zoomLevel * 100));

const copyTitle = computed(() => {
  if (props.copyState === "copied") return "Copied!";
  if (props.copyState === "error") return "Failed";
  return "Copy diagram source";
});

const copyClass = computed(() => {
  if (props.copyState === "copied") return "mermaid-toolbar__btn--ok";
  if (props.copyState === "error") return "mermaid-toolbar__btn--err";
  return "";
});
</script>

<template>
  <div class="mermaid-toolbar" role="toolbar">
    <button
      type="button"
      class="mermaid-toolbar__btn"
      title="Zoom out"
      aria-label="Zoom out"
      @click="emit('zoom-out')"
    >
      −
    </button>
    <button
      type="button"
      class="mermaid-toolbar__btn mermaid-toolbar__btn--zoom"
      :title="`Reset zoom (currently ${zoomPct}%)`"
      :aria-label="`Reset zoom, currently ${zoomPct}%`"
      @click="emit('reset')"
    >
      {{ zoomPct }}%
    </button>
    <button
      type="button"
      class="mermaid-toolbar__btn"
      title="Zoom in"
      aria-label="Zoom in"
      @click="emit('zoom-in')"
    >
      +
    </button>

    <span class="mermaid-toolbar__sep" aria-hidden="true" />

    <button
      type="button"
      class="mermaid-toolbar__btn"
      :class="copyClass"
      :data-copy-state="copyState"
      :title="copyTitle"
      aria-label="Copy diagram source code"
      @click="emit('copy')"
    >
      <svg
        v-if="copyState === 'copied'"
        class="mermaid-toolbar__icon"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M3 8.5L6.5 12L13 4.5" />
      </svg>
      <svg
        v-else-if="copyState === 'error'"
        class="mermaid-toolbar__icon"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M4 4L12 12" />
        <path d="M12 4L4 12" />
      </svg>
      <svg
        v-else
        class="mermaid-toolbar__icon"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="5" y="5" width="9" height="9" rx="1.5" />
        <path
          d="M11 3V2.5A1.5 1.5 0 0 0 9.5 1h-7A1.5 1.5 0 0 0 1 2.5v7A1.5 1.5 0 0 0 2.5 11H3"
        />
      </svg>
    </button>

    <button
      type="button"
      class="mermaid-toolbar__btn"
      :class="{ 'mermaid-toolbar__btn--active': showText }"
      :title="showText ? 'Hide text view' : 'Show text view'"
      aria-label="Toggle plain-text view of diagram"
      :aria-pressed="showText"
      @click="emit('toggle-text')"
    >
      {{ showText ? "Hide text" : "View text" }}
    </button>
  </div>
</template>

<style scoped>
.mermaid-toolbar {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: color-mix(in srgb, var(--vp-c-bg) 96%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  font-size: 0.74rem;
  z-index: 2;
}

.mermaid-toolbar__btn {
  border: 0;
  background: transparent;
  color: var(--vp-c-text-2);
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  min-width: 26px;
  font-family: inherit;
  font-variant-numeric: tabular-nums;
}

.mermaid-toolbar__btn:hover {
  background: color-mix(in srgb, var(--vp-c-brand-1, #10b981) 14%, transparent);
  color: var(--vp-c-text-1);
}

.mermaid-toolbar__btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-1, #10b981);
  outline-offset: 1px;
}

.mermaid-toolbar__btn--zoom {
  min-width: 48px;
  font-size: 0.72rem;
}

.mermaid-toolbar__btn--active {
  background: color-mix(in srgb, var(--vp-c-brand-1, #10b981) 18%, transparent);
  color: var(--vp-c-brand-1, #10b981);
}

.mermaid-toolbar__btn--ok {
  color: var(--vp-c-brand-1, #10b981);
}

.mermaid-toolbar__btn--err {
  color: var(--sdm-text-danger);
}

.mermaid-toolbar__sep {
  width: 1px;
  height: 16px;
  background: var(--vp-c-divider);
  margin: 0 2px;
}

@media (prefers-reduced-motion: reduce) {
  .mermaid-toolbar__btn {
    transition: none;
  }
}

@media print {
  .mermaid-toolbar {
    display: none;
  }
}
</style>
