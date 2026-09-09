---
title: Ann Hnsw Index
related:
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
  - databases/faiss-vector-database
---

# 🔍 ANN & HNSW Index — Complete Guide

<DifficultyBadge level="intermediate" />

> Finding the nearest neighbor in a billion-point space — in milliseconds.

> [!NOTE]
> **Prerequisite:** This guide builds on vector embeddings.
> Read **[Vector Embeddings →](./vector-embeddings.md)** first if you haven't.

---

## The Problem — Why We Need Special Indexes

Imagine you have **10 million product vectors** stored in a database. A user searches for a product. The naive approach:

```text
For every stored vector (10,000,000):
  1. Compute distance to query vector
  2. Track the smallest distance

Return the closest one.
```

With 1536 dimensions per vector, that's **15 billion floating-point operations** per query. At ~1μs per op — that's **4+ hours per search**. Completely unusable.

```mermaid
graph LR
    subgraph Brute["😩 Brute Force (KNN)"]
        Q1[Query Vector] -->|compare to ALL| D1[(10M Vectors)]
        D1 -->|15B operations| R1[Result\n~4 hours]
    end

    subgraph Smart["⚡ ANN Index (HNSW)"]
        Q2[Query Vector] -->|smart graph traversal| D2[(10M Vectors)]
        D2 -->|~500 operations| R2[Result\n~1ms]
    end

    style Brute fill:#2e1a1a,stroke:#dc2626,color:#fff
    style Smart fill:#1a2e1a,stroke:#16a34a,color:#fff
```

**The solution:** Don't check every vector. Use a smart index that navigates directly to the answer.

---

## What is ANN — Approximate Nearest Neighbor?

**ANN (Approximate Nearest Neighbor)** is a family of algorithms that find vectors _close to_ the nearest neighbor — sacrificing a small amount of accuracy for **orders-of-magnitude speedup**.

```text
KNN  (Exact):   finds the 100% perfect closest vector  — slow
ANN  (Approx):  finds a ~98% close vector              — milliseconds
```

The trade-off is almost always worth it. In real-world semantic search, a 98%-accurate result is perceptually identical to 100% accurate.

### The Core Insight

Instead of scanning everything, ANN algorithms **pre-build a data structure** during indexing that allows skipping most of the data during query time.

```mermaid
flowchart LR
    subgraph Index ["📦 Index Build (done once)"]
        V[All Vectors] --> B[Build Smart\nData Structure]
        B --> I[Saved Index]
    end

    subgraph Query ["⚡ Query (real-time)"]
        Q[Query Vector] --> N[Navigate Index\nnot full scan]
        N --> R[Top-K Results]
    end

    I --> N

    style Index fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style Query fill:#1a2e1a,stroke:#16a34a,color:#fff
```

---

## ANN Algorithm Family

```mermaid
mindmap
  root((ANN Algorithms))
    Graph-Based
      HNSW
      NSG
      DiskANN
    Tree-Based
      KD-Tree
      Ball-Tree
      Annoy
    Hash-Based
      LSH
      Random Projections
    Quantization-Based
      IVF + PQ
      ScaNN
      FAISS
```

| Algorithm | Full Name                             | Approach                | Best For                           |
| --------- | ------------------------------------- | ----------------------- | ---------------------------------- |
| **HNSW**  | Hierarchical Navigable Small World    | Layered graph           | General purpose, high accuracy     |
| **IVF**   | Inverted File Index                   | Cluster + search        | Large datasets, memory-constrained |
| **LSH**   | Locality Sensitive Hashing            | Hash collisions         | Very fast, lower accuracy          |
| **Annoy** | Approximate Nearest Neighbors Oh Yeah | Random projection trees | Read-heavy, Spotify                |
| **FLAT**  | Flat (brute force)                    | Scan everything         | Tiny datasets, 100% accuracy       |
| **ScaNN** | Scalable Nearest Neighbors            | Quantization + reorder  | Google-scale, cutting edge         |

---

## Deep Dive — HNSW (The Gold Standard)

**HNSW (Hierarchical Navigable Small World)** is the most widely used ANN index. It powers Qdrant, Weaviate, Milvus, pgvector, and many others.

### The Intuition — Six Degrees of Separation

The algorithm is inspired by the **"small world" network theory** — the idea that any two people on Earth are connected by ~6 acquaintances. A graph where everyone has a few long-range connections + many local connections allows reaching any node very quickly.

HNSW applies this to vector space:

```mermaid
graph TB
    subgraph L2 ["Layer 2 — Long-range highway"]
        A2((A)) --- E2((E))
        E2 --- I2((I))
    end

    subgraph L1 ["Layer 1 — Medium connections"]
        A1((A)) --- C1((C))
        C1 --- E1((E))
        E1 --- G1((G))
        G1 --- I1((I))
    end

    subgraph L0 ["Layer 0 — All nodes, dense local graph"]
        A0((A)) --- B0((B))
        B0 --- C0((C))
        C0 --- D0((D))
        D0 --- E0((E))
        E0 --- F0((F))
        F0 --- G0((G))
        G0 --- H0((H))
        H0 --- I0((I))
        A0 --- C0
        C0 --- E0
        E0 --- G0
        G0 --- I0
    end

    L2 -->|"zoom in"| L1
    L1 -->|"zoom in"| L0

    style L2 fill:#1e1e3f,stroke:#7c3aed,color:#e2e8f0
    style L1 fill:#1a2a3a,stroke:#0ea5e9,color:#e2e8f0
    style L0 fill:#1a2e1a,stroke:#16a34a,color:#e2e8f0
```

### How HNSW Works — Step by Step

#### Phase 1: Building the Index

```mermaid
sequenceDiagram
    participant V as New Vector
    participant L2 as Layer 2 (top)
    participant L1 as Layer 1
    participant L0 as Layer 0 (bottom)

    V->>V: Randomly assign max layer\n(exponential probability)
    Note over V: e.g., assigned to Layer 1 and below

    V->>L2: Start entry point search
    L2-->>V: Navigate to nearest node
    V->>L1: Descend, find nearest neighbors
    L1-->>V: Return M closest nodes
    V->>L0: Descend, find nearest neighbors
    L0-->>V: Return M closest nodes

    V->>L1: Create edges to top-M neighbors
    V->>L0: Create edges to top-M neighbors
    Note over V,L0: ✅ Vector inserted with connections
```

#### Phase 2: Searching the Index

```mermaid
sequenceDiagram
    participant Q as Query Vector
    participant L2 as Layer 2 (fast highway)
    participant L1 as Layer 1
    participant L0 as Layer 0 (dense)
    participant R as Results

    Q->>L2: Enter at fixed entry point
    loop Greedy search
        L2->>L2: Check neighbors, move to closest
    end
    L2-->>Q: Best node found at L2

    Q->>L1: Descend with L2 best as entry
    loop Greedy search
        L1->>L1: Check neighbors, move to closer
    end
    L1-->>Q: Best node found at L1

    Q->>L0: Descend with L1 best as entry
    loop Greedy search with ef candidates
        L0->>L0: Explore ef neighbors, keep best K
    end
    L0-->>R: Return top-K results 🎯
```

### Key HNSW Parameters

```mermaid
graph LR
    subgraph Params ["⚙️ HNSW Parameters"]
        M["M\nMax connections\nper node\n(default: 16)"]
        EFC["ef_construction\nCandidate list size\nduring build\n(default: 200)"]
        EFS["ef_search\nCandidate list size\nduring query\n(default: 50)"]
    end

    M -->|"↑ = more edges\nbetter recall\nhigher memory"| T1[Trade-off]
    EFC -->|"↑ = better index\nslower build\nhigher quality"| T2[Trade-off]
    EFS -->|"↑ = better recall\nslower query"| T3[Trade-off]

    style Params fill:#1e1e3f,stroke:#7c3aed,color:#fff
```

| Parameter         | Default | Effect of Increasing               | Effect of Decreasing        |
| ----------------- | ------- | ---------------------------------- | --------------------------- |
| `M`               | 16      | Better recall, more memory         | Faster build, less memory   |
| `ef_construction` | 200     | Better index quality, slower build | Faster build, lower quality |
| `ef_search`       | 50      | Better recall, slower query        | Faster query, lower recall  |

---

## Deep Dive — IVF (Inverted File Index)

**IVF** clusters vectors into **Voronoi cells** (groups of nearby vectors), then at query time only searches the closest clusters.

```mermaid
graph TB
    subgraph Build ["🏗️ Build Phase — K-Means Clustering"]
        ALL[All Vectors] --> KM[K-Means\nnlists = 100 clusters]
        KM --> C1[(Cluster 1\n~1000 vectors)]
        KM --> C2[(Cluster 2\n~1000 vectors)]
        KM --> C3[(Cluster 3\n~1000 vectors)]
        KM --> CX[(Cluster N...)]
    end

    subgraph Query ["⚡ Query Phase"]
        Q[Query Vector] --> CENT[Find nearest\nnprobe=5 cluster centroids]
        CENT --> S1[Search Cluster 1]
        CENT --> S2[Search Cluster 2]
        CENT --> S5[Search 3 more...]
        S1 & S2 & S5 --> RESULT[Return Top-K]
    end

    style Build fill:#1e2a1a,stroke:#f97316,color:#fff
    style Query fill:#1a2e1a,stroke:#16a34a,color:#fff
```

### IVF Key Parameters

| Parameter | Meaning                                   | Rule of Thumb         |
| --------- | ----------------------------------------- | --------------------- |
| `nlists`  | Number of clusters (Voronoi cells)        | `sqrt(total_vectors)` |
| `nprobe`  | How many clusters to search at query time | 5–20% of nlists       |

```text
nprobe = 1    → Very fast, lower recall (~80%)
nprobe = 10   → Balanced (~95% recall)
nprobe = nlists → Full scan (= exact KNN)
```

---

## IVF vs HNSW vs FLAT — When to Use Which

```mermaid
flowchart TD
    START{How many\nvectors?}

    START -->|"< 100K"| FLAT["✅ FLAT\n(Brute Force)\nExact, fast enough"]

    START -->|"100K – 50M"| MEM{Memory\nconstraint?}
    MEM -->|"Plenty of RAM"| HNSW["✅ HNSW\nBest recall + speed\nHigh memory usage"]
    MEM -->|"Limited RAM"| IVF["✅ IVF + PQ\nGood recall\nLower memory"]

    START -->|"> 50M"| DISK{On disk?}
    DISK -->|"Yes"| DISKANN["✅ DiskANN\nBillion scale\non-disk index"]
    DISK -->|"No"| MILVUS["✅ IVF + PQ\nor ScaNN\n(quantized)"]

    style HNSW fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style FLAT fill:#1a2e1a,stroke:#16a34a,color:#fff
    style IVF fill:#1e2a1a,stroke:#f97316,color:#fff
    style DISKANN fill:#2e1a2e,stroke:#ec4899,color:#fff
    style MILVUS fill:#1a2a2e,stroke:#0ea5e9,color:#fff
```

### Side-by-Side Comparison

| Dimension             | FLAT     | IVF           | HNSW             |
| --------------------- | -------- | ------------- | ---------------- |
| **Recall accuracy**   | 100%     | ~90–98%       | ~95–99%          |
| **Query speed**       | 🐢 Slow  | ⚡ Fast       | ⚡⚡ Fastest     |
| **Build time**        | Instant  | Medium        | Slow             |
| **Memory usage**      | Low      | Medium        | High             |
| **Supports updates**  | ✅ Easy  | ⚠️ Rebuild    | ✅ Good          |
| **Best dataset size** | < 100K   | 1M–100M       | 100K–50M         |
| **Used by**           | Test/dev | FAISS, Milvus | Qdrant, Weaviate |

---

## Recall vs Speed Trade-off Curve

```mermaid
xychart-beta
    title "Recall vs Query Speed (requests/sec)"
    x-axis ["FLAT", "IVF nprobe=1", "IVF nprobe=10", "HNSW ef=50", "HNSW ef=200"]
    y-axis "Recall (%)" 70 --> 100
    bar [100, 80, 95, 97, 99]
```

```mermaid
xychart-beta
    title "Speed (QPS — higher is better)"
    x-axis ["FLAT", "IVF nprobe=1", "IVF nprobe=10", "HNSW ef=50", "HNSW ef=200"]
    y-axis "Queries per Second" 0 --> 5000
    bar [50, 4800, 1500, 3200, 800]
```

---

## 💻 Code Examples

### HNSW with Qdrant (JavaScript)

```javascript
// npm install @qdrant/js-client-rest
import { QdrantClient } from "@qdrant/js-client-rest";

const client = new QdrantClient({ host: "localhost", port: 6333 });

// ── Create collection with HNSW config ─────────────────
await client.createCollection("products", {
  vectors: {
    size: 1536, // must match embedding model output
    distance: "Cosine", // or "Euclid", "Dot"
  },
  hnsw_config: {
    m: 16, // connections per node (default: 16)
    ef_construct: 200, // build-time candidate list (default: 100)
    full_scan_threshold: 10_000, // switch to brute-force below this
  },
});

// ── Insert vectors ──────────────────────────────────────
await client.upsert("products", {
  points: [
    {
      id: 1,
      vector: [0.21, 0.87, 0.43 /* ...1536 floats */],
      payload: { name: "Waterproof Hiking Boot", price: 129 },
    },
    {
      id: 2,
      vector: [0.22, 0.85, 0.44 /* ...1536 floats */],
      payload: { name: "Trail Running Shoe", price: 99 },
    },
  ],
});

// ── Search using ANN (HNSW) ─────────────────────────────
const results = await client.search("products", {
  vector: [0.2, 0.88, 0.42 /* ...query vector */],
  limit: 5,
  params: {
    hnsw_ef: 128, // runtime ef — higher = better recall, slower
  },
  with_payload: true,
});

results.forEach((r) => {
  console.log(`${r.payload.name} — score: ${r.score.toFixed(4)}`);
});
// Trail Running Shoe   — score: 0.9991
// Waterproof Hiking Boot — score: 0.9876
```

### HNSW with pgvector (SQL + Node.js)

```javascript
// npm install pg
import pg from "pg";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// ── Enable extension & create table ────────────────────
await pool.query(`CREATE EXTENSION IF NOT EXISTS vector`);

await pool.query(`
  CREATE TABLE IF NOT EXISTS documents (
    id     SERIAL PRIMARY KEY,
    content TEXT,
    embedding vector(1536)
  )
`);

// ── Create HNSW index ───────────────────────────────────
await pool.query(`
  CREATE INDEX ON documents
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200)
`);

// ── Insert a document with its embedding ────────────────
const vec = await embed("Our 30-day return policy applies to all items.");

await pool.query(`INSERT INTO documents (content, embedding) VALUES ($1, $2)`, [
  "Our 30-day return policy applies to all items.",
  JSON.stringify(vec),
]);

// ── ANN search — finds semantically closest rows ────────
const queryVec = await embed("How long can I return something?");

const { rows } = await pool.query(
  `SELECT content,
          1 - (embedding <=> $1::vector) AS similarity
   FROM documents
   ORDER BY embedding <=> $1::vector
   LIMIT 5`,
  [JSON.stringify(queryVec)]
);

rows.forEach((r) => console.log(r.content, "→", r.similarity.toFixed(4)));
// "Our 30-day return policy..." → 0.9712
```

### IVF with FAISS (Python — for reference)

> [!TIP]
> Want to see how FAISS fits into production architectures and how it uses GPU acceleration?
> Read the full **[FAISS Vector Library guide →](./faiss-vector-database.md)**

```python
# pip install faiss-cpu numpy
import faiss
import numpy as np

d = 128          # vector dimensions
n = 1_000_000    # number of vectors

# ── Generate random vectors ─────────────────────────────
vectors = np.random.random((n, d)).astype("float32")
faiss.normalize_L2(vectors)  # normalize for cosine similarity

# ── Build IVF + Product Quantization index ──────────────
nlist = 1000      # number of Voronoi clusters
quantizer = faiss.IndexFlatL2(d)
index = faiss.IndexIVFFlat(quantizer, d, nlist)

index.train(vectors)   # clustering phase (done once)
index.add(vectors)     # insert all vectors

# ── Query ───────────────────────────────────────────────
index.nprobe = 10      # search 10 clusters (tune for recall vs speed)
query = np.random.random((1, d)).astype("float32")
faiss.normalize_L2(query)

distances, indices = index.search(query, k=5)
print("Top 5 nearest IDs:", indices[0])
print("Distances:", distances[0])
```

---

## 🔬 Real-World Example — Tuning HNSW for Production

### Scenario

You're building a semantic search for a legal document archive. 5 million documents, 1536-dim embeddings. Requirements: **< 50ms query latency** and **> 98% recall**.

```mermaid
sequenceDiagram
    participant E as Engineer
    participant B as Benchmark Tool
    participant H as HNSW Index

    E->>H: Try M=8, ef_construct=100, ef_search=50
    H-->>B: Recall=91%, Latency=8ms ❌ recall too low

    E->>H: Increase M=16, ef_construct=200
    H-->>B: Recall=97%, Latency=15ms ❌ still slightly low

    E->>H: Increase ef_search=128
    H-->>B: Recall=99%, Latency=28ms ✅ both targets met!

    Note over E,H: Final config: M=16, ef_construct=200, ef_search=128
```

```javascript
// Production-tuned HNSW config for Qdrant
const collectionConfig = {
  vectors: { size: 1536, distance: "Cosine" },
  hnsw_config: {
    m: 16, // ✅ balanced memory vs recall
    ef_construct: 200, // ✅ high-quality index build
    on_disk: false, // keep in RAM for speed
  },
  optimizers_config: {
    memmap_threshold: 20_000, // switch to mmap above this segment size
  },
};

// ── Runtime search params (tune per query type) ─────────
const searchConfig = {
  params: {
    hnsw_ef: 128, // ✅ > default 50 for better recall
    exact: false, // use ANN (set true for FLAT / exact)
  },
  limit: 10,
};
```

---

## 🧮 HNSW Memory Estimation

```text
Memory (bytes) ≈  n × (d × 4 + M × 2 × 8)

Where:
  n  = number of vectors
  d  = vector dimensions
  M  = connections per node

Example: 1M vectors, 1536 dims, M=16
  = 1,000,000 × (1536 × 4 + 16 × 2 × 8)
  = 1,000,000 × (6144 + 256)
  = 1,000,000 × 6400
  = 6.4 GB RAM
```

| Scale   | Vectors | Dims | M   | Est. RAM                         |
| ------- | ------- | ---- | --- | -------------------------------- |
| Small   | 100K    | 384  | 16  | ~230 MB                          |
| Medium  | 1M      | 1536 | 16  | ~6.4 GB                          |
| Large   | 10M     | 1536 | 16  | ~64 GB                           |
| X-Large | 100M+   | 1536 | 16  | > 640 GB → use IVF+PQ or DiskANN |

---

## Product Quantization (PQ) — Compressing Vectors

When memory is tight, **Product Quantization** compresses each vector from 32-bit floats to a much smaller code.

```mermaid
graph LR
    subgraph Before ["Before PQ"]
        V1["[0.21, 0.87, 0.43, 0.11, ...×1536]\n= 6144 bytes per vector"]
    end

    subgraph PQ ["Product Quantization"]
        S["Split into 8 sub-vectors"] --> C["Each sub-vector\n→ 1-byte code\n(256 centroids)"]
    end

    subgraph After ["After PQ"]
        V2["[42, 17, 8, 201, 3, 99, 55, 128]\n= 8 bytes per vector 🎉 (768x compression!)"]
    end

    Before --> PQ --> After
```

**Typical IVF + PQ setup:**

```python
# FAISS: IVF with Product Quantization
m_pq = 8       # number of sub-vectors (d must be divisible by m)
nbits = 8      # bits per sub-vector code (256 centroids)

index = faiss.IndexIVFPQ(quantizer, d, nlist, m_pq, nbits)
# Result: 768x memory reduction, ~5% recall drop
```

---

## 📊 ANN Benchmarks Reference

Performance measured on the standard **ANN Benchmarks** dataset (glove-100-angular):

| Algorithm           | Recall@10 | QPS    | Memory |
| ------------------- | --------- | ------ | ------ |
| **HNSW**            | 99.3%     | 15,000 | High   |
| **IVF (nprobe=50)** | 97.1%     | 8,500  | Medium |
| **Annoy (n=1000)**  | 94.5%     | 3,200  | Low    |
| **LSH**             | 88.3%     | 12,000 | Low    |
| **FLAT**            | 100%      | 850    | Low    |

> Source: [ann-benchmarks.com](http://ann-benchmarks.com) — the gold standard for ANN evaluation.

---

## ✅ Checklist Before Moving On

- [ ] I understand why brute-force KNN is unusable at scale
- [ ] I can explain what ANN means and the accuracy trade-off
- [ ] I understand how HNSW layers enable fast graph traversal
- [ ] I know what M, ef_construction, and ef_search control
- [ ] I understand when to use FLAT vs IVF vs HNSW
- [ ] I can estimate HNSW memory usage for a given dataset
- [ ] I know what Product Quantization does and when to use it

---

## 📚 Further Reading

- [HNSW Paper (Malkov & Yashunin, 2018)](https://arxiv.org/abs/1603.09320) — Original research paper
- [ANN Benchmarks](http://ann-benchmarks.com) — Performance comparison of all algorithms
- [Qdrant HNSW Docs](https://qdrant.tech/documentation/concepts/indexing/) — Production HNSW config guide
- [pgvector HNSW Guide](https://github.com/pgvector/pgvector#hnsw) — SQL + HNSW integration
- [FAISS Wiki](https://github.com/facebookresearch/faiss/wiki) — Facebook's production ANN library

---

➡️ **Next:** [RAG Pattern →](./rag-pattern.md) — then [Vector Databases →](./vector-databases.md)
