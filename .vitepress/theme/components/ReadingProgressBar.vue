<template>
  <div
    class="reading-progress-container"
    role="progressbar"
    aria-label="Reading progress"
    :aria-valuenow="Math.round(progress)"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div
      class="reading-progress-bar"
      :style="{
        width: `${progress}%`,
        backgroundColor: barColor,
        boxShadow: `0 0 8px ${barColor}`,
      }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vitepress";
import {
  getModuleThemeColor,
  DEFAULT_THEME_COLOR,
} from "../composables/useScrollAnimation";
import { isReducedMotion } from "../composables/useReducedMotion";

const route = useRoute();
const progress = ref(0);

const barColor = computed(() => {
  if (!route?.path) return DEFAULT_THEME_COLOR;
  return getModuleThemeColor(route.path);
});

function calculateProgress() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    progress.value = 0;
    return;
  }

  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;

  if (docHeight <= 0) {
    progress.value = 0;
    return;
  }

  const pct = (scrollTop / docHeight) * 100;
  progress.value = Math.min(100, Math.max(0, pct));
}

let ticking = false;
function onScroll() {
  if (!ticking) {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        calculateProgress();
        ticking = false;
      });
    } else {
      calculateProgress();
      ticking = false;
    }
    ticking = true;
  }
}

onMounted(() => {
  calculateProgress();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
  }
});

watch(
  () => route?.path,
  () => {
    // Reset and recalculate on route change
    progress.value = 0;
    setTimeout(calculateProgress, 60);
  }
);
</script>

<style scoped>
.reading-progress-container {
  position: fixed;
  top: var(--vp-nav-height, 64px);
  left: 0;
  width: 100%;
  height: 3px;
  z-index: 99;
  pointer-events: none;
  background: transparent;
}

.reading-progress-bar {
  height: 100%;
  width: 0%;
  transition:
    width 0.12s linear,
    background-color 0.3s ease;
  will-change: width;
}

@media (prefers-reduced-motion: reduce) {
  .reading-progress-bar {
    transition: none !important;
  }
}
</style>
