---
title: Rate Limiting
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Rate Limiting — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Very High** — "How would you prevent API abuse?" appears in nearly every FAANG system design or deep-dive round. Know the algorithms and where to enforce them.

Rate limiting controls how many requests a client can make in a given time window, protecting your system from:

- 🚨 **DDoS attacks** — malicious flooding
- 🤖 **Bot scraping** — automated abuse
- 🐛 **Runaway clients** — buggy code in a loop
- 💰 **Cost overruns** — unbounded API usage in pay-per-use models

---

## Where to Enforce Rate Limiting

```mermaid
flowchart TD
    CLIENT(["👤 Client"])

    subgraph L1_RL["Layer 1 — CDN / Edge\n(Cloudflare, Fastly)"]
        CDN_RL["Rate limit by IP\nBefore traffic hits your infra\nBest for: DDoS, bot traffic"]
    end

    subgraph L2_RL["Layer 2 — API Gateway\n(Kong, AWS API GW)"]
        GW_RL["Rate limit by API key, user, IP\nCentralized enforcement\nBest for: Tenant quotas, billing tiers"]
    end

    subgraph L3_RL["Layer 3 — Application\n(Middleware in service)"]
        APP_RL["Rate limit by user ID, endpoint\nFine-grained business rules\nBest for: Feature-specific limits"]
    end

    subgraph L4_RL["Layer 4 — Database / Downstream\n(Circuit Breaker)"]
        DB_RL["Protect DB from query floods\nCircuit breaker pattern\nBest for: Internal service protection"]
    end

    CLIENT --> L1_RL --> L2_RL --> L3_RL --> L4_RL

    style L1_RL fill:#ef4444,color:#fff,stroke:none
    style L2_RL fill:#f59e0b,color:#fff,stroke:none
    style L3_RL fill:#0ea5e9,color:#fff,stroke:none
    style L4_RL fill:#10b981,color:#fff,stroke:none
```

> **Enforce at the API Gateway** for most systems. It centralizes logic, keeps services clean, and works across all clients.

---

## The 5 Rate Limiting Algorithms

<ClientOnly>
  <RateLimiter />
</ClientOnly>

### Algorithm 1 — Fixed Window Counter

Divide time into fixed windows. Count requests per window. Reject when over the limit.

```mermaid
flowchart LR
    subgraph FW["Fixed Window: 5 req / 1 minute"]
        direction TB
        W1["Window: 12:00–12:01\n[req1][req2][req3][req4][req5]\n✅ All allowed"]
        W2["Window: 12:01–12:02\n[req1][req2][req3][req4][req5][req6]\n❌ req6 rejected (limit=5)"]
        W3["Window: 12:02–12:03\n[req1]\nCounter resets ✅"]
    end

    subgraph PROB["❌ Boundary Attack"]
        direction TB
        P1["12:00:55 → 5 requests (last 5s of window 1)"]
        P2["12:01:00 → 5 requests (first 5s of window 2)"]
        P3["Effective: 10 requests in 10 seconds\n= 2× the intended limit!"]
        P1 --> P3
        P2 --> P3
    end

    style FW fill:#dcfce7,stroke:#22c55e
    style PROB fill:#fee2e2,stroke:#ef4444
```

```
✅ Simple — just an integer counter per user per window
✅ Very fast — single Redis INCR + EXPIRE
❌ Boundary attack: burst 2× the limit at window edges
```

**Redis implementation:**

```
INCR rate:user:42:1701388800   ← key = user + unix minute timestamp
EXPIRE rate:user:42:1701388800 60
IF count > limit THEN reject
```

---

### Algorithm 2 — Sliding Window Log

Store a timestamp for every request. Count how many timestamps fall in the last N seconds.

```mermaid
flowchart TD
    subgraph SWL["Sliding Window Log: 5 req / 60 seconds"]
        direction TB
        LOG["Stored timestamps (sorted set):\n[12:00:01, 12:00:15, 12:00:30, 12:00:45, 12:00:58]"]
        NEW_REQ["New request at 12:01:05"]
        SLIDE["Remove timestamps older than 12:00:05\n(60 seconds ago)\nRemaining: [12:00:15, 12:00:30, 12:00:45, 12:00:58]\nCount = 4 < 5 → ✅ Allow"]
    end
    LOG --> NEW_REQ --> SLIDE
```

```
✅ Perfectly accurate — no boundary attack
❌ High memory: must store every request timestamp
❌ O(N) cleanup: must remove old timestamps per request
Use: When precision is critical and traffic is low
```

**Redis implementation:**

```
ZADD rate:user:42 <timestamp> <request_id>
ZREMRANGEBYSCORE rate:user:42 0 <now - 60s>
count = ZCARD rate:user:42
EXPIRE rate:user:42 60
```

---

### Algorithm 3 — Sliding Window Counter ⭐ Best Balance

Hybrid approach: uses fixed windows but approximates a sliding window using the previous window's count.

```mermaid
flowchart TD
    subgraph SWC["Sliding Window Counter: 5 req / 1 min"]
        direction TB
        PREV["Previous window (12:00–12:01):\n4 requests"]
        CURR["Current window (12:01–12:02):\n3 requests (so far)\nWe're 30s into this window (50%)"]
        CALC["Estimated count =\nprev_count × (1 - overlap%) + curr_count\n= 4 × (1 - 0.5) + 3\n= 2 + 3 = 5\n→ At limit, reject next request"]
    end

    PREV --> CALC
    CURR --> CALC
```

```
✅ Approximates sliding window accuracy
✅ Only 2 counters per user (prev + curr window)
✅ Much lower memory than Sliding Window Log
❌ Approximation (not 100% exact — but good enough)
Best for: Most production rate limiters (Cloudflare, Nginx use this)
```

<CodePlayground preset="rate-limiter" />

---

### Algorithm 4 — Token Bucket ⭐ Most Commonly Used

A bucket holds tokens. Each request consumes a token. Tokens refill at a fixed rate.

```mermaid
flowchart TD
    subgraph TB_ALGO["Token Bucket: capacity=10, refill=2 tokens/sec"]
        direction LR
        BUCKET["🪣 Bucket\nCapacity: 10 tokens\nCurrent: 7 tokens"]
        REFILL["⏱️ Refill: +2 tokens/sec\n(up to capacity)"]
        REQ["Incoming Request"]
        CHECK{"Tokens\navailable?"}
        ALLOW["✅ Allow\nConsume 1 token"]
        REJECT["❌ Reject\n429 Too Many Requests"]

        REQ --> CHECK
        CHECK -- Yes --> ALLOW
        CHECK -- No --> REJECT
        REFILL --> BUCKET
        ALLOW --> BUCKET
    end
```

```
✅ Allows bursting (use saved-up tokens for traffic spikes)
✅ Smooth refill — doesn't allow sudden boundary attacks
✅ Simple to implement with Redis
✅ Used by AWS API Gateway, Stripe, Twitter API
❌ Harder to reason about exact request counts per window
```

**Token Bucket with Redis:**

```lua
-- Lua script (atomic in Redis)
local tokens = redis.call('GET', key) or capacity
local now = tonumber(ARGV[1])
local last = redis.call('GET', key..':last') or now
local delta = (now - last) * refill_rate
tokens = math.min(capacity, tokens + delta)
if tokens >= 1 then
    tokens = tokens - 1
    redis.call('SET', key, tokens)
    return 1  -- allow
else
    return 0  -- reject
end
```

<CodePlayground preset="token-bucket" />

---

### Algorithm 5 — Leaky Bucket

Requests enter a queue (bucket). They are processed at a **constant rate**, regardless of how fast they arrive. Excess requests overflow and are dropped.

```mermaid
flowchart TD
    subgraph LB_ALGO["Leaky Bucket: drain rate = 10 req/sec"]
        direction LR
        BURST_IN(["🌊 Bursty\nIncoming Traffic\n(50 req in 1 sec)"])
        BUCKET2["🪣 Bucket\n(Queue capacity: 20)\n\n[req1][req2]...[req20]"]
        OVERFLOW["❌ req21–req50\nDropped (overflow)"]
        DRAIN["⬇️ Steady drain:\n10 req/sec processed\n(smooth output)"]
        OUT["⚙️ Server\n(receives steady 10/sec)"]

        BURST_IN --> BUCKET2
        BURST_IN --> OVERFLOW
        BUCKET2 --> DRAIN --> OUT
    end
```

```
✅ Guarantees smooth, predictable output rate to the server
✅ Prevents any burst from overwhelming downstream
❌ Bursty legitimate traffic gets queued or dropped
❌ Not great for user-facing APIs where bursts are expected
Best for: Rate-smoothing at infrastructure level (network packets, DB writes)
```

---

## Algorithm Comparison

| Algorithm                  | Memory   | Accuracy           | Burst Support   | Complexity | Best For                        |
| -------------------------- | -------- | ------------------ | --------------- | ---------- | ------------------------------- |
| **Fixed Window**           | ✅ O(1)  | ❌ Boundary attack | ❌ No           | ✅ Trivial | Simple internal limits          |
| **Sliding Window Log**     | ❌ O(N)  | ✅ Exact           | ✅ Natural      | Medium     | Low-traffic, precise billing    |
| **Sliding Window Counter** | ✅ O(1)  | ✅ ~Exact          | ⚠️ Limited      | Low        | Most production APIs            |
| **Token Bucket**           | ✅ O(1)  | ✅ Good            | ✅ Yes          | Medium     | User-facing APIs, SDKs          |
| **Leaky Bucket**           | O(queue) | ✅ Good            | ❌ Drops bursts | Medium     | Traffic shaping, infrastructure |

---

## Distributed Rate Limiting

A single Redis node is a bottleneck for rate limiting at scale. Here's how to distribute it.

```mermaid
flowchart TD
    subgraph PROBLEM["❌ Centralized Rate Limiting (SPOF)"]
        AG1["API GW Instance 1"] --> REDIS_SINGLE["Single Redis\n(SPOF + bottleneck)"]
        AG2["API GW Instance 2"] --> REDIS_SINGLE
        AG3["API GW Instance 3"] --> REDIS_SINGLE
    end

    subgraph LOCAL_APPROX["✅ Local Approximation (Low Latency)"]
        AG4["API GW Instance 1\nLocal counter: ~33 req/min"] --> REDIS_CLUSTER2["Redis Cluster\n(periodic sync every 1s)"]
        AG5["API GW Instance 2\nLocal counter: ~33 req/min"] --> REDIS_CLUSTER2
        AG6["API GW Instance 3\nLocal counter: ~33 req/min"] --> REDIS_CLUSTER2
        NOTE2["Each instance allows limit/N locally.\nSync to Redis every second.\nSmall window of over-counting acceptable."]
    end

    style PROBLEM fill:#fee2e2,stroke:#ef4444
    style LOCAL_APPROX fill:#dcfce7,stroke:#22c55e
```

**Strategies for distributed rate limiting:**

| Strategy                   | How                                                 | Trade-off                                |
| -------------------------- | --------------------------------------------------- | ---------------------------------------- |
| **Centralized Redis**      | All GW nodes share one Redis counter                | Accurate, but Redis is bottleneck + SPOF |
| **Redis Cluster**          | Shard counters across Redis nodes                   | High availability, consistent            |
| **Local approximation**    | Each node tracks `limit / N`, syncs periodically    | Slightly inaccurate, very fast           |
| **Sliding window at edge** | CDN (Cloudflare) handles before traffic hits origin | Stops DDoS at edge, no infra load        |

---

## HTTP Response Headers for Rate Limiting

Always return these headers so clients can self-throttle:

```
HTTP/1.1 200 OK
X-RateLimit-Limit: 100         ← max requests per window
X-RateLimit-Remaining: 47      ← requests remaining in current window
X-RateLimit-Reset: 1701388860  ← Unix timestamp when window resets

HTTP/1.1 429 Too Many Requests
Retry-After: 30                ← seconds until client can retry
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
```

---

## Worked Example: Rate Limiting the URL Shortener API

```mermaid
flowchart TD
    CLIENT2(["👤 User / API Client"])

    subgraph GATEWAY["API Gateway Rate Limits"]
        direction TB
        RL1["🔒 Global IP limit:\n1,000 req/min per IP\n(Token Bucket · CDN edge)"]
        RL2["🔑 Authenticated API limit:\n100 shortens/day per user\n(Sliding Window Counter · Redis)"]
        RL3["📖 Read limit:\n10,000 redirects/min per short code\n(Token Bucket · prevents viral hotspot abuse)"]
    end

    subgraph REDIS_RL["Redis Rate Limit Keys"]
        KEY1["rate:ip:203.0.113.5 → 47 (TTL: 60s)"]
        KEY2["rate:user:42:shorten:20231201 → 23 (TTL: 24h)"]
        KEY3["rate:shortcode:abc123 → 8932 (TTL: 60s)"]
    end

    CLIENT2 --> GATEWAY
    GATEWAY --> REDIS_RL
```

**Rate limit tiers for the URL Shortener:**

| Tier                       | Limit            | Algorithm              | Key                  | Reason              |
| -------------------------- | ---------------- | ---------------------- | -------------------- | ------------------- |
| **Anonymous reads**        | 1,000 req/min/IP | Token Bucket           | `rate:ip:<ip>`       | Prevent scraping    |
| **Authenticated shortens** | 100/day/user     | Sliding Window Counter | `rate:user:<id>:day` | Quota enforcement   |
| **API key (paid tier)**    | 10,000/day/key   | Token Bucket           | `rate:key:<api_key>` | Billing tiers       |
| **Viral short code**       | 50,000 req/min   | Token Bucket           | `rate:code:<code>`   | Hot link protection |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Fixed Window:           Count per time window — simple, boundary attack risk
Sliding Window Log:     Exact but O(N) memory — timestamp per request
Sliding Window Counter: Approximate sliding with 2 counters — best balance
Token Bucket:           Tokens refill at rate — allows bursting, widely used
Leaky Bucket:           Smooth output rate — good for infra, bad for user APIs
Distributed RL:         Local approx + periodic Redis sync — scale across GW nodes
```

### The Interview Phrase

```
"I'd implement rate limiting at the API Gateway using a Token Bucket
 algorithm backed by Redis. Token Bucket is ideal because it allows
 legitimate traffic bursts while still enforcing an average rate.
 Each user gets a Redis key holding their current token count; a Lua
 script atomically checks and decrements tokens to avoid race conditions.
 For distributed deployments across multiple gateway instances, I'd
 shard the Redis keys by user_id to distribute load. I'd return
 X-RateLimit-Remaining headers so clients can self-throttle, and
 429 Too Many Requests with a Retry-After header on rejection."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                                         | 🟢 Green Flag                                                  |
| --------------------------------------------------- | -------------------------------------------------------------- |
| "Just reject requests above the limit"              | Specify the algorithm and justify it                           |
| Enforce rate limits in every individual service     | Centralize at API Gateway                                      |
| Ignore distributed rate limiting                    | Address multi-instance rate limit counters                     |
| No 429 / Retry-After headers                        | Return proper HTTP 429 with Retry-After                        |
| Use Fixed Window without mentioning boundary attack | Know the limitation and mention Sliding Window or Token Bucket |
| One rate limit for all clients                      | Different tiers: anonymous, authenticated, paid API key        |

> [!IMPORTANT]
> **Use a Lua script in Redis** for atomic token bucket operations. A non-atomic `GET` + `SET` sequence has a race condition: two requests can both read "1 token remaining" and both succeed, bypassing the limit.

> [!TIP]
> Mentioning **different rate limit tiers** (anonymous vs. authenticated vs. paid API key) and **returning proper HTTP headers** (X-RateLimit-Remaining, Retry-After) shows real production experience.

---

## 🧠 Knowledge Check

<Quiz quiz-id="07-real-world-rate-limiter" />
