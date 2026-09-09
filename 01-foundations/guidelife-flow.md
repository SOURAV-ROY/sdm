---
title: Guidelife Flow
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/CODING-STANDARDS
  - foundations/design-patterns
---

# 🗺️ System Design Mastery — Complete Guide Life Flow

<DifficultyBadge level="beginner" />

> A **visual map of the entire curriculum** — understand what to learn, in what order, and why. Whether you're a beginner, a backend engineer, an interview candidate, or a researcher, this page is your starting point.

---

## 🌐 Big Picture — What Is This Repository?

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    SYSTEM DESIGN MASTERY (SDM)                          │
│                                                                         │
│  A free, open-source documentation platform that teaches you how to    │
│  design the systems powering Google, Netflix, Uber, WhatsApp & more.   │
│                                                                         │
│  📚 12 Levels  ·  88+ Markdown Files  ·  18,000+ Lines of Content      │
│  🏗️ 14 Real-World Systems  ·  100+ Mermaid Diagrams  ·  Live on Vercel │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🔭 Full Curriculum Overview (All 12 Levels)

```mermaid
graph TD
    START([🚀 Start Here]) --> SETUP{Already set up?}
    SETUP -- No --> CLONE["git clone + npm install + npm run dev"]
    SETUP -- Yes --> L1
    CLONE --> L1

    L1["📡 Level 1 — Foundations\nNetworking · DNS · Load Balancing\nProtocols · Architecture Patterns"]
    L2["📈 Level 2 — Scalability\nCAP Theorem · Horizontal vs Vertical\nScaling 1 → 1 Billion Users"]
    L3["🗄️ Level 3 — Databases\nSQL vs NoSQL · Sharding · Replication\nVector DBs · Embeddings · RAG · LLMs & AI Agents"]
    L4["⚡ Level 4 — Caching\nRedis · CDN · Cache Patterns\nEviction Policies"]
    L5["📨 Level 5 — Messaging\nKafka · RabbitMQ · Pub-Sub\nDead Letter Queues"]
    L6["🧩 Level 6 — Microservices\nAPI Gateways · gRPC · Service Mesh\nRole-Menu-Permission Design"]
    L7["🌍 Level 7 — Real-World Systems\n14 Architectures: Uber · Netflix · WhatsApp\nInstagram · TikTok · GitHub · Airbnb · more"]
    L8["🎯 Level 8 — Case Studies\nURL Shortener · Chat App · Netflix Deep Dive\nInterview Frameworks & Templates"]
    L9["🔷 Level 9 — Design Patterns\nCircuit Breaker · Saga · Event Sourcing\nIdempotency · Exponential Backoff"]
    L10["📊 Level 10 — Monitoring\nLatency Percentiles · Error Rate Alerts\nRealtime Dashboards · SLOs"]
    L11["🔬 Level 11 — Academic Research\nFinding a Research Niche\nSeminal Papers · PhD Flow"]
    L12["🤖 LLMs & AI Agents\nTransformer · Self-Attention · KV Cache\nAgent Loops · Tool Use · RAG vs Fine-tuning"]

    L1 --> L2 --> L3 --> L4 --> L5 --> L6
    L3 --> L12
    L6 --> L7
    L7 --> L8
    L7 --> L9
    L7 --> L10
    L9 --> L11
    L10 --> L11

    style START fill:#7c6af7,color:#fff,stroke:none
    style L1 fill:#2dd4bf,color:#111,stroke:none
    style L2 fill:#34d399,color:#111,stroke:none
    style L3 fill:#60a5fa,color:#111,stroke:none
    style L4 fill:#f59e0b,color:#111,stroke:none
    style L5 fill:#f87171,color:#111,stroke:none
    style L6 fill:#a78bfa,color:#111,stroke:none
    style L7 fill:#fb923c,color:#111,stroke:none
    style L8 fill:#e879f9,color:#111,stroke:none
    style L9 fill:#38bdf8,color:#111,stroke:none
    style L10 fill:#4ade80,color:#111,stroke:none
    style L11 fill:#c084fc,color:#fff,stroke:none
    style L12 fill:#f472b6,color:#111,stroke:none
```

---

## 🎯 Choose Your Learning Path

### 🟢 Path A — The Beginner (0–2 years experience)

> **Goal**: Understand how the internet and large-scale systems actually work.  
> **Time**: 4–6 weeks · 2–3 hours/week

```mermaid
graph LR
    A["Level 1\nFoundations"] --> B["Level 2\nScalability"]
    B --> C["Level 3\nDatabases\nSQL/NoSQL basics"]
    C --> D["Level 7\nReal-World Systems\nURL Shortener + Twitter"]
    D --> E["Level 8\nCase Studies\n8-Step Framework"]

    style A fill:#2dd4bf,color:#111,stroke:none
    style B fill:#34d399,color:#111,stroke:none
    style C fill:#60a5fa,color:#111,stroke:none
    style D fill:#fb923c,color:#111,stroke:none
    style E fill:#e879f9,color:#111,stroke:none
```

**Key topics to focus on:**

- `networking.md` — TCP/IP, HTTP/HTTPS, DNS basics
- `what-happens-when-you-type-google.md` — end-to-end request journey
- `high-level-architecture.md` — boxes, arrows, and components
- `scaling-1-to-1-billion.md` — how systems grow
- `database-management.md` — when to use SQL vs NoSQL

---

### 🟡 Path B — The Intermediate Engineer (2–5 years)

> **Goal**: Master distributed systems, event-driven design, and backend complexity.  
> **Time**: 3–4 weeks · 4–5 hours/week

```mermaid
graph LR
    A["Level 3\nDatabases\nSharding + Replication"] --> B["Level 4\nCaching\nRedis + CDN"]
    B --> C["Level 5\nMessaging\nKafka + DLQ"]
    C --> D["Level 6\nMicroservices\ngRPC + API Gateway"]
    D --> E["Level 7\nReal-World\nUber + WhatsApp"]
    E --> F["Level 9\nDesign Patterns\nCircuit Breaker · Saga"]

    style A fill:#60a5fa,color:#111,stroke:none
    style B fill:#f59e0b,color:#111,stroke:none
    style C fill:#f87171,color:#111,stroke:none
    style D fill:#a78bfa,color:#111,stroke:none
    style E fill:#fb923c,color:#111,stroke:none
    style F fill:#38bdf8,color:#111,stroke:none
```

**Key topics to focus on:**

- `database-sharding.md` — shard strategies, hot spots
- `cdn-optimization.md` — edge caching, cache-control headers
- `dead-letter-queues.md` — resilient async processing
- `grpc.md` — binary protocol, protobuf, streaming
- `circuit-breakers.md` — fault isolation in microservices
- `saga-pattern.md` — distributed transactions

---

### 🔴 Path C — The Interview Candidate (2–3 weeks sprint)

> **Goal**: Ace the FAANG system design interview.  
> **Time**: 2–3 weeks · 5–6 hours/week

```mermaid
graph LR
    A["Level 8\nCase Studies\n8-Step Framework first"] --> B["Level 7\nReal-World Systems\nPractice 5–10 designs"]
    B --> C["Level 12\nInterview Prep\nAll 20 topic guides"]
    C --> D["Level 9\nDesign Patterns\nReliability patterns"]
    D --> E["Mock Practice\nRecord yourself\n45 min per system"]

    style A fill:#e879f9,color:#111,stroke:none
    style B fill:#fb923c,color:#111,stroke:none
    style C fill:#7c6af7,color:#fff,stroke:none
    style D fill:#38bdf8,color:#111,stroke:none
    style E fill:#4ade80,color:#111,stroke:none
```

**Must-practice systems (Level 7):**

| Priority | System              | Key Concept                         |
| -------- | ------------------- | ----------------------------------- |
| ⭐⭐⭐   | URL Shortener       | Hashing, redirection, analytics     |
| ⭐⭐⭐   | Twitter / X         | Fan-out, timeline, feed ranking     |
| ⭐⭐⭐   | WhatsApp            | WebSocket, message ordering, E2E    |
| ⭐⭐⭐   | Uber                | Geo-spatial, matching, real-time    |
| ⭐⭐⭐   | Netflix             | CDN, video encoding, recommendation |
| ⭐⭐     | Notification System | 1B/day, fan-out, multi-channel      |
| ⭐⭐     | Instagram           | Photo storage, CDN, social graph    |
| ⭐⭐     | YouTube             | Upload pipeline, HLS streaming      |
| ⭐       | Google Search       | Crawling, indexing, ranking         |
| ⭐       | TikTok              | Recommendation engine, ML pipeline  |

---

### 🟣 Path D — The Tech Lead / Architect

> **Goal**: Design production-grade, observable, and resilient systems.  
> **Time**: Ongoing · 2–3 hours/week

```mermaid
graph LR
    A["Level 6\nMicroservices\nService Mesh + Sidecars"] --> B["Level 9\nDesign Patterns\nDistributed Reliability"]
    B --> C["Level 10\nMonitoring\nSLOs + Tracing"]
    C --> D["Level 3 AI Track\nLLMs + AI Agents\nProduction RAG systems"]
    D --> E["Level 11\nAcademic Research\nSeminal Papers"]

    style A fill:#a78bfa,color:#111,stroke:none
    style B fill:#38bdf8,color:#111,stroke:none
    style C fill:#4ade80,color:#111,stroke:none
    style D fill:#f472b6,color:#111,stroke:none
    style E fill:#c084fc,color:#fff,stroke:none
```

---

### 🤖 Path E — The AI / ML Engineer

> **Goal**: Architect AI-powered systems with LLMs, RAG, and multi-agent pipelines.  
> **Time**: 2–3 weeks · 3–4 hours/week

```mermaid
graph LR
    A["Level 3\nVector Embeddings\nHow meaning becomes numbers"] --> B["Level 3\nVector Databases\nPinecone · Weaviate · FAISS"]
    B --> C["Level 3\nRAG Pattern\nGiving LLMs reliable memory"]
    C --> D["Level 3\nLLMs & AI Agents\nTransformer · Agent Loops · Tool Use"]
    D --> E["Level 7\nAI Real-World\nTikTok Recommendation\nGoogle Search Architecture"]

    style A fill:#60a5fa,color:#111,stroke:none
    style B fill:#60a5fa,color:#111,stroke:none
    style C fill:#60a5fa,color:#111,stroke:none
    style D fill:#f472b6,color:#111,stroke:none
    style E fill:#fb923c,color:#111,stroke:none
```

---

## 📦 What's Inside Each Level

### Level 1 — Foundations

> The bedrock. Never skip this.

| File                                   | What You Learn                                     |
| -------------------------------------- | -------------------------------------------------- |
| `networking.md`                        | TCP/IP, UDP, HTTP/HTTPS, TLS handshake             |
| `dns-lookup.md`                        | Full DNS resolution from browser to root           |
| `load-balancing-algorithms.md`         | Round Robin, Consistent Hashing, Least Connections |
| `protocols-communication.md`           | REST, WebSockets, gRPC, MQTT — when to use each    |
| `high-level-architecture.md`           | Components: LB, DB, Cache, CDN, Queue              |
| `design-patterns.md`                   | Proxy, Reverse Proxy, Sidecar, Ambassador          |
| `what-happens-when-you-type-google.md` | Full end-to-end request journey                    |
| `fault-tolerance-crashes.md`           | Graceful degradation, failover                     |
| `clustering-fundamentals.md`           | Active-passive vs active-active                    |
| `native-mobile-stacks.md`              | iOS, Android architecture patterns                 |

---

### Level 2 — Scalability

| File                        | What You Learn                               |
| --------------------------- | -------------------------------------------- |
| `scaling-1-to-1-billion.md` | 8 growth stages with trade-offs at each tier |

**Key concepts**: Horizontal scaling, vertical scaling, CAP Theorem, consistency models, stateless services.

---

### Level 3 — Databases & AI Data Systems

| File                       | What You Learn                                                           |
| -------------------------- | ------------------------------------------------------------------------ |
| `database-management.md`   | SQL vs NoSQL, when to use each                                           |
| `database-sharding.md`     | Range, hash, directory-based sharding                                    |
| `vector-databases.md`      | Storing & searching meaning with Pinecone/Weaviate                       |
| `vector-embeddings.md`     | How text → vectors, cosine similarity, chunking                          |
| `ann-hnsw-index.md`        | How HNSW finds nearest neighbors in milliseconds                         |
| `similarity-metrics.md`    | Euclidean vs Cosine vs Dot Product                                       |
| `faiss-vector-database.md` | Meta's billion-scale vector search library                               |
| `rag-pattern.md`           | Retrieval-Augmented Generation end-to-end                                |
| `llm-ai-agents.md`         | **Transformer internals, AI Agent loops, tool use, multi-agent systems** |

---

### Level 4 — Caching

| File                  | What You Learn                                  |
| --------------------- | ----------------------------------------------- |
| `cdn-optimization.md` | CDN topology, cache-control, purging strategies |

**Key concepts**: Cache-aside, write-through, write-behind, TTL, Redis data structures, eviction (LRU/LFU).

---

### Level 5 — Messaging & Queues

| File                    | What You Learn                                       |
| ----------------------- | ---------------------------------------------------- |
| `README.md`             | Kafka, RabbitMQ, SQS — when to pick which            |
| `dead-letter-queues.md` | DLQ patterns, retry strategies, poison pill handling |

**Key concepts**: Pub/Sub, consumer groups, at-least-once vs exactly-once delivery, backpressure.

---

### Level 6 — Microservices

| File                      | What You Learn                             |
| ------------------------- | ------------------------------------------ |
| `grpc.md`                 | Protobuf, streaming RPCs, load balancing   |
| `role-menu-permission.md` | Enterprise RBAC/ABAC access control design |

**Key concepts**: API Gateway, service mesh, sidecar proxy, service discovery, bulkhead pattern.

---

### Level 7 — Real-World Systems (14 deep dives)

```mermaid
graph TD
    RW["🌍 Real-World Systems"] --> A["URL Shortener\nBase62 hashing"]
    RW --> B["Twitter Clone\nFan-out · Timeline"]
    RW --> C["WhatsApp\nWebSocket · E2E Encryption"]
    RW --> D["Uber\nGeo-spatial · Driver matching"]
    RW --> E["Netflix\nCDN · HLS · Recommendation"]
    RW --> F["Notification System\n1 Billion/day fan-out"]
    RW --> G["Instagram\nPhoto CDN · Social Graph"]
    RW --> H["Amazon\nE-commerce · Inventory"]
    RW --> I["YouTube\nVideo pipeline · HLS"]
    RW --> J["Google Search\nCrawl · Index · Rank"]
    RW --> K["GitHub\nGit storage · CI/CD"]
    RW --> L["TikTok\nML Recommendation Engine"]
    RW --> M["Candy Crush\nGame state · 1B users"]
    RW --> N["Airbnb\nAvailability · Booking · Geo"]

    style RW fill:#fb923c,color:#111,stroke:none
```

---

### Level 8 — Case Studies & Interview Prep

| File                            | What You Learn                         |
| ------------------------------- | -------------------------------------- |
| `01-url-shortener.md`           | Full interview walkthrough — 8 steps   |
| `02-chat-application.md`        | Real-time messaging design interview   |
| `03-netflix-video-streaming.md` | Video platform interview strategy      |
| `how-to-manage-case-studies.md` | How to structure your own case studies |

---

### Level 9 — Design Patterns

| File                          | What You Learn                                 |
| ----------------------------- | ---------------------------------------------- |
| `circuit-breakers.md`         | Fault isolation — Open/Half-open/Closed states |
| `saga-pattern.md`             | Distributed transactions without 2PC           |
| `event-sourcing.md`           | Append-only event log as source of truth       |
| `idempotency-keys.md`         | Safe retries in payment and messaging systems  |
| `exponential-backoff.md`      | Smart retry logic with jitter                  |
| `system-design-connection.md` | Connecting patterns to real-world decisions    |

---

### Level 10 — Monitoring & Observability

| File                          | What You Learn                      |
| ----------------------------- | ----------------------------------- |
| `latency-percentiles.md`      | P50 / P95 / P99 — why averages lie  |
| `error-rate-alerts.md`        | Setting meaningful alert thresholds |
| `realtime-dashboards.md`      | Grafana-style dashboard design      |
| `transaction-success-rate.md` | SLI/SLO for payment critical paths  |

---

### Level 11 — Academic Research

| File        | What You Learn                                     |
| ----------- | -------------------------------------------------- |
| `README.md` | How to find a research niche, read papers, publish |

**Seminal Papers**: Google Bigtable, Dynamo, MapReduce, Spanner, Raft, Kafka — the papers that built the internet.

---

### Level 12 — Interview Prep (20 deep-dive topic guides)

> Located in `12-interview-prep/` — the most comprehensive section for FAANG prep.

| Guide                            | Topic                                      |
| -------------------------------- | ------------------------------------------ |
| `requirements-clarification.md`  | How to ask the right questions             |
| `back-of-envelope-estimation.md` | DAU → RPS → Storage math                   |
| `high-level-design.md`           | Drawing the right boxes                    |
| `deep-dive-detailed-design.md`   | Schema, APIs, data models                  |
| `database-scaling.md`            | Read replicas, sharding, CQRS              |
| `caching.md`                     | Cache layers, strategies, Redis            |
| `load-balancing.md`              | Algorithms, health checks, sticky sessions |
| `message-queues.md`              | Kafka vs SQS vs RabbitMQ                   |
| `microservices.md`               | Decomposition, contracts, versioning       |
| `consistency-patterns.md`        | Strong vs eventual vs causal               |
| `rate-limiting.md`               | Token bucket, leaky bucket, sliding window |
| `network-protocols.md`           | HTTP/2, gRPC, WebSocket, SSE               |
| `security.md`                    | AuthN/AuthZ, OAuth 2.0, JWT, TLS           |
| `monitoring-observability.md`    | Metrics, logs, traces — the 3 pillars      |
| `storage-systems.md`             | Object, block, file — S3, EBS, NFS         |
| `databases.md`                   | Full DB selection guide                    |
| `trade-offs.md`                  | The core system design mindset             |
| `wrap-up.md`                     | How to end an interview strongly           |
| `insiders-guide.md`              | What interviewers actually look for        |

---

## 🔁 The System Design Thinking Loop

Every good system design follows this loop. Internalize it:

```mermaid
graph LR
    A["1️⃣ Clarify\nRequirements"] --> B["2️⃣ Estimate\nScale & Numbers"]
    B --> C["3️⃣ High-Level\nDesign"]
    C --> D["4️⃣ Deep Dive\nSchema · APIs"]
    D --> E["5️⃣ Scalability\nBottlenecks"]
    E --> F["6️⃣ Reliability\nFailure Modes"]
    F --> G["7️⃣ Trade-offs\nExplain Your Choices"]
    G --> H["8️⃣ Review\n& Wrap-up"]
    H -.->|"Next design\niteration"| A

    style A fill:#7c6af7,color:#fff,stroke:none
    style H fill:#4ade80,color:#111,stroke:none
```

---

## 🛠️ Local Setup — Get Running in 3 Minutes

```bash
# 1. Clone the repository
git clone https://github.com/SOURAV-ROY/sdm.git
cd sdm

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
# → Open http://localhost:5173

# 4. Build for production
npm run build

# 5. Format all files
npm run format
```

---

## ⌨️ Navigation Tips

| Action               | How                                                            |
| -------------------- | -------------------------------------------------------------- |
| Search any topic     | Press `Ctrl + K` (or `Cmd + K` on Mac)                         |
| Jump to a section    | Use the right-side **On This Page** outline                    |
| Browse all modules   | Use the left **Sidebar** — all levels listed                   |
| See the full roadmap | Visit [roadmap.md](../roadmap.md)                              |
| Browse on GitHub     | [github.com/SOURAV-ROY/sdm](https://github.com/SOURAV-ROY/sdm) |
| Live hosted site     | [souravsdm.vercel.app](https://souravsdm.vercel.app)           |

---

## 🧠 Study Tips That Actually Work

| ✅ Do This                                           | ❌ Avoid This                                |
| ---------------------------------------------------- | -------------------------------------------- |
| Draw diagrams from memory after reading              | Highlighting without thinking                |
| Design each system 3+ times improving each pass      | Reading once and moving on                   |
| Use the Feynman Technique — explain it out loud      | Memorizing definitions                       |
| Keep a 1-page design journal per system              | Skipping estimations                         |
| Time-box: 5min clarify → 10min HLD → 15min deep dive | Starting with solutions before requirements  |
| Record yourself for 45min mock sessions              | Designing in isolation without failure cases |

---

<div align="center">

**You now have the full map. Pick your path and start.**

[🚀 Level 1 — Foundations](./README.md) · [🎯 Level 12 — Interview Prep](../12-interview-prep/README.md) · [🤖 LLMs & AI Agents](../03-databases/llm-ai-agents.md)

[🌐 Live Site](https://souravsdm.vercel.app) · [⭐ Star on GitHub](https://github.com/SOURAV-ROY/sdm)

Made with ❤️ by [Sourav Roy](https://github.com/SOURAV-ROY)

</div>
