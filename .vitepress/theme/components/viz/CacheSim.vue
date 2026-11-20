<template>
  <div
    class="cache-sim-viz"
    data-viz="cache-sim"
    role="region"
    aria-label="Interactive Cache Eviction Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Simulator</span>
        <h4 class="viz-title">Cache Eviction Simulator</h4>
      </div>
      <div class="stats-pills">
        <span class="stat-pill pill-hits">
          ✓ Hits: <strong>{{ hits }}</strong>
        </span>
        <span class="stat-pill pill-misses">
          ✕ Misses: <strong>{{ misses }}</strong>
        </span>
        <span class="stat-pill pill-evicts">
          🗑️ Evictions: <strong>{{ evictions }}</strong>
        </span>
        <span class="stat-pill pill-rate">
          Hit Rate: <strong>{{ hitRate }}%</strong>
        </span>
      </div>
    </div>

    <!-- ── Policy Selector Tabs ────────────────────────────────────────── -->
    <div
      class="policy-tabs"
      role="tablist"
      aria-label="Cache eviction policies"
      ref="policyTabsRef"
      @keydown="onPolicyTabsKeydown"
    >
      <button
        v-for="p in policies"
        :key="p.id"
        role="tab"
        :aria-selected="currentPolicy === p.id"
        class="policy-tab"
        :class="{ active: currentPolicy === p.id }"
        @click="selectPolicy(p.id)"
      >
        <span class="policy-icon">{{ p.icon }}</span>
        <span class="policy-name">{{ p.name }}</span>
      </button>
    </div>

    <!-- ── Explanation Card ────────────────────────────────────────────── -->
    <div class="policy-desc-card">
      <p class="policy-desc-text">
        <strong>{{ currentPolicyMeta.name }}:</strong>
        {{ currentPolicyMeta.desc }}
      </p>
    </div>

    <!-- ── Settings & Inputs ────────────────────────────────────────────── -->
    <div class="toolbar-grid">
      <!-- Capacity Slider -->
      <div class="slider-box">
        <div class="slider-header">
          <label for="capacity-range" class="slider-label"
            >Cache Capacity:</label
          >
          <span class="slider-val">{{ capacity }} slots</span>
        </div>
        <input
          id="capacity-range"
          type="range"
          min="2"
          max="6"
          v-model.number="capacity"
          @change="onCapacityChange"
          class="param-slider"
        />
      </div>

      <!-- Key/Value Action Form -->
      <form class="action-form" @submit.prevent>
        <input
          v-model="inputKey"
          type="text"
          class="input-field key-input"
          placeholder="Key (e.g. a)"
          maxlength="8"
          aria-label="Cache key"
        />
        <input
          v-model="inputValue"
          type="text"
          class="input-field val-input"
          placeholder="Val (e.g. 1)"
          maxlength="12"
          aria-label="Cache value"
        />
        <button
          type="button"
          class="sim-btn btn-primary"
          @click="doSet"
          :disabled="!inputKey.trim()"
        >
          PUT
        </button>
        <button
          type="button"
          class="sim-btn btn-secondary"
          @click="doGet"
          :disabled="!inputKey.trim()"
        >
          GET
        </button>
      </form>

      <!-- Preset Sequence & Reset -->
      <div class="aux-actions">
        <button
          type="button"
          class="sim-btn btn-preset"
          @click="runSampleSequence"
          title="Executes canonical: put(a), put(b), put(c), get(a), put(d)"
        >
          ▶ Canonical Demo
        </button>
        <button type="button" class="sim-btn btn-ghost" @click="resetCache">
          ↺ Clear
        </button>
      </div>
    </div>

    <!-- ── Eviction Notification Banner ────────────────────────────────── -->
    <transition name="fade">
      <div
        v-if="latestOp"
        class="op-banner"
        :class="getOpBannerClass(latestOp.status)"
        role="status"
      >
        <span class="op-status-tag">{{ latestOp.status }}</span>
        <span class="op-desc">{{ latestOp.reason }}</span>
      </div>
    </transition>

    <!-- ── Cache Memory Visualization Slots ────────────────────────────── -->
    <div class="cache-memory-view">
      <div class="memory-header">
        <span
          >In-Memory Storage ({{ currentEntries.length }} / {{ capacity }} slots
          occupied)</span
        >
        <span class="order-legend">
          {{
            currentPolicy === "LRU"
              ? "Left: MRU (Most Recent) ➔ Right: LRU (Next to evict)"
              : currentPolicy === "LFU"
                ? "Left: Highest Frequency ➔ Right: Lowest Frequency"
                : "Left: Newest ➔ Right: Oldest"
          }}
        </span>
      </div>

      <div class="slots-container">
        <!-- Rendered Active Slots in Order -->
        <div
          v-for="(item, idx) in currentEntries"
          :key="item.key"
          class="slot-card active-slot"
          :class="{
            'next-victim':
              idx === currentEntries.length - 1 &&
              currentEntries.length === capacity,
            'recently-touched': touchedKey === item.key,
          }"
        >
          <div class="slot-header">
            <strong class="slot-key">"{{ item.key }}"</strong>
            <span class="slot-tag" v-if="idx === 0">MRU</span>
            <span
              class="slot-tag tag-victim"
              v-else-if="
                idx === currentEntries.length - 1 &&
                currentEntries.length === capacity
              "
            >
              Next Evict
            </span>
          </div>
          <div class="slot-body">
            <span class="slot-val">{{ item.value }}</span>
          </div>
          <div class="slot-footer">
            <span
              >Uses: <strong>{{ item.accessCount }}</strong></span
            >
            <span>Age: {{ item.lastAccessed }}</span>
          </div>
        </div>

        <!-- Empty Slots Fillers -->
        <div
          v-for="emptyIdx in emptySlotCount"
          :key="`empty-${emptyIdx}`"
          class="slot-card empty-slot"
        >
          <span class="empty-text">Empty Slot</span>
        </div>
      </div>
    </div>

    <!-- ── Operations History Log ──────────────────────────────────────── -->
    <div class="log-panel">
      <div class="log-title">Step-by-Step Operation Log</div>
      <div class="log-entries">
        <div
          v-for="entry in history"
          :key="entry.id"
          class="log-row"
          :class="`log-${entry.status.toLowerCase()}`"
        >
          <span class="log-op">{{ entry.op }}</span>
          <strong class="log-key">"{{ entry.key }}"</strong>
          <span class="log-badge">{{ entry.status }}</span>
          <span class="log-reason">{{ entry.reason }}</span>
        </div>
        <div v-if="history.length === 0" class="log-empty">
          No operations yet. Try PUT or click "Canonical Demo" to run a guided
          sequence.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import {
  CacheSimulator,
  type CachePolicy,
  type CacheEntry,
  type OpResult,
} from "../../composables/useCacheSim";
import { handleRovingKeydown } from "../../composables/useVizKeyboard";

interface HistoryItem extends OpResult {
  id: number;
}

const policies: Array<{
  id: CachePolicy;
  name: string;
  icon: string;
  desc: string;
}> = [
  {
    id: "LRU",
    name: "Least Recently Used (LRU)",
    icon: "🕒",
    desc: "Evicts the entry that has not been accessed for the longest period of time. Standard default for general application caching.",
  },
  {
    id: "LFU",
    name: "Least Frequently Used (LFU)",
    icon: "📊",
    desc: "Evicts the item with the lowest request count. Ideal when a small subset of items are repeatedly popular (heavy-tail).",
  },
  {
    id: "FIFO",
    name: "First In, First Out (FIFO)",
    icon: "🚶",
    desc: "Evicts the oldest inserted item regardless of how often or recently it was accessed. Simple queue behavior.",
  },
];

const currentPolicy = ref<CachePolicy>("LRU");
const capacity = ref<number>(3);
const inputKey = ref<string>("");
const inputValue = ref<string>("");

const sim = ref<CacheSimulator>(
  new CacheSimulator(capacity.value, currentPolicy.value)
);
const currentEntries = ref<CacheEntry[]>([]);
const hits = ref<number>(0);
const misses = ref<number>(0);
const evictions = ref<number>(0);
const hitRate = ref<number>(0);

const latestOp = ref<OpResult | null>(null);
const history = ref<HistoryItem[]>([]);
const touchedKey = ref<string | null>(null);
let historyId = 0;

const currentPolicyMeta = computed(() => {
  return policies.find((p) => p.id === currentPolicy.value)!;
});

const emptySlotCount = computed(() => {
  return Math.max(0, capacity.value - currentEntries.value.length);
});

function syncState() {
  currentEntries.value = sim.value.getEntriesInOrder();
  hits.value = sim.value.hits;
  misses.value = sim.value.misses;
  evictions.value = sim.value.evictions;
  hitRate.value = sim.value.hitRate;
}

/** Arrow / Home / End navigation between policy tabs (WAI-ARIA APG). */
const policyTabsRef = ref<HTMLElement | null>(null);
function onPolicyTabsKeydown(event: KeyboardEvent) {
  handleRovingKeydown(event, {
    container: policyTabsRef.value ?? event.currentTarget,
    currentIndex: policies.findIndex((p) => p.id === currentPolicy.value),
    count: policies.length,
    onSelect: (index) => selectPolicy(policies[index].id),
  });
}

function selectPolicy(p: CachePolicy) {
  currentPolicy.value = p;
  sim.value = new CacheSimulator(capacity.value, p);
  latestOp.value = null;
  history.value = [];
  touchedKey.value = null;
  syncState();
}

function onCapacityChange() {
  const currentItems = currentEntries.value;
  sim.value = new CacheSimulator(capacity.value, currentPolicy.value);
  for (const item of currentItems.slice(0, capacity.value)) {
    sim.value.set(item.key, item.value);
  }
  syncState();
}

function recordOp(res: OpResult) {
  latestOp.value = res;
  historyId++;
  history.value.unshift({ ...res, id: historyId });
  if (history.value.length > 8) history.value.pop();

  touchedKey.value = res.key;
  setTimeout(() => {
    if (touchedKey.value === res.key) touchedKey.value = null;
  }, 1200);

  syncState();
}

function doGet() {
  const k = inputKey.value.trim();
  if (!k) return;
  const res = sim.value.get(k);
  recordOp(res);
  inputKey.value = "";
}

function doSet() {
  const k = inputKey.value.trim();
  if (!k) return;
  const v = inputValue.value.trim() || "val";
  const res = sim.value.set(k, v);
  recordOp(res);
  inputKey.value = "";
  inputValue.value = "";
}

function runSampleSequence() {
  resetCache();
  // Canonical sequence matching 04-caching/caching.md lines 371-377
  const steps: Array<() => void> = [
    () => recordOp(sim.value.set("a", "1")),
    () => recordOp(sim.value.set("b", "2")),
    () => recordOp(sim.value.set("c", "3")),
    () => recordOp(sim.value.get("a")), // Access 'a' -> moves to MRU
    () => recordOp(sim.value.set("d", "4")), // Evicts 'b' in LRU!
  ];

  steps.forEach((step, idx) => {
    setTimeout(step, idx * 500);
  });
}

function resetCache() {
  sim.value.clear();
  latestOp.value = null;
  history.value = [];
  touchedKey.value = null;
  syncState();
}

function getOpBannerClass(status: string): string {
  switch (status) {
    case "HIT":
      return "banner-hit";
    case "MISS":
      return "banner-miss";
    case "EVICTED":
      return "banner-evict";
    default:
      return "banner-info";
  }
}
</script>

<style scoped>
.cache-sim-viz {
  margin: 28px 0;
  padding: 20px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
}

.viz-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.viz-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.viz-badge {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.viz-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.stats-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.stat-pill {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 20px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.pill-hits strong {
  color: var(--sdm-text-success);
}

.pill-misses strong {
  color: var(--sdm-text-warning);
}

.pill-evicts strong {
  color: var(--sdm-text-danger);
}

/* ── Policy Tabs ─────────────────────────────────────────────────────── */
.policy-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.policy-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.policy-tab:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.policy-tab.active {
  background: var(--sdm-brand-solid);
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
  font-weight: 600;
}

.policy-desc-card {
  padding: 10px 14px;
  margin-bottom: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--vp-c-brand-1);
  border-radius: 6px;
}

.policy-desc-text {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

/* ── Toolbar Grid ────────────────────────────────────────────────────── */
.toolbar-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 12px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.slider-box {
  min-width: 150px;
}

.slider-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-bottom: 4px;
}

.slider-val {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}

.param-slider {
  width: 100%;
}

.action-form {
  display: flex;
  gap: 6px;
  align-items: center;
}

.input-field {
  padding: 6px 10px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  outline: none;
}

/* Task 3.3.5: visible focus indicator for the custom-styled inputs. */
.input-field:focus-visible {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 2px var(--vp-c-brand-soft, rgba(16, 185, 129, 0.25));
}

.key-input {
  width: 70px;
}

.val-input {
  width: 90px;
}

.sim-btn {
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-primary {
  background: var(--sdm-brand-solid);
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--sdm-brand-solid-hover);
}

.btn-secondary {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.btn-preset {
  background: #4f46e5;
  color: #ffffff;
  border-color: #6366f1;
}

.btn-preset:hover {
  background: #4f46e5;
}

.btn-ghost {
  background: transparent;
}

.aux-actions {
  display: flex;
  gap: 6px;
}

/* ── Operation Banner ────────────────────────────────────────────────── */
.op-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 13px;
  margin-bottom: 16px;
}

.banner-hit {
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid #10b981;
  color: var(--sdm-text-success);
}

.banner-miss {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid #f59e0b;
  color: var(--sdm-text-warning);
}

.banner-evict {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid #ef4444;
  color: var(--sdm-text-danger);
}

.banner-info {
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-1);
}

.op-status-tag {
  font-weight: 700;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.08);
}

/* ── Cache Slots ─────────────────────────────────────────────────────── */
.cache-memory-view {
  padding: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin-bottom: 16px;
}

.memory-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}

.order-legend {
  color: var(--vp-c-brand-1);
  font-weight: 500;
}

.slots-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}

.slot-card {
  padding: 12px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 95px;
  transition: all 0.25s ease;
}

.active-slot {
  background: var(--vp-c-bg-soft);
  border: 2px solid var(--vp-c-brand-1);
}

.active-slot.next-victim {
  border-color: #ef4444;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.2);
}

.active-slot.recently-touched {
  transform: scale(1.03);
  box-shadow: 0 0 12px var(--vp-c-brand-soft);
}

.empty-slot {
  border: 2px dashed var(--vp-c-divider);
  background: transparent;
  align-items: center;
  justify-content: center;
}

.empty-text {
  font-size: 11px;
  color: var(--vp-c-text-3);
  font-style: italic;
}

.slot-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.slot-key {
  font-size: 14px;
  color: var(--vp-c-text-1);
}

.slot-tag {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.tag-victim {
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
}

.slot-body {
  margin: 6px 0;
}

.slot-val {
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-2);
}

.slot-footer {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--vp-c-text-3);
}

/* ── History Log ─────────────────────────────────────────────────────── */
.log-panel {
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}

.log-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 8px;
}

.log-entries {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 130px;
  overflow-y: auto;
}

.log-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 3px 0;
  border-bottom: 1px dashed var(--vp-c-divider);
}

.log-op {
  font-weight: 600;
  font-family: var(--vp-font-family-mono);
}

.log-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
}

.log-hit .log-badge {
  background: rgba(16, 185, 129, 0.15);
  color: var(--sdm-text-success);
}

.log-miss .log-badge {
  background: rgba(245, 158, 11, 0.15);
  color: var(--sdm-text-warning);
}

.log-evicted .log-badge {
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
}

.log-reason {
  color: var(--vp-c-text-2);
}

.log-empty {
  font-size: 12px;
  color: var(--vp-c-text-3);
  font-style: italic;
  padding: 6px 0;
}

/* Task 3.3.2: reduced-motion fallback for every transition in this viz. */
@media (prefers-reduced-motion: reduce) {
  .cache-sim-viz,
  .cache-sim-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
