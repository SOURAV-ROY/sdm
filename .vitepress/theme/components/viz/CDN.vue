<template>
  <div
    class="cdn-viz"
    data-viz="cdn-routing"
    role="region"
    aria-label="Interactive CDN Edge Routing Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Architecture</span>
        <h4 class="viz-title">CDN Edge Routing & Anycast Simulator</h4>
      </div>
      <div class="latency-pill" :class="`pill-${cacheMode}`">
        <span class="pill-label">Effective Latency:</span>
        <strong>{{ activeLatency }}ms</strong>
        <span class="pill-saving" v-if="cacheMode === 'hit'">
          (⚡ {{ metrics.savingsPercent }}% faster)
        </span>
      </div>
    </div>

    <!-- ── Toolbar Controls ────────────────────────────────────────────── -->
    <div class="cdn-toolbar" role="toolbar" aria-label="CDN Simulator Controls">
      <!-- Client Location Picker -->
      <div class="toolbar-group">
        <label for="client-select" class="group-label">Client Location:</label>
        <select
          id="client-select"
          v-model="selectedClientId"
          class="cdn-select"
          @change="onClientChange"
        >
          <option v-for="c in clientOptions" :key="c.id" :value="c.id">
            {{ c.city }}, {{ c.country }} ({{ c.isp }})
          </option>
        </select>
      </div>

      <!-- Cache Mode Segmented Control -->
      <div class="toolbar-group">
        <span class="group-label">Delivery Mode:</span>
        <div
          class="segmented-control"
          role="radiogroup"
          aria-label="Delivery Mode"
          ref="cacheModeGroupRef"
          @keydown="onCacheModeKeydown"
        >
          <button
            type="button"
            class="seg-btn"
            :class="{ active: cacheMode === 'hit' }"
            role="radio"
            :aria-checked="cacheMode === 'hit'"
            @click="cacheMode = 'hit'"
          >
            <span class="status-dot dot-hit"></span>
            Cache HIT (Edge)
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: cacheMode === 'miss' }"
            role="radio"
            :aria-checked="cacheMode === 'miss'"
            @click="cacheMode = 'miss'"
          >
            <span class="status-dot dot-miss"></span>
            Cache MISS (Fetch)
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: cacheMode === 'bypass' }"
            role="radio"
            :aria-checked="cacheMode === 'bypass'"
            @click="cacheMode = 'bypass'"
          >
            <span class="status-dot dot-bypass"></span>
            Direct Origin (No CDN)
          </button>
        </div>
      </div>

      <!-- Action Button -->
      <div class="toolbar-group">
        <button type="button" class="send-btn" @click="dispatchRequest">
          🚀 Dispatch Request
        </button>
      </div>
    </div>

    <!-- ── Interactive SVG World Map ────────────────────────────────────── -->
    <p :id="mapDescriptionId" class="sdm-sr-only">
      World map of CDN edge locations. Client in {{ activeClient.city }},
      {{ activeClient.country }} is routed to the nearest point of presence,
      {{ metrics.nearestPoP.city }}. Delivery mode is {{ cacheMode }}; effective
      latency {{ activeLatency }} milliseconds.
    </p>
    <div class="map-card">
      <svg
        viewBox="0 0 800 400"
        class="world-map-svg"
        role="img"
        aria-label="World Map with Edge PoP Locations"
        :aria-describedby="mapDescriptionId"
      >
        <defs>
          <linearGradient id="edge-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#3b82f6" />
          </linearGradient>
          <linearGradient id="miss-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#ef4444" />
          </linearGradient>
          <linearGradient id="direct-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ef4444" />
            <stop offset="100%" stop-color="#991b1b" />
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <!-- Continental Outlines (Stylized SVG landmass polygons) -->
        <g class="continents">
          <!-- North America -->
          <path
            d="M 80,60 L 190,50 L 260,80 L 250,150 L 200,190 L 170,240 L 150,220 L 120,180 L 90,120 Z"
            class="continent-path"
          />
          <!-- South America -->
          <path
            d="M 230,230 L 310,240 L 340,290 L 290,360 L 250,370 L 230,300 Z"
            class="continent-path"
          />
          <!-- Europe -->
          <path
            d="M 410,70 L 510,70 L 520,120 L 480,160 L 420,140 L 400,100 Z"
            class="continent-path"
          />
          <!-- Africa -->
          <path
            d="M 420,170 L 500,170 L 530,230 L 490,320 L 440,300 L 410,220 Z"
            class="continent-path"
          />
          <!-- Asia -->
          <path
            d="M 520,60 L 730,70 L 760,150 L 700,210 L 620,230 L 530,170 Z"
            class="continent-path"
          />
          <!-- Australia -->
          <path
            d="M 680,280 L 780,280 L 770,350 L 700,350 Z"
            class="continent-path"
          />
        </g>

        <!-- Lat/Lon Guide Grids -->
        <line
          x1="0"
          y1="200"
          x2="800"
          y2="200"
          class="map-grid-line"
          stroke-dasharray="4,4"
        />
        <line
          x1="400"
          y1="0"
          x2="400"
          y2="400"
          class="map-grid-line"
          stroke-dasharray="4,4"
        />

        <!-- Dynamic Request Route Lines -->
        <!-- 1. Cache HIT / MISS: Route Client -> Nearest Edge PoP -->
        <path
          v-if="cacheMode !== 'bypass'"
          :d="
            buildArcPath(
              activeClient.x,
              activeClient.y,
              metrics.nearestPoP.x,
              metrics.nearestPoP.y
            )
          "
          class="route-path route-edge"
          :class="{ animating: isTransmitting }"
        />

        <!-- 2. Cache MISS: Route Edge PoP -> Origin Server -->
        <path
          v-if="cacheMode === 'miss'"
          :d="
            buildArcPath(
              metrics.nearestPoP.x,
              metrics.nearestPoP.y,
              origin.x,
              origin.y
            )
          "
          class="route-path route-miss"
          :class="{ animating: isTransmitting }"
        />

        <!-- 3. Direct Origin (Bypass CDN): Route Client -> Origin directly -->
        <path
          v-if="cacheMode === 'bypass'"
          :d="buildArcPath(activeClient.x, activeClient.y, origin.x, origin.y)"
          class="route-path route-direct"
          :class="{ animating: isTransmitting }"
        />

        <!-- All Edge PoP Locations -->
        <g
          v-for="pop in pops"
          :key="pop.id"
          class="pop-marker"
          :class="{ 'is-nearest': pop.id === metrics.nearestPoP.id }"
          :transform="`translate(${pop.x}, ${pop.y})`"
        >
          <circle r="12" class="pop-pulse" />
          <circle r="5" class="pop-dot" />
          <text y="-8" class="pop-label">
            {{ pop.city }} ({{ pop.region }})
          </text>
        </g>

        <!-- Origin Server Node -->
        <g
          class="origin-node"
          :transform="`translate(${origin.x}, ${origin.y})`"
        >
          <circle r="16" class="origin-ring" />
          <rect
            x="-8"
            y="-8"
            width="16"
            height="16"
            rx="3"
            class="origin-core"
          />
          <text y="22" class="origin-label">Central Origin (US-East)</text>
        </g>

        <!-- Active Client Node -->
        <g
          class="client-node"
          :transform="`translate(${activeClient.x}, ${activeClient.y})`"
        >
          <circle r="14" class="client-pulse" />
          <circle r="7" class="client-core" />
          <text y="-14" class="client-label">
            Client: {{ activeClient.city }}
          </text>
        </g>
      </svg>
    </div>

    <!-- ── Lower Panel: Latency Breakdown & Edge Metrics ─────────────── -->
    <div class="metrics-grid">
      <!-- Latency Comparison Card -->
      <div class="metrics-card">
        <h5 class="card-heading">Round-Trip Latency Comparison</h5>
        <div class="bars-container">
          <!-- 1. Edge Cache Hit -->
          <div class="latency-row" :class="{ selected: cacheMode === 'hit' }">
            <div class="row-header">
              <span class="row-title">⚡ With CDN (Cache HIT)</span>
              <span class="row-ms">{{ metrics.edgeHitLatencyMs }} ms</span>
            </div>
            <div class="bar-track">
              <div
                class="bar-fill fill-hit"
                :style="{
                  width: `${Math.min(100, (metrics.edgeHitLatencyMs / metrics.directOriginLatencyMs) * 100)}%`,
                }"
              ></div>
            </div>
            <span class="row-desc"
              >Served from nearest Edge PoP ({{ metrics.nearestPoP.city }}) ~{{
                metrics.clientDistanceToPoPKm
              }}
              km away.</span
            >
          </div>

          <!-- 2. Edge Cache Miss -->
          <div class="latency-row" :class="{ selected: cacheMode === 'miss' }">
            <div class="row-header">
              <span class="row-title">🔄 With CDN (Cache MISS)</span>
              <span class="row-ms">{{ metrics.edgeMissLatencyMs }} ms</span>
            </div>
            <div class="bar-track">
              <div
                class="bar-fill fill-miss"
                :style="{
                  width: `${Math.min(100, (metrics.edgeMissLatencyMs / metrics.directOriginLatencyMs) * 100)}%`,
                }"
              ></div>
            </div>
            <span class="row-desc"
              >Terminates TLS at Edge + fetches origin over warmed HTTP/2
              backbone.</span
            >
          </div>

          <!-- 3. Direct Origin -->
          <div
            class="latency-row"
            :class="{ selected: cacheMode === 'bypass' }"
          >
            <div class="row-header">
              <span class="row-title">🐢 Direct Origin (No CDN)</span>
              <span class="row-ms">{{ metrics.directOriginLatencyMs }} ms</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill fill-direct" style="width: 100%"></div>
            </div>
            <span class="row-desc"
              >Full 3× RTT public transit to origin ({{
                metrics.clientDistanceToOriginKm
              }}
              km).</span
            >
          </div>
        </div>
      </div>

      <!-- Edge Routing Insights Card -->
      <div class="insights-card">
        <h5 class="card-heading">CDN Architectural Mechanics</h5>
        <ul class="insights-list">
          <li>
            <strong>Anycast BGP Routing:</strong> Client DNS resolves to a
            shared Anycast IP. Internet routers automatically steer packets to
            the geographically nearest Edge PoP (<strong>{{
              metrics.nearestPoP.city
            }}</strong
            >).
          </li>
          <li>
            <strong>Edge TLS Termination:</strong> TCP (3-way) and TLS 1.3
            handshakes complete in
            <strong>{{ metrics.edgeHitLatencyMs }}ms</strong> at the edge
            instead of crossing the ocean.
          </li>
          <li>
            <strong>Origin Connection Pooling:</strong> On cache miss, Edge PoPs
            maintain persistent, pre-warmed multiplexed connections to the
            origin, eliminating handshake round-trips.
          </li>
          <li>
            <strong>Origin Offload:</strong> With an average cache hit ratio of
            <strong
              >{{
                (metrics.nearestPoP.cacheHitRatio * 100).toFixed(0)
              }}%</strong
            >, backend servers experience a 90%+ traffic reduction.
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, useId } from "vue";
import {
  getEdgePoPs,
  getClientLocations,
  getDefaultOrigin,
  calculateLatencyComparison,
  type ClientLocation,
} from "../../composables/useCDN";
import { handleRovingKeydown } from "../../composables/useVizKeyboard";

type CacheMode = "hit" | "miss" | "bypass";
const CACHE_MODES: readonly CacheMode[] = Object.freeze([
  "hit",
  "miss",
  "bypass",
]);

// Task 3.3.4 — stable id for the hidden SVG description.
const mapDescriptionId = `sdm-cdn-${useId()}`;

const pops = getEdgePoPs();
const clientOptions = getClientLocations();
const origin = getDefaultOrigin();

const selectedClientId = ref<string>("client-tokyo");
const cacheMode = ref<CacheMode>("hit");

/** Arrow / Home / End navigation between delivery-mode radios (WAI-ARIA APG). */
const cacheModeGroupRef = ref<HTMLElement | null>(null);
function onCacheModeKeydown(event: KeyboardEvent) {
  handleRovingKeydown(event, {
    container: cacheModeGroupRef.value ?? event.currentTarget,
    currentIndex: CACHE_MODES.indexOf(cacheMode.value),
    count: CACHE_MODES.length,
    onSelect: (index) => (cacheMode.value = CACHE_MODES[index]),
  });
}
const isTransmitting = ref<boolean>(false);

const activeClient = computed<ClientLocation>(() => {
  return (
    clientOptions.find((c) => c.id === selectedClientId.value) ||
    clientOptions[0]
  );
});

const metrics = computed(() => {
  return calculateLatencyComparison(activeClient.value, origin, pops);
});

const activeLatency = computed(() => {
  if (cacheMode.value === "hit") return metrics.value.edgeHitLatencyMs;
  if (cacheMode.value === "miss") return metrics.value.edgeMissLatencyMs;
  return metrics.value.directOriginLatencyMs;
});

function onClientChange() {
  dispatchRequest();
}

function dispatchRequest() {
  isTransmitting.value = true;
  setTimeout(() => {
    isTransmitting.value = false;
  }, 1000);
}

/**
 * Builds a smooth quadratic bezier curved path between two SVG coordinates.
 */
function buildArcPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = (x1 + x2) / 2 - dy * 0.15;
  const cy = (y1 + y2) / 2 + dx * 0.15;

  return `M ${x1},${y1} Q ${cx},${cy} ${x2},${y2}`;
}
</script>

<style scoped>
.cdn-viz {
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  background: var(--vp-c-bg-soft, #f8fafc);
  border-radius: 14px;
  padding: 1.5rem;
  margin: 2rem 0;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
}

/* ── Header ────────────────────────────────────────────────────────── */
.viz-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.25rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--vp-c-divider, #e2e8f0);
}

.viz-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.viz-badge {
  font-size: 0.72rem;
  text-transform: uppercase;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--vp-c-brand, #3b82f6);
}

.viz-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.latency-pill {
  font-size: 0.85rem;
  padding: 0.4rem 0.85rem;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.pill-hit {
  background: rgba(16, 185, 129, 0.12);
  color: var(--sdm-text-success);
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.pill-miss {
  background: rgba(245, 158, 11, 0.12);
  color: var(--sdm-text-warning);
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.pill-bypass {
  background: rgba(239, 68, 68, 0.12);
  color: var(--sdm-text-danger);
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.pill-label {
  font-weight: 500;
  opacity: 0.8;
}

.pill-saving {
  font-size: 0.75rem;
  font-weight: 700;
}

/* ── Toolbar ───────────────────────────────────────────────────────── */
.cdn-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 0.85rem 1rem;
  margin-bottom: 1.25rem;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.group-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
}

.cdn-select {
  padding: 0.35rem 0.65rem;
  border-radius: 6px;
  font-size: 0.82rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #0f172a);
}

.segmented-control {
  display: flex;
  gap: 0.25rem;
  background: var(--vp-c-bg-mute, #f1f5f9);
  padding: 0.2rem;
  border-radius: 8px;
}

.seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.65rem;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 500;
  border: none;
  background: transparent;
  color: var(--vp-c-text-2, #64748b);
  cursor: pointer;
  transition: all 0.2s ease;
}

.seg-btn.active {
  background: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-text-1, #0f172a);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
}

.dot-hit {
  background: #10b981;
}

.dot-miss {
  background: #f59e0b;
}

.dot-bypass {
  background: #ef4444;
}

.send-btn {
  padding: 0.4rem 0.85rem;
  border-radius: 6px;
  font-size: 0.82rem;
  font-weight: 600;
  background: var(--vp-c-brand, #3b82f6);
  color: #ffffff;
  border: none;
  cursor: pointer;
  transition: background 0.2s ease;
}

.send-btn:hover {
  background: #2563eb;
}

/* ── SVG Map Card ──────────────────────────────────────────────────── */
.map-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1rem;
  margin-bottom: 1.5rem;
  overflow: hidden;
}

.world-map-svg {
  width: 100%;
  height: auto;
  background: radial-gradient(
    circle at center,
    rgba(56, 189, 248, 0.04),
    transparent 70%
  );
}

.continent-path {
  fill: var(--vp-c-bg-mute, #e2e8f0);
  stroke: var(--vp-c-divider, #cbd5e1);
  stroke-width: 1.5px;
  opacity: 0.85;
}

.map-grid-line {
  stroke: var(--vp-c-divider, #cbd5e1);
  stroke-width: 1px;
  opacity: 0.4;
}

/* Route Lines */
.route-path {
  fill: none;
  stroke-width: 3px;
  stroke-linecap: round;
}

.route-edge {
  stroke: url(#edge-flow);
}

.route-miss {
  stroke: url(#miss-flow);
  stroke-dasharray: 6, 4;
}

.route-direct {
  stroke: url(#direct-flow);
  stroke-dasharray: 8, 4;
}

.route-path.animating {
  stroke-dashoffset: 100;
  animation: dash 1s linear infinite;
}

@keyframes dash {
  to {
    stroke-dashoffset: 0;
  }
}

/* PoP Markers */
.pop-marker {
  cursor: pointer;
}

.pop-pulse {
  fill: rgba(59, 130, 246, 0.15);
  animation: pulse-pop 2.5s infinite ease-in-out;
}

.pop-dot {
  fill: var(--vp-c-brand, #3b82f6);
  stroke: #ffffff;
  stroke-width: 1.5px;
}

.pop-marker.is-nearest .pop-pulse {
  fill: rgba(16, 185, 129, 0.3);
}

.pop-marker.is-nearest .pop-dot {
  fill: #10b981;
}

.pop-label {
  font-size: 9px;
  font-weight: 600;
  fill: var(--vp-c-text-2, #475569);
  text-anchor: middle;
}

.pop-marker.is-nearest .pop-label {
  font-weight: 700;
  fill: #059669;
}

@keyframes pulse-pop {
  0%,
  100% {
    r: 8px;
    opacity: 0.3;
  }
  50% {
    r: 16px;
    opacity: 0.7;
  }
}

/* Origin Node */
.origin-ring {
  fill: rgba(239, 68, 68, 0.15);
}

.origin-core {
  fill: #ef4444;
  stroke: #ffffff;
  stroke-width: 2px;
}

.origin-label {
  font-size: 10px;
  font-weight: 700;
  fill: #b91c1c;
  text-anchor: middle;
}

/* Client Node */
.client-pulse {
  fill: rgba(16, 185, 129, 0.25);
  animation: pulse-pop 2s infinite ease-in-out;
}

.client-core {
  fill: #10b981;
  stroke: #ffffff;
  stroke-width: 2px;
}

.client-label {
  font-size: 10px;
  font-weight: 700;
  fill: #065f46;
  text-anchor: middle;
}

/* ── Lower Metrics Grid ────────────────────────────────────────────── */
.metrics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 850px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.card-heading {
  margin: 0 0 1rem 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.metrics-card,
.insights-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
}

.bars-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.latency-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem;
  border-radius: 8px;
  border: 1px solid transparent;
}

.latency-row.selected {
  background: var(--vp-c-bg-mute, #f8fafc);
  border-color: var(--vp-c-brand, #3b82f6);
}

.row-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.row-title {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-text-1, #0f172a);
}

.row-ms {
  font-size: 0.85rem;
  font-weight: 700;
  font-family: var(--vp-font-family-mono, monospace);
  color: var(--vp-c-brand, #3b82f6);
}

.bar-track {
  height: 8px;
  background: var(--vp-c-divider, #e2e8f0);
  border-radius: 9999px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 9999px;
  transition: width 0.4s ease;
}

.fill-hit {
  background: #10b981;
}

.fill-miss {
  background: #f59e0b;
}

.fill-direct {
  background: #ef4444;
}

.row-desc {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.insights-list {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.8rem;
  color: var(--vp-c-text-2, #334155);
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

/* Task 3.3.2: no route pulses or transitions when motion is reduced. */
@media (prefers-reduced-motion: reduce) {
  .cdn-viz,
  .cdn-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
