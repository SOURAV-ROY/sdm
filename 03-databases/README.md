---
title: README
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
---

# 🗄️ Level 3 — Databases

<DifficultyBadge level="intermediate" />

> The right database choice can make or break your system.

---

## 3.1 SQL vs NoSQL

### Comparison at a Glance

| Feature          | SQL (Relational)      | NoSQL (Non-Relational)      |
| ---------------- | --------------------- | --------------------------- |
| **Structure**    | Tables (Rows/Columns) | Documents, Key-Value, Graph |
| **Schema**       | Fixed / Predefined    | Flexible / Dynamic          |
| **Scaling**      | Vertical (mostly)     | Horizontal (natively)       |
| **Transactions** | ACID (Strong)         | BASE (Soft)                 |

### 💻 JS Example: Query Styles

Compare how you fetch a user in different worlds:

```javascript
// SQL (e.g., using pg or mysql2)
const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);

// NoSQL (e.g., using Mongoose/MongoDB)
const user = await User.findOne({ email: email });
```

---

## 3.2 Database Replication

Replication ensures you have multiple copies of data for high availability and read scalability.

### Primary-Replica (Master-Slave)

```mermaid
graph TD
    User((Client)) -->|Write| P[(Primary DB)]
    P -->|Sync/Async Sync| R1[(Replica 1)]
    P -->|Sync/Async Sync| R2[(Replica 2)]
    User -->|Read Queries| R1
    User -->|Read Queries| R2

    style P fill:#f96,stroke:#333,stroke-width:2px
```

---

## 3.3 Database Sharding (Partitioning)

Sharding splits a large dataset across multiple database instances horizontally.

### Horizontal Split

```mermaid
graph LR
    subgraph Range [By User ID Range]
    LB{Shard Key} --> S1[Shard 1: ID 1-1k]
    LB --> S2[Shard 2: ID 1k-2k]
    LB --> S3[Shard 3: ID 2k+]
    end
```

---

## 3.4 Indexes

Indexes speed up reads but slow down writes. Think of them as the index at the back of a textbook.

### B-Tree Visualization (Conceptual)

```mermaid
graph TD
    Root((Root: 50))
    Root --> L1((Left: 25))
    Root --> R1((Right: 75))
    L1 --> LL((10, 20))
    L1 --> LR((30, 40))
    R1 --> RL((60, 70))
    R1 --> RR((80, 90))
```

---

## 3.5 ACID Transactions

ACID properties ensure database reliability.

### 💻 JS Example: ACID Transaction logic

Conceptual logic for a bank transfer to demonstrate **Atomicity**.

```javascript
async function transferMoney(amount, fromId, toId) {
  const session = await db.startSession();
  try {
    session.startTransaction();

    // 1. Deduct from sender
    await Accounts.update(fromId, { $inc: { balance: -amount } }, { session });

    // 2. Add to receiver
    await Accounts.update(toId, { $inc: { balance: amount } }, { session });

    // Commit both or none
    await session.commitTransaction();
  } catch (error) {
    // Rollback if anything fails
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}
```

---

## 3.6 Choosing the Right Database

### Decision Flowchart

```mermaid
flowchart TD
    Q1{Is data highly relational?}
    Q1 -- Yes --> Q2{Need ACID?}
    Q2 -- Yes --> SQL[PostgreSQL / MySQL]
    Q2 -- No --> NoSQL1[MongoDB / DocumentDB]

    Q1 -- No --> Q3{Use Case?}
    Q3 -- Caching --> Redis[Redis]
    Q3 -- Search --> ES[Elasticsearch]
    Q3 -- Analytics --> Cassandra[Cassandra / ClickHouse]
    Q3 -- Relationships --> Neo4j[Neo4j]
    Q3 -- AI Similarity --> VDB[Pinecone / Qdrant / Weaviate]
```

---

## ✅ Checklist Before Moving On

- [ ] I know when to pick SQL vs NoSQL
- [ ] I can explain primary-replica replication
- [ ] I understand sharding vs indexing
- [ ] I can implement basic transaction logic
- [ ] I can explain what a distributed database is and the CAP theorem
- [ ] I understand what a Vector Database is and when to use one
- [ ] I can explain what a vector embedding is and how it captures meaning
- [ ] I understand ANN search and how HNSW enables fast similarity lookup
- [ ] I understand the RAG pattern and why it solves LLM hallucinations
- [ ] I can choose between Cosine, Euclidean, and Dot Product metrics
- [ ] I understand when to use FAISS vs a managed Vector Database
- [ ] I can explain how LLMs work (Transformer, attention, KV Cache)
- [ ] I understand what an AI Agent is and how the ReAct loop works
- [ ] I know the difference between RAG, Fine-tuning, and Agents

---

## 3.7 Distributed Databases

> How to scale databases horizontally across multiple nodes while managing consistency, availability, and partitions.

📄 **[Read the full Distributed Databases guide →](./distributed-databases.md)**

Covers: Core concepts, CAP Theorem, Architecture, Replication vs Partitioning, Two-Phase Commit (2PC) and examples like DynamoDB, Cassandra, and Spanner.

---

## 3.8 Vector Databases

> Store and search _meaning_, not just values. Essential for AI-powered apps.

📄 **[Read the full Vector Database guide →](./vector-databases.md)**

Covers: embeddings, ANN search, HNSW index, RAG pattern, Pinecone / Qdrant / ChromaDB, semantic search examples.

---

## 3.9 Vector Embeddings

> How raw data (text, images, audio) is converted into numbers that capture _meaning_.

📄 **[Read the full Vector Embeddings guide →](./vector-embeddings.md)**

Covers: one-hot vs dense embeddings, cosine / euclidean / dot-product similarity, OpenAI API, local models, chunking strategy, multimodal CLIP embeddings.

---

## 3.10 ANN & HNSW Index

> How vector databases search billions of points in milliseconds.

📄 **[Read the full ANN & HNSW Index guide →](./ann-hnsw-index.md)**

Covers: why brute-force KNN fails at scale, how HNSW layers work, IVF clustering, M / ef_construction / ef_search tuning, Product Quantization, memory estimation, and benchmark data.

---

## 3.11 RAG Pattern

> Retrieval-Augmented Generation: Giving LLMs a reliable memory and ending hallucinations.

📄 **[Read the full RAG Pattern guide →](./rag-pattern.md)**

Covers: RAG architecture, query vs ingestion phases, code examples, hybrid search, reranking, and when to use RAG vs Fine-Tuning.

---

## 3.12 Similarity Metrics

> Choosing the right "ruler" to measure distance in vector space.

📄 **[Read the full Similarity Metrics guide →](./similarity-metrics.md)**

Covers: Euclidean (L2), Cosine Similarity, Dot Product, Math intuition, visualization, and the impact of normalization.

---

## 3.13 FAISS Vector Library

> The high-performance C++ engine behind billion-scale semantic search.

📄 **[Read the full FAISS guide →](./faiss-vector-database.md)**

Covers: Why it's a library and not a database server, Index types (IVF, PQ), GPU acceleration, and Python implementation examples.

---

## 3.14 LLMs & AI Agents

> How Large Language Models work under the hood, and how to build autonomous AI Agents that reason, plan, and act.

📄 **[Read the full LLMs & AI Agents guide →](./llm-ai-agents.md)**

Covers: Transformer architecture, self-attention math, KV Cache, prompt engineering (CoT, ReAct, ToT), AI Agent anatomy, memory systems, tool use / function calling, multi-agent topologies, production LLM system design, and key failure modes.

---

## 3.15 Data Storage Patterns

> The complete playbook for how data is structured, replicated, and served across modern systems.

📄 **[Read the full Data Storage Patterns guide →](./data-storage-patterns.md)**

Covers: Normalization vs Denormalization, Key-Value / Document / Wide-Column / Graph stores, CQRS, Event Sourcing, Data Lake vs Data Warehouse, Replication patterns (Primary-Replica, Multi-Primary, Quorum), Caching patterns (Cache-Aside, Write-Through, Write-Behind), Polyglot Persistence, Lambda vs Kappa Architecture, and a full pattern selection decision guide.

---

## 🧠 Knowledge Check

<Quiz quiz-id="03-databases-replication-sharding" />

---

➡️ **Next:** [Level 4 — Caching](../04-caching/README.md)
