---
title: Back Of Envelope Estimation
related:
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
  - interview-prep/deep-dive-detailed-design
---

# Back-of-the-Envelope Estimation (Step 2 Deep Dive)

<DifficultyBadge level="advanced" />

> **Time Budget: 5 minutes** — Optional but powerful. Demonstrates engineering maturity.

Back-of-the-envelope estimation is the art of making **fast, structured approximations** to understand the scale a system needs to handle. You don't need exact numbers — you need **the right order of magnitude**.

---

## Why It Matters

Estimation bridges Requirements Clarification and High-Level Design. It answers the question:

> _"Is this a system that handles 100 requests/sec or 100,000 requests/sec? The architecture looks completely different."_

Interviewers use this phase to assess:

- Do you know your **powers of two** and **latency numbers**?
- Can you reason about scale **without a calculator**?
- Does your design match the scale you estimated?

---

## The Estimation Flow

```mermaid
flowchart TD
    A(["📋 Requirements & Scale Numbers\n(from Step 1 Clarification)"])
    B["Estimate Daily Active Users (DAU)"]
    C["Calculate Throughput\n(Reads/sec & Writes/sec)"]
    D["Estimate Storage\n(per record × total records)"]
    E["Estimate Bandwidth\n(data in + data out)"]
    F["Identify System Type"]

    G{"Read-Heavy?\n> 10:1 ratio"}
    H["→ Prioritize Cache\n(Redis, CDN)"]
    I["→ Prioritize Write\nScaling (Sharding, Queues)"]

    J(["✅ Estimation Complete\n→ Move to High-Level Design"])

    A --> B --> C --> D --> E --> F --> G
    G -- Yes --> H --> J
    G -- No --> I --> J

    style A fill:#6366f1,color:#fff,stroke:none
    style J fill:#10b981,color:#fff,stroke:none
    style H fill:#0ea5e9,color:#fff,stroke:none
    style I fill:#f59e0b,color:#fff,stroke:none
```

---

## The Two Foundational Tables

Before estimating anything, internalize these two tables. They are your building blocks.

### Powers of Two (Data Sizes)

| Power | Approx Value  | Name | Example               |
| ----- | ------------- | ---- | --------------------- |
| 2^10  | 1 Thousand    | 1 KB | A short text message  |
| 2^20  | 1 Million     | 1 MB | A compressed photo    |
| 2^30  | 1 Billion     | 1 GB | A standard movie file |
| 2^40  | 1 Trillion    | 1 TB | A large database      |
| 2^50  | 1 Quadrillion | 1 PB | A data warehouse      |

### Latency Numbers Every Engineer Should Know

```mermaid
gantt
    title Latency Comparison (Log Scale — Approximate)
    dateFormat X
    axisFormat %s ns

    section CPU
    L1 Cache Hit (0.5 ns)         : 0, 1
    L2 Cache Hit (7 ns)           : 0, 7
    RAM Access (100 ns)           : 0, 100

    section Disk & Network
    SSD Read (150 µs)             : 0, 150000
    Network: Same Datacenter (500 µs) : 0, 500000
    HDD Seek (10 ms)              : 0, 10000000
    Network: Cross-continent (150 ms) : 0, 150000000
```

| Operation                            | Latency | Rule of Thumb                  |
| ------------------------------------ | ------- | ------------------------------ |
| L1 cache hit                         | ~0.5 ns | Fastest possible               |
| RAM access                           | ~100 ns | 200× slower than L1            |
| SSD random read                      | ~150 µs | 1,000× slower than RAM         |
| Network round trip (same DC)         | ~500 µs | Avoid unnecessary network hops |
| HDD seek                             | ~10 ms  | Avoid disk seeks at scale      |
| Network round trip (cross-continent) | ~150 ms | User-perceived latency         |

> [!TIP]
> Memorize these three: **RAM (100ns) → SSD (150µs) → Network same DC (500µs)**. They anchor every latency argument you'll make.

---

## The 4 Estimation Pillars

Every estimation exercise covers these four areas:

```mermaid
mindmap
  root(("Estimation\nPillars"))
    Throughput
      Reads per second
      Writes per second
      Read-to-Write Ratio
    Storage
      Per record size
      Daily new data
      10-year total
    Bandwidth
      Inbound data rate
      Outbound data rate
      Peak vs Average
    Memory / Cache
      Working set size
      Cache hit ratio target
      RAM required per server
```

---

## Worked Example: URL Shortener

Using the requirements from Step 1:

- **100 million URLs shortened per day** (writes)
- **10 billion redirects per day** (reads)

### Pillar 1 — Throughput

```text
WRITES (URL Shortening):
  100 million / day
  = 100,000,000 / 86,400 seconds
  ≈ 1,160 writes/sec
  Round up → ~1,200 writes/sec

READS (Redirects):
  10 billion / day
  = 10,000,000,000 / 86,400 seconds
  ≈ 115,740 reads/sec
  Round up → ~116,000 reads/sec

READ-TO-WRITE RATIO:
  116,000 / 1,200 ≈ 100:1  → Extremely Read-Heavy ✅
```

> **Design signal:** A 100:1 read-to-write ratio means we need aggressive **caching** (Redis/Memcached) and potentially a **CDN** to absorb redirect traffic. Write infrastructure can be modest.

---

### Pillar 2 — Storage

```text
RECORD SIZE (one shortened URL entry):
  short_url_hash:  7 bytes  (e.g., "abc1234")
  long_url:       200 bytes (average URL length)
  created_at:       8 bytes (timestamp)
  expiry_at:        8 bytes (timestamp)
  user_id:          8 bytes (optional FK)
  ─────────────────────────────────────
  Total:         ~231 bytes ≈ 500 bytes (with overhead)

DAILY NEW DATA:
  100M records/day × 500 bytes = 50 GB/day

5-YEAR TOTAL:
  50 GB/day × 365 × 5 = ~91 TB

10-YEAR TOTAL:
  50 GB/day × 365 × 10 = ~182 TB
```

> **Design signal:** At ~182 TB over 10 years, we cannot store everything in a single database. We need **database sharding** or a distributed store like **Cassandra** or **DynamoDB**.

---

### Pillar 3 — Bandwidth

```text
WRITE BANDWIDTH (inbound):
  1,200 writes/sec × 500 bytes = 600 KB/sec ≈ 0.6 MB/sec
  → Negligible

READ BANDWIDTH (outbound redirect responses):
  116,000 reads/sec × 500 bytes = 58 MB/sec
  → Peak could be 2–3×: ~120–175 MB/sec ≈ ~1.4 Gbps

  (A standard 10 Gbps NIC handles this on a single server,
   but we still need multiple servers for fault tolerance.)
```

> **Design signal:** Outbound bandwidth is significant. A **CDN** can cache hot short URLs at the edge and absorb the majority of this traffic before it even reaches our servers.

---

### Pillar 4 — Memory / Cache

```text
HOT URLs (20% of URLs drive 80% of traffic — Pareto principle):
  100M active URLs × 20% = 20 million hot URLs

CACHE SIZE REQUIRED:
  20 million URLs × 500 bytes = 10 GB of cache

CACHE SERVER:
  A single Redis server with 32–64 GB RAM can hold
  the entire working set → 1-2 Redis nodes is sufficient
  (with replication for HA)
```

> **Design signal:** Our working set fits entirely in memory. **Cache-hit ratio will be very high** if we use an LRU eviction policy — this will absorb nearly all read traffic.

---

## The Full Estimation Summary (What You Say to the Interviewer)

```mermaid
flowchart LR
    subgraph INPUT["📋 Input (from Step 1)"]
        A1["100M writes/day\n10B reads/day"]
    end

    subgraph THROUGHPUT["⚡ Throughput"]
        B1["~1,200 writes/sec\n~116,000 reads/sec\nRatio: 100:1 Read-Heavy"]
    end

    subgraph STORAGE["💾 Storage"]
        C1["~500 bytes/record\n50 GB/day\n~182 TB over 10 years"]
    end

    subgraph BANDWIDTH["🌐 Bandwidth"]
        D1["Inbound: ~0.6 MB/sec\nOutbound: ~58 MB/sec\nPeak: ~175 MB/sec"]
    end

    subgraph MEMORY["🧠 Cache / Memory"]
        E1["Working set: ~10 GB\nFits in 1-2 Redis nodes\nHigh cache-hit ratio"]
    end

    subgraph SIGNALS["🎯 Design Signals"]
        F1["✅ Heavy caching (Redis + CDN)\n✅ DB sharding needed\n✅ Modest write infrastructure\n✅ Fault-tolerant cache cluster"]
    end

    INPUT --> THROUGHPUT --> SIGNALS
    INPUT --> STORAGE --> SIGNALS
    INPUT --> BANDWIDTH --> SIGNALS
    INPUT --> MEMORY --> SIGNALS

    style INPUT fill:#6366f1,color:#fff,stroke:none
    style SIGNALS fill:#10b981,color:#fff,stroke:none
```

---

## Common Estimation Shortcuts

These mental shortcuts keep your math fast and clean in the interview:

| Scenario                    | Shortcut                                                  |
| --------------------------- | --------------------------------------------------------- |
| Seconds in a day            | ~86,400 → round to **100,000** for easy math              |
| Seconds in a month          | ~2.5 million → round to **2.5M**                          |
| Seconds in a year           | ~31.5 million → round to **30M**                          |
| Average photo size          | ~300 KB (compressed)                                      |
| Average video (1 min, 720p) | ~50–100 MB                                                |
| Average tweet / short post  | ~300 bytes                                                |
| Average webpage             | ~1 MB                                                     |
| Pareto Rule (80/20)         | 20% of content → 80% of reads (always assume for caching) |

---

## Estimation Vocabulary (Say These Out Loud)

Using the right language shows engineering maturity:

| Instead of...     | Say this...                                                               |
| ----------------- | ------------------------------------------------------------------------- |
| "A lot of users"  | "Assuming 500 million DAU..."                                             |
| "Fast response"   | "P99 latency under 100ms..."                                              |
| "Big database"    | "~182 TB over 10 years, so we'll need sharding..."                        |
| "Popular items"   | "Assuming 80/20 rule, 20% of URLs account for 80% of traffic..."          |
| "Maybe use cache" | "A 10 GB working set fits in Redis, so cache-hit ratio should be ~95%..." |

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                               | 🟢 Green Flag                                                |
| ----------------------------------------- | ------------------------------------------------------------ |
| Skip estimation entirely                  | Do a 3-minute estimation even if interviewer says "optional" |
| Exact, precise numbers (false confidence) | Round numbers, acknowledge they're approximations            |
| Estimate then ignore the results          | **Let estimates drive design decisions**                     |
| Just calculate — don't interpret          | Translate numbers into architecture signals                  |
| Forget to state assumptions               | Explicitly say _"I'm assuming X because..."_                 |

---

## Next Steps

With scale now quantified, move to **Step 3: High-Level Design →** where your estimates become the foundation for every architectural decision.

> [!IMPORTANT]
> Always **connect your estimates to design decisions**. Don't just throw numbers — say _"Because we have 100:1 read-to-write ratio, I'll add a Redis cache in front of the database."_ That's what separates a senior candidate from a junior one.

> [!WARNING]
> Don't spend more than 5 minutes here. If you find yourself going deep into precise math, snap back to round numbers and move on.
