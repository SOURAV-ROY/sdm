# 🔗 System Design: URL Shortener (like bit.ly)

> Classic beginner system design. Master this first.

---

## Step 1: Clarify Requirements

### Functional Requirements
- Given a long URL, generate a short URL
- Given a short URL, redirect to the original URL
- URLs expire after X days (optional)
- Custom aliases (e.g., `short.ly/my-brand`)

### Non-Functional Requirements
- High availability (99.99% uptime)
- Low latency redirects (< 10ms)
- Scale: 100M URLs created/day, 10B redirects/day

---

## Step 2: Estimate Scale

```
Write (URL creation):
  100M URLs/day = 100M / 86,400 = ~1,160 writes/sec

Read (URL redirect):
  10B redirects/day = ~116,000 reads/sec
  Read:Write ratio = 100:1

Storage:
  Each URL record: ~500 bytes
  100M/day × 365 × 5 years = ~182 billion records
  182B × 500 bytes = ~91 TB

Bandwidth:
  Reads: 116,000/sec × 500 bytes = ~58 MB/s
```

---

## Step 3: High-Level Design

```
          ┌─────────────────────────────────────────────────┐
          │                  API Layer                      │
          │   POST /shorten   │   GET /:shortCode           │
          └─────────────────────────────────────────────────┘
                    │                     │
                    ▼                     ▼
          ┌──────────────┐      ┌──────────────────┐
          │  URL Service │      │   Redirect       │
          │  (create)    │      │   Service        │
          └──────┬───────┘      └────────┬─────────┘
                 │                       │
                 ▼                       ▼
          ┌──────────────┐      ┌──────────────────┐
          │  ID Generator│      │   Cache (Redis)  │
          │  (short code)│      │   shortCode→URL  │
          └──────┬───────┘      └────────┬─────────┘
                 │                       │ Cache miss
                 ▼                       ▼
          ┌─────────────────────────────────────────┐
          │            Database (MySQL)             │
          │  id | short_code | long_url | created   │
          └─────────────────────────────────────────┘
```

---

## Step 4: URL Shortening Algorithm

### Option A: Hash + Truncate

```
long_url = "https://www.example.com/very/long/path"
hash = MD5(long_url) = "1a2b3c4d5e6f..."
short_code = base62(hash[:8]) = "dX3kR9mQ"
```

**Problem:** Hash collisions! Two different URLs could produce same short code.

### Option B: Auto-increment ID + Base62 Encode ✅ Recommended

```
DB auto-increment: id = 12345678
base62(12345678) = "5Fgk2"

Characters: [0-9, a-z, A-Z] = 62 characters
7-char code: 62^7 = 3.5 trillion unique URLs
```

### Option C: Snowflake ID (Distributed)

```
64-bit ID = [timestamp 41 bits][machine_id 10 bits][sequence 12 bits]

Machine ID ensures no collision across distributed ID generators
```

---

## Step 5: Database Schema

```sql
CREATE TABLE urls (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  short_code   VARCHAR(10) UNIQUE NOT NULL,
  long_url     TEXT NOT NULL,
  user_id      BIGINT,
  created_at   TIMESTAMP DEFAULT NOW(),
  expires_at   TIMESTAMP,
  click_count  BIGINT DEFAULT 0
);

CREATE INDEX idx_short_code ON urls(short_code);
```

---

## Step 6: Redirect Flow

```
User visits: short.ly/dX3kR9mQ

1. DNS resolves short.ly ──► Load Balancer
2. Request hits Redirect Service
3. Check Redis cache for "dX3kR9mQ"
   └── Cache HIT ──► Return HTTP 301/302 with Location header
   └── Cache MISS ──► Query DB ──► Store in Redis ──► Return redirect

HTTP 301 vs 302:
  301 (Permanent): Browser caches, less server load, can't track clicks
  302 (Temporary): No browser cache, every visit hits server, can track analytics
```

---

## Step 7: Full Architecture

```
                    ┌──────────────────────────────────────┐
Clients ──────────► │         Load Balancer                │
                    └────────────────┬─────────────────────┘
                                     │
              ┌──────────────────────┼──────────────────────┐
              ▼                      ▼                       ▼
      ┌──────────────┐      ┌──────────────┐        ┌──────────────┐
      │  URL Creator │      │  Redirector  │        │  Analytics   │
      │  Service     │      │  Service     │        │  Service     │
      └──────┬───────┘      └──────┬───────┘        └──────┬───────┘
             │                     │                        │
             │              ┌──────▼───────┐               │
             │              │  Redis Cache │               │
             │              └──────┬───────┘               │
             │                     │ Miss                  │
             ▼                     ▼                       ▼
      ┌─────────────────────────────────────────────────────────┐
      │                MySQL (Primary + Replicas)               │
      │                Read from replicas, write to primary     │
      └─────────────────────────────────────────────────────────┘
                                                        │
                                               ┌────────▼────────┐
                                               │  Kafka Stream   │
                                               │  (click events) │
                                               └─────────────────┘
```

---

## Step 8: Trade-offs & Edge Cases

| Concern | Solution |
|---|---|
| Spam/malicious URLs | URL scanning on creation |
| Same URL submitted twice | Check existing short code (idempotency) |
| URL expiration | Background job deletes expired entries |
| High read load | Redis cache layer |
| ID generation at scale | Distributed Snowflake IDs |
| Analytics | Async write to Kafka, consumer updates counts |

---

## 📊 Summary

```
Scale: 100M creates/day, 10B redirects/day
Core: Base62(auto-increment ID) for short codes
Cache: Redis (hot URLs) with 99%+ cache hit ratio
DB: MySQL (sharded by short_code range if needed)
Redirect: HTTP 302 for analytics, 301 for performance
```
