---
title: Consistency Patterns
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/database-scaling
  - interview-prep/databases
  - interview-prep/deep-dive-detailed-design
---

# Consistency & Availability Patterns — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Critical** — Every design decision in a distributed system involves a consistency trade-off. Know the models, know where each applies, and know how to justify your choice.

---

## The Core Problem: Distributed State

When data lives on multiple nodes (replicas, shards), they can disagree. A write on Node A may not yet be visible on Node B.

```mermaid
flowchart LR
    USER_A(["👤 User A\n(writes: price = $99)"])
    USER_B(["👤 User B\n(reads: price = ???)"])

    subgraph CLUSTER["Distributed DB Cluster"]
        NODE_A["Node A\nprice = $99\n(just updated)"]
        NODE_B["Node B\nprice = $79\n(not yet synced)"]
        NODE_C["Node C\nprice = $99\n(synced)"]
        NODE_A -.->|"async replication\n(lag = 200ms)"| NODE_B
        NODE_A -->|"sync replication"| NODE_C
    end

    USER_A --> NODE_A
    USER_B --> NODE_B

    NOTE["User B reads stale data!\nThis is the consistency problem."]
```

> The question is never **IF** this happens — it always can in distributed systems. The question is **what guarantees you offer** and **what you sacrifice in return**.

---

## The CAP Theorem (Revisited Deeply)

In the presence of a **network partition** (P — which is inevitable), you must choose:

```mermaid
flowchart TD
    subgraph CAP_FULL["CAP Theorem — The Unavoidable Trade-off"]
        P_NODE["⚠️ Network Partition\n(Node A can't talk to Node B)"]

        subgraph CP["CP — Consistency + Partition Tolerance"]
            CP1["System returns ERROR or blocks\nuntil all nodes agree"]
            CP2["✅ Data is always correct\n❌ May be unavailable during partition\nExamples: HBase, Zookeeper, etcd, MongoDB (strong mode)"]
        end

        subgraph AP["AP — Availability + Partition Tolerance"]
            AP1["System continues serving requests\nfrom any node, even if stale"]
            AP2["✅ Always available\n❌ May return stale/inconsistent data\nExamples: Cassandra, DynamoDB, CouchDB"]
        end

        P_NODE --> CP & AP
    end
```

**The real-world nuance:** CAP is a spectrum, not a binary switch. Most modern databases let you **tune the consistency level per operation**.

```
Cassandra Consistency Levels (AP → CP spectrum):
  ONE     → fastest, least consistent (any 1 replica replies)
  QUORUM  → majority must agree (N/2 + 1 replicas)
  ALL     → all replicas must agree (strongest, slowest)
  LOCAL_QUORUM → quorum within local DC (good for multi-region)
```

---

## PACELC — The Extension to CAP

CAP only describes behavior during a **partition**. PACELC also covers the **normal case**:

```mermaid
flowchart LR
    subgraph PACELC["PACELC Model"]
        Q{"Network\nPartition?"}

        subgraph YES["During Partition (PAC)"]
            CP_ANS["Choose:\nAvailability (A)\nor\nConsistency (C)"]
        end

        subgraph NO["Else — Normal Operation (ELC)"]
            LC_ANS["Choose:\nLatency (L)\nor\nConsistency (C)"]
        end

        Q -- Yes --> YES
        Q -- No --> NO
    end

    subgraph EXAMPLES["Real Systems on the PACELC Spectrum"]
        DDB["DynamoDB → PA/EL\n(Prefers availability + low latency)"]
        CASS["Cassandra → PA/EL\n(Tunable, defaults to available + fast)"]
        MONGO["MongoDB → PC/EC\n(Strong consistency, higher latency)"]
        MYSQL["MySQL Sync → PC/EC\n(Strongly consistent)"]
        MYSQL_ASYNC["MySQL Async → PA/EL\n(Async replica, available + fast)"]
    end
```

---

## Consistency Models

From weakest to strongest — each buys you more correctness at the cost of latency/complexity.

### Model 1 — Eventual Consistency (Weakest)

All replicas will **eventually** converge to the same value — but no time guarantee.

```mermaid
sequenceDiagram
    participant C1 as Client A (Writer)
    participant R1 as Replica 1
    participant R2 as Replica 2
    participant C2 as Client B (Reader)

    C1->>R1: Write: username = "alice_new"
    R1-->>C1: ✅ ACK

    C2->>R2: Read: username?
    R2-->>C2: "alice_old" (⚠️ stale — not yet replicated)

    Note over R1,R2: Replication happens async (200ms later)
    R1--)R2: Replicate: username = "alice_new"

    C2->>R2: Read: username?
    R2-->>C2: "alice_new" ✅ (eventually consistent)
```

```
✅ Highest availability
✅ Lowest latency (write returns immediately)
✅ Works across geographies (async cross-region replication)
❌ Clients may read stale data
❌ Conflicts possible (concurrent writes to different replicas)
Use: DNS, social media likes/counters, shopping cart, Cassandra defaults
```

---

### Model 2 — Read-Your-Writes Consistency

After a user writes data, **their own subsequent reads** always reflect that write — even if other users may still see stale data.

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant PRIMARY as 👑 Primary
    participant REPLICA as 🛡️ Replica

    U->>PRIMARY: POST /profile { bio: "Engineer at Google" }
    PRIMARY-->>U: ✅ 200 OK

    Note over U,REPLICA: Implementation: sticky routing for reads
    U->>PRIMARY: GET /profile  ← Route my reads to primary
    PRIMARY-->>U: { bio: "Engineer at Google" } ✅

    Note over U,REPLICA: OR: track write timestamp, wait for replica
    U->>REPLICA: GET /profile (with min_version=T1)
    REPLICA-->>U: Wait until replica catches up to T1
    REPLICA-->>U: { bio: "Engineer at Google" } ✅
```

```
✅ User never sees their own writes disappear
✅ Better UX than pure eventual consistency
❌ Routing complexity (sticky sessions or version tracking)
Use: Profile updates, settings changes, social media posts
```

---

### Model 3 — Monotonic Reads

Once a user reads a value at time T, they never read an **older** value afterward (even if hitting different replicas).

```mermaid
flowchart LR
    subgraph BAD["❌ Without Monotonic Reads"]
        R1_BAD["Replica 1: tweet_count = 100"]
        R2_BAD["Replica 2: tweet_count = 95\n(slightly behind)"]
        U_BAD["User sees:\nRequest 1 → 100 (Replica 1)\nRequest 2 → 95 (Replica 2)\n← Time went backwards! 😱"]
    end

    subgraph GOOD["✅ With Monotonic Reads\n(sticky session to same replica)"]
        R1_GOOD["Replica 1: tweet_count = 100"]
        U_GOOD["User always hits same replica\nRequest 1 → 100\nRequest 2 → 100 (or higher) ✅"]
    end

    style BAD fill:#fee2e2,stroke:#ef4444
    style GOOD fill:#dcfce7,stroke:#22c55e
```

```
Implementation: Sticky sessions (route user to same replica)
                OR: Read from replica with timestamp ≥ last read timestamp
```

---

### Model 4 — Strong Consistency (Linearizability)

Every read reflects the **most recent write**, as if there's only one copy of the data.

```mermaid
sequenceDiagram
    participant C1 as Client A
    participant C2 as Client B
    participant DB as Strongly Consistent DB

    C1->>DB: Write: balance = $500
    DB-->>C1: ✅ ACK (all replicas confirmed)

    C2->>DB: Read: balance?
    DB-->>C2: $500 ✅ (guaranteed — not stale)

    Note over C1,DB: Achieved by:
    Note over C1,DB: 1. Sync replication (write waits for all replicas)
    Note over C1,DB: 2. Quorum writes + quorum reads (W + R > N)
    Note over C1,DB: 3. Single leader with synchronous log (Raft/Paxos)
```

```
✅ Clients always see the latest data
✅ No conflicts — all writes totally ordered
❌ Higher write latency (wait for all/quorum replicas)
❌ Unavailable during network partitions (CAP: CP)
Use: Bank balances, inventory counts, distributed locks, leader election
```

---

### Quorum: The Math Behind Strong Consistency

```
N = Total replicas
W = Write quorum (replicas that must ACK a write)
R = Read quorum (replicas that must respond to a read)

For strong consistency: W + R > N

Example with N=3:
  W=2, R=2 → 2+2=4 > 3 ✅ (at least 1 replica in common → always fresh)
  W=1, R=1 → 1+1=2 < 3 ❌ (eventual consistency — could miss latest write)
  W=3, R=1 → 3+1=4 > 3 ✅ (all replicas written → any read is fresh)

Cassandra tuning:
  QUORUM: W=N/2+1, R=N/2+1 → Strong consistency
  ONE:    W=1, R=1           → Eventual consistency (fastest)
```

---

## Consistency Patterns in Practice

### Write Patterns

```mermaid
flowchart TD
    subgraph SYNC_REP["Synchronous Replication\n(Strong Consistency)"]
        direction LR
        W_CLIENT["Client"]
        W_PRIMARY["Primary"]
        W_REP1["Replica 1"]
        W_REP2["Replica 2"]
        W_CLIENT -->|"Write"| W_PRIMARY
        W_PRIMARY -->|"Wait for ACK"| W_REP1
        W_PRIMARY -->|"Wait for ACK"| W_REP2
        W_REP1 -->|"✅ ACK"| W_PRIMARY
        W_REP2 -->|"✅ ACK"| W_PRIMARY
        W_PRIMARY -->|"Success"| W_CLIENT
    end

    subgraph ASYNC_REP["Asynchronous Replication\n(Eventual Consistency)"]
        direction LR
        A_CLIENT["Client"]
        A_PRIMARY["Primary"]
        A_REP1["Replica 1"]
        A_REP2["Replica 2"]
        A_CLIENT -->|"Write"| A_PRIMARY
        A_PRIMARY -->|"✅ Immediate ACK"| A_CLIENT
        A_PRIMARY -.->|"Async (fire & forget)"| A_REP1
        A_PRIMARY -.->|"Async (fire & forget)"| A_REP2
    end

    style SYNC_REP fill:#dbeafe,stroke:#3b82f6
    style ASYNC_REP fill:#dcfce7,stroke:#22c55e
```

---

## Conflict Resolution (for AP Systems)

When two replicas accept conflicting writes, they must reconcile. Strategies:

```mermaid
flowchart TD
    subgraph LWW_BOX["Last-Write-Wins (LWW)"]
        LWW["Each write tagged with timestamp.\nHighest timestamp wins.\n\nRisk: Clock skew → wrong winner\nUsed by: Cassandra (default)"]
    end

    subgraph MVCC_BOX["Multi-Version Concurrency Control (MVCC)"]
        MVCC["Keep multiple versions.\nClient resolves conflict.\n\nUsed by: DynamoDB, CouchDB\n(returns conflicting versions)"]
    end

    subgraph CRDT_BOX["CRDTs (Conflict-free Replicated Data Types)"]
        CRDT["Math structures that merge deterministically.\nNo conflict possible by design.\n\nExamples:\n  G-Counter: only increment (likes)\n  2P-Set: add/remove set\nUsed by: Redis, Riak"]
    end

    style LWW_BOX fill:#fef9c3,stroke:#eab308
    style MVCC_BOX fill:#dbeafe,stroke:#3b82f6
    style CRDT_BOX fill:#dcfce7,stroke:#22c55e
```

---

## Choosing a Consistency Level — Decision Guide

```mermaid
flowchart TD
    START(["What consistency\ndo you need?"])

    Q1{"Can the system\nreturn stale data\n(even briefly)?"}
    Q2{"Must the SAME\nuser always see\ntheir own writes?"}
    Q3{"Can two users\nsee different values\nsimultaneously?"}
    Q4{"Is this a financial\nor safety-critical\noperation?"}

    EC["✅ Eventual Consistency\nCassandra ONE\nDynamoDB default\n(likes, views, DNS)"]
    RYW["✅ Read-Your-Writes\nRouting + version tracking\n(profile updates, settings)"]
    MONO["✅ Monotonic Reads\nSticky sessions\n(social feeds, counters)"]
    STRONG["✅ Strong Consistency\nQuorum or Sync Replication\n(payments, inventory, locks)"]

    START --> Q1
    Q1 -- Yes --> EC
    Q1 -- No --> Q2
    Q2 -- Yes --> RYW
    Q2 -- No --> Q3
    Q3 -- Yes --> MONO
    Q3 -- No --> Q4
    Q4 -- Yes --> STRONG

    style EC fill:#10b981,color:#fff,stroke:none
    style RYW fill:#0ea5e9,color:#fff,stroke:none
    style MONO fill:#f59e0b,color:#fff,stroke:none
    style STRONG fill:#ef4444,color:#fff,stroke:none
```

---

## Worked Example: Consistency in the URL Shortener

| Operation                      | Consistency Need | Choice                                     | Reason                                          |
| ------------------------------ | ---------------- | ------------------------------------------ | ----------------------------------------------- |
| **Shorten a URL**              | Read-Your-Writes | Route creator's immediate reads to primary | Creator must see their new link right away      |
| **Redirect (read short code)** | Eventual         | Cassandra `LOCAL_ONE`                      | Stale for 200ms is fine; latency matters more   |
| **Delete / Expire a URL**      | Strong           | Cassandra `QUORUM`                         | Must not redirect to deleted URLs               |
| **Analytics click count**      | Eventual         | Cassandra counter `ONE`                    | Approximate count is acceptable                 |
| **Distributed lock (ID gen)**  | Strong           | ZooKeeper / etcd                           | Two nodes must not generate the same short code |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Eventual Consistency:    Will converge — no timing guarantee (DNS, likes, caches)
Read-Your-Writes:        You always see your own writes (profile updates)
Monotonic Reads:         Time only moves forward per client (feeds, counters)
Strong Consistency:      Latest write always visible (payments, locks)
Linearizability:         Strongest — real-time total order of all operations
CAP (partition):         Choose CP (correct but unavailable) or AP (available but stale)
PACELC (normal):         Choose latency (L) or consistency (C) in steady state
Quorum (W+R > N):        Math that gives strong consistency with replicated systems
CRDT:                    Conflict-free data structures (counters, sets, flags)
```

### The Interview Phrase

```
"The redirect path is extremely read-heavy and latency-sensitive,
 so I'd use eventual consistency — Cassandra LOCAL_ONE — accepting
 200ms of potential staleness for maximum speed. The URL deletion
 path needs strong consistency (QUORUM) so we never redirect to
 a deleted URL. For the creator seeing their own new short link,
 I'd implement read-your-writes by routing their immediate GET to
 the primary for 5 seconds after creation. This lets us maximize
 performance on the hot read path while maintaining correctness
 where it actually matters."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                                    | 🟢 Green Flag                                                          |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| "Use strong consistency everywhere"            | Tune per operation — not all data needs the same guarantee             |
| "Eventual consistency means data can be wrong" | Eventual = will converge; "stale" not "wrong"                          |
| Ignore replication lag impact on UX            | Describe read-your-writes for post-write reads                         |
| Forget quorum math                             | W + R > N gives strong consistency — state this explicitly             |
| Say "CAP means choose 2 of 3"                  | Clarify: P is mandatory in distributed systems; choose between C and A |
| No conflict resolution strategy for AP systems | Always explain LWW, MVCC, or CRDT for eventual consistency systems     |

> [!IMPORTANT]
> Never say _"I'll use eventual consistency"_ without explaining **what happens during the inconsistency window** and **why that's acceptable for this specific operation**. The interviewer is testing whether you understand the implications.

> [!TIP]
> Bringing up **PACELC** (not just CAP) is a strong senior signal — it shows you understand consistency trade-offs in normal operation, not just during failure scenarios.
