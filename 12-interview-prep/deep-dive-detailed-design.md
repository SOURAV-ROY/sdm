---
title: Deep Dive Detailed Design
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Deep Dive & Detailed Design (Step 4 Deep Dive)

<DifficultyBadge level="advanced" />

> **Time Budget: 15–20 minutes** — The heart of the interview. This is where senior candidates separate themselves.

The Deep Dive phase is where you zoom into specific components of your High-Level Design, address bottlenecks, justify trade-offs, and show that you understand _why_ systems fail at scale — not just what they look like on a whiteboard.

---

## Why It Matters

The interviewer is now evaluating:

- **Technical depth** — Do you know how Redis eviction actually works? What happens during a Cassandra partition split?
- **Trade-off reasoning** — Can you articulate _why_ you chose one approach over another?
- **Failure thinking** — Can you identify single points of failure and mitigate them?
- **Seniority signals** — Do you bring up edge cases the interviewer didn't even ask about?

---

## The Deep Dive Flow

```mermaid
flowchart TD
    A(["🗺️ High-Level Design\n(from Step 3)"])
    B{"Interviewer steers\nor you identify\nbottlenecks"}

    C["🔍 Component Deep Dive\n(e.g., Caching Strategy)"]
    D["⚡ Bottleneck Resolution\n(e.g., DB Scaling)"]
    E["⚖️ Trade-off Articulation\n(e.g., Consistency vs Availability)"]
    F["🛡️ Failure Mode Analysis\n(e.g., SPOF, Cascade Failures)"]
    G["📈 Scalability Refinement\n(e.g., 10x Traffic Spike Plan)"]

    H(["✅ Deep Dive Complete\n→ Wrap Up"])

    A --> B
    B --> C & D & E & F & G
    C & D & E & F & G --> H

    style A fill:#6366f1,color:#fff,stroke:none
    style H fill:#10b981,color:#fff,stroke:none
    style C fill:#0ea5e9,color:#fff,stroke:none
    style D fill:#f59e0b,color:#fff,stroke:none
    style E fill:#8b5cf6,color:#fff,stroke:none
    style F fill:#ef4444,color:#fff,stroke:none
    style G fill:#14b8a6,color:#fff,stroke:none
```

---

## The 5 Deep Dive Lenses

For any component, examine it through these five lenses:

```mermaid
mindmap
  root(("Deep Dive\nLenses"))
    Scalability
      Horizontal vs Vertical
      Sharding Strategy
      Auto-scaling triggers
    Reliability
      Replication
      Failover mechanisms
      Health checks
    Performance
      Latency optimizations
      Caching layers
      Connection pooling
    Consistency
      CAP Theorem position
      Strong vs Eventual
      Read-your-writes guarantees
    Security
      Authentication & Authorization
      Rate Limiting
      Data encryption at rest & in transit
```

---

## Worked Example: URL Shortener — Full Deep Dive

### Bottleneck #1 — Database Scaling (Write Path)

**The Problem:** At 1,200 writes/sec, a single database node becomes a bottleneck. What's the sharding strategy?

```mermaid
flowchart TD
    subgraph PROBLEM["❌ Single Node Problem"]
        APP1["App Server"] --> DB_SINGLE[("Single DB Node\n1,200 writes/sec\n→ Bottleneck!")]
    end

    subgraph SOLUTION["✅ Consistent Hash Sharding"]
        APP2["App Server"]
        APP2 -->|"short_code: 'abc1234'\nhash(abc1234) mod 4 = 2"| SHARD2
        APP2 -->|"short_code: 'xyz789'\nhash(xyz789) mod 4 = 0"| SHARD0

        SHARD0[("Shard 0\nRange: 0–25%")]
        SHARD1[("Shard 1\nRange: 25–50%")]
        SHARD2[("Shard 2\nRange: 50–75%")]
        SHARD3[("Shard 3\nRange: 75–100%")]
    end

    style PROBLEM fill:#fee2e2,stroke:#ef4444
    style SOLUTION fill:#dcfce7,stroke:#22c55e
```

**Trade-off discussion:**

| Sharding Key        | Pro                            | Con                            |
| ------------------- | ------------------------------ | ------------------------------ |
| `short_code` (hash) | Even distribution, no hotspots | Cannot range-scan by date      |
| `user_id`           | Queries per-user are fast      | Power users create hotspots    |
| `created_at` (time) | Easy time-range queries        | Recent shard is always hottest |

> **Decision:** Shard by `short_code` using consistent hashing. The primary access pattern is `GET by short_code`, so this is the natural partition key. We don't need time-range queries in the redirect path.

---

### Bottleneck #2 — Cache Deep Dive (Read Path)

**The Problem:** 116,000 reads/sec hits the database on every cache miss. How does the cache layer work precisely?

```mermaid
flowchart TD
    subgraph CACHE_FLOW["Redis Cache Strategy"]
        REQ["Request:\nGET abc1234"]

        CHECK{{"Cache\nHIT?"}}
        HIT["Return long_url\nfrom Redis\n~0.1ms latency ✅"]
        MISS_DB[("Fetch from\nCassandra\n~5ms latency")]
        POPULATE["SET in Redis\nTTL = min(url_expiry, 24h)\nLRU eviction"]
        RESP["Return long_url\nto App Server"]

        REQ --> CHECK
        CHECK -- HIT --> HIT
        CHECK -- MISS --> MISS_DB --> POPULATE --> RESP
    end

    subgraph EVICTION["Cache Eviction: LRU"]
        direction LR
        E1["'abc1234' ← accessed 1 min ago"]
        E2["'def5678' ← accessed 5 min ago"]
        E3["'ghi9012' ← accessed 3 days ago\n→ EVICTED FIRST"]
        E1 --- E2 --- E3
    end

    style CACHE_FLOW fill:#fef9c3,stroke:#eab308
    style EVICTION fill:#fce7f3,stroke:#ec4899
```

**Cache sizing math revisited:**

```text
Target hit ratio: 95%

Hot URLs (20% of 100M active = 20M URLs):
  20,000,000 × 500 bytes = 10 GB

Redis config:
  maxmemory 12gb          # 20% buffer above working set
  maxmemory-policy allkeys-lru

Expected:
  95% of 116,000 reads/sec = 110,200 served from cache
  5% of 116,000 reads/sec  = 5,800 reach Cassandra
  → Cassandra only sees ~5,800 reads/sec instead of 116,000 ✅
```

**Cache Stampede Problem & Solution:**

```mermaid
sequenceDiagram
    participant C1 as Client 1
    participant C2 as Client 2
    participant C3 as Client 3
    participant R as Redis
    participant DB as Cassandra

    Note over C1,DB: ❌ Cache Stampede (Thundering Herd)
    R->>R: TTL expires for 'viral-url'
    C1->>R: GET viral-url → MISS
    C2->>R: GET viral-url → MISS
    C3->>R: GET viral-url → MISS
    C1->>DB: SELECT ... (1st hit)
    C2->>DB: SELECT ... (2nd hit — duplicate!)
    C3->>DB: SELECT ... (3rd hit — duplicate!)

    Note over C1,DB: ✅ Fix: Probabilistic Early Expiration (PER)
    C1->>R: GET viral-url → HIT (TTL=30s)
    R->>C1: long_url + remaining_ttl=30s
    Note over C1: random() < (1/remaining_ttl)?
    Note over C1: Yes → refresh cache in background
    C1->>DB: Background refresh (only 1 client does this)
    C1->>R: SET viral-url TTL=86400
```

---

### Bottleneck #3 — ID Generation at Scale

**The Problem:** Multiple app servers generating IDs simultaneously — how do we avoid collisions?

```mermaid
flowchart TD
    subgraph SNOWFLAKE["Snowflake ID Structure (64 bits)"]
        direction LR
        S1["41 bits\nTimestamp\n(ms since epoch)"]
        S2["10 bits\nMachine ID\n(up to 1024 nodes)"]
        S3["12 bits\nSequence\n(4096 IDs/ms/node)"]
        S1 --- S2 --- S3
    end

    subgraph BASE62["Base62 Encoding"]
        direction TB
        B1["Snowflake ID: 2,009,215,674"]
        B2["÷ 62 repeatedly"]
        B3["Remainders → chars from\n[0-9a-zA-Z]"]
        B4["Result: 'abc1234'\n(7 characters)"]
        B1 --> B2 --> B3 --> B4
    end

    subgraph CAPACITY["Capacity Check"]
        direction TB
        C1["7 Base62 chars = 62^7\n= 3.5 Trillion unique codes"]
        C2["At 1,200 writes/sec:\n3.5T ÷ 1,200/sec\n≈ 92 years of unique codes ✅"]
        C1 --> C2
    end

    style SNOWFLAKE fill:#dbeafe,stroke:#3b82f6
    style BASE62 fill:#d1fae5,stroke:#10b981
    style CAPACITY fill:#fce7f3,stroke:#ec4899
```

---

### Bottleneck #4 — High Availability & Failure Modes

**The Problem:** What are the single points of failure (SPOF) in our architecture?

```mermaid
flowchart TD
    subgraph SPOF["🔴 Single Points of Failure"]
        SP1["Single Load Balancer"]
        SP2["Single Redis Node"]
        SP3["Single App Server"]
        SP4["Single Cassandra Node"]
    end

    subgraph MITIGATIONS["✅ Mitigations"]
        M1["Active-Active LB\n(2 LBs with Anycast IP\nor AWS ALB built-in HA)"]
        M2["Redis Sentinel or\nRedis Cluster\n(3-node replication)"]
        M3["Auto Scaling Group\n(min 3 instances\nacross 3 AZs)"]
        M4["Cassandra Replication\n(RF=3, Quorum reads/writes)"]
    end

    SP1 -.->|Fixed by| M1
    SP2 -.->|Fixed by| M2
    SP3 -.->|Fixed by| M3
    SP4 -.->|Fixed by| M4

    style SPOF fill:#fee2e2,stroke:#ef4444
    style MITIGATIONS fill:#dcfce7,stroke:#22c55e
```

**Cassandra Replication Deep Dive:**

```text
Replication Factor (RF) = 3
  → Every row stored on 3 different nodes

Write Consistency: QUORUM (2 of 3 nodes must ACK)
  → If 1 node dies, writes still succeed ✅

Read Consistency: QUORUM (2 of 3 nodes must respond)
  → If 1 node dies, reads still succeed ✅

NODE FAILURE SCENARIO:
  - Node 2 goes down
  - Writes → Node 1 + Node 3 ACK → QUORUM met → SUCCESS
  - Node 2 recovers → Hinted Handoff replays missed writes
  - System self-heals with zero operator intervention ✅
```

---

### Bottleneck #5 — URL Expiration at Scale

**The Problem:** How do we efficiently expire and clean up 100M URLs/day without hammering the database?

```mermaid
flowchart LR
    subgraph APPROACH_A["❌ Approach A: Scan & Delete"]
        A1["SELECT * WHERE expires_at < NOW()"]
        A2["Full table scan\nevery hour"]
        A3["⚠️ Catastrophic at 182 TB scale"]
        A1 --> A2 --> A3
    end

    subgraph APPROACH_B["✅ Approach B: Lazy Expiry + TTL"]
        B1["Cassandra TTL\non each row"]
        B2["Row auto-deletes\nwhen TTL expires\n(tombstone → compaction)"]
        B3["Redis TTL mirrors\nCassandra TTL"]
        B4["✅ Zero cleanup job needed\nDatabase handles it natively"]
        B1 --> B2
        B3 --> B4
    end

    subgraph APPROACH_C["✅ Approach C: Dedicated Cleanup Worker"]
        C1["AWS Lambda\n(scheduled every 1h)"]
        C2["DELETE WHERE\nexpires_at < NOW() - 7d\nBATCH SIZE: 1000 rows"]
        C3["Throttled to avoid\nDB overload\n(100ms sleep between batches)"]
        C1 --> C2 --> C3
    end

    style APPROACH_A fill:#fee2e2,stroke:#ef4444
    style APPROACH_B fill:#dcfce7,stroke:#22c55e
    style APPROACH_C fill:#dbeafe,stroke:#3b82f6
```

> **Best approach:** Use **Cassandra's native TTL** as the primary expiry mechanism. Add a weekly cleanup Lambda for tombstone compaction hygiene. This is O(1) per row — the database manages expiry with no full-table scans.

---

## Master Trade-Off Table

This is the trade-off decision log that demonstrates seniority:

> [!NOTE]
> **Alternate production variant:** The redirect type (302) and consistency level (QUORUM) selected below assume a requirement for strict server-side analytics and no dirty reads. This diverges from the baseline 5-step story which allows eventual consistency (ONE) and treats analytics as out-of-scope (allowing 301 redirects).

| Decision              | Option A            | Option B           | We Chose      | Reason                                                    |
| --------------------- | ------------------- | ------------------ | ------------- | --------------------------------------------------------- |
| **Redirect type**     | 301 Permanent       | 302 Temporary      | 302           | Need server-side analytics tracking                       |
| **Database**          | MySQL (SQL)         | Cassandra (NoSQL)  | Cassandra     | 182 TB scale, key-value access pattern, built-in sharding |
| **Sharding key**      | `user_id`           | `short_code`       | `short_code`  | Primary access is by short code, avoids hotspots          |
| **Consistency level** | Strong (QUORUM all) | Eventual (ONE)     | QUORUM        | Dirty reads on redirects are unacceptable                 |
| **Cache eviction**    | LFU                 | LRU                | LRU           | Recency is a better proxy for redirect popularity         |
| **ID generation**     | Hash + truncate     | Snowflake + Base62 | Snowflake     | No collision risk, no DB lookup for uniqueness check      |
| **Expiry mechanism**  | Cron scan           | Cassandra TTL      | Cassandra TTL | Native O(1) expiry, no full-table scans                   |

---

## Failure Scenario Walkthrough

Practice narrating what happens when things go wrong:

```mermaid
flowchart TD
    subgraph SCENARIO["🔥 Failure Scenario: Redis Goes Down"]
        F1["Redis Cluster node fails"]
        F2{"Redis Sentinel\ndetects failure\n< 30 seconds"}
        F3["Automatic failover\nto replica node"]
        F4["During 30s window:\nall reads fall through to Cassandra"]
        F5["Cassandra sees\n116,000 reads/sec instead of 5,800"]
        F6{"Cassandra can\nhandle this?"}
        F7["✅ YES — designed for\n100K+ ops/sec\nwith RF=3 cluster"]
        F8["Redis replica promoted\nto primary. Normal ops resume."]
        F9["Cache warms up\nover next few minutes"]

        F1 --> F2 --> F3
        F2 --> F4 --> F5 --> F6 --> F7 --> F8 --> F9
    end

    style F1 fill:#fecaca,stroke:#ef4444
    style F7 fill:#bbf7d0,stroke:#22c55e
    style F8 fill:#bbf7d0,stroke:#22c55e
```

---

## Deep Dive Conversation Patterns

Use these phrases to drive the interview like a senior engineer:

```text
SURFACING TRADE-OFFS:
"I chose [X] over [Y] here because at our scale,
 [specific reason tied to our estimates]."

ACKNOWLEDGING LIMITATIONS:
"This design has a trade-off: [limitation].
 We could address it with [alternative], but that
 adds complexity. Given our requirements, I think
 [current choice] is the right balance."

PROBING FOR DIRECTION:
"I can go deeper on the caching strategy, the
 sharding approach, or the ID generation mechanism.
 Which area is most interesting to you?"

FAILURE THINKING:
"One failure mode I want to call out: if Redis
 goes down entirely, here's what happens and how
 we recover..."

SCALABILITY EXTENSION:
"If our traffic grew 10x to 1 million reads/sec,
 we'd need to [specific change], which would
 require [trade-off]."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                                      | 🟢 Green Flag                                                     |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Only describe what a component does              | Explain _why_ it's needed at this specific scale                  |
| Present one option                               | Present 2–3 options, pick one, justify the choice                 |
| Ignore failure scenarios                         | Proactively call out SPOFs and mitigations                        |
| Say "it scales horizontally" without detail      | Explain _how_: sharding key, replication factor, quorum           |
| Treat every trade-off as equally important       | Prioritize trade-offs that match your non-functional requirements |
| Wait for the interviewer to ask about edge cases | Surface edge cases yourself (cache stampede, hot partitions)      |

---

## Next Steps

With bottlenecks addressed and trade-offs justified, move to **Step 5: Wrap-Up →** where you summarize, identify remaining risks, and discuss future improvements.

> [!IMPORTANT]
> **Let the interviewer guide the depth.** After completing each deep dive, pause and ask: _"I can go deeper here or move to another area — which would be more valuable?"_ This shows collaborative problem-solving, not monologue delivery.

> [!TIP]
> **The magic phrase:** _"This is a trade-off between X and Y. Given our requirement for [non-functional requirement], I'd choose X because..."_ — Use this template for every major decision. It makes your reasoning transparent and easy to follow.
