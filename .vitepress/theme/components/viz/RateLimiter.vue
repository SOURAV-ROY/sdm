<template>
  <div
    class="rate-limiter-viz"
    data-viz="rate-limiter"
    role="region"
    aria-label="Interactive Rate Limiter Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Demo</span>
        <h4 class="viz-title">Rate Limiter Visualizer</h4>
      </div>
      <div class="stats-pills">
        <span class="stat-pill pill-allowed">
          ✓ Allowed: <strong>{{ totalAllowed }}</strong>
        </span>
        <span class="stat-pill pill-denied">
          ✕ Denied (429): <strong>{{ totalDenied }}</strong>
        </span>
        <span class="stat-pill pill-rate">
          Pass Rate: <strong>{{ passRate }}%</strong>
        </span>
      </div>
    </div>

    <!-- ── Algorithm Selector Tabs ──────────────────────────────────────── -->
    <div
      class="algo-tabs"
      role="tablist"
      aria-label="Rate limiting algorithms"
      ref="algoTabsRef"
      @keydown="onAlgoTabsKeydown"
    >
      <button
        v-for="algo in algorithms"
        :key="algo.id"
        role="tab"
        :aria-selected="currentAlgo === algo.id"
        class="algo-tab"
        :class="{ active: currentAlgo === algo.id }"
        @click="selectAlgorithm(algo.id)"
      >
        <span class="algo-icon">{{ algo.icon }}</span>
        <span class="algo-name">{{ algo.name }}</span>
      </button>
    </div>

    <!-- ── Explanation Card ────────────────────────────────────────────── -->
    <div class="algo-desc-card">
      <p class="algo-desc-text">
        <strong>{{ currentAlgoMeta.name }}:</strong>
        {{ currentAlgoMeta.desc }}
      </p>
    </div>

    <!-- ── Sliders Configuration ────────────────────────────────────────── -->
    <div class="config-grid">
      <div class="slider-box">
        <div class="slider-header">
          <label for="capacity-slider" class="slider-label">
            {{
              currentAlgo === "fixed-window" || currentAlgo === "sliding-window"
                ? "Limit (requests):"
                : "Bucket Capacity:"
            }}
          </label>
          <span class="slider-val">{{ capacity }}</span>
        </div>
        <input
          id="capacity-slider"
          type="range"
          min="3"
          max="15"
          v-model.number="capacity"
          class="param-slider"
        />
      </div>

      <div
        v-if="currentAlgo === 'token-bucket' || currentAlgo === 'leaky-bucket'"
        class="slider-box"
      >
        <div class="slider-header">
          <label for="refill-slider" class="slider-label">
            {{ currentAlgo === "token-bucket" ? "Refill Rate:" : "Leak Rate:" }}
          </label>
          <span class="slider-val">{{ ratePerSec }} / sec</span>
        </div>
        <input
          id="refill-slider"
          type="range"
          min="1"
          max="5"
          v-model.number="ratePerSec"
          class="param-slider"
        />
      </div>

      <div class="slider-box">
        <div class="slider-header">
          <label for="burst-slider" class="slider-label">Burst Size:</label>
          <span class="slider-val">{{ burstSize }} reqs</span>
        </div>
        <input
          id="burst-slider"
          type="range"
          min="2"
          max="6"
          v-model.number="burstSize"
          class="param-slider"
        />
      </div>
    </div>

    <!-- ── Controls ────────────────────────────────────────────────────── -->
    <div class="controls-bar">
      <div class="controls-left">
        <button
          type="button"
          class="rl-btn btn-primary"
          @click="sendRequest(1)"
        >
          ⚡ Send Request
        </button>
        <button
          type="button"
          class="rl-btn btn-secondary"
          @click="sendRequest(burstSize)"
        >
          🚀 Send Burst ({{ burstSize }})
        </button>
        <button
          type="button"
          class="rl-btn"
          :class="{ 'btn-auto-active': isAutoRunning }"
          @click="toggleAuto"
        >
          {{ isAutoRunning ? "⏹ Stop Traffic" : "▶ Auto Traffic" }}
        </button>
        <button type="button" class="rl-btn btn-ghost" @click="resetAll">
          ↺ Reset
        </button>
      </div>

      <!-- Live status Callout -->
      <div
        v-if="latestResult"
        class="status-callout"
        :class="latestResult.allowed ? 'status-200' : 'status-429'"
        role="status"
      >
        <span class="status-code">{{ latestResult.statusCode }}</span>
        <span class="status-reason">{{ latestResult.reason }}</span>
      </div>
    </div>

    <!-- ── Visual Representation ───────────────────────────────────────── -->
    <div class="visual-canvas">
      <!-- 1. Token Bucket View -->
      <div v-if="currentAlgo === 'token-bucket'" class="bucket-view">
        <div class="bucket-container">
          <div class="bucket-rim" />
          <div class="bucket-tokens">
            <span
              v-for="n in Math.floor(tokens)"
              :key="`token-${n}`"
              class="token-orb"
              title="Available token"
            >
              🪙
            </span>
          </div>
        </div>
        <div class="bucket-meter">
          Tokens Available:
          <strong>{{ Math.floor(tokens) }} / {{ capacity }}</strong>
        </div>
      </div>

      <!-- 2. Leaky Bucket View -->
      <div v-else-if="currentAlgo === 'leaky-bucket'" class="bucket-view">
        <div class="funnel-container">
          <div
            class="water-level"
            :style="{ height: `${(currentWater / capacity) * 100}%` }"
          />
          <div class="leak-drip" :class="{ dripping: currentWater > 0 }">
            💧
          </div>
        </div>
        <div class="bucket-meter">
          Queue Level:
          <strong>{{ currentWater.toFixed(1) }} / {{ capacity }}</strong>
          (Leaking at {{ ratePerSec }}/s)
        </div>
      </div>

      <!-- 3. Fixed Window View -->
      <div v-else-if="currentAlgo === 'fixed-window'" class="window-view">
        <div class="window-header-info">
          <span
            >Current Window:
            <strong>{{ fixedCount }} / {{ capacity }}</strong> requests</span
          >
          <span class="window-reset-timer">Window: 5s</span>
        </div>
        <div class="window-track">
          <div
            class="window-fill"
            :class="{ full: fixedCount >= capacity }"
            :style="{
              width: `${Math.min(100, (fixedCount / capacity) * 100)}%`,
            }"
          />
        </div>
        <div class="window-markers">
          <span
            v-for="i in capacity"
            :key="i"
            class="req-pip"
            :class="{ active: i <= fixedCount }"
          />
        </div>
      </div>

      <!-- 4. Sliding Window View -->
      <div v-else-if="currentAlgo === 'sliding-window'" class="window-view">
        <div class="window-header-info">
          <span
            >Active in 5s Window:
            <strong
              >{{ slidingTimestamps.length }} / {{ capacity }}</strong
            ></span
          >
          <span class="window-reset-timer">Rolling Window</span>
        </div>
        <div class="window-track sliding-track">
          <span
            v-for="ts in slidingTimestamps"
            :key="ts"
            class="sliding-dot"
            :style="{ left: `${getSlidingDotPosition(ts)}%` }"
            title="Request timestamp"
          />
        </div>
        <div class="sliding-axis">
          <span>-5s ago</span>
          <span>Now</span>
        </div>
      </div>
    </div>

    <!-- ── Live Log Feed ──────────────────────────────────────────────── -->
    <div class="log-panel">
      <div class="log-title">Recent Decision History</div>
      <div class="log-entries">
        <div
          v-for="log in recentLogs"
          :key="log.id"
          class="log-row"
          :class="log.allowed ? 'log-allowed' : 'log-denied'"
        >
          <span class="log-time">{{ log.time }}</span>
          <span class="log-code-badge">{{ log.statusCode }}</span>
          <span class="log-text">{{ log.message }}</span>
        </div>
        <div v-if="recentLogs.length === 0" class="log-empty">
          No requests yet. Click "Send Request" or "Send Burst" to begin.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  evaluateTokenBucket,
  evaluateLeakyBucket,
  evaluateFixedWindow,
  evaluateSlidingWindow,
  type RateLimiterAlgorithm,
  type RateLimitResult,
} from "../../composables/useRateLimiter";
import { handleRovingKeydown } from "../../composables/useVizKeyboard";

interface HistoryLog {
  id: number;
  time: string;
  statusCode: number;
  allowed: boolean;
  message: string;
}

const algorithms: Array<{
  id: RateLimiterAlgorithm;
  name: string;
  icon: string;
  desc: string;
}> = [
  {
    id: "token-bucket",
    name: "Token Bucket",
    icon: "🪙",
    desc: "Tokens refill at a steady rate. Bursts are permitted up to bucket capacity. Best for general API rate limiting.",
  },
  {
    id: "leaky-bucket",
    name: "Leaky Bucket",
    icon: "🚰",
    desc: "Requests enter a queue and process at a fixed constant rate. Smooths out traffic spikes; overflows are dropped.",
  },
  {
    id: "fixed-window",
    name: "Fixed Window",
    icon: "🪟",
    desc: "Counts requests per fixed time block. Very fast with Redis INCR, but vulnerable to 2x boundary bursts.",
  },
  {
    id: "sliding-window",
    name: "Sliding Window",
    icon: "📈",
    desc: "Evaluates requests against a smooth sliding window based on timestamps. Prevents boundary edge attacks.",
  },
];

// Configuration
const currentAlgo = ref<RateLimiterAlgorithm>("token-bucket");
const capacity = ref<number>(8);
const ratePerSec = ref<number>(2);
const burstSize = ref<number>(3);

// State for Token Bucket
const tokens = ref<number>(capacity.value);
let lastTokenRefill = Date.now();

// State for Leaky Bucket
const currentWater = ref<number>(0);
let lastLeakTime = Date.now();

// State for Fixed Window
const fixedCount = ref<number>(0);
let windowStart = Date.now();
const WINDOW_SIZE_MS = 5000;

// State for Sliding Window
const slidingTimestamps = ref<number[]>([]);

// Metrics & Log
const totalAllowed = ref<number>(0);
const totalDenied = ref<number>(0);
const latestResult = ref<RateLimitResult | null>(null);
const recentLogs = ref<HistoryLog[]>([]);
let logIdCounter = 0;

// Auto-traffic timer
const isAutoRunning = ref<boolean>(false);
let autoTimer: ReturnType<typeof setInterval> | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;

const currentAlgoMeta = computed(() => {
  return algorithms.find((a) => a.id === currentAlgo.value)!;
});

const passRate = computed(() => {
  const total = totalAllowed.value + totalDenied.value;
  if (total === 0) return 100;
  return Math.round((totalAllowed.value / total) * 100);
});

function selectAlgorithm(id: RateLimiterAlgorithm) {
  currentAlgo.value = id;
  resetAll();
}

/** Arrow / Home / End navigation between algorithm tabs (WAI-ARIA APG). */
const algoTabsRef = ref<HTMLElement | null>(null);
function onAlgoTabsKeydown(event: KeyboardEvent) {
  handleRovingKeydown(event, {
    container: algoTabsRef.value ?? event.currentTarget,
    currentIndex: algorithms.findIndex((a) => a.id === currentAlgo.value),
    count: algorithms.length,
    onSelect: (index) => selectAlgorithm(algorithms[index].id),
  });
}

function getSlidingDotPosition(ts: number): number {
  const now = Date.now();
  const age = now - ts;
  const pct = 100 - (age / WINDOW_SIZE_MS) * 100;
  return Math.max(0, Math.min(100, pct));
}

// Background tick to refill tokens and leak water
function tick() {
  const now = Date.now();

  if (currentAlgo.value === "token-bucket") {
    const elapsed = now - lastTokenRefill;
    tokens.value = Math.min(
      capacity.value,
      tokens.value + (elapsed / 1000) * ratePerSec.value
    );
    lastTokenRefill = now;
  } else if (currentAlgo.value === "leaky-bucket") {
    const elapsed = now - lastLeakTime;
    currentWater.value = Math.max(
      0,
      currentWater.value - (elapsed / 1000) * ratePerSec.value
    );
    lastLeakTime = now;
  } else if (currentAlgo.value === "sliding-window") {
    // Evict old timestamps
    const boundary = now - WINDOW_SIZE_MS;
    slidingTimestamps.value = slidingTimestamps.value.filter(
      (t) => t > boundary
    );
  } else if (currentAlgo.value === "fixed-window") {
    if (now >= windowStart + WINDOW_SIZE_MS) {
      windowStart = now;
      fixedCount.value = 0;
    }
  }
}

function sendRequest(count = 1) {
  tick();
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    let res: RateLimitResult;

    if (currentAlgo.value === "token-bucket") {
      const tb = evaluateTokenBucket(
        tokens.value,
        capacity.value,
        ratePerSec.value,
        0,
        1
      );
      tokens.value = tb.newTokens;
      res = tb.result;
    } else if (currentAlgo.value === "leaky-bucket") {
      const lb = evaluateLeakyBucket(
        currentWater.value,
        capacity.value,
        ratePerSec.value,
        0,
        1
      );
      currentWater.value = lb.newWater;
      res = lb.result;
    } else if (currentAlgo.value === "fixed-window") {
      const fw = evaluateFixedWindow(
        windowStart,
        fixedCount.value,
        capacity.value,
        WINDOW_SIZE_MS,
        now,
        1
      );
      windowStart = fw.newWindowStart;
      fixedCount.value = fw.newCount;
      res = fw.result;
    } else {
      const sw = evaluateSlidingWindow(
        slidingTimestamps.value,
        capacity.value,
        WINDOW_SIZE_MS,
        now
      );
      slidingTimestamps.value = sw.newTimestamps;
      res = sw.result;
    }

    if (res.allowed) {
      totalAllowed.value++;
    } else {
      totalDenied.value++;
    }

    latestResult.value = res;

    logIdCounter++;
    const timeStr = new Date().toTimeString().split(" ")[0];
    recentLogs.value.unshift({
      id: logIdCounter,
      time: timeStr,
      statusCode: res.statusCode,
      allowed: res.allowed,
      message: res.reason,
    });

    if (recentLogs.value.length > 8) {
      recentLogs.value.pop();
    }
  }
}

function toggleAuto() {
  if (isAutoRunning.value) {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    isAutoRunning.value = false;
  } else {
    isAutoRunning.value = true;
    autoTimer = setInterval(() => {
      sendRequest(1);
    }, 600);
  }
}

function resetAll() {
  if (autoTimer) clearInterval(autoTimer);
  isAutoRunning.value = false;
  tokens.value = capacity.value;
  currentWater.value = 0;
  fixedCount.value = 0;
  slidingTimestamps.value = [];
  lastTokenRefill = Date.now();
  lastLeakTime = Date.now();
  windowStart = Date.now();
  totalAllowed.value = 0;
  totalDenied.value = 0;
  latestResult.value = null;
  recentLogs.value = [];
}

onMounted(() => {
  tokens.value = capacity.value;
  tickTimer = setInterval(tick, 200);
});

onBeforeUnmount(() => {
  if (autoTimer) clearInterval(autoTimer);
  if (tickTimer) clearInterval(tickTimer);
});
</script>

<style scoped>
.rate-limiter-viz {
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

.pill-allowed strong {
  color: var(--sdm-text-success);
}

.pill-denied strong {
  color: var(--sdm-text-danger);
}

/* ── Tabs ────────────────────────────────────────────────────────────── */
.algo-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.algo-tab {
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

.algo-tab:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.algo-tab.active {
  background: var(--sdm-brand-solid);
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
  font-weight: 600;
}

.algo-desc-card {
  padding: 10px 14px;
  margin-bottom: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--vp-c-brand-1);
  border-radius: 6px;
}

.algo-desc-text {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

/* ── Config Sliders ──────────────────────────────────────────────────── */
.config-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.slider-box {
  padding: 10px 12px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.slider-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-bottom: 6px;
}

.slider-val {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}

.param-slider {
  width: 100%;
}

/* ── Controls Bar ────────────────────────────────────────────────────── */
.controls-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.controls-left {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rl-btn {
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-primary {
  background: var(--sdm-brand-solid);
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
}

.btn-primary:hover {
  background: var(--sdm-brand-solid-hover);
}

.btn-secondary {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.btn-auto-active {
  background: #dc2626 !important;
  color: #ffffff !important;
}

.btn-ghost {
  background: transparent;
}

.status-callout {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}

.status-200 {
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid #10b981;
  color: var(--sdm-text-success);
}

.status-429 {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid #ef4444;
  color: var(--sdm-text-danger);
}

.status-code {
  font-weight: bold;
}

/* ── Visual Canvas ───────────────────────────────────────────────────── */
.visual-canvas {
  padding: 20px;
  margin-bottom: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 140px;
}

.bucket-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.bucket-container {
  width: 140px;
  height: 90px;
  border: 3px solid var(--vp-c-brand-1);
  border-top: none;
  border-radius: 0 0 16px 16px;
  background: var(--vp-c-bg-soft);
  display: flex;
  flex-wrap: wrap-reverse;
  align-content: flex-start;
  padding: 6px;
  gap: 4px;
  overflow: hidden;
}

.funnel-container {
  position: relative;
  width: 100px;
  height: 90px;
  border: 3px solid #06b6d4;
  border-top: none;
  background: var(--vp-c-bg-soft);
  border-radius: 0 0 8px 8px;
  overflow: hidden;
}

.water-level {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  background: #06b6d4;
  opacity: 0.6;
  transition: height 0.2s ease;
}

.leak-drip {
  position: absolute;
  bottom: 2px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 14px;
}

.token-orb {
  font-size: 18px;
}

.bucket-meter {
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.window-view {
  width: 100%;
  max-width: 440px;
}

.window-header-info {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--vp-c-text-1);
  margin-bottom: 8px;
}

.window-track {
  width: 100%;
  height: 16px;
  background: var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 8px;
}

.window-fill {
  height: 100%;
  background: var(--vp-c-brand-1);
  transition: width 0.2s ease;
}

.window-fill.full {
  background: #ef4444;
}

.window-markers {
  display: flex;
  gap: 4px;
}

.req-pip {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--vp-c-divider);
}

.req-pip.active {
  background: var(--vp-c-brand-1);
}

.sliding-track {
  position: relative;
  height: 24px;
}

.sliding-dot {
  position: absolute;
  top: 4px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  box-shadow: 0 0 6px var(--vp-c-brand-1);
  transform: translateX(-50%);
}

.sliding-axis {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--vp-c-text-3);
}

/* ── Log Panel ───────────────────────────────────────────────────────── */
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

.log-time {
  color: var(--vp-c-text-3);
  font-family: var(--vp-font-family-mono);
}

.log-code-badge {
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
}

.log-allowed .log-code-badge {
  background: rgba(16, 185, 129, 0.15);
  color: var(--sdm-text-success);
}

.log-denied .log-code-badge {
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
}

.log-text {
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
  .rate-limiter-viz,
  .rate-limiter-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
