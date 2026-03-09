# ⚡ Level 4 — Caching

> Caching is one of the highest-impact optimizations in system design.

---

## 4.1 What is Caching?

Store frequently-accessed data in a fast layer to avoid slow recomputation or database hits.

```
WITHOUT CACHE:
Request ──► App Server ──► Database (5-50ms) ──► Response

WITH CACHE:
Request ──► App Server ──► Cache (Redis) (< 1ms) ──► Response
                               │ Cache Miss
                               └──► Database ──► Store in Cache ──► Response
```

**Cache Hit Ratio** = Cache Hits / Total Requests
- Good: > 80%
- Great: > 95%

---

## 4.2 Cache Levels

```
L1: CPU Cache       ~1ns       Tiny, per-core
L2: CPU Cache       ~4ns       Slightly larger
L3: CPU Cache       ~40ns      Shared across cores
RAM                 ~100ns     Application memory
Disk (SSD)          ~100μs
Remote Cache (Redis)~1ms       Network hop
Database            ~5-50ms    Disk I/O + query
```

### Where Caching Lives in Architecture

```
[Browser Cache]
      │
      ▼
[CDN Cache] ← Static assets (JS, CSS, images)
      │
      ▼
[Load Balancer Cache]
      │
      ▼
[Application Cache (in-memory)]
      │
      ▼
[Distributed Cache (Redis/Memcached)]
      │
      ▼
[Database Query Cache]
      │
      ▼
[Database]
```

---

## 4.3 Cache Writing Strategies

### Cache-Aside (Lazy Loading) — Most Common

```
READ:
App ──► Cache? ──► Hit: Return data ✓
              └──► Miss: Query DB ──► Write to Cache ──► Return data

WRITE:
App ──► Write to DB ──► Invalidate Cache entry
```
✅ Only caches what's needed
❌ Cache miss causes 3 trips; possible stale data

---

### Write-Through

```
WRITE:
App ──► Write to Cache ──► Write to DB (synchronous)
READ:
App ──► Cache (always up to date)
```
✅ Cache always in sync with DB
❌ Every write has latency penalty; cache may store unused data

---

### Write-Back (Write-Behind)

```
WRITE:
App ──► Write to Cache ──► Return immediately (async write to DB later)
```
✅ Very fast writes
❌ Risk of data loss if cache crashes before DB write

---

## 4.4 Cache Eviction Policies

When cache is full, which item to remove?

| Policy | Description | Best For |
|---|---|---|
| **LRU** (Least Recently Used) | Remove item not accessed longest | General purpose |
| **LFU** (Least Frequently Used) | Remove least popular item | Popularity-based access |
| **FIFO** | Remove oldest item | Simple queues |
| **TTL** (Time to Live) | Remove after X seconds | Session tokens, rate limits |
| **Random** | Remove random item | When order doesn't matter |

---

## 4.5 Cache Pitfalls

### Cache Stampede (Thundering Herd)
```
Problem:
  Popular cache entry expires ──► 10,000 requests all hit DB simultaneously!

Solution:
  1. Probabilistic Early Expiration (refresh before it expires)
  2. Mutex Lock (only 1 request fetches, others wait)
  3. Background refresh job
```

### Cache Penetration
```
Problem:
  Attacker requests key that NEVER exists ──► Always bypasses cache ──► DB overloaded

Solution:
  Cache null results ("key=null, TTL=60s")
  Use Bloom Filter to check if key could possibly exist
```

### Cache Avalanche
```
Problem:
  Many cache entries expire at the same time ──► DB avalanche!

Solution:
  Add random jitter to TTLs (TTL = base_ttl + random(0, 300))
```

---

## 4.6 Redis vs Memcached

| | Redis | Memcached |
|---|---|---|
| Data structures | Strings, Lists, Sets, Hashes, Sorted Sets | Strings only |
| Persistence | Yes (RDB, AOF) | No |
| Replication | Yes | No |
| Pub/Sub | Yes | No |
| Use cases | Sessions, leaderboards, queues, pub-sub | Simple caching |

---

## ✅ Checklist Before Moving On

- [ ] I can explain cache-aside vs write-through
- [ ] I know what LRU eviction means
- [ ] I can describe cache stampede and how to fix it
- [ ] I know when to use Redis vs Memcached

---

➡️ **Next:** [Level 5 — Messaging & Queues](../05-messaging/README.md)
