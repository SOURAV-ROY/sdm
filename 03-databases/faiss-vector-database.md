---
title: Faiss Vector Database
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
---

<script setup>
const faissPlaygroundCode = `// Interactive FAISS IVF (Inverted File) & PQ Memory Simulator
// Click "Run" to see how nprobe trades speed for recall and how PQ compresses RAM!

function l2DistanceSq(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return sum;
}

// 1. Sample 4D embeddings (normalized topic vectors)
const docs = [
  { id: 101, title: "Database Sharding Guide", vec: [0.92, 0.10, 0.05, 0.02] },
  { id: 102, title: "Distributed Consensus Raft", vec: [0.85, 0.18, 0.04, 0.05] },
  { id: 103, title: "SQL Index B-Tree Internals", vec: [0.78, 0.25, 0.12, 0.08] },
  { id: 201, title: "Redis Caching Patterns", vec: [0.15, 0.90, 0.12, 0.05] },
  { id: 202, title: "CDN Edge Invalidations", vec: [0.08, 0.84, 0.22, 0.10] },
  { id: 301, title: "Kubernetes Pod Autoscaling", vec: [0.05, 0.15, 0.93, 0.14] },
  { id: 302, title: "Docker Multi-Stage Builds", vec: [0.09, 0.12, 0.88, 0.21] },
];

// 2. IVF Coarse Quantizer: 3 Voronoi centroids (learned during index.train)
const centroids = [
  { id: 0, label: "Databases", vec: [0.85, 0.17, 0.07, 0.05] },
  { id: 1, label: "Caching",   vec: [0.11, 0.87, 0.17, 0.08] },
  { id: 2, label: "Infra",     vec: [0.07, 0.13, 0.90, 0.17] },
];

// Assign each doc to its nearest Voronoi cell (index.add)
const invertedLists = [[], [], []];
for (const doc of docs) {
  let bestCell = 0;
  let bestDist = Infinity;
  centroids.forEach((c, idx) => {
    const d = l2DistanceSq(doc.vec, c.vec);
    if (d < bestDist) { bestDist = d; bestCell = idx; }
  });
  invertedLists[bestCell].push(doc);
}

// 3. Query vector (hybrid "Database Caching" topic!)
const query = [0.58, 0.72, 0.08, 0.04];

function searchIVF(qVec, nprobe, k) {
  // Rank Voronoi centroids closest to query
  const rankedCells = centroids
    .map((c, idx) => ({ idx, label: c.label, dist: l2DistanceSq(qVec, c.vec) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, nprobe);

  // Scan ONLY vectors inside the selected nprobe cells
  const candidates = [];
  for (const cell of rankedCells) {
    for (const doc of invertedLists[cell.idx]) {
      candidates.push({ id: doc.id, title: doc.title, dist: l2DistanceSq(qVec, doc.vec) });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);
  return { probed: rankedCells.map((c) => c.label), scanned: candidates.length, topK: candidates.slice(0, k) };
}

log("=== FAISS IVF Search Comparison (Query: Database Caching) ===");
log("nprobe = 1 (Fastest):", searchIVF(query, 1, 3));
log("nprobe = 2 (Higher Recall):", searchIVF(query, 2, 3));

// 4. Product Quantization (PQ) Memory Compression Math
const numVectors = 10_000_000;
const dims = 1536;
const flatBytes = numVectors * dims * 4; // float32 = 4 bytes
const pqBytes = numVectors * 64;         // PQ64 = 64 bytes/vector
log("\\n=== RAM Footprint for 10M x 1536-d Vectors ===");
log("IndexFlatL2 (Exact):", (flatBytes / 1e9).toFixed(2), "GB");
log("IndexIVFPQ (PQ64): ", (pqBytes / 1e9).toFixed(2), "GB (" + (flatBytes / pqBytes).toFixed(0) + "x smaller!)");`;
</script>

# ⚡ FAISS (Facebook AI Similarity Search)

<DifficultyBadge level="intermediate" />

> The C++ & GPU engine behind billion-scale semantic search and nearest-neighbor retrieval.

::: info Prerequisites
This guide builds on **[ANN & HNSW Indexes →](./ann-hnsw-index.md)** and **[Similarity Metrics →](./similarity-metrics.md)**.
:::

When you convert text, images, or audio into dense embeddings (e.g., `1536`-dimensional `float32` vectors), finding the "most similar" items means comparing distances across millions or billions of vectors in milliseconds. Scanning every vector one by one takes seconds and blows past memory budgets.

**FAISS** (Facebook AI Similarity Search), open-sourced by Meta AI, is a hyper-optimized C++ library (with Python, Node.js, and CUDA GPU bindings) purpose-built to **index, compress, and search massive vector collections** at memory-bandwidth speeds.

::: warning The Golden Rule: FAISS Is a Library, NOT a Database Server
Unlike client-server vector databases (**Qdrant, Pinecone, Milvus, pgvector**), **FAISS has no network server, REST API, user auth, or replication**. It runs **inside your application's RAM (or GPU VRAM)** and focuses 100% on ultra-fast vector math. In production, you pair FAISS with a separate store (PostgreSQL, SQLite, or Redis) to hold document text and filterable metadata.
:::

---

## 1. When to Use FAISS vs. a Managed Vector Database

```mermaid
flowchart TD
    START{"What are your primary requirements?"}

    START -->|"Need REST/gRPC API, CRUD, RBAC & HA"| DB["Use a Vector Database<br/>(Qdrant, Pinecone, Milvus)"]
    START -->|"Need real-time SQL/metadata filtering<br/>(e.g., price < 20 AND in_stock = true)"| DB
    START -->|"Need to search 100M-1B vectors<br/>on a single host or GPU"| FAISS["Use FAISS<br/>(In-memory C++/CUDA library)"]
    START -->|"Running offline batch clustering,<br/>dedup, or ML pipelines"| FAISS
    START -->|"Embedding fast local search directly<br/>inside a Node.js or Python service"| FAISS
```

<TradeOffTable
  left-title="FAISS (In-Memory Library)"
  left-tagline="Raw speed, compression & GPU power"
  right-title="Qdrant / Pinecone / Milvus"
  right-tagline="Full client-server vector database"
  :rows="[
    { label: 'Architecture', left: 'Embedded C++ library inside your app RAM/VRAM', right: 'Networked database cluster (HTTP / gRPC)', why: 'FAISS eliminates network serialization overhead per hop, while managed DBs decouple compute from storage.' },
    { label: 'GPU Acceleration', left: 'First-class CUDA support (10x-50x faster)', right: 'Mostly CPU-based (some enterprise GPU tiers)', why: 'Meta engineered FAISS specifically for multi-GPU batched k-NN search.' },
    { label: 'Metadata Filtering', left: 'Manual (ID mapping + post-filter or IDSelector)', right: 'Native pre-filtered HNSW + payload indexes', why: 'FAISS only stores numeric IDs and floats; you hydrate and filter payloads externally.' },
    { label: 'Persistence & Scaling', left: 'Snapshot files (write_index) + custom sharding', right: 'Built-in WAL, backups, sharding & replication', why: 'Managed vector databases handle distributed availability out of the box.' }
  ]"
/>

---

## 2. How FAISS Works: Index Types & Compression

Every workflow in FAISS revolves around choosing an **`Index`**. Selecting the right index is a three-way trade-off between **Query Latency**, **Recall (Accuracy)**, and **RAM Usage**.

### The 4 Essential FAISS Indexes

1. **`IndexFlatL2` / `IndexFlatIP` (Exact Brute-Force)**
   - **How it works:** Computes exact Euclidean (`L2`) or Inner Product (`IP`) distance against every vector using AVX2/AVX-512 SIMD instructions.
   - **When to use:** Datasets under ~100k vectors, or as the **ground-truth baseline** to measure recall of approximate indexes.

2. **`IndexIVFFlat` (Inverted File — Fast Approximate Search)**
   - **How it works:** Runs K-Means during a **training phase** to partition vector space into `nlist` **Voronoi cells** (clusters). At query time, it inspects only the closest `nprobe` cells instead of the whole dataset.
   - **Tuning knob:** Larger `nprobe` increases recall at the cost of latency (`nprobe = nlist` degrades to exact search).

3. **`IndexIVFPQ` (Inverted File + Product Quantization — Billion-Scale RAM Saver)**
   - **How it works:** Splits each vector into `m` sub-vectors and replaces each sub-vector with a compact **1-byte centroid code** (8 bits -> 256 centroids per slice). A `1536`-dimensional `float32` vector (`6,144 bytes`) shrinks to `64 bytes` (**96x compression**!).
   - **When to use:** Tens of millions to 1B+ vectors when raw `float32` vectors exceed server RAM.

4. **`IndexHNSWFlat` (Graph-Based ANN — No Training Required)**
   - **How it works:** Builds a Hierarchical Navigable Small World multi-layer graph in RAM. Delivers sub-millisecond CPU latency and high recall (`98%+`) without K-Means training, at the cost of extra graph-pointer memory.

### Memory & Latency Cheat Sheet (10 Million Vectors, 768 Dimensions)

| Index Type            | Training Required? | Approx. RAM Needed | Typical Recall@10 | Best Use Case                              |
| --------------------- | ------------------ | ------------------ | ----------------- | ------------------------------------------ |
| `IndexFlatL2`         | No                 | **~30.7 GB**       | `100%`            | Ground truth / small datasets (`<100k`)    |
| `IndexIVFFlat`        | Yes (K-Means)      | **~30.7 GB**       | `95%–99%`         | Fast CPU/GPU search when RAM is plentiful  |
| `IndexHNSWFlat`       | No                 | **~35–42 GB**      | `97%–99.5%`       | Ultra-low latency CPU serving (`<10M`)     |
| `IndexIVFPQ` (`PQ32`) | Yes (K-Means + PQ) | **~320 MB**        | `85%–95%`         | Massive datasets (`10M–1B`) with tight RAM |

::: tip Pro Tip: The FAISS Index Factory
Instead of manually wiring quantizers together, you can instantiate almost any FAISS architecture with one concise string using `index_factory`:

- `"Flat"` -> Exact L2/IP search
- `"IVF4096,Flat"` -> 4,096 Voronoi clusters, uncompressed vectors
- `"IVF4096,PQ64"` -> 4,096 clusters + 64-byte Product Quantization
- `"OPQ64_128,IVF16384,PQ64"` -> Optimized rotation + IVF + PQ for higher recall!
  :::

---

## 3. Architecture & Pipeline Diagrams

### Inside `IndexIVFPQ`: Voronoi Partitioning + PQ Compression

```mermaid
flowchart LR
    Q["Query Vector<br/>(1536-d float32)"] --> CQ["1. Coarse Quantizer<br/>(Find nearest nprobe centroids)"]

    subgraph IVF ["2. Inverted File Lists (Only scan nprobe cells)"]
        C1["Cell 12: PQ Codes<br/>[id:88 -> 64B, id:91 -> 64B]"]
        C2["Cell 47: PQ Codes<br/>[id:14 -> 64B, id:52 -> 64B]"]
        C3["Cell 99 (Skipped)"]
    end

    CQ -->|"Select top nprobe"| C1
    CQ -->|"Select top nprobe"| C2

    C1 --> ADC["3. Asymmetric Distance<br/>Lookup Table"]
    C2 --> ADC

    ADC --> TopK["Top-K Vector IDs<br/>[14, 88, 52]"]
    TopK --> Meta[("Metadata Store<br/>Postgres / SQLite / Redis")]
    Meta --> Resp["Hydrated Results<br/>(Title, Text, URL, Score)"]
```

### End-to-End FAISS Lifecycle (Train -> Add -> Persist -> Query)

```mermaid
sequenceDiagram
    autonumber
    participant App as App / ETL Worker
    participant F as FAISS Index (RAM)
    participant Disk as Snapshot (.faiss)
    participant DB as Metadata DB (Postgres/SQLite)

    Note over App,F: 1. Training Phase (IVF / PQ only)
    App->>F: train(sample_vectors)
    F->>F: Learn K-Means centroids & PQ codebooks

    Note over App,DB: 2. Ingestion & Persistence
    App->>DB: Insert documents -> get integer doc_ids
    App->>F: addWithIds(embeddings, doc_ids)
    App->>Disk: write(index, "articles.faiss")

    Note over App,DB: 3. Serving Query Path (< 5ms)
    App->>F: search(query_embedding, k=5)
    F-->>App: distances + doc_ids [42, 109, 7]
    App->>DB: SELECT * FROM docs WHERE id IN (42, 109, 7)
    DB-->>App: Return hydrated documents + metadata
```

---

## 4. JavaScript / Node.js & Python Code Examples

### A. Production-Style Node.js Semantic Search (`faiss-node`)

You don't have to leave JavaScript to use FAISS — [`faiss-node`](https://www.npmjs.com/package/faiss-node) provides native N-API bindings directly to Meta's C++ FAISS engine, supporting `IndexFlatIP`, `IndexFlatL2`, `Index.fromFactory`, and disk persistence (`write` / `read`).

```javascript
import { IndexFlatIP, Index, MetricType } from "faiss-node";
import fs from "node:fs";

const DIMENSIONS = 4; // Use 1536 for text-embedding-3-small, 768 for BGE/BERT, etc.
const INDEX_PATH = "./docs-cosine.faiss";

/**
 * L2-normalize a vector so Inner Product (IP) equals Cosine Similarity!
 * FAISS does not have a separate Cosine index; normalizing + IndexFlatIP is standard.
 */
function normalizeL2(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  const mag = Math.sqrt(norm) || 1;
  return vec.map((v) => v / mag);
}

// 1. Metadata store (in production: PostgreSQL, SQLite, or Redis)
const metadataStore = new Map([
  [0, { title: "Database Sharding by User ID", category: "databases" }],
  [1, { title: "Distributed Consensus with Raft", category: "distributed" }],
  [2, { title: "Redis Cache-Aside Pattern", category: "caching" }],
  [3, { title: "Token Bucket Rate Limiting", category: "scalability" }],
]);

const rawEmbeddings = [
  [0.92, 0.15, 0.05, 0.02], // doc 0
  [0.84, 0.28, 0.08, 0.05], // doc 1
  [0.12, 0.91, 0.14, 0.04], // doc 2
  [0.08, 0.18, 0.94, 0.11], // doc 3
];

// 2. Build or load the FAISS index
let index;
if (fs.existsSync(INDEX_PATH)) {
  index = IndexFlatIP.read(INDEX_PATH);
} else {
  // For <100k vectors: exact cosine similarity via Inner Product
  index = new IndexFlatIP(DIMENSIONS);

  // Note: FAISS expects one flat array of length (numVectors * DIMENSIONS)
  const flatVectors = rawEmbeddings.flatMap((v) => normalizeL2(v));
  index.add(flatVectors);

  // Persist index snapshot to disk for fast restarts
  index.write(INDEX_PATH);
}

// 3. Query semantic search + metadata post-filtering
function semanticSearch(queryVector, { k = 2, category = null } = {}) {
  const normalizedQuery = normalizeL2(queryVector);

  // Over-fetch (k * 3) if applying a metadata filter so enough results remain
  const fetchK = category ? Math.min(k * 3, index.ntotal()) : k;
  const { distances, labels } = index.search(normalizedQuery, fetchK);

  const hits = [];
  for (let i = 0; i < labels.length; i++) {
    const docId = labels[i];
    if (docId === -1) continue; // FAISS returns -1 if fewer than k vectors exist

    const meta = metadataStore.get(docId);
    if (category && meta?.category !== category) continue;

    hits.push({
      docId,
      cosineSimilarity: Number(distances[i].toFixed(4)),
      ...meta,
    });
    if (hits.length >= k) break;
  }
  return hits;
}

// Search for a query close to "databases / distributed"
const results = semanticSearch([0.88, 0.22, 0.06, 0.03], { k: 2 });
console.log("Top Semantic Matches:", results);

// 4. Scaling to millions of vectors in Node.js via Index Factory (IVF + PQ):
// const largeIndex = Index.fromFactory(1536, "IVF4096,PQ64", MetricType.METRIC_INNER_PRODUCT);
// largeIndex.train(trainingSampleFlatArray);
// largeIndex.add(allNormalizedFlatVectors);
```

### B. Try It Live in Your Browser: FAISS IVF & PQ Simulator

Run this interactive JavaScript simulation below to see how `IndexIVF` partitions vectors into Voronoi cells, how changing `nprobe` trades speed for recall on boundary queries, and how **Product Quantization** shrinks 10 million vectors from `~61 GB` down to `0.64 GB`.

<CodePlayground
  title="FAISS IVF Search & PQ Compression Simulator"
  description="Compare nprobe=1 vs. nprobe=2 retrieval on a hybrid query and calculate IndexIVFPQ memory savings."
  :code="faissPlaygroundCode"
  editorHeight="320px"
/>

### C. Python + GPU Acceleration (When You Need Massive Throughput)

For offline embedding pipelines or dedicated GPU inference servers, FAISS's Python/CUDA bindings execute millions of distance calculations per second inside GPU VRAM:

```python
import faiss
import numpy as np

d = 128
n_data = 1_000_000
rng = np.random.default_rng(42)

xb = rng.random((n_data, d), dtype="float32")
xq = rng.random((10, d), dtype="float32")

# Build an IVF + PQ index via the concise factory string
cpu_index = faiss.index_factory(d, "IVF1024,PQ16")

# Optional: move index onto NVIDIA GPU 0 for 10x-50x faster train/add/search
res = faiss.StandardGpuResources()
gpu_index = faiss.index_cpu_to_gpu(res, 0, cpu_index)

gpu_index.train(xb[:50_000])  # Train on a representative sample (~50k vectors)
gpu_index.add(xb)
gpu_index.nprobe = 16         # Scan top 16 of 1,024 Voronoi cells

distances, indices = gpu_index.search(xq, k=5)
print("Top-5 IDs for Query 0:", indices[0])
```

---

## 5. Real-World Use Cases of FAISS

<div class="concept-grid">

<ConceptCard title="RAG & Enterprise Knowledge Search" icon="📚" difficulty="intermediate" :tags="['rag', 'llm', 'embeddings']">
Index millions of internal documentation chunks in <code>IndexHNSWFlat</code> or <code>IndexIVFFlat</code> inside your Node.js/Python backend for sub-5ms retrieval, then hydrate text snippets from PostgreSQL/SQLite to ground LLM answers.
</ConceptCard>

<ConceptCard title="Visual & Multimodal Product Search" icon="🛍️" difficulty="intermediate" :tags="['clip', 'ecommerce', 'ivfpq']">
Convert 50M+ catalog product photos into 512-d CLIP embeddings compressed with <code>IndexIVFPQ</code> so shoppers can upload a photo and find visually matching items in milliseconds on one server.
</ConceptCard>

<ConceptCard title="Two-Stage Recommendation Retrieval" icon="🎯" difficulty="advanced" :tags="['recsys', 'candidate-gen', 'scale']">
Feeds like Instagram or YouTube first use FAISS to narrow 100M+ videos down to the Top-500 candidates in &lt;10ms, then pass only those 500 items to a heavy deep-learning ranking model.
</ConceptCard>

<ConceptCard title="Near-Duplicate & Copyright Detection" icon="🧬" difficulty="advanced" :tags="['dedup', 'media', 'gpu']">
Meta originally built FAISS to detect duplicate images, spam, and audio fingerprints across billions of uploads by clustering perceptual embeddings on multi-GPU rigs.
</ConceptCard>

</div>

---

## 6. Production Pitfalls & Best Practices

1. **Cosine Similarity Requires L2 Normalization:** FAISS does not expose a `MetricCosine` flag. Always normalize both database vectors and query vectors to unit length (`norm = 1`), then use `IndexFlatIP` (Inner Product).
2. **Train IVF on Enough Representative Samples:** A good rule of thumb is **`30 * nlist` to `256 * nlist`** training vectors (for example, `nlist = 1024` needs `30,000+` vectors). Training on too few vectors or skewed data produces unbalanced clusters and poor recall.
3. **Avoid Expensive Rebuild Cycles on Deletes:** Standard IVF/PQ indexes do not reclaim space cleanly on random deletes. Wrap indexes with `IndexIDMap` for custom primary keys, filter out deleted IDs in your app layer, and rebuild fresh snapshots periodically on a background worker.
4. **Memory-Map Large Indexes (`IO_FLAG_MMAP`):** When a `.faiss` file is tens of gigabytes, memory-mapping lets multiple worker processes share OS page cache instead of duplicating RAM per worker.

---

## ✅ Checklist Before Moving On

- [ ] I understand that FAISS is an **in-memory C++/GPU library**, not a networked database server with REST APIs or metadata indexes.
- [ ] I know how `IndexFlatIP` (with L2 normalization), `IndexIVFFlat` (`nlist`/`nprobe`), `IndexIVFPQ` (compression), and `IndexHNSWFlat` trade off **RAM, speed, and recall**.
- [ ] I can use `faiss-node` in JavaScript to build, save, query, and hydrate vector results with an external metadata store.
- [ ] I know why IVF/PQ indexes require a **representative training phase** before adding vectors.

---

➡️ **Next:** [Level 4 — Caching](../04-caching/README.md)
