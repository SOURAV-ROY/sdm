<script setup lang="ts">
import { computed, ref } from "vue";
import {
  moduleFromPath,
  useProgress,
  type ModuleManifest,
  PROGRESS_STORAGE_KEY,
} from "../composables/useProgress";

/**
 * ProgressTracker — A sticky bottom-right widget that visualizes the
 * learner's progress across the site. Reads/writes `localStorage` via
 * the `useProgress` composable and shows per-module + global percentages.
 *
 * Usage (in any .md file or in the theme layout):
 *
 *   <ClientOnly>
 *     <ProgressTracker />
 *   </ClientOnly>
 *
 * Wrap in `<ClientOnly>` because the widget reads `localStorage`, which
 * is browser-only. The widget is also self-wrapping — it renders nothing
 * during SSR even without an outer ClientOnly, but using it explicitly
 * avoids any hydration mismatch warning.
 *
 * Authors can pass a `manifest` prop to override the default page
 * inventory. If omitted, the widget still shows global counts based on
 * the user's own completions.
 */

const props = withDefaults(
  defineProps<{
    /**
     * Optional override map of module → page paths. When omitted, the
     * widget infers modules from the path of any page the user marks
     * complete (less accurate, but works without a manifest).
     */
    manifest?: ModuleManifest;
    /** Current page path — used to mark the current page complete. */
    currentPath?: string;
    /** Show the floating widget. Defaults to true. */
    showWidget?: boolean;
  }>(),
  {
    manifest: () => ({}),
    currentPath: "",
    showWidget: true,
  }
);

const progress = useProgress(props.manifest);

// ─── Local UI state ──────────────────────────────────────────────────────
const isOpen = ref(false);
const confirmReset = ref(false);

const currentModule = computed(() => moduleFromPath(props.currentPath));

// ─── Mark current page complete from outside ─────────────────────────────
// Authors can call this from page-level scripts if desired, but for
// simplicity we also expose a small "I'm done" button on the widget itself
// when the current path is known.

function markCurrent() {
  if (!props.currentPath) return;
  progress.toggle(props.currentPath);
}

function handleReset() {
  if (!confirmReset.value) {
    confirmReset.value = true;
    // Auto-clear the confirm flag after 4 seconds so a stray click
    // doesn't permanently require a double-confirm.
    setTimeout(() => (confirmReset.value = false), 4000);
    return;
  }
  progress.resetAll();
  confirmReset.value = false;
}

// ─── Derived display values ──────────────────────────────────────────────
const hasManifest = computed(() => progress.totalPages.value > 0);

const displayModules = computed(() => {
  if (hasManifest.value) return progress.moduleStats.value;
  // Fallback: roll up by inferred module so the widget still renders.
  const byModule = new Map<string, { total: number; done: number }>();
  for (const p of progress.completedPaths.value) {
    const m = moduleFromPath(p);
    const entry = byModule.get(m) ?? { total: 0, done: 0 };
    entry.total += 1;
    entry.done += 1;
    byModule.set(m, entry);
  }
  return Array.from(byModule.entries()).map(([module, v]) => ({
    module,
    total: v.total,
    done: v.done,
    percent: 100,
  }));
});
</script>

<template>
  <div
    v-if="showWidget"
    class="prog-tracker"
    :class="{ 'prog-tracker--open': isOpen }"
    role="complementary"
    aria-label="Reading progress"
  >
    <!-- Collapsed pill — always visible -->
    <button
      type="button"
      class="prog-tracker__pill"
      :aria-expanded="isOpen"
      aria-controls="prog-tracker-panel"
      @click="isOpen = !isOpen"
    >
      <svg class="prog-tracker__ring" viewBox="0 0 36 36" aria-hidden="true">
        <circle
          class="prog-tracker__ring-bg"
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke-width="3"
        />
        <circle
          class="prog-tracker__ring-fg"
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke-width="3"
          :stroke-dasharray="`${progress.globalPercent.value} 100`"
          pathLength="100"
          transform="rotate(-90 18 18)"
        />
      </svg>
      <span class="prog-tracker__pill-text">
        <strong>{{ progress.globalPercent.value }}%</strong>
        <small>progress</small>
      </span>
    </button>

    <!-- Expanded panel -->
    <div
      v-if="isOpen"
      id="prog-tracker-panel"
      class="prog-tracker__panel"
      role="dialog"
      aria-label="Progress details"
    >
      <header class="prog-tracker__head">
        <h4 class="prog-tracker__title">Your progress</h4>
        <button
          type="button"
          class="prog-tracker__close"
          aria-label="Close progress panel"
          @click="isOpen = false"
        >
          ✕
        </button>
      </header>

      <div class="prog-tracker__global">
        <div class="prog-tracker__global-bar">
          <div
            class="prog-tracker__global-fill"
            :style="{ width: `${progress.globalPercent.value}%` }"
          />
        </div>
        <div class="prog-tracker__global-stats">
          <span>
            <strong>{{ progress.completedPaths.value.length }}</strong>
            pages completed
          </span>
          <span v-if="hasManifest">
            of <strong>{{ progress.totalPages.value }}</strong> total
          </span>
          <span v-else class="prog-tracker__hint">
            (no manifest declared)
          </span>
        </div>
      </div>

      <button
        v-if="currentPath"
        type="button"
        class="prog-tracker__mark"
        :class="{
          'prog-tracker__mark--done': progress.isComplete(currentPath),
        }"
        @click="markCurrent"
      >
        {{
          progress.isComplete(currentPath)
            ? "✓ Mark current page incomplete"
            : "Mark current page complete"
        }}
      </button>

      <ul
        v-if="displayModules.length"
        class="prog-tracker__modules"
        aria-label="Progress per module"
      >
        <li
          v-for="m in displayModules"
          :key="m.module"
          class="prog-tracker__module"
        >
          <div class="prog-tracker__module-row">
            <span class="prog-tracker__module-name">{{ m.module }}</span>
            <span class="prog-tracker__module-stats">
              {{ m.done }} / {{ m.total || "—" }} · {{ m.percent }}%
            </span>
          </div>
          <div class="prog-tracker__module-bar">
            <div
              class="prog-tracker__module-fill"
              :style="{ width: `${m.percent}%` }"
            />
          </div>
        </li>
      </ul>

      <p v-else class="prog-tracker__empty">
        Mark a page complete to start tracking your progress.
      </p>

      <footer class="prog-tracker__foot">
        <code class="prog-tracker__key">key: {{ PROGRESS_STORAGE_KEY }}</code>
        <button
          type="button"
          class="prog-tracker__reset"
          :class="{ 'prog-tracker__reset--armed': confirmReset }"
          @click="handleReset"
        >
          {{ confirmReset ? "Click again to confirm" : "Reset progress" }}
        </button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/*
 * Floating widget — anchored to the bottom-right corner of the viewport
 * using fixed positioning. Glassmorphism matches the rest of the theme.
 */
.prog-tracker {
  --pt-accent: var(--vp-c-brand-1, #10b981);
  --pt-accent-soft: color-mix(in srgb, var(--pt-accent) 18%, transparent);
  --pt-accent-strong: color-mix(in srgb, var(--pt-accent) 85%, #000 0%);

  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 50;
  font-family: var(--vp-font-family-base);
}

/* ─── Collapsed pill ───────────────────────────────────────────────────── */
.prog-tracker__pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px 8px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: color-mix(in srgb, var(--vp-c-bg-soft) 95%, transparent);
  backdrop-filter: blur(12px) saturate(140%);
  -webkit-backdrop-filter: blur(12px) saturate(140%);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease;
  color: inherit;
}

.prog-tracker__pill:hover {
  transform: translateY(-2px);
  border-color: var(--pt-accent);
}

.prog-tracker__pill:focus-visible {
  outline: 2px solid var(--pt-accent);
  outline-offset: 3px;
}

.prog-tracker__ring {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
}

.prog-tracker__ring-bg {
  stroke: var(--vp-c-divider);
}

.prog-tracker__ring-fg {
  stroke: var(--pt-accent);
  stroke-linecap: round;
  transition: stroke-dasharray 0.35s ease;
}

.prog-tracker__pill-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.1;
  font-size: 0.85rem;
  color: var(--vp-c-text-1);
}

.prog-tracker__pill-text strong {
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.prog-tracker__pill-text small {
  font-size: 0.65rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--vp-c-text-2);
}

/* ─── Expanded panel ───────────────────────────────────────────────────── */
.prog-tracker__panel {
  position: absolute;
  right: 0;
  bottom: calc(100% + 10px);
  width: min(340px, calc(100vw - 36px));
  padding: 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  background: color-mix(in srgb, var(--vp-c-bg-soft) 96%, transparent);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  box-shadow:
    0 24px 48px rgba(0, 0, 0, 0.14),
    0 4px 12px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: prog-tracker-pop 0.22s ease-out;
}

@keyframes prog-tracker-pop {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.prog-tracker__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.prog-tracker__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.prog-tracker__close {
  border: 0;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background 0.15s ease;
}

.prog-tracker__close:hover {
  background: var(--pt-accent-soft);
  color: var(--pt-accent-strong);
}

.prog-tracker__close:focus-visible {
  outline: 2px solid var(--pt-accent);
  outline-offset: 2px;
}

/* ─── Global bar ───────────────────────────────────────────────────────── */
.prog-tracker__global {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prog-tracker__global-bar {
  height: 8px;
  border-radius: 999px;
  background: var(--vp-c-divider);
  overflow: hidden;
}

.prog-tracker__global-fill {
  height: 100%;
  background: linear-gradient(
    90deg,
    var(--pt-accent) 0%,
    var(--vp-c-brand-2, #6366f1) 100%
  );
  border-radius: 999px;
  transition: width 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.prog-tracker__global-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 0.8rem;
  color: var(--vp-c-text-2);
}

.prog-tracker__global-stats strong {
  color: var(--vp-c-text-1);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.prog-tracker__hint {
  font-style: italic;
  opacity: 0.8;
}

/* ─── Mark current page ────────────────────────────────────────────────── */
.prog-tracker__mark {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--pt-accent);
  border-radius: 10px;
  background: var(--pt-accent-soft);
  color: var(--pt-accent-strong);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}

.prog-tracker__mark:hover {
  background: color-mix(in srgb, var(--pt-accent) 28%, transparent);
}

.prog-tracker__mark:focus-visible {
  outline: 2px solid var(--pt-accent);
  outline-offset: 2px;
}

.prog-tracker__mark--done {
  background: color-mix(in srgb, var(--pt-accent) 22%, transparent);
}

/* ─── Modules ──────────────────────────────────────────────────────────── */
.prog-tracker__modules {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 220px;
  overflow-y: auto;
}

.prog-tracker__module {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prog-tracker__module-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
}

.prog-tracker__module-name {
  font-weight: 600;
  color: var(--vp-c-text-1);
  font-size: 0.82rem;
}

.prog-tracker__module-stats {
  font-variant-numeric: tabular-nums;
}

.prog-tracker__module-bar {
  height: 5px;
  border-radius: 999px;
  background: var(--vp-c-divider);
  overflow: hidden;
}

.prog-tracker__module-fill {
  height: 100%;
  background: var(--pt-accent);
  border-radius: 999px;
  transition: width 0.35s ease;
}

.prog-tracker__empty {
  margin: 0;
  font-size: 0.82rem;
  color: var(--vp-c-text-2);
  text-align: center;
  padding: 12px 8px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 10px;
}

/* ─── Footer ───────────────────────────────────────────────────────────── */
.prog-tracker__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--vp-c-divider);
  flex-wrap: wrap;
}

.prog-tracker__key {
  font-size: 0.68rem;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  padding: 2px 6px;
  color: var(--vp-c-text-2);
  word-break: break-all;
}

.prog-tracker__reset {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 0.72rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.prog-tracker__reset:hover {
  border-color: #ef4444;
  color: var(--sdm-text-danger);
}

.prog-tracker__reset--armed {
  background: #dc2626;
  color: #fff;
  border-color: #ef4444;
  animation: prog-tracker-pulse 1.2s ease-in-out infinite;
}

@keyframes prog-tracker-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.04);
  }
}

/* ─── Dark mode ─── */
.dark .prog-tracker__pill,
.dark .prog-tracker__panel {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 88%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-divider) 60%, transparent);
}

/* ─── Reduced motion ─── */
@media (prefers-reduced-motion: reduce) {
  .prog-tracker__pill,
  .prog-tracker__global-fill,
  .prog-tracker__module-fill,
  .prog-tracker__reset,
  .prog-tracker__ring-fg {
    transition: none;
    animation: none;
  }
  .prog-tracker__pill:hover {
    transform: none;
  }
}

/* ─── Mobile ─── */
@media (max-width: 480px) {
  .prog-tracker {
    right: 12px;
    bottom: 12px;
  }
  .prog-tracker__pill-text small {
    display: none;
  }
}
</style>
