<template>
  <div
    class="consistent-hash-viz"
    data-viz="consistent-hash-ring"
    role="region"
    aria-label="Interactive Consistent Hashing Ring Visualizer"
  >
    <!-- ── Header & Badges ─────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Visualizer</span>
        <h4 class="viz-title">Consistent Hash Ring (0 → 2³²)</h4>
      </div>
      <div class="viz-legend">
        <span class="legend-item">
          <span class="legend-dot server-dot" /> Physical Node
        </span>
        <span v-if="vNodesCount > 1" class="legend-item">
          <span class="legend-dot vnode-dot" /> Virtual Node
        </span>
        <span class="legend-item">
          <span class="legend-dot key-dot" /> Request Key
        </span>
      </div>
    </div>

    <!-- ── Controls Bar ────────────────────────────────────────────────── -->
    <div class="viz-toolbar">
      <div class="toolbar-group">
        <button
          type="button"
          class="viz-btn"
          :disabled="servers.length >= 8"
          @click="addServer"
          title="Add another physical server to the ring"
        >
          ➕ Add Server
        </button>
        <button
          type="button"
          class="viz-btn"
          :disabled="servers.length <= 2"
          @click="removeServer"
          title="Remove a server from the ring"
        >
          ➖ Remove Server
        </button>
        <button
          type="button"
          class="viz-btn btn-ghost"
          @click="resetToCanonical"
          title="Reset ring to canonical example"
        >
          ↺ Reset
        </button>
      </div>

      <div class="toolbar-group vnode-toggle-group">
        <span class="toolbar-label">Virtual Nodes:</span>
        <div class="segmented-control">
          <button
            type="button"
            class="seg-btn"
            :class="{ active: vNodesCount === 1 }"
            @click="vNodesCount = 1"
          >
            Off (1x)
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: vNodesCount === 3 }"
            @click="vNodesCount = 3"
          >
            3x
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: vNodesCount === 5 }"
            @click="vNodesCount = 5"
          >
            5x
          </button>
        </div>
      </div>

      <form class="toolbar-group add-key-form" @submit.prevent="addCustomKey">
        <input
          v-model="newKeyInput"
          type="text"
          class="key-input"
          placeholder="New key (e.g. user:42)"
          aria-label="New key name"
        />
        <button type="submit" class="viz-btn btn-primary">Add Key</button>
      </form>
    </div>

    <!-- ── Interactive Ring SVG ────────────────────────────────────────── -->
    <p :id="ringDescriptionId" class="sdm-sr-only">
      Consistent hashing ring with {{ servers.length }} physical servers and
      {{ servers.length * vNodesCount }} virtual nodes.
      {{ computedKeys.length }}
      request keys are placed on the ring and each is routed clockwise to its
      assigned server. The server table below lists the exact ownership shares.
    </p>
    <div class="svg-container" ref="svgContainerRef">
      <svg
        viewBox="0 0 560 560"
        class="ring-svg"
        role="img"
        aria-label="Consistent Hashing Ring"
        :aria-describedby="ringDescriptionId"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <defs>
          <!-- Glow filters for servers -->
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <!-- Arrow marker for clockwise direction -->
          <marker
            id="cw-arrow"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vp-c-text-2)" />
          </marker>
        </defs>

        <!-- Base Hash Ring Track -->
        <circle
          :cx="CX"
          :cy="CY"
          :r="RADIUS"
          class="ring-track"
          fill="none"
          stroke="var(--vp-c-divider)"
          stroke-width="4"
        />

        <!-- Direction Indicators (0° = 12 o'clock, 90° = 3 o'clock) -->
        <circle
          :cx="CX"
          :cy="CY - RADIUS"
          r="4"
          fill="var(--vp-c-brand-1)"
          class="direction-marker"
        />
        <text
          :x="CX"
          :y="CY - RADIUS - 14"
          class="ring-label-zero"
          text-anchor="middle"
        >
          0 / 2³²
        </text>

        <!-- Arc segments for each server's coverage -->
        <path
          v-for="(seg, idx) in arcSegments"
          :key="`arc-${idx}`"
          :d="describeArc(CX, CY, RADIUS, seg.startAngle, seg.endAngle)"
          fill="none"
          :stroke="seg.color"
          stroke-width="6"
          stroke-linecap="round"
          opacity="0.45"
          class="server-arc"
        />

        <!-- Connecting Lines: Key ➔ Assigned Server -->
        <path
          v-for="k in computedKeys"
          :key="`route-${k.id}`"
          :d="getKeyRoutePath(k)"
          fill="none"
          :stroke="getServerColor(k.assignedServerId)"
          stroke-width="2"
          stroke-dasharray="4,4"
          opacity="0.6"
          class="key-route-line"
        />

        <!-- Virtual Nodes (if enabled) -->
        <template v-if="vNodesCount > 1">
          <g
            v-for="vn in virtualNodes"
            :key="vn.id"
            class="vnode-group"
            :transform="`translate(${angleToPoint(CX, CY, RADIUS, vn.angle).x}, ${angleToPoint(CX, CY, RADIUS, vn.angle).y})`"
          >
            <circle
              r="6"
              :fill="vn.color"
              stroke="var(--vp-c-bg)"
              stroke-width="1.5"
              opacity="0.85"
            />
          </g>
        </template>

        <!-- Physical Servers (Draggable) -->
        <g
          v-for="srv in servers"
          :key="srv.id"
          class="server-node"
          :class="{ dragging: draggingServerId === srv.id }"
          :transform="`translate(${angleToPoint(CX, CY, RADIUS, srv.angle).x}, ${angleToPoint(CX, CY, RADIUS, srv.angle).y})`"
          @pointerdown="onPointerDown($event, srv.id)"
          tabindex="0"
          role="button"
          :aria-label="`${srv.label} at ${Math.round(srv.angle)} degrees`"
          @keydown="onServerKeydown($event, srv.id)"
        >
          <!-- Outer handle aura for easier grabbing -->
          <circle r="22" fill="transparent" class="grab-aura" />
          <circle
            r="14"
            :fill="srv.color"
            stroke="#ffffff"
            stroke-width="3"
            filter="url(#glow)"
            class="server-circle"
          />
          <text
            y="4"
            text-anchor="middle"
            fill="#ffffff"
            font-size="11"
            font-weight="bold"
            pointer-events="none"
          >
            {{ srv.id.toUpperCase() }}
          </text>
          <!-- Server Label & angle -->
          <text
            :x="getServerLabelOffset(srv.angle).x"
            :y="getServerLabelOffset(srv.angle).y"
            class="server-text"
            text-anchor="middle"
          >
            {{ srv.label }} ({{ Math.round(srv.angle) }}°)
          </text>
        </g>

        <!-- Request Keys -->
        <g
          v-for="k in computedKeys"
          :key="k.id"
          class="key-node"
          :transform="`translate(${angleToPoint(CX, CY, RADIUS - 24, k.angle).x}, ${angleToPoint(CX, CY, RADIUS - 24, k.angle).y})`"
        >
          <!-- Diamond key marker -->
          <rect
            x="-7"
            y="-7"
            width="14"
            height="14"
            transform="rotate(45)"
            :fill="getServerColor(k.assignedServerId)"
            stroke="var(--vp-c-bg)"
            stroke-width="2"
            class="key-diamond"
          />
          <text
            :x="getKeyLabelOffset(k.angle).x"
            :y="getKeyLabelOffset(k.angle).y"
            class="key-text"
            text-anchor="middle"
          >
            {{ k.label }}
          </text>
        </g>

        <!-- Center Ring Badge -->
        <circle
          :cx="CX"
          :cy="CY"
          r="54"
          fill="var(--vp-c-bg-soft)"
          stroke="var(--vp-c-divider)"
          stroke-width="1.5"
        />
        <text
          :x="CX"
          :y="CY - 6"
          text-anchor="middle"
          class="center-title"
          font-weight="bold"
        >
          {{ servers.length }} NODES
        </text>
        <text
          :x="CX"
          :y="CY + 12"
          text-anchor="middle"
          class="center-sub"
          font-size="11"
        >
          {{
            vNodesCount > 1
              ? `${servers.length * vNodesCount} V-Nodes`
              : "Clockwise"
          }}
        </text>
      </svg>
    </div>

    <!-- ── Dynamic Remapping Notification ──────────────────────────────── -->
    <transition name="fade">
      <div v-if="latestRemapMessage" class="remap-banner" role="status">
        <span class="remap-icon">⚡</span>
        <span class="remap-text">{{ latestRemapMessage }}</span>
      </div>
    </transition>

    <!-- ── Server Load & Key Distribution Table ────────────────────────── -->
    <div class="stats-panel">
      <div class="stats-heading">
        <span>Server Load Distribution</span>
        <span class="math-callout">
          Expected migration: 1/(N+1) =
          {{ Math.round((1 / (servers.length + 1)) * 100) }}%
        </span>
      </div>

      <!-- Segmented Bar -->
      <div
        class="distribution-bar"
        role="meter"
        aria-label="Ring ownership share"
      >
        <div
          v-for="stat in serverStats"
          :key="stat.server.id"
          class="dist-segment"
          :style="{
            width: `${stat.arcPercentage}%`,
            backgroundColor: stat.server.color,
          }"
          :title="`${stat.server.label}: ${stat.arcPercentage}% ring share`"
        />
      </div>

      <!-- Server breakdown chips -->
      <div class="server-chips">
        <div
          v-for="stat in serverStats"
          :key="stat.server.id"
          class="server-chip"
          :style="{ borderColor: stat.server.color }"
        >
          <span
            class="chip-color-dot"
            :style="{ backgroundColor: stat.server.color }"
          />
          <strong class="chip-name">{{ stat.server.label }}</strong>
          <span class="chip-metrics">
            {{ stat.keyCount }} key{{ stat.keyCount === 1 ? "" : "s" }} ({{
              stat.arcPercentage
            }}% ring)
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, useId } from "vue";
import {
  angleToPoint,
  pointToAngle,
  describeArc,
  findAssignedServer,
  buildVirtualNodes,
  calculateArcSegments,
  aggregateServerLoad,
  computeRemaps,
  getCanonicalState,
  hash32,
  hashToAngle,
  SERVER_COLORS,
  type ServerNode,
  type DataKey,
} from "../../composables/useConsistentHash";

// ── SVG Constants ────────────────────────────────────────────────────────────
const CX = 280;
const CY = 280;
const RADIUS = 175;

// ── State ────────────────────────────────────────────────────────────────────
const canonical = getCanonicalState();
const servers = ref<ServerNode[]>(canonical.servers);
const keys = ref<DataKey[]>(canonical.keys);
const vNodesCount = ref<number>(1);
const newKeyInput = ref<string>("");
const latestRemapMessage = ref<string>("");
const draggingServerId = ref<string | null>(null);
const svgContainerRef = ref<HTMLElement | null>(null);
// Task 3.3.4 — stable id for the hidden SVG description.
const ringDescriptionId = `sdm-ring-${useId()}`;

// ── Computed Ring Nodes & Mappings ───────────────────────────────────────────
const virtualNodes = computed(() =>
  buildVirtualNodes(servers.value, vNodesCount.value)
);

const ringLookupNodes = computed(() => {
  return virtualNodes.value.map((vn) => ({
    angle: vn.angle,
    serverId: vn.serverId,
    color: vn.color,
  }));
});

const arcSegments = computed(() => {
  return calculateArcSegments(servers.value, ringLookupNodes.value);
});

const computedKeys = computed(() => {
  return keys.value.map((k) => {
    const assignedServerId =
      findAssignedServer(k.angle, ringLookupNodes.value) ?? "";
    return {
      ...k,
      assignedServerId,
    };
  });
});

const serverStats = computed(() => {
  return aggregateServerLoad(
    servers.value,
    arcSegments.value,
    computedKeys.value
  );
});

// ── Helper to resolve server color ───────────────────────────────────────────
function getServerColor(serverId?: string): string {
  if (!serverId) return "var(--vp-c-text-3)";
  const s = servers.value.find((srv) => srv.id === serverId);
  return s ? s.color : "var(--vp-c-text-3)";
}

// ── Geometry label offsets ───────────────────────────────────────────────────
function getServerLabelOffset(angle: number): { x: number; y: number } {
  const rad = ((angle - 90) * Math.PI) / 180;
  const dist = 32;
  return {
    x: Math.cos(rad) * dist,
    y: Math.sin(rad) * dist + 4,
  };
}

function getKeyLabelOffset(angle: number): { x: number; y: number } {
  const rad = ((angle - 90) * Math.PI) / 180;
  const dist = -22;
  return {
    x: Math.cos(rad) * dist,
    y: Math.sin(rad) * dist + 3,
  };
}

// ── Route path from key to assigned server node ──────────────────────────────
function getKeyRoutePath(key: DataKey): string {
  if (!key.assignedServerId) return "";
  const keyPt = angleToPoint(CX, CY, RADIUS - 24, key.angle);
  const srv = servers.value.find((s) => s.id === key.assignedServerId);
  if (!srv) return "";
  const srvPt = angleToPoint(CX, CY, RADIUS, srv.angle);
  return `M ${keyPt.x} ${keyPt.y} L ${srvPt.x} ${srvPt.y}`;
}

// ── Watch for Key Remappings ─────────────────────────────────────────────────
watch(
  computedKeys,
  (newKeys, oldKeys) => {
    if (!oldKeys || oldKeys.length === 0) return;
    const remaps = computeRemaps(oldKeys, newKeys);
    if (remaps.length > 0) {
      const summary = remaps
        .map(
          (r) =>
            `${r.keyLabel} remapped from ${r.fromServerId.toUpperCase()} ➔ ${r.toServerId.toUpperCase()}`
        )
        .join(" | ");
      latestRemapMessage.value = summary;
    }
  },
  { deep: true }
);

// ── Server Node Dragging Handlers ────────────────────────────────────────────
function onPointerDown(e: PointerEvent, serverId: string) {
  draggingServerId.value = serverId;
  try {
    (e.currentTarget as HTMLElement)?.setPointerCapture(e.pointerId);
  } catch {
    /* ignore fallback */
  }
}

function onPointerMove(e: PointerEvent) {
  if (!draggingServerId.value || !svgContainerRef.value) return;

  const rect = svgContainerRef.value.getBoundingClientRect();
  const svgX = ((e.clientX - rect.left) / rect.width) * 560;
  const svgY = ((e.clientY - rect.top) / rect.height) * 560;

  const newAngle = pointToAngle(CX, CY, svgX, svgY);
  const s = servers.value.find((srv) => srv.id === draggingServerId.value);
  if (s) {
    s.angle = Math.round(newAngle);
  }
}

function onPointerUp(e: PointerEvent) {
  if (draggingServerId.value) {
    try {
      (e.currentTarget as HTMLElement)?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    draggingServerId.value = null;
  }
}

function onServerKeydown(e: KeyboardEvent, serverId: string) {
  const s = servers.value.find((srv) => srv.id === serverId);
  if (!s) return;

  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    s.angle = (s.angle + 5) % 360;
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    s.angle = (s.angle - 5 + 360) % 360;
  }
}

// ── Actions ──────────────────────────────────────────────────────────────────
function addServer() {
  if (servers.value.length >= 8) return;
  const nextNum = servers.value.length + 1;
  const nextId = `s${nextNum}`;
  const color = SERVER_COLORS[(nextNum - 1) % SERVER_COLORS.length];
  // Calculate best angle with max separation
  const existingAngles = servers.value
    .map((s) => s.angle)
    .sort((a, b) => a - b);
  let maxGap = 0;
  let targetAngle = 180;
  for (let i = 0; i < existingAngles.length; i++) {
    const cur = existingAngles[i];
    const nxt = existingAngles[(i + 1) % existingAngles.length];
    let gap = nxt - cur;
    if (gap <= 0) gap += 360;
    if (gap > maxGap) {
      maxGap = gap;
      targetAngle = (cur + gap / 2) % 360;
    }
  }

  servers.value.push({
    id: nextId,
    label: `Server ${nextNum}`,
    color,
    angle: Math.round(targetAngle),
  });

  latestRemapMessage.value = `Server ${nextNum} added to ring! Check key redistribution.`;
}

function removeServer() {
  if (servers.value.length <= 2) return;
  const removed = servers.value.pop();
  if (removed) {
    latestRemapMessage.value = `${removed.label} removed! Its keys migrated clockwise.`;
  }
}

function addCustomKey() {
  const raw = newKeyInput.value.trim();
  if (!raw) return;

  const id = `k-custom-${Date.now()}`;
  const hash = hash32(raw);
  const angle = Math.round(hashToAngle(hash));

  keys.value.push({
    id,
    label: raw,
    angle,
    isCustom: true,
  });

  newKeyInput.value = "";
  latestRemapMessage.value = `Key "${raw}" added (hash angle: ${angle}°).`;
}

function resetToCanonical() {
  const c = getCanonicalState();
  servers.value = c.servers;
  keys.value = c.keys;
  vNodesCount.value = 1;
  latestRemapMessage.value = "Reset to canonical 3-server example.";
}
</script>

<style scoped>
.consistent-hash-viz {
  margin: 28px 0;
  padding: 20px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
  user-select: none;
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

.viz-legend {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

.server-dot {
  background: var(--vp-c-brand-1);
}

.vnode-dot {
  background: var(--vp-c-brand-2);
  opacity: 0.6;
}

.key-dot {
  background: #f59e0b;
  transform: rotate(45deg);
}

/* ── Toolbar ─────────────────────────────────────────────────────────── */
.viz-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 10px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

.viz-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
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

.viz-btn:hover:not(:disabled) {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.viz-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--sdm-brand-solid);
  color: #ffffff;
  border-color: var(--vp-c-brand-1);
}

.btn-primary:hover:not(:disabled) {
  background: var(--sdm-brand-solid-hover);
  color: #ffffff;
}

.btn-ghost {
  background: transparent;
}

/* Segmented Control */
.segmented-control {
  display: flex;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  padding: 2px;
}

.seg-btn {
  border: none;
  background: transparent;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  border-radius: 4px;
  cursor: pointer;
}

.seg-btn.active {
  background: var(--vp-c-bg);
  color: var(--vp-c-brand-1);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

/* Add key form */
.add-key-form {
  display: flex;
  gap: 6px;
}

.key-input {
  padding: 6px 10px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  outline: none;
  min-width: 140px;
}

.key-input:focus {
  border-color: var(--vp-c-brand-1);
}

/* ── SVG Container ───────────────────────────────────────────────────── */
.svg-container {
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 12px 0;
  touch-action: none;
}

.ring-svg {
  width: 100%;
  max-width: 520px;
  height: auto;
  overflow: visible;
}

.ring-track {
  stroke-dasharray: 4, 4;
}

.ring-label-zero {
  font-size: 12px;
  font-weight: 600;
  fill: var(--vp-c-text-2);
}

.server-node {
  cursor: grab;
  outline: none;
}

.server-node.dragging {
  cursor: grabbing;
}

.server-text {
  font-size: 11px;
  font-weight: 600;
  fill: var(--vp-c-text-1);
  pointer-events: none;
}

.key-text {
  font-size: 10px;
  font-weight: 500;
  fill: var(--vp-c-text-2);
  pointer-events: none;
}

.center-title {
  font-size: 13px;
  fill: var(--vp-c-text-1);
}

.center-sub {
  fill: var(--vp-c-text-2);
}

/* ── Remap Banner ────────────────────────────────────────────────────── */
.remap-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  margin-bottom: 16px;
  background: var(--vp-c-brand-soft);
  border: 1px solid var(--vp-c-brand-2);
  border-radius: 8px;
  font-size: 13px;
  color: var(--vp-c-text-1);
}

.remap-icon {
  font-size: 14px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ── Stats & Distribution ────────────────────────────────────────────── */
.stats-panel {
  padding: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.stats-heading {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 10px;
}

.math-callout {
  font-size: 12px;
  font-weight: normal;
  color: var(--vp-c-brand-1);
}

.distribution-bar {
  display: flex;
  height: 10px;
  border-radius: 5px;
  overflow: hidden;
  background: var(--vp-c-divider);
  margin-bottom: 12px;
}

.dist-segment {
  height: 100%;
  transition: width 0.3s ease;
}

.server-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.server-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 16px;
  border: 1px solid;
  background: var(--vp-c-bg-soft);
  font-size: 12px;
}

.chip-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.chip-name {
  color: var(--vp-c-text-1);
}

.chip-metrics {
  color: var(--vp-c-text-2);
}

@media (max-width: 600px) {
  .viz-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .viz-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  .toolbar-group {
    justify-content: space-between;
  }
}

/* Task 3.3.2: no ring transitions when motion is reduced. */
@media (prefers-reduced-motion: reduce) {
  .consistent-hash-viz,
  .consistent-hash-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
