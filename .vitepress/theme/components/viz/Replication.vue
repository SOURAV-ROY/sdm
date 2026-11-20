<template>
  <div
    class="replication-viz"
    data-viz="replication"
    role="region"
    aria-label="Interactive Database Replication Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Architecture</span>
        <h4 class="viz-title">Database Replication Timeline</h4>
      </div>
      <div class="consistency-pill" :class="`pill-${consistencyType}`">
        Consistency: <strong>{{ consistencyType.toUpperCase() }}</strong>
        <span class="latency-note"> (Client ACK: ~{{ lastAckTime }}ms) </span>
      </div>
    </div>

    <!-- ── Topology & Mode Pickers ─────────────────────────────────────── -->
    <div class="settings-toolbar">
      <div class="setting-group">
        <span class="setting-label">Topology:</span>
        <div class="segmented-control">
          <button
            type="button"
            class="seg-btn"
            :class="{ active: topology === 'leader-follower' }"
            @click="changeTopology('leader-follower')"
          >
            Leader-Follower
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: topology === 'multi-leader' }"
            @click="changeTopology('multi-leader')"
          >
            Multi-Leader
          </button>
        </div>
      </div>

      <div class="setting-group">
        <span class="setting-label">Mode:</span>
        <div class="segmented-control">
          <button
            type="button"
            class="seg-btn"
            :class="{ active: mode === 'sync' }"
            @click="mode = 'sync'"
          >
            Synchronous (Sync)
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: mode === 'async' }"
            @click="mode = 'async'"
          >
            Asynchronous (Async)
          </button>
        </div>
      </div>
    </div>

    <!-- ── Explanation Card ────────────────────────────────────────────── -->
    <div class="explainer-card">
      <div v-if="mode === 'sync'">
        <strong>Synchronous Replication:</strong> Leader waits for replicas to
        confirm WAL write before acknowledging the client.
        <em
          >Guarantees zero data loss (RPO = 0), but client latency includes
          replica round-trip.</em
        >
      </div>
      <div v-else>
        <strong>Asynchronous Replication:</strong> Leader acknowledges the
        client immediately after writing locally, then streams WAL changes to
        followers in the background.
        <em
          >Ultra-fast writes, but un-replicated changes can be lost during
          sudden leader crashes.</em
        >
      </div>
    </div>

    <!-- ── Action Bar ──────────────────────────────────────────────────── -->
    <div class="action-bar">
      <div class="write-form">
        <input
          v-model="inputKey"
          type="text"
          class="sim-input"
          placeholder="Key (e.g. order:101)"
          aria-label="Database write key"
        />
        <input
          v-model="inputValue"
          type="text"
          class="sim-input val-input"
          placeholder="Val (e.g. Confirmed)"
          aria-label="Database write value"
        />
        <button
          type="button"
          class="rep-btn btn-primary"
          @click="doWrite"
          :disabled="!activeLeader"
        >
          ✍️ Write to Leader
        </button>
      </div>

      <div class="cluster-actions">
        <button
          type="button"
          class="rep-btn btn-failover"
          @click="doFailover"
          :disabled="!activeLeader"
          title="Simulate primary crash and watch automatic election & promotion"
        >
          💥 Trigger Failover
        </button>
        <button
          v-if="hasFailedNode"
          type="button"
          class="rep-btn btn-recover"
          @click="doRecover"
          title="Bring back crashed node as follower replica"
        >
          🩹 Recover Node
        </button>
        <button type="button" class="rep-btn btn-ghost" @click="resetCluster">
          ↺ Reset
        </button>
      </div>
    </div>

    <!-- ── Cluster Topology Diagram ────────────────────────────────────── -->
    <div class="cluster-diagram">
      <div
        v-for="node in nodes"
        :key="node.id"
        class="db-node-card"
        :class="{
          'node-leader': node.role === 'leader',
          'node-replica': node.role === 'replica',
          'node-failed': node.role === 'failed',
          'node-promoted': promotedNodeId === node.id,
        }"
        :style="{ '--node-color': node.color }"
      >
        <div class="node-badge-row">
          <span class="role-badge" v-if="node.role === 'leader'">
            👑 LEADER
          </span>
          <span
            class="role-badge replica-badge"
            v-else-if="node.role === 'replica'"
          >
            🔄 FOLLOWER
          </span>
          <span class="role-badge failed-badge" v-else> ❌ CRASHED </span>
          <span class="region-tag">{{ node.region }}</span>
        </div>

        <div class="node-main">
          <div class="node-name">{{ node.name }}</div>
          <div class="node-metrics">
            <span class="metric-item">
              WAL Offset: <strong>{{ node.walOffset }}</strong>
            </span>
            <span v-if="node.role === 'replica'" class="metric-item">
              Lag:
              <strong :class="{ 'lag-warning': node.lagMs > 0 }"
                >{{ node.lagMs }}ms</strong
              >
            </span>
          </div>
        </div>

        <!-- Stored records peek -->
        <div class="node-data-preview">
          <span class="data-title">Committed Keys:</span>
          <div class="keys-pill-list">
            <span v-for="(val, k) in node.data" :key="k" class="data-key-pill">
              {{ k }}={{ val }}
            </span>
            <span v-if="Object.keys(node.data).length === 0" class="no-keys">
              (empty)
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Timeline Stepper View ───────────────────────────────────────── -->
    <div class="timeline-container">
      <div class="timeline-title">
        Replication Sequence Timeline (Latest Operation)
      </div>
      <div class="timeline-steps">
        <div
          v-for="ev in timelineEvents"
          :key="ev.id"
          class="timeline-step"
          :class="`step-type-${ev.type}`"
        >
          <div class="step-time">+{{ ev.timeMs }}ms</div>
          <div class="step-dot" />
          <div class="step-body">
            <div class="step-actors">
              <strong>{{ ev.from }}</strong> ➔ <strong>{{ ev.to }}</strong>
            </div>
            <div class="step-label">{{ ev.label }}</div>
          </div>
        </div>
        <div v-if="timelineEvents.length === 0" class="timeline-empty">
          Click "Write to Leader" or "Trigger Failover" to trace the timeline
          sequence.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import {
  createInitialNodes,
  simulateWrite,
  executeFailover,
  recoverNode,
  type ReplicationTopology,
  type ReplicationMode,
  type DbNode,
  type ReplicationEvent,
} from "../../composables/useReplication";

const topology = ref<ReplicationTopology>("leader-follower");
const mode = ref<ReplicationMode>("sync");
const nodes = ref<DbNode[]>(createInitialNodes("leader-follower"));
const timelineEvents = ref<ReplicationEvent[]>([]);
const lastAckTime = ref<number>(mode.value === "sync" ? 80 : 12);
const consistencyType = ref<"strong" | "eventual">("strong");
const promotedNodeId = ref<string | null>(null);

const inputKey = ref<string>("user:42");
const inputValue = ref<string>("Alice");

const activeLeader = computed(() => {
  return nodes.value.find((n) => n.role === "leader");
});

const hasFailedNode = computed(() => {
  return nodes.value.some((n) => n.role === "failed");
});

function changeTopology(top: ReplicationTopology) {
  topology.value = top;
  nodes.value = createInitialNodes(top);
  timelineEvents.value = [];
  promotedNodeId.value = null;
  lastAckTime.value = mode.value === "sync" ? 80 : 12;
  consistencyType.value = mode.value === "sync" ? "strong" : "eventual";
}

function doWrite() {
  const k = inputKey.value.trim() || "record:1";
  const v = inputValue.value.trim() || "val";

  const res = simulateWrite(
    nodes.value,
    k,
    v,
    mode.value,
    activeLeader.value?.id
  );

  nodes.value = res.updatedNodes;
  timelineEvents.value = res.events;
  lastAckTime.value = res.clientAckTimeMs;
  consistencyType.value = res.consistency;
}

function doFailover() {
  const res = executeFailover(nodes.value);
  nodes.value = res.updatedNodes;
  timelineEvents.value = res.events;
  if (res.promotedNode) {
    promotedNodeId.value = res.promotedNode.id;
    setTimeout(() => {
      promotedNodeId.value = null;
    }, 2400);
  }
}

function doRecover() {
  const failed = nodes.value.find((n) => n.role === "failed");
  if (!failed) return;

  const res = recoverNode(nodes.value, failed.id);
  nodes.value = res.updatedNodes;
  timelineEvents.value = [
    {
      id: 1,
      step: 1,
      timeMs: 0,
      from: "Cluster Manager",
      to: res.recoveredNode.name,
      type: "promotion",
      label: `Node recovered as FOLLOWER replica. WAL caught up to offset ${res.recoveredNode.walOffset}.`,
      success: true,
    },
  ];
}

function resetCluster() {
  nodes.value = createInitialNodes(topology.value);
  timelineEvents.value = [];
  promotedNodeId.value = null;
  lastAckTime.value = mode.value === "sync" ? 80 : 12;
  consistencyType.value = mode.value === "sync" ? "strong" : "eventual";
}
</script>

<style scoped>
.replication-viz {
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

.consistency-pill {
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}

.pill-strong {
  border-color: #10b981;
  color: var(--sdm-text-success);
}

.pill-eventual {
  border-color: #f59e0b;
  color: var(--sdm-text-warning);
}

.latency-note {
  color: var(--vp-c-text-2);
  margin-left: 4px;
}

/* ── Settings Toolbar ────────────────────────────────────────────────── */
.settings-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
  padding: 10px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.setting-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.setting-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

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

/* ── Explainer Card ──────────────────────────────────────────────────── */
.explainer-card {
  padding: 10px 14px;
  margin-bottom: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--vp-c-brand-1);
  border-radius: 6px;
  font-size: 13px;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

/* ── Action Bar ──────────────────────────────────────────────────────── */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.write-form {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}

.sim-input {
  padding: 6px 10px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  outline: none;
  width: 120px;
}

/* Task 3.3.5: visible focus indicator for the custom-styled inputs. */
.sim-input:focus-visible {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 2px var(--vp-c-brand-soft, rgba(16, 185, 129, 0.25));
}

.val-input {
  width: 100px;
}

.rep-btn {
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

.btn-primary:hover:not(:disabled) {
  background: var(--sdm-brand-solid-hover);
}

.btn-failover {
  background: rgba(239, 68, 68, 0.12);
  border-color: #ef4444;
  color: var(--sdm-text-danger);
}

.btn-failover:hover:not(:disabled) {
  background: #dc2626;
  color: #ffffff;
}

.btn-recover {
  background: rgba(16, 185, 129, 0.12);
  border-color: #10b981;
  color: var(--sdm-text-success);
}

.btn-ghost {
  background: transparent;
}

.cluster-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

/* ── Node Cards ──────────────────────────────────────────────────────── */
.cluster-diagram {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.db-node-card {
  padding: 14px;
  border-radius: 10px;
  background: var(--vp-c-bg);
  border: 2px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: all 0.25s ease;
}

.node-leader {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 12px var(--vp-c-brand-soft);
}

.node-replica {
  border-color: #3b82f6;
}

.node-failed {
  border-color: #ef4444;
  border-style: dashed;
  opacity: 0.65;
}

.node-promoted {
  animation: promotePulse 1s ease 2;
}

@keyframes promotePulse {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.04);
    box-shadow: 0 0 16px rgba(16, 185, 129, 0.4);
  }
  100% {
    transform: scale(1);
  }
}

.node-badge-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.role-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.replica-badge {
  background: rgba(59, 130, 246, 0.15);
  color: var(--sdm-text-info);
}

.failed-badge {
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
}

.region-tag {
  font-size: 10px;
  color: var(--vp-c-text-3);
}

.node-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 4px;
}

.node-metrics {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.lag-warning {
  color: var(--sdm-text-warning);
}

.node-data-preview {
  padding-top: 8px;
  border-top: 1px solid var(--vp-c-divider);
}

.data-title {
  font-size: 11px;
  color: var(--vp-c-text-3);
  display: block;
  margin-bottom: 4px;
}

.keys-pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.data-key-pill {
  font-size: 10px;
  font-family: var(--vp-font-family-mono);
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.no-keys {
  font-size: 11px;
  color: var(--vp-c-text-3);
  font-style: italic;
}

/* ── Timeline Container ──────────────────────────────────────────────── */
.timeline-container {
  padding: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.timeline-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 12px;
}

.timeline-steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.timeline-step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 12px;
}

.step-time {
  min-width: 55px;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-3);
  font-size: 11px;
  padding-top: 2px;
}

.step-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-top: 4px;
  background: var(--vp-c-brand-1);
  flex-shrink: 0;
}

.step-type-failover .step-dot {
  background: #ef4444;
}

.step-type-promotion .step-dot {
  background: #f59e0b;
}

.step-actors {
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 2px;
}

.step-label {
  color: var(--vp-c-text-2);
}

.timeline-empty {
  font-size: 12px;
  color: var(--vp-c-text-3);
  font-style: italic;
  padding: 6px 0;
}

/* Task 3.3.2: reduced-motion fallback (incl. the promotePulse animation). */
@media (prefers-reduced-motion: reduce) {
  .replication-viz,
  .replication-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
