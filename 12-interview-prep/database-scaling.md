---
title: Database Scaling
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/databases
  - interview-prep/deep-dive-detailed-design
---

# Database Scaling — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Critical** — "How would you scale this to 10× traffic?" is asked in every FAANG interview. Know replication, sharding, and consistent hashing cold.

A single database server has hard limits. At scale, you need strategies to spread load across multiple machines. There are two fundamental dimensions:

- **Read Scaling** → Replication (more readers)
- **Write Scaling** → Sharding / Partitioning (more writers)

---

## The Scaling Ladder

```mermaid
flowchart TD
    STEP1["Step 1 — Vertical Scaling\n(Bigger machine: more CPU, RAM)\n⚡ Quick win, but has a ceiling"]
    STEP2["Step 2 — Caching\n(Redis in front of DB)\n⚡ Reduce DB load by 90%+ for reads"]
    STEP3["Step 3 — Read Replicas\n(Master-Slave replication)\n⚡ Scale read traffic horizontally"]
    STEP4["Step 4 — Sharding\n(Horizontal partitioning)\n⚡ Scale write traffic horizontally\n⚠️ Highest complexity — last resort"]

    STEP1 -->|"Still not enough"| STEP2
    STEP2 -->|"Still not enough"| STEP3
    STEP3 -->|"Still not enough"| STEP4

    style STEP1 fill:#10b981,color:#fff,stroke:none
    style STEP2 fill:#0ea5e9,color:#fff,stroke:none
    style STEP3 fill:#f59e0b,color:#fff,stroke:none
    style STEP4 fill:#ef4444,color:#fff,stroke:none
```

> **Interview tip:** Always go through this ladder. Jumping straight to sharding is over-engineering and a red flag.

---

## Strategy 1 — Master-Slave Replication

### How It Works

One node (Master) accepts all **writes**. Changes are streamed to one or more **Slave** (Replica) nodes which serve **reads only**.

```mermaid
flowchart TD
    WRITE_CLIENT(["✏️ Write Clients\n(POST, PUT, DELETE)"])
    READ_CLIENT(["📖 Read Clients\n(GET — ~80% of traffic)"])

    subgraph REPLICATION["Master-Slave Replication"]
        MASTER["👑 Master\nAccepts Reads + Writes\nPrimary source of truth"]
        SLAVE1["🛡️ Slave 1\nRead-only replica"]
        SLAVE2["🛡️ Slave 2\nRead-only replica"]
        SLAVE3["🛡️ Slave 3\nRead-only replica"]

        MASTER -->|"Binary Log / WAL\n(async or sync)"| SLAVE1
        MASTER -->|"Binary Log / WAL"| SLAVE2
        MASTER -->|"Binary Log / WAL"| SLAVE3
    end

    LB["⚖️ Load Balancer\n(routes reads to any slave)"]

    WRITE_CLIENT --> MASTER
    READ_CLIENT --> LB
    LB --> SLAVE1 & SLAVE2 & SLAVE3

    style MASTER fill:#ef4444,color:#fff,stroke:none
    style SLAVE1 fill:#0ea5e9,color:#fff,stroke:none
    style SLAVE2 fill:#0ea5e9,color:#fff,stroke:none
    style SLAVE3 fill:#0ea5e9,color:#fff,stroke:none
```

### Synchronous vs. Asynchronous Replication

```mermaid
sequenceDiagram
    participant C as ✏️ Client
    participant M as 👑 Master
    participant S1 as 🛡️ Slave 1

    Note over C,S1: SYNCHRONOUS — Zero data loss, higher write latency
    C->>M: INSERT INTO orders ...
    M->>S1: Replicate (wait for ACK)
    S1-->>M: ✅ ACK (replica confirmed)
    M-->>C: ✅ Write success

    Note over C,S1: ASYNCHRONOUS — Lower latency, slight data loss risk
    C->>M: INSERT INTO orders ...
    M-->>C: ✅ Write success (immediately)
    M--)S1: Replicate (fire-and-forget, may lag)
```

| Mode                 | Durability                | Write Latency                  | Use Case                              |
| -------------------- | ------------------------- | ------------------------------ | ------------------------------------- |
| **Synchronous**      | ✅ Zero data loss         | Higher (waits for replica ACK) | Financial transactions, critical data |
| **Asynchronous**     | ⚠️ Small replication lag  | Lower (no wait)                | Most web apps, analytics              |
| **Semi-synchronous** | ✅ At least 1 replica ACK | Moderate                       | Middle ground (MySQL default option)  |

### Failover: What Happens When Master Dies?

```mermaid
flowchart LR
    subgraph BEFORE["Normal State"]
        M1["👑 Master\n(healthy)"]
        S1A["🛡️ Slave 1"]
        S2A["🛡️ Slave 2"]
        M1 --> S1A & S2A
    end

    subgraph FAIL["Master Fails"]
        M2["👑 Master\n💀 DOWN"]
        S1B["🛡️ Slave 1\n(most up-to-date)"]
        S2B["🛡️ Slave 2"]
        M2 -.->|"connection lost"| S1B
    end

    subgraph AFTER["After Failover (Slave 1 Promoted)"]
        M3["👑 NEW Master\n(was Slave 1)\n⚡ Promoted by Sentinel/orchestrator"]
        S2C["🛡️ Slave 2\n(now replicates from new master)"]
        M3 --> S2C
    end

    BEFORE -->|"Master fails"| FAIL
    FAIL -->|"Automatic failover\n(Redis Sentinel / Orchestrator)"| AFTER

    style M2 fill:#fee2e2,stroke:#ef4444
    style M3 fill:#dcfce7,stroke:#22c55e
```

**Tools for automatic failover:**

- **MySQL**: Orchestrator, MHA (Master High Availability)
- **PostgreSQL**: Patroni, repmgr
- **Redis**: Redis Sentinel, Redis Cluster

### Master-Slave Trade-offs

```
✅ PROS:
  - Read throughput scales linearly (add more replicas)
  - Read replicas can serve reporting/analytics without impacting production
  - Simple to set up (built into MySQL, PostgreSQL, MongoDB)
  - Replicas can be used for backups and disaster recovery

❌ CONS:
  - Master is still a single point of failure for WRITES
  - Replication lag → reads from replica may return stale data
  - If master dies and async replicas are behind → potential data loss
  - All write traffic still funnels through one node
```

---

## Strategy 2 — Multi-Master Replication

Every node can accept both reads **and writes**. Changes are replicated between all masters.

```mermaid
flowchart LR
    subgraph MM["Multi-Master Replication"]
        MA["👑 Master A\n(Region: US-East)"]
        MB["👑 Master B\n(Region: EU-West)"]
        MC["👑 Master C\n(Region: AP-South)"]

        MA <-->|"Bidirectional\nreplication"| MB
        MB <-->|"Bidirectional\nreplication"| MC
        MA <-->|"Bidirectional\nreplication"| MC
    end

    US_USERS(["👤 US Users"]) --> MA
    EU_USERS(["👤 EU Users"]) --> MB
    AP_USERS(["👤 AP Users"]) --> MC
```

### The Core Problem: Write Conflicts

```mermaid
sequenceDiagram
    participant UA as 👤 User A (US)
    participant MA as 👑 Master A
    participant MB as 👑 Master B
    participant UB as 👤 User B (EU)

    Note over UA,UB: ❌ Conflict Scenario
    UA->>MA: UPDATE product SET price=99 WHERE id=1
    UB->>MB: UPDATE product SET price=79 WHERE id=1
    MA-->>UA: ✅ Success
    MB-->>UB: ✅ Success
    MA--)MB: Replicate: price=99
    MB--)MA: Replicate: price=79
    Note over MA,MB: 💥 CONFLICT: Same row, different values!
    Note over MA,MB: Who wins? Last-write-wins? Custom resolver?
```

**Conflict Resolution Strategies:**

| Strategy                  | How It Works                         | Risk                                 |
| ------------------------- | ------------------------------------ | ------------------------------------ |
| **Last-Write-Wins (LWW)** | Timestamp determines winner          | Clock skew → wrong value wins        |
| **Application-level**     | App code detects and merges          | Complex logic required               |
| **CRDT**                  | Data structures designed for merging | Limited to specific data types       |
| **Avoid-conflicts**       | Route same entity to same master     | Partially loses multi-master benefit |

```
Multi-Master is RARELY the right answer in interviews.
Use it only for:
  ✅ Active-active geo-distributed writes (global apps)
  ✅ When regional write autonomy is required
  ✅ When you can accept eventual consistency with conflict resolution

For most systems: Prefer Master-Slave + Sharding instead.
```

---

## Strategy 3 — Sharding (Horizontal Partitioning)

Split the dataset itself across multiple independent database servers. Each server (shard) owns a subset of the data.

### Without Sharding vs. With Sharding

```mermaid
flowchart LR
    subgraph WITHOUT["❌ Without Sharding\n(1 server, all data)"]
        ALL_DATA[("🗄️ Single DB Server\n500M user rows\n🔴 Storage: 5TB\n🔴 100K writes/sec\nServer is overwhelmed")]
    end

    subgraph WITH["✅ With Sharding\n(4 servers, partitioned data)"]
        R["Router\n(Shard Locator)"]
        SH0[("🗄️ Shard 0\nUsers 0–25M\n1.25TB, 25K w/sec")]
        SH1[("🗄️ Shard 1\nUsers 25M–50M\n1.25TB, 25K w/sec")]
        SH2[("🗄️ Shard 2\nUsers 50M–75M\n1.25TB, 25K w/sec")]
        SH3[("🗄️ Shard 3\nUsers 75M–100M\n1.25TB, 25K w/sec")]
        R --> SH0 & SH1 & SH2 & SH3
    end

    style WITHOUT fill:#fee2e2,stroke:#ef4444
    style WITH fill:#dcfce7,stroke:#22c55e
```

### Shard Key Selection (Critical)

The **shard key** (also called partition key) determines which shard stores a piece of data. This is the most important sharding decision.

```mermaid
flowchart TD
    subgraph BAD["❌ Bad Shard Key: created_at (date)"]
        BR["All new writes go\nto TODAY's shard"]
        BS0[("Shard Jan: 🟢 idle")]
        BS1[("Shard Feb: 🟢 idle")]
        BS2[("Shard Mar: 🟢 idle")]
        BS3[("Shard Apr: 🔴 100% load")]
        BR --> BS3
    end

    subgraph GOOD["✅ Good Shard Key: user_id (high cardinality)"]
        GR["Writes evenly\nspread by user_id"]
        GS0[("Shard 0: 🟢 25% load")]
        GS1[("Shard 1: 🟢 25% load")]
        GS2[("Shard 2: 🟢 25% load")]
        GS3[("Shard 3: 🟢 25% load")]
        GR --> GS0 & GS1 & GS2 & GS3
    end

    style BAD fill:#fee2e2,stroke:#ef4444
    style GOOD fill:#dcfce7,stroke:#22c55e
```

**Good shard key properties:**

- ✅ **High cardinality** — many distinct values (user_id, order_id, URL hash)
- ✅ **Evenly distributed** — no hot spots
- ✅ **Immutable** — never changes (moving data between shards is expensive)
- ❌ Avoid: timestamp, status, country/region (low cardinality → hot shards)

---

## Consistent Hashing for Sharding

Simple `hash(key) % N` breaks catastrophically when N changes (add/remove a shard).

```
Simple Modulo Hashing:
  3 shards: hash("alice") % 3 = 0 → Shard 0
  Add shard: hash("alice") % 4 = 3 → Shard 3  ← MOVED!

  On adding 1 shard to 3: ~75% of all keys move!
  → Massive data migration + cache invalidation
```

Consistent hashing solves this by arranging servers on a virtual ring:

```mermaid
flowchart TD
    subgraph RING_CONCEPT["Consistent Hash Ring (conceptual)"]
        direction TB
        CONCEPT["All possible hash values (0 → 2³²) form a circle.\nServers are placed at positions on the ring.\nA key routes to the FIRST server clockwise from hash(key)."]
    end

    subgraph ADD_SHARD["Adding Shard D — Minimal Disruption"]
        direction LR
        B1["Before: A, B, C on ring\nKey X → Server B"]
        B2["Add Server D between A and B\nKey X → Server D (only keys\nbetween A and D remapped!)"]
        B3["Result: Only ~1/N keys remapped\n(25% with 4 shards, not 75%)"]
        B1 --> B2 --> B3
    end

    subgraph VNODES["Virtual Nodes (Solving Uneven Distribution)"]
        direction LR
        V1["Each physical server gets\n150-256 virtual positions\non the ring"]
        V2["Server A owns positions:\n15, 87, 203, 341...\n(spread evenly around ring)"]
        V3["Result: Even load even\nwith different server specs\n(give bigger servers more vnodes)"]
        V1 --> V2 --> V3
    end

    style RING_CONCEPT fill:#dbeafe,stroke:#3b82f6
    style ADD_SHARD fill:#dcfce7,stroke:#22c55e
    style VNODES fill:#fce7f3,stroke:#ec4899
```

### Consistent Hashing in the Real World

| System             | Uses Consistent Hashing For                |
| ------------------ | ------------------------------------------ |
| **Cassandra**      | Token ring — each node owns a token range  |
| **DynamoDB**       | Partition key hashed to virtual node       |
| **Redis Cluster**  | 16,384 hash slots distributed across nodes |
| **Chord / Dynamo** | Academic foundations of modern DHTs        |
| **Memcached**      | Client-side consistent hashing             |

---

## Sharding Strategies

### Range-Based Sharding

```mermaid
flowchart LR
    subgraph RANGE["Range Sharding"]
        REQ1["user_id: 15,000"]
        REQ2["user_id: 55,000"]
        ROUTER["Router"]
        SHARD_A[("Shard A\nuser_id: 1 – 25,000")]
        SHARD_B[("Shard B\nuser_id: 25,001 – 50,000")]
        SHARD_C[("Shard C\nuser_id: 50,001 – 75,000")]

        REQ1 --> ROUTER -->|"id ≤ 25K"| SHARD_A
        REQ2 --> ROUTER -->|"id > 50K"| SHARD_C
    end
```

```
✅ Range queries are efficient (e.g., "get all orders from Jan")
✅ Simple to reason about
❌ Hot shards: recent data always hits the last shard
❌ Uneven distribution if data isn't uniformly spread
```

### Hash-Based Sharding

```mermaid
flowchart LR
    subgraph HASH_SHARD["Hash Sharding"]
        K1["key: 'user:alice'"]
        K2["key: 'user:bob'"]
        HF["Hash Function\nhash(key) % N"]
        SH_0[("Shard 0")]
        SH_1[("Shard 1")]
        SH_2[("Shard 2")]

        K1 --> HF -->|"hash=0"| SH_0
        K2 --> HF -->|"hash=1"| SH_1
    end
```

```
✅ Even distribution by design
✅ No hot shards
❌ Range queries are expensive (must query all shards and merge)
❌ Adding/removing shards causes key redistribution (use consistent hashing!)
```

### Directory-Based Sharding

A **lookup table** (shard map) stores which shard holds which data.

```mermaid
flowchart LR
    REQ["Request\nuser_id: 105"]
    LOOKUP[("Shard Lookup Table\n(MySQL / Redis)\nuser_id 100–199 → Shard 3\nuser_id 200–299 → Shard 1\n...")]
    SH3[("Shard 3")]

    REQ --> LOOKUP -->|"Shard 3"| SH3
```

```
✅ Maximum flexibility — can move data between shards without changing key scheme
✅ Supports heterogeneous shard sizes
❌ Lookup table is itself a bottleneck and SPOF (must be cached)
❌ Extra network hop per request
```

---

## The Sharding Challenges

### Cross-Shard Joins

```mermaid
flowchart LR
    subgraph NO_SHARD["✅ No Sharding: Easy JOIN"]
        Q1["SELECT u.name, o.total\nFROM users u\nJOIN orders o ON u.id = o.user_id\nWHERE u.id = 42"]
        DB1[("Single DB")]
        Q1 --> DB1
    end

    subgraph WITH_SHARD["❌ Sharded: Painful JOIN"]
        Q2["Same query..."]
        R2["Router"]
        DS1[("User Shard\n(has user row)")]
        DS2[("Order Shard\n(has order row)")]
        APP["App must:\n1. Query shard for user\n2. Query shard for orders\n3. JOIN in application code"]
        Q2 --> R2
        R2 --> DS1 & DS2
        DS1 & DS2 --> APP
    end

    style NO_SHARD fill:#dcfce7,stroke:#22c55e
    style WITH_SHARD fill:#fee2e2,stroke:#ef4444
```

**Solution:** Design your shard key so that data that's queried together is stored together (co-location).

### Resharding (Shard Split)

When one shard grows too large, it must be split:

```mermaid
flowchart LR
    subgraph BEFORE_SPLIT["Before: Shard 2 is Full"]
        FULL[("🔴 Shard 2\nuser_id: 50K–100K\n5TB — at capacity!")]
    end

    subgraph AFTER_SPLIT["After: Split into Shard 2a + 2b"]
        S2A[("🟢 Shard 2a\nuser_id: 50K–75K\n2.5TB")]
        S2B[("🟢 Shard 2b\nuser_id: 75K–100K\n2.5TB")]
    end

    BEFORE_SPLIT -->|"Painful data migration\n(can take hours/days)"| AFTER_SPLIT
```

**Mitigation:** Use consistent hashing from the start — adding nodes only remaps ~1/N keys.

---

## Worked Example: URL Shortener Scaling Journey

```mermaid
flowchart TD
    subgraph PHASE1["Phase 1 — Launch (1K req/sec)"]
        P1["Single PostgreSQL\n(1 master)\n✅ Simple · ✅ ACID"]
    end

    subgraph PHASE2["Phase 2 — Growth (10K req/sec)"]
        P2M["PostgreSQL Master\n(writes)"]
        P2S1["Replica 1\n(reads)"]
        P2S2["Replica 2\n(reads)"]
        P2M --> P2S1 & P2S2
        P2CACHE["+ Redis cache\n(95% cache hit rate)"]
    end

    subgraph PHASE3["Phase 3 — Scale (100K+ req/sec)"]
        P3["Cassandra Cluster\n(Consistent Hashing · Token Ring)\nShard Key: short_code\n3 DCs × 3 nodes\nReplication Factor = 3"]
    end

    PHASE1 -->|"Read replicas +\ncaching first"| PHASE2
    PHASE2 -->|"Migrate to\nNoSQL + sharding"| PHASE3

    style PHASE1 fill:#10b981,color:#fff,stroke:none
    style PHASE2 fill:#f59e0b,color:#fff,stroke:none
    style PHASE3 fill:#ef4444,color:#fff,stroke:none
```

**Phase 3 Cassandra Details:**

| Decision               | Choice                | Reason                                            |
| ---------------------- | --------------------- | ------------------------------------------------- |
| **Shard key**          | `short_code` hash     | High cardinality, immutable, evenly distributed   |
| **Consistency level**  | `QUORUM` reads/writes | Balance between consistency and availability      |
| **Replication factor** | 3 per DC              | Survive 1 node failure without data loss          |
| **Virtual nodes**      | 256 vnodes/node       | Even data distribution across heterogeneous nodes |
| **Compaction**         | LeveledCompaction     | Optimized for read-heavy redirect workload        |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Master-Slave:       1 writer, N readers — scale reads linearly
Multi-Master:       N writers — avoids write SPOF, complex conflict resolution
Sharding:           Split data across servers — scale writes and storage
Range Sharding:     Data split by value ranges — great for scans, hot shard risk
Hash Sharding:      Data split by hash(key) — even distribution, no range queries
Directory Sharding: Lookup table maps keys to shards — flexible, extra hop
Consistent Hashing: Hash ring — only 1/N keys remapped when topology changes
Virtual Nodes:      Multiple ring positions per server — even load distribution
```

### The Interview Phrase

```
"First I'd add read replicas and Redis caching — together these can
 handle 10x read traffic with zero schema changes. If writes become
 the bottleneck, I'd shard on user_id using consistent hashing so
 adding new shards only remaps ~1/N keys and avoids a full data
 migration. Cross-shard joins would be handled by denormalizing and
 co-locating related data on the same shard."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                     | 🟢 Green Flag                                                  |
| ------------------------------- | -------------------------------------------------------------- |
| Jump straight to sharding       | Follow the ladder: cache → replicas → sharding                 |
| Use `created_at` as shard key   | Pick high-cardinality, immutable key (user_id, UUID)           |
| Forget cross-shard join problem | Address it with co-location or denormalization                 |
| Say "just add nodes"            | Explain consistent hashing to minimize resharding pain         |
| Ignore replication lag          | State whether async/sync and consequences for reads            |
| Multi-master for everything     | Reserve multi-master for active-active geo-distributed systems |

> [!IMPORTANT]
> In an interview, always explain **why** you chose the shard key. Say: _"I'm sharding on `user_id` because it's high cardinality, immutable, and ensures all of a user's data is co-located, which avoids cross-shard joins for user-centric queries."_

> [!TIP]
> Mentioning the **replication lag problem** with Master-Slave and how you'd handle it (e.g., reading from master for critical paths, replica for non-critical) demonstrates real-world experience.
