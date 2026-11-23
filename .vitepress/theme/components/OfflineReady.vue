<template>
  <!-- Task 4.1.5: Workbox service worker status, registered on the client. -->
  <div
    v-if="needRefresh || offlineReady"
    class="sdm-offline"
    role="status"
    aria-live="polite"
  >
    <template v-if="needRefresh">
      <span>New content is available.</span>
      <button type="button" class="sdm-offline__action" @click="refresh">
        Refresh
      </button>
    </template>
    <template v-else>
      <span>Ready for offline reading.</span>
      <button
        type="button"
        class="sdm-offline__action"
        @click="offlineReady = false"
      >
        Dismiss
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeMount, onBeforeUnmount, ref } from "vue";
import { isServiceWorkerSupported } from "../composables/useServiceWorker";

const offlineReady = ref(false);
const needRefresh = ref(false);
let update: (() => Promise<void> | void) | undefined;
let disposed = false;

onBeforeMount(async () => {
  if (!isServiceWorkerSupported()) return;
  try {
    // The virtual module only exists in builds where vite-plugin-pwa runs;
    // a dynamic import keeps SSR and unit tests free of it.
    const { registerSW } = await import("virtual:pwa-register");
    if (disposed) return;
    update = registerSW({
      immediate: true,
      onOfflineReady: () => {
        if (!disposed) offlineReady.value = true;
      },
      onNeedRefresh: () => {
        if (!disposed) needRefresh.value = true;
      },
    });
  } catch {
    // Offline mode is an enhancement — never break the page if it is absent.
  }
});

onBeforeUnmount(() => {
  disposed = true;
});

async function refresh() {
  await update?.();
  needRefresh.value = false;
}
</script>

<style scoped>
.sdm-offline {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-brand-1, #03694b);
  border-radius: 10px;
  background: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-text-1, #0f172a);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
  font-size: 0.85rem;
}

.sdm-offline__action {
  border: 1px solid var(--sdm-brand-solid, #03694b);
  border-radius: 6px;
  background: var(--sdm-brand-solid, #03694b);
  color: #ffffff;
  padding: 4px 10px;
  cursor: pointer;
}

.sdm-offline__action:focus-visible {
  outline: 2px solid var(--vp-c-text-1, #0f172a);
  outline-offset: 2px;
}

@media print {
  .sdm-offline {
    display: none !important;
  }
}
</style>
