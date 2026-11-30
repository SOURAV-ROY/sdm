---
title: Vector Search
related:
  - databases/vector-embeddings
  - databases/similarity-metrics
  - databases/ann-hnsw-index
  - databases/rag-pattern
  - databases/vector-databases
  - databases/faiss-vector-database
---

<script setup>
const vectorSearchPlaygroundCode = `// Interactive Hybrid Vector Search Simulator
// Demonstrates: 1) Dense vs. Sparse (BM25) vs. Hybrid RRF
//               2) Vocabulary Mismatch (Zero-keyword semantic hit)
//               3) Metadata Post-Filtering Bug vs. Pre-Filtering
// Click "Run" to execute the full retrieval engine in your browser!

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
}

class MiniBM25 {
  constructor(docs, { k1 = 1.5, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.docs = docs.map((d) => {
      const tokens = tokenize(d.title + " " + d.text);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      return { id: d.id, length: tokens.length, tf };
    });
    this.N = this.docs.length;
    this.avgdl =
      this.docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, this.N);

    this.df = new Map();
    for (const d of this.docs) {
      for (const term of d.tf.keys()) {
        this.df.set(term, (this.df.get(term) || 0) + 1);
      }
    }
  }

  search(queryText, eligibleIds = null) {
    const qTerms = [...new Set(tokenize(queryText))];
    const scores = [];

    for (const doc of this.docs) {
      if (eligibleIds && !eligibleIds.has(doc.id)) continue;
      let total = 0;
      for (const term of qTerms) {
        const df = this.df.get(term) || 0;
        if (df === 0) continue;
        const tf = doc.tf.get(term) || 0;
        if (tf === 0) continue;
        const idf = Math.log(1 + (this.N - df + 0.5) / (df + 0.5));
        const num = tf * (this.k1 + 1);
        const den =
          tf + this.k1 * (1 - this.b + this.b * (doc.length / this.avgdl));
        total += idf * (num / den);
      }
      if (total > 0) scores.push({ id: doc.id, score: Number(total.toFixed(3)) });
    }
    return scores.sort((a, b) => b.score - a.score);
  }
}

function reciprocalRankFusion(rankedLists, { k = 60, weights = null } = {}) {
  const fused = new Map();
  rankedLists.forEach((list, listIdx) => {
    const w = weights ? (weights[listIdx] ?? 1) : 1;
    list.forEach((item, rankIdx) => {
      const prev = fused.get(item.id) || 0;
      fused.set(item.id, prev + w / (k + rankIdx + 1));
    });
  });
  return [...fused.entries()]
    .map(([id, rrfScore]) => ({ id, rrfScore: Number(rrfScore.toFixed(5)) }))
    .sort((a, b) => b.rrfScore - a.rrfScore);
}

// 4D topic space: [networking/proxy, databases/vector, security/auth, error-codes]
const corpus = [
  {
    id: "doc-1",
    title: "Nginx ERR-502 Upstream Runbook",
    category: "infra",
    active: true,
    text: "Diagnose ERR-502 gateway errors when upstream worker sockets fail behind Nginx.",
    vec: [0.80, 0.08, 0.10, 0.94],
  },
  {
    id: "doc-2",
    title: "HTTP Load Balancing & Ingress Guide",
    category: "infra",
    active: true,
    text: "Configure ingress health checks, connection draining, and TLS termination pools.",
    vec: [0.98, 0.05, 0.10, 0.42],
  },
  {
    id: "doc-3",
    title: "HTTP Error Code Reference (500-504)",
    category: "infra",
    active: true,
    text: "Quick lookup table for ERR-500, ERR-502, ERR-503, and ERR-504 status codes.",
    vec: [0.35, 0.05, 0.10, 0.96],
  },
  {
    id: "doc-4",
    title: "PostgreSQL pgvector HNSW Tuning",
    category: "databases",
    active: true,
    text: "Optimize vector index recall and latency with m and ef_search settings.",
    vec: [0.10, 0.94, 0.08, 0.10],
  },
  {
    id: "doc-5",
    title: "Legacy Cache-Aside Draft (Archived)",
    category: "databases",
    active: false,
    text: "Deprecated note on storing database query rows inside local memory.",
    vec: [0.16, 0.99, 0.05, 0.06],
  },
  {
    id: "doc-6",
    title: "Database Sharding & Partition Keys",
    category: "databases",
    active: true,
    text: "Distribute relational tables horizontally across database nodes using hash keys.",
    vec: [0.12, 0.88, 0.10, 0.06],
  },
];

const byId = new Map(corpus.map((d) => [d.id, d]));
const bm25 = new MiniBM25(corpus);

function denseSearch(queryVec, { topK = 6, eligibleIds = null } = {}) {
  return corpus
    .filter((d) => !eligibleIds || eligibleIds.has(d.id))
    .map((d) => ({
      id: d.id,
      score: Number(cosineSimilarity(queryVec, d.vec).toFixed(4)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// 1. Hybrid Search Advantage
const q1Text = "reverse proxy ERR-502 failure";
const q1Vec = [0.96, 0.06, 0.10, 0.48];
const dense1 = denseSearch(q1Vec, { topK: 4 });
const sparse1 = bm25.search(q1Text).slice(0, 4);
const hybrid1 = reciprocalRankFusion([dense1, sparse1], { k: 60 }).slice(0, 3);

log("=== 1. Hybrid Search (Query: 'reverse proxy ERR-502 failure') ===");
log("Dense-Only #1:", dense1[0].id, "(cos=" + dense1[0].score + ") ->", byId.get(dense1[0].id).title);
log("Sparse BM25 #1:", sparse1[0].id, "(bm25=" + sparse1[0].score + ") ->", byId.get(sparse1[0].id).title);
log("Hybrid RRF Top 3:");
hybrid1.forEach((r, i) => log("  #" + (i + 1), r.id, "rrf=" + r.rrfScore, "->", byId.get(r.id).title));

// 2. Vocabulary Mismatch (Zero keyword overlap)
const q2Text = "speed up semantic ANN retrieval";
const q2Vec = [0.12, 0.95, 0.08, 0.08];
log("\\n=== 2. Semantic Match ('speed up semantic ANN retrieval') ===");
log("Sparse BM25 hits:", bm25.search(q2Text).length, "matches (missed every synonym!)");
log("Dense #1:", denseSearch(q2Vec, { topK: 1 }).map((r) => r.id + " (cos=" + r.score + ") -> " + byId.get(r.id).title)[0]);

// 3. Post-Filtering Starvation vs. Pre-Filtering
const isValidDatabaseDoc = (d) => d.category === "databases" && d.active === true;
const q3Vec = [0.16, 0.99, 0.05, 0.06];
const unfilteredTop2 = denseSearch(q3Vec, { topK: 2 });
const postFiltered = unfilteredTop2.filter((r) => isValidDatabaseDoc(byId.get(r.id)));
const eligibleIds = new Set(corpus.filter(isValidDatabaseDoc).map((d) => d.id));
const preFiltered = denseSearch(q3Vec, { topK: 2, eligibleIds });

log("\\n=== 3. Metadata Filtering (topK = 2, category='databases' & active=true) ===");
log("Unfiltered Top 2:", unfilteredTop2.map((r) => r.id + " (active=" + byId.get(r.id).active + ")"));
log("Post-Filter returned ONLY", postFiltered.length + "/2 hits:", postFiltered.map((r) => r.id));
log("Pre-Filter  returned ALL", preFiltered.length + "/2 hits:", preFiltered.map((r) => r.id + " -> " + byId.get(r.id).title));`;
</script>

# 🔍 Vector Search Deep Dive

<DifficultyBadge level="intermediate" />

> How modern search engines unify semantic meaning, exact keyword precision, metadata filtering, and multi-stage reranking to surface the right answer in milliseconds.

::: info Prerequisites
This guide builds on **[Vector Embeddings →](./vector-embeddings.md)** (how data becomes numbers), **[Similarity Metrics →](./similarity-metrics.md)** (how closeness is measured), and **[ANN & HNSW Index →](./ann-hnsw-index.md)** (how billion-scale indexes stay sub-10ms).
:::

When engineers hear "vector search", they often picture a simple lookup: embed a query, find the 5 closest vectors, and return them. In real production systems, naive single-vector search breaks quickly — it struggles with part numbers, error codes (`ERR-502`), strict tenant filters, and subtle negations.

Modern production vector search is not a single algorithm — it is a **multi-stage retrieval pipeline** combining **Dense Semantic Vectors**, **Sparse Lexical/Neural Vectors (BM25 / SPLADE)**, **Bitset-Guided Metadata Filtering**, **Reciprocal Rank Fusion (RRF)**, and **Cross-Encoder Reranking**.

::: tip TL;DR — The Modern Vector Search Playbook

- **Dense Search:** Compares compact semantic vectors (`384`–`3072` floats) to match _intent and synonyms_ even with zero shared words.
- **Sparse Search (BM25 & SPLADE):** Operates over vocabulary-sized vectors (`30k–100k+` dims, mostly zeros) to nail _exact tokens, SKUs, names, and error codes_.
- **Hybrid Search + RRF:** Runs Dense and Sparse in parallel and merges their ranked lists using **Reciprocal Rank Fusion** without messy score calibration.
- **Production Pipeline:** Apply **single-stage metadata pre-filtering** during HNSW traversal to prevent empty results, then pass Top-50 candidates to a **Cross-Encoder Reranker** for Top-5 precision.
  :::

---

## 1. Why One Search Paradigm Fails Alone

Every real-world search bar receives two opposite kinds of queries:

1. **Conceptual / Intent Queries** — _"Why does my React dashboard freeze when scrolling large lists?"_
   - A traditional keyword engine (**BM25**) searches for exact words (`"React"`, `"freeze"`, `"scrolling"`). If the best engineering post is titled _"Virtualizing 100k DOM Rows in Concurrent UI"_, keyword search misses it completely (**Vocabulary Mismatch**).
2. **Identifier / Precision Queries** — _"How to resolve ERR-502 on nginx-ingress v1.11"_
   - A dense embedding model maps `"ERR-502"` into the general neighborhood of `"HTTP gateway error"`. It might rank an article about `ERR-504` or `ERR-404` above the exact `ERR-502` runbook (**Exact Identifier Blindness**).

### End-to-End Production Vector Search Pipeline

Production search systems solve both failure modes by running lexical and semantic retrieval together inside a single filtered pipeline:

```mermaid
flowchart LR
    Q["User Query + Filters<br/>(tenant_id, in_stock)"] --> PARSE["Query Analyzer<br/>(Normalize + Extract Filters)"]
    PARSE --> DE["Dense Embedder<br/>(Bi-Encoder Vector)"]
    PARSE --> SE["Sparse Encoder<br/>(BM25 / SPLADE Tokens)"]

    DE --> HNSW["Filtered HNSW Index<br/>(Semantic Top-50)"]
    SE --> INV["Filtered Inverted Index<br/>(Lexical Top-50)"]

    HNSW --> RRF["Reciprocal Rank Fusion<br/>(Merge & Deduplicate)"]
    INV --> RRF

    RRF --> RR["Cross-Encoder Reranker<br/>(Joint Attention Top-5)"]
    RR --> HYD["Hydrate Payloads<br/>(Title, Snippet, URL)"]
```

---

## 2. The 4 Vector Search Paradigms

### 2.1 Dense Vector Search (Semantic / Bi-Encoder)

**Dense Vector Search** encodes an entire passage or query into a fixed-length array of non-zero floating-point numbers (typically `384`, `768`, `1536`, or `3072` dimensions) using a neural encoder such as `text-embedding-3-small`, `BGE`, or `E5`.

Because documents and queries are embedded **independently** using two passes of the encoder (a **Bi-Encoder** architecture), document vectors can be computed offline once, indexed in RAM/disk, and compared against a runtime query vector using Cosine Similarity or Dot Product.

- **Strengths:** Understands paraphrasing, multilingual intent (_"cheap flights"_ matches _"budget airfare"_), and conceptual similarity with zero shared words.
- **Weaknesses:** Compresses an entire paragraph into one fixed vector (an _information bottleneck_), diluting exact codes, rare proper nouns, and Boolean negations (_"without Docker"_).

> [!TIP]
> **Asymmetric Query vs. Passage Search:** A 5-word search query is structurally very different from a 300-word answer. Modern open-weights retrievers (`intfloat/e5-*`, `BAAI/bge-*`, `nomic-embed`) are trained asymmetrically and require prefixes such as `"query: ..."` at search time and `"passage: ..."` during indexing — omitting them can quietly drop retrieval recall by 5–10%.

```mermaid
flowchart LR
    Q["Query: 'Smartphone for night photos'"] --> ENC["Bi-Encoder Model<br/>(e.g., E5 / OpenAI)"]
    ENC --> V["Dense Vector<br/>[0.21, -0.84, 0.43, ... x1536]"]
    V --> DB[("HNSW Vector Index")]
    DB -->|"Nearest Angle (Cosine)"| R["Match: 'Pixel Pro Low-Light Camera'<br/>(Zero shared keywords)"]
```

---

### 2.2 Sparse Vector Search (BM25 & Neural Sparse / SPLADE)

Before neural embeddings, search engines (Elasticsearch, OpenSearch, Apache Lucene) represented documents as **Sparse Vectors** in a vocabulary-sized space (`30,000` to `10,000,000+` dimensions — one axis per token). Almost every coordinate is `0`, except for the handful of terms present in the text.

#### Classic Lexical Sparse: BM25

**BM25 (Best Matching 25)** improves on raw word counting (TF-IDF) with two crucial production properties:

<MathFormula
  latex="BM25(Q, D) = \sum_{t \in Q} IDF(t) \cdot \frac{f(t, D) \cdot (k_1 + 1)}{f(t, D) + k_1 \cdot (1 - b + b \cdot |D| / avgdl)}"
  display
  tooltip="BM25 rewards rare query terms (IDF) while saturating repeated occurrences (k1) and normalizing for document length (b)."
/>

1. **Term Frequency Saturation (`k1 ≈ 1.2–1.5`):** Mentioning `"nginx"` 3 times boosts relevance; repeating `"nginx"` 50 times gives diminishing returns (defeating keyword stuffing).
2. **Length Normalization (`b ≈ 0.75`):** A 40-word snippet mentioning `"ERR-502"` twice outranks a 5,000-word log dump mentioning `"ERR-502"` twice (`|D| / avgdl` penalizes verbose bloat).
3. **Inverse Document Frequency (`IDF`):** Rare tokens like `"err-502"` or `"pgvector"` carry huge weight; common words like `"system"` or `"error"` contribute very little.

#### Modern Neural Sparse: SPLADE

**SPLADE (Sparse Lexical and Expansion Model)** bridges the gap between BM25 and dense models. A Transformer encoder predicts non-zero weights over the entire BERT vocabulary (`~30,522` tokens), simultaneously **re-weighting important words** and **expanding synonyms** into the sparse vector:

- Input text: `"MacBook battery drains fast"`
- SPLADE sparse vector: `{ "macbook": 2.41, "apple": 1.32, "laptop": 1.18, "battery": 2.65, "power": 0.94, "drain": 2.12, ... }`

Because the output is still a sparse dictionary of `{ token_id: weight }`, it is stored inside a standard **Inverted Index** (Qdrant sparse vectors, Vespa, Elasticsearch ELSER) with exact keyword speed _and_ learned synonym expansion!

```mermaid
flowchart LR
    Q["Query: 'Apple M3 laptop'"] --> LEX["BM25 / SPLADE Encoder"]
    LEX --> SV["Sparse Vector<br/>{ apple: 1.9, m3: 2.8, laptop: 1.4, macbook: 0.9 }"]
    SV --> INV[("Inverted Index<br/>(Posting Lists)")]
    INV -->|"Dot Product on Shared Terms"| HIT["Exact Match: 'Apple MacBook Pro M3'"]
```

---

### 2.3 Hybrid Search & Score Fusion (RRF vs. Linear Combination)

**Hybrid Search** runs a Dense search and a Sparse search concurrently on every query, then fuses both candidate lists into a single unified ranking.

**Why you cannot simply add raw scores:** Dense Cosine Similarity sits neatly inside `[-1, 1]` (often clustered tightly between `0.72` and `0.88`), whereas BM25 scores are unbounded (`0` to `40+`). Adding `0.85 + 24.3` lets BM25 dominate blindly on every query!

Production systems merge rankings using one of two proven fusion strategies:

#### Option A: Reciprocal Rank Fusion (RRF) — Zero Calibration Required

RRF ignores raw scores completely and merges results strictly by each document's **rank position** (`1, 2, 3, ...`):

<MathFormula
  latex="RRF(d) = \sum_{r} \frac{w_r}{k + rank_r(d)}"
  display
  tooltip="Reciprocal Rank Fusion sums w / (k + rank) across retrievers; default smoothing constant k = 60."
/>

Here `k` is a smoothing constant (standard default: `k = 60`). Why `k = 60`? It prevents a document ranked `#1` in only one retriever from dominating a document ranked `#2` and `#3` across **both** retrievers:

| Document                            | Dense Rank | Sparse Rank | RRF Math (`k = 60, w = 1`)        | Final Hybrid Score |
| :---------------------------------- | :--------: | :---------: | :-------------------------------- | :----------------: |
| **Doc A** _(Nginx ERR-502 Runbook)_ |    `#2`    |    `#1`     | `1/62 + 1/61 = 0.01613 + 0.01639` | **`0.03252` (#1)** |
| **Doc B** _(HTTP Error Table)_      |    `#5`    |    `#2`     | `1/65 + 1/62 = 0.01538 + 0.01613` | **`0.03151` (#2)** |
| **Doc C** _(General Proxy Guide)_   |    `#1`    |  _Absent_   | `1/61 + 0 = 0.01639`              | **`0.01639` (#3)** |

#### Option B: Normalized Convex Combination (`α`-Weighted)

When your domain strongly favors semantics (`α = 0.75`) or exact terms (`α = 0.25`), normalize both score distributions into `[0, 1]` (via **Min-Max** or **Distribution-Based Score Fusion / DBSF** using mean `± 3σ`) and compute:

<MathFormula
  latex="Score(d) = \alpha \cdot S_d(d) + (1 - \alpha) \cdot S_s(d)"
  display
  tooltip="Convex linear combination weights normalized dense score S_d and normalized sparse score S_s using alpha in [0, 1]."
/>

```mermaid
flowchart TD
    Q["User Query:<br/>'reverse proxy ERR-502 failure'"] --> D["Dense Search<br/>(Semantic Meaning)"]
    Q --> S["Sparse Search<br/>(Exact BM25 / SPLADE)"]

    D --> R1["Dense Top-K<br/>1. General Proxy Guide<br/>2. Nginx ERR-502 Runbook"]
    S --> R2["Sparse Top-K<br/>1. Nginx ERR-502 Runbook<br/>2. HTTP Error Table"]

    R1 --> FUSE{"Reciprocal Rank Fusion<br/>sum(w / (60 + rank))"}
    R2 --> FUSE

    FUSE --> OUT["Merged Top-K<br/>1. Nginx ERR-502 Runbook<br/>2. HTTP Error Table<br/>3. General Proxy Guide"]
```

---

### 2.4 Multi-Modal & Multi-Vector Search (CLIP & ColBERT)

Standard dense search creates **one vector per item**. Two important extensions break past that limitation:

#### 1. Multi-Modal Vector Search (CLIP / SigLIP / ImageBind)

Contrastive models train an image encoder and a text encoder together so matching pairs land at nearly identical coordinates in a **shared vector space**:

- **Text-to-Image:** Embed `"minimalist oak dining chair"` -> retrieve product photos visually matching that description without relying on alt-text tags.
- **Image-to-Image:** Embed a shopper's uploaded photo -> find visually matching catalog inventory.
- **Audio / Video Search:** Embed speech transcripts or video frames into a unified searchable index.

#### 2. Multi-Vector / Late Interaction Search (ColBERT)

Compressing a 400-word technical manual into a single vector loses fine-grained details. **ColBERT (Contextualized Late Interaction over BERT)** keeps **one compact `128`-d vector per token** instead of pooling everything into one vector.

At query time, ColBERT computes **MaxSim**: for every query token, find its highest cosine similarity against _any_ token in the candidate document, then sum those best matches:

<MathFormula
  latex="MaxSim(Q, D) = \sum_{i \in Q} max_j (q_i \cdot d_j)"
  display
  tooltip="ColBERT late interaction sums the maximum dot-product similarity across document tokens j for every query token i."
/>

- **Payoff:** Dramatically higher accuracy on complex multi-clause queries than single-vector Bi-Encoders, while remaining much faster than a Cross-Encoder because document token vectors are precomputed.
- **Cost:** Storing 200 token vectors per chunk increases RAM/disk footprint ~10x–30x (often mitigated via 2-bit / 4-bit residual compression).

```mermaid
flowchart LR
    subgraph MM ["Multi-Modal Shared Space (CLIP)"]
        T["Text: 'Red running shoe'"] --> TE["Text Encoder"]
        I["Image: Product Photo"] --> IE["Image Encoder"]
        TE --> SP["Shared Unit Sphere<br/>cosine(T, I) ≈ 0.91"]
        IE --> SP
    end

    subgraph CB ["Multi-Vector Late Interaction (ColBERT)"]
        QT["Query Tokens<br/>q1, q2, q3"] --> MX["MaxSim<br/>Sum of best token matches"]
        DT["Document Tokens<br/>d1, d2 ... d250"] --> MX
    end
```

---

## 3. Inside the Engine: Retrieval, Filtering & Reranking

Finding great candidates at 100M-vector scale requires solving three systems engineering bottlenecks: **index complexity**, **metadata filtering**, and **precision reranking**.

### 3.1 Exact k-NN vs. Approximate Nearest Neighbors (ANN)

| Dimension           | Exact k-NN (`FLAT`)                                        | Approximate Nearest Neighbors (`ANN`)                                  |
| :------------------ | :--------------------------------------------------------- | :--------------------------------------------------------------------- |
| **Algorithm**       | Exhaustive linear scan across every vector                 | Graph traversal (**HNSW**), Voronoi clusters (**IVF**), or **DiskANN** |
| **Time Complexity** | `O(N · d)` — degrades linearly with corpus size            | `O(log N)` — sub-10ms even at 100M+ vectors                            |
| **Recall**          | `100%` guaranteed true nearest neighbors                   | Tunable `95%–99.5%` recall via `ef_search` / `nprobe`                  |
| **Rule of Thumb**   | Use below **`50k–100k` vectors** or as a filtered fallback | Required above **`100k` vectors** for real-time SLAs                   |

> [!NOTE]
> Want to tune HNSW `M`, `ef_construction`, and `ef_search` or compress 1B vectors with Product Quantization? See **[ANN & HNSW Index →](./ann-hnsw-index.md)** and **[FAISS Vector Library →](./faiss-vector-database.md)**.

---

### 3.2 Metadata Filtering: Pre-Filter vs. Post-Filter vs. Single-Stage

Almost no production vector query searches the entire database globally. Users filter by `tenant_id`, `in_stock = true`, `price < 100`, `language = "en"`, or `allowed_roles`. **How** your engine combines that filter with ANN search makes or breaks correctness:

1. **Post-Filtering (The Silent Bug):** Run ANN search for `topK = 10` _first_, then discard items failing the filter.
   - **Failure mode:** If only `2%` of vectors match `tenant_id = "acme"`, the Top-10 global hits likely contain **zero** Acme documents — returning `0` results even though 20,000 valid Acme documents exist!
2. **Naive Pre-Filtering:** Apply the SQL/metadata filter first, then brute-force scan matching vectors (or search a raw HNSW graph skipping disallowed nodes).
   - **Trade-off:** Exact and fast when filters are _very tight_ (e.g., `500` matching vectors -> brute-force takes `<1ms`), but slow if `80%` of 10M vectors match, and naive node-skipping on HNSW can strand the traversal in disconnected graph islands!
3. **Single-Stage Bitset-Guided Filtered HNSW (Production Standard):** Used by **Qdrant**, **Milvus**, **Weaviate**, and **pgvector (`iterative_scan`)**:
   - Evaluates the metadata inverted/bitmap index first into a compressed **Roaring Bitset** of valid IDs.
   - If selectivity is extreme (`< 1–2%` pass), the planner automatically falls back to an exact SIMD flat scan over those few IDs.
   - Otherwise, it traverses the **HNSW graph** while checking bitset membership and dynamically expanding candidate hops (`ACORN` / extra graph links / iterative scan) so recall stays above `98%` and `topK` is always filled.

```mermaid
flowchart TD
    Q["Query + Filter: tenant='acme' (2% of corpus), k=5"] --> MODE{"Filtering Strategy?"}

    MODE -->|"Post-Filter"| PF1["1. HNSW returns global Top-5<br/>(All belong to bigger tenants)"]
    PF1 --> PF2["2. Drop non-'acme' docs<br/>Result: 0 of 5 returned!"]

    MODE -->|"Single-Stage Bitset + Planner"| SS1["1. Evaluate Metadata Bitset<br/>(Find 'acme' valid IDs)"]
    SS1 --> SEL{"Selectivity<br/>< 1%?"}
    SEL -->|"Yes (Tiny subset)"| FLAT["2a. Exact SIMD Flat Scan<br/>on valid subset (< 2ms)"]
    SEL -->|"No (Broad subset)"| GHNSW["2b. Bitset-Guided HNSW<br/>(Expand hops for valid nodes)"]
    FLAT --> OK["Exact Top-5 'acme' Results"]
    GHNSW --> OK
```

---

### 3.3 Two-Stage Retrieval & Cross-Encoder Reranking

Why don't we run the smartest neural model over all 10 million documents directly? Because **Bi-Encoders** and **Cross-Encoders** occupy completely opposite points on the latency-vs-accuracy curve:

- **Stage 1 — Fast Candidate Retrieval (Bi-Encoder + Hybrid ANN):** Precomputes document vectors at ingestion time. Query latency is `~5–20ms` for **10M+ documents** because matching reduces to fast dot products.
- **Stage 2 — Precision Reranking (Cross-Encoder):** Feeds `[CLS] query [SEP] candidate_doc [SEP]` _jointly_ into a Transformer (`bge-reranker-v2`, `Cohere Rerank 3`, `ms-marco-MiniLM`). Every query token attends directly to every document token, catching subtle negations, word order, and multi-hop relevance — at `~20–80ms` for just **50 candidates**.

```mermaid
sequenceDiagram
    autonumber
    participant App as App / Search API
    participant VDB as Hybrid Index (10M Docs)
    participant RR as Cross-Encoder Reranker
    participant Store as Payload Store

    App->>VDB: Hybrid Query (Dense + BM25 + Bitset Filter, limit=50)
    VDB-->>App: Top-50 Candidates via RRF (~12ms)
    App->>RR: Jointly score (query, doc_text) for 50 pairs
    RR-->>App: Re-scored Top-5 highest-precision hits (~45ms)
    App->>Store: Hydrate full metadata & highlights
    Store-->>App: Final Search Response (< 75ms total)
```

<TradeOffTable
  left-title="Stage 1: Bi-Encoder (ANN)"
  left-tagline="Independent embeddings for billion-scale recall"
  right-title="Stage 2: Cross-Encoder Reranker"
  right-tagline="Joint token attention for top-K precision"
  :rows="[
    { label: 'How It Encodes', left: 'Embeds query and doc separately into fixed vectors', right: 'Processes [query + doc] together through self-attention', why: 'Bi-Encoders precompute doc vectors offline once; Cross-Encoders must re-run neural inference on every query-doc pair at runtime.' },
    { label: 'Throughput & Scale', left: '10M-1B+ docs in 5-20ms via HNSW/IVF', right: '20-100 candidates in 20-80ms on CPU/GPU', why: 'You can never run a Cross-Encoder over 10M documents per request; it only refines the candidate funnel.' },
    { label: 'Nuance & Negation', left: 'Weak on word order, negations, and multi-hop clues', right: 'High precision on subtle phrasing, constraints, and negations', why: 'Full cross-attention lets every token in the query interact directly with every token in the candidate passage.' },
    { label: 'Production Role', left: 'Stage 1: Maximize Recall@50 / Recall@100', right: 'Stage 2: Maximize MRR & NDCG@5 for final users/LLMs', why: 'Pairing fast Hybrid Bi-Encoder retrieval with Cross-Encoder reranking delivers best-in-class relevance under 100ms.' }
  ]"
/>

---

## 4. JavaScript / Node.js Implementations + Live Playground

### A. Zero-Dependency Hybrid Vector Search Engine (Node.js / Browser)

Below is a clean, self-contained ESM implementation covering **zero-vector-safe Cosine Similarity**, **BM25 with TF saturation & IDF**, **Metadata Pre-Filtering**, and **weighted Reciprocal Rank Fusion (RRF)**.

```javascript
/**
 * Zero-dependency Hybrid Search Engine:
 *   1. L2-safe Cosine Similarity (Dense Semantic Search)
 *   2. BM25 Inverted Scoring (Sparse Keyword Search)
 *   3. Metadata Pre-Filtering via Bitset / Set
 *   4. Reciprocal Rank Fusion (RRF)
 */
export function cosineSimilarity(a, b) {
  if (a.length !== b.length) {
    throw new Error(`Dimension mismatch: ${a.length} !== ${b.length}`);
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function tokenize(text) {
  return (
    String(text ?? "")
      .toLowerCase()
      .match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || []
  );
}

export class HybridSearchEngine {
  constructor({ k1 = 1.5, b = 0.75, rrfK = 60 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.rrfK = rrfK;
    this.records = [];
    this.df = new Map();
    this.avgdl = 0;
  }

  upsertAll(docs) {
    this.records = docs.map((doc) => {
      const tokens = tokenize(`${doc.title ?? ""} ${doc.text ?? ""}`);
      const tf = new Map();
      for (const token of tokens) {
        tf.set(token, (tf.get(token) || 0) + 1);
      }
      return { ...doc, tokensLength: tokens.length, tf };
    });

    this.df.clear();
    let totalLen = 0;
    for (const rec of this.records) {
      totalLen += rec.tokensLength;
      for (const term of rec.tf.keys()) {
        this.df.set(term, (this.df.get(term) || 0) + 1);
      }
    }
    this.avgdl = totalLen / Math.max(1, this.records.length);
  }

  search(
    { text, vector, filterFn = null },
    { topK = 5, candidatePool = 50, denseWeight = 1.0, sparseWeight = 1.0 } = {}
  ) {
    const N = this.records.length;
    if (N === 0) return [];

    // Stage 0: Metadata Pre-Filter (prevents post-filtering starvation)
    const eligible = filterFn ? this.records.filter(filterFn) : this.records;
    if (eligible.length === 0) return [];

    // Stage 1A: Dense Vector Ranking
    const denseHits = vector
      ? eligible
          .map((rec) => ({
            rec,
            score: cosineSimilarity(vector, rec.vector),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, candidatePool)
      : [];

    // Stage 1B: Sparse BM25 Ranking
    const qTerms = [...new Set(tokenize(text))];
    const sparseHits = [];
    if (qTerms.length > 0) {
      for (const rec of eligible) {
        let bm25 = 0;
        for (const term of qTerms) {
          const df = this.df.get(term) || 0;
          const tf = rec.tf.get(term) || 0;
          if (df === 0 || tf === 0) continue;
          const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
          const tfNorm =
            (tf * (this.k1 + 1)) /
            (tf +
              this.k1 *
                (1 - this.b + this.b * (rec.tokensLength / this.avgdl)));
          bm25 += idf * tfNorm;
        }
        if (bm25 > 0) sparseHits.push({ rec, score: bm25 });
      }
      sparseHits.sort((a, b) => b.score - a.score);
    }

    // Stage 2: Reciprocal Rank Fusion (RRF)
    const fusedScores = new Map();
    const recordMap = new Map();

    const accumulate = (list, weight) => {
      list.slice(0, candidatePool).forEach(({ rec }, rankIdx) => {
        recordMap.set(rec.id, rec);
        const prev = fusedScores.get(rec.id) || 0;
        fusedScores.set(rec.id, prev + weight / (this.rrfK + rankIdx + 1));
      });
    };

    accumulate(denseHits, denseWeight);
    accumulate(sparseHits, sparseWeight);

    return [...fusedScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, topK)
      .map(([id, rrfScore]) => {
        const { id: docId, title, text: body, metadata } = recordMap.get(id);
        return {
          id: docId,
          title,
          text: body,
          metadata,
          rrfScore: Number(rrfScore.toFixed(5)),
        };
      });
  }
}
```

### B. Production Node.js Pipeline (Qdrant Hybrid RRF + Pre-Filter + Rerank)

In production, you pair a native vector engine like **Qdrant** (running single-stage filtered HNSW + sparse posting lists via `prefetch` + `fusion: "rrf"`) with a Stage-2 **Cross-Encoder Reranker**:

```javascript
// npm install @qdrant/js-client-rest openai
import { QdrantClient } from "@qdrant/js-client-rest";
import OpenAI from "openai";

const qdrant = new QdrantClient({ url: process.env.QDRANT_URL });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Production Two-Stage Filtered Hybrid Search:
 *   Stage 1: Qdrant parallel dense + sparse prefetch merged with RRF (Top-40)
 *   Stage 2: Cross-Encoder Rerank API (Top-5)
 */
export async function hybridSearchWithRerank({
  collection = "knowledge_base",
  queryText,
  sparseQuery, // { indices: number[], values: number[] } from BM25 / SPLADE
  tenantId,
  category,
  topK = 5,
}) {
  // 1. Embed query with OpenAI Bi-Encoder
  const emb = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: queryText,
  });
  const denseVector = emb.data[0].embedding;

  // 2. Build strict RBAC / tenant metadata pre-filter
  const must = [{ key: "tenant_id", match: { value: tenantId } }];
  if (category) {
    must.push({ key: "category", match: { value: category } });
  }
  const filter = { must };

  // 3. Stage 1: Single-stage filtered Hybrid Search + RRF in Qdrant
  const candidateLimit = Math.max(topK * 8, 40);
  const { points } = await qdrant.query(collection, {
    prefetch: [
      {
        query: denseVector,
        using: "dense",
        filter,
        limit: candidateLimit,
      },
      {
        query: sparseQuery,
        using: "sparse",
        filter,
        limit: candidateLimit,
      },
    ],
    query: { fusion: "rrf" },
    limit: candidateLimit,
    with_payload: true,
  });

  if (points.length === 0) return [];

  // 4. Stage 2: Cross-Encoder Reranking (e.g., Cohere / self-hosted BGE)
  const rerankRes = await fetch("https://api.cohere.com/v2/rerank", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.COHERE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "rerank-v3.5",
      query: queryText,
      documents: points.map((p) => p.payload.text),
      top_n: topK,
    }),
    signal: AbortSignal.timeout(2500), // Fail fast to RRF fallback if reranker stalls
  });

  if (!rerankRes.ok) {
    // Graceful degradation: fall back to Stage-1 RRF order
    return points.slice(0, topK).map((p) => ({
      id: p.id,
      score: p.score,
      ...p.payload,
    }));
  }

  const { results } = await rerankRes.json();
  return results.map((hit) => ({
    id: points[hit.index].id,
    rerankScore: hit.relevance_score,
    ...points[hit.index].payload,
  }));
}
```

### C. Try It Live in Your Browser: Interactive Vector Search Simulator

Click **Run Code** below to execute a complete hybrid search engine right in your browser — watch **Hybrid RRF** rescue an exact error code (`ERR-502`), watch **Dense** solve a zero-keyword vocabulary mismatch, and observe why **Post-Filtering** silently drops results while **Pre-Filtering** fills `topK`.

<CodePlayground
  title="Hybrid Search (Dense + BM25 + RRF) & Pre-Filter Simulator"
  description="Run live JavaScript to test Dense vs. BM25 vs. RRF fusion and watch Post-Filtering fail on selective metadata filters."
  :code="vectorSearchPlaygroundCode"
  editorHeight="340px"
/>

---

## 5. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="E-Commerce Hybrid & SKU Search" icon="🛍️" difficulty="intermediate" :tags="['hybrid', 'rrf', 'filters']">
Combine <strong>Dense</strong> intent (<em>"warm waterproof trail shoes"</em>) with <strong>BM25</strong> SKU/brand matching (<em>"GTX-420"</em>) and strict bitset pre-filters (<code>in_stock = true AND price &lt;= 150</code>) so shoppers never see out-of-stock matches.
</ConceptCard>

<ConceptCard title="Multi-Tenant Enterprise RAG" icon="🏢" difficulty="intermediate" :tags="['rag', 'rbac', 'reranking']">
Enforce mandatory <code>tenant_id</code> and <code>allowed_roles</code> metadata pre-filtering inside HNSW before sending Top-50 RRF candidates through a Cross-Encoder Reranker to ground LLM citations without permission leaks.
</ConceptCard>

<ConceptCard title="Visual & Reverse Image Catalog" icon="📷" difficulty="intermediate" :tags="['clip', 'multimodal', 'vision']">
Embed product photos and user queries into a shared <strong>CLIP / SigLIP</strong> space so shoppers can snap a photo of a sofa or type <em>"mid-century velvet armchair"</em> to search the same visual catalog.
</ConceptCard>

<ConceptCard title="Codebase & Incident Log Search" icon="💻" difficulty="advanced" :tags="['bm25', 'splade', 'devtools']">
Developer tools pair AST-chunked embeddings with sparse token matching so exact stack traces (<code>ERR_CONNECTION_REFUSED</code>, function names) and architectural intent queries (<em>"how auth middleware validates JWT"</em>) both hit #1.
</ConceptCard>

<ConceptCard title="Two-Stage Feed & Ad Retrieval" icon="🎯" difficulty="advanced" :tags="['ann', 'mips', 'recsys']">
Social and streaming platforms narrow 100M+ items down to Top-500 candidates in &lt;15ms via <strong>ANN Maximum Inner Product Search (MIPS)</strong>, then score those 500 candidates with heavy personalized ranking models.
</ConceptCard>

<ConceptCard title="Semantic LLM Caching & Dedup" icon="⚡" difficulty="intermediate" :tags="['cache', 'latency', 'cost']">
Store previous LLM prompt embeddings in a fast vector index; when a new query arrives within cosine similarity <code>&gt;= 0.96</code> (e.g., <em>"reset password"</em> vs <em>"how do I change my password"</em>), serve the cached answer in &lt;5ms at zero LLM token cost.
</ConceptCard>

</div>

---

## 6. Evaluating Search Quality & Production Pitfalls

You cannot tune `ef_search`, fusion weights, or rerankers by intuition alone. Engineering teams track three standard offline metrics over a golden query-document test set (`100–1,000` labeled queries):

| Metric                           | What It Measures                                                       | Target Stage                        | Formula Intuition                                                                        |
| :------------------------------- | :--------------------------------------------------------------------- | :---------------------------------- | :--------------------------------------------------------------------------------------- |
| **Recall@K**                     | Fraction of true relevant docs present _anywhere_ in Top-K             | **Stage 1 (Retriever)**             | Did the ANN + Hybrid search avoid missing good docs?                                     |
| **MRR** _(Mean Reciprocal Rank)_ | Average `1 / rank` of the **first** relevant result                    | **Q&A / Single-Answer Search**      | Rewards putting the right answer at `#1` (`1.0`) vs `#5` (`0.2`).                        |
| **NDCG@K**                       | Normalized Discounted Cumulative Gain across graded relevance (`0..3`) | **Stage 2 (Reranker / E-Commerce)** | Rewards putting `3-star` perfect hits at positions `1–3` ahead of `1-star` partial hits. |

### Paradigm Summary Cheat Sheet

| Search Type        | Representation             | Best For                                     | Key Weakness                            | Example Stack                           |
| :----------------- | :------------------------- | :------------------------------------------- | :-------------------------------------- | :-------------------------------------- |
| **Dense Search**   | `384–3072` dense floats    | Synonyms, concepts, multilingual RAG         | Weak on SKUs, error codes, negations    | OpenAI, E5, BGE + Qdrant / pgvector     |
| **Lexical Sparse** | `100k+` dims (mostly `0`)  | Exact IDs, logs, part numbers, names         | Fails on synonyms & phrasing gaps       | BM25, Elasticsearch, OpenSearch         |
| **Neural Sparse**  | Learned vocabulary weights | Exact words + automatic synonym expansion    | Higher indexing compute than BM25       | SPLADE, Qdrant Sparse, Vespa            |
| **Hybrid (RRF)**   | Dense + Sparse merged      | General production search & Enterprise RAG   | Dual index storage + tuning overhead    | Qdrant, Weaviate, Milvus, Elasticsearch |
| **Multi-Modal**    | Shared cross-modal space   | Text-to-image, reverse image, audio search   | Needs specialized models (CLIP/SigLIP)  | CLIP + Qdrant / Milvus                  |
| **Multi-Vector**   | Per-token `128`-d vectors  | Complex legal, medical, multi-clause queries | 10x–30x larger vector storage footprint | ColBERT / Vespa / Qdrant multi-vector   |

::: warning Production Pitfalls to Guard Against

1. **Silent Embedding Model Drift:** Indexing documents with `text-embedding-3-small` while querying with `text-embedding-ada-002` (or an updated open-source checkpoint) produces random garbage — vector coordinates across models are mathematically incompatible. Always version collections by `embedding_model_id` and run shadow re-indexing before cutover.
2. **Post-Filtering Under Tight Selectivity:** Never rely on `topK` followed by application-side `filter(...)` on multi-tenant collections. Always push filters into the vector engine's bitset planner (or configure safe over-fetching + fallback scan).
3. **Orphaned Vector Chunks on Edits/Deletes:** Updating a document without deleting its previous chunk IDs causes duplicate and contradictory hits in search results. Store a deterministic `doc_id` + `chunk_index` or `content_hash` and clean old chunks atomically.
4. **Adding Uncalibrated Cosine + BM25 Scores:** Always use **Reciprocal Rank Fusion (RRF)** or normalize distributions explicitly before blending dense and sparse scores.
   :::

---

## 7. Checklist, Knowledge Check & Further Reading

- [ ] I can explain why **Dense Search** handles synonyms while **Sparse Search (BM25 / SPLADE)** nails exact tokens, and how **Hybrid RRF** fuses them without score calibration.
- [ ] I know how **ColBERT Late Interaction (`MaxSim`)** and **CLIP Multi-Modal** spaces differ from standard single-vector Bi-Encoders.
- [ ] I can explain why **Post-Filtering** starves `topK` on selective predicates and how **Single-Stage Bitset-Guided HNSW** solves it.
- [ ] I understand the **Two-Stage Funnel** (**Bi-Encoder ANN** for Stage-1 Recall@50 -> **Cross-Encoder Reranker** for Stage-2 NDCG@5) and how to measure quality with **Recall@K**, **MRR**, and **NDCG@K**.

<Quiz
  quiz-id="03-databases-vector-search"
  title="Vector Search Deep Dive Check"
  :questions="[
    {
      id: 'vs-1',
      question: 'Why does naive Dense Vector Search often underperform on queries containing exact error codes like ERR-502 or product SKUs?',
      options: [
        'Dense models cannot encode numeric strings at all',
        'Dense embeddings compress text into broad semantic neighborhoods, blurring exact token distinctions like ERR-502 vs ERR-504',
        'Cosine similarity only works on arrays shorter than 10 elements',
        'HNSW refuses to index vectors containing digits'
      ],
      answer: 1,
      explanation: 'Dense vectors capture overall semantic concepts, so exact identifiers like ERR-502 and ERR-504 sit very close together. Combining Dense with Sparse BM25/SPLADE solves this.'
    },
    {
      id: 'vs-2',
      question: 'How does Reciprocal Rank Fusion (RRF) combine Dense and Sparse results without needing score normalization?',
      options: [
        'It multiplies raw Cosine similarity by raw BM25 score',
        'It scores documents by 1 / (k + rank) across each retriever list instead of using raw uncalibrated scores',
        'It discards any document that does not appear in both lists',
        'It trains a neural network at query time on every document'
      ],
      answer: 1,
      explanation: 'Because RRF uses integer rank positions (1, 2, 3...) via w / (k + rank) with k=60, bounded Cosine scores and unbounded BM25 scores combine cleanly.'
    },
    {
      id: 'vs-3',
      question: 'What is the silent failure mode of Post-Filtering when searching a multi-tenant vector database?',
      options: [
        'It always crashes the database with an out-of-memory error',
        'If the global top-K hits belong to other tenants, filtering afterward can return fewer than K (or even 0) results despite valid matches existing',
        'It converts Cosine distance into Manhattan distance',
        'It disables HNSW completely for every user'
      ],
      answer: 1,
      explanation: 'Post-filtering trims after global ANN retrieval, so highly selective filters (like a small tenant_id) starve the result set. Single-stage bitset-guided filtering prevents this.'
    },
    {
      id: 'vs-4',
      question: 'In a Two-Stage Retrieval pipeline, what is the role of the Cross-Encoder Reranker?',
      options: [
        'To scan all 100 million vectors directly in under 1ms',
        'To jointly attend over query + candidate text for the Stage-1 Top-50 results and produce a sharper Top-5 ranking',
        'To compress float32 embeddings into 1-bit binary codes',
        'To replace metadata bitsets during HNSW traversal'
      ],
      answer: 1,
      explanation: 'Bi-Encoders give fast Stage-1 recall over millions of vectors, while a Cross-Encoder jointly scores only the top ~50 candidates for high Stage-2 precision.'
    },
    {
      id: 'vs-5',
      question: 'Learned sparse models like SPLADE still run inside an Inverted Index while expanding relevant synonyms with learned term weights.',
      type: 'boolean',
      answer: true,
      explanation: 'True — SPLADE outputs sparse weighted vocabulary terms (including expansions), keeping inverted-index lookup speed while overcoming strict lexical mismatch.'
    }
  ]"
/>

### 📚 Further Reading

- [Hybrid Search Explained (Qdrant)](https://qdrant.tech/articles/hybrid-search/) — Dense + Sparse (BM25/SPLADE) + RRF & DBSF mechanics.
- [Reciprocal Rank Fusion Paper (Cormack et al., 2009)](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf) — Original RRF paper showing why `k = 60` excels across heterogeneous retrievers.
- [Filtered HNSW & ACORN (Pinecone / Qdrant)](https://qdrant.tech/articles/filtrable-hnsw/) — How single-stage bitset-guided graph traversal avoids post-filtering starvation.
- [ColBERTv2: Late Interaction Retrieval (Khattab et al.)](https://arxiv.org/abs/2112.01488) — Multi-vector `MaxSim` retrieval and residual compression.

<RelatedConcepts
  :related="[
    {
      slug: '03-databases/vector-embeddings',
      title: 'Vector Embeddings',
      icon: '🔢',
      description: 'How text, images, and code become dense numerical vectors.'
    },
    {
      slug: '03-databases/similarity-metrics',
      title: 'Similarity Metrics',
      icon: '📐',
      description: 'Cosine vs. Euclidean L2 vs. Dot Product and L2 normalization.'
    },
    {
      slug: '03-databases/ann-hnsw-index',
      title: 'ANN & HNSW Index',
      icon: '🧭',
      description: 'Hierarchical graph traversal, M/ef tuning, and memory math.'
    },
    {
      slug: '03-databases/faiss-vector-database',
      title: 'FAISS Vector Library',
      icon: '⚡',
      description: 'IVF Voronoi partitioning, Product Quantization, and GPU search.'
    },
    {
      slug: '03-databases/rag-pattern',
      title: 'RAG Pattern',
      icon: '🤖',
      description: 'End-to-end Retrieval-Augmented Generation with citations.'
    }
  ]"
/>

---

➡️ **Next:** [RAG Pattern →](./rag-pattern.md) — or explore [Vector Databases →](./vector-databases.md)
