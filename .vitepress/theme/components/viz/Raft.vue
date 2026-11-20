<template>
  <div
    class="raft-viz"
    data-viz="raft-consensus"
    role="region"
    aria-label="Interactive Raft Consensus Visualizer"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Consensus</span>
        <h4 class="viz-title">Paxos / Raft Distributed Consensus</h4>
      </div>
      <div class="header-badges">
        <span class="term-badge">
          Term: <strong>{{ engine.term }}</strong>
        </span>
        <span class="quorum-badge">
          Quorum: <strong>{{ quorumSize }} / {{ engine.nodes.length }}</strong>
        </span>
      </div>
    </div>

    <!-- ── Toolbar Controls ────────────────────────────────────────────── -->
    <div
      class="controls-toolbar"
      role="toolbar"
      aria-label="Raft Simulation Controls"
    >
      <!-- Playback Controls -->
      <div class="btn-group">
        <button
          type="button"
          class="ctrl-btn play-btn"
          :class="{ active: isPlaying }"
          @click="togglePlay"
        >
          <span v-if="isPlaying">⏸ Pause</span>
          <span v-else>▶ Play</span>
        </button>
        <button
          type="button"
          class="ctrl-btn step-btn"
          :disabled="isPlaying"
          @click="stepSimulation"
        >
          ⏭ Step
        </button>
        <button type="button" class="ctrl-btn reset-btn" @click="resetCluster">
          ↺ Reset
        </button>
      </div>

      <!-- Command Dispatcher -->
      <div class="write-group">
        <span class="input-label">Client Command:</span>
        <select
          v-model="selectedCommand"
          class="command-select"
          aria-label="Select command"
        >
          <option value="SET balance = $500">SET balance = $500</option>
          <option value="SET state = 'ACTIVE'">SET state = 'ACTIVE'</option>
          <option value="SET counter += 1">SET counter += 1</option>
          <option value="TXN transfer($50)">TXN transfer($50)</option>
        </select>
        <button type="button" class="ctrl-btn action-btn" @click="replicateLog">
          ⚡ Replicate Log
        </button>
      </div>

      <!-- Failure Injections -->
      <div class="fault-group">
        <button type="button" class="ctrl-btn danger-btn" @click="killLeader">
          💥 Crash Leader
        </button>
        <button
          type="button"
          class="ctrl-btn warn-btn"
          v-if="!engine.isPartitioned"
          @click="triggerPartition"
        >
          ⚡ Split 3 vs 2
        </button>
        <button
          type="button"
          class="ctrl-btn success-btn"
          v-else
          @click="healPartition"
        >
          🔗 Heal Partition
        </button>
      </div>
    </div>

    <!-- ── Network Partition Banner (if active) ────────────────────────── -->
    <div v-if="engine.isPartitioned" class="partition-banner">
      <div class="partition-banner-content">
        <span class="partition-icon">⚠️</span>
        <div>
          <strong>Active Network Partition:</strong>
          Majority Quorum: {S1, S2, S3} vs Minority Isolated: {S4, S5}. Minority
          partition cannot elect leaders or commit entries.
        </div>
      </div>
      <button type="button" class="banner-heal-btn" @click="healPartition">
        Heal Network
      </button>
    </div>

    <!-- ── Cluster Node Cards ─────────────────────────────────────────── -->
    <div class="cluster-grid">
      <div
        v-for="node in engine.nodes"
        :key="node.id"
        class="node-card"
        :class="[
          `node-${node.role}`,
          {
            'in-minority':
              engine.isPartitioned && node.partitionGroup === 'minority',
          },
        ]"
      >
        <!-- Node Top Bar -->
        <div class="node-card-top">
          <div class="node-id-wrap">
            <span class="node-id">{{ node.id }}</span>
            <span class="node-name">{{ node.name }}</span>
          </div>
          <span class="role-pill" :class="`pill-${node.role}`">
            <span v-if="node.role === 'leader'">👑 Leader</span>
            <span v-else-if="node.role === 'candidate'">⚡ Candidate</span>
            <span v-else-if="node.role === 'follower'">🟢 Follower</span>
            <span v-else>❌ Crashed</span>
          </span>
        </div>

        <!-- Node Meta -->
        <div class="node-meta-row">
          <span class="meta-tag">Term: {{ node.term }}</span>
          <span class="meta-tag">Voted: {{ node.votedFor || "None" }}</span>
          <span
            v-if="engine.isPartitioned"
            class="partition-tag"
            :class="`tag-${node.partitionGroup}`"
          >
            {{ node.partitionGroup }}
          </span>
        </div>

        <!-- Replicated Log Tape -->
        <div class="log-tape">
          <span class="log-label">Replicated Log:</span>
          <div class="log-entries-scroll">
            <div
              v-for="entry in node.log"
              :key="entry.index"
              class="log-entry-pill"
              :class="{ committed: entry.committed }"
            >
              <span class="entry-index">#{{ entry.index }}</span>
              <span class="entry-cmd">{{ entry.command }}</span>
              <span class="entry-status">
                {{ entry.committed ? "✓" : "·" }}
              </span>
            </div>
          </div>
        </div>

        <!-- Node Actions -->
        <div class="node-footer">
          <span class="commit-stat">Commit Index: #{{ node.commitIndex }}</span>
          <button
            type="button"
            class="node-toggle-btn"
            @click="toggleNodeCrash(node)"
          >
            {{ node.role === "crashed" ? "Revive Node" : "Kill Node" }}
          </button>
        </div>
      </div>
    </div>

    <!-- ── Live RPC Flight Deck ────────────────────────────────────────── -->
    <div class="rpc-deck">
      <div class="rpc-header">
        <span class="rpc-title">Active RPC Packet Flights:</span>
        <span class="rpc-counter"
          >{{ engine.pendingMessages.length }} in-flight</span
        >
      </div>
      <div class="rpc-stream" v-if="engine.pendingMessages.length > 0">
        <div
          v-for="msg in engine.pendingMessages"
          :key="msg.id"
          class="rpc-card"
          :class="`rpc-${msg.status}`"
        >
          <span class="rpc-arrow">{{ msg.from }} ➔ {{ msg.to }}</span>
          <span class="rpc-type">{{ msg.type.toUpperCase() }}</span>
          <span class="rpc-payload" v-if="msg.payload"
            >"{{ msg.payload }}"</span
          >
          <span class="rpc-status-badge" :class="`badge-${msg.status}`">
            {{ msg.status === "blocked" ? "🚫 BLOCKED" : "✓ DELIVERED" }}
          </span>
        </div>
      </div>
      <div class="rpc-empty" v-else>
        No pending RPC packets. Cluster is idle or awaiting next tick.
      </div>
    </div>

    <!-- ── Timeline Event Stream & Raft Invariants ─────────────────────── -->
    <div class="bottom-split-panel">
      <!-- Event Stream -->
      <div class="timeline-card">
        <h5 class="panel-heading">Consensus Event Timeline</h5>
        <div class="events-scroll">
          <div
            v-for="ev in engine.timeline"
            :key="ev.step"
            class="timeline-item"
            :class="`type-${ev.type}`"
          >
            <div class="item-meta">
              <span class="step-num">Step #{{ ev.step }}</span>
              <span class="step-term">Term {{ ev.term }}</span>
              <span class="step-type">{{ ev.type }}</span>
            </div>
            <strong class="item-title">{{ ev.title }}</strong>
            <p class="item-desc">{{ ev.description }}</p>
          </div>
        </div>
      </div>

      <!-- Invariants Card -->
      <div class="invariants-card">
        <h5 class="panel-heading">Raft Consensus Invariants</h5>
        <ul class="invariants-list">
          <li>
            <strong>Election Safety:</strong> At most one leader can be elected
            per term. A node votes for at most one candidate per term.
          </li>
          <li>
            <strong>Quorum Rule:</strong> Commit requires majority ($\lfloor N/2
            \rfloor + 1 = 3$). A minority split cannot commit entries.
          </li>
          <li>
            <strong>Leader Append-Only:</strong> Leaders never overwrite or
            truncate their logs; they only append new entries.
          </li>
          <li>
            <strong>Log Matching:</strong> If two logs share an entry at the
            same index and term, they are identical in all preceding entries.
          </li>
          <li>
            <strong>Leader Completeness:</strong> Committed entries are
            guaranteed to be present in any future elected leader's log.
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onUnmounted } from "vue";
import { RaftClusterEngine, type RaftNode } from "../../composables/useRaft";

// Instantiate cluster engine
const engine = reactive(new RaftClusterEngine());
const selectedCommand = ref("SET balance = $500");
const isPlaying = ref(false);
let timerId: ReturnType<typeof setInterval> | null = null;

const quorumSize = computed(() => engine.getQuorumSize());

// Replicate command to leader
function replicateLog() {
  engine.clientWrite(selectedCommand.value);
}

// Step single event
function stepSimulation() {
  engine.step();
}

// Crash current leader
function killLeader() {
  engine.killLeader();
}

// Toggle crash on a specific node
function toggleNodeCrash(node: RaftNode) {
  if (node.role === "crashed") {
    engine.recoverNode(node.id);
  } else {
    node.role = "crashed";
    engine.logEvent(
      "failover",
      `Node ${node.name} Crashed`,
      `${node.name} failed and is temporarily unreachable.`,
      engine.getLeader()?.id || null
    );
  }
}

// Partition triggers
function triggerPartition() {
  engine.triggerPartition();
}

function healPartition() {
  engine.healPartition();
}

// Reset cluster
function resetCluster() {
  pause();
  engine.reset();
}

// Play / Pause loop
function togglePlay() {
  if (isPlaying.value) {
    pause();
  } else {
    play();
  }
}

function play() {
  isPlaying.value = true;
  timerId = setInterval(() => {
    engine.step();
  }, 1200);
}

function pause() {
  isPlaying.value = false;
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

onUnmounted(() => {
  pause();
});
</script>

<style scoped>
.raft-viz {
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

.header-badges {
  display: flex;
  gap: 0.5rem;
}

.term-badge,
.quorum-badge {
  font-size: 0.8rem;
  padding: 0.3rem 0.75rem;
  border-radius: 9999px;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #1e293b);
}

/* ── Toolbar ───────────────────────────────────────────────────────── */
.controls-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  padding: 0.85rem 1rem;
  border-radius: 10px;
  margin-bottom: 1.25rem;
}

.btn-group,
.write-group,
.fault-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.ctrl-btn {
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  background: var(--vp-c-bg-mute, #f8fafc);
  color: var(--vp-c-text-1, #1e293b);
  transition: all 0.2s ease;
}

.ctrl-btn:hover:not(:disabled) {
  border-color: var(--vp-c-brand, #3b82f6);
}

.ctrl-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.play-btn.active {
  background: #2563eb;
  color: #ffffff;
  border-color: #3b82f6;
}

.action-btn {
  background: #0369a1;
  color: #ffffff;
  border-color: #0284c7;
}

.action-btn:hover {
  background: #0369a1;
}

.danger-btn {
  background: rgba(239, 68, 68, 0.1);
  color: var(--sdm-text-danger);
  border-color: rgba(239, 68, 68, 0.3);
}

.danger-btn:hover {
  background: #dc2626;
  color: #ffffff;
}

.warn-btn {
  background: rgba(245, 158, 11, 0.1);
  color: var(--sdm-text-warning);
  border-color: rgba(245, 158, 11, 0.3);
}

.warn-btn:hover {
  background: #b45309;
  color: #ffffff;
}

.success-btn {
  background: rgba(16, 185, 129, 0.1);
  color: var(--sdm-text-success);
  border-color: rgba(16, 185, 129, 0.3);
}

.success-btn:hover {
  background: #047857;
  color: #ffffff;
}

.input-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
}

.command-select {
  padding: 0.35rem 0.6rem;
  border-radius: 6px;
  font-size: 0.8rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #0f172a);
}

/* ── Partition Banner ──────────────────────────────────────────────── */
.partition-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.4);
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
  font-size: 0.85rem;
  color: var(--sdm-text-warning);
  gap: 1rem;
  flex-wrap: wrap;
}

.partition-banner-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.banner-heal-btn {
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #b45309;
  color: #ffffff;
  border: none;
  cursor: pointer;
}

/* ── Cluster Grid ──────────────────────────────────────────────────── */
.cluster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.node-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition: all 0.2s ease;
}

.node-card.node-leader {
  border-color: #f59e0b;
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.2);
}

.node-card.node-candidate {
  border-color: #8b5cf6;
  box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
}

.node-card.node-crashed {
  opacity: 0.55;
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.03);
}

.node-card.in-minority {
  border-style: dashed;
}

.node-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.node-id-wrap {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
}

.node-id {
  font-size: 1rem;
  font-weight: 800;
  color: var(--vp-c-brand, #3b82f6);
}

.node-name {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #64748b);
}

.role-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
}

.pill-leader {
  background: rgba(245, 158, 11, 0.2);
  color: var(--sdm-text-warning);
}

.pill-candidate {
  background: rgba(139, 92, 246, 0.2);
  color: var(--sdm-text-violet);
}

.pill-follower {
  background: rgba(16, 185, 129, 0.15);
  color: var(--sdm-text-success);
}

.pill-crashed {
  background: rgba(239, 68, 68, 0.2);
  color: var(--sdm-text-danger);
}

.node-meta-row {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.meta-tag {
  font-size: 0.7rem;
  background: var(--vp-c-bg-mute, #f1f5f9);
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  color: var(--vp-c-text-2, #64748b);
}

.partition-tag {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}

.tag-majority {
  background: rgba(16, 185, 129, 0.15);
  color: var(--sdm-text-success);
}

.tag-minority {
  background: rgba(245, 158, 11, 0.15);
  color: var(--sdm-text-warning);
}

/* Log Tape */
.log-tape {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  background: var(--vp-c-bg-mute, #f8fafc);
  padding: 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider, #e2e8f0);
}

.log-label {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
}

.log-entries-scroll {
  display: flex;
  gap: 0.35rem;
  overflow-x: auto;
  padding-bottom: 0.2rem;
}

.log-entry-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.68rem;
  font-family: var(--vp-font-family-mono, monospace);
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-2, #475569);
  white-space: nowrap;
}

.log-entry-pill.committed {
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.08);
  color: var(--sdm-text-success);
  font-weight: 600;
}

.entry-index {
  opacity: 0.7;
}

.entry-status {
  font-weight: 700;
}

.node-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: auto;
  padding-top: 0.3rem;
}

.commit-stat {
  font-size: 0.7rem;
  color: var(--vp-c-text-2, #64748b);
}

.node-toggle-btn {
  font-size: 0.7rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  background: none;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-2, #64748b);
  cursor: pointer;
}

.node-toggle-btn:hover {
  border-color: #ef4444;
  color: var(--sdm-text-danger);
}

/* ── RPC Flight Deck ───────────────────────────────────────────────── */
.rpc-deck {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 0.85rem 1rem;
  margin-bottom: 1.5rem;
}

.rpc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.rpc-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.rpc-counter {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.rpc-stream {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 0.35rem;
}

.rpc-card {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.6rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-family: var(--vp-font-family-mono, monospace);
  background: var(--vp-c-bg-mute, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  white-space: nowrap;
}

.rpc-arrow {
  font-weight: 700;
  color: var(--vp-c-brand, #3b82f6);
}

.rpc-type {
  font-weight: 600;
  color: var(--vp-c-text-1, #1e293b);
}

.rpc-payload {
  color: var(--sdm-text-success);
}

.rpc-status-badge {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}

.badge-delivered {
  background: rgba(16, 185, 129, 0.15);
  color: var(--sdm-text-success);
}

.badge-blocked {
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
}

.rpc-empty {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #94a3b8);
  font-style: italic;
  padding: 0.25rem 0;
}

/* ── Split Panel ───────────────────────────────────────────────────── */
.bottom-split-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 800px) {
  .bottom-split-panel {
    grid-template-columns: 1fr;
  }
}

.panel-heading {
  margin: 0 0 0.75rem 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.timeline-card,
.invariants-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 1rem;
}

.events-scroll {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-height: 240px;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.timeline-item {
  padding: 0.5rem 0.65rem;
  border-radius: 6px;
  background: var(--vp-c-bg-mute, #f8fafc);
  border-left: 3px solid var(--vp-c-brand, #3b82f6);
  font-size: 0.78rem;
}

.timeline-item.type-election {
  border-left-color: #8b5cf6;
}

.timeline-item.type-commit {
  border-left-color: #10b981;
}

.timeline-item.type-failover {
  border-left-color: #ef4444;
}

.timeline-item.type-partition {
  border-left-color: #f59e0b;
}

.item-meta {
  display: flex;
  gap: 0.4rem;
  font-size: 0.68rem;
  color: var(--vp-c-text-2, #64748b);
  margin-bottom: 0.2rem;
}

.item-title {
  color: var(--vp-c-text-1, #0f172a);
}

.item-desc {
  margin: 0.2rem 0 0 0;
  color: var(--vp-c-text-2, #475569);
  line-height: 1.4;
}

.invariants-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.8rem;
  color: var(--vp-c-text-2, #334155);
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* Task 3.3.2: reduced-motion fallback for every transition in this viz. */
@media (prefers-reduced-motion: reduce) {
  .raft-viz,
  .raft-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
