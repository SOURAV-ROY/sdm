---
title: Distributed Databases
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/database-sharding
  - databases/faiss-vector-database
---

<script setup>
const quorumPlaygroundCode = `// Interactive Quorum Read/Write & Read-Repair Simulator (N = 3 Replicas)
// Click "Run" to see how W + R > N guarantees strong consistency!

class ReplicaNode {
  constructor(name) {
    this.name = name;
    this.online = true;
    this.store = new Map(); // key -> { value, version }
  }

  write(key, value, version) {
    if (!this.online) throw new Error(this.name + " is unreachable");
    const current = this.store.get(key);
    if (!current || version > current.version) {
      this.store.set(key, { value, version });
    }
    return { node: this.name, ok: true, version };
  }

  read(key) {
    if (!this.online) throw new Error(this.name + " is unreachable");
    return { node: this.name, record: this.store.get(key) || null };
  }
}

class QuorumCluster {
  constructor(replicas) {
    this.replicas = replicas;
    this.versionCounter = 0;
  }

  writeQuorum(key, value, W) {
    this.versionCounter++;
    const version = this.versionCounter;
    let acks = 0;

    for (const node of this.replicas) {
      if (acks >= W) break; // Stop waiting once W replicas acknowledge
      try {
        node.write(key, value, version);
        acks++;
      } catch (_) {}
    }
    return { success: acks >= W, acks, required: W, version };
  }

  readQuorum(key, R) {
    const responses = [];
    for (const node of this.replicas) {
      if (responses.length >= R) break;
      try {
        responses.push(node.read(key));
      } catch (_) {}
    }
    if (responses.length < R) return { error: "Read quorum failed" };

    // Pick the record with the highest version
    let latest = null;
    for (const res of responses) {
      if (res.record && (!latest || res.record.version > latest.version)) {
        latest = res.record;
      }
    }

    // Read Repair: update any stale replica seen in this read
    let repaired = 0;
    for (const res of responses) {
      if (latest && (!res.record || res.record.version < latest.version)) {
        const target = this.replicas.find((n) => n.name === res.node);
        target.write(key, latest.value, latest.version);
        repaired++;
      }
    }
    return { responses, resolved: latest, repaired };
  }
}

// Setup 3-node cluster
const n1 = new ReplicaNode("Replica-1");
const n2 = new ReplicaNode("Replica-2");
const n3 = new ReplicaNode("Replica-3");
const cluster = new QuorumCluster([n1, n2, n3]);

// Initial write across all 3 nodes (v1)
cluster.writeQuorum("user:42:plan", "Free", 3);

// Fast write with W = 2 (Replica-3 hasn't received v2 yet!)
const wRes = cluster.writeQuorum("user:42:plan", "Pro", 2);
log("Write (W=2):", wRes);
log("Replica-3 still holds:", n3.read("user:42:plan").record);

// Scenario A: Weak read (R = 1) hitting stale Replica-3 -> W + R = 3 (NOT > N)
const weakCluster = new QuorumCluster([n3, n1, n2]);
log("\\nWeak Read (R=1, hitting Replica-3 first):", weakCluster.readQuorum("user:42:plan", 1).resolved);

// Scenario B: Quorum read (R = 2) -> W + R = 4 > 3 (Guaranteed fresh + Read Repair!)
const strongRead = weakCluster.readQuorum("user:42:plan", 2);
log("Quorum Read (R=2):", strongRead.resolved, "| Repaired stale nodes:", strongRead.repaired);
log("Replica-3 after Read Repair:", n3.read("user:42:plan").record);`;
</script>

# Distributed Database Systems

<DifficultyBadge level="intermediate" />

A **Distributed Database System (DDBS)** is a single logical database spread physically across multiple independent machines, racks, or geographic regions. To your application code, it behaves like one unified database — behind the scenes, it coordinates storage, replication, failure recovery, and queries across a network of nodes.

Unlike a single-server database that hits hardware ceilings on CPU, RAM, and disk IOPS, a distributed database pools commodity servers together so your data layer scales horizontally and survives entire machine or data-center outages.

::: tip TL;DR — The Two Superpowers of Distributed Databases

1. **Partitioning (Sharding)** splits data across nodes so **writes and storage** scale horizontally.
2. **Replication** copies each partition across multiple nodes so **reads scale** and **node crashes cause zero data loss**.
   :::

---

## 1. Why Distribute a Database?

- **Horizontal Write & Storage Scaling:** A single primary database eventually saturates disk I/O and CPU on heavy write workloads. Adding nodes expands total throughput and capacity linearly.
- **High Availability & Fault Tolerance:** If a server crashes, a rack loses power, or an entire cloud Availability Zone goes offline, surviving replicas automatically serve traffic.
- **Geo-Locality & Low Latency:** Placing European user records in Frankfurt and North American records in Virginia avoids cross-ocean round-trips (`120ms+` saved per query).
- **Regulatory Data Residency:** Laws like GDPR often require customer data to remain physically inside specific countries or regions.

---

## 2. Core Building Blocks: Partitioning, Replication & Consensus

Every distributed database combines two data-placement techniques and one coordination mechanism:

### A. Partitioning (Sharding)

A large dataset is split into smaller disjoint slices called **partitions** (or **shards**), each owned by a different subset of nodes. For a deep dive on routing keys and resharding, see [Database Sharding](/03-databases/database-sharding).

### B. Replication Topologies

Replication keeps copies of every partition on multiple machines. There are three major designs:

1. **Single-Leader (Primary-Replica):** One leader handles all writes for a partition and ships a change log (WAL/binlog) to followers. Simple conflict resolution, but cross-region writes pay leader latency.
2. **Multi-Leader (Active-Active):** Multiple data centers accept writes locally and replicate asynchronously to peers. Great for global write latency, but requires conflict resolution (e.g., CRDTs or Last-Write-Wins).
3. **Leaderless / Quorum-Based (Dynamo-style):** Clients or coordinators send reads and writes directly to `N` replicas in parallel. Consistency is controlled per request using **Quorums**:
   - `N` = total replicas per partition (commonly `3`)
   - `W` = replicas that must acknowledge a write
   - `R` = replicas queried on a read
   - Whenever **`W + R > N`**, the read set and write set overlap by at least one node, guaranteeing you observe the latest write!

### C. Consensus (Raft / Paxos)

When a leader crashes, how do remaining nodes elect a new leader without two nodes both thinking they are the leader (**split-brain**)? Distributed SQL databases (CockroachDB, TiDB, Spanner, etcd) run a **consensus algorithm** like **Raft** or **Paxos**, requiring a majority quorum (`floor(N / 2) + 1`) to commit writes or elect leaders.

<TradeOffTable
  left-title="CP Systems (Consensus / Strong)"
  left-tagline="Spanner, CockroachDB, HBase, etcd"
  right-title="AP Systems (Quorum / Eventual)"
  right-tagline="Cassandra, DynamoDB (default), Riak"
  :rows="[
    { label: 'During a Network Partition', left: 'Rejects writes on minority side to prevent stale/divergent data', right: 'Continues accepting reads & writes on available nodes', why: 'CP prioritizes a single source of truth over uptime for partitioned nodes; AP prioritizes never dropping user requests.' },
    { label: 'Normal-Mode Latency', left: 'Higher (needs cross-AZ/region Raft quorum round-trip)', right: 'Ultra-low (local W=1 or LOCAL_QUORUM)', why: 'Waiting for synchronous consensus across distant zones adds network RTT to every write.' },
    { label: 'Conflict Handling', left: 'Prevented up front via serializable transactions', right: 'Resolved asynchronously (LWW timestamps, vector clocks, CRDTs)', why: 'Leaderless AP nodes can accept concurrent writes for the same key and reconcile them later.' },
    { label: 'Ideal Workloads', left: 'Financial ledgers, inventory counts, user auth/permissions', right: 'Shopping carts, activity feeds, IoT telemetry, caching', why: 'Overdrafts and double-bookings require strict invariants; carts and metrics tolerate brief staleness.' }
  ]"
/>

---

## 3. CAP & PACELC Theorems

### The CAP Theorem

Eric Brewer's **CAP Theorem** proves that in the presence of a **Network Partition (P)** — when cables break or switches drop packets between nodes — a distributed data store must choose between:

- **Consistency (C — Linearizability):** Every read receives the most recent write or an error. All clients see the exact same data state.
- **Availability (A):** Every non-failing node returns a non-error response, even if it might not contain the latest write.
- **Partition Tolerance (P):** The cluster keeps operating even when messages between nodes are delayed or lost.

::: info Why "CA" Doesn't Exist in Distributed Systems
Real networks always experience partitions eventually. Giving up `P` means running on a single machine (not distributed). Therefore, real distributed databases are fundamentally **CP** or **AP**.
:::

<ClientOnly>
  <CAP />
</ClientOnly>

### Beyond CAP: The PACELC Theorem

CAP only describes what happens _when the network breaks_. The **PACELC Theorem** captures everyday operation too:

> **If Partition (`P`)** -> trade off **Availability (`A`) vs. Consistency (`C`)**;  
> **Else (`E` — normal operation)** -> trade off **Latency (`L`) vs. Consistency (`C`)**.

- **PC/EC** (e.g., **Google Cloud Spanner**, **CockroachDB**): Always chooses consistency — even in healthy networks, writes wait for quorum consensus.
- **PA/EL** (e.g., **Cassandra**, **DynamoDB** with eventual reads): Chooses availability during partitions and minimal latency during normal operation.

---

## 4. Architecture & Protocol Diagrams

### Cluster Architecture: Partitioning + Replication Combined

Modern distributed databases combine **sharding** (Partition A vs. Partition B) with **replication** (Primary + Replicas per partition) so every slice of data is both scalable and fault-tolerant.

```mermaid
graph TD
    Client["Client Application"] -->|"Read / Write Request"| Router{"Coordinator /<br/>Request Router"}

    subgraph Cluster ["Distributed Database Cluster (Partitioned + Replicated)"]
        direction TB

        subgraph PartitionA ["Partition A (Hash Range 0..49%)"]
            N1[("Node 1<br/>Primary")]
            N2[("Node 2<br/>Replica")]
            N3[("Node 3<br/>Replica")]
        end

        subgraph PartitionB ["Partition B (Hash Range 50..99%)"]
            N4[("Node 4<br/>Primary")]
            N5[("Node 5<br/>Replica")]
            N6[("Node 6<br/>Replica")]
        end
    end

    Router -->|"hash(key) -> Partition A"| N1
    Router -->|"hash(key) -> Partition B"| N4

    N1 -.->|"Replicate (Raft / Async)"| N2
    N1 -.->|"Replicate (Raft / Async)"| N3

    N4 -.->|"Replicate (Raft / Async)"| N5
    N4 -.->|"Replicate (Raft / Async)"| N6
```

### Dynamo-Style Quorum Read, Write & Read Repair (`N=3, W=2, R=2`)

Because `W + R = 4 > 3`, at least one node in the read quorum **must** hold the latest `v2` write. If another node in the read returns stale `v1`, the coordinator returns `v2` to the client and triggers **Read Repair** to heal the stale replica in the background.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant Coord as Coordinator
    participant R1 as Replica 1
    participant R2 as Replica 2
    participant R3 as Replica 3

    Note over C,R3: Write with W = 2 (fast ack, Replica 3 lags)
    C->>Coord: PUT key="plan", value="Pro"
    par Fan-out write (v2)
        Coord->>R1: Write ("Pro", v2)
        Coord->>R2: Write ("Pro", v2)
        Coord--xR3: Write ("Pro", v2) delayed/dropped
    end
    R1-->>Coord: Ack (1/2)
    R2-->>Coord: Ack (2/2)
    Coord-->>C: 200 OK (W=2 satisfied)

    Note over C,R3: Read with R = 2 (W + R = 4 > 3 guarantees freshness)
    C->>Coord: GET key="plan"
    par Query R = 2 replicas
        Coord->>R2: Read("plan")
        Coord->>R3: Read("plan")
    end
    R2-->>Coord: ("Pro", v2)
    R3-->>Coord: ("Free", v1) [Stale!]
    Coord-->>C: Return ("Pro", v2)
    Coord-)R3: Async Read Repair -> ("Pro", v2)
```

### Distributed Transactions: Two-Phase Commit (2PC) vs. Coordinator Failure

When a single ACID transaction spans multiple partitions (for instance, debiting Account 1 on Node A and crediting Account 2 on Node B), databases use **Two-Phase Commit (2PC)** or Consensus-backed commits.

```mermaid
sequenceDiagram
    autonumber
    participant Client
    participant Coord as Transaction Coordinator
    participant NodeA as Node A (Account 1)
    participant NodeB as Node B (Account 2)

    Client->>Coord: Transfer $100 (Acct1 -> Acct2)

    Note over Coord,NodeB: Phase 1: Prepare (Acquire Locks & Write WAL)
    Coord->>NodeA: PREPARE debit $100
    Coord->>NodeB: PREPARE credit $100
    NodeA-->>Coord: VOTE_COMMIT (Locked)
    NodeB-->>Coord: VOTE_COMMIT (Locked)

    Note over Coord,NodeB: Phase 2: Commit (or Abort if any node voted NO)
    Coord->>NodeA: COMMIT
    Coord->>NodeB: COMMIT
    NodeA-->>Coord: Ack
    NodeB-->>Coord: Ack
    Coord-->>Client: Transfer Committed
```

::: warning Why Naive 2PC Hurts Availability
Classic 2PC is a **blocking protocol**: if the Coordinator crashes _after_ `Node A` and `Node B` vote `VOTE_COMMIT` but _before_ Phase 2 `COMMIT` arrives, both participants must hold row locks indefinitely until the coordinator recovers. Modern distributed SQL engines avoid this single point of failure by replicating the coordinator state itself using **Raft** (e.g., Spanner / CockroachDB), while microservice architectures prefer asynchronous **Saga patterns**.
:::

---

## 5. JavaScript / Node.js Implementation Examples

### A. Node.js Quorum Coordinator Client (`Promise.allSettled` + Read Repair)

Here is how a real Node.js service coordinates quorum reads and writes across `N = 3` replica endpoints using `Promise.allSettled`, version comparison, and non-blocking read repair.

```javascript
/**
 * Distributed Quorum Coordinator (Dynamo-style N=3, W=2, R=2)
 * Handles partial node failures, version resolution, and async read repair.
 */
class DistributedKvClient {
  constructor(replicaUrls, { W = 2, R = 2, timeoutMs = 400 } = {}) {
    if (W + R <= replicaUrls.length) {
      console.warn(
        `Warning: W(${W}) + R(${R}) <= N(${replicaUrls.length}). Reads may return stale data!`
      );
    }
    this.replicas = replicaUrls;
    this.W = W;
    this.R = R;
    this.timeoutMs = timeoutMs;
  }

  async fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  // Write to all N replicas in parallel; succeed as soon as W replicas ack
  async put(key, value) {
    const version = Date.now(); // In production: HLC / Lamport / server-assigned monotonic version
    const payload = JSON.stringify({ key, value, version });

    const results = await Promise.allSettled(
      this.replicas.map((baseUrl) =>
        this.fetchWithTimeout(`${baseUrl}/kv/${encodeURIComponent(key)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: payload,
        }).then((data) => ({ baseUrl, data }))
      )
    );

    const acks = results.filter((r) => r.status === "fulfilled");
    if (acks.length < this.W) {
      throw new Error(
        `Write quorum failed: got ${acks.length} acks, required W=${this.W}`
      );
    }

    return { ok: true, key, version, acks: acks.length };
  }

  // Read from replicas; require R responses, pick highest version, repair stale nodes
  async get(key) {
    const results = await Promise.allSettled(
      this.replicas.map((baseUrl) =>
        this.fetchWithTimeout(`${baseUrl}/kv/${encodeURIComponent(key)}`).then(
          (record) => ({ baseUrl, record })
        )
      )
    );

    const fulfilled = results
      .filter((r) => r.status === "fulfilled")
      .map((r) => r.value);

    if (fulfilled.length < this.R) {
      throw new Error(
        `Read quorum failed: got ${fulfilled.length} responses, required R=${this.R}`
      );
    }

    // Resolve newest version across responding replicas
    let winner = null;
    for (const item of fulfilled) {
      if (item.record && (!winner || item.record.version > winner.version)) {
        winner = item.record;
      }
    }

    if (!winner) return null;

    // Fire-and-forget Read Repair for any replica holding an older version
    const staleNodes = fulfilled.filter(
      (item) => !item.record || item.record.version < winner.version
    );

    if (staleNodes.length > 0) {
      Promise.allSettled(
        staleNodes.map(({ baseUrl }) =>
          this.fetchWithTimeout(`${baseUrl}/kv/${encodeURIComponent(key)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(winner),
          })
        )
      ).catch(() => {});
    }

    return winner;
  }
}

// Example usage:
const kv = new DistributedKvClient(
  [
    "http://db-node-1.internal:9000",
    "http://db-node-2.internal:9000",
    "http://db-node-3.internal:9000",
  ],
  { W: 2, R: 2, timeoutMs: 300 }
);
```

### B. Try It Live in Your Browser: Quorum & Read-Repair Playground

Run this interactive simulation below to watch a stale replica (`Replica-3`) return outdated data under `R = 1`, and then automatically heal via **Read Repair** under `R = 2` (`W + R > N`).

<CodePlayground
  title="Quorum Read/Write & Read-Repair Simulator"
  description="Simulate N=3 replicas with W=2 writes, compare R=1 (stale) vs. R=2 (strong quorum), and observe automatic Read Repair."
  :code="quorumPlaygroundCode"
  editorHeight="320px"
/>

---

## 6. Real-World Distributed Databases Compared

| Database                 | CAP / PACELC Profile                | Consensus / Replication                         | Best For                                                                      |
| ------------------------ | ----------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| **Amazon DynamoDB**      | `PA/EL` (tunable strong reads)      | Multi-AZ Paxos per partition                    | Serverless key-value / document apps needing predictable `<10ms` latency      |
| **Apache Cassandra**     | `PA/EL` (tunable `W`/`R` per query) | Masterless ring + gossip + quorums              | Massive write-heavy workloads, time-series, IoT, zero single point of failure |
| **Google Cloud Spanner** | `PC/EC`                             | Paxos groups + **TrueTime** (atomic/GPS clocks) | Global relational SQL with external consistency & multi-region ACID           |
| **CockroachDB**          | `PC/EC`                             | Raft per 64MB range + Hybrid Logical Clocks     | Cloud-native PostgreSQL-compatible ACID across zones and regions              |
| **MongoDB (Sharded)**    | `PC/EC` (with `majority` concern)   | Raft-like replica set per shard                 | Flexible JSON document apps that outgrow a single replica set                 |

---

## 7. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="Global Shopping Carts (AP)" icon="🛍️" difficulty="intermediate" :tags="['dynamodb', 'cassandra', 'availability']">
E-commerce platforms never want a network hiccup to reject an "Add to Cart" request. An AP store accepts writes on surviving replicas and merges cart items later using CRDTs or set unions.
</ConceptCard>

<ConceptCard title="Global Financial Ledgers (CP)" icon="🏦" difficulty="advanced" :tags="['spanner', 'cockroachdb', 'acid']">
Banking transfers and payment ledgers cannot tolerate stale reads or double-spending. Distributed SQL engines combine Raft consensus and distributed transactions to enforce strict serializability globally.
</ConceptCard>

<ConceptCard title="IoT & Telemetry Ingestion" icon="📡" difficulty="intermediate" :tags="['cassandra', 'scylladb', 'write-scale']">
Millions of connected sensors emit continuous time-series events. Masterless ring databases accept writes on any node without leader bottlenecks, scaling write throughput linearly with cluster size.
</ConceptCard>

<ConceptCard title="Geo-Pinned Multi-Region SaaS" icon="🌍" difficulty="advanced" :tags="['gdpr', 'locality', 'latency']">
Global SaaS apps store European workspace rows on EU nodes and US workspace rows on US nodes inside a single logical cluster, meeting compliance rules while keeping user latency low.
</ConceptCard>

</div>

---

## 8. Common Pitfalls & Best Practices

1. **Don't Ignore Tail Latency in Distributed Queries:** Cross-region synchronous consensus adds `50–150ms` per write. Keep hot data pinned to the user's region (`LOCAL_QUORUM` or regional leaders) whenever possible.
2. **Beware Last-Write-Wins (LWW) Clock Skew:** If two nodes use wall-clock timestamps (`Date.now()`) to resolve conflicts, NTP clock drift can silently overwrite newer data. Use **Hybrid Logical Clocks (HLC)** or version vectors instead.
3. **Always Test Failure & Partition Scenarios:** A distributed database behaves very differently when one AZ drops packets or slows down (**gray failure**). Set strict client timeouts, circuit breakers, and retry budgets.
4. **Avoid Cross-Partition Transactions on Hot Paths:** Design your partition key (`user_id`, `tenant_id`, `order_id`) so 95%+ of transactions stay inside a single partition.
