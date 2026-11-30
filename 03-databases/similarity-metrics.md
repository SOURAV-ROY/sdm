---
title: Similarity Metrics
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
---

<script setup>
const metricsPlaygroundCode = `// Interactive Similarity Metric Showdown
// Click "Run" to see how L2, Cosine, and Dot Product rank the SAME documents differently!

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function norm(v) {
  return Math.sqrt(dot(v, v));
}

function normalize(v) {
  const m = norm(v);
  return m === 0 ? v.map(() => 0) : v.map((x) => x / m);
}

function cosine(a, b) {
  const denom = norm(a) * norm(b);
  return denom === 0 ? 0 : dot(a, b) / denom;
}

function euclidean(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// 2D topic space: [Cat Care, Cloud Databases]
const query = [2.0, 0.2]; // Short query: "cat care"

const corpus = [
  { id: "doc-A", title: "Short Cat Guide (Exact match, small norm)", vec: [2.0, 0.2] },
  { id: "doc-B", title: "Long Cat Encyclopedia (Same topic, 5x longer)", vec: [10.0, 1.0] },
  { id: "doc-C", title: "Popular Tech + Cat Meme (High norm, mixed)", vec: [4.5, 4.5] },
  { id: "doc-D", title: "Database Sharding Guide (Off-topic)", vec: [0.1, 2.2] },
];

log("=== Query: Short 'cat care' [2.0, 0.2] ===\\n");

const byCosine = [...corpus]
  .map((d) => ({ id: d.id, score: Number(cosine(query, d.vec).toFixed(4)), title: d.title }))
  .sort((a, b) => b.score - a.score);
log("1. Cosine Similarity (Higher = Closer, ignores length):");
byCosine.forEach((r, i) => log("  #" + (i + 1), r.id, "cos=" + r.score, "-", r.title));

const byDot = [...corpus]
  .map((d) => ({ id: d.id, score: Number(dot(query, d.vec).toFixed(2)), title: d.title }))
  .sort((a, b) => b.score - a.score);
log("\\n2. Raw Dot Product (Higher = Closer, rewards length):");
byDot.forEach((r, i) => log("  #" + (i + 1), r.id, "dot=" + r.score, "-", r.title));

const byL2 = [...corpus]
  .map((d) => ({ id: d.id, dist: Number(euclidean(query, d.vec).toFixed(2)), title: d.title }))
  .sort((a, b) => a.dist - b.dist);
log("\\n3. Euclidean L2 (Lower = Closer, penalized by length!):");
byL2.forEach((r, i) => log("  #" + (i + 1), r.id, "dist=" + r.dist, "-", r.title));

// Normalize everything to unit length (||v|| = 1)
const qNorm = normalize(query);
const byNormDot = [...corpus]
  .map((d) => ({ id: d.id, dot: Number(dot(qNorm, normalize(d.vec)).toFixed(4)) }))
  .sort((a, b) => b.dot - a.dot);
log("\\n4. Normalized Dot Product (Matches Cosine 100% at Dot speed!):");
byNormDot.forEach((r, i) => log("  #" + (i + 1), r.id, "normDot=" + r.dot));`;
</script>

# 📐 Similarity Metrics — Complete Guide

<DifficultyBadge level="intermediate" />

> The "ruler" of vector space: Choosing the right mathematical distance changes everything your search engine returns.

::: info Prerequisites
This guide assumes you understand what **[Vector Embeddings →](./vector-embeddings.md)** are and how text or images become arrays of numbers.
:::

Every vector database query solves one core math problem: _"Find the $k$ vectors in storage that are closest to this query vector."_

The catch? **"Close"** has multiple mathematical definitions. Two vectors can look identical under Cosine Similarity while looking miles apart under Euclidean Distance — so picking the wrong metric silently ruins search accuracy even when your AI embedding model is world-class.

::: tip TL;DR — Choose the Right Ruler in 10 Seconds

- **Cosine Similarity:** Measures **angle only** (ignores document length). Default choice for **text, RAG, and semantic search**.
- **Dot Product (Inner Product):** Measures **angle + magnitude**. Fastest on hardware; ideal for **recommendations/ranking** and **pre-normalized embeddings**.
- **Euclidean Distance ($L_2$):** Measures **straight-line gap**. Best for **computer vision features, spatial coordinates, and K-Means clustering**.
- **Manhattan ($L_1$) & Hamming:** Specialized rulers for **sparse/outlier-heavy data** ($L_1$) and **1-bit binary quantization** (Hamming).
  :::

---

## 1. Why Metric Choice Matters: A Concrete Example

Imagine a tiny 2D embedding space where dimensions represent `[Cat Topic, Database Topic]`:

- **Query** (_"cat care"_): `[2.0, 0.2]`
- **Doc A** (_1-paragraph cat guide_): `[2.0, 0.2]`
- **Doc B** (_10-page cat encyclopedia_ — same topic, 5x longer vector): `[10.0, 1.0]`
- **Doc D** (_short database sharding note_): `[0.1, 2.2]`

Now watch what happens:

- **Cosine Similarity** checks only the angle: Doc A and Doc B point in the **exact same direction** ($\cos = 1.0$), so both rank at the top.
- **Euclidean ($L_2$)** checks straight-line gap: Doc B is `8.04` units away from Query, while off-topic Doc D is only `2.76` units away! **Raw $L_2$ actually ranks the database article closer than the cat encyclopedia!**

Understanding _when_ magnitude is noise (text length) versus _when_ magnitude is signal (popularity, pixel intensity) is the key to mastering similarity metrics.

---

## 2. The Core Similarity Metrics Explained

### 1. Euclidean Distance ($L_2$)

**Euclidean Distance** measures the straight-line distance between two points in $n$-dimensional space using the Pythagorean theorem.

$$
d_{L_2}(A, B) = \sqrt{\sum_{i=1}^{n} (A_i - B_i)^2}
$$

- **Range:** $0$ to $\infty$ (**lower** means more similar; $0$ means identical coordinates).
- **Speed Optimization (Squared $L_2$):** Production engines like FAISS compute $d_{L_2}^2 = \sum (A_i - B_i)^2$ without the square root during top-$k$ ranking because $\sqrt{\cdot}$ is monotonic and skipping it saves CPU cycles.
- **Best For:** Image/face recognition embeddings (FaceNet, ArcFace), physical/GPS coordinates, and K-Means clustering.
- **Watch Out For:** **Sensitivity to vector length (magnitude)** and the **curse of dimensionality** (in very high dimensions, pairwise $L_2$ distances start clustering closely together).

### 2. Cosine Similarity (and Cosine Distance)

**Cosine Similarity** measures the cosine of the angle $\theta$ between two vectors starting at the origin, completely ignoring their lengths.

$$
\text{sim}_{\cos}(A, B) = \cos(\theta) = \frac{A \cdot B}{\|A\| \|B\|} = \frac{\sum_{i=1}^{n} A_i B_i}{\sqrt{\sum_{i=1}^{n} A_i^2}\sqrt{\sum_{i=1}^{n} B_i^2}}
$$

- **Range:** $-1$ (exact opposite) to $0$ (orthogonal / unrelated) to $+1$ (identical direction). Here **higher** means more similar.
- **Cosine Distance vs. Similarity:** Many vector DBs report **Cosine Distance** ($1 - \cos(\theta)$, range `0..2`, lower is closer) rather than similarity (`-1..1`). Always check your DB client's convention!
- **Best For:** NLP, RAG document chunks, semantic search, and comparing user histories of unequal activity counts.
- **Watch Out For:** Ignores magnitude completely (if a vector represents _how strongly_ a user liked an item, Cosine discards that intensity).

### 3. Dot Product (Inner Product / MIPS)

**Dot Product** multiplies corresponding coordinates and sums them up, combining **both alignment (angle) and length (magnitude)**.

$$
A \cdot B = \sum_{i=1}^{n} A_i B_i = \|A\|\|B\|\cos(\theta)
$$

- **Range:** $-\infty$ to $+\infty$ (**higher** means more similar).
- **Best For:**
  - **Maximum Inner Product Search (MIPS):** Two-tower neural recommendation models where item popularity or quality is encoded into vector norm $\|B\|$.
  - **Maximum Hardware Speed:** Pure multiply-accumulate instructions (AVX2/AVX-512 SIMD / GPU Tensor Cores) with zero square roots or divisions.
  - **Pre-Normalized Embeddings:** When vectors are L2-normalized ($\|A\| = \|B\| = 1$), Dot Product equals Cosine Similarity!

### 4. Bonus Metrics Used in Production

- **Manhattan Distance ($L_1$):** Sums absolute coordinate differences: $d_{L_1}(A, B) = \sum_{i=1}^{n} |A_i - B_i|$. More resilient to large outlier spikes in individual dimensions than $L_2$, and often behaves slightly better in sparse high-dimensional spaces.
- **Hamming Distance (Binary Quantization):** Counts how many bit positions differ between two binary vectors (`popcount(a XOR b)`). Compressing `1536`-d `float32` vectors into `1536` bits (`192 bytes`) cuts RAM **32x** and runs distance scans in nanoseconds using hardware `XOR` + `POPCNT` instructions.

---

## 3. Geometric & Architectural Diagrams

### Geometric Intuition: What Each Metric Actually Measures

```mermaid
graph LR
    subgraph L2 ["Euclidean (L2): Straight-Line Gap"]
        direction TB
        LA(("Point A")) ---|"Shortest path d(A,B)"| LB(("Point B"))
    end

    subgraph COS ["Cosine: Angle Between Rays"]
        direction TB
        CO(("Origin")) -->|"Ray A"| CA["A"]
        CO -->|"Ray B"| CB["B"]
        CA -.->|"Measures angle theta"| CB
    end

    subgraph DOT ["Dot Product: Angle x Magnitude"]
        direction TB
        DO(("Origin")) -->|"Short A"| DA["A"]
        DO -->|"Long B (amplifies score)"| DB["B"]
    end
```

### The Normalization Trick: How One Operation Unifies All Three Metrics

In production systems (OpenAI embeddings, FAISS `IndexFlatIP`, Qdrant, Pinecone), teams L2-normalize every vector to unit length ($\|v\| = 1$) at ingestion and query time:

```mermaid
flowchart LR
    RAW["Raw Embedding<br/>(Any magnitude ||v||)"] -->|"Divide by ||v||"| UNIT["Unit Hypersphere<br/>(||A|| = 1, ||B|| = 1)"]

    UNIT --> EQ1["Dot Product = cos(theta)<br/>(Cosine accuracy at Dot speed!)"]
    UNIT --> EQ2["L2 Squared = 2 * (1 - cos(theta))<br/>(Exact same Top-K order!)"]
```

Because $\|A\| = \|B\| = 1$, **Cosine Similarity**, **Dot Product**, and **Squared Euclidean ($L_2^2$)** all produce the **exact same Top-K ranking**, while Dot Product executes the fewest CPU instructions!

### Decision Flowchart: Picking Your Vector Metric

```mermaid
flowchart TD
    START{"What data & signal<br/>are you searching?"}

    START -->|"Text, Docs, RAG"| LEN{"Does doc length or<br/>weight matter?"}
    LEN -->|"No (most text search)"| COS_TEXT["Use Cosine Similarity<br/>(or Normalized Dot Product)"]
    LEN -->|"Yes"| DOT_TEXT["Use Raw Dot Product"]

    START -->|"Images, Audio, Spatial"| L2_IMG["Use Euclidean (L2)"]

    START -->|"Recommendations / Ads"| POP{"Is popularity/confidence<br/>encoded in vector norm?"}
    POP -->|"Yes (MIPS)"| DOT_REC["Use Raw Dot Product"]
    POP -->|"No"| COS_REC["Use Cosine Similarity"]

    START -->|"1-bit Binary Quantized Vectors"| HAM["Use Hamming Distance<br/>(XOR + popcount)"]
```

---

## 4. Side-by-Side Comparison

| Metric                | Measures          | Output Range          | Better Score | Sensitive to Magnitude? | Compute Cost                        |
| --------------------- | ----------------- | --------------------- | ------------ | ----------------------- | ----------------------------------- |
| **Euclidean ($L_2$)** | Straight-line gap | $0 \to \infty$        | **Lower**    | Yes                     | Medium (`sub` + `mul` + `sqrt`)     |
| **Squared $L_2$**     | Squared gap       | $0 \to \infty$        | **Lower**    | Yes                     | Fast (`sub` + `mul`)                |
| **Cosine Similarity** | Angle $\theta$    | $-1 \to +1$           | **Higher**   | No                      | Higher (needs norms + divide)       |
| **Dot Product**       | Angle + magnitude | $-\infty \to +\infty$ | **Higher**   | Yes                     | **Fastest** (`mul` + `add`)         |
| **Manhattan ($L_1$)** | Grid / axis steps | $0 \to \infty$        | **Lower**    | Yes                     | Fast (`abs` + `add`)                |
| **Hamming**           | Differing bits    | $0 \to n$ bits        | **Lower**    | Binary only             | **Ultra-fast** (`XOR` + `popcount`) |

<TradeOffTable
  left-title="Cosine (or Normalized Dot)"
  left-tagline="Direction-only semantic matching"
  right-title="Raw Dot Product (MIPS)"
  right-tagline="Direction + learned magnitude bias"
  :rows="[
    { label: 'Document Length Bias', left: 'Completely immune to short vs. long text length', right: 'Longer/higher-norm vectors score higher automatically', why: 'Dividing by ||A||*||B|| projects every vector onto the unit sphere before comparing.' },
    { label: 'Popularity / Confidence Signal', left: 'Discards vector norm signal', right: 'Preserves popularity, click-weight, or quality bias', why: 'Two-tower recommender networks deliberately train popular items to have larger vector norms.' },
    { label: 'Runtime CPU Cost', left: 'Needs pre-normalization or runtime norms/sqrt', right: 'Pure SIMD multiply-add loop (fastest)', why: 'Pre-normalizing vectors once at ingestion gives you Cosine semantics at raw Dot Product speed.' },
    { label: 'Typical Use Cases', left: 'RAG, semantic search, duplicate detection', right: 'Feed ranking, ad retrieval, personalized recs', why: 'Information retrieval wants pure topical match; feeds blend topical match with engagement prior.' }
  ]"
/>

---

## 5. JavaScript / Node.js Implementation + Interactive Playground

### A. Production-Style JavaScript Vector Math & Top-K Search Engine

Notice the production safeguards below:

1. **Zero-vector guard (`norm === 0`)**: Prevents silent `NaN` bugs when empty or masked inputs produce an all-zero vector.
2. **Unified `rankTopK` engine**: Handles both distance metrics (_lower is better_) and similarity metrics (_higher is better_).
3. **Pre-normalization option**: Normalizes stored vectors once so queries use fast Dot Product.

```javascript
/**
 * Production-safe Similarity Metrics Library (supports Array & Float32Array)
 */
export const VectorMetrics = {
  dot(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
    return sum;
  },

  l2Norm(v) {
    return Math.sqrt(VectorMetrics.dot(v, v));
  },

  normalizeL2(v) {
    const mag = VectorMetrics.l2Norm(v);
    if (mag === 0) return new Float32Array(v.length); // Prevent NaN on zero vector
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = v[i] / mag;
    return out;
  },

  euclidean(a, b) {
    return Math.sqrt(VectorMetrics.squaredEuclidean(a, b));
  },

  squaredEuclidean(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      sum += d * d;
    }
    return sum;
  },

  manhattan(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
    return sum;
  },

  cosine(a, b) {
    const denom = VectorMetrics.l2Norm(a) * VectorMetrics.l2Norm(b);
    return denom === 0 ? 0 : VectorMetrics.dot(a, b) / denom;
  },

  // Hamming distance for packed 32-bit binary quantized chunks (Uint32Array)
  hammingPacked(aUint32, bUint32) {
    let diffBits = 0;
    for (let i = 0; i < aUint32.length; i++) {
      let x = aUint32[i] ^ bUint32[i];
      // Brian Kernighan's bit-count loop
      while (x !== 0) {
        x &= x - 1;
        diffBits++;
      }
    }
    return diffBits;
  },
};

/**
 * Rank top-K records using the chosen metric.
 */
export function rankTopK(queryVec, records, { metric = "cosine", k = 3 } = {}) {
  const isDistance =
    metric === "euclidean" ||
    metric === "squaredEuclidean" ||
    metric === "manhattan";
  const fn = VectorMetrics[metric];

  return records
    .map((rec) => ({
      id: rec.id,
      score: fn(queryVec, rec.vector),
      metadata: rec.metadata,
    }))
    .sort((a, b) => (isDistance ? a.score - b.score : b.score - a.score))
    .slice(0, k);
}
```

### B. Try It Live in Your Browser: Metric Showdown Simulator

Click **Run Code** below to test the exact same query (`"cat care"`) across four documents using **Cosine**, **Raw Dot Product**, **Euclidean $L_2$**, and **Normalized Dot Product**, and see first-hand how document length flips rankings.

<CodePlayground
  title="Metric Showdown: Cosine vs. Dot Product vs. Euclidean L2"
  description="Run live JavaScript to observe why unnormalized L2 and Dot Product disagree with Cosine, and how L2-normalization aligns them."
  :code="metricsPlaygroundCode"
  editorHeight="320px"
/>

---

## 🗺️ Decision Flowchart

```mermaid
flowchart TD
    START{What is your\nprimary data?}

    START -->|Text / NLP / Docs| LEN{Does doc length\nmatter?}
    LEN -->|No| COS["✅ Cosine Similarity\n(Most common for RAG)"]
    LEN -->|Yes| DOT["✅ Dot Product"]

    START -->|Images / Computer Vision| L2["✅ Euclidean (L2)"]

    START -->|RecSys / Ranking| POP{Is 'popularity'\nbaked into length?}
    POP -->|Yes| DOT["✅ Dot Product"]
    POP -->|No| COS["✅ Cosine Similarity"]

    style COS fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style L2 fill:#1a2e1a,stroke:#16a34a,color:#fff
    style DOT fill:#2e1a1a,stroke:#dc2626,color:#fff
```

---

## 6. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="RAG & Semantic Text Search" icon="📝" difficulty="intermediate" :tags="['cosine', 'rag', 'nlp']">
Use <strong>Cosine Similarity</strong> (or L2-normalized Dot Product) so a 6-word query matches both a short FAQ snippet and a 1,000-word design doc without penalizing document length.
</ConceptCard>

<ConceptCard title="Two-Tower Recommendations" icon="🎬" difficulty="advanced" :tags="['dot-product', 'mips', 'ranking']">
Streaming and social apps use <strong>Raw Dot Product</strong> so item popularity or user engagement priors encoded into embedding magnitudes naturally lift high-converting candidates.
</ConceptCard>

<ConceptCard title="Face & Visual Feature Matching" icon="📷" difficulty="intermediate" :tags="['euclidean', 'l2', 'vision']">
Vision models (FaceNet, ArcFace) train embeddings with triplet/contrastive L2 margins so a fixed <strong>Euclidean (L<sub>2</sub>)</strong> threshold reliably separates matching faces from strangers.
</ConceptCard>

<ConceptCard title="Memory-Constrained Binary Search" icon="⚡" difficulty="advanced" :tags="['hamming', 'quantization', 'scale']">
Compressing embeddings to 1-bit per dimension lets engines scan candidate sets using <strong>Hamming Distance</strong> (<code>XOR + popcount</code>) at 32x lower RAM, followed by exact rescoring.
</ConceptCard>

</div>

---

## 7. Common Pitfalls & Best Practices

1. **Cosine Similarity vs. Cosine Distance Mismatch:** Setting a similarity threshold of `> 0.8` when your database actually returns **Cosine Distance** (`1 - cos`, where `< 0.2` is a strong match) filters out your best hits and returns garbage!
2. **Forgetting to Normalize _Both_ Sides:** If your index is configured for `dot` / `IP` to gain speed, **both** ingested document vectors and runtime query vectors must be L2-normalized.
3. **Mixing Models or Metrics Across Environments:** Never search an OpenAI embedding indexed with `Cosine` using a `L2` metric learned for a different model without verifying whether the model produces unit vectors (`OpenAI` embeddings are already unit-normalized; many open-source models are not unless specified!).
4. **Always Handle Zero Vectors:** Empty strings or failed preprocessing can yield `[0, 0, ...]` vectors, causing `0 / 0 = NaN` in naive Cosine implementations and corrupting Top-K sorts.

---

## ✅ Checklist Before Moving On

- [ ] I understand that **Cosine** measures angle/direction, **Euclidean ($L_2$)** measures straight-line gap, and **Dot Product** blends angle with magnitude.
- [ ] I know why **L2-normalizing** vectors makes **Dot Product**, **Cosine**, and **Squared $L_2$** yield identical rankings.
- [ ] I can distinguish **Cosine Similarity** (`-1..1`, higher is better) from **Cosine Distance** (`0..2`, lower is better).
- [ ] I can implement safe, zero-vector-guarded JavaScript similarity functions and select the right metric for text, vision, or recommender workloads.

---

➡️ **Next:** [ANN & HNSW Index →](./ann-hnsw-index.md)
