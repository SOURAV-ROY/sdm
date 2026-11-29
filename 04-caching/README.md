---
title: Caching Overview
related:
  - caching/caching
  - caching/cdn-optimization
  - databases/database-management
  - messaging/README
---

<script setup>
const cachingPlaygroundCode = `// Interactive Caching Simulator: Cache-Aside, Stampede Coalescing & Negative Caching
// Click "Run Code" to simulate real cache behavior with a virtual millisecond clock!

class SimCacheCluster {
  constructor() {
    this.store = new Map();       // key -> { value, expiresAt }
    this.inFlight = new Set();    // keys currently being recomputed (Single-Flight)
    this.dbReads = 0;
    this.cacheHits = 0;
    this.cacheMisses = 0;
    this.nowMs = 1000;
    this.db = new Map([
      ["product:42", { id: 42, name: "Mechanical Keyboard", price: 149 }],
      ["product:99", { id: 99, name: "USB-C Dock", price: 89 }],
    ]);
  }

  jitteredTtl(baseTtlMs, seed) {
    const offset = ((seed % 7) - 3) * 0.05; // Deterministic +/-15% jitter
    return Math.round(baseTtlMs * (1 + offset));
  }

  readCacheAside(key, { baseTtlMs = 5000, negativeTtlMs = 1500, seed = 1 } = {}) {
    const entry = this.store.get(key);
    if (entry && entry.expiresAt > this.nowMs) {
      this.cacheHits++;
      return { source: "CACHE_HIT", value: entry.value === "__NULL__" ? null : entry.value };
    }

    this.cacheMisses++;
    this.dbReads++;
    const row = this.db.get(key) || null;

    if (row) {
      const ttl = this.jitteredTtl(baseTtlMs, seed);
      this.store.set(key, { value: row, expiresAt: this.nowMs + ttl });
    } else {
      // Negative Caching stops repeated DB hits on missing IDs (Penetration)
      this.store.set(key, { value: "__NULL__", expiresAt: this.nowMs + negativeTtlMs });
    }
    return { source: "DB_MISS", value: row };
  }

  writeAndInvalidate(key, newValue) {
    this.db.set(key, newValue);
    this.store.delete(key);
  }

  // Simulate N concurrent callers hitting an expired key at the exact same millisecond
  simulateConcurrentBurst(key, concurrency, { useSingleFlight }) {
    const beforeDb = this.dbReads;
    const traces = [];
    this.inFlight.delete(key);

    // Phase 1: All N requests inspect cache simultaneously while key is missing
    const missedCallers = [];
    for (let req = 1; req <= concurrency; req++) {
      const entry = this.store.get(key);
      if (entry && entry.expiresAt > this.nowMs) {
        this.cacheHits++;
        traces.push("req#" + req + ":HIT");
      } else {
        this.cacheMisses++;
        missedCallers.push(req);
      }
    }

    // Phase 2: How missed callers hit the DB
    for (const req of missedCallers) {
      if (!useSingleFlight) {
        this.dbReads++;
        traces.push("req#" + req + ":DB_STAMPEDE");
      } else if (!this.inFlight.has(key)) {
        this.inFlight.add(key);
        this.dbReads++;
        traces.push("req#" + req + ":LEADER_DB");
      } else {
        traces.push("req#" + req + ":COALESCED");
      }
    }

    if (this.db.has(key)) {
      this.store.set(key, { value: this.db.get(key), expiresAt: this.nowMs + 5000 });
    }
    this.inFlight.delete(key);

    return {
      dbQueriesTriggered: this.dbReads - beforeDb,
      trace: traces,
    };
  }
}

const sim = new SimCacheCluster();

log("=== 1. Cache-Aside + Write Invalidation ===");
log("Read #1 (cold):", sim.readCacheAside("product:42", { seed: 2 }));
log("Read #2 (warm):", sim.readCacheAside("product:42", { seed: 2 }));
log("Read #3 (warm):", sim.readCacheAside("product:42", { seed: 2 }));
sim.writeAndInvalidate("product:42", { id: 42, name: "Mechanical Keyboard", price: 129 });
log("After price drop + invalidate -> Read #4:", sim.readCacheAside("product:42", { seed: 4 }));
log("Read #5 (warm):", sim.readCacheAside("product:42", { seed: 4 }));

log("\\n=== 2. Cache Stampede (5 Concurrent Requests on Expired Key) ===");
sim.store.delete("product:99");
const naiveBurst = sim.simulateConcurrentBurst("product:99", 5, { useSingleFlight: false });
log("Naive Cache-Aside -> DB queries:", naiveBurst.dbQueriesTriggered, "|", naiveBurst.trace.join(", "));

sim.store.delete("product:99");
const safeBurst = sim.simulateConcurrentBurst("product:99", 5, { useSingleFlight: true });
log("Single-Flight     -> DB queries:", safeBurst.dbQueriesTriggered, "|", safeBurst.trace.join(", "));

log("\\n=== 3. Cache Penetration (4 Requests for Missing ID 'user:999999') ===");
const beforePen = sim.dbReads;
for (let i = 1; i <= 4; i++) {
  const res = sim.readCacheAside("user:999999");
  log("  Lookup #" + i + ":", res.source, "-> value:", res.value);
}
log("Total DB hits for 4 missing-key lookups:", sim.dbReads - beforePen, "(absorbed by negative caching!)");`;
</script>

# ⚡ Level 4 — Caching Overview

<DifficultyBadge level="intermediate" />

> Storing hot data closer to the caller — trading a bounded slice of RAM and controlled staleness for 10x–100x faster responses and massive database relief.

::: info Module Guide
This overview builds the end-to-end mental model for caching across modern architectures. Dive deeper in **[Caching Patterns & Internals →](./caching.md)** and **[CDN Edge Optimization →](./cdn-optimization.md)**.
:::

**Caching** stores the output of expensive database queries, API calls, or computations inside ultra-fast memory or edge nodes so subsequent requests skip redundant work. Because real-world traffic follows the **80/20 Pareto rule** (~80% of reads target the hottest 20% of data), caching that working set in RAM absorbs most database pressure instantly.

::: tip TL;DR — The 4 Core Takeaways of Caching

- **Memory Hierarchy Wins:** Serving a response from Redis (`~0.5–1ms`) or a CDN edge (`~5–15ms`) instead of a disk-backed SQL join (`~40–150ms`) slashes p99 tail latency and cuts compute bills.
- **Caching Is Multi-Tier:** Requests cascade through **Browser → CDN → Reverse Proxy → App In-Memory → Distributed Cache (Redis) → Database Buffer Pool**.
- **Choose the Right Read/Write Pattern:** Most read-heavy backends start with **Cache-Aside + Invalidate-on-Write**; write-critical or high-write systems use **Write-Through** or **Write-Behind**.
- **Design for Failure Modes:** Guard every hot cache against **Stampede** (Single-Flight / Mutex + XFetch), **Penetration** (Negative Caching / Bloom Filters), and **Avalanche** (TTL Jitter).
  :::

---

## 4.1 Why Caching Works: Latency Math & Hit Ratios

Every layer closer to the user avoids network hops, TLS handshakes, SQL query planning, and disk I/O:

| Storage / Cache Layer                           | Typical Read Latency | Relative Speed vs. SQL Query          |
| :---------------------------------------------- | :------------------: | :------------------------------------ |
| **In-Process App RAM (`Map` / LRU)**            |   `~0.001–0.05ms`    | `1,000x+` faster                      |
| **Distributed Cache (`Redis` / `Memcached`)**   |      `~0.5–2ms`      | `25x–100x` faster                     |
| **CDN Edge Node (`Cloudflare` / `CloudFront`)** |      `~5–20ms`       | `5x–15x` faster (and zero origin CPU) |
| **Relational DB Query (Index / Join)**          |     `~20–100ms+`     | Baseline                              |

The real payoff comes from your **Cache Hit Ratio (`h`)**:

<MathFormula
  latex="T_{avg} = h \cdot T_{hit} + (1 - h) \cdot T_{miss}"
  display
  tooltip="Effective average latency combines the hit path latency weighted by hit ratio h and the miss path latency weighted by (1 - h)."
/>

If `T_hit = 1ms` and `T_miss = 50ms`:

- At **`50%` hit rate**: `T_avg = 0.5(1) + 0.5(50) = 25.5ms` — database still carries half the load.
- At **`95%` hit rate**: `T_avg = 0.95(1) + 0.05(50) = 3.45ms` — **14.5x faster average latency** and **20x fewer DB reads**!

```mermaid
flowchart LR
    U["Client Request"] --> APP["App Server"]
    APP -->|"Check Key"| CACHE[("Redis Cache<br/>(RAM)")]
    CACHE -->|"HIT (~1ms)"| RESP["Fast Response"]
    CACHE -->|"MISS"| DB[("Primary DB<br/>(~50ms)")]
    DB -->|"Return Row"| APP
    APP -->|"Populate with Jittered TTL"| CACHE
    APP --> RESP
```

---

## 4.2 Multi-Tier Caching Layers (Edge to Database)

Production architectures never rely on a single cache. Instead, requests pass through a layered **cache hierarchy** where earlier hits eliminate downstream traffic completely:

```mermaid
flowchart TD
    B["1. Browser Cache<br/>(Cache-Control, ETag — ~0ms)"] --> CDN["2. CDN Edge Network<br/>(Static assets, public JSON — ~5-15ms)"]
    CDN --> LB["3. Reverse Proxy / LB<br/>(Nginx micro-cache — ~0.5ms)"]
    LB --> APP["4. App In-Process LRU<br/>(Hot flags, config — ~0.01ms)"]
    APP --> REDIS["5. Distributed Cache<br/>(Redis / Memcached — ~1ms)"]
    REDIS --> DB["6. Database Buffer Pool<br/>(Postgres shared_buffers — ~2-10ms)"]
```

| Tier               | Scope              | Best Data to Cache                    | Invalidation / Freshness Control                |
| :----------------- | :----------------- | :------------------------------------ | :---------------------------------------------- |
| **Browser**        | Single user device | Fingerprinted JS/CSS, avatars         | `Cache-Control: max-age=..., immutable`, `ETag` |
| **CDN Edge**       | Regional POP users | Images, video chunks, public pages    | TTL + `stale-while-revalidate` + Edge Purge API |
| **Reverse Proxy**  | Data-center wide   | Identical anonymous `GET` endpoints   | Short micro-cache TTL (`5s–60s`)                |
| **App Memory**     | Single container   | Feature flags, rate-limit configs     | Tiny max size + short TTL (`10s–60s`)           |
| **Redis Cluster**  | Fleet-wide shared  | Sessions, user profiles, feeds, locks | `DEL` on write + Jittered TTL                   |
| **DB Buffer Pool** | Database engine    | Hot B-Tree index pages, recent rows   | Managed automatically by DB engine              |

---

## 4.3 Core Caching Patterns (Read & Write Strategies)

How your application coordinates reads and writes between the cache and database determines both **data freshness** and **write throughput**:

```mermaid
sequenceDiagram
    autonumber
    participant App as App Service
    participant Cache as Redis Cache
    participant DB as Database

    Note over App,DB: Pattern A — Cache-Aside (Lazy Loading)
    App->>Cache: GET product:42
    alt Cache Hit
        Cache-->>App: Return cached JSON (~1ms)
    else Cache Miss
        Cache-->>App: null
        App->>DB: SELECT * FROM products WHERE id = 42
        DB-->>App: Product row (~50ms)
        App->>Cache: SET product:42 JSON EX (3600 + jitter)
    end

    Note over App,DB: Pattern B — Invalidate on Write
    App->>DB: UPDATE products SET price = 129 WHERE id = 42
    DB-->>App: Committed
    App->>Cache: DEL product:42 (next read reloads fresh row)
```

| Strategy          | How It Works                                                | Write Latency         | Stale Read Risk          | Best For                                                       |
| :---------------- | :---------------------------------------------------------- | :-------------------- | :----------------------- | :------------------------------------------------------------- |
| **Cache-Aside**   | App checks cache; on miss reads DB and populates cache      | Fast (DB only)        | Brief until `DEL` or TTL | Read-heavy apps (80%+ of production systems)                   |
| **Read-Through**  | App asks cache; cache fetches from DB on miss               | Fast (DB only)        | Brief until TTL          | Clean abstraction libraries / edge proxies                     |
| **Write-Through** | App writes cache and DB synchronously together              | Slower (`cache + DB`) | None (always fresh)      | User sessions, config, inventory balances                      |
| **Write-Behind**  | App writes cache only; background worker batches DB flushes | Fastest (`RAM only`)  | Low (cache is latest)    | View counters, telemetry, likes (tolerates small crash window) |
| **Write-Around**  | Writes go straight to DB; cache fills only on read miss     | Fast (DB only)        | Miss on first read       | Audit logs, bulk imports rarely read right away                |

<TradeOffTable
  left-title="Cache-Aside (Lazy Loading)"
  left-tagline="App coordinates cache + DB on misses"
  right-title="Write-Through (Sync Dual-Write)"
  right-tagline="Every write updates cache & DB together"
  :rows="[
    { label: 'Memory Efficiency', left: 'High — only requested hot keys enter RAM', right: 'Lower — rarely-read writes still occupy cache RAM', why: 'Lazy loading prevents write-once bulk records from evicting genuinely hot read items.' },
    { label: 'Write Latency', left: 'Single DB write (+ fast DEL invalidation)', right: 'Pays both DB write and cache write on critical path', why: 'Write-Through must finish both network round-trips before returning HTTP 200 to the client.' },
    { label: 'Cache Failure Resilience', left: 'Gracefully falls back to DB if Redis restarts', right: 'Write path fails unless paired with fallback logic', why: 'Because Cache-Aside treats cache purely as an optimization layer, DB remains the clean source of truth.' },
    { label: 'Stale Window', left: 'Possible race between concurrent read and write', right: 'Cache stays fresh immediately after every write', why: 'Under heavy concurrency, updating DB then deleting the cache key (instead of overwriting it) minimizes stale races.' }
  ]"
/>

---

## 4.4 Eviction Policies & Interactive Eviction Simulator

Because RAM is finite and expensive, every cache needs an **eviction policy** when `used_memory` hits `maxmemory`:

- **LRU (Least Recently Used):** Evicts whichever key hasn't been touched for the longest time. Great default (`allkeys-lru` in Redis), though a one-off analytics scan can flush hot items.
- **LFU (Least Frequently Used):** Tracks hit frequency counters (`allkeys-lfu` in Redis) so heavily popular keys survive occasional quiet periods.
- **FIFO (First In, First Out):** Evicts the oldest inserted key regardless of whether it's still popular — simple but suboptimal for skewed traffic.
- **TTL (Time-to-Live):** Expires keys automatically after `N` seconds so stale snapshots can't live forever.

Try switching between **LRU**, **LFU**, and **FIFO** below, adjust cache capacity (`2–6` slots), and step through key lookups to see which item gets evicted:

<ClientOnly>
  <CacheSim />
</ClientOnly>

---

## 4.5 Production Pitfalls & Resilience Patterns

Caching solves database overload — until a cache misconfiguration shifts all traffic back onto the database at once. Memorize the **three classic failure modes** and their standard production defenses:

```mermaid
flowchart TD
    FAIL["Three Classic Cache Failure Modes"] --> P1["1. Cache Stampede<br/>(One hot key expires -> 10k concurrent DB hits)"]
    FAIL --> P2["2. Cache Penetration<br/>(Queries for non-existent IDs bypass cache forever)"]
    FAIL --> P3["3. Cache Avalanche<br/>(Many keys expire together or Redis node crashes)"]

    P1 --> F1["Fix: Single-Flight Coalescing / Mutex Lock<br/>+ Probabilistic Early Expiry (XFetch)"]
    P2 --> F2["Fix: Negative Caching (store null for 30s)<br/>+ Bloom Filter pre-check before DB"]
    P3 --> F3["Fix: Random TTL Jitter (+/- 15%)<br/>+ Cluster Replicas & Circuit Breakers"]
```

### Redis vs. Memcached at a Glance

| Feature                  | Redis / Valkey                                                      | Memcached                                               |
| :----------------------- | :------------------------------------------------------------------ | :------------------------------------------------------ |
| **Data Structures**      | Strings, Hashes, Lists, Sets, Sorted Sets, Streams, Bitmaps         | Pure `key -> string/blob` only                          |
| **Architecture**         | Single-threaded event loop + I/O threads                            | Multi-threaded slab allocator                           |
| **High Availability**    | Built-in Replication, Sentinel, Cluster (`16,384` hash slots)       | Client-side consistent hashing; no built-in replication |
| **Persistence & Extras** | Optional RDB/AOF snapshots, Pub/Sub, Lua atomic scripts             | Purely volatile RAM                                     |
| **When to Pick**         | **Default choice** for sessions, rate limiters, leaderboards, locks | Simple, ultra-high-concurrency static string caches     |

---

## 4.6 JavaScript / Node.js Examples + Live Browser Simulator

### A. Production-Style Resilient Cache Service (Single-Flight + Jitter + Negative Caching)

Notice the four safeguards built into this Node.js cache wrapper:

1. **In-Process Single-Flight Coalescing (`inFlight` map):** If 500 concurrent requests miss `"product:42"` in the same millisecond, only **1** database query runs while the other 499 callers await the exact same Promise.
2. **TTL Jitter (`±15%`):** Prevents thousands of warm keys populated together from expiring simultaneously (**Cache Avalanche**).
3. **Negative Sentinel (`"__NULL__"`):** Caches missing DB lookups briefly so bad actors querying `user:999999` cannot hammer your database (**Cache Penetration**).
4. **Invalidate on Write (`del`):** Clears stale entries immediately after updates.

```javascript
/**
 * Production-patterned Cache-Aside wrapper with:
 *   - Single-Flight promise coalescing (anti-stampede)
 *   - TTL jitter (anti-avalanche)
 *   - Negative null caching (anti-penetration)
 */
const NULL_SENTINEL = "__NULL__";

export class ResilientCache {
  constructor(redisClient, { defaultTtlSec = 300, negativeTtlSec = 30 } = {}) {
    this.redis = redisClient;
    this.defaultTtlSec = defaultTtlSec;
    this.negativeTtlSec = negativeTtlSec;
    this.inFlight = new Map(); // key -> Promise<any>
  }

  /** Add +/- 15% random jitter so keys do not expire in a synchronized wave */
  #jitteredTtl(baseSec) {
    const factor = 0.85 + Math.random() * 0.3;
    return Math.max(1, Math.round(baseSec * factor));
  }

  async getOrLoad(key, loaderFn, { ttlSec = this.defaultTtlSec } = {}) {
    // 1. Fast cache read
    const cached = await this.redis.get(key);
    if (cached !== null) {
      return cached === NULL_SENTINEL ? null : JSON.parse(cached);
    }

    // 2. Single-Flight coalescing: share one DB call across concurrent misses
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const loadPromise = (async () => {
      try {
        const freshValue = await loaderFn();
        if (freshValue === null || freshValue === undefined) {
          await this.redis.setEx(
            key,
            this.#jitteredTtl(this.negativeTtlSec),
            NULL_SENTINEL
          );
          return null;
        }

        await this.redis.setEx(
          key,
          this.#jitteredTtl(ttlSec),
          JSON.stringify(freshValue)
        );
        return freshValue;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, loadPromise);
    return loadPromise;
  }

  async invalidate(key) {
    await this.redis.del(key);
  }
}
```

### B. Zero-Dependency `O(1)` In-Process `TTLLRUCache` (Node.js / Browser)

When you need an ultra-fast local Layer-1 cache inside an API server (for feature flags, JWKS keys, or hot config), JavaScript's built-in `Map` preserves insertion order, giving you **`O(1)` LRU eviction** with per-key TTL expiration:

```javascript
/**
 * O(1) In-Memory LRU Cache with Per-Key TTL & Jitter.
 */
export class TTLLRUCache {
  constructor({ maxEntries = 1000, defaultTtlMs = 60_000 } = {}) {
    if (maxEntries < 1) throw new Error("maxEntries must be >= 1");
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      this.misses++;
      return undefined;
    }
    // Refresh recency: delete + re-insert moves entry to MRU tail in O(1)
    this.map.delete(key);
    this.map.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    const jittered = Math.max(
      1,
      Math.round(ttlMs * (0.9 + Math.random() * 0.2))
    );
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      // Oldest entry sits at the Map head (LRU)
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + jittered });
  }

  invalidate(key) {
    return this.map.delete(key);
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      size: this.map.size,
      hits: this.hits,
      misses: this.misses,
      hitRatio: total === 0 ? 0 : Number((this.hits / total).toFixed(4)),
    };
  }
}
```

### C. Try It Live in Your Browser: Cache-Aside, Stampede & Penetration Simulator

Click **Run Code** below to execute a complete caching simulation right in your browser: watch **Cache-Aside + Write Invalidation** keep data fresh, watch **Single-Flight Coalescing** cut `5` stampeding DB queries down to `1`, and watch **Negative Caching** neutralize repeated lookups for missing IDs.

<CodePlayground
  title="Interactive Cache Simulator (Cache-Aside + Single-Flight + Penetration)"
  description="Run live JavaScript to compare naive stampeding vs. Single-Flight coalescing and observe negative null caching in action."
  :code="cachingPlaygroundCode"
  editorHeight="340px"
/>

---

## 4.7 Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="User Sessions & Auth Profiles" icon="🔐" difficulty="beginner" :tags="['redis', 'ttl', 'auth']">
Store JWT revocation lists, OAuth sessions, and active user permissions in <strong>Redis</strong> with sliding TTLs so every API node authenticates requests in &lt;1ms without hitting PostgreSQL on each request.
</ConceptCard>

<ConceptCard title="E-Commerce Product Pages & Flash Sales" icon="🛒" difficulty="intermediate" :tags="['cdn', 'jitter', 'stampede']">
Serve public catalog pages from a <strong>CDN Edge</strong> (<code>stale-while-revalidate</code>) backed by <strong>Redis</strong> with jittered TTLs and mutex locks so viral product drops don't melt the primary database.
</ConceptCard>

<ConceptCard title="Social Feeds & Gaming Leaderboards" icon="🏆" difficulty="intermediate" :tags="['sorted-sets', 'write-behind', 'feeds']">
Maintain pre-computed home timelines (Redis Lists) and live global rankings (Redis <code>ZSET</code>s), while batching high-frequency view and like counters asynchronously via <strong>Write-Behind</strong>.
</ConceptCard>

<ConceptCard title="LLM Semantic & Prompt Caching" icon="🤖" difficulty="advanced" :tags="['ai', 'embeddings', 'cost-saving']">
Cache deterministic LLM completions by prompt hash or vector cosine similarity (&ge; 0.96) to eliminate redundant API token spend and drop AI response latency from ~1.5s to &lt;10ms.
</ConceptCard>

<ConceptCard title="Missing-Key Shield (Penetration Defense)" icon="🛡️" difficulty="intermediate" :tags="['bloom-filter', 'null-cache', 'security']">
Combine an in-memory <strong>Bloom Filter</strong> with short-TTL negative caching in Redis so crawler bots requesting millions of random non-existent product IDs never reach the database.
</ConceptCard>

<ConceptCard title="Global Media & Edge Transformations" icon="🖼️" difficulty="intermediate" :tags="['cdn', 'webp', 'immutable']">
Cache fingerprinted static bundles for 1 year (<code>immutable</code>) and resize/transcode raw S3 images into <code>WebP/AVIF</code> dynamically at CDN edge nodes near users.
</ConceptCard>

</div>

---

## 4.8 Checklist, Knowledge Check & Next Steps

- [ ] I can calculate how **hit ratio (`h`)** transforms average latency and database load.
- [ ] I understand the 6 caching layers (**Browser → CDN → Proxy → App LRU → Redis → DB Buffer Pool**).
- [ ] I can choose between **Cache-Aside**, **Read-Through**, **Write-Through**, **Write-Behind**, and **Write-Around**.
- [ ] I can prevent **Cache Stampede** (Single-Flight / Mutex / XFetch), **Penetration** (Null Cache / Bloom Filter), and **Avalanche** (TTL Jitter).
- [ ] I know how an `O(1)` **LRU + TTL** cache works and when to pick **Redis** vs. **Memcached**.

<Quiz quiz-id="04-caching-strategies" />

<RelatedConcepts
  :related="[
    {
      slug: '04-caching/caching',
      title: 'Caching Patterns & Internals',
      icon: '⚡',
      description: 'Deep dive into XFetch, consistent hashing, Redis Cluster, and HTTP Cache-Control.'
    },
    {
      slug: '04-caching/cdn-optimization',
      title: 'CDN Edge Optimization',
      icon: '☁️',
      description: 'On-the-fly edge image resizing, WebP/AVIF compression, and adaptive bitrate video.'
    },
    {
      slug: '03-databases/database-management',
      title: 'Database Management',
      icon: '🗄️',
      description: 'Read replicas, connection pooling, and protecting your primary SQL database.'
    },
    {
      slug: '09-design-patterns/README',
      title: 'Design Patterns & Bloom Filters',
      icon: '🧩',
      description: 'Probabilistic Bloom Filters and distributed resilience patterns.'
    },
    {
      slug: '05-messaging/README',
      title: 'Messaging & Queues',
      icon: '📨',
      description: 'Decoupling Write-Behind flushes and async background workers with Kafka/RabbitMQ.'
    }
  ]"
/>

---

### Deep Dive Continues

- 📖 **[Read the Complete Caching Deep Dive →](./caching.md)** — Covers Consistent Hashing, XFetch math, `Cache-Control` headers, Redis Cluster 16,384 hash slots, and cache sizing.
- ☁️ **[Read CDN Edge Optimization →](./cdn-optimization.md)** — Covers edge computing with Cloudflare Workers and media delivery at global scale.

➡️ **Next Module:** [Level 5 — Messaging & Queues →](../05-messaging/README.md)
