<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onBeforeUnmount,
  ref,
  watch,
  useId,
} from "vue";
import MermaidToolbar from "./MermaidToolbar.vue";
import { buildDiagramDescriptor } from "../composables/useDiagramA11y";
import {
  diagramToDescription,
  parseMermaidText,
  type MermaidTextDiagram,
} from "../composables/useMermaidEnhance";
import { initProgressiveMermaid } from "../composables/useScrollAnimation";

/**
 * MermaidBlock — A wrapper component that enhances a Mermaid SVG with:
 *   1. Copy diagram code button (Task 1.2.3)
 *   2. Pan & zoom toolbar (Task 1.2.2)
 *   3. "View as text" a11y toggle (Task 1.2.4)
 *   4. Collapsible `<details>` wrap (Task 1.2.5)
 *
 * In practice, this component is auto-injected by the
 * `enhanceMermaidBlocks()` transformer in `.vitepress/theme/index.ts` —
 * authors don't need to use it directly. It is also exposed globally
 * for manual use:
 *
 *   <MermaidBlock :code="myDiagram" />
 *
 * The wrapped `<slot/>` is the already-rendered mermaid SVG injected
 * by `vitepress-plugin-mermaid`. We don't re-render it.
 */

const props = withDefaults(
  defineProps<{
    /** Raw mermaid diagram source — used for the copy button + text view. */
    code: string;
    /** Wrap in <details>; default expanded. */
    collapsible?: boolean;
    /** Default the collapsible wrapper to collapsed. */
    defaultCollapsed?: boolean;
    /** Optional title for the collapsible summary. */
    title?: string;
  }>(),
  {
    collapsible: true,
    defaultCollapsed: false,
    title: "Diagram",
  }
);

// ─── Reactive UI state ───────────────────────────────────────────────────
const collapsed = ref<boolean>(props.defaultCollapsed);
const showText = ref<boolean>(false);
const copyState = ref<"idle" | "copied" | "error">("idle");
const zoomLevel = ref<number>(1);
const rootRef = ref<HTMLElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

// ─── Parse the diagram source for the a11y view ──────────────────────────
const parsed = computed<MermaidTextDiagram>(() => parseMermaidText(props.code));
const descriptionLines = computed(() => diagramToDescription(parsed.value));

// Task 3.3.4 — a hidden, always-present description linked by aria-describedby.
// useId() keeps the id stable across SSR and hydration.
const descriptionId = `sdm-mermaid-${useId()}`;
const diagramLabel = computed(
  () => buildDiagramDescriptor(props.code, props.title).label
);
const diagramDescription = computed(() => descriptionLines.value.join(" "));

function applyDiagramA11y() {
  if (!svgRef.value) return;
  svgRef.value.setAttribute("role", "img");
  svgRef.value.setAttribute("aria-label", diagramLabel.value);
  svgRef.value.setAttribute("aria-describedby", descriptionId);
  svgRef.value.setAttribute("focusable", "false");
}

// ─── Copy button ─────────────────────────────────────────────────────────
async function copyCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    copyState.value = "error";
    setTimeout(() => (copyState.value = "idle"), 1800);
    return;
  }
  try {
    await navigator.clipboard.writeText(props.code);
    copyState.value = "copied";
  } catch {
    copyState.value = "error";
  }
  setTimeout(() => (copyState.value = "idle"), 1800);
}

// ─── Pan & zoom ──────────────────────────────────────────────────────────
// Tiny, dependency-free pan/zoom handler (saves ~10 KB vs svg-pan-zoom).

let dragging = false;
let dragStartX = 0;
let dragStartY = 0;
let panX = 0;
let panY = 0;

function applyTransform() {
  if (!svgRef.value) return;
  svgRef.value.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel.value})`;
  svgRef.value.style.transformOrigin = "center center";
  svgRef.value.style.transition = dragging ? "none" : "transform 0.18s ease";
}

function zoomBy(delta: number) {
  zoomLevel.value = Math.max(0.4, Math.min(4, zoomLevel.value + delta));
  applyTransform();
}

function resetZoom() {
  zoomLevel.value = 1;
  panX = 0;
  panY = 0;
  applyTransform();
}

function onWheel(e: WheelEvent) {
  if (!e.ctrlKey && !e.metaKey) return; // zoom only when ctrl/cmd held
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 0.15 : -0.15);
}

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return;
  dragging = true;
  dragStartX = e.clientX - panX;
  dragStartY = e.clientY - panY;
  try {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  applyTransform();
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return;
  panX = e.clientX - dragStartX;
  panY = e.clientY - dragStartY;
  applyTransform();
}

function onPointerUp(e: PointerEvent) {
  dragging = false;
  try {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  applyTransform();
}

let cleanupProgressive: (() => void) | null = null;

// ─── Mount: hook up zoom/pan on the existing SVG inside the slot ────────
onMounted(async () => {
  await nextTick();
  if (!rootRef.value) return;
  const svg = rootRef.value.querySelector("svg") as SVGSVGElement | null;
  if (!svg) return;
  svgRef.value = svg;
  svg.style.touchAction = "none";
  svg.style.cursor = "grab";
  svg.addEventListener("wheel", onWheel, { passive: false });
  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerUp);
  svg.addEventListener("pointercancel", onPointerUp);
  applyTransform();
  applyDiagramA11y();
  cleanupProgressive = initProgressiveMermaid(svg);
});

onBeforeUnmount(() => {
  cleanupProgressive?.();
  if (!svgRef.value) return;
  svgRef.value.removeEventListener("wheel", onWheel);
  svgRef.value.removeEventListener("pointerdown", onPointerDown);
  svgRef.value.removeEventListener("pointermove", onPointerMove);
  svgRef.value.removeEventListener("pointerup", onPointerUp);
  svgRef.value.removeEventListener("pointercancel", onPointerUp);
});

watch(zoomLevel, applyTransform);
watch([diagramLabel, diagramDescription], applyDiagramA11y);

function toggleText() {
  showText.value = !showText.value;
}
</script>

<template>
  <div ref="rootRef" class="mermaid-block">
    <!-- Task 3.3.4: screen-reader description for the rendered SVG. -->
    <p :id="descriptionId" class="sdm-sr-only">{{ diagramDescription }}</p>

    <details
      v-if="collapsible"
      class="mermaid-block__details"
      :open="!collapsed"
      @toggle="(e) => (collapsed = !(e.target as HTMLDetailsElement).open)"
    >
      <summary class="mermaid-block__summary">
        <span class="mermaid-block__summary-icon" aria-hidden="true">📊</span>
        <span class="mermaid-block__summary-text">{{ title }}</span>
        <span class="mermaid-block__summary-hint" aria-hidden="true">
          {{ collapsed ? "click to expand" : "click to collapse" }}
        </span>
      </summary>

      <div class="mermaid-block__body">
        <slot />
        <p
          v-if="showText"
          class="mermaid-block__text-view"
          role="region"
          aria-label="Diagram described in plain text"
        >
          <strong>{{ descriptionLines[0] }}</strong>
          <span v-if="descriptionLines[1]">{{ descriptionLines[1] }}</span>
          <span v-if="descriptionLines[2]">{{ descriptionLines[2] }}</span>
        </p>
        <MermaidToolbar
          :zoom-level="zoomLevel"
          :copy-state="copyState"
          :show-text="showText"
          @zoom-in="zoomBy(0.2)"
          @zoom-out="zoomBy(-0.2)"
          @reset="resetZoom"
          @copy="copyCode"
          @toggle-text="toggleText"
        />
      </div>
    </details>

    <div v-else class="mermaid-block__body">
      <slot />
      <p
        v-if="showText"
        class="mermaid-block__text-view"
        role="region"
        aria-label="Diagram described in plain text"
      >
        <strong>{{ descriptionLines[0] }}</strong>
        <span v-if="descriptionLines[1]">{{ descriptionLines[1] }}</span>
        <span v-if="descriptionLines[2]">{{ descriptionLines[2] }}</span>
      </p>
      <MermaidToolbar
        :zoom-level="zoomLevel"
        :copy-state="copyState"
        :show-text="showText"
        @zoom-in="zoomBy(0.2)"
        @zoom-out="zoomBy(-0.2)"
        @reset="resetZoom"
        @copy="copyCode"
        @toggle-text="toggleText"
      />
    </div>
  </div>
</template>

<style scoped>
.mermaid-block {
  --mb-accent: var(--vp-c-brand-1, #10b981);
  --mb-accent-soft: color-mix(in srgb, var(--mb-accent) 14%, transparent);

  margin: 24px 0;
  position: relative;
  border-radius: 12px;
  background: color-mix(in srgb, var(--vp-c-bg-soft) 92%, transparent);
  border: 1px solid var(--vp-c-divider);
  overflow: hidden;
}

.mermaid-block__summary {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  cursor: pointer;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--vp-c-text-2);
  list-style: none;
  user-select: none;
  transition: background 0.15s ease;
}

.mermaid-block__summary::-webkit-details-marker {
  display: none;
}

.mermaid-block__summary:hover {
  background: var(--mb-accent-soft);
  color: var(--vp-c-text-1);
}

.mermaid-block__summary-icon {
  font-size: 1rem;
}

.mermaid-block__summary-hint {
  margin-left: auto;
  font-size: 0.74rem;
  font-weight: 500;
  opacity: 0.7;
}

.mermaid-block__body {
  position: relative;
  padding: 16px 20px 20px;
  text-align: center;
}

.mermaid-block__body :deep(svg) {
  max-width: 100%;
  height: auto;
  display: inline-block;
}

.mermaid-block__text-view {
  display: block;
  margin: 12px auto 0;
  padding: 10px 14px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  font-size: 0.82rem;
  line-height: 1.55;
  color: var(--vp-c-text-2);
  text-align: left;
  font-variant-numeric: tabular-nums;
  font-family: var(--vp-font-family-base);
}

.mermaid-block__text-view strong {
  display: block;
  margin-bottom: 6px;
  color: var(--vp-c-text-1);
  font-weight: 700;
}

.mermaid-block__text-view span {
  display: block;
}

.dark .mermaid-block {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 86%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .mermaid-block__summary {
    transition: none;
  }
}

@media print {
  .mermaid-block__text-view {
    display: none;
  }
}
</style>
