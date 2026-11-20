<template>
  <div
    class="bloom-viz"
    data-viz="bloom-filter"
    role="region"
    aria-label="Interactive Bloom Filter and Count-Min Sketch Simulator"
  >
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <div class="viz-header">
      <div class="viz-title-group">
        <span class="viz-badge">Probabilistic Data Structures</span>
        <h4 class="viz-title">Bloom Filter & Count-Min Sketch</h4>
      </div>
      <div
        class="mode-tabs"
        role="tablist"
        aria-label="Visualizer Mode"
        ref="modeTabsRef"
        @keydown="onModeTabsKeydown"
      >
        <button
          type="button"
          class="mode-tab"
          :class="{ active: viewMode === 'bloom' }"
          role="tab"
          :aria-selected="viewMode === 'bloom'"
          @click="viewMode = 'bloom'"
        >
          🌿 Bloom Filter (Set Membership)
        </button>
        <button
          type="button"
          class="mode-tab"
          :class="{ active: viewMode === 'cms' }"
          role="tab"
          :aria-selected="viewMode === 'cms'"
          @click="viewMode = 'cms'"
        >
          📊 Count-Min Sketch (Frequency)
        </button>
        <button
          type="button"
          class="mode-tab"
          :class="{ active: viewMode === 'compare' }"
          role="tab"
          :aria-selected="viewMode === 'compare'"
          @click="viewMode = 'compare'"
        >
          ⚖️ Side-by-Side Comparison
        </button>
      </div>
    </div>

    <!-- ── Mode 1: Bloom Filter ────────────────────────────────────────── -->
    <div v-if="viewMode === 'bloom'" class="bloom-container">
      <!-- Toolbar Controls -->
      <div
        class="bloom-toolbar"
        role="toolbar"
        aria-label="Bloom Filter Controls"
      >
        <!-- Add Element -->
        <div class="input-action-group">
          <label for="bf-add-input" class="group-label">Add Item:</label>
          <input
            id="bf-add-input"
            v-model="addInput"
            type="text"
            class="viz-input"
            placeholder="e.g. user_101"
            @keyup.enter="handleAdd"
          />
          <button type="button" class="viz-btn btn-add" @click="handleAdd">
            ➕ Add
          </button>
        </div>

        <!-- Query Element -->
        <div class="input-action-group">
          <label for="bf-query-input" class="group-label">Query Item:</label>
          <input
            id="bf-query-input"
            v-model="queryInput"
            type="text"
            class="viz-input"
            placeholder="e.g. user_101"
            @keyup.enter="handleQuery"
          />
          <button type="button" class="viz-btn btn-query" @click="handleQuery">
            🔍 Query
          </button>
        </div>

        <!-- Reset Button -->
        <div class="input-action-group">
          <button type="button" class="viz-btn btn-reset" @click="handleReset">
            ↺ Reset
          </button>
        </div>
      </div>

      <!-- Metrics Telemetry Bar -->
      <div class="telemetry-bar">
        <div class="stat-badge">
          <span class="stat-name">Bit Array Size (m):</span>
          <strong>{{ bf.size }} bits</strong>
        </div>
        <div class="stat-badge">
          <span class="stat-name">Hash Functions (k):</span>
          <strong>{{ bf.numHashes }} hashes</strong>
        </div>
        <div class="stat-badge">
          <span class="stat-name">Inserted Items (n):</span>
          <strong>{{ bf.insertedItems.size }}</strong>
        </div>
        <div class="stat-badge fp-badge">
          <span class="stat-name">Theoretical False-Positive Rate:</span>
          <strong>{{ (bf.getTheoreticalFp() * 100).toFixed(2) }}%</strong>
        </div>
      </div>

      <!-- 32-bit Array Grid -->
      <div class="bit-array-card">
        <div class="bit-card-header">
          <span class="bit-title"
            >Bit Array Representation (m = {{ bf.size }})</span
          >
          <span class="bit-sub"
            >Emerald = bit 1 (set), Grey = bit 0 (unset)</span
          >
        </div>

        <div class="bit-grid">
          <div
            v-for="(bit, idx) in bf.bits"
            :key="idx"
            class="bit-cell"
            :class="{
              'bit-active': bit,
              'bit-highlighted': lastQueryIndices.includes(idx),
            }"
            :title="`Bit #${idx}: ${bit ? '1 (Set)' : '0 (Empty)'}`"
          >
            <span class="bit-index">{{ idx }}</span>
            <span class="bit-val">{{ bit ? "1" : "0" }}</span>
          </div>
        </div>
      </div>

      <!-- Query Verdict Output -->
      <div
        v-if="queryResult"
        class="verdict-banner"
        :class="`verdict-${queryResult.verdict}`"
      >
        <div class="verdict-header">
          <span
            class="verdict-icon"
            v-if="queryResult.verdict === 'definitely-not'"
            >✅</span
          >
          <span
            class="verdict-icon"
            v-else-if="queryResult.verdict === 'true-positive'"
            >🎯</span
          >
          <span class="verdict-icon" v-else>⚠️</span>

          <strong class="verdict-title">
            <span v-if="queryResult.verdict === 'definitely-not'">
              Definitely NOT in Set (Zero False Negatives)
            </span>
            <span v-else-if="queryResult.verdict === 'true-positive'">
              Possibly in Set: True Positive (Confirmed Inserted)
            </span>
            <span v-else> Possibly in Set: False Positive Collision! </span>
          </strong>
        </div>

        <p class="verdict-desc">
          Queried item: <code>"{{ queryResult.item }}"</code> → Hash bits:
          <code>[{{ queryResult.bitIndices.join(", ") }}]</code>.
          <span v-if="queryResult.verdict === 'definitely-not'">
            At least one bit is <code>0</code>. The key is guaranteed to never
            have been inserted. Fast edge rejection!
          </span>
          <span v-else-if="queryResult.verdict === 'true-positive'">
            All bits are <code>1</code> and this key was previously inserted
            into the filter.
          </span>
          <span v-else>
            All bits are <code>1</code> due to hash collisions with other
            elements, even though this item was never inserted.
          </span>
        </p>
      </div>

      <!-- Presets & Inserted Items Tape -->
      <div class="inserted-tape-card">
        <div class="tape-header">
          <span class="tape-title">Inserted Keys Set:</span>
          <div class="quick-presets">
            <span class="quick-label">Insert Presets:</span>
            <button
              v-for="p in ['apple', 'banana', 'cherry', 'user_42']"
              :key="p"
              type="button"
              class="preset-chip"
              @click="addPreset(p)"
            >
              + {{ p }}
            </button>
          </div>
        </div>
        <div class="chips-wrap" v-if="bf.insertedItems.size > 0">
          <span
            v-for="item in Array.from(bf.insertedItems)"
            :key="item"
            class="item-chip"
          >
            {{ item }}
          </span>
        </div>
        <div class="tape-empty" v-else>
          No keys inserted yet. Type a key above or click a preset to set bits!
        </div>
      </div>
    </div>

    <!-- ── Mode 2: Count-Min Sketch ────────────────────────────────────── -->
    <div v-else-if="viewMode === 'cms'" class="cms-container">
      <!-- Toolbar Controls -->
      <div
        class="bloom-toolbar"
        role="toolbar"
        aria-label="Count-Min Sketch Controls"
      >
        <div class="input-action-group">
          <label for="cms-add-input" class="group-label">Stream Event:</label>
          <input
            id="cms-add-input"
            v-model="cmsInput"
            type="text"
            class="viz-input"
            placeholder="e.g. /api/search"
            @keyup.enter="handleCmsAdd"
          />
          <button type="button" class="viz-btn btn-add" @click="handleCmsAdd">
            ➕ Log Event (+1)
          </button>
          <button
            type="button"
            class="viz-btn btn-burst"
            @click="handleCmsBurst"
          >
            🚀 Burst (+5)
          </button>
        </div>

        <div class="input-action-group">
          <label for="cms-query-input" class="group-label"
            >Estimate Freq:</label
          >
          <input
            id="cms-query-input"
            v-model="cmsQueryInput"
            type="text"
            class="viz-input"
            placeholder="e.g. /api/search"
            @keyup.enter="handleCmsQuery"
          />
          <button
            type="button"
            class="viz-btn btn-query"
            @click="handleCmsQuery"
          >
            🔍 Estimate
          </button>
        </div>

        <div class="input-action-group">
          <button
            type="button"
            class="viz-btn btn-reset"
            @click="handleCmsReset"
          >
            ↺ Reset
          </button>
        </div>
      </div>

      <!-- CMS Table Grid (d rows × w columns) -->
      <div class="cms-grid-card">
        <div class="bit-card-header">
          <span class="bit-title"
            >Count-Min Sketch 2D Hash Table (Depth {{ cms.depth }} × Width
            {{ cms.width }})</span
          >
          <span class="bit-sub"
            >Each row uses an independent hash function. Counter = min(Row 0,
            Row 1, Row 2)</span
          >
        </div>

        <div class="table-scroll">
          <table
            class="cms-table"
            role="grid"
            aria-label="Count-Min Sketch Counter Matrix"
          >
            <thead>
              <tr>
                <th class="th-row">Row (Hash)</th>
                <th v-for="col in cms.width" :key="col" class="th-col">
                  Bucket #{{ col - 1 }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rIdx) in cms.table" :key="rIdx">
                <td class="td-hash">h{{ rIdx }}(x)</td>
                <td
                  v-for="(count, cIdx) in row"
                  :key="cIdx"
                  class="td-cell"
                  :class="{
                    'cell-active': count > 0,
                    'cell-queried': cmsLastQueryCols[rIdx] === cIdx,
                  }"
                >
                  <span class="cell-val">{{ count }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Frequency Estimate Result -->
      <div v-if="cmsQueryResult" class="verdict-banner verdict-true-positive">
        <div class="verdict-header">
          <span class="verdict-icon">📊</span>
          <strong class="verdict-title">Frequency Estimation Telemetry</strong>
        </div>
        <p class="verdict-desc">
          Event: <code>"{{ cmsQueryResult.item }}"</code> → Estimated Frequency:
          <strong>{{ cmsQueryResult.estimatedFrequency }}</strong> | Actual
          Stream Count: <strong>{{ cmsQueryResult.actualFrequency }}</strong>
          (Overestimate bound: $\hat{f} \ge f$).
        </p>
      </div>
    </div>

    <!-- ── Mode 3: Side-by-Side Comparison ─────────────────────────────── -->
    <div v-else class="comparison-container">
      <div class="compare-card">
        <h5 class="compare-heading">Bloom Filter vs. Count-Min Sketch</h5>
        <div class="table-scroll">
          <table class="compare-table">
            <thead>
              <tr>
                <th>Architectural Dimension</th>
                <th>Bloom Filter</th>
                <th>Count-Min Sketch</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Core Question</strong></td>
                <td><em>"Is element $x$ in the set?"</em></td>
                <td><em>"How many times did element $x$ occur?"</em></td>
              </tr>
              <tr>
                <td><strong>Output Type</strong></td>
                <td>
                  Boolean: <code>true</code> (maybe) /
                  <code>false</code> (definitely not)
                </td>
                <td>Integer Frequency: $\hat{f}(x) \in \mathbb{N}$</td>
              </tr>
              <tr>
                <td><strong>Storage Array</strong></td>
                <td>1D Bit Array (1 bit per bucket)</td>
                <td>
                  2D Counter Matrix (e.g. 16-bit or 32-bit integers per cell)
                </td>
              </tr>
              <tr>
                <td><strong>Error Guarantee</strong></td>
                <td>
                  <strong>0% False Negatives</strong> (False Positives possible)
                </td>
                <td>
                  <strong>Never Underestimates</strong> ($\hat{f} \ge f$,
                  Overestimates bounded by $\epsilon N$)
                </td>
              </tr>
              <tr>
                <td><strong>Real-World Use Cases</strong></td>
                <td>
                  • Redis / Cache Penetration prevention<br />
                  • LSM-Tree SSTable read filter (Cassandra, RocksDB)<br />
                  • Web crawler visited URL deduplication
                </td>
                <td>
                  • Top-K Trending hashtags (Twitter / X)<br />
                  • DDoS high-frequency IP detection<br />
                  • CDN edge heavy hitter tracking
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import {
  BloomFilterModel,
  CountMinSketchModel,
  type BloomQueryResult,
  type CMSQueryResult,
} from "../../composables/useBloomFilter";
import { handleRovingKeydown } from "../../composables/useVizKeyboard";

type ViewMode = "bloom" | "cms" | "compare";
const VIEW_MODES: readonly ViewMode[] = Object.freeze([
  "bloom",
  "cms",
  "compare",
]);

const viewMode = ref<ViewMode>("bloom");

/** Arrow / Home / End navigation between mode tabs (WAI-ARIA APG). */
const modeTabsRef = ref<HTMLElement | null>(null);
function onModeTabsKeydown(event: KeyboardEvent) {
  handleRovingKeydown(event, {
    container: modeTabsRef.value ?? event.currentTarget,
    currentIndex: VIEW_MODES.indexOf(viewMode.value),
    count: VIEW_MODES.length,
    onSelect: (index) => (viewMode.value = VIEW_MODES[index]),
  });
}

// ── Bloom Filter State ────────────────────────────────────────────────
const bf = reactive(new BloomFilterModel(32, 3));
const addInput = ref("user_101");
const queryInput = ref("user_101");
const lastQueryIndices = ref<number[]>([]);
const queryResult = ref<BloomQueryResult | null>(null);

function handleAdd() {
  const item = addInput.value.trim();
  if (!item) return;
  lastQueryIndices.value = bf.add(item);
  addInput.value = "";
}

function handleQuery() {
  const item = queryInput.value.trim();
  if (!item) return;
  const res = bf.query(item);
  queryResult.value = res;
  lastQueryIndices.value = res.bitIndices;
}

function addPreset(p: string) {
  lastQueryIndices.value = bf.add(p);
}

function handleReset() {
  bf.reset();
  queryResult.value = null;
  lastQueryIndices.value = [];
}

// ── Count-Min Sketch State ────────────────────────────────────────────
const cms = reactive(new CountMinSketchModel(3, 8));
const cmsInput = ref("/api/search");
const cmsQueryInput = ref("/api/search");
const cmsLastQueryCols = ref<number[]>([]);
const cmsQueryResult = ref<CMSQueryResult | null>(null);

function handleCmsAdd() {
  const item = cmsInput.value.trim();
  if (!item) return;
  cmsLastQueryCols.value = cms.add(item, 1);
  handleCmsQuery();
}

function handleCmsBurst() {
  const item = cmsInput.value.trim();
  if (!item) return;
  cmsLastQueryCols.value = cms.add(item, 5);
  handleCmsQuery();
}

function handleCmsQuery() {
  const item = cmsQueryInput.value.trim();
  if (!item) return;
  const res = cms.query(item);
  cmsQueryResult.value = res;
  cmsLastQueryCols.value = res.rowIndices;
}

function handleCmsReset() {
  cms.reset();
  cmsQueryResult.value = null;
  cmsLastQueryCols.value = [];
}

onMounted(() => {
  // Pre-seed bloom filter with 2 keys
  bf.add("apple");
  bf.add("banana");
  queryResult.value = bf.query("apple");
  lastQueryIndices.value = queryResult.value.bitIndices;

  // Pre-seed CMS
  cms.add("/api/search", 8);
  cms.add("/api/checkout", 3);
});
</script>

<style scoped>
.bloom-viz {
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

.mode-tabs {
  display: flex;
  background: var(--vp-c-bg-mute, #f1f5f9);
  padding: 0.25rem;
  border-radius: 8px;
  gap: 0.25rem;
}

.mode-tab {
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 500;
  border: none;
  background: transparent;
  color: var(--vp-c-text-2, #64748b);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mode-tab.active {
  background: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-text-1, #0f172a);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* ── Toolbar ───────────────────────────────────────────────────────── */
.bloom-toolbar {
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

.input-action-group {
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

.viz-input {
  padding: 0.35rem 0.65rem;
  border-radius: 6px;
  font-size: 0.82rem;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  background: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-text-1, #0f172a);
  width: 140px;
}

.viz-btn {
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  background: var(--vp-c-bg-mute, #f8fafc);
  color: var(--vp-c-text-1, #1e293b);
  transition: all 0.2s ease;
}

.btn-add {
  background: #047857;
  color: #ffffff;
  border-color: #10b981;
}

.btn-add:hover {
  background: #059669;
}

.btn-query {
  background: var(--vp-c-brand, #3b82f6);
  color: #ffffff;
  border-color: var(--vp-c-brand, #3b82f6);
}

.btn-query:hover {
  background: #2563eb;
}

.btn-burst {
  background: #6d28d9;
  color: #ffffff;
  border-color: #8b5cf6;
}

.btn-reset:hover {
  border-color: #ef4444;
  color: var(--sdm-text-danger);
}

/* ── Telemetry Bar ─────────────────────────────────────────────────── */
.telemetry-bar {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.stat-badge {
  font-size: 0.78rem;
  padding: 0.3rem 0.75rem;
  border-radius: 8px;
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  color: var(--vp-c-text-1, #1e293b);
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.stat-name {
  color: var(--vp-c-text-2, #64748b);
}

.fp-badge {
  border-color: rgba(59, 130, 246, 0.4);
  background: rgba(59, 130, 246, 0.05);
}

/* ── Bit Array Card ────────────────────────────────────────────────── */
.bit-array-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
  margin-bottom: 1.25rem;
}

.bit-card-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.75rem;
}

.bit-title {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.bit-sub {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.bit-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: 0.4rem;
}

.bit-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.4rem 0.2rem;
  border-radius: 6px;
  background: var(--vp-c-bg-mute, #f8fafc);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  transition: all 0.2s ease;
}

.bit-index {
  font-size: 0.62rem;
  color: var(--vp-c-text-2, #94a3b8);
  font-family: var(--vp-font-family-mono, monospace);
}

.bit-val {
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--vp-c-text-2, #64748b);
  font-family: var(--vp-font-family-mono, monospace);
}

.bit-cell.bit-active {
  background: rgba(16, 185, 129, 0.12);
  border-color: #10b981;
}

.bit-cell.bit-active .bit-val {
  color: var(--sdm-text-success);
}

.bit-cell.bit-highlighted {
  box-shadow: 0 0 0 2px #3b82f6;
  transform: scale(1.08);
}

/* ── Verdict Banner ────────────────────────────────────────────────── */
.verdict-banner {
  padding: 0.85rem 1rem;
  border-radius: 8px;
  margin-bottom: 1.25rem;
  border: 1px solid transparent;
}

.verdict-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.verdict-title {
  font-size: 0.9rem;
}

.verdict-desc {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
}

.verdict-definitely-not {
  background: rgba(16, 185, 129, 0.1);
  border-color: rgba(16, 185, 129, 0.3);
  color: var(--sdm-text-success);
}

.verdict-true-positive {
  background: rgba(59, 130, 246, 0.1);
  border-color: rgba(59, 130, 246, 0.3);
  color: var(--sdm-text-info);
}

.verdict-false-positive {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.35);
  color: var(--sdm-text-warning);
}

/* ── Inserted Tape ─────────────────────────────────────────────────── */
.inserted-tape-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 10px;
  padding: 0.85rem 1rem;
}

.tape-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tape-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.quick-presets {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.quick-label {
  font-size: 0.72rem;
  color: var(--vp-c-text-2, #64748b);
}

.preset-chip {
  font-size: 0.7rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  background: var(--vp-c-bg-mute, #f1f5f9);
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  color: var(--vp-c-text-1, #1e293b);
  cursor: pointer;
}

.preset-chip:hover {
  border-color: var(--vp-c-brand, #3b82f6);
  color: var(--vp-c-brand, #3b82f6);
}

.chips-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.item-chip {
  font-size: 0.75rem;
  font-family: var(--vp-font-family-mono, monospace);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid #10b981;
  color: var(--sdm-text-success);
}

.tape-empty {
  font-size: 0.78rem;
  color: var(--vp-c-text-2, #94a3b8);
  font-style: italic;
}

/* ── Count-Min Sketch Table ────────────────────────────────────────── */
.cms-grid-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
  margin-bottom: 1.25rem;
}

.table-scroll {
  overflow-x: auto;
}

.cms-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
  font-family: var(--vp-font-family-mono, monospace);
}

.cms-table th,
.cms-table td {
  padding: 0.5rem;
  text-align: center;
  border: 1px solid var(--vp-c-divider, #e2e8f0);
}

.th-row,
.td-hash {
  background: var(--vp-c-bg-mute, #f8fafc);
  font-weight: 700;
  color: var(--vp-c-brand, #3b82f6);
}

.td-cell {
  transition: all 0.2s ease;
}

.td-cell.cell-active {
  background: rgba(59, 130, 246, 0.08);
  font-weight: 700;
  color: var(--sdm-text-info);
}

.td-cell.cell-queried {
  background: #2563eb;
  color: #ffffff;
  font-weight: 800;
}

/* ── Comparison Mode ───────────────────────────────────────────────── */
.compare-card {
  background: var(--vp-c-bg, #ffffff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  padding: 1.25rem;
}

.compare-heading {
  margin: 0 0 1rem 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--vp-c-text-1, #0f172a);
}

.compare-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.compare-table th,
.compare-table td {
  padding: 0.65rem 0.85rem;
  text-align: left;
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  vertical-align: top;
}

.compare-table th {
  background: var(--vp-c-bg-mute, #f8fafc);
  font-weight: 700;
}

/* Task 3.3.2: reduced-motion fallback for every transition in this viz. */
@media (prefers-reduced-motion: reduce) {
  .bloom-viz,
  .bloom-viz * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
