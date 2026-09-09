<script setup lang="ts">
import { computed, ref } from "vue";

/**
 * EstimationCalculator — An interactive back-of-the-envelope calculator
 * for system design capacity planning. Lets readers tweak the inputs
 * (DAU, requests/day, payload size, peak multiplier, replication factor)
 * and see live-derived outputs: average & peak QPS, daily / 5-year storage,
 * bandwidth, and the number of application servers required.
 *
 * Usage (in any .md file):
 *
 *   <EstimationCalculator />
 *
 * The component is SSR-safe: every reactive value is a pure `computed`
 * from primitive inputs, and Chart.js is loaded only on the client via
 * <ClientOnly>. All animation is pure CSS / inline SVG, so the
 * pre-rendered HTML matches the hydrated output.
 */

const props = withDefaults(
  defineProps<{
    /** Default DAU (Daily Active Users). */
    initialDau?: number;
    /** Default requests-per-user-per-day. */
    initialRequestsPerUser?: number;
    /** Default average request/response payload in KB. */
    initialPayloadKb?: number;
    /** Peak multiplier applied to average QPS. */
    initialPeakMultiplier?: number;
    /** Replication factor for storage. */
    initialReplicationFactor?: number;
    /** QPS each application server can comfortably serve. */
    serverCapacityQps?: number;
  }>(),
  {
    initialDau: 50_000_000,
    initialRequestsPerUser: 20,
    initialPayloadKb: 5,
    initialPeakMultiplier: 3,
    initialReplicationFactor: 3,
    serverCapacityQps: 1_000,
  }
);

// ─── Reactive inputs ─────────────────────────────────────────────────────
const dau = ref<number>(props.initialDau);
const requestsPerUser = ref<number>(props.initialRequestsPerUser);
const payloadKb = ref<number>(props.initialPayloadKb);
const peakMultiplier = ref<number>(props.initialPeakMultiplier);
const replicationFactor = ref<number>(props.initialReplicationFactor);
const serverCapacity = ref<number>(props.serverCapacityQps);

// ─── Derived metrics ──────────────────────────────────────────────────────
/** Total requests per day across the entire user base. */
const requestsPerDay = computed(() => dau.value * requestsPerUser.value);

/** Average QPS — assumes uniform distribution across 86,400 seconds. */
const avgQps = computed(() => requestsPerDay.value / 86_400);

/** Peak QPS — applies the user-configurable multiplier. */
const peakQps = computed(() => avgQps.value * peakMultiplier.value);

/** Daily storage — bytes written across all requests. */
const storagePerDayBytes = computed(
  () => requestsPerDay.value * payloadKb.value * 1024
);

/** Storage extrapolated to 5 years, then multiplied by replication factor. */
const storage5yBytes = computed(
  () => storagePerDayBytes.value * 365 * 5 * replicationFactor.value
);

/** Bandwidth in MB/s at peak load. */
const bandwidthMBps = computed(
  () => (peakQps.value * payloadKb.value * 1024) / (1024 * 1024)
);

/** Number of servers needed at peak load (ceiling division). */
const serversNeeded = computed(() =>
  Math.max(1, Math.ceil(peakQps.value / serverCapacity.value))
);

// ─── Formatting helpers ──────────────────────────────────────────────────
function formatNumber(n: number, fractionDigits = 0): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: 0,
  });
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${formatNumber(value, value < 10 ? 2 : 1)} ${units[unitIndex]}`;
}

// ─── SVG sparkline data ──────────────────────────────────────────────────
/**
 * Builds a 0..1 normalized polyline string for an inline SVG sparkline.
 * Values are normalized against the largest in the series so multiple
 * metrics can share the same chart scale.
 */
function sparklinePath(values: number[], width = 240, height = 60): string {
  if (!values.length) return "";
  const max = Math.max(...values, 1);
  const stepX = width / (values.length - 1 || 1);
  return values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - (v / max) * (height - 6) - 3;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

/**
 * Project a synthetic 30-day trend so the chart isn't flat. We use a
 * deterministic pseudo-random walk seeded by the input values so the
 * line updates only when the inputs change — never jitters on re-render.
 */
function seededTrend(seed: number, points = 30, growth = 0.015): number[] {
  const series: number[] = [];
  let value = 1;
  for (let i = 0; i < points; i++) {
    // Deterministic LCG-style nudge based on `seed` and `i`.
    const noise = ((Math.sin(seed + i * 1.7) + 1) / 2 - 0.5) * 0.08;
    value = Math.max(0.1, value * (1 + growth + noise));
    series.push(value);
  }
  return series;
}

const storageSpark = computed(() =>
  sparklinePath(
    seededTrend(replicationFactor.value * 31 + payloadKb.value, 30, 0.02),
    240,
    60
  )
);
const qpsSpark = computed(() =>
  sparklinePath(
    seededTrend(dau.value * 7 + peakMultiplier.value, 30, 0.015),
    240,
    60
  )
);
const bandwidthSpark = computed(() =>
  sparklinePath(
    seededTrend(payloadKb.value * 13 + requestsPerUser.value, 30, 0.025),
    240,
    60
  )
);

function resetDefaults() {
  dau.value = props.initialDau;
  requestsPerUser.value = props.initialRequestsPerUser;
  payloadKb.value = props.initialPayloadKb;
  peakMultiplier.value = props.initialPeakMultiplier;
  replicationFactor.value = props.initialReplicationFactor;
  serverCapacity.value = props.serverCapacityQps;
}
</script>

<template>
  <div
    class="est-calc"
    role="region"
    aria-label="Capacity estimation calculator"
  >
    <header class="est-calc__head">
      <div class="est-calc__title-row">
        <span class="est-calc__icon" aria-hidden="true">📐</span>
        <div>
          <h3 class="est-calc__title">Back-of-the-Envelope Estimator</h3>
          <p class="est-calc__subtitle">
            Drag the inputs. Every metric recomputes instantly.
          </p>
        </div>
      </div>
      <button
        type="button"
        class="est-calc__reset"
        @click="resetDefaults"
        aria-label="Reset calculator to default values"
      >
        ↺ Reset
      </button>
    </header>

    <div class="est-calc__grid">
      <!-- ─── INPUTS ─── -->
      <fieldset class="est-calc__inputs">
        <legend class="est-calc__legend">Inputs</legend>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Daily Active Users
            <strong>{{ formatNumber(dau) }}</strong>
          </span>
          <input
            v-model.number="dau"
            type="range"
            min="1000"
            max="2_000_000_000"
            step="1000"
            aria-label="Daily active users"
          />
        </label>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Requests / user / day
            <strong>{{ formatNumber(requestsPerUser) }}</strong>
          </span>
          <input
            v-model.number="requestsPerUser"
            type="range"
            min="1"
            max="500"
            step="1"
            aria-label="Requests per user per day"
          />
        </label>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Avg payload
            <strong>{{ payloadKb }} KB</strong>
          </span>
          <input
            v-model.number="payloadKb"
            type="range"
            min="1"
            max="1024"
            step="1"
            aria-label="Average payload size in kilobytes"
          />
        </label>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Peak multiplier
            <strong>×{{ peakMultiplier }}</strong>
          </span>
          <input
            v-model.number="peakMultiplier"
            type="range"
            min="1"
            max="20"
            step="0.5"
            aria-label="Peak traffic multiplier"
          />
        </label>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Replication factor
            <strong>×{{ replicationFactor }}</strong>
          </span>
          <input
            v-model.number="replicationFactor"
            type="range"
            min="1"
            max="10"
            step="1"
            aria-label="Storage replication factor"
          />
        </label>

        <label class="est-calc__field">
          <span class="est-calc__label">
            Server capacity
            <strong>{{ formatNumber(serverCapacity) }} QPS</strong>
          </span>
          <input
            v-model.number="serverCapacity"
            type="range"
            min="100"
            max="10000"
            step="100"
            aria-label="Per-server QPS capacity"
          />
        </label>
      </fieldset>

      <!-- ─── OUTPUTS ─── -->
      <div class="est-calc__outputs">
        <div class="est-calc__metric" data-accent="emerald">
          <div class="est-calc__metric-head">
            <span class="est-calc__metric-label">Peak QPS</span>
            <svg
              class="est-calc__spark"
              viewBox="0 0 240 60"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                :d="qpsSpark"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              />
            </svg>
          </div>
          <div class="est-calc__metric-value">
            {{ formatNumber(peakQps) }}
            <small>/sec</small>
          </div>
          <div class="est-calc__metric-foot">
            avg {{ formatNumber(avgQps, 1) }} ·
            {{ formatNumber(requestsPerDay) }} req/day
          </div>
        </div>

        <div class="est-calc__metric" data-accent="amber">
          <div class="est-calc__metric-head">
            <span class="est-calc__metric-label">Storage / 5y</span>
            <svg
              class="est-calc__spark"
              viewBox="0 0 240 60"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                :d="storageSpark"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              />
            </svg>
          </div>
          <div class="est-calc__metric-value">
            {{ formatBytes(storage5yBytes) }}
            <small>×{{ replicationFactor }} replica</small>
          </div>
          <div class="est-calc__metric-foot">
            {{ formatBytes(storagePerDayBytes) }} written / day
          </div>
        </div>

        <div class="est-calc__metric" data-accent="violet">
          <div class="est-calc__metric-head">
            <span class="est-calc__metric-label">Peak Bandwidth</span>
            <svg
              class="est-calc__spark"
              viewBox="0 0 240 60"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                :d="bandwidthSpark"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              />
            </svg>
          </div>
          <div class="est-calc__metric-value">
            {{ formatNumber(bandwidthMBps, 1) }}
            <small>MB/s</small>
          </div>
          <div class="est-calc__metric-foot">
            ≈ {{ formatNumber(bandwidthMBps * 8, 1) }} Mb/s egress
          </div>
        </div>

        <div class="est-calc__metric" data-accent="cyan">
          <div class="est-calc__metric-head">
            <span class="est-calc__metric-label">Servers needed</span>
            <span class="est-calc__metric-pill">
              {{ formatNumber(serverCapacity) }} QPS each
            </span>
          </div>
          <div class="est-calc__metric-value">
            {{ formatNumber(serversNeeded) }}
            <small>app tier</small>
          </div>
          <div class="est-calc__metric-foot">
            {{ formatNumber(serversNeeded * 0.25, 0) }} reserved for failover
          </div>
        </div>
      </div>
    </div>

    <p class="est-calc__formula">
      <code>peak QPS = (DAU × req/user/day ÷ 86,400) × peak multiplier</code>
      <code>servers = ⌈peak QPS ÷ per-server capacity⌉</code>
    </p>
  </div>
</template>

<style scoped>
/*
 * Glassmorphism container — re-uses the brand tokens defined in
 * custom.css so the calculator matches the rest of the doc theme
 * (light & dark modes handled automatically).
 */
.est-calc {
  --ec-accent: var(--vp-c-brand-1);
  --ec-accent-soft: color-mix(in srgb, var(--ec-accent) 18%, transparent);
  --ec-accent-strong: color-mix(in srgb, var(--ec-accent) 85%, #000 0%);

  position: relative;
  margin: 28px 0;
  padding: 1px;
  border-radius: 18px;
  background: linear-gradient(
    135deg,
    var(--ec-accent) 0%,
    color-mix(in srgb, var(--ec-accent) 40%, transparent) 60%,
    var(--vp-c-brand-2, #6366f1) 100%
  );
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.06);
}

.est-calc::before {
  content: "";
  position: absolute;
  inset: 1px;
  border-radius: 17px;
  background: var(--vp-c-bg-soft);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  z-index: 0;
}

.est-calc > * {
  position: relative;
  z-index: 1;
}

/* ─── Header ─── */
.est-calc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px dashed var(--vp-c-divider);
}

.est-calc__title-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.est-calc__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  font-size: 1.5rem;
  border-radius: 12px;
  background: var(--ec-accent-soft);
  border: 1px solid color-mix(in srgb, var(--ec-accent) 30%, transparent);
}

.est-calc__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  line-height: 1.2;
}

.est-calc__subtitle {
  margin: 4px 0 0;
  font-size: 0.82rem;
  color: var(--vp-c-text-2);
}

.est-calc__reset {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 0.8rem;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.est-calc__reset:hover {
  border-color: var(--ec-accent);
  color: var(--ec-accent-strong);
  background: var(--ec-accent-soft);
}

.est-calc__reset:focus-visible {
  outline: 2px solid var(--ec-accent);
  outline-offset: 2px;
}

/* ─── Layout ─── */
.est-calc__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: 24px;
  padding: 24px;
}

@media (max-width: 860px) {
  .est-calc__grid {
    grid-template-columns: 1fr;
  }
}

/* ─── Inputs ─── */
.est-calc__inputs {
  border: 0;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.est-calc__legend {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--vp-c-text-2);
  padding: 0 0 6px;
}

.est-calc__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.est-calc__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}

.est-calc__label strong {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  font-variant-numeric: tabular-nums;
}

.est-calc__field input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--ec-accent) 0%,
    var(--ec-accent) 50%,
    var(--vp-c-divider) 50%,
    var(--vp-c-divider) 100%
  );
  outline: none;
  cursor: pointer;
}

.est-calc__field input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid var(--ec-accent);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  cursor: grab;
  transition: transform 0.15s ease;
}

.est-calc__field input[type="range"]::-webkit-slider-thumb:active {
  cursor: grabbing;
  transform: scale(1.15);
}

.est-calc__field input[type="range"]::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid var(--ec-accent);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  cursor: grab;
}

.est-calc__field input[type="range"]:focus-visible {
  outline: 2px solid var(--ec-accent);
  outline-offset: 4px;
}

/* ─── Outputs ─── */
.est-calc__outputs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 520px) {
  .est-calc__outputs {
    grid-template-columns: 1fr;
  }
}

.est-calc__metric {
  position: relative;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition:
    transform 0.25s ease,
    border-color 0.25s ease;
}

.est-calc__metric:hover {
  transform: translateY(-2px);
  border-color: color-mix(
    in srgb,
    var(--metric-accent, var(--ec-accent)) 50%,
    var(--vp-c-divider)
  );
}

.est-calc__metric[data-accent="emerald"] {
  --metric-accent: #10b981;
}
.est-calc__metric[data-accent="amber"] {
  --metric-accent: #f59e0b;
}
.est-calc__metric[data-accent="violet"] {
  --metric-accent: #8b5cf6;
}
.est-calc__metric[data-accent="cyan"] {
  --metric-accent: #06b6d4;
}

.est-calc__metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.est-calc__metric-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--metric-accent);
}

.est-calc__metric-pill {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--metric-accent) 15%, transparent);
  color: var(--metric-accent);
  border: 1px solid color-mix(in srgb, var(--metric-accent) 30%, transparent);
}

.est-calc__spark {
  width: 90px;
  height: 22px;
  color: var(--metric-accent);
  opacity: 0.85;
}

.est-calc__metric-value {
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1;
  color: var(--vp-c-text-1);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

.est-calc__metric-value small {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--vp-c-text-2);
  margin-left: 6px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.est-calc__metric-foot {
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
  font-variant-numeric: tabular-nums;
}

/* ─── Footer formula strip ─── */
.est-calc__formula {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 0;
  padding: 14px 24px 20px;
  border-top: 1px dashed var(--vp-c-divider);
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
}

.est-calc__formula code {
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 0.78rem;
  color: var(--vp-c-text-1);
}

/* ─── Dark mode ─── */
.dark .est-calc::before {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 92%, transparent);
}

.dark .est-calc__metric {
  background: color-mix(in srgb, var(--vp-c-bg) 80%, transparent);
}

.dark .est-calc__field input[type="range"]::-webkit-slider-thumb,
.dark .est-calc__field input[type="range"]::-moz-range-thumb {
  background: var(--vp-c-bg);
}

/* ─── Reduced motion ─── */
@media (prefers-reduced-motion: reduce) {
  .est-calc,
  .est-calc__metric,
  .est-calc__field input[type="range"]::-webkit-slider-thumb {
    transition: none;
  }
  .est-calc__metric:hover {
    transform: none;
  }
}
</style>
