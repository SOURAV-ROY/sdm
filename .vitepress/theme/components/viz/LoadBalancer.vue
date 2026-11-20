<template>
  <div
    class="lb-visualizer"
    data-viz="load-balancer"
    role="region"
    aria-label="Load Balancer Interactive Visualizer"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Simulation</span>
        <h4 class="viz-title">Load Balancer Visualizer</h4>
      </div>
      <div class="viz-stats-pill">
        Total Handled: <strong>{{ totalRequestsDispatched }}</strong>
      </div>
    </div>

    <!-- ── Algorithm Selector Tabs ──────────────────────────────────────── -->
    <div
      class="algo-tabs"
      role="tablist"
      aria-label="Load balancing algorithms"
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
        @click="setAlgorithm(algo.id)"
      >
        <span class="algo-icon">{{ algo.icon }}</span>
        <span class="algo-name">{{ algo.name }}</span>
      </button>
    </div>

    <!-- ── Algorithm Description Card ───────────────────────────────────── -->
    <div class="algo-desc-card">
      <p class="algo-desc-text">
        <strong>{{ currentAlgoMeta.name }}:</strong>
        {{ currentAlgoMeta.desc }}
      </p>
    </div>

    <!-- ── Controls Bar ────────────────────────────────────────────────── -->
    <div class="controls-bar">
      <div class="controls-left">
        <button
          type="button"
          class="lb-btn btn-primary"
          @click="sendSingleRequest"
        >
          ⚡ Send Request
        </button>
        <button
          type="button"
          class="lb-btn btn-secondary"
          @click="sendBurst(5)"
        >
          🚀 Burst (5)
        </button>
        <button
          type="button"
          class="lb-btn"
          :class="{ 'btn-active-auto': isAutoTraffic }"
          @click="toggleAutoTraffic"
        >
          {{ isAutoTraffic ? "⏹ Stop Auto" : "▶ Auto Traffic" }}
        </button>
        <button type="button" class="lb-btn btn-ghost" @click="resetAll">
          ↺ Reset
        </button>
      </div>

      <div v-if="currentAlgo === 'ip-hash'" class="ip-selector">
        <label for="client-ip-select" class="ip-label">Client IP:</label>
        <select id="client-ip-select" v-model="selectedIp" class="ip-dropdown">
          <option value="192.168.1.10">192.168.1.10 (Client A)</option>
          <option value="192.168.1.20">192.168.1.20 (Client B)</option>
          <option value="192.168.1.30">192.168.1.30 (Client C)</option>
          <option value="10.0.0.99">10.0.0.99 (Client D)</option>
        </select>
      </div>
    </div>

    <!-- ── Flow Visualization Diagram ──────────────────────────────────── -->
    <div class="diagram-canvas">
      <!-- Client Node -->
      <div class="node-box client-box">
        <div class="node-icon">👤</div>
        <div class="node-title">Clients</div>
        <div class="node-sub">{{ selectedIp }}</div>
      </div>

      <!-- Connector to LB -->
      <div class="flow-pipe pipe-client-lb">
        <span
          v-if="hasInFlight"
          class="flow-dot"
          :class="{ moving: !isReducedMotionActive }"
        />
      </div>

      <!-- Load Balancer Node -->
      <div class="node-box lb-box">
        <div class="node-icon">⚖️</div>
        <div class="node-title">Load Balancer</div>
        <span class="lb-algo-tag">{{ currentAlgoMeta.short }}</span>
      </div>

      <!-- Connectors & Server Pool -->
      <div class="servers-pool">
        <div
          v-for="srv in servers"
          :key="srv.id"
          class="server-card"
          :class="{ highlighted: activeServerId === srv.id }"
          :style="{ '--srv-color': srv.color }"
        >
          <div class="server-card-top">
            <span
              class="server-status-dot"
              :style="{ backgroundColor: srv.color }"
            />
            <strong class="server-name">{{ srv.name }}</strong>
            <span class="server-host">({{ srv.host }})</span>
          </div>

          <div class="server-metrics">
            <div class="metric-row">
              <span class="metric-label">Active Conns:</span>
              <span class="metric-val conn-val">{{
                srv.activeConnections
              }}</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">Requests:</span>
              <span class="metric-val">{{ srv.totalRequests }}</span>
            </div>
            <div v-if="currentAlgo === 'weighted'" class="weight-control">
              <label :for="`w-${srv.id}`" class="metric-label"
                >Weight: {{ srv.weight }}</label
              >
              <input
                :id="`w-${srv.id}`"
                type="range"
                min="1"
                max="5"
                v-model.number="srv.weight"
                class="weight-slider"
              />
            </div>
          </div>

          <!-- Share percentage bar -->
          <div class="server-bar-wrap">
            <div
              class="server-bar-fill"
              :style="{
                width: `${getTrafficPercentage(srv)}%`,
                backgroundColor: srv.color,
              }"
            />
          </div>
          <span class="server-pct-label"
            >{{ getTrafficPercentage(srv) }}% share</span
          >
        </div>
      </div>
    </div>

    <!-- ── Dispatch Event Log ──────────────────────────────────────────── -->
    <div class="log-panel">
      <div class="log-title">Live Dispatch Feed</div>
      <div class="log-entries">
        <div v-for="entry in recentLogs" :key="entry.id" class="log-entry">
          <span class="log-time">{{ entry.time }}</span>
          <span class="log-req">Req #{{ entry.reqId }}</span>
          <span class="log-ip">[{{ entry.ip }}]</span>
          <span class="log-arrow">➔</span>
          <strong class="log-target" :style="{ color: entry.targetColor }">
            {{ entry.targetName }}
          </strong>
          <span class="log-note">({{ entry.reason }})</span>
        </div>
        <div v-if="recentLogs.length === 0" class="log-empty">
          Click "Send Request" to watch the load balancer route requests in real
          time.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import {
  selectServer,
  createDefaultLBServers,
  type LBAlgorithm,
  type LBServer,
} from "../../composables/useLoadBalancer";
import { isReducedMotion } from "../../composables/useReducedMotion";
import { handleRovingKeydown } from "../../composables/useVizKeyboard";

interface LogEntry {
  id: number;
  time: string;
  reqId: number;
  ip: string;
  targetName: string;
  targetColor: string;
  reason: string;
}

const algorithms: Array<{
  id: LBAlgorithm;
  name: string;
  short: string;
  icon: string;
  desc: string;
}> = [
  {
    id: "round-robin",
    name: "Round Robin",
    short: "RR",
    icon: "🔄",
    desc: "Cycles requests sequentially across servers. Best for homogeneous servers with similar processing times.",
  },
  {
    id: "weighted",
    name: "Weighted Round Robin",
    short: "WRR",
    icon: "⚖️",
    desc: "Servers with higher weight/capacity receive proportionally more requests (e.g. 3:2:1 ratio).",
  },
  {
    id: "least-connections",
    name: "Least Connections",
    short: "LC",
    icon: "📉",
    desc: "Routes each request to the server currently handling the fewest active connections. Ideal for variable-duration workloads.",
  },
  {
    id: "ip-hash",
    name: "IP Hash (Sticky)",
    short: "IP Hash",
    icon: "📌",
    desc: "Hashes client IP to ensure the same client always reaches the same server. Essential for sticky sessions.",
  },
];

const currentAlgo = ref<LBAlgorithm>("round-robin");
const servers = ref<LBServer[]>(createDefaultLBServers());
const rrIndex = ref<number>(0);
const selectedIp = ref<string>("192.168.1.10");
const totalRequestsDispatched = ref<number>(0);
const recentLogs = ref<LogEntry[]>([]);
const activeServerId = ref<string | null>(null);
const hasInFlight = ref<boolean>(false);
const isReducedMotionActive = ref<boolean>(isReducedMotion());

let autoInterval: ReturnType<typeof setInterval> | null = null;
const isAutoTraffic = ref<boolean>(false);
let reqCounter = 0;

const currentAlgoMeta = computed(() => {
  return algorithms.find((a) => a.id === currentAlgo.value)!;
});

function setAlgorithm(id: LBAlgorithm) {
  currentAlgo.value = id;
  rrIndex.value = 0;
}

/** Arrow / Home / End navigation between algorithm tabs (WAI-ARIA APG). */
const algoTabsRef = ref<HTMLElement | null>(null);
function onAlgoTabsKeydown(event: KeyboardEvent) {
  handleRovingKeydown(event, {
    container: algoTabsRef.value ?? event.currentTarget,
    currentIndex: algorithms.findIndex((a) => a.id === currentAlgo.value),
    count: algorithms.length,
    onSelect: (index) => setAlgorithm(algorithms[index].id),
  });
}

function getTrafficPercentage(server: LBServer): number {
  if (totalRequestsDispatched.value === 0) return 0;
  return Math.round(
    (server.totalRequests / totalRequestsDispatched.value) * 100
  );
}

function dispatchRequest(ip: string) {
  reqCounter++;
  totalRequestsDispatched.value++;

  const { server, nextRrIndex } = selectServer(
    currentAlgo.value,
    servers.value,
    { rrIndex: rrIndex.value, clientIp: ip }
  );

  rrIndex.value = nextRrIndex;
  server.activeConnections++;
  server.totalRequests++;

  activeServerId.value = server.id;
  hasInFlight.value = true;

  const now = new Date();
  const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now
    .getMinutes()
    .toString()
    .padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;

  let reason = "";
  if (currentAlgo.value === "round-robin") {
    reason = `turn ${rrIndex.value || servers.value.length}`;
  } else if (currentAlgo.value === "weighted") {
    reason = `weight ${server.weight}`;
  } else if (currentAlgo.value === "least-connections") {
    reason = `conns: ${server.activeConnections}`;
  } else if (currentAlgo.value === "ip-hash") {
    reason = `hash(IP) % ${servers.value.length}`;
  }

  recentLogs.value.unshift({
    id: reqCounter,
    time: timeStr,
    reqId: reqCounter,
    ip,
    targetName: server.name,
    targetColor: server.color,
    reason,
  });

  if (recentLogs.value.length > 8) {
    recentLogs.value.pop();
  }

  // Simulate server processing duration
  const duration = Math.floor(Math.random() * 800) + 600;
  setTimeout(() => {
    server.activeConnections = Math.max(0, server.activeConnections - 1);
    if (activeServerId.value === server.id) {
      activeServerId.value = null;
    }
    hasInFlight.value = false;
  }, duration);
}

function sendSingleRequest() {
  dispatchRequest(selectedIp.value);
}

function sendBurst(count = 5) {
  const ips = ["192.168.1.10", "192.168.1.20", "192.168.1.30", "10.0.0.99"];
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      const ip =
        currentAlgo.value === "ip-hash"
          ? ips[i % ips.length]
          : selectedIp.value;
      dispatchRequest(ip);
    }, i * 140);
  }
}

function toggleAutoTraffic() {
  if (isAutoTraffic.value) {
    if (autoInterval) clearInterval(autoInterval);
    autoInterval = null;
    isAutoTraffic.value = false;
  } else {
    isAutoTraffic.value = true;
    autoInterval = setInterval(() => {
      sendSingleRequest();
    }, 1200);
  }
}

function resetAll() {
  if (autoInterval) clearInterval(autoInterval);
  isAutoTraffic.value = false;
  servers.value = createDefaultLBServers();
  rrIndex.value = 0;
  totalRequestsDispatched.value = 0;
  recentLogs.value = [];
  activeServerId.value = null;
  hasInFlight.value = false;
}

onBeforeUnmount(() => {
  if (autoInterval) clearInterval(autoInterval);
});
</script>

<style scoped>
.lb-visualizer {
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

.viz-stats-pill {
  font-size: 13px;
  padding: 4px 10px;
  border-radius: 20px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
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
  line-height: 1.5;
}

/* ── Controls ────────────────────────────────────────────────────────── */
.controls-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
  padding: 10px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.controls-left {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lb-btn {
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

.btn-primary:hover {
  background: var(--sdm-brand-solid-hover);
}

.btn-secondary {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.btn-active-auto {
  background: #dc2626 !important;
  color: #ffffff !important;
  border-color: #ef4444 !important;
}

.btn-ghost {
  background: transparent;
}

.ip-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ip-label {
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.ip-dropdown {
  padding: 5px 10px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  outline: none;
}

/* Task 3.3.5: visible focus indicator for the IP selector. */
.ip-dropdown:focus-visible {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 2px var(--vp-c-brand-soft, rgba(16, 185, 129, 0.25));
}

/* ── Flow Diagram ────────────────────────────────────────────────────── */
.diagram-canvas {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 16px;
  margin-bottom: 20px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  gap: 16px;
  overflow-x: auto;
}

.node-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14px 18px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  min-width: 110px;
  text-align: center;
}

.client-box {
  border-color: #06b6d4;
}

.lb-box {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 12px var(--vp-c-brand-soft);
}

.node-icon {
  font-size: 26px;
  margin-bottom: 4px;
}

.node-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.node-sub {
  font-size: 11px;
  color: var(--vp-c-text-2);
}

.lb-algo-tag {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.flow-pipe {
  position: relative;
  flex: 1;
  height: 4px;
  background: var(--vp-c-divider);
  min-width: 40px;
  border-radius: 2px;
}

.flow-dot {
  position: absolute;
  top: -4px;
  left: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  box-shadow: 0 0 8px var(--vp-c-brand-1);
}

.flow-dot.moving {
  animation: pipeTravel 0.6s linear infinite;
}

@keyframes pipeTravel {
  0% {
    left: 0%;
  }
  100% {
    left: 95%;
  }
}

.servers-pool {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 200px;
}

.server-card {
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--srv-color);
  background: var(--vp-c-bg-soft);
  transition: all 0.2s ease;
}

.server-card.highlighted {
  transform: translateX(4px);
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.2);
}

.server-card-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}

.server-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.server-name {
  font-size: 13px;
  color: var(--vp-c-text-1);
}

.server-host {
  font-size: 11px;
  color: var(--vp-c-text-3);
}

.server-metrics {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  margin-bottom: 6px;
}

.metric-row {
  display: flex;
  justify-content: space-between;
}

.metric-label {
  color: var(--vp-c-text-2);
}

.metric-val {
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.conn-val {
  color: var(--vp-c-brand-1);
}

.weight-control {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.weight-slider {
  width: 70px;
}

.server-bar-wrap {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: var(--vp-c-divider);
  overflow: hidden;
  margin-bottom: 2px;
}

.server-bar-fill {
  height: 100%;
  transition: width 0.3s ease;
}

.server-pct-label {
  font-size: 10px;
  color: var(--vp-c-text-3);
}

/* ── Log Feed ────────────────────────────────────────────────────────── */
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

.log-entry {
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

.log-req {
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.log-ip {
  color: var(--vp-c-text-2);
}

.log-arrow {
  color: var(--vp-c-text-3);
}

.log-target {
  font-weight: 600;
}

.log-note {
  color: var(--vp-c-text-3);
  font-size: 11px;
}

.log-empty {
  font-size: 12px;
  color: var(--vp-c-text-3);
  font-style: italic;
  padding: 6px 0;
}

@media (max-width: 680px) {
  .diagram-canvas {
    flex-direction: column;
    align-items: stretch;
  }
  .flow-pipe {
    height: 20px;
    width: 4px;
    margin: 4px auto;
  }
}

/* Task 3.3.2: no travelling dots or bar transitions when motion is reduced. */
@media (prefers-reduced-motion: reduce) {
  .lb-visualizer,
  .lb-visualizer * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
