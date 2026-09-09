---
title: Caching
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
  - interview-prep/deep-dive-detailed-design
---

# Caching — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Very High** — Caching is the #1 tool for scaling reads. Know every layer, every policy, and every trade-off.

Caching stores copies of data in a faster storage layer so future requests for that data are served faster without hitting the origin (database or API).

---

## The Cache Hierarchy — All 5 Layers

```mermaid
flowchart TD
    USER(["👤 User (Browser)"])

    subgraph L1["Layer 1 — Client-Side Cache"]
        BR["Browser Cache\nHTTP headers: Cache-Control,\nETag, Last-Modified\nLocation: User's device"]
    end

    subgraph L2["Layer 2 — CDN Cache"]
        CDN["Content Delivery Network\n(CloudFront, Fastly, Akamai)\nLocation: Edge nodes globally\nBest for: Static assets, public API responses"]
    end

    subgraph L3["Layer 3 — Web Server / Reverse Proxy Cache"]
        NGINX["Nginx / Varnish Cache\nLocation: In front of app servers\nBest for: Rendered HTML, public API responses"]
    end

    subgraph L4["Layer 4 — Application Cache"]
        REDIS["Redis / Memcached\nLocation: Shared in-memory store\nBest for: Session data, computed results,\nDB query results, rate limit counters"]
    end

    subgraph L5["Layer 5 — Database Cache"]
        DBCACHE["DB Buffer Pool / Query Cache\n(MySQL InnoDB Buffer Pool,\nPostgres shared_buffers)\nLocation: Inside the database process\nBest for: Hot rows & index pages"]
    end

    DB[("🗄️ Primary Database\n(Disk — slowest)")]

    USER -->|"1. Check browser cache"| L1
    L1 -->|"Cache MISS"| L2
    L2 -->|"Cache MISS"| L3
    L3 -->|"Cache MISS"| L4
    L4 -->|"Cache MISS"| L5
    L5 -->|"Cache MISS"| DB

    style L1 fill:#8b5cf6,color:#fff,stroke:none
    style L2 fill:#0ea5e9,color:#fff,stroke:none
    style L3 fill:#f59e0b,color:#fff,stroke:none
    style L4 fill:#ef4444,color:#fff,stroke:none
    style L5 fill:#10b981,color:#fff,stroke:none
```

---

## Layer 1 — Client-Side Cache (Browser)

### How HTTP Cache Headers Work

```mermaid
sequenceDiagram
    participant B as 🖥️ Browser
    participant S as 🖧 Server

    Note over B,S: First Request — No cache
    B->>S: GET /logo.png
    S-->>B: 200 OK\nCache-Control: max-age=86400\nETag: "abc123"\n[image data]
    B->>B: Store in browser cache\nExpires in 24h

    Note over B,S: Second Request (within 24h) — Cache HIT
    B->>B: Cache-Control: max-age not expired ✅
    B->>B: Serve from local cache (0ms!) 🚀

    Note over B,S: Third Request (after 24h) — Conditional Request
    B->>S: GET /logo.png\nIf-None-Match: "abc123"
    S-->>B: 304 Not Modified (no body!)
    Note over B,S: Browser uses cached copy — saves bandwidth
```

### Key Cache Headers

| Header                            | Example         | Meaning                             |
| --------------------------------- | --------------- | ----------------------------------- |
| `Cache-Control: max-age=86400`    | 86400 seconds   | Cache for 24 hours                  |
| `Cache-Control: no-cache`         | —               | Must revalidate before serving      |
| `Cache-Control: no-store`         | —               | Never cache (sensitive data)        |
| `Cache-Control: private`          | —               | Only browser can cache (not CDN)    |
| `Cache-Control: public`           | —               | CDN and browser can both cache      |
| `ETag: "abc123"`                  | Hash of content | Used for conditional requests (304) |
| `Last-Modified: Mon, 01 Jan 2025` | Timestamp       | Alternative to ETag                 |

---

## Layer 2 — CDN Cache

```mermaid
flowchart TD
    subgraph WITHOUT_CDN["❌ Without CDN\n(All users hit origin)"]
        U_JP(["👤 Tokyo User"]) -->|"150ms RTT"| ORIGIN["🖧 Origin Server\n(us-east-1)"]
        U_EU(["👤 Paris User"]) -->|"100ms RTT"| ORIGIN
        U_US(["👤 NYC User"]) -->|"10ms RTT"| ORIGIN
    end

    subgraph WITH_CDN["✅ With CDN\n(Served from nearest edge)"]
        U_JP2(["👤 Tokyo User"]) -->|"5ms RTT"| EDGE_JP["🌐 CDN Edge\n(Tokyo PoP)"]
        U_EU2(["👤 Paris User"]) -->|"5ms RTT"| EDGE_EU["🌐 CDN Edge\n(Paris PoP)"]
        U_US2(["👤 NYC User"]) -->|"5ms RTT"| EDGE_US["🌐 CDN Edge\n(NYC PoP)"]
        EDGE_JP -->|"Cache MISS only"| ORIGIN2["🖧 Origin\n(us-east-1)"]
        EDGE_EU -->|"Cache MISS only"| ORIGIN2
        EDGE_US -->|"Cache MISS only"| ORIGIN2
    end

    style WITHOUT_CDN fill:#fee2e2,stroke:#ef4444
    style WITH_CDN fill:#dcfce7,stroke:#22c55e
```

**What to cache on CDN:**

- ✅ Static assets (JS, CSS, images, fonts)
- ✅ Public API responses (product listings, news feeds)
- ✅ Video/audio streams
- ❌ Authenticated user data (use `Cache-Control: private`)
- ❌ Real-time or frequently updated data

---

## Layer 4 — Application Cache (Redis & Memcached)

This is the layer most discussed in FAANG interviews.

```mermaid
flowchart LR
    subgraph WITHOUT["❌ Without App Cache\n(Every request hits DB)"]
        A1["App Server"] -->|"116,000 req/sec"| DB1[("Database\n🔴 OVERLOADED")]
    end

    subgraph WITH["✅ With Redis Cache\n(95% served from memory)"]
        A2["App Server"] -->|"Check cache first"| REDIS["Redis\n⚡ ~0.1ms\n~110,200 req/sec\n(95% hit rate)"]
        REDIS -->|"Cache HIT"| A2
        REDIS -->|"Cache MISS\n~5,800 req/sec"| DB2[("Database\n✅ Healthy load")]
        DB2 -->|"Result → populate cache"| REDIS
    end

    style WITHOUT fill:#fee2e2,stroke:#ef4444
    style WITH fill:#dcfce7,stroke:#22c55e
```

### Redis vs. Memcached

| Feature               | Redis                                         | Memcached                   |
| --------------------- | --------------------------------------------- | --------------------------- |
| **Data structures**   | String, Hash, List, Set, Sorted Set, Stream   | String only                 |
| **Persistence**       | ✅ RDB snapshots + AOF log                    | ❌ In-memory only           |
| **Replication**       | ✅ Master-replica + Sentinel                  | ❌ No native replication    |
| **Clustering**        | ✅ Redis Cluster (hash slots)                 | ✅ Client-side sharding     |
| **Pub/Sub**           | ✅ Built-in                                   | ❌ No                       |
| **Atomic operations** | ✅ INCR, LPUSH, ZADD                          | Limited                     |
| **Memory efficiency** | Slightly higher overhead                      | ✅ Slightly more efficient  |
| **Use case**          | Leaderboards, sessions, queues, rate limiting | Simple key-value cache only |

> **Interview answer:** _"I'd default to Redis in almost every case — the richer data structures, persistence, and native clustering make it far more versatile than Memcached."_

---

## Cache Eviction Policies

When the cache is full, the eviction policy decides which item to remove.

```mermaid
flowchart TD
    subgraph LRU_BOX["LRU — Least Recently Used\n(Default for most systems)"]
        direction LR
        LRU1["HEAD (Most Recent)\n↓\nKey D (accessed 1s ago)\nKey B (accessed 5s ago)\nKey A (accessed 30s ago)\nKey C (accessed 2min ago)\n↓\nTAIL (Least Recent) → EVICTED"]
    end

    subgraph LFU_BOX["LFU — Least Frequently Used"]
        direction LR
        LFU1["Key A: accessed 1,000×\nKey B: accessed 500×\nKey D: accessed 200×\nKey C: accessed 3× → EVICTED\n(least popular overall)"]
    end

    subgraph TTL_BOX["TTL — Time To Live\n(Explicit expiry)"]
        direction LR
        TTL1["Key: 'user:123:session'\nValue: { token: '...' }\nTTL: 3600 seconds\n→ Auto-deleted after 1 hour"]
    end

    style LRU_BOX fill:#dbeafe,stroke:#3b82f6
    style LFU_BOX fill:#fce7f3,stroke:#ec4899
    style TTL_BOX fill:#d1fae5,stroke:#10b981
```

### LRU in Action — Step by Step

```
Cache capacity: 3 slots

Request sequence: A, B, C, A, D

Step 1: GET A → MISS → Cache: [A]
Step 2: GET B → MISS → Cache: [B, A]
Step 3: GET C → MISS → Cache: [C, B, A]
Step 4: GET A → HIT  → Cache: [A, C, B]  ← A moved to front (recently used)
Step 5: GET D → MISS → Cache full!
                        EVICT B (least recently used, at the tail)
                        Cache: [D, A, C]
```

### LRU vs LFU — Which to Use?

| Scenario                    | Best Policy | Reason                                   |
| --------------------------- | ----------- | ---------------------------------------- |
| **URL Shortener redirects** | LRU         | Recent URLs are likely still hot         |
| **Trending products**       | LFU         | Most popular products should stay cached |
| **Session data**            | TTL         | Sessions have a natural expiry time      |
| **News feed**               | LRU         | Recent content is what users want        |
| **Music streaming**         | LFU         | Popular songs accessed millions of times |
| **Rate limiting counters**  | TTL         | Counters reset after a time window       |

### All Redis Eviction Policies

| Policy           | Evicts                       | Best For                           |
| ---------------- | ---------------------------- | ---------------------------------- |
| `allkeys-lru`    | LRU across all keys          | General-purpose cache              |
| `volatile-lru`   | LRU among keys with TTL only | Mix of cache + persistent data     |
| `allkeys-lfu`    | LFU across all keys          | Frequency-based (trending content) |
| `allkeys-random` | Random key                   | When access pattern is uniform     |
| `volatile-ttl`   | Key with shortest TTL first  | Prioritize expiring data           |
| `noeviction`     | ❌ Returns error when full   | When data loss is unacceptable     |

---

## Cache Invalidation Strategies

> _"There are only two hard things in Computer Science: cache invalidation and naming things."_ — Phil Karlton

### Strategy 1 — Cache-Aside (Lazy Loading) ⭐ Most Common

The application manages the cache explicitly. On a miss, it loads from DB and populates the cache.

```mermaid
sequenceDiagram
    participant APP as ⚙️ App
    participant CACHE as 🔴 Cache
    participant DB as 🗄️ Database

    Note over APP,DB: READ — Cache-Aside
    APP->>CACHE: GET user:123
    CACHE-->>APP: nil (Cache MISS)
    APP->>DB: SELECT * FROM users WHERE id=123
    DB-->>APP: { id:123, name:"Alice" }
    APP->>CACHE: SET user:123 { name:"Alice" } TTL=300s
    APP-->>APP: Return data to caller

    Note over APP,DB: WRITE — Invalidate on update
    APP->>DB: UPDATE users SET name="Alicia" WHERE id=123
    APP->>CACHE: DEL user:123 ← Invalidate stale cache
    Note over APP,DB: Next read will be a MISS → re-populate
```

```
✅ Cache only what's actually needed (lazy)
✅ Cache failures don't break the app (fallback to DB)
✅ Simple to implement
❌ Cache miss on first request (cold start)
❌ Potential stale data between write and invalidation (race condition)
```

---

### Strategy 2 — Write-Through

Every write goes through the cache synchronously before returning success.

```mermaid
sequenceDiagram
    participant APP as ⚙️ App
    participant CACHE as 🔴 Cache
    participant DB as 🗄️ Database

    APP->>CACHE: SET user:123 { name:"Alice" }
    CACHE->>DB: INSERT/UPDATE users (synchronous)
    DB-->>CACHE: Success
    CACHE-->>APP: Success
    Note over APP,DB: Cache and DB always in sync ✅
    Note over APP,DB: But: every write pays the DB round trip ❌
```

```
✅ Cache is always consistent with the database
✅ No stale reads
❌ Write latency = cache write + DB write
❌ Cache fills with data that may never be read (write-heavy apps waste memory)
```

---

### Strategy 3 — Write-Behind (Write-Back)

Writes go to cache immediately; the cache asynchronously flushes to the database.

```mermaid
sequenceDiagram
    participant APP as ⚙️ App
    participant CACHE as 🔴 Cache
    participant QUEUE as 📨 Write Queue
    participant DB as 🗄️ Database

    APP->>CACHE: SET user:123 { name:"Alice" }
    CACHE-->>APP: Success (immediate!) ⚡
    CACHE->>QUEUE: Enqueue write job

    Note over CACHE,DB: Asynchronous — happens later
    QUEUE->>DB: Batch UPDATE users ...
    DB-->>QUEUE: Success
```

```
✅ Extremely fast writes (returns before DB write)
✅ Batching reduces DB write pressure
❌ Risk of data loss if cache crashes before flushing
❌ Complex to implement correctly
❌ Not suitable for financial transactions
```

---

### Strategy 4 — Refresh-Ahead (Proactive Refresh)

The cache predicts which keys will expire soon and pre-fetches them before they go stale.

```mermaid
flowchart LR
    MONITOR["Cache Monitor\n(background process)"]
    CHECK{"Key TTL\n< 20% remaining?"}
    PREFETCH["Asynchronously\nfetch fresh data\nfrom DB"]
    UPDATE["Update cache\nbefore it expires"]
    SERVE["User gets\ncache HIT ✅\n(never sees a miss)"]

    MONITOR --> CHECK
    CHECK -- Yes --> PREFETCH --> UPDATE --> SERVE
    CHECK -- No --> SERVE
```

```
✅ Zero cache misses for hot data (best user experience)
✅ Smooth for predictable access patterns
❌ May prefetch data that's never accessed (wasted DB load)
❌ Complex implementation
```

### Strategy Comparison

| Strategy          | Write Latency      | Read Latency | Consistency    | Complexity | Best For                   |
| ----------------- | ------------------ | ------------ | -------------- | ---------- | -------------------------- |
| **Cache-Aside**   | Low                | High on miss | Eventual       | Low        | General read-heavy apps    |
| **Write-Through** | High (synchronous) | Low          | Strong         | Medium     | Read-heavy, write-rare     |
| **Write-Behind**  | Very Low           | Low          | Eventual       | High       | Write-heavy, loss-tolerant |
| **Refresh-Ahead** | N/A                | Very Low     | Near-real-time | High       | Predictable hot data       |

---

## Cache Pitfalls & Solutions

### Pitfall 1 — Cache Stampede (Thundering Herd)

```mermaid
sequenceDiagram
    participant C1 as Client 1
    participant C2 as Client 2
    participant C3 as Client 3
    participant CACHE as Cache
    participant DB as Database

    Note over C1,DB: ❌ Problem: Key expires at the same moment
    CACHE->>CACHE: TTL expires for "trending:feed"
    C1->>CACHE: GET trending:feed → MISS
    C2->>CACHE: GET trending:feed → MISS
    C3->>CACHE: GET trending:feed → MISS
    C1->>DB: SELECT ... (duplicate query!)
    C2->>DB: SELECT ... (duplicate query!)
    C3->>DB: SELECT ... (duplicate query!)

    Note over C1,DB: ✅ Fix: Mutex Lock on cache miss
    C1->>CACHE: GET trending:feed → MISS
    C1->>CACHE: SETNX lock:trending:feed 1 EX 5s
    Note over C1: Acquired lock — only C1 fetches from DB
    C2->>CACHE: SETNX lock:trending:feed → ❌ Lock taken
    Note over C2: C2 waits and retries — gets cache HIT on retry
    C1->>DB: SELECT ... (single query)
    C1->>CACHE: SET trending:feed [data] TTL=300s
    C1->>CACHE: DEL lock:trending:feed
```

### Pitfall 2 — Cache Penetration

Requests for **non-existent keys** bypass the cache and hammer the DB every time.

```mermaid
flowchart LR
    subgraph ATTACK["❌ Cache Penetration Attack"]
        ATK(["😈 Attacker"]) -->|"GET user:-1\nGET user:-2\n..."| CACHE2["Cache\n(always MISS\n— key doesn't exist)"]
        CACHE2 -->|"Every request"| DB3[("DB\n🔴 Overloaded")]
    end

    subgraph FIX["✅ Fix: Bloom Filter + Null Caching"]
        REQ(["Request"]) --> BF["Bloom Filter\n(probabilistic set membership)\nKey in DB? NO → reject instantly"]
        BF -->|"Possibly yes"| CACHE3["Cache"]
        CACHE3 -->|"MISS"| DB4[("DB")]
        DB4 -->|"Record not found"| NULL_CACHE["Cache null result\nwith short TTL\n(e.g., 60s)"]
    end

    style ATTACK fill:#fee2e2,stroke:#ef4444
    style FIX fill:#dcfce7,stroke:#22c55e
```

### Pitfall 3 — Cache Avalanche

Many cache keys expire **at the same time**, causing a sudden spike of DB queries.

```
❌ Problem:
  All product pages cached with TTL=3600s at midnight
  At 1:00 AM, all 100,000 keys expire simultaneously
  → 100,000 DB queries hit at once → DB crashes

✅ Fix: TTL Jitter
  Instead of TTL = 3600
  Use TTL = 3600 + random(0, 600)  ← adds up to 10min of jitter
  Keys now expire spread across a 10-minute window
  → DB load smoothed out ✅
```

---

## Worked Example — Caching in the URL Shortener

```mermaid
flowchart TD
    USER(["👤 User"])

    subgraph BROWSER_CACHE["L1 — Browser Cache"]
        BC["Cache-Control: no-store\n(redirects must not be cached\nin browser — we need analytics)"]
    end

    subgraph CDN_CACHE["L2 — CDN Cache (CloudFront)"]
        CDN2["Cache redirect responses\nfor hot short codes\nTTL = 60s\nReduces ~40% of origin hits"]
    end

    subgraph APP_CACHE["L4 — Redis (Application Cache)"]
        RD2["Key: short_code → long_url\n10 GB · LRU eviction\nTTL = min(url_expiry, 24h)\n~95% cache hit rate\nReduces Cassandra from 116K → 6K req/sec"]
    end

    subgraph DB_CACHE["L5 — Cassandra Internal"]
        CC["Row cache + key cache\nHot partition data\nheld in Cassandra heap"]
    end

    DB2[("Cassandra Cluster")]

    USER --> BROWSER_CACHE --> CDN_CACHE --> APP_CACHE --> DB_CACHE --> DB2

    style CDN_CACHE fill:#0ea5e9,color:#fff,stroke:none
    style APP_CACHE fill:#ef4444,color:#fff,stroke:none
```

**Cache decisions for the URL Shortener:**

| Decision                   | Choice                            | Reason                                            |
| -------------------------- | --------------------------------- | ------------------------------------------------- |
| **Cache strategy**         | Cache-Aside                       | Simple, lazy-loads only accessed URLs             |
| **Eviction policy**        | `allkeys-lru` + TTL               | Recent URLs are hot; TTL mirrors URL expiry       |
| **Invalidation**           | DEL on URL update/delete          | Immediately removes stale entry                   |
| **Stampede protection**    | Redis `SETNX` mutex lock          | Prevents duplicate DB fetches on popular expiries |
| **Penetration protection** | Return 404 and cache null for 60s | Prevents DB hits for invalid short codes          |
| **TTL jitter**             | `expiry ± random(0, 300s)`        | Prevents mass expiry of URLs created in bulk      |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Cache-Aside:    App checks cache → on MISS load DB → populate cache
Write-Through:  Every write → cache + DB synchronously
Write-Behind:   Write to cache only → async flush to DB later
Refresh-Ahead:  Pre-fetch hot keys before they expire

LRU: Evict the least recently accessed item
LFU: Evict the least frequently accessed item
TTL: Evict after a fixed time window

Stampede:    Many simultaneous misses → fix with mutex lock
Penetration: Non-existent keys bypass cache → fix with Bloom Filter
Avalanche:   Mass simultaneous expiry → fix with TTL jitter
```

### The Interview Phrase

```
"For this read-heavy system, I'd use Cache-Aside with Redis in front
 of the database. The eviction policy would be allkeys-lru since recency
 predicts access probability. I'd add TTL jitter of ±10% to prevent
 cache avalanche, and a Redis SETNX mutex to handle cache stampede on
 popular key expiry. For cache penetration, I'd cache null results for
 60 seconds and optionally add a Bloom Filter at the app layer."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                             | 🟢 Green Flag                                            |
| --------------------------------------- | -------------------------------------------------------- |
| "Just add Redis" with no further detail | Specify strategy, eviction policy, TTL, and invalidation |
| Ignore cache invalidation               | Address it explicitly — it's the hardest problem         |
| Use Write-Through for write-heavy apps  | Match strategy to workload (Write-Behind for writes)     |
| Forget cache stampede / avalanche       | Always mention TTL jitter and mutex lock                 |
| Cache authenticated user data on CDN    | CDN only for `Cache-Control: public` responses           |
| Treat Redis and Memcached as identical  | Know Redis's richer features and when each fits          |

> [!IMPORTANT]
> Cache invalidation is the hardest problem in caching. Always address it explicitly. Say: _"When a URL is updated or deleted, I immediately `DEL` the cache key so the next read fetches fresh data from the DB."_

> [!TIP]
> Mentioning **cache stampede**, **cache penetration**, and **cache avalanche** — and their mitigations — is a strong senior signal. Most candidates only talk about hit rate and eviction policies.
