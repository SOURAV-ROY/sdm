<template>
  <div
    class="sharding-viz"
    data-viz="sharding"
    role="region"
    aria-label="Interactive Database Sharding and Rebalancing Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Horizontal Scaling</span>
        <h4 class="viz-title">Database Sharding & Re-balancing</h4>
      </div>
      <div class="header-pills">
        <span class="stat-pill">
          Fleet: <strong>{{ shards.length }} Shards</strong>
        </span>
        <span class="stat-pill">
          Total Slots: <strong>{{ TOTAL_SLOTS }}</strong>
        </span>
      </div>
    </div>

    <!-- ── Toolbar Controls ────────────────────────────────────────────── -->
    <div class="sharding-toolbar" role="toolbar" aria-label="Sharding Controls">
      <!-- Scale Fleet Buttons -->
      <div class="toolbar-group">
        <span class="group-label">Cluster Fleet:</span>
        <button
          type="button"
          class="ctrl-btn"
          :disabled="shards.length >= 6"
          @click="addShard"
        >
          ➕ Add Shard (Scale Up)
        </button>
        <button
          type="button"
          class="ctrl-btn"
          :disabled="shards.length <= 2"
          @click="removeShard"
        >
          ➖ Remove Shard (Scale Down)
        </button>
      </div>

      <!-- Key Routing Dispatcher -->
      <div class="toolbar-group route-input-group">
        <label for="shard-key-input" class="group-label">Route Key:</label>
        <input
          id="shard-key-input"
          v-model="inputKey"
          type="text"
          class="key-input"
          placeholder="e.g. user_101"
          @keyup.enter="handleRouteKey"
        />
        <button type="button" class="route-btn" @click="handleRouteKey">
          🎯 Route Key
        </button>
      </div>

      <!-- Traffic Skew Toggle -->
      <div class="toolbar-group">
        <label class="skew-toggle">
          <input
            type="checkbox"
            v-model="isHotspotSkew"
            class="skew-checkbox"
            @change="generateKeys"
          />
          <span>Hotspot / Celebrity Skew</span>
        </label>
      </div>
    </div>

    <!-- ── Rebalance Migration Banner ─────────────────────────────────── -->
    <div v-if="lastMigration" class="migration-banner">
      <span class="migration-icon">🔄</span>
      <div class="migration-text">
        <strong>Online Slot Rebalance:</strong>
        Migrated <strong>{{ lastMigration.count }}</strong> slots ({{
          lastMigration.slotStart
        }}..{{ lastMigration.slotEnd }}) from Shard
        {{ lastMigration.fromShardId }} to new Shard
        {{ lastMigration.toShardId }} without downtime!
      </div>
    </div>

    <!-- ── Global Hash Slots Track ────────────────────────────────────── -->
    <div class="slot-track-card">
      <div class="track-header">
        <span class="track-title"
          >Global Slot Ring Allocation (Slots 0 to {{ TOTAL_SLOTS - 1 }})</span
        >
        <span class="track-sub">Linear slot mapping per shard</span>
      </div>
      <div
        class="slot-bar"
        role="progressbar"
        aria-label="Slot Allocation Distribution"
      >
        <div
          v-for="s in shards"
          :key="s.id"
          class="slot-segment"
          :style="{
            width: `${(s.slotCount / TOTAL_SLOTS) * 100}%`,
            backgroundColor: s.color,
          }"
          :title="`${s.name}: Slots ${s.slotStart}..${s.slotEnd} (${s.slotCount} slots)`"
        >
          <span class="segment-label">{{ s.name }}</span>
        </div>
      </div>
    </div>

    <!-- ── Shard Cluster Nodes ────────────────────────────────────────── -->
    <div class="shards-grid">
      <div
        v-for="shard in shards"
        :key="shard.id"
        class="shard-card"
        :class="{
          highlighted: lastRoute?.targetShardId === shard.id,
          'receiving-slots': shard.isReceiving,
        }"
        :style="{ borderTopColor: shard.color }"
      >
        <div class="shard-card-top">
          <div class="shard-title-wrap">
            <span
              class="shard-dot"
              :style="{ backgroundColor: shard.color }"
            ></span>
            <span class="shard-name">{{ shard.name }}</span>
          </div>
          <span class="slot-range-badge">
            [{{ shard.slotStart }} .. {{ shard.slotEnd }}]
          </span>
        </div>

        <div class="shard-stats-row">
          <span class="stat-item">
            Slots: <strong>{{ shard.slotCount }}</strong>
          </span>
          <span class="stat-item">
            Keys: <strong>{{ shard.keys.length }}</strong>
          </span>
        </div>

        <!-- Shard Capacity Meter -->
        <div class="capacity-track">
          <div
            class="capacity-fill"
            :style="{
              width: `${Math.min(100, (shard.keys.length / 25) * 100)}%`,
              backgroundColor: shard.color,
            }"
          ></div>
        </div>

        <!-- Sample Keys Stored inside this shard -->
        <div class="keys-preview">
          <span class="preview-label">Sample Data Keys:</span>
          <div class="keys-tags">
            <span v-for="k in shard.keys.slice(0, 4)" :key="k" class="key-chip">
              {{ k }}
            </span>
            <span v-if="shard.keys.length > 4" class="key-chip chip-more">
              +{{ shard.keys.length - 4 }} more
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Lower Panel: Routing Result & Explainer ────────────────────── -->
    <div class="lower-grid">
      <!-- Routing Telemetry Card -->
      <div class="telemetry-card">
        <h5 class="panel-heading">Routing Hash Telemetry</h5>
        <div v-if="lastRoute" class="route-details">
          <div class="detail-row">
            <span class="detail-label">Queried Key:</span>
            <span class="detail-val font-mono">"{{ lastRoute.key }}"</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">FNV-1a 32-bit Hash:</span>
            <span class="detail-val font-mono">{{ lastRoute.hash }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Slot Formula:</span>
            <span class="detail-val font-mono"
              >hash % {{ TOTAL_SLOTS }} = Slot #{{ lastRoute.slot }}</span
            >
          </div>
          <div class="detail-row target-row">
            <span class="detail-label">Destination Node:</span>
            <span class="target-badge">
              🎯 {{ lastRoute.targetShardName }}
            </span>
          </div>
        </div>
        <div v-else class="route-empty">
          Enter a key and click <strong>Route Key</strong> to inspect
          mathematical slot assignment.
        </div>
      </div>

      <!-- Sharding Guidelines Card -->
      <div class="guidelines-card">
        <h5 class="panel-heading">Sharding & Re-balancing Invariants</h5>
        <ul class="guidelines-list">
          <li>
            <strong>Hash Slot Routing:</strong> Keys are partitioned into 1,024
            discrete slots. Shards own contiguous ranges of slots, making
            scale-up rebalances predictable.
          </li>
          <li>
            <strong>Zero Downtime Rebalancing:</strong> When adding Shard 3,
            existing shards only transfer a portion of their slots without
            freezing untouched data.
          </li>
          <li>
            <strong>Hotspot Mitigation:</strong> If 80% of traffic targets a
            single celebrity entity (e.g. `user_taylorswift`), salting the key
            (`user_taylorswift_#1..#10`) distributes write traffic.
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import {
  TOTAL_SLOTS,
  createShardFleet,
  calculateRebalanceMigrations,
  routeKeyToShard,
  type ShardNode,
  type SlotMigration,
  type ShardRouteResult,
} from "../../composables/useSharding";

const sampleKeys = [
  "user_101",
  "user_102",
  "user_103",
  "order_8821",
  "order_8822",
  "order_8823",
  "tenant_alpha",
  "tenant_beta",
  "tenant_gamma",
  "session_9901",
  "session_9902",
  "cart_3310",
  "cart_3311",
  "product_501",
  "product_502",
];

const shards = ref<ShardNode[]>(createShardFleet(3, sampleKeys));
const inputKey = ref<string>("user_101");
const isHotspotSkew = ref<boolean>(false);
const lastRoute = ref<ShardRouteResult | null>(
  routeKeyToShard("user_101", shards.value)
);
const lastMigration = ref<SlotMigration | null>(null);

function generateKeys() {
  let keysToInsert = [...sampleKeys];
  if (isHotspotSkew.value) {
    // Inject 20 hotspot keys targeting same prefix to demonstrate skew
    for (let i = 0; i < 20; i++) {
      keysToInsert.push(`user_taylorswift_event_${i}`);
    }
  }

  shards.value = createShardFleet(shards.value.length || 3, keysToInsert);
}

function addShard() {
  if (shards.value.length >= 6) return;

  const currentCount = shards.value.length;
  const oldFleet = [...shards.value];
  const newFleet = createShardFleet(
    currentCount + 1,
    shards.value.flatMap((s) => s.keys)
  );

  const migrations = calculateRebalanceMigrations(oldFleet, newFleet);
  if (migrations.length > 0) {
    lastMigration.value = migrations[0];
  }

  shards.value = newFleet;
  if (lastRoute.value) {
    handleRouteKey();
  }
}

function removeShard() {
  if (shards.value.length <= 2) return;

  const currentCount = shards.value.length;
  const allKeys = shards.value.flatMap((s) => s.keys);
  shards.value = createShardFleet(currentCount - 1, allKeys);
  lastMigration.value = null;

  if (lastRoute.value) {
    handleRouteKey();
  }
}

function handleRouteKey() {
  if (!inputKey.value.trim()) return;
  lastRoute.value = routeKeyToShard(inputKey.value.trim(), shards.value);
}

onMounted(() => {
  generateKeys();
  handleRouteKey();
});
</script>

<style scoped>
.sharding-viz {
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

.header-pills {
  display: flex;
  gap: 0.5rem;
}

.stat-pill {
  font-size: 0.8rem;
  padding: 0.3rem 0.75rem;
  border-radius: 9999px;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #1e293b);
}

/* ── Toolbar ───────────────────────────────────────────────────────── */
.sharding-toolbar {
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

.ctrl-btn {
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--vp-c-bg-mute, #f8fafc);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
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

.key-input {
  padding: 0.35rem 0.65rem;
  border-radius: 6px;
  font-size: 0.8rem;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  background: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-text-1, #0f172a);
  width: 140px;
}

.route-btn {
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  background: var(--vp-c-brand, #3b82f6);
  color: #ffffff;
  border: none;
  cursor: pointer;
}

.skew-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  color: var(--vp-c-text-1, #1e293b);
}

.skew-checkbox {
  width: 1.1rem;
  height: 1.1rem;
  accent-color: #f59e0b;
}

/* ── Migration Banner ──────────────────────────────────────────────── */
.migration-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.4);
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
  font-size: 0.85rem;
  color: var(--sdm-text-success);
}

.migration-icon {
  font-size: 1.1rem;
}

/* ── Slot Ring Bar ─────────────────────────────────────────────────── */
.slot-track-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 0.85rem 1rem;
  margin-bottom: 1.25rem;
}

.track-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.5rem;
}

.track-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.track-sub {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.slot-bar {
  display: flex;
  height: 22px;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.1);
}

.slot-segment {
  display: flex;
  align-items: center;
  justify-content: center;
  transition: width 0.4s ease;
  overflow: hidden;
}

.segment-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  padding: 0 0.25rem;
}

/* ── Shards Grid ───────────────────────────────────────────────────── */
.shards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.shard-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-top: 4px solid var(--vp-c-brand, #3b82f6);
  border-radius: 10px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition: all 0.2s ease;
}

.shard-card.highlighted {
  box-shadow:
    0 0 0 2px var(--vp-c-brand, #3b82f6),
    0 4px 12px rgba(59, 130, 246, 0.15);
  transform: translateY(-2px);
}

.shard-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.shard-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.shard-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
}

.shard-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.slot-range-badge {
  font-size: 0.7rem;
  font-family: var(--vp-font-family-mono, monospace);
  background: var(--vp-c-bg-mute, #f1f5f9);
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  color: var(--vp-c-text-2, #64748b);
}

.shard-stats-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #64748b);
}

.capacity-track {
  height: 6px;
  background: var(--vp-c-divider, #e2e8f0);
  border-radius: 9999px;
  overflow: hidden;
}

.capacity-fill {
  height: 100%;
  border-radius: 9999px;
  transition: width 0.3s ease;
}

.keys-preview {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin-top: auto;
}

.preview-label {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
}

.keys-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.key-chip {
  font-size: 0.65rem;
  font-family: var(--vp-font-family-mono, monospace);
  background: var(--vp-c-bg-mute, #f8fafc);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  color: var(--vp-c-text-2, #475569);
}

.chip-more {
  background: transparent;
  border-style: dashed;
}

/* ── Lower Grid ────────────────────────────────────────────────────── */
.lower-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 800px) {
  .lower-grid {
    grid-template-columns: 1fr;
  }
}

.panel-heading {
  margin: 0 0 0.85rem 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.telemetry-card,
.guidelines-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
}

.route-details {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.8rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--vp-c-divider, #f1f5f9);
}

.detail-label {
  color: var(--vp-c-text-2, #64748b);
}

.detail-val {
  font-weight: 600;
  color: var(--vp-c-text-1, #0f172a);
}

.font-mono {
  font-family: var(--vp-font-family-mono, monospace);
}

.target-row {
  border-bottom: none;
  padding-top: 0.25rem;
}

.target-badge {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--vp-c-brand, #3b82f6);
  background: rgba(59, 130, 246, 0.1);
  padding: 0.25rem 0.65rem;
  border-radius: 6px;
}

.route-empty {
  font-size: 0.82rem;
  color: var(--vp-c-text-2, #94a3b8);
  font-style: italic;
}

.guidelines-list {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.8rem;
  color: var(--vp-c-text-2, #334155);
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* Task 3.3.2: reduced-motion fallback for every transition in this viz. */
@media (prefers-reduced-motion: reduce) {
  .sharding-viz,
  .sharding-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
