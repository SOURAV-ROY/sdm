---
title: How I Learned System Design — Complete Guide
prev: false
next: false
related:
  - foundations/high-level-architecture
  - foundations/networking
  - foundations/clustering-fundamentals
  - scalability/scaling-1-to-1-billion
  - caching/caching
  - databases/database-management
---

<script setup>
const learningPlaygroundCode = `// Interactive 6-Stage System Design Simulator
// Click "Run Code" to trace a full request lifecycle from DNS & CDN to Async Workers!

// Stage 1: DNS & CDN Edge Cache
const dnsRecords = { "api.shop.dev": "203.0.113.10", "cdn.shop.dev": "198.51.100.77" };
const cdnEdge = new Map([
  ["/images/keyboard.webp", { sizeKb: 38, pop: "Tokyo-NRT", ttl: 3600 }]
]);

// Stage 2: Stateless API Cluster + Health-Checked Round-Robin Load Balancer
const apiCluster = [
  { id: "api-node-1", healthy: true, served: 0 },
  { id: "api-node-2", healthy: false, served: 0 }, // Simulated server crash!
  { id: "api-node-3", healthy: true, served: 0 },
];
let lbCursor = 0;

function routeToHealthyNode() {
  const healthy = apiCluster.filter((n) => n.healthy);
  if (healthy.length === 0) throw new Error("503 Service Unavailable");
  const target = healthy[lbCursor % healthy.length];
  lbCursor++;
  target.served++;
  return target.id;
}

// Stage 3 & 4: Redis Cache-Aside + Primary/Replica Database Split
const redisCache = new Map(); // key -> { value, expiresAt }
const primaryDB = new Map([
  ["prod:42", { id: 42, name: "Mechanical Keyboard", price: 129, version: 1 }]
]);
const replicaDB = new Map([
  ["prod:42", { id: 42, name: "Mechanical Keyboard", price: 129, version: 1 }]
]);
let clockMs = 1000;

// Stage 5: Async Message Queue (Kafka / SQS)
const eventQueue = [];

function fetchStaticAsset(path) {
  if (cdnEdge.has(path)) {
    const asset = cdnEdge.get(path);
    return { status: 200, source: "CDN_EDGE_HIT", pop: asset.pop, latencyMs: 6 };
  }
  return { status: 200, source: "ORIGIN_S3_FETCH", latencyMs: 165 };
}

function getProduct(productId) {
  const node = routeToHealthyNode();
  const key = "prod:" + productId;
  const entry = redisCache.get(key);

  if (entry && entry.expiresAt > clockMs) {
    return { node, source: "REDIS_CACHE_HIT", latencyMs: 2, product: entry.value };
  }

  // Cache miss -> query Read Replica and warm cache with TTL
  const row = replicaDB.get(key) || null;
  if (row) {
    redisCache.set(key, { value: row, expiresAt: clockMs + 5000 });
  }
  return { node, source: "READ_REPLICA_MISS", latencyMs: 42, product: row };
}

function updatePrice(productId, newPrice) {
  const node = routeToHealthyNode();
  const key = "prod:" + productId;
  const current = primaryDB.get(key);
  const updated = { ...current, price: newPrice, version: current.version + 1 };

  // Write to Primary DB -> Replicate -> Invalidate stale Cache -> Enqueue async work
  primaryDB.set(key, updated);
  replicaDB.set(key, { ...updated });
  redisCache.delete(key);
  eventQueue.push({ type: "PRICE_DROPPED", productId, oldPrice: current.price, newPrice });

  return { node, status: "200_OK", cacheInvalidated: key, queuedJobs: eventQueue.length };
}

function processBackgroundWorkers() {
  const results = [];
  while (eventQueue.length > 0) {
    const job = eventQueue.shift();
    results.push("Worker processed " + job.type + " for #" + job.productId + " ($" + job.oldPrice + " -> $" + job.newPrice + ")");
  }
  return results;
}

log("=== Stage 1: DNS & CDN Edge ===");
log("DNS lookup api.shop.dev ->", dnsRecords["api.shop.dev"]);
log("CDN fetch /images/keyboard.webp ->", fetchStaticAsset("/images/keyboard.webp"));

log("\\n=== Stage 2 & 3: Load Balancer Failover + Cache-Aside ===");
log("Read #1 (cold cache):", getProduct(42));
log("Read #2 (warm cache):", getProduct(42));

log("\\n=== Stage 4 & 5: Primary Write, Invalidation & Async Queue ===");
log("Write price drop:", updatePrice(42, 99));
log("Read #3 (reloads fresh from Replica):", getProduct(42));
log("Async worker drain:", processBackgroundWorkers());
log("\\nNode request counts (notice crashed api-node-2 received 0):", apiCluster);`;
</script>

# 🧭 How I Learned System Design — Complete Guide

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** System design is not about memorizing 50 cloud buzzwords at once — it is a **6-stage chain of bottlenecks and solutions** where every new component (CDN, Load Balancer, Cache, Replica, Shard, Queue) exists because the previous layer hit a physical limit.

When most developers start learning system design, it feels like drinking from a firehose: _Kafka, Redis, Consistent Hashing, CAP Theorem, Sharding, Kubernetes, Reverse Proxies_ — where do you even begin?

Think of building a scalable application like opening a neighborhood coffee shop that unexpectedly goes viral worldwide:

1. **Basics (Networking, DNS & CDN)** — Put your shop on the map (**DNS**), pick reliable delivery (**TCP** vs. **UDP**), and open grab-and-go kiosks in every city (**CDN**).
2. **Scaling & Load Balancing** — One barista hits a speed limit (**Vertical Scaling**), so you hire a team of baristas (**Horizontal Scaling**) with a host at the door (**Load Balancer**).
3. **Caching** — Instead of grinding fresh beans from the warehouse for every iced coffee, keep the top 20% popular drinks on a chilled counter shelf (**Redis Cache**).
4. **Databases (SQL, NoSQL, Replication & Sharding)** — Keep a strict financial ledger (**SQL**), a fast recipe notebook (**NoSQL**), separate order-taking from record-keeping (**Read Replicas**), and split giant binders by A–Z (**Sharding**).
5. **Distributed Systems & Queues** — Handle network blackouts gracefully (**CAP Theorem**) and hand slow tasks (roasting beans, printing receipts) to a back-of-house ticket rail (**Message Queue**) so customers never wait at the register.
6. **Real-World Assembly** — Combine the right pieces for the exact workload instead of over-engineering Day 1.

::: tip TL;DR — The 6-Stage System Design Learning Map

- **Learn in bottleneck order:** **1. Networking & CDN → 2. Scaling & Load Balancing → 3. Caching → 4. Databases & Sharding → 5. Distributed Systems (CAP & Queues) → 6. Real-World Case Studies.**
- **Estimate before you architect:** Calculate average/peak **QPS**, storage, and bandwidth first so every box on your diagram is justified by numbers.
- **Keep compute stateless:** Never lock user sessions or files inside app server RAM; externalize state to **Redis**, **SQL/NoSQL**, and **Object Storage (S3)**.
- **Evolve incrementally:** Start with a **Modular Monolith**, add caching and replicas when read latency climbs, and introduce queues/microservices only where scale or team coupling hurts.
  :::

---

## Quick Navigation

- [The Complete Learning Roadmap](#the-complete-learning-roadmap)
- [1. Start with the Basics: Networking, DNS & CDNs](#1-start-with-the-basics-networking-dns-cdns)
- [2. Scaling Your Application: Capacity Math, Load Balancing & Proxies](#2-scaling-your-application-capacity-math-load-balancing-proxies)
- [3. Caching Strategies: Speeding Up Reads & Protecting Databases](#3-caching-strategies-speeding-up-reads-protecting-databases)
- [4. Dive into Databases: SQL vs. NoSQL, Replication & Sharding](#4-dive-into-databases-sql-vs-nosql-replication-sharding)
- [5. Understand Distributed Systems: CAP, Queues & Microservices](#5-understand-distributed-systems-cap-queues-microservices)
- [6. Interactive End-to-End Playground & Real-World Use Cases](#6-interactive-end-to-end-playground-real-world-use-cases)
- [7. Study Plan, Pitfalls & Knowledge Check](#7-study-plan-pitfalls-knowledge-check)

---

## The Complete Learning Roadmap

Each stage unlocks the mental model needed for the next stage. Follow this sequence from left to right:

```mermaid
flowchart LR
    S1["1. 🌐 Basics<br/>TCP/UDP · HTTP<br/>DNS · CDN"] --> S2["2. ⚖️ Scaling & LB<br/>Vertical vs Horizontal<br/>Proxies · Capacity Math"]
    S2 --> S3["3. ⚡ Caching<br/>Cache-Aside · Write Modes<br/>Redis · LRU/LFU"]
    S3 --> S4["4. 🗄️ Databases<br/>SQL vs NoSQL<br/>Replication · Sharding"]
    S4 --> S5["5. 🧩 Distributed Systems<br/>CAP Theorem · Queues<br/>Microservices"]
    S5 --> S6["6. 🌍 Real-World Design<br/>URL Shortener · Feeds<br/>Flash Sales · Payments"]
```

<div class="concept-grid">

<ConceptCard title="Stage 1: Internet Basics" icon="🌐" difficulty="beginner" :tags="['tcp/udp', 'dns', 'cdn']">
Understand how bytes travel from a browser to a server: IP routing, TCP vs. UDP, HTTPS encryption, DNS lookup chains, and global CDN edges.
</ConceptCard>

<ConceptCard title="Stage 2: Scaling & Load Balancing" icon="⚖️" difficulty="beginner" :tags="['scale-out', 'proxy', 'qps']">
Learn back-of-the-envelope QPS math, Vertical vs. Horizontal scaling, Forward vs. Reverse proxies, health checks, and stateless API pools.
</ConceptCard>

<ConceptCard title="Stage 3: Caching Strategies" icon="⚡" difficulty="beginner" :tags="['redis', 'cache-aside', 'ttl']">
Exploit the 80/20 rule using RAM caches: Cache-Aside, Read-Through, Write-Through, Write-Back, eviction policies, and TTL jitter.
</ConceptCard>

<ConceptCard title="Stage 4: Database Engineering" icon="🗄️" difficulty="intermediate" :tags="['acid', 'replication', 'sharding']">
Choose between SQL and NoSQL by access pattern, split writes and reads with Primary-Replica replication, and partition massive tables via sharding.
</ConceptCard>

<ConceptCard title="Stage 5: Distributed Systems" icon="📬" difficulty="intermediate" :tags="['cap', 'kafka', 'microservices']">
Master CAP/PACELC trade-offs under network partitions, smooth traffic bursts with Kafka/RabbitMQ queues, and decompose monoliths safely.
</ConceptCard>

<ConceptCard title="Stage 6: Real-World Assembly" icon="🏗️" difficulty="intermediate" :tags="['hld', 'use-cases', 'trade-offs']">
Combine all five layers to architect real systems like URL shorteners, flash-sale checkouts, video platforms, and payment ledgers.
</ConceptCard>

</div>

---

## 1. Start with the Basics: Networking, DNS & CDNs

Before drawing servers and databases, you must understand **how a user's device finds your server and exchanges data over the open internet**.

### 1.1 Network Protocols (`TCP/IP`, `UDP`, `HTTP/HTTPS`)

Every request across the internet rides on top of core transport and application protocols:

- **TCP/IP (Transmission Control Protocol / Internet Protocol):** Establishes a reliable connection via a 3-way handshake (`SYN → SYN-ACK → ACK`), numbers every packet, detects packet loss, and retransmits missing data in exact order. Ideal for **APIs, web pages, file transfers, and databases**.
- **UDP (User Datagram Protocol):** Connectionless, lightweight (8-byte header), fire-and-forget delivery with no handshakes or retransmission stalls. Ideal for **live video calls, multiplayer gaming, voice chat, DNS queries, and HTTP/3 (QUIC)**.
- **HTTP / HTTPS:** The application language of the web (`GET`, `POST`, status codes `200`, `404`, `503`). **HTTPS** wraps HTTP inside **TLS encryption** so third parties cannot read passwords, tokens, or payloads in transit.

<TradeOffTable
  left-title="TCP (Reliable Stream)"
  left-tagline="Ordered, acknowledged, connection-oriented"
  right-title="UDP (Fast Datagrams)"
  right-tagline="Zero handshake, lowest latency"
  :rows="[
    {
      label: 'Delivery Guarantee',
      left: '100% ordered delivery with automatic packet retries',
      right: 'Best-effort — lost packets are skipped without waiting',
      why: 'In a bank transfer or JSON payload, losing 1 byte corrupts the request. In a live 60 FPS video call, waiting 200 ms for an old frame causes jitter.'
    },
    {
      label: 'Connection Setup',
      left: 'Requires 3-way handshake (plus TLS) before sending data',
      right: 'Zero setup — sends packets immediately',
      why: 'Skipping handshake round trips makes UDP ideal for short DNS lookups and real-time telemetry.'
    },
    {
      label: 'Typical Use Cases',
      left: 'REST/GraphQL APIs, SQL connections, Checkout, Auth',
      right: 'Live streaming, WebRTC calls, Online gaming, DNS, HTTP/3',
      why: 'Pick TCP when correctness beats milliseconds; pick UDP when real-time freshness beats occasional packet loss.'
    }
  ]"
/>

### 1.2 DNS (Domain Name System) & CDNs (Content Delivery Networks)

1. **DNS (The Internet's Phonebook):** Humans type `api.myapp.com`; computers route packets to IP addresses like `203.0.113.42`. When a domain isn't cached locally (Browser → OS → Router → ISP Recursive Resolver), the resolver walks the hierarchy (**Root `.` → TLD `.com` → Authoritative Nameserver**) and caches the IP for its **TTL (Time-To-Live)**.
2. **CDN (Content Delivery Network):** Even with fast code, light takes ~150–250 ms to travel across an ocean. A **CDN** (Cloudflare, CloudFront, Fastly) places hundreds of **Edge Points of Presence (PoPs)** globally, caching static files (HTML, CSS, JS, images, video chunks) right next to end users.

```mermaid
sequenceDiagram
    autonumber
    participant User as "📱 User (Tokyo)"
    participant DNS as "🌐 DNS Resolver"
    participant Edge as "⚡ CDN Edge (Tokyo)"
    participant Origin as "🏛️ Origin Server (Virginia)"

    User->>DNS: Resolve cdn.app.com
    DNS-->>User: Return nearest Edge IP (Anycast)

    User->>Edge: GET /assets/hero.webp
    alt CDN Cache Hit (~95% of static traffic)
        Edge-->>User: 200 OK (~6 ms ⚡ — Origin never touched!)
    else CDN Cache Miss (First request)
        Edge->>Origin: Fetch /assets/hero.webp (~180 ms)
        Origin-->>Edge: Return file + Cache-Control: max-age=86400
        Edge-->>User: Return file & cache at Tokyo Edge for next user
    end
```

### 1.3 Try It Live: Global CDN Edge Routing Simulator

Pick different client cities around the world and switch between **Cache HIT (Edge)**, **Cache MISS**, and **Direct Origin** to watch how physical distance determines Time-to-First-Byte (TTFB):

<ClientOnly>
  <CDN />
</ClientOnly>

### 1.4 JavaScript Example: Resilient HTTP Client with Timeouts & Jittered Retries

In real distributed networking, connections occasionally hang or drop. Never call `fetch()` without a timeout! Below is the foundational Node.js / browser pattern using `AbortSignal.timeout()` and **exponential backoff with jitter**:

```javascript
// resilient-fetch.mjs — Stage 1 foundational networking pattern
export async function fetchWithRetry(
  url,
  { timeoutMs = 1500, maxRetries = 2 } = {}
) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        // Guard against hung sockets exhausting server threads
        signal: AbortSignal.timeout(timeoutMs),
      });

      // Retry only transient 5xx / 429 failures — never retry 4xx client errors
      if (response.status >= 500 || response.status === 429) {
        throw new Error(`Transient HTTP ${response.status}`);
      }
      if (!response.ok) {
        throw new Error(`Non-retryable HTTP ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      const isNonRetryable = err.message.startsWith("Non-retryable");
      if (attempt === maxRetries || isNonRetryable) {
        throw err;
      }

      // Exponential backoff + random jitter prevents synchronized "retry storms"
      const baseDelayMs = 100 * 2 ** attempt;
      const jitterMs = Math.floor(Math.random() * 60);
      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs + jitterMs)
      );
    }
  }
}
```

> **Stage 1 Real-World Use Case — Global Media & Portfolio Sites:** Serving product photos, React/Vite JS bundles, and marketing pages from an **S3 bucket behind a CDN** with `Cache-Control: public, max-age=31536000, immutable` offloads 90%+ of origin bandwidth and drops global page loads from ~400 ms to ~25 ms. _(Deep dive: [DNS Lookup](./dns-lookup.md) · [Networking](./networking.md) · [CDN Optimization](../04-caching/cdn-optimization.md))_

---

## 2. Scaling Your Application: Capacity Math, Load Balancing & Proxies

Once your app gains real users, a single machine hits CPU, RAM, and network saturation. How do you know _how many servers you need_ and _how traffic reaches them_?

### 2.1 Back-of-the-Envelope Capacity Estimation

Before adding servers, estimate **Queries Per Second (QPS)** from **Daily Active Users (DAU)**:

<MathFormula
  latex="\text{QPS}_{\text{avg}} = \frac{\text{DAU} \times \text{Requests/User}}{86{,}400} \qquad \text{QPS}_{\text{peak}} = \text{QPS}_{\text{avg}} \times \text{Peak Multiplier}"
  tooltip="86,400 is the number of seconds in a day (24 × 60 × 60). Real traffic clusters around peak hours, typically 2×–5× higher than the 24-hour average."
  display
/>

Experiment with the sliders below to see how user growth immediately changes QPS, bandwidth, storage, and required backend servers:

<ClientOnly>
  <EstimationCalculator
    :initial-dau="1000000"
    :initial-requests-per-user="15"
    :initial-payload-kb="4"
    :initial-peak-multiplier="3"
    :initial-replication-factor="3"
    :server-capacity-qps="1000"
  />
</ClientOnly>

### 2.2 Vertical Scaling vs. Horizontal Scaling

When one server reaches 100% CPU, you have two ways to grow:

```mermaid
flowchart TD
    subgraph Vertical["📈 Vertical Scaling (Scale Up)"]
        V1["🖥️ Small Server<br/>4 vCPU · 16 GB RAM"] -->|"Upgrade Hardware"| V2["🖥️ Giant Server<br/>64 vCPU · 512 GB RAM"]
    end

    subgraph Horizontal["🚀 Horizontal Scaling (Scale Out)"]
        LB["⚖️ Load Balancer"] --> H1["🖥️ API Node 1"]
        LB --> H2["🖥️ API Node 2"]
        LB --> H3["🖥️ API Node 3"]
    end
```

<TradeOffTable
  left-title="Vertical Scaling (Scale Up)"
  left-tagline="Bigger CPU, RAM, and NVMe on one box"
  right-title="Horizontal Scaling (Scale Out)"
  right-tagline="Pool of stateless commodity servers"
  :rows="[
    {
      label: 'Scaling Ceiling',
      left: 'Hits a hard physical limit per motherboard',
      right: 'Virtually limitless — keep adding nodes to the pool',
      why: 'Once you rent the largest cloud VM available, one box cannot grow further; horizontal clusters scale linearly.'
    },
    {
      label: 'Fault Tolerance',
      left: 'Single Point of Failure (SPOF) — crash = 100% outage',
      right: 'High availability — surviving nodes absorb traffic',
      why: 'If 1 out of 4 horizontal nodes crashes, the Load Balancer stops routing to it and users stay online.'
    },
    {
      label: 'Cost & Complexity',
      left: 'Zero code changes early on; expensive at extreme tiers',
      right: 'Requires load balancing, health checks, and externalized state',
      why: 'With multiple servers, Request 1 and Request 2 from the same user can hit different nodes — so sessions cannot live in local server RAM!'
    }
  ]"
/>

### 2.3 Load Balancers & Proxies (Forward vs. Reverse)

- **Forward Proxy (Client-Side Shield):** Sits in front of clients (e.g., corporate office network, VPN) and forwards outbound requests to the internet, enforcing access rules, outbound caching, or anonymity.
- **Reverse Proxy & Load Balancer (Server-Side Traffic Cop):** Sits in front of your backend servers (e.g., **Nginx**, **HAProxy**, **AWS ALB**, **Envoy**). It terminates TLS/HTTPS, hides internal server IPs, runs periodic `/healthz` checks, and spreads requests across healthy instances using algorithms like **Round Robin**, **Least Connections**, or **IP Hash**.

```mermaid
flowchart LR
    subgraph FP["Forward Proxy (Protects Clients)"]
        C1["💻 Employee Laptop"] --> FProxy["🛡️ Forward Proxy"] --> Net1(("🌐 Internet")) --> Target["🌍 External Site"]
    end

    subgraph RP["Reverse Proxy + Load Balancer (Protects Servers)"]
        Users["📱 Global Users"] --> RProxy["⚖️ Reverse Proxy / LB<br/>TLS · Health Checks · Routing"]
        RProxy -->|"33%"| S1["⚙️ API Server A"]
        RProxy -->|"33%"| S2["⚙️ API Server B"]
        RProxy -.->|"Unhealthy ❌"| S3["💥 API Server C (Skipped)"]
    end
```

### 2.4 Try It Live: Interactive Load Balancer Simulator

Send single requests or 5-request bursts, switch between **Round Robin**, **Least Connections**, and **Weighted** modes, and take a server offline to watch automatic failover in action:

<ClientOnly>
  <LoadBalancer />
</ClientOnly>

### 2.5 JavaScript Example: Health-Checked Load Balancer

```javascript
// load-balancer.mjs — Round-Robin router with health checks & automatic failover
export class LoadBalancer {
  constructor(backends) {
    this.backends = backends.map((url) => ({
      url,
      healthy: true,
      servedCount: 0,
    }));
    this.cursor = 0;
  }

  setHealth(url, isHealthy) {
    const node = this.backends.find((b) => b.url === url);
    if (node) node.healthy = isHealthy;
  }

  getNextBackend() {
    const healthyPool = this.backends.filter((b) => b.healthy);
    if (healthyPool.length === 0) {
      throw new Error("503 Service Unavailable — no healthy backends");
    }

    const selected = healthyPool[this.cursor % healthyPool.length];
    this.cursor = (this.cursor + 1) % healthyPool.length;
    selected.servedCount++;
    return selected.url;
  }
}

const lb = new LoadBalancer([
  "http://api-1.internal:8080",
  "http://api-2.internal:8080",
  "http://api-3.internal:8080",
]);

// Simulate api-2 failing its /healthz probe
lb.setHealth("http://api-2.internal:8080", false);
console.log(lb.getNextBackend()); // http://api-1.internal:8080
console.log(lb.getNextBackend()); // http://api-3.internal:8080
console.log(lb.getNextBackend()); // http://api-1.internal:8080
```

> **Stage 2 Real-World Use Case — Surviving a Product Launch Spike:** When a startup hits the front page of Hacker News, running **3+ stateless Node.js API containers behind Nginx/ALB** (with sessions moved out of memory into **Redis**) lets you scale out horizontally in seconds without logging users out or dropping requests. _(Deep dive: [Load Balancing Algorithms](./load-balancing-algorithms.md) · [Clustering Fundamentals](./clustering-fundamentals.md))_

---

## 3. Caching Strategies: Speeding Up Reads & Protecting Databases

Once your API tier scales horizontally, **your database becomes the next bottleneck**. Disk queries and complex SQL joins take **20–100 ms**, whereas reading from an in-memory cache like **Redis** or **Memcached** takes **~0.5–1 ms**.

Thanks to the **80/20 rule** (80% of requests read the same 20% of hot keys), caching dramatically slashes average read latency:

<MathFormula
  latex="L_{\text{avg}} = h \cdot L_{\text{cache}} + (1 - h) \cdot L_{\text{db}}"
  tooltip="If 95% of reads hit Redis in 1 ms and only 5% miss to PostgreSQL in 50 ms, average latency drops from 50 ms to 3.45 ms — while reducing database read load by 20×!"
  display
/>

### 3.1 The 4 Core Caching Patterns

```mermaid
sequenceDiagram
    autonumber
    participant App as "⚙️ API Server"
    participant Cache as "⚡ Redis Cache"
    participant DB as "🗄️ Database"

    Note over App,DB: Cache-Aside (Most Common Read Pattern)
    App->>Cache: GET user:42
    alt Cache Hit (~1 ms)
        Cache-->>App: Cached Profile JSON
    else Cache Miss
        Cache-->>App: null
        App->>DB: SELECT * FROM users WHERE id = 42 (~45 ms)
        DB-->>App: Profile Row
        App->>Cache: SET user:42 JSON EX 300
    end

    Note over App,DB: Write Invalidation (Keep Cache Fresh)
    App->>DB: UPDATE users SET bio = '...' WHERE id = 42
    DB-->>App: Committed
    App->>Cache: DEL user:42 (next read warms fresh data)
```

| Strategy                | How It Works                                             | Strengths                                           | Risks / Trade-offs                                     |
| :---------------------- | :------------------------------------------------------- | :-------------------------------------------------- | :----------------------------------------------------- |
| **Cache-Aside (Lazy)**  | App checks cache; on miss queries DB and fills cache     | Only caches requested keys; survives cache downtime | First request misses; stale until `DEL` or TTL expires |
| **Read-Through**        | App asks cache library; cache itself loads DB on miss    | Clean separation of DB logic from app handlers      | Requires cache provider/plugin support                 |
| **Write-Through**       | App writes to cache AND DB synchronously together        | Cache is always fresh; zero stale reads             | Higher write latency (pays both network hops)          |
| **Write-Back (Behind)** | App writes only to cache; worker batches DB writes async | Blazing write throughput for counters/likes         | Risk of losing un-flushed writes if cache crashes      |

<TradeOffTable
  left-title="Cache-Aside + Invalidate"
  left-tagline="Read-heavy default for most apps"
  right-title="Write-Through"
  right-tagline="Read-after-write freshness"
  :rows="[
    {
      label: 'Write Speed',
      left: 'Fast — updates DB and deletes cache key',
      right: 'Slower — writes synchronously to both cache and DB',
      why: 'Deleting a key is a tiny O(1) Redis operation and avoids caching data nobody reads.'
    },
    {
      label: 'Cold Memory Usage',
      left: 'Lean — only actively read keys occupy RAM',
      right: 'Can fill RAM with newly written keys never read again',
      why: 'Pairing Write-Through with TTL eviction prevents unused keys from pushing hot data out.'
    },
    {
      label: 'Consistency',
      left: 'Eventual (brief window if concurrent read races write)',
      right: 'Stronger — cache updates alongside every write',
      why: 'For financial settings or active feature flags, Write-Through keeps cache immediately up to date.'
    }
  ]"
/>

### 3.2 Eviction Policies & Try It Live (`<CacheSim />`)

RAM is finite! When Redis reaches `maxmemory`, an **eviction policy** decides which key gets removed:

- **LRU (Least Recently Used):** Evicts the item not accessed for the longest time (great general default).
- **LFU (Least Frequently Used):** Evicts items accessed the fewest total times (great when one viral item should stay pinned).
- **FIFO (First In, First Out):** Evicts the oldest inserted entry regardless of popularity.

Test `LRU`, `LFU`, and `FIFO` interactively below — click keys or run burst traffic to compare **Hit Rate** and **Evictions**:

<ClientOnly>
  <CacheSim />
</ClientOnly>

### 3.3 JavaScript Example: `CacheAsideStore` with TTL Jitter

Notice two subtle production details below: **TTL Jitter** (adding random seconds so 10,000 keys don't expire at the exact same millisecond, causing a **Cache Avalanche**) and **Write Invalidation**:

```javascript
// cache-aside.mjs — Production-patterned Cache-Aside repository
export class CacheAsideStore {
  constructor(redisClient, db) {
    this.redis = redisClient;
    this.db = db;
  }

  async getProfile(userId) {
    const key = `profile:${userId}`;

    // 1. Fast path: check RAM cache first
    const cached = await this.redis.get(key);
    if (cached) {
      return { source: "cache", data: JSON.parse(cached) };
    }

    // 2. Cache miss: query DB and populate Redis with jittered TTL
    const user = await this.db.findUserById(userId);
    if (user) {
      const baseTtlSec = 300;
      const jitterSec = Math.floor(Math.random() * 45); // Spread expirations
      await this.redis.set(key, JSON.stringify(user), {
        EX: baseTtlSec + jitterSec,
      });
    }

    return { source: "database", data: user };
  }

  async updateBio(userId, newBio) {
    const updated = await this.db.updateUserBio(userId, newBio);
    // 3. Invalidate stale entry so the next reader fetches the fresh bio
    await this.redis.del(`profile:${userId}`);
    return updated;
  }
}
```

> **Stage 3 Real-World Use Case — E-Commerce Product Pages:** On Amazon or Shopify, 99% of visitors browse product titles, prices, and reviews without editing them. Serving product pages via **Redis Cache-Aside** absorbs flash-sale traffic spikes without melting PostgreSQL CPU. _(Deep dive: [Caching Overview](../04-caching/README.md) · [Caching Patterns & Internals](../04-caching/caching.md))_

---

## 4. Dive into Databases: SQL vs. NoSQL, Replication & Sharding

Caches speed up reads, but **databases are your permanent source of truth**. Choosing the right storage engine and scaling it in the right order saves months of painful migrations.

### 4.1 SQL (Relational) vs. NoSQL (Non-Relational)

<TradeOffTable
  left-title="SQL (PostgreSQL, MySQL)"
  left-tagline="Strict schemas, JOINs, ACID guarantees"
  right-title="NoSQL (MongoDB, Cassandra, DynamoDB, Redis)"
  right-tagline="Flexible schemas, horizontal scale-out"
  :rows="[
    {
      label: 'Data Structure',
      left: 'Normalized tables with foreign keys and strict types',
      right: 'Documents (JSON), Key-Value, Wide-Column, or Graph',
      why: 'SQL shines when entities have rich relationships (Orders -> OrderItems -> Users); NoSQL shines for self-contained aggregates or massive write streams.'
    },
    {
      label: 'Transactions',
      left: 'Full multi-row ACID (Atomicity, Consistency, Isolation, Durability)',
      right: 'Often single-document atomic or BASE / eventual consistency',
      why: 'Banking ledgers, inventory reservations, and billing cannot tolerate partial commits across two tables.'
    },
    {
      label: 'Horizontal Scaling',
      left: 'Harder — scales up first, then read replicas, then manual/Vitess sharding',
      right: 'Built-in automatic partitioning across clusters out of the box',
      why: 'Cassandra and DynamoDB partition keys across nodes natively to handle millions of writes per second.'
    }
  ]"
/>

### 4.2 Database Scaling Progression: Index → Replicate → Shard

Follow this exact progression — **never shard a database until indexes, caching, and read replicas are exhausted**:

1. **Indexes:** Adding a B-Tree index turns a slow $O(N)$ full-table scan into an $O(\log N)$ tree lookup.
2. **Replication (Primary + Read Replicas):** All writes (`INSERT`, `UPDATE`, `DELETE`) go to the **Primary**, which streams its Write-Ahead Log (WAL) to **Read Replicas** that serve read-heavy `SELECT` queries and provide automated failover.
3. **Sharding (Horizontal Partitioning):** When one Primary cannot store all data or handle write throughput, split rows across multiple independent **Shard** servers using a **Shard Key** (e.g. `hash(tenant_id) % N` or Consistent Hashing).

```mermaid
flowchart TB
    App["⚙️ Stateless API Servers"]
    App -->|"Writes + Critical Reads"| Primary[("🏛️ Primary DB<br/>Source of Truth")]
    App -->|"Heavy Read Queries"| R1[("📖 Read Replica 1")]
    App -->|"Heavy Read Queries"| R2[("📖 Read Replica 2")]
    Primary -.->|"Async / Sync WAL Stream"| R1
    Primary -.->|"Async / Sync WAL Stream"| R2

    subgraph Shards["🔀 When One Primary Hits Write/Size Limits: Sharding"]
        Router["🧭 Shard Router<br/>hash(user_id)"] --> SH1[("Shard 1<br/>Users A–H")]
        Router --> SH2[("Shard 2<br/>Users I–P")]
        Router --> SH3[("Shard 3<br/>Users Q–Z")]
    end
```

### 4.3 JavaScript Example: Read/Write Splitting + Deterministic Shard Routing

```javascript
// db-router.mjs — Primary/Replica routing + deterministic FNV-1a shard selection
export class DatabaseRouter {
  constructor({ primary, replicas = [], shardCount = 4 }) {
    this.primary = primary;
    this.replicas = replicas;
    this.shardCount = shardCount;
    this.replicaCursor = 0;
  }

  // Send writes AND immediate post-write reads to Primary to prevent stale UI
  pickConnection({ isWrite = false, justWroteRecently = false } = {}) {
    if (isWrite || justWroteRecently || this.replicas.length === 0) {
      return this.primary;
    }
    const replica = this.replicas[this.replicaCursor % this.replicas.length];
    this.replicaCursor++;
    return replica;
  }

  // Uniform FNV-1a hash prevents sequential ID hot-spotting across shards
  getShardIndex(shardKey) {
    let hash = 0x811c9dc5;
    const str = String(shardKey);
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0) % this.shardCount;
  }
}

const router = new DatabaseRouter({
  primary: "pg-primary.internal",
  replicas: ["pg-replica-1.internal", "pg-replica-2.internal"],
  shardCount: 8,
});

console.log("Write target:", router.pickConnection({ isWrite: true }));
console.log("Read target:", router.pickConnection({ isWrite: false }));
console.log("User #42 shard:", router.getShardIndex("user:42"));
```

> **Stage 4 Real-World Use Case — Scaling a Growing SaaS App:** Route 90% of dashboard analytics and profile reads to **2 Read Replicas** while reserving the **Primary PostgreSQL** node for signups and billing writes. Once a multi-tenant table exceeds billions of rows, shard cleanly by `organization_id` so every customer query hits one shard without cross-shard `JOIN`s. _(Deep dive: [Database Management](../03-databases/database-management.md) · [Database Sharding](../03-databases/database-sharding.md))_

---

## 5. Understand Distributed Systems: CAP, Queues & Microservices

When your data and compute span multiple machines across racks or regions, networks **will** drop packets or split clusters apart. Stage 5 teaches how to keep systems reliable under failure and high burst load.

### 5.1 The CAP Theorem & Quorum Rules

The **CAP Theorem** proves that during a **Network Partition (`P`)** — when servers cannot talk to each other — a distributed data store must choose between:

- **Consistency (`C`):** Reject writes/reads on the isolated side rather than risk serving stale or conflicting data (**CP**, e.g., banking balances, `etcd`, ZooKeeper, Spanner).
- **Availability (`A`):** Every healthy node continues responding even if replicas temporarily diverge and reconcile later (**AP**, e.g., social feeds, shopping carts, Cassandra, DynamoDB).

To prevent **Split-Brain** (two disconnected halves both electing leaders), consensus systems require a **Majority Quorum**:

<MathFormula
  latex="Q > \frac{N}{2}"
  tooltip="In a 5-node cluster (N=5), majority quorum Q = 3. Only one side of any network split can ever gather 3 nodes, guaranteeing a single safe leader."
  display
/>

Explore **CP**, **AP**, and **PACELC** profiles interactively below — drag inside the triangle or click **Simulate Network Partition** to see real databases respond:

<ClientOnly>
  <CAP />
</ClientOnly>

### 5.2 Message Queues & Event-Driven Decoupling (`Kafka`, `RabbitMQ`, `SQS`)

Never make an HTTP user wait while your server transcodes a video, sends 50 emails, or builds a PDF invoice! Drop an event onto a **Message Queue**, return **`202 Accepted`** (or `201 Created`) in milliseconds, and let background **Worker Consumers** drain the queue at a steady pace.

```mermaid
flowchart LR
    API["⚙️ Web / API Server<br/>Replies 202 Accepted in ~15 ms"] -->|"Publish Event"| MQ[["📬 Message Queue<br/>(Kafka / RabbitMQ / SQS)"]]
    MQ -->|"Pull & Process"| W1["🔧 Video Worker 1"]
    MQ -->|"Pull & Process"| W2["🔧 Email Worker 2"]
    W1 -.->|"Failed > 3 Retries"| DLQ["☠️ Dead Letter Queue<br/>(Safe Inspection & Replay)"]
```

### 5.3 Monolith vs. Microservices (When to Split)

- **Start with a Modular Monolith:** One deployable codebase with clean internal module boundaries. Zero network hops between modules, fast local debugging, easy ACID transactions.
- **Extract Microservices Only When Needed:** Split specific bottlenecks into independent services (e.g., Video Encoding Service, Payment Service) when independent scaling, isolated fault domains, or multi-team deployment independence outweigh distributed complexity.

### 5.4 JavaScript Example: Asynchronous Queue Worker with Retries & DLQ

```javascript
// async-queue-worker.mjs — Non-blocking producer + bounded retry + DLQ isolation
export class AsyncJobQueue {
  constructor({ maxRetries = 3 } = {}) {
    this.pending = [];
    this.deadLetterQueue = [];
    this.maxRetries = maxRetries;
  }

  enqueue(topic, payload) {
    const job = {
      id: `job_${Date.now()}_${this.pending.length + 1}`,
      topic,
      payload,
      attempts: 0,
    };
    this.pending.push(job);
    return job.id;
  }

  async processNext(handler) {
    const job = this.pending.shift();
    if (!job) return null;

    job.attempts++;
    try {
      await handler(job);
      return { status: "COMPLETED", jobId: job.id };
    } catch (err) {
      if (job.attempts < this.maxRetries) {
        this.pending.push(job); // Retry transient failure
        return {
          status: "RETRY_SCHEDULED",
          jobId: job.id,
          attempt: job.attempts,
        };
      }
      // Quarantine poison-pill messages so one bad job never blocks the queue
      this.deadLetterQueue.push({ ...job, lastError: err.message });
      return { status: "MOVED_TO_DLQ", jobId: job.id, error: err.message };
    }
  }
}
```

> **Stage 5 Real-World Use Case — Video Uploads & Notification Pipelines:** When a creator uploads a 2 GB video on YouTube or TikTok, the upload API saves raw bytes to **S3**, pushes `VIDEO_UPLOADED` onto **Kafka**, and immediately responds "Processing!". GPU worker clusters pull from Kafka to transcode `1080p / 720p / 480p` segments without blocking web servers. _(Deep dive: [Messaging Overview](../05-messaging/README.md) · [Dead Letter Queues](../05-messaging/dead-letter-queues.md) · [Distributed Systems](../06-microservices/distributed-systems.md))_

---

## 6. Interactive End-to-End Playground & Real-World Use Cases

Now let's put **all 5 technical stages together** in one complete production blueprint:

```mermaid
flowchart TD
    User["📱 Global User"] -.->|"1. Lookup"| DNS["🌐 DNS"]
    User -->|"2. Static Assets"| CDN["⚡ CDN Edge"]
    CDN -.->|"Miss"| S3[("📦 Object Storage (S3)")]
    User -->|"3. HTTPS API"| LB["⚖️ Load Balancer / Reverse Proxy"]

    LB --> API1["⚙️ Stateless API 1"]
    LB --> API2["⚙️ Stateless API 2"]

    API1 & API2 -->|"4. Check Hot Data"| Cache[("🔥 Redis Cache")]
    API1 & API2 -->|"5a. Writes"| Primary[("🏛️ Primary DB")]
    API1 & API2 -->|"5b. Reads (on miss)"| Replica[("📖 Read Replica")]
    Primary -.->|"Replicate"| Replica

    API1 & API2 -->|"6. Enqueue Slow Jobs"| MQ[["📬 Message Queue (Kafka)"]]
    MQ --> Workers["🔧 Async Workers"]
    Workers --> S3
    Workers --> Cache
```

### 6.1 Interactive Sandbox: Full 6-Stage System Design Simulator

Click **Run Code** to execute an end-to-end simulation uniting **DNS**, **CDN Edge Hits**, **Health-Checked Load Balancing** (notice `api-node-2` has crashed and gets skipped!), **Redis Cache-Aside + Write Invalidation**, **Primary/Replica DB routing**, and **Async Queue Workers**:

<CodePlayground
  title="6-Stage System Design End-to-End Simulator"
  description="Edit and run live JavaScript tracing DNS, CDN, Load Balancer failover, Redis Cache-Aside, Primary/Replica DB, and Async Workers."
  :code="learningPlaygroundCode"
  editorHeight="380px"
/>

### 6.2 Real-World Use Cases: Matching Architecture to the Problem

System design mastery comes from recognizing **which subset of tools solves a specific product bottleneck**:

<div class="concept-grid">

<ConceptCard title="1. URL Shortener (Bit.ly)" icon="🔗" difficulty="beginner" :tags="['base62', 'cache-aside', 'read-heavy']">
<strong>Bottleneck:</strong> 100:1 read-to-write ratio with sub-10 ms redirects.<br/>
<strong>Stack:</strong> Load Balancer + Base62 short-code generator + <strong>Redis Cache</strong> for viral links + Sharded SQL/NoSQL store.
</ConceptCard>

<ConceptCard title="2. E-Commerce Flash Sale" icon="🛒" difficulty="intermediate" :tags="['rate-limit', 'redis', 'kafka']">
<strong>Bottleneck:</strong> 100k users clicking "Buy" simultaneously on 500 items.<br/>
<strong>Stack:</strong> CDN static catalog + <strong>Rate Limiter</strong> at API Gateway + atomic <strong>Redis</strong> stock lock + <strong>Kafka</strong> async order & email workers.
</ConceptCard>

<ConceptCard title="3. Video Platform (YouTube)" icon="🎬" difficulty="intermediate" :tags="['s3', 'cdn', 'async-workers']">
<strong>Bottleneck:</strong> Massive bandwidth cost & heavy 4K transcoding CPU.<br/>
<strong>Stack:</strong> <strong>S3</strong> raw media + <strong>Kafka</strong> transcoding workers + Global <strong>CDN</strong> delivering HLS video chunks + Read Replicas for comments.
</ConceptCard>

<ConceptCard title="4. Banking & Payments Ledger" icon="💳" difficulty="intermediate" :tags="['acid', 'cp', 'idempotency']">
<strong>Bottleneck:</strong> Zero tolerance for double charges or lost transactions.<br/>
<strong>Stack:</strong> HTTPS + <strong>Idempotency Keys</strong> + strict <strong>CP / ACID SQL</strong> Primary with synchronous replication + Audit Outbox.
</ConceptCard>

</div>

| Scenario               | Primary Bottleneck                      | Key Components Selected                                      | Critical Trade-off                                |
| :--------------------- | :-------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------ |
| **Global News / Blog** | Ocean RTT latency & origin bandwidth    | **CDN Edge** + **Cache-Aside** + **Read Replicas**           | Brief staleness (TTL) for 95%+ origin offload     |
| **Live Chat / Gaming** | Connection overhead & real-time updates | **WebSockets** (TCP) or **UDP** + **Sticky/Pub-Sub Routing** | Persistent sockets/speed over simple HTTP caching |
| **Social Media Feed**  | High read fan-out from celebrities      | **Redis Timeline Cache** + **Async Fan-out Workers**         | Eventual feed consistency for <50 ms load times   |
| **Financial Checkout** | Race conditions & partial failure       | **ACID SQL (CP)** + **Idempotency** + **Outbox/Queue**       | Higher write latency to guarantee zero lost money |

---

## 7. Study Plan, Pitfalls & Knowledge Check

### 7.1 A Practical 4-Week System Design Study Plan

| Week       | Focus Area                   | Goal & Hands-On Practice                                  | Next SDM Guide                                                                                                                  |
| :--------- | :--------------------------- | :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| **Week 1** | **Basics & Scaling**         | Trace DNS → CDN → LB → API; practice QPS math             | [High-Level Architecture](./high-level-architecture.md)                                                                         |
| **Week 2** | **Caching & Databases**      | Build Cache-Aside flows; compare SQL vs. NoSQL & Replicas | [Caching](../04-caching/caching.md) · [Databases](../03-databases/database-management.md)                                       |
| **Week 3** | **Distributed Systems**      | Master CAP, Sharding keys, Queues, DLQs & Retries         | [Distributed Systems](../06-microservices/distributed-systems.md) · [Scaling 1→1B](../02-scalability/scaling-1-to-1-billion.md) |
| **Week 4** | **Mock Design Case Studies** | Design URL Shortener, Chat, News Feed in 45 min           | [Practice Simple Blog](./practice-simple-blog.md) · [Insider's Guide](../12-interview-prep/insiders-guide.md)                   |

### 7.2 Four Classic Beginner Pitfalls to Avoid

1. **Over-engineering Day 1:** Jumping straight to 12 microservices and Kafka for a 500-user MVP creates huge operational pain. Start simple and introduce complexity only when you hit a measured bottleneck.
2. **Storing State Inside API Servers:** Keeping user sessions or uploaded files in local server memory breaks horizontal scaling the moment you add a second server behind a Load Balancer.
3. **Ignoring Failures & Timeouts:** Assuming networks never fail causes cascading freezes. Always configure timeouts, health checks, retries with jitter, and Dead Letter Queues.
4. **Skipping Trade-off Explanations:** Every choice in system design trades something (latency vs. consistency, cost vs. availability, simplicity vs. scale). Always state _why_ you picked a component and _what_ it costs.

### 7.3 Knowledge Check

<Quiz
  quiz-id="01-foundations-how-i-learned"
  title="How I Learned System Design — Knowledge Check"
  description="Test your end-to-end understanding across networking, scaling, caching, databases, and distributed systems."
  :questions="[
    {
      id: 'hilsd-1',
      question: 'Why does a global website place static images and videos behind a CDN instead of serving them directly from a single origin server?',
      options: [
        'Because CDNs automatically convert NoSQL databases into SQL',
        'To cache assets physically close to users worldwide, cutting latency and origin bandwidth load',
        'Because browsers cannot download images over HTTPS without a CDN',
        'To replace DNS resolution completely'
      ],
      answer: 1,
      hint: 'Think about speed-of-light travel across oceans and repeated requests for the same hero image.',
      explanation: 'CDNs cache static files at global Edge PoPs near users, serving hits in milliseconds while shielding origin servers and buckets from massive egress.'
    },
    {
      id: 'hilsd-2',
      question: 'When scaling a backend horizontally behind a Load Balancer, why should user sessions live in Redis rather than local server RAM?',
      options: [
        'Because Redis compresses HTML faster than Nginx',
        'Because consecutive requests from the same user may be routed to different stateless API servers',
        'Because local server RAM loses data between TCP packets',
        'Because Load Balancers only allow UDP traffic'
      ],
      answer: 1,
      hint: 'What happens if POST /login hits Server A and GET /profile hits Server B?',
      explanation: 'Stateless API servers store shared session state externally (e.g., in Redis) so any healthy backend instance can serve any request seamlessly.'
    },
    {
      id: 'hilsd-3',
      question: 'In the Cache-Aside pattern, what happens when a requested key is missing from Redis (Cache Miss)?',
      options: [
        'The server crashes with a 500 error',
        'The application queries the database, stores the result in Redis with a TTL, and returns it',
        'Redis automatically shards the database',
        'The request is sent to a Dead Letter Queue'
      ],
      answer: 1,
      hint: 'Cache-Aside is also called lazy loading because the app populates the cache on demand.',
      explanation: 'On a miss, the application reads from the DB (or Read Replica) and writes the result into Redis with a TTL so subsequent reads hit RAM.'
    },
    {
      id: 'hilsd-4',
      question: 'Which architectural moves help handle slow background tasks (like video transcoding) without blocking HTTP API responses? (Select all that apply)',
      type: 'multiple',
      options: [
        'Enqueuing the task onto a Message Queue (e.g., Kafka or SQS) and replying immediately',
        'Processing the job asynchronously in a separate background worker fleet',
        'Running a synchronous 3-minute FFmpeg process inside the HTTP GET handler',
        'Routing failed poison-pill messages to a Dead Letter Queue after bounded retries'
      ],
      answer: [0, 1, 3],
      hint: 'Keep HTTP handlers fast and offload heavy CPU jobs safely.',
      explanation: 'Message queues, async worker pools, and Dead Letter Queues decouple slow work from HTTP latency and isolate recurring failures safely.'
    },
    {
      id: 'hilsd-5',
      question: 'According to the CAP theorem, real multi-node distributed systems over a network can completely ignore Partition Tolerance (P) and safely choose CA.',
      type: 'boolean',
      answer: false,
      hint: 'Can you guarantee network cables and switches across servers will never drop packets?',
      explanation: 'False! Network partitions are unavoidable in distributed systems, so architects must design for Partition Tolerance (P) and trade off between Consistency (CP) and Availability (AP) during splits.'
    }
  ]"
/>

### Mastery Checklist

- [ ] I can trace a request end-to-end across **DNS → CDN → Load Balancer → Stateless API → Cache → DB → Queue**.
- [ ] I can calculate average and peak **QPS** from **DAU** and justify **Horizontal vs. Vertical scaling**.
- [ ] I know how **Cache-Aside**, **Write-Through**, **Write-Back**, **LRU/LFU**, and **TTL jitter** work.
- [ ] I can explain when to pick **SQL vs. NoSQL** and why teams scale **Indexes → Replicas → Shards** in order.
- [ ] I can apply **CAP/PACELC** trade-offs and offload slow jobs safely using **Message Queues + DLQs**.

### Highly Recommended Resources for Further Learning

- **Books:**
  - _Designing Data-Intensive Applications_ by Martin Kleppmann (The definitive deep dive into distributed storage and consensus).
  - _System Design Interview (Vol. 1 & 2)_ by Alex Xu (Visual walkthroughs of real interview systems).
- **Explore Next in System Design Mastery:**
  - [High-Level System Architecture](./high-level-architecture.md) · [Practice: Simple Blog](./practice-simple-blog.md)
  - [Scaling from 1 to 1 Billion Users](../02-scalability/scaling-1-to-1-billion.md) · [Load Balancing Deep Dive](../02-scalability/load-balancing.md)
  - [System Design Interview Prep](../12-interview-prep/README.md) · [Insider's Guide (URL Shortener)](../12-interview-prep/insiders-guide.md)

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/high-level-architecture',
      title: 'High-Level System Architecture',
      icon: '🏗️',
      description: 'The 8-layer production architecture with write and read path diagrams.'
    },
    {
      slug: '01-foundations/networking',
      title: 'Networking in System Design',
      icon: '🌐',
      description: 'TCP vs. UDP, TLS handshakes, HTTP/2, HTTP/3, and API Gateways.'
    },
    {
      slug: '01-foundations/clustering-fundamentals',
      title: 'Clustering Fundamentals',
      icon: '🧩',
      description: 'Health checks, failover, stateless nodes, and quorum rules.'
    },
    {
      slug: '02-scalability/scaling-1-to-1-billion',
      title: 'Scaling 1 to 1 Billion Users',
      icon: '🚀',
      description: 'Step-by-step evolution from a single server to global scale.'
    },
    {
      slug: '04-caching/caching',
      title: 'Caching Strategies',
      icon: '⚡',
      description: 'Cache-Aside, Write-Through, Write-Back, eviction, and stampedes.'
    },
    {
      slug: '03-databases/database-management',
      title: 'Database Management',
      icon: '🗄️',
      description: 'Connection pooling, replication, partitioning, and sharding.'
    }
  ]"
/>

<!-- This page opts out of prev/next, which hides VitePress' doc footer. Place the edit link explicitly. -->
<SuggestEdit />
