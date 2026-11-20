<template>
  <div
    class="mq-visualizer"
    data-viz="message-queue"
    role="region"
    aria-label="Interactive Message Queue Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Event Streaming</span>
        <h4 class="viz-title">Kafka Message Queue Visualizer</h4>
      </div>
      <div class="stats-pills">
        <span class="stat-pill pill-published">
          📦 Published: <strong>{{ totalProduced }}</strong>
        </span>
        <span class="stat-pill pill-lag">
          Consumer Lag: <strong>{{ totalLag }}</strong>
        </span>
        <span class="stat-pill pill-dlq">
          ☠️ DLQ: <strong>{{ dlqMessages.length }}</strong>
        </span>
      </div>
    </div>

    <!-- ── Explainer ────────────────────────────────────────────────────── -->
    <div class="explainer-card">
      <p class="explainer-text">
        <strong>Partitioning & Commit Log:</strong> Messages are partitioned by
        key (<code>order_id % 3</code>). Each partition is an ordered, immutable
        log. Multiple consumer groups track their own offsets independently.
        Failed messages move to the
        <strong>Dead Letter Queue (DLQ)</strong> after 3 retries.
      </p>
    </div>

    <!-- ── Producer Toolbar ────────────────────────────────────────────── -->
    <div class="producer-toolbar">
      <form class="producer-form" @submit.prevent="doProduce">
        <label for="order-id-input" class="input-label">Order ID:</label>
        <input
          id="order-id-input"
          v-model.number="inputOrderId"
          type="number"
          min="1"
          max="9999"
          class="mq-input"
          aria-label="Order ID number"
        />

        <label for="payload-select" class="input-label">Payload:</label>
        <select id="payload-select" v-model="inputPayload" class="mq-dropdown">
          <option value="PaymentSuccess">PaymentSuccess (Normal)</option>
          <option value="InvoiceCreated">InvoiceCreated (Normal)</option>
          <option value="PaymentFail">PaymentFail (Poison Pill ➔ DLQ)</option>
        </select>

        <button type="submit" class="mq-btn btn-primary">
          📤 Produce to Topic
        </button>
      </form>

      <div class="toolbar-aux">
        <button
          type="button"
          class="mq-btn"
          :class="{ 'btn-auto-active': isAutoProducing }"
          @click="toggleAutoProduce"
        >
          {{ isAutoProducing ? "⏹ Stop Traffic" : "▶ Auto Traffic" }}
        </button>
        <button type="button" class="mq-btn btn-ghost" @click="resetQueue">
          ↺ Reset
        </button>
      </div>
    </div>

    <!-- ── Partitions Visual Log ───────────────────────────────────────── -->
    <div class="topic-container">
      <div class="topic-header">
        <span>Topic: <code>order-events</code> (3 Partitions)</span>
        <span class="routing-hint">Partition = order_id % 3</span>
      </div>

      <div class="partitions-list">
        <div v-for="p in 3" :key="`part-${p - 1}`" class="partition-row">
          <div class="partition-label">
            <strong>Partition {{ p - 1 }}</strong>
            <span class="part-count"
              >({{ getPartitionMessages(p - 1).length }} msgs)</span
            >
          </div>

          <!-- Log stream -->
          <div class="partition-stream">
            <div
              v-for="msg in getPartitionMessages(p - 1)"
              :key="msg.id"
              class="msg-block"
              :class="{
                'msg-consumed': msg.status === 'consumed',
                'msg-failed': msg.status === 'failed',
                'msg-dlq': msg.status === 'dlq',
              }"
            >
              <span class="msg-offset">off:{{ msg.offset }}</span>
              <strong class="msg-id">#{{ msg.orderId }}</strong>
              <span class="msg-payload">{{ msg.payload }}</span>
            </div>

            <div
              v-if="getPartitionMessages(p - 1).length === 0"
              class="empty-stream"
            >
              (empty partition log)
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Consumers & Replay Controls ─────────────────────────────────── -->
    <div class="consumers-grid">
      <div
        v-for="cg in consumerGroups"
        :key="cg.id"
        class="consumer-card"
        :style="{ '--cg-color': cg.color }"
      >
        <div class="cg-top">
          <span class="cg-color-dot" :style="{ backgroundColor: cg.color }" />
          <strong class="cg-name">{{ cg.name }}</strong>
        </div>

        <div class="cg-offsets-summary">
          <div v-for="p in 3" :key="`cg-off-${p - 1}`" class="cg-offset-row">
            <span
              >Part {{ p - 1 }} Offset:
              <strong>{{ cg.offsets[p - 1] }}</strong></span
            >
            <button
              type="button"
              class="replay-btn"
              @click="replayPartition(cg.id, p - 1)"
              title="Reset offset back to 0 to replay stream from the beginning"
            >
              ⏪ Replay (0)
            </button>
          </div>
        </div>

        <button
          type="button"
          class="mq-btn btn-consume"
          @click="consumeForGroup(cg.id)"
        >
          📥 Consume Next Message
        </button>
      </div>
    </div>

    <!-- ── Dead Letter Queue (DLQ) Topic ───────────────────────────────── -->
    <div class="dlq-container">
      <div class="dlq-header">
        <span>☠️ Dead Letter Queue Topic: <code>order-events-dlq</code></span>
        <span class="dlq-badge">{{ dlqMessages.length }} parked messages</span>
      </div>

      <div class="dlq-entries">
        <div v-for="dlqMsg in dlqMessages" :key="dlqMsg.id" class="dlq-entry">
          <span class="dlq-order">Order #{{ dlqMsg.orderId }}</span>
          <span class="dlq-part"
            >Origin: Partition {{ dlqMsg.partition }} [offset
            {{ dlqMsg.offset }}]</span
          >
          <span class="dlq-err">Reason: 3 failed retries (Poison Pill)</span>
        </div>
        <div v-if="dlqMessages.length === 0" class="dlq-empty">
          No messages in DLQ. Select "PaymentFail" in the payload dropdown and
          consume 3 times to observe poison pill quarantine.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import {
  MessageQueueSimulator,
  type MQMessage,
  type ConsumerGroup,
} from "../../composables/useMQ";

const sim = ref<MessageQueueSimulator>(new MessageQueueSimulator(3, 3));
const inputOrderId = ref<number>(101);
const inputPayload = ref<string>("PaymentSuccess");
const isAutoProducing = ref<boolean>(false);
let autoProduceTimer: ReturnType<typeof setInterval> | null = null;

const consumerGroups = ref<ConsumerGroup[]>(sim.value.consumerGroups);
const dlqMessages = ref<MQMessage[]>([]);
const totalProduced = ref<number>(0);

const totalLag = computed(() => {
  return (
    sim.value.getConsumerLag("payment-svc") +
    sim.value.getConsumerLag("email-svc")
  );
});

function sync() {
  consumerGroups.value = [...sim.value.consumerGroups];
  dlqMessages.value = [...sim.value.dlq];
}

function getPartitionMessages(partition: number): MQMessage[] {
  return sim.value.partitions.get(partition) ?? [];
}

function doProduce() {
  sim.value.produce(inputOrderId.value, inputPayload.value);
  totalProduced.value++;
  inputOrderId.value = (inputOrderId.value % 999) + 1;
  sync();
}

function consumeForGroup(groupId: string) {
  for (let p = 0; p < 3; p++) {
    const res = sim.value.consumeNext(groupId, p);
    if (res.action !== "lag-zero") {
      sync();
      return;
    }
  }
}

function replayPartition(groupId: string, partition: number) {
  sim.value.replayFromOffset(groupId, partition, 0);
  sync();
}

function toggleAutoProduce() {
  if (isAutoProducing.value) {
    if (autoProduceTimer) clearInterval(autoProduceTimer);
    autoProduceTimer = null;
    isAutoProducing.value = false;
  } else {
    isAutoProducing.value = true;
    autoProduceTimer = setInterval(() => {
      doProduce();
    }, 1000);
  }
}

function resetQueue() {
  if (autoProduceTimer) clearInterval(autoProduceTimer);
  isAutoProducing.value = false;
  sim.value.resetAll();
  totalProduced.value = 0;
  sync();
}

onBeforeUnmount(() => {
  if (autoProduceTimer) clearInterval(autoProduceTimer);
});
</script>

<style scoped>
.mq-visualizer {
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

.pill-published strong {
  color: var(--vp-c-brand-1);
}

.pill-lag strong {
  color: var(--sdm-text-warning);
}

.pill-dlq strong {
  color: var(--sdm-text-danger);
}

/* ── Explainer ───────────────────────────────────────────────────────── */
.explainer-card {
  padding: 10px 14px;
  margin-bottom: 16px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--vp-c-brand-1);
  border-radius: 6px;
}

.explainer-text {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

/* ── Producer Toolbar ────────────────────────────────────────────────── */
.producer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin-bottom: 16px;
}

.producer-form {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.input-label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.mq-input {
  width: 75px;
  padding: 6px 8px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  outline: none;
}

.mq-dropdown {
  padding: 6px 10px;
  font-size: 13px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  outline: none;
}

/* Task 3.3.5: replace the removed default outline with a visible focus ring. */
.mq-input:focus-visible,
.mq-dropdown:focus-visible {
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 2px var(--vp-c-brand-soft, rgba(16, 185, 129, 0.25));
}

.toolbar-aux {
  display: flex;
  gap: 6px;
}

.mq-btn {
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

.btn-auto-active {
  background: #dc2626 !important;
  color: #ffffff !important;
}

.btn-ghost {
  background: transparent;
}

/* ── Topic / Partitions View ─────────────────────────────────────────── */
.topic-container {
  padding: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin-bottom: 16px;
}

.topic-header {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  margin-bottom: 12px;
}

.routing-hint {
  font-size: 11px;
  color: var(--vp-c-brand-1);
  font-weight: normal;
}

.partitions-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.partition-row {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 8px 12px;
}

.partition-label {
  min-width: 100px;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: var(--vp-c-text-1);
}

.part-count {
  font-size: 10px;
  color: var(--vp-c-text-3);
}

.partition-stream {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 4px 0;
  flex: 1;
}

.msg-block {
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  display: flex;
  flex-direction: column;
  font-size: 10px;
  min-width: 75px;
  text-align: center;
}

.msg-offset {
  color: var(--vp-c-text-3);
  font-size: 9px;
  font-family: var(--vp-font-family-mono);
}

.msg-id {
  font-size: 11px;
  color: var(--vp-c-text-1);
}

.msg-payload {
  color: var(--vp-c-text-2);
  font-size: 9px;
  white-space: nowrap;
}

.msg-consumed {
  opacity: 0.65;
  border-color: var(--vp-c-divider);
}

.msg-dlq {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.08);
}

.empty-stream {
  font-size: 11px;
  color: var(--vp-c-text-3);
  font-style: italic;
  padding: 4px 0;
}

/* ── Consumers Grid ──────────────────────────────────────────────────── */
.consumers-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.consumer-card {
  padding: 12px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--cg-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cg-top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cg-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.cg-name {
  font-size: 13px;
  color: var(--vp-c-text-1);
}

.cg-offsets-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--vp-c-text-2);
}

.cg-offset-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.replay-btn {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  cursor: pointer;
}

.replay-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.btn-consume {
  width: 100%;
}

/* ── DLQ Panel ───────────────────────────────────────────────────────── */
.dlq-container {
  padding: 12px 14px;
  background: var(--vp-c-bg);
  border: 1px solid rgba(239, 68, 68, 0.4);
  border-radius: 8px;
}

.dlq-header {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--sdm-text-danger);
  margin-bottom: 8px;
}

.dlq-badge {
  font-size: 11px;
  color: var(--vp-c-text-2);
  font-weight: normal;
}

.dlq-entries {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 100px;
  overflow-y: auto;
}

.dlq-entry {
  display: flex;
  gap: 10px;
  font-size: 11px;
  padding: 3px 0;
  border-bottom: 1px dashed var(--vp-c-divider);
}

.dlq-order {
  font-weight: 600;
  color: var(--sdm-text-danger);
}

.dlq-part {
  color: var(--vp-c-text-2);
}

.dlq-err {
  color: var(--vp-c-text-3);
}

.dlq-empty {
  font-size: 11px;
  color: var(--vp-c-text-3);
  font-style: italic;
}

/* Task 3.3.2: reduced-motion fallback for every transition in this viz. */
@media (prefers-reduced-motion: reduce) {
  .mq-visualizer,
  .mq-visualizer * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
