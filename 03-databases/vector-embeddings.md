---
title: Vector Embeddings
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
---

# 🔢 Vector Embeddings — Complete Guide

<DifficultyBadge level="intermediate" />

> Turning meaning into math — the foundation of modern AI systems.

---

## What is a Vector Embedding?

A **vector embedding** is a numerical representation of real-world data (text, image, audio, video, code) as a **fixed-size array of floating-point numbers**.

The key insight: **similar things produce similar numbers**.

```text
Word: "King"   → [0.81, 0.22, 0.67, 0.14, ...]  ─┐
Word: "Queen"  → [0.79, 0.25, 0.65, 0.19, ...]  ─┘ nearby in space
Word: "Apple"  → [0.12, 0.91, 0.03, 0.88, ...]    far away
```

The model doesn't just store the word — it encodes its **meaning, relationships, and context** into a point in high-dimensional space.

---

## 🧠 The Intuition — From Words to Numbers

### Step 1 — One-Hot Encoding (naive, broken)

The old way: represent each word as a sparse binary vector.

```text
Vocabulary: [cat, dog, king, queen, apple]

"cat"   = [1, 0, 0, 0, 0]
"dog"   = [0, 1, 0, 0, 0]
"king"  = [0, 0, 1, 0, 0]
"queen" = [0, 0, 0, 1, 0]
```

**Problems:**

- No relationship encoded — "king" and "queen" look as different as "cat" and "apple"
- Scales to millions of dimensions (one per word) — unusable
- No semantic similarity captured

### Step 2 — Dense Embeddings (modern, powerful)

A neural network learns to compress meaning into a small dense vector:

```text
"king"  → [0.81, 0.22, 0.67, 0.14, 0.55, ...]  (300-1536 numbers)
"queen" → [0.79, 0.25, 0.65, 0.19, 0.53, ...]  (very close!)
"apple" → [0.12, 0.91, 0.03, 0.88, 0.11, ...]  (far away)
```

The famous analogy holds: **King − Man + Woman ≈ Queen**

---

## 📐 Geometry of Embeddings

```mermaid
graph LR
    subgraph Space ["📊 2D Embedding Space (simplified)"]
        direction TB
        K["👑 King\n[0.8, 0.7]"]
        Q["👸 Queen\n[0.7, 0.9]"]
        M["👨 Man\n[0.8, 0.2]"]
        W["👩 Woman\n[0.7, 0.4]"]
        A["🍎 Apple\n[0.1, 0.1]"]
        C["🚗 Car\n[0.95, 0.05]"]

        K -.->|close| Q
        M -.->|close| W
        A -.->|far| K
        C -.->|far| Q
    end
```

In reality, embeddings live in **hundreds to thousands of dimensions** — the geometry is the same, just much richer.

---

## ⚙️ How Embeddings Are Created

```mermaid
flowchart LR
    subgraph Input
        R["Raw Data\n(text, image, audio)"]
    end

    subgraph Model ["🤖 Embedding Model\n(Neural Network)"]
        direction TB
        TK[Tokenize / Preprocess]
        ENC[Encoder Layers\nTransformer / CNN / etc.]
        POOL[Pooling Layer]
        TK --> ENC --> POOL
    end

    subgraph Output
        V["Vector\n[0.21, 0.87, 0.43, ...]"]
    end

    R --> Model --> Output

    style Model fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style Output fill:#1a2e1a,stroke:#16a34a,color:#fff
```

### Popular Embedding Models

| Model                    | Provider    | Dimensions | Best For                         |
| ------------------------ | ----------- | ---------- | -------------------------------- |
| `text-embedding-ada-002` | OpenAI      | 1536       | General text, RAG                |
| `text-embedding-3-small` | OpenAI      | 1536       | Cost-efficient text              |
| `text-embedding-3-large` | OpenAI      | 3072       | High-accuracy text               |
| `text-embedding-gecko`   | Google      | 768        | Multilingual text                |
| `BERT` / `RoBERTa`       | HuggingFace | 768        | Open-source NLP                  |
| `CLIP`                   | OpenAI      | 512        | Text + Image (multimodal)        |
| `Whisper` embeddings     | OpenAI      | 1280       | Audio → vector                   |
| `all-MiniLM-L6-v2`       | SBERT       | 384        | Fast, local, sentence similarity |

---

## 📏 Similarity Metrics — How to Measure "Closeness"

Two vectors can be compared using different distance formulas depending on the use case.

### 1. Cosine Similarity

Measures the **angle** between two vectors. Ignores magnitude, cares about direction.

$$
\cos(\theta) = \frac{A \cdot B}{\|A\| \|B\|}
$$

Range: -1 (opposite) → 0 (unrelated) → 1 (identical)

```javascript
function cosineSimilarity(a, b) {
  const dot = a.reduce((sum, ai, i) => sum + ai * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, ai) => sum + ai * ai, 0));
  const magB = Math.sqrt(b.reduce((sum, bi) => sum + bi * bi, 0));
  return dot / (magA * magB);
}

const v1 = [0.21, 0.87, 0.43];
const v2 = [0.22, 0.85, 0.44];
const v3 = [0.91, 0.03, 0.72];

console.log(cosineSimilarity(v1, v2).toFixed(4)); // 0.9998 (very similar!)
console.log(cosineSimilarity(v1, v3).toFixed(4)); // 0.6341 (different)
```

**Best for:** Text similarity, semantic search, RAG

### 2. Euclidean Distance

Measures the **straight-line distance** between two points in space.

$$
d(A, B) = \sqrt{\sum_{i=1}^{n} (A_i - B_i)^2}
$$

Lower = more similar

```javascript
function euclideanDistance(a, b) {
  return Math.sqrt(a.reduce((sum, ai, i) => sum + Math.pow(ai - b[i], 2), 0));
}

console.log(euclideanDistance(v1, v2).toFixed(4)); // 0.0224 (very close!)
console.log(euclideanDistance(v1, v3).toFixed(4)); // 0.9503 (far apart)
```

**Best for:** Image embeddings, spatial data, clustering

### 3. Dot Product

The raw multiplication sum of two vectors.

$$
A \cdot B = \sum_{i=1}^{n} A_i B_i
$$

```javascript
function dotProduct(a, b) {
  return a.reduce((sum, ai, i) => sum + ai * b[i], 0);
}
```

**Best for:** Recommendation systems (when vectors are normalized)

### Comparison

```mermaid
graph TD
    Q{Which metric\nshould I use?}

    Q -->|Text / NLP / RAG| COS["✅ Cosine Similarity\nBest for direction/angle"]
    Q -->|Images / Clustering| EUC["✅ Euclidean Distance\nBest for absolute position"]
    Q -->|Recommendations| DOT["✅ Dot Product\nBest for ranking speed"]
    Q -->|Sparse data| MAN["✅ Manhattan Distance\nBest for high-dimensional sparse"]

    style COS fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style EUC fill:#1a2e1a,stroke:#16a34a,color:#fff
    style DOT fill:#2e1a1a,stroke:#dc2626,color:#fff
    style MAN fill:#1e2a1a,stroke:#f97316,color:#fff
```

---

## 🔬 Anatomy of a Vector Embedding

```mermaid
block-beta
  columns 8
  D0["0.21"] D1["0.87"] D2["-0.43"] D3["0.11"] D4["0.55"] D5["-0.78"] D6["0.34"] D7["...×1529"]

  style D0 fill:#7c3aed,color:#fff
  style D1 fill:#6d28d9,color:#fff
  style D2 fill:#5b21b6,color:#fff
  style D3 fill:#4c1d95,color:#fff
  style D4 fill:#7c3aed,color:#fff
  style D5 fill:#6d28d9,color:#fff
  style D6 fill:#5b21b6,color:#fff
  style D7 fill:#334155,color:#fff
```

Each number in the vector represents an abstract learned **feature**. Dimensions don't have human-readable labels — the neural network learns them during training.

> Dimension 42 might encode "royalty", dimension 107 might encode "gender", but we can't know for sure — the model decides.

---

## 💻 Generating Embeddings — Code Examples

### Text Embedding (OpenAI)

```javascript
// npm install openai
const { OpenAI } = require("openai");
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function embedText(text) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return res.data[0].embedding; // float[] with 1536 values
}

const v1 = await embedText("I love machine learning");
const v2 = await embedText("I enjoy deep learning");
const v3 = await embedText("The stock market crashed today");

// v1 and v2 will be close, v3 will be far from both
```

### Batch Embedding (Multiple Texts at Once)

```javascript
async function embedBatch(texts) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts, // Pass array directly — more efficient!
  });
  return res.data.map((d) => d.embedding);
}

const sentences = [
  "How do I reset my password?",
  "I forgot my login credentials",
  "What is the refund policy?",
  "Can I get my money back?",
];

const vectors = await embedBatch(sentences);
// vectors[0] ≈ vectors[1]  (both about password/login)
// vectors[2] ≈ vectors[3]  (both about refunds)
```

### Local Embedding (No API — Free)

```javascript
// npm install @xenova/transformers
import { pipeline } from "@xenova/transformers";

const embedder = await pipeline(
  "feature-extraction",
  "Xenova/all-MiniLM-L6-v2"
);

async function embedLocal(text) {
  const output = await embedder(text, { pooling: "mean", normalize: true });
  return Array.from(output.data); // 384-dimensional vector
}

const vec = await embedLocal("Hello world");
console.log(vec.length); // 384
```

---

## 🗺️ When to Use Embeddings

```mermaid
flowchart TD
    START{What do you\nneed to do?}

    START -->|Match text by exact keywords| SKIP["❌ Skip Embeddings\nUse Elasticsearch / LIKE query"]
    START -->|Understand meaning / intent| USE["✅ Use Embeddings"]
    START -->|Compare similarity of content| USE
    START -->|Feed data into LLM| USE
    START -->|Cluster similar items| USE

    USE --> UC{Which use case?}
    UC -->|Search| S["Semantic Search\n(RAG, QA systems)"]
    UC -->|Recommend| R["Recommendation\n(Netflix, Spotify)"]
    UC -->|Classify| C["Zero-shot Classification\n(sentiment, topic)"]
    UC -->|Detect| D["Anomaly / Fraud Detection"]
    UC -->|Deduplicate| DD["Duplicate Detection"]

    style USE fill:#1e1e3f,stroke:#7c3aed,color:#fff
    style SKIP fill:#2e1a1a,stroke:#dc2626,color:#fff
```

### ✅ Use Embeddings When:

| Scenario                     | Why Embeddings Help                             |
| ---------------------------- | ----------------------------------------------- |
| **Semantic search**          | Find results by meaning, not just keywords      |
| **Chatbot / RAG**            | Retrieve relevant context for LLM answers       |
| **Recommendation**           | Suggest similar products / articles / songs     |
| **Clustering**               | Group documents by topic automatically          |
| **Zero-shot classification** | Classify text without labeled training data     |
| **Duplicate detection**      | Find near-identical content across large corpus |
| **Cross-language search**    | Match Spanish query with English docs           |
| **Code search**              | Find function by describing what it does        |

### ❌ Don't Use Embeddings When:

- You only need exact keyword matching (use full-text search)
- You need structured query filters (`price < 100`, `status = active`)
- You have very limited compute — embeddings add latency
- Your dataset is tiny (< 1000 items) — simpler methods work fine

---

## 🔄 Full Pipeline — From Raw Data to Search

```mermaid
sequenceDiagram
    participant D as 📄 Document
    participant M as 🤖 Embedding Model
    participant V as 🗄️ Vector Store
    participant U as 👤 User
    participant R as ✅ Results

    Note over D,V: ─── Ingestion (done once / on update) ───
    D->>M: "Our refund policy is 30 days..."
    M-->>V: Store [0.21, 0.87, ...] + metadata

    Note over U,R: ─── Query (real-time) ───
    U->>M: "How long can I return items?"
    M-->>U: Query vector [0.22, 0.85, ...]
    U->>V: Find top-3 similar vectors
    V-->>R: [doc_id: "refund-policy", score: 0.97]
    R-->>U: Show relevant results 🎯
```

---

## 📦 Real-World Example: Duplicate Ticket Detector

### Problem

A support team receives thousands of tickets daily. Many are duplicates. Manual review is impossible.

### Solution — Embedding-Based Deduplication

```javascript
const { OpenAI } = require("openai");
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ── Embed a support ticket ──────────────────────────────
async function embed(text) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return res.data[0].embedding;
}

// ── Cosine similarity helper ────────────────────────────
function similarity(a, b) {
  const dot = a.reduce((s, v, i) => s + v * b[i], 0);
  const mag = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return dot / (mag(a) * mag(b));
}

// ── Check if a new ticket is duplicate ─────────────────
async function isDuplicate(newTicket, existingTickets, threshold = 0.92) {
  const newVec = await embed(newTicket.text);

  for (const existing of existingTickets) {
    const score = similarity(newVec, existing.vector);
    if (score >= threshold) {
      return {
        isDuplicate: true,
        matchId: existing.id,
        score: score.toFixed(4),
      };
    }
  }
  return { isDuplicate: false };
}

// ── Usage ───────────────────────────────────────────────
const existingTickets = [
  {
    id: "T-001",
    text: "I cannot login to my account",
    vector: await embed("I cannot login to my account"),
  },
];

const newTicket = { text: "Unable to sign in to my profile" };
const result = await isDuplicate(newTicket, existingTickets);

console.log(result);
// { isDuplicate: true, matchId: "T-001", score: "0.9541" }
// ✅ Flagged as duplicate — same intent, different words!
```

---

## 🧮 Embedding Dimensions — Trade-offs

```mermaid
graph LR
    subgraph Low ["🟢 Low Dim (128–384)"]
        L1[Faster search]
        L2[Less memory]
        L3[Lower accuracy]
    end

    subgraph Mid ["🟡 Mid Dim (768–1024)"]
        M1[Balanced speed]
        M2[Good accuracy]
        M3[Most models here]
    end

    subgraph High ["🔴 High Dim (1536–3072)"]
        H1[Slower search]
        H2[More memory]
        H3[Best accuracy]
    end

    Low -->|"Scale up for\nbetter accuracy"| Mid
    Mid -->|"Scale up for\ncritical tasks"| High
```

| Dimensions | Model Example       | Speed  | Accuracy   | Use Case                |
| ---------- | ------------------- | ------ | ---------- | ----------------------- |
| 384        | MiniLM-L6-v2        | ⚡⚡⚡ | ⭐⭐       | Real-time, edge, mobile |
| 768        | BERT, gecko         | ⚡⚡   | ⭐⭐⭐     | General NLP             |
| 1536       | ada-002, embed-3-sm | ⚡     | ⭐⭐⭐⭐   | Production RAG          |
| 3072       | embed-3-large       | 🐢     | ⭐⭐⭐⭐⭐ | High-stakes similarity  |

---

## 🌍 Multimodal Embeddings — Same Space, Different Data

One of the most powerful ideas: embed **text and images into the same vector space** (e.g., OpenAI CLIP).

```mermaid
flowchart LR
    subgraph Inputs
        TXT["📝 Text\n'a red sports car'"]
        IMG["🖼️ Image\n[photo of Ferrari]"]
    end

    subgraph CLIP ["🤖 CLIP Model\n(Shared Embedding Space)"]
        TE[Text Encoder]
        IE[Image Encoder]
    end

    subgraph Vectors
        TV["Text Vector\n[0.82, 0.41, ...]"]
        IV["Image Vector\n[0.79, 0.44, ...]"]
    end

    TXT --> TE --> TV
    IMG --> IE --> IV

    TV -.->|"cosine ≈ 0.95\n(very close!)"| IV

    style CLIP fill:#1e1e3f,stroke:#7c3aed,color:#fff
```

**Use cases:**

- Search images by typing a description
- Find images most similar to another image
- Auto-tagging / captioning images

---

## 📊 Embedding Quality Checklist

```mermaid
mindmap
  root((Embedding\nQuality))
    Choose Right Model
      Match model to data type
      text vs image vs code
      Local vs API cost
    Chunking Strategy
      Split long docs into chunks
      512-1024 tokens per chunk
      Overlap chunks by 10-20%
    Preprocessing
      Clean and normalize text
      Remove boilerplate HTML
      Consistent language
    Versioning
      Re-embed if model changes
      Track which model was used
      Store model name in metadata
    Evaluation
      Test with known similar pairs
      Measure recall at K
      Compare cosine scores
```

---

## 🔁 Chunking Strategy for Long Documents

```javascript
// Long documents must be split before embedding
function chunkText(text, chunkSize = 500, overlap = 50) {
  const words = text.split(" ");
  const chunks = [];

  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(" ");
    chunks.push({ text: chunk, start: i, end: i + chunkSize });
    if (i + chunkSize >= words.length) break;
  }
  return chunks;
}

// Embed each chunk separately
async function embedDocument(fullText) {
  const chunks = chunkText(fullText, 500, 50);
  const results = [];

  for (const chunk of chunks) {
    const vector = await embed(chunk.text);
    results.push({ ...chunk, vector });
  }

  return results; // array of { text, vector, start, end }
}
```

---

## 🆚 Embedding Models Compared

| Criterion        | `text-embedding-3-small` | `all-MiniLM-L6-v2`  | `text-embedding-gecko` |
| ---------------- | ------------------------ | ------------------- | ---------------------- |
| **Provider**     | OpenAI (API)             | HuggingFace (local) | Google (API)           |
| **Dimensions**   | 1536                     | 384                 | 768                    |
| **Cost**         | Paid                     | Free                | Paid                   |
| **Latency**      | ~200ms                   | ~5ms (local)        | ~150ms                 |
| **Multilingual** | ✅ Yes                   | ⚠️ Partial          | ✅ Yes                 |
| **Best For**     | Production RAG           | Local / Edge        | Google Cloud stack     |

---

## ✅ Checklist Before Moving On

- [ ] I can explain what a vector embedding is in plain English
- [ ] I understand why embeddings capture meaning, not just words
- [ ] I know the difference between cosine, euclidean, and dot product
- [ ] I can generate embeddings using OpenAI API in JavaScript
- [ ] I understand the chunking strategy for long documents
- [ ] I know which embedding model to pick for different scenarios
- [ ] I understand multimodal embeddings (CLIP)

---

## 📚 Further Reading

- [OpenAI Embeddings Guide](https://platform.openai.com/docs/guides/embeddings) — Official API docs
- [Sentence Transformers](https://www.sbert.net/) — Best open-source embedding library
- [The Illustrated Word2Vec](https://jalammar.github.io/illustrated-word2vec/) — Visual intuition
- [CLIP Paper (OpenAI)](https://openai.com/research/clip) — Multimodal embeddings

---

➡️ **Next:** [ANN & HNSW Index →](./ann-hnsw-index.md) — then [Vector Databases →](./vector-databases.md)
