<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { useRouter } from "vitepress";
import {
  CHORD_TIMEOUT_MS,
  dispatchSearchHotkey,
  useKeyboardShortcuts,
} from "../composables/useKeyboardShortcuts";

const open = ref(false);
const panel = ref<HTMLElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);
const titleId = "sdm-shortcuts-help-title";

let router: { go: (to?: string) => Promise<void> } | undefined;
try {
  router = useRouter();
} catch {
  router = undefined;
}

function goHome() {
  if (router) void router.go("/");
  else if (typeof window !== "undefined") window.location.assign("/");
}

function openHelp() {
  open.value = true;
}

function closeHelp() {
  open.value = false;
}

const { chordArmed, displayShortcuts } = useKeyboardShortcuts({
  onHome: goHome,
  onSearch: dispatchSearchHotkey,
  onHelp: openHelp,
});

function handleGlobalKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) {
    event.preventDefault();
    closeHelp();
  }
  // `?` is already handled by useKeyboardShortcuts (toggles below via watch).
}

onMounted(() => {
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", handleGlobalKeydown);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("keydown", handleGlobalKeydown);
  }
});

watch(open, async (isOpen) => {
  if (typeof document === "undefined") return;
  document.body.style.overflow = isOpen ? "hidden" : "";
  if (isOpen) {
    await nextTick();
    closeButton.value?.focus();
  }
});

onBeforeUnmount(() => {
  if (typeof document !== "undefined") document.body.style.overflow = "";
});

function onBackdrop(event: MouseEvent) {
  if (event.target === event.currentTarget) closeHelp();
}

/** Render a key like "?" or "g" into a <kbd> label. */
const keyLabel = (key: string) => (key === "?" ? "?" : key.toUpperCase());

defineExpose({ open, openHelp, closeHelp, chordArmed });
</script>

<template>
  <div class="sdm-shortcuts-help" aria-hidden="true">
    <!-- Leading hint shown while the `g` prefix is armed. -->
    <div v-if="chordArmed" class="sdm-shortcuts-help__hint" aria-live="polite">
      <kbd>g</kbd> … <kbd>H</kbd> home · <kbd>S</kbd> search
    </div>

    <Teleport to="body">
      <div v-if="open" class="sdm-shortcuts-help__backdrop" @click="onBackdrop">
        <div
          ref="panel"
          class="sdm-shortcuts-help__panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
        >
          <header class="sdm-shortcuts-help__head">
            <h2 :id="titleId" class="sdm-shortcuts-help__title">
              Keyboard shortcuts
            </h2>
            <button
              ref="closeButton"
              type="button"
              class="sdm-shortcuts-help__close"
              aria-label="Close keyboard shortcuts"
              @click="closeHelp"
            >
              ✕
            </button>
          </header>

          <p class="sdm-shortcuts-help__lead">
            Press <kbd>?</kbd> any time to open this panel.
          </p>

          <ul class="sdm-shortcuts-help__list">
            <li
              v-for="(shortcut, index) in displayShortcuts"
              :key="index"
              class="sdm-shortcuts-help__row"
            >
              <span class="sdm-shortcuts-help__keys">
                <template v-for="(key, ki) in shortcut.keys" :key="ki">
                  <kbd class="sdm-shortcuts-help__kbd">{{ keyLabel(key) }}</kbd>
                  <span
                    v-if="ki < shortcut.keys.length - 1"
                    class="sdm-shortcuts-help__then"
                  >
                    then
                  </span>
                </template>
              </span>
              <span class="sdm-shortcuts-help__desc">{{
                shortcut.description
              }}</span>
            </li>
          </ul>

          <p class="sdm-shortcuts-help__foot">
            Shortcuts pause while you are typing in an input. Chords time out
            after
            {{ CHORD_TIMEOUT_MS / 1000 }}s.
          </p>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.sdm-shortcuts-help {
  display: contents;
}

.sdm-shortcuts-help__hint {
  position: fixed;
  bottom: 18px;
  left: 18px;
  z-index: 90;
  padding: 6px 10px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.sdm-shortcuts-help__backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
}

.sdm-shortcuts-help__panel {
  width: min(440px, 100%);
  padding: 22px 24px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.28);
}

.sdm-shortcuts-help__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sdm-shortcuts-help__title {
  margin: 0;
  font-size: 18px;
}

.sdm-shortcuts-help__close {
  border: 0;
  border-radius: 6px;
  padding: 4px 9px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 14px;
  cursor: pointer;
}

.sdm-shortcuts-help__close:hover {
  color: var(--vp-c-brand-1);
}

.sdm-shortcuts-help__close:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.sdm-shortcuts-help__lead,
.sdm-shortcuts-help__foot {
  margin: 12px 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.sdm-shortcuts-help__list {
  margin: 16px 0;
  padding: 0;
  list-style: none;
}

.sdm-shortcuts-help__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 0;
  border-bottom: 1px solid var(--vp-c-divider);
}

.sdm-shortcuts-help__row:last-child {
  border-bottom: 0;
}

.sdm-shortcuts-help__keys {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
}

.sdm-shortcuts-help__kbd {
  display: inline-block;
  min-width: 24px;
  padding: 3px 7px;
  border: 1px solid var(--vp-c-divider);
  border-bottom-width: 2px;
  border-radius: 5px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono, monospace);
  font-size: 12px;
  text-align: center;
}

.sdm-shortcuts-help__then {
  font-size: 10px;
  color: var(--vp-c-text-3);
}

.sdm-shortcuts-help__desc {
  font-size: 13px;
  text-align: right;
}

@media (prefers-reduced-motion: reduce) {
  .sdm-shortcuts-help__backdrop {
    backdrop-filter: none;
  }
}

@media print {
  .sdm-shortcuts-help {
    display: none !important;
  }
}
</style>
