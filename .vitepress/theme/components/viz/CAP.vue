<template>
  <div
    class="cap-viz"
    data-viz="cap-theorem"
    role="region"
    aria-label="Interactive CAP and PACELC Theorem Visualizer"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Interactive Architecture</span>
        <h4 class="viz-title">CAP & PACELC Theorem Triangle</h4>
      </div>
      <div class="archetype-pill" :class="`pill-${archetype.toLowerCase()}`">
        Archetype: <strong>{{ archetype }}</strong>
        <span class="archetype-sub"> ({{ currentArchetypeLabel }}) </span>
      </div>
    </div>

    <!-- ── Quick Presets ───────────────────────────────────────────────── -->
    <div
      class="presets-bar"
      role="group"
      aria-label="Preset CAP configurations"
    >
      <span class="presets-label">Trade-off Presets:</span>
      <div class="presets-buttons">
        <button
          type="button"
          class="preset-btn"
          :class="{ active: activePreset === 'cp' }"
          @click="applyPreset('cp')"
        >
          <span class="preset-tag tag-cp">CP</span>
          Consistency + Partition
        </button>
        <button
          type="button"
          class="preset-btn"
          :class="{ active: activePreset === 'ap' }"
          @click="applyPreset('ap')"
        >
          <span class="preset-tag tag-ap">AP</span>
          Availability + Partition
        </button>
        <button
          type="button"
          class="preset-btn"
          :class="{ active: activePreset === 'ca' }"
          @click="applyPreset('ca')"
        >
          <span class="preset-tag tag-ca">CA</span>
          Consistency + Availability
        </button>
        <button
          type="button"
          class="preset-btn"
          :class="{ active: activePreset === 'tunable' }"
          @click="applyPreset('tunable')"
        >
          <span class="preset-tag tag-tunable">Quorum</span>
          Tunable (R + W &gt; N)
        </button>
      </div>
    </div>

    <!-- ── Main Grid ───────────────────────────────────────────────────── -->
    <div class="viz-grid">
      <!-- ── Left Column: Interactive Triangle & Sliders ─────────────── -->
      <div class="triangle-card">
        <div class="card-caption">
          <span
            >Click anywhere on the triangle or drag the pointer to explore
            trade-offs — or focus the triangle and use the arrow keys (Home
            resets to the balanced quorum point):</span
          >
        </div>

        <p :id="triangleDescriptionId" class="sdm-sr-only">
          CAP triangle. Current weights: Consistency {{ weights.c }} percent,
          Availability {{ weights.a }} percent, Partition tolerance
          {{ weights.p }} percent. Archetype {{ archetype }}.
          {{ highlightedCount }} databases currently match these coordinates.
          The database list below offers the same information as text.
        </p>

        <div
          class="svg-container"
          tabindex="0"
          role="group"
          aria-label="CAP triangle — arrow keys adjust Consistency (left/right), Availability (up/down) and Partition tolerance (Page Up/Down); Home resets"
          @click="handleSvgClick"
          @keydown="onTriangleKeydown"
        >
          <svg
            viewBox="0 0 400 340"
            class="triangle-svg"
            role="img"
            aria-label="CAP Simplex Triangle Diagram"
            :aria-describedby="triangleDescriptionId"
          >
            <defs>
              <linearGradient id="edge-cp" x1="50%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#38bdf8" />
                <stop offset="100%" stop-color="#fbbf24" />
              </linearGradient>
              <linearGradient
                id="edge-ap"
                x1="0%"
                y1="100%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stop-color="#34d399" />
                <stop offset="100%" stop-color="#fbbf24" />
              </linearGradient>
              <linearGradient id="edge-ca" x1="50%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#38bdf8" />
                <stop offset="100%" stop-color="#34d399" />
              </linearGradient>
              <radialGradient id="mesh-fill" cx="50%" cy="50%" r="50%">
                <stop
                  offset="0%"
                  stop-color="var(--vp-c-brand-soft, rgba(56, 189, 248, 0.1))"
                />
                <stop offset="100%" stop-color="transparent" />
              </radialGradient>
            </defs>

            <!-- Triangle Area -->
            <polygon
              points="200,40 40,300 360,300"
              class="triangle-body"
              fill="url(#mesh-fill)"
            />

            <!-- Perimeter Edges with Gradients -->
            <line
              x1="200"
              y1="40"
              x2="40"
              y2="300"
              class="triangle-edge edge-ca-stroke"
            />
            <line
              x1="200"
              y1="40"
              x2="360"
              y2="300"
              class="triangle-edge edge-cp-stroke"
            />
            <line
              x1="40"
              y1="300"
              x2="360"
              y2="300"
              class="triangle-edge edge-ap-stroke"
            />

            <!-- Edge Labels -->
            <text
              x="100"
              y="160"
              class="edge-label"
              transform="rotate(-57, 100, 160)"
            >
              CA Edge (No Partitions)
            </text>
            <text
              x="300"
              y="160"
              class="edge-label"
              transform="rotate(57, 300, 160)"
            >
              CP Edge (Strict Consistency)
            </text>
            <text x="200" y="322" class="edge-label text-center">
              AP Edge (High Availability)
            </text>

            <!-- Database Position Dots on the Triangle -->
            <g class="catalog-dots">
              <g
                v-for="item in dbMatches"
                :key="item.db.id"
                class="db-node"
                :class="{ active: item.isHighlighted }"
                :transform="`translate(${getDbPos(item.db).x}, ${getDbPos(item.db).y})`"
                tabindex="0"
                role="button"
                :aria-label="`Focus ${item.db.name} on the CAP triangle (keyboard equivalent of the database list)`"
                @click.stop="focusDb(item.db)"
                @keydown.stop="onDbActivateKeydown($event, item.db)"
              >
                <circle
                  r="5"
                  class="db-dot"
                  :class="`dot-${item.db.archetype.toLowerCase()}`"
                />
                <text y="-8" class="db-pin-label">{{ item.db.name }}</text>
              </g>
            </g>

            <!-- Vertices Nodes -->
            <!-- Top: Consistency (C) -->
            <g class="vertex vertex-c" transform="translate(200, 40)">
              <circle r="14" class="vertex-outer" />
              <circle r="6" class="vertex-inner" />
              <text y="-18" class="vertex-label">Consistency (C)</text>
              <text y="-6" class="vertex-sub">Linearizable reads</text>
            </g>

            <!-- Bottom Left: Availability (A) -->
            <g class="vertex vertex-a" transform="translate(40, 300)">
              <circle r="14" class="vertex-outer" />
              <circle r="6" class="vertex-inner" />
              <text x="-10" y="28" class="vertex-label text-left">
                Availability (A)
              </text>
              <text x="-10" y="40" class="vertex-sub text-left">
                Non-error response
              </text>
            </g>

            <!-- Bottom Right: Partition Tolerance (P) -->
            <g class="vertex vertex-p" transform="translate(360, 300)">
              <circle r="14" class="vertex-outer" />
              <circle r="6" class="vertex-inner" />
              <text x="10" y="28" class="vertex-label text-right">
                Partition (P)
              </text>
              <text x="10" y="40" class="vertex-sub text-right">
                Tolerates net splits
              </text>
            </g>

            <!-- Active User Position Pin -->
            <g
              class="active-pin"
              :transform="`translate(${pinPos.x}, ${pinPos.y})`"
            >
              <circle r="16" class="pin-halo" />
              <circle r="8" class="pin-ring" />
              <circle r="4" class="pin-core" />
            </g>
          </svg>
        </div>

        <!-- Metric Sliders for Manual Fine-Tuning -->
        <div class="sliders-panel">
          <div class="slider-row">
            <div class="slider-meta">
              <span class="slider-label text-c">Consistency (C)</span>
              <span class="slider-val">{{ weights.c }}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              :value="weights.c"
              class="range-slider slider-c"
              aria-label="Consistency Weight"
              @input="onSliderInput('c', $event)"
            />
          </div>

          <div class="slider-row">
            <div class="slider-meta">
              <span class="slider-label text-a">Availability (A)</span>
              <span class="slider-val">{{ weights.a }}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              :value="weights.a"
              class="range-slider slider-a"
              aria-label="Availability Weight"
              @input="onSliderInput('a', $event)"
            />
          </div>

          <div class="slider-row">
            <div class="slider-meta">
              <span class="slider-label text-p">Partition Tolerance (P)</span>
              <span class="slider-val">{{ weights.p }}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              :value="weights.p"
              class="range-slider slider-p"
              aria-label="Partition Tolerance Weight"
              @input="onSliderInput('p', $event)"
            />
          </div>
        </div>
      </div>

      <!-- ── Right Column: Database Match Taxonomy ───────────────────── -->
      <div class="db-matrix-card">
        <div class="matrix-header">
          <span class="matrix-title">Real-World Database Matches</span>
          <span class="matrix-count">
            {{ highlightedCount }} systems match active coordinates
          </span>
        </div>

        <div class="db-list" role="list">
          <div
            v-for="item in dbMatches"
            :key="item.db.id"
            class="db-card"
            :class="{
              highlighted: item.isHighlighted,
              focused: selectedDb?.id === item.db.id,
            }"
            role="listitem"
            tabindex="0"
            :aria-label="`Focus ${item.db.name} on the CAP triangle`"
            @click="focusDb(item.db)"
            @keydown="onDbActivateKeydown($event, item.db)"
          >
            <div class="db-card-top">
              <div class="db-title-wrap">
                <span class="db-name">{{ item.db.name }}</span>
                <span class="db-category">{{ item.db.category }}</span>
              </div>
              <div class="db-badges">
                <span
                  class="archetype-badge"
                  :class="`badge-${item.db.archetype.toLowerCase()}`"
                >
                  {{ item.db.archetype }}
                </span>
                <span class="pacelc-badge" title="PACELC Classification">
                  {{ item.db.pacelc }}
                </span>
              </div>
            </div>

            <p class="db-desc">{{ item.db.description }}</p>

            <div class="db-behavior">
              <span class="behavior-title">Under Partition:</span>
              <span class="behavior-text">{{ item.db.partitionBehavior }}</span>
            </div>

            <div class="db-footer">
              <div class="match-bar-bg">
                <div
                  class="match-bar-fill"
                  :style="{ width: `${item.matchScore}%` }"
                ></div>
              </div>
              <span class="match-text">{{ item.matchScore }}% match</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Bottom Drawer: Live Network Partition Simulation ─────────── -->
    <div class="simulation-panel">
      <div class="sim-header">
        <div class="sim-title-group">
          <span class="sim-icon">⚡</span>
          <h5 class="sim-heading">Live Network Partition Simulation</h5>
        </div>
        <div class="sim-toggle-wrap">
          <label class="switch-label">
            <span>Simulate Network Split</span>
            <input
              type="checkbox"
              v-model="isPartitionActive"
              class="toggle-checkbox"
            />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="sim-body" v-if="isPartitionActive">
        <div class="cluster-split-diagram">
          <!-- Data Center 1 -->
          <div class="dc-partition dc-majority">
            <div class="dc-badge">Region East (Quorum DC)</div>
            <div class="node-item">
              <span class="node-indicator online"></span>
              <span class="node-title">Node 1 (Leader / Primary)</span>
            </div>
            <div class="node-state-detail">{{ partitionSim.node1State }}</div>
          </div>

          <!-- The Split Link -->
          <div class="split-link">
            <div class="severed-line"></div>
            <span class="severed-badge">⚡ Network Severed</span>
            <div class="severed-line"></div>
          </div>

          <!-- Data Center 2 -->
          <div class="dc-partition dc-minority">
            <div class="dc-badge">Region West (Isolated DC)</div>
            <div class="node-item">
              <span class="node-indicator warning"></span>
              <span class="node-title">Node 2 (Follower / Secondary)</span>
            </div>
            <div class="node-state-detail">{{ partitionSim.node2State }}</div>
          </div>
        </div>

        <!-- Simulation Narrative -->
        <div class="sim-explanation-box" :class="`box-${partitionSim.status}`">
          <div class="exp-title-row">
            <strong class="exp-title">{{ partitionSim.title }}</strong>
            <span class="exp-code">{{ partitionSim.clientResponse }}</span>
          </div>
          <p class="exp-text">{{ partitionSim.explanation }}</p>
        </div>
      </div>

      <div class="sim-body sim-inactive" v-else>
        <p class="inactive-note">
          Click <strong>Simulate Network Split</strong> above to observe how
          {{ archetype }} systems respond when an undersea fiber cut or router
          partition occurs.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, useId } from "vue";
import {
  type CAPArchetype,
  type CAPWeights,
  type DatabaseProfile,
  normalizeWeights,
  determineArchetype,
  getDatabaseCatalog,
  calculateDatabaseMatches,
  barycentricToCartesian,
  cartesianToBarycentric,
  simulatePartitionBehavior,
} from "../../composables/useCAP";
import { activateOnKeydown } from "../../composables/useVizKeyboard";

// Task 3.3.4 — stable id for the hidden SVG description.
const triangleDescriptionId = `sdm-cap-${useId()}`;

// Active weights state (default: CP preset)
const weights = ref<CAPWeights>({ c: 45, a: 10, p: 45 });
const activePreset = ref<"cp" | "ap" | "ca" | "tunable">("cp");
const isPartitionActive = ref<boolean>(true);
const selectedDb = ref<DatabaseProfile | null>(null);

const triangleSize = { width: 400, height: 340, padding: 40 };

// Archetype classification
const archetype = computed<CAPArchetype>(() =>
  determineArchetype(weights.value)
);

const currentArchetypeLabel = computed<string>(() => {
  switch (archetype.value) {
    case "CP":
      return "Consistency + Partition Tolerance";
    case "AP":
      return "Availability + Partition Tolerance";
    case "CA":
      return "Consistency + Availability (Non-Partitioned)";
    case "TUNABLE":
    default:
      return "Tunable Quorum Systems";
  }
});

// Cartesian coordinates of user pin
const pinPos = computed(() =>
  barycentricToCartesian(weights.value, triangleSize)
);

// Database matches ranking
const dbMatches = computed(() => calculateDatabaseMatches(weights.value));

const highlightedCount = computed(
  () => dbMatches.value.filter((m) => m.isHighlighted).length
);

// Simulation status under partition
const partitionSim = computed(() => simulatePartitionBehavior(archetype.value));

// Get SVG coordinates for a catalog DB
function getDbPos(db: DatabaseProfile) {
  return barycentricToCartesian(db.weights, triangleSize);
}

// Preset application
function applyPreset(preset: "cp" | "ap" | "ca" | "tunable") {
  activePreset.value = preset;
  if (preset === "cp") {
    weights.value = { c: 46, a: 8, p: 46 };
  } else if (preset === "ap") {
    weights.value = { c: 8, a: 46, p: 46 };
  } else if (preset === "ca") {
    weights.value = { c: 50, a: 50, p: 0 };
  } else {
    weights.value = { c: 33.3, a: 33.3, p: 33.4 };
  }
}

// Set one CAP weight and rebalance the other two (shared by sliders + keyboard)
function setWeight(prop: "c" | "a" | "p", rawValue: number) {
  const value = Math.min(100, Math.max(0, rawValue));
  activePreset.value = "tunable";

  const current = { ...weights.value };
  current[prop] = value;

  // Distribute remaining points evenly between the other two
  const otherProps = (["c", "a", "p"] as const).filter((p) => p !== prop);
  const remaining = Math.max(0, 100 - value);
  const half = remaining / 2;

  current[otherProps[0]] = Math.round(half * 10) / 10;
  current[otherProps[1]] = Math.round(half * 10) / 10;

  weights.value = normalizeWeights(current.c, current.a, current.p);
}

// Native range inputs already support arrows/Tab; keep them as the primary
// keyboard equivalent for pointer-dragging around the triangle.
function onSliderInput(prop: "c" | "a" | "p", event: Event) {
  setWeight(prop, Number((event.target as HTMLInputElement).value));
}

/**
 * Keyboard equivalent of clicking / dragging the triangle: arrow keys nudge
 * the three weights, Home restores the balanced quorum presets. This makes the
 * pointer-only SVG interaction fully operable without a mouse.
 */
function onTriangleKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  if (event.key === "Home") {
    event.preventDefault();
    applyPreset("tunable");
    return;
  }

  const moves: Partial<
    Record<string, { prop: "c" | "a" | "p"; delta: number }>
  > = {
    ArrowLeft: { prop: "c", delta: -5 },
    ArrowRight: { prop: "c", delta: 5 },
    ArrowUp: { prop: "a", delta: 5 },
    ArrowDown: { prop: "a", delta: -5 },
    PageUp: { prop: "p", delta: 5 },
    PageDown: { prop: "p", delta: -5 },
  };
  const move = moves[event.key];
  if (!move) return;

  event.preventDefault();
  setWeight(move.prop, weights.value[move.prop] + move.delta);
}

/** Enter/Space activation for the custom SVG dots and database list cards. */
function onDbActivateKeydown(event: KeyboardEvent, db: DatabaseProfile) {
  activateOnKeydown(event, () => focusDb(db));
}

// Click on SVG handler
function handleSvgClick(event: MouseEvent) {
  const svg = (event.currentTarget as HTMLElement).querySelector("svg");
  if (!svg) return;

  const rect = svg.getBoundingClientRect();
  const scaleX = triangleSize.width / rect.width;
  const scaleY = triangleSize.height / rect.height;

  const clickX = (event.clientX - rect.left) * scaleX;
  const clickY = (event.clientY - rect.top) * scaleY;

  weights.value = cartesianToBarycentric(
    { x: clickX, y: clickY },
    triangleSize
  );
  activePreset.value = "tunable";
}

// Focus on a specific DB
function focusDb(db: DatabaseProfile) {
  selectedDb.value = db;
  weights.value = { ...db.weights };
  if (db.archetype === "CP") activePreset.value = "cp";
  else if (db.archetype === "AP") activePreset.value = "ap";
  else if (db.archetype === "CA") activePreset.value = "ca";
  else activePreset.value = "tunable";
}
</script>

<style scoped>
.cap-viz {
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

.archetype-pill {
  font-size: 0.85rem;
  padding: 0.35rem 0.85rem;
  border-radius: 9999px;
  font-weight: 600;
}

.archetype-sub {
  font-weight: 400;
  opacity: 0.85;
  margin-left: 0.35rem;
}

.pill-cp {
  background: rgba(56, 189, 248, 0.15);
  color: var(--sdm-text-sky);
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.pill-ap {
  background: rgba(52, 211, 153, 0.15);
  color: var(--sdm-text-success);
  border: 1px solid rgba(52, 211, 153, 0.3);
}

.pill-ca {
  background: rgba(244, 63, 94, 0.15);
  color: var(--sdm-text-danger);
  border: 1px solid rgba(244, 63, 94, 0.3);
}

.pill-tunable {
  background: rgba(168, 85, 247, 0.15);
  color: var(--sdm-text-violet);
  border: 1px solid rgba(168, 85, 247, 0.3);
}

/* ── Presets ───────────────────────────────────────────────────────── */
.presets-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.presets-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
}

.presets-buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.preset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 500;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  color: var(--vp-c-text-1, #1e293b);
  cursor: pointer;
  transition: all 0.2s ease;
}

.preset-btn:hover {
  border-color: var(--vp-c-brand, #3b82f6);
  background: var(--vp-c-bg-mute, #f1f5f9);
}

.preset-btn.active {
  border-color: var(--vp-c-brand, #3b82f6);
  background: rgba(59, 130, 246, 0.08);
  font-weight: 600;
}

.preset-tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}

.tag-cp {
  background: #0369a1;
  color: #ffffff;
}

.tag-ap {
  background: #047857;
  color: #ffffff;
}

.tag-ca {
  background: #e11d48;
  color: #ffffff;
}

.tag-tunable {
  background: #7c3aed;
  color: #ffffff;
}

/* ── Grid ──────────────────────────────────────────────────────────── */
.viz-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 900px) {
  .viz-grid {
    grid-template-columns: 1fr;
  }
}

/* ── Triangle SVG Card ─────────────────────────────────────────────── */
.triangle-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
}

.card-caption {
  font-size: 0.8rem;
  color: var(--vp-c-text-2, #64748b);
  margin-bottom: 0.75rem;
}

.svg-container {
  width: 100%;
  cursor: crosshair;
  background: radial-gradient(
    circle at center,
    rgba(56, 189, 248, 0.03),
    transparent 70%
  );
  border-radius: 8px;
}

/* Keyboard focus parity with the pointer interactions (Task 3.3.1). */
.svg-container:focus-visible,
.db-card:focus-visible {
  outline: 2px solid var(--vp-c-brand, #3b82f6);
  outline-offset: 2px;
}

.catalog-dots .db-node:focus-visible {
  outline: none;
}

.catalog-dots .db-node:focus-visible .db-dot {
  stroke: var(--vp-c-brand, #3b82f6);
  stroke-width: 3px;
}

.triangle-svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.triangle-body {
  stroke: var(--vp-c-divider, #cbd5e1);
  stroke-width: 1.5px;
}

.triangle-edge {
  stroke-width: 2.5px;
}

.edge-cp-stroke {
  stroke: #38bdf8;
}

.edge-ap-stroke {
  stroke: #34d399;
}

.edge-ca-stroke {
  stroke: #fb7185;
}

.edge-label {
  font-size: 10px;
  font-weight: 600;
  fill: var(--vp-c-text-2, #64748b);
  text-anchor: middle;
}

.text-center {
  text-anchor: middle;
}

/* Vertices */
.vertex {
  cursor: pointer;
}

.vertex-outer {
  fill: var(--vp-c-bg, #ffffff);
  stroke-width: 2px;
}

.vertex-c .vertex-outer {
  stroke: #0284c7;
}

.vertex-c .vertex-inner {
  fill: #0284c7;
}

.vertex-a .vertex-outer {
  stroke: #059669;
}

.vertex-a .vertex-inner {
  fill: #059669;
}

.vertex-p .vertex-outer {
  stroke: #d97706;
}

.vertex-p .vertex-inner {
  fill: #d97706;
}

.vertex-label {
  font-size: 11px;
  font-weight: 700;
  fill: var(--vp-c-text-1, #0f172a);
  text-anchor: middle;
}

.vertex-sub {
  font-size: 9px;
  fill: var(--vp-c-text-2, #64748b);
  text-anchor: middle;
}

.text-left {
  text-anchor: start;
}

.text-right {
  text-anchor: end;
}

/* DB Dots */
.catalog-dots .db-node {
  cursor: pointer;
  transition: transform 0.2s ease;
}

.catalog-dots .db-node:hover {
  transform: scale(1.3);
}

.db-dot {
  stroke: #ffffff;
  stroke-width: 1.5px;
}

.dot-cp {
  fill: #0284c7;
}

.dot-ap {
  fill: #059669;
}

.dot-ca {
  fill: #e11d48;
}

.db-pin-label {
  font-size: 8px;
  font-weight: 600;
  fill: var(--vp-c-text-2, #475569);
  text-anchor: middle;
  opacity: 0.6;
}

.db-node.active .db-pin-label {
  opacity: 1;
  font-weight: 700;
  fill: var(--vp-c-brand, #3b82f6);
}

/* Active Pin */
.pin-halo {
  fill: rgba(59, 130, 246, 0.2);
  animation: pulse-pin 2s infinite ease-in-out;
}

.pin-ring {
  fill: #ffffff;
  stroke: var(--vp-c-brand, #3b82f6);
  stroke-width: 3px;
}

.pin-core {
  fill: var(--vp-c-brand, #3b82f6);
}

@keyframes pulse-pin {
  0%,
  100% {
    r: 12px;
    opacity: 0.3;
  }
  50% {
    r: 18px;
    opacity: 0.7;
  }
}

/* Sliders */
.sliders-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--vp-c-divider, #e2e8f0);
}

.slider-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.slider-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  font-weight: 600;
}

.text-c {
  color: var(--sdm-text-sky);
}

.text-a {
  color: var(--sdm-text-success);
}

.text-p {
  color: var(--sdm-text-warning);
}

.slider-val {
  font-family: var(--vp-font-family-mono, monospace);
  font-weight: 700;
}

.range-slider {
  width: 100%;
  accent-color: var(--vp-c-brand, #3b82f6);
  cursor: pointer;
}

/* ── DB Matrix Card ────────────────────────────────────────────────── */
.db-matrix-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
}

.matrix-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.85rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--vp-c-divider, #e2e8f0);
}

.matrix-title {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.matrix-count {
  font-size: 0.75rem;
  color: var(--vp-c-text-2, #64748b);
}

.db-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 480px;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.db-card {
  padding: 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  background: var(--vp-c-bg-mute, #f8fafc);
  cursor: pointer;
  transition: all 0.2s ease;
}

.db-card:hover {
  border-color: var(--vp-c-brand, #3b82f6);
  transform: translateY(-1px);
}

.db-card.highlighted {
  border-color: var(--vp-c-brand, #3b82f6);
  background: rgba(59, 130, 246, 0.04);
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.08);
}

.db-card.focused {
  outline: 2px solid var(--vp-c-brand, #3b82f6);
}

.db-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.35rem;
}

.db-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.db-name {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.db-category {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.db-badges {
  display: flex;
  gap: 0.35rem;
}

.archetype-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
}

.badge-cp {
  background: rgba(56, 189, 248, 0.2);
  color: var(--sdm-text-sky);
}

.badge-ap {
  background: rgba(52, 211, 153, 0.2);
  color: var(--sdm-text-success);
}

.badge-ca {
  background: rgba(244, 63, 94, 0.2);
  color: var(--sdm-text-danger);
}

.pacelc-badge {
  font-size: 0.68rem;
  font-family: var(--vp-font-family-mono, monospace);
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  color: var(--vp-c-text-2, #64748b);
}

.db-desc {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #475569);
  line-height: 1.4;
  margin: 0.25rem 0 0.5rem 0;
}

.db-behavior {
  font-size: 0.74rem;
  background: var(--vp-c-bg, #ffffff);
  padding: 0.4rem 0.6rem;
  border-radius: 6px;
  border-left: 3px solid var(--vp-c-brand, #3b82f6);
  margin-bottom: 0.5rem;
  line-height: 1.4;
}

.behavior-title {
  font-weight: 700;
  margin-right: 0.3rem;
  color: var(--vp-c-text-1, #0f172a);
}

.behavior-text {
  color: var(--vp-c-text-2, #475569);
}

.db-footer {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.match-bar-bg {
  flex: 1;
  height: 6px;
  background: var(--vp-c-divider, #e2e8f0);
  border-radius: 9999px;
  overflow: hidden;
}

.match-bar-fill {
  height: 100%;
  background: var(--vp-c-brand, #3b82f6);
  border-radius: 9999px;
  transition: width 0.3s ease;
}

.match-text {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--vp-c-text-2, #64748b);
  white-space: nowrap;
}

/* ── Bottom Simulation Panel ───────────────────────────────────────── */
.simulation-panel {
  margin-top: 1.5rem;
  border-top: 1px solid var(--vp-c-divider, #e2e8f0);
  padding-top: 1.25rem;
}

.sim-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.sim-title-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.sim-icon {
  font-size: 1.1rem;
}

.sim-heading {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.switch-label {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  color: var(--vp-c-text-1, #1e293b);
}

.toggle-checkbox {
  cursor: pointer;
  width: 1.2rem;
  height: 1.2rem;
  accent-color: #ef4444;
}

.sim-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.sim-inactive {
  padding: 1rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px dashed var(--vp-c-divider, #cbd5e1);
  border-radius: 8px;
  text-align: center;
}

.inactive-note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--vp-c-text-2, #64748b);
}

.cluster-split-diagram {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1rem;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 1rem;
}

@media (max-width: 700px) {
  .cluster-split-diagram {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
}

.dc-partition {
  padding: 0.85rem;
  border-radius: 8px;
  background: var(--vp-c-bg-mute, #f8fafc);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
}

.dc-majority {
  border-left: 3px solid #10b981;
}

.dc-minority {
  border-left: 3px solid #f59e0b;
}

.dc-badge {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--vp-c-text-2, #64748b);
  margin-bottom: 0.35rem;
}

.node-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.node-indicator {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
}

.node-indicator.online {
  background: #10b981;
}

.node-indicator.warning {
  background: #f59e0b;
}

.node-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--vp-c-text-1, #0f172a);
}

.node-state-detail {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #475569);
  line-height: 1.4;
}

.split-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.severed-line {
  width: 2px;
  height: 16px;
  background: #ef4444;
}

.severed-badge {
  font-size: 0.68rem;
  font-weight: 700;
  background: rgba(239, 68, 68, 0.15);
  color: var(--sdm-text-danger);
  border: 1px solid rgba(239, 68, 68, 0.3);
  padding: 0.2rem 0.5rem;
  border-radius: 9999px;
  white-space: nowrap;
}

.sim-explanation-box {
  padding: 0.85rem 1rem;
  border-radius: 8px;
  border: 1px solid transparent;
}

.box-rejected {
  background: rgba(2, 132, 199, 0.08);
  border-color: rgba(2, 132, 199, 0.25);
}

.box-eventual {
  background: rgba(5, 150, 105, 0.08);
  border-color: rgba(5, 150, 105, 0.25);
}

.box-split-brain {
  background: rgba(225, 29, 72, 0.08);
  border-color: rgba(225, 29, 72, 0.25);
}

.exp-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.4rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.exp-title {
  font-size: 0.88rem;
  color: var(--vp-c-text-1, #0f172a);
}

.exp-code {
  font-family: var(--vp-font-family-mono, monospace);
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #1e293b);
}

.exp-text {
  margin: 0;
  font-size: 0.82rem;
  color: var(--vp-c-text-2, #334155);
  line-height: 1.5;
}

/* Task 3.3.2: static triangle + no transitions when motion is reduced. */
@media (prefers-reduced-motion: reduce) {
  .cap-viz,
  .cap-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
