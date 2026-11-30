---
title: Distributed Systems
related:
  - microservices/README
  - databases/distributed-databases
  - scalability/load-balancing
  - messaging/dead-letter-queues
  - design-patterns/saga-pattern
---

<script setup>
const distributedPlaygroundCode = `// Interactive Distributed Systems Simulator
// Demonstrates: 1) Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)
//               2) Saga Orchestrator with Reverse Compensating Rollback
//               3) Consistent Hash Ring Rebalancing (Virtual Nodes)
// Click "Run Code" to execute all 3 distributed patterns in your browser!

// === 1. Circuit Breaker Simulator ===
class CircuitBreaker {
  constructor({ failureThreshold = 3, recoveryTimeoutMs = 5000 } = {}) {
    this.failureThreshold = failureThreshold;
    this.recoveryTimeoutMs = recoveryTimeoutMs;
    this.state = "CLOSED";
    this.failures = 0;
    this.openedAt = 0;
    this.nowMs = 0;
  }

  advanceClock(ms) { this.nowMs += ms; }

  call(fn) {
    if (this.state === "OPEN") {
      if (this.nowMs - this.openedAt >= this.recoveryTimeoutMs) {
        this.state = "HALF_OPEN";
      } else {
        return { ok: false, state: this.state, fallback: "FAIL_FAST_QUEUED" };
      }
    }

    try {
      const value = fn();
      this.failures = 0;
      this.state = "CLOSED";
      return { ok: true, state: this.state, value };
    } catch (err) {
      this.failures++;
      if (this.state === "HALF_OPEN" || this.failures >= this.failureThreshold) {
        this.state = "OPEN";
        this.openedAt = this.nowMs;
      }
      return { ok: false, state: this.state, error: err.message };
    }
  }
}

log("=== 1. Circuit Breaker State Machine ===");
const cb = new CircuitBreaker({ failureThreshold: 3, recoveryTimeoutMs: 5000 });
let downstreamHealthy = false;
const callPayment = () => {
  if (!downstreamHealthy) throw new Error("504 Gateway Timeout");
  return "txn_ok";
};

for (let i = 1; i <= 4; i++) {
  log("  Call #" + i + ":", cb.call(callPayment));
}
cb.advanceClock(5500);
downstreamHealthy = true;
log("  After 5.5s cooldown (HALF_OPEN probe):", cb.call(callPayment));
log("  Next call (recovered):", cb.call(callPayment));

// === 2. Saga Pattern with Reverse Compensation ===
function runOrderSaga() {
  const ctx = { orderId: "ord-77" };
  const logTrail = [];
  const steps = [
    {
      name: "ReservePayment",
      run: () => { ctx.paymentId = "pay-10"; return "Authorized $120"; },
      undo: () => "Refunded " + ctx.paymentId,
    },
    {
      name: "ReserveInventory",
      run: () => { ctx.resId = "res-88"; return "Locked 2x GPU"; },
      undo: () => "Released " + ctx.resId,
    },
    {
      name: "CreateShipment",
      run: () => { throw new Error("Carrier API unavailable"); },
      undo: () => "Cancelled label",
    },
  ];

  const completed = [];
  for (const step of steps) {
    try {
      const msg = step.run();
      completed.push(step);
      logTrail.push("  DO   [" + step.name + "] -> " + msg);
    } catch (err) {
      logTrail.push("  FAIL [" + step.name + "] -> " + err.message);
      for (const done of [...completed].reverse()) {
        logTrail.push("  UNDO [" + done.name + "] -> " + done.undo());
      }
      return { status: "ROLLED_BACK", logTrail };
    }
  }
  return { status: "COMMITTED", logTrail };
}

log("\\n=== 2. Saga Orchestrator (Automatic Reverse Rollback) ===");
const sagaOut = runOrderSaga();
sagaOut.logTrail.forEach((line) => log(line));
log("  Final Saga Status:", sagaOut.status);

// === 3. Consistent Hash Ring (Virtual Nodes + Murmur3 Avalanche Mix) ===
function mixHash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

class MiniHashRing {
  constructor(vnodes = 150) {
    this.vnodes = vnodes;
    this.ring = [];
  }
  addNode(node) {
    for (let i = 0; i < this.vnodes; i++) {
      this.ring.push({ hash: mixHash32(node + "#vnode:" + i), node });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }
  getNode(key) {
    const h = mixHash32(key);
    let lo = 0, hi = this.ring.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].hash >= h) { ans = mid; hi = mid - 1; }
      else { lo = mid + 1; }
    }
    return this.ring[ans].node;
  }
}

const ring = new MiniHashRing(150);
["shard-A", "shard-B", "shard-C"].forEach((n) => ring.addNode(n));
const keys = Array.from({ length: 1000 }, (_, i) => "user:" + i);
const before = keys.map((k) => ring.getNode(k));
ring.addNode("shard-D");
const after = keys.map((k) => ring.getNode(k));
const moved = before.filter((n, idx) => n !== after[idx]).length;

log("\\n=== 3. Consistent Hashing (Adding 4th Shard Across 1,000 Keys) ===");
log("Keys remapped:", moved + "/1000 (" + ((moved / 1000) * 100).toFixed(1) + "% — ~25% ideal vs ~75% with hash % N!)");`;
</script>

# 🌐 Distributed Systems — Complete Guide

<DifficultyBadge level="intermediate" />

> Designing reliable software over unreliable networks — mastering CAP/PACELC, consensus (Raft), consistent hashing, circuit breakers, sagas, and distributed tracing.

::: info Prerequisites
This guide connects cleanly with **[Microservices Overview →](./README.md)**, **[Distributed Databases →](../03-databases/distributed-databases.md)**, and **[Dead Letter Queues →](../05-messaging/dead-letter-queues.md)**.
:::

A **distributed system** is a collection of independent nodes connected over a network that coordinate via message passing to look like one unified platform to users. Unlike a single-process monolith sharing RAM and ACID SQL locks, distributed systems must survive **partial failures**: one service hangs, packets drop, clocks drift, or a network cable splits a cluster in two.

::: tip TL;DR — The 4 Core Rules of Distributed Systems

- **Assume Partial Failure:** Networks drop packets and time out. Every remote call needs a strict **timeout**, bounded **retries with jitter**, **circuit breaking**, and **idempotency keys**.
- **Respect CAP & PACELC:** Network partitions happen; choose **CP** (consistency over availability) or **AP** (availability over strict freshness). In healthy operation (`Else`), trade **Latency (`L`)** against **Consistency (`C`)**.
- **Scale & Coordinate Without Global Locks:** Use **Raft** quorums for leader state, **Consistent Hashing** for partition routing, and **Sagas + Transactional Outbox** instead of blocking 2-Phase Commit across microservices.
- **Observe Everything:** Propagate W3C `trace_id` headers across HTTP, gRPC, and Kafka hops so Logs, Metrics, and Traces correlate into one request timeline.
  :::

---

## 1. Core Reference Architecture & The 8 Network Fallacies

In a production distributed backend, clients enter through load balancers and an API Gateway, microservices own isolated datastores (**Database per Service**), and async domain events flow through a message bus:

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        C1["Mobile Client"]
        C2["Web Browser"]
        C3["API Partner"]
    end

    LB["Load Balancer<br/>(Nginx / Envoy)"]
    GW["API Gateway<br/>(Auth · Rate Limits · Routing)"]

    subgraph Mesh["Microservices Layer"]
        S1["Order Service"]
        S2["User Service"]
        S3["Inventory Service"]
        S4["Payment Service"]
    end

    MQ["Event Bus / Queue<br/>(Kafka / RabbitMQ)"]

    subgraph Data["Isolated Data Stores"]
        DB1[("Orders DB<br/>(PostgreSQL)")]
        DB2[("Users DB<br/>(MongoDB)")]
        DB3[("Hot Cache<br/>(Redis)")]
        DB4[("Search Index<br/>(Elasticsearch)")]
    end

    C1 & C2 & C3 --> LB --> GW
    GW --> S1 & S2 & S3 & S4
    S1 & S2 & S3 & S4 --> MQ
    S1 --> DB1
    S2 --> DB2
    S3 & S4 --> DB3
    S1 --> DB4
```

### The 8 Fallacies of Distributed Computing

Every subtle distributed outage starts when code implicitly relies on one of Peter Deutsch's **8 Fallacies**:

|  #  | Fallacy                    | Reality in Production                            | Concrete Engineering Defense                       |
| :-: | :------------------------- | :----------------------------------------------- | :------------------------------------------------- |
|  1  | The network is reliable    | Packets drop, sockets reset mid-flight           | Timeouts, retries with backoff, idempotency keys   |
|  2  | Latency is zero            | Cross-AZ hops take `1–3ms`; cross-ocean `120ms+` | Batching, gRPC, caching, colocation                |
|  3  | Bandwidth is infinite      | Large payloads saturate NICs & egress            | Compression, pagination, Protobuf binary encoding  |
|  4  | The network is secure      | Internal traffic can be sniffed/spoofed          | Zero-trust mTLS inside Service Mesh + JWT auth     |
|  5  | Topology doesn't change    | Containers autoscale, IPs rotate daily           | Dynamic Service Discovery (CoreDNS / Consul)       |
|  6  | There is one administrator | Multi-team deployments & cloud upgrades          | Backward-compatible API & schema versioning        |
|  7  | Transport cost is zero     | JSON parsing & cloud egress cost real money      | Binary payloads, CDN shielding, regional affinity  |
|  8  | The network is homogeneous | Mixed OS, runtimes, endianness & versions        | Standardized contracts (OpenAPI, Protobuf, HTTP/2) |

---

## 2. CAP, PACELC & Quorum Consensus (Raft)

### CAP Theorem & The PACELC Extension

When a network partition (`P`) splits nodes apart, you must choose between **Consistency (`C`)** — refusing reads/writes on the isolated side to avoid divergence — or **Availability (`A`)** — accepting operations everywhere and reconciling later. Because partitions always happen in multi-node systems, pure **CA** across a network is impossible.

**PACELC** completes the picture for normal non-partitioned (`Else`) traffic: even when the network is healthy, synchronous replication trades higher **Latency (`L`)** for strict **Consistency (`C`)**, whereas asynchronous replication keeps latency low at the risk of brief stale reads.

Toggle network partitions and compare **CP**, **AP**, and **PACELC** database profiles interactively below:

<ClientOnly>
  <CAP />
</ClientOnly>

### Quorum Math & Raft Consensus

How do clusters agree on a single truth without split-brain corruption? Majority quorum rules require write acknowledgements (`W`) and read responses (`R`) across `N` replicas to overlap:

<MathFormula
  latex="W + R > N"
  display
  tooltip="When write quorum W plus read quorum R exceeds total replica count N, at least one responding node holds the latest committed version."
/>

Algorithms like **Raft** elect one **Leader** per term and replicate log entries to followers (`AppendEntries`). Once a majority of nodes acknowledge (`2/3` or `3/5`), the entry commits permanently. If the leader crashes, followers trigger a `RequestVote` election using randomized timeouts so only one node wins majority leadership.

```mermaid
sequenceDiagram
    autonumber
    participant L as Leader (Node 1)
    participant F1 as Follower (Node 2)
    participant F2 as Follower (Node 3)

    Note over L,F2: Normal Operation — Quorum Log Replication
    L->>F1: AppendEntries (term=5, entry="SET x=10")
    L->>F2: AppendEntries (term=5, entry="SET x=10")
    F1-->>L: ACK (success=true)
    F2-->>L: ACK (success=true)
    Note over L: Majority ACK (2/3) -> Commit entry safely!

    Note over L,F2: Leader Failure — Automatic Election
    L--xF1: Leader crashes / times out
    F1->>F2: RequestVote (term=6, candidate=Node 2)
    F2-->>F1: VoteGranted (term=6)
    Note over F1: Node 2 wins majority -> Becomes Leader
```

Step through Raft leader elections, heartbeats, and log replication live:

<ClientOnly>
  <Raft />
</ClientOnly>

---

## 3. Core Resilience & Coordination Patterns

### 3.1 Service Discovery & Circuit Breakers

In containerized clusters (Kubernetes, ECS), pod IPs appear and vanish constantly. Services register health endpoints with a **Service Registry** (CoreDNS, Consul, Etcd), while callers wrap every external hop in **Timeouts**, **Bulkheads** (separate connection pools so one slow dependency cannot exhaust all threads), and a **Circuit Breaker** (`CLOSED → OPEN → HALF_OPEN`):

```mermaid
stateDiagram-v2
    [*] --> Closed : Initial State

    Closed --> Open : failures >= threshold
    Open --> HalfOpen : recoveryTimeout elapsed
    HalfOpen --> Closed : probe request succeeds
    HalfOpen --> Open : probe request fails

    Closed : CLOSED (Normal Traffic + Track Errors)
    Open : OPEN (Fail Fast in <1ms, Protect Downstream)
    HalfOpen : HALF-OPEN (Allow Limited Recovery Probe)
```

### 3.2 Consistent Hashing (Virtual Nodes)

Naive `hash(key) % N` sharding remaps almost **75%–90%** of keys whenever a cache or storage node joins or crashes. **Consistent Hashing** places both servers (via **100–200 virtual nodes** each for even balance) and keys onto a `0 → 2³² - 1` ring. Adding a node to an `N`-node ring moves only:

<MathFormula
  latex="K_{moved} \approx \frac{K}{N + 1}"
  display
  tooltip="Adding 1 server to an N-server consistent hash ring moves roughly 1/(N+1) of total keys rather than nearly all keys."
/>

### 3.3 Distributed Transactions: 2-Phase Commit vs. Saga Pattern

You cannot hold an ACID database lock across independent microservices without sacrificing availability. Instead, the **Saga Pattern** executes local transactions sequentially and repairs partial failures with **Compensating Transactions** in reverse order (paired with the **Transactional Outbox** pattern so DB writes and domain events commit atomically):

```mermaid
sequenceDiagram
    autonumber
    participant O as Order Service
    participant P as Payment Service
    participant I as Inventory Service
    participant S as Shipping Service

    O->>P: Step 1 — ReservePayment ($120)
    P-->>O: Payment Reserved (pay_10)
    O->>I: Step 2 — ReserveInventory (2x GPU)
    I-->>O: Stock Reserved (res_88)
    O->>S: Step 3 — CreateShipment
    S-->>O: Failed (Carrier Unavailable)

    Note over O,S: Reverse Compensation Rollback Begins
    O->>I: Compensate — ReleaseInventory (res_88)
    O->>P: Compensate — RefundPayment (pay_10)
    O->>O: Mark Order FAILED cleanly
```

<TradeOffTable
  left-title="2-Phase Commit (2PC)"
  left-tagline="Blocking coordinator locks across DBs"
  right-title="Saga Pattern + Outbox"
  right-tagline="Eventual consistency via local steps + undo"
  :rows="[
    { label: 'Availability Under Failures', left: 'Blocking — coordinator crash leaves locks held across participants', right: 'High — each service commits locally and never holds global locks', why: 'If a 2PC coordinator dies after Prepare, participant databases must lock rows until it recovers.' },
    { label: 'Latency & Throughput', left: 'Slow — multiple synchronous network round-trips under locks', right: 'Fast — local ACID commits + async message progression', why: 'Sagas allow independent services to scale horizontally without lock contention.' },
    { label: 'Isolation Guarantees', left: 'Strict ACID atomicity across all participants', right: 'Eventual consistency (intermediate states visible; dirty reads possible)', why: 'Sagas trade strict isolation for resilience, requiring semantic locks (e.g. PENDING status) in business logic.' },
    { label: 'Best Use Case', left: 'Same-region distributed SQL shards (Spanner / CockroachDB)', right: 'Cross-microservice business workflows (E-commerce, Travel Booking)', why: 'Never run 2PC across independent microservice APIs or third-party payment gateways.' }
  ]"
/>

---

## 4. Observability (The Three Pillars) & Failure Playbook

When a single user click fans out across 12 microservices, debugging requires uniting **Logs** (what happened), **Metrics** (how fast / error rate), and **Distributed Traces** (which span stalled) via a shared W3C **`trace_id`**:

```mermaid
flowchart LR
    REQ["Client Request<br/>traceparent: 00-4bf92f..."] --> GW["API Gateway<br/>span: a1 (2ms)"]
    GW --> ORD["Order Service<br/>span: b2 (12ms)"]
    ORD --> PAY["Payment Svc<br/>span: c3 (48ms - Bottleneck!)"]

    GW & ORD & PAY --> OBS["Unified Observability<br/>Structured Logs + Prometheus Metrics + OTel Traces"]
```

### Common Failure Scenarios & Proven Mitigations

| Failure Scenario           | Why It Happens                                     | Proven Distributed Solution                                |
| :------------------------- | :------------------------------------------------- | :--------------------------------------------------------- |
| **Slow Dependency**        | Downstream hangs; caller threads pile up           | Strict **Timeouts** + **Circuit Breaker** + **Bulkhead**   |
| **Duplicate Messages**     | At-least-once broker redelivery after network drop | **Idempotency Keys** (`Idempotency-Key` + unique DB index) |
| **Dual-Write Lost Event**  | DB commit succeeds, Kafka publish crashes          | **Transactional Outbox** + CDC (Debezium)                  |
| **Split-Brain Leadership** | Network split leaves two nodes claiming Leader     | **Raft / Paxos Majority Quorum** + Fencing Tokens          |
| **Hot Shard / Key Skew**   | Modulo sharding or celebrity key overloads 1 host  | **Consistent Hashing + Virtual Nodes** + Read Cache        |
| **Retry Storm**            | All clients retry failed service at exact same ms  | **Exponential Backoff + Full Jitter**                      |

---

## 5. JavaScript / Node.js Implementations + Live Playground

### A. Production-Style `ResilientHttpClient` (Timeout + Circuit Breaker + Idempotency)

This Node.js ESM wrapper combines strict per-request timeouts (`AbortSignal.timeout`), a `CLOSED / OPEN / HALF_OPEN` circuit breaker, and deterministic `Idempotency-Key` headers on mutations:

```javascript
/**
 * Production-patterned HTTP client combining:
 *   - Circuit Breaker state machine (CLOSED -> OPEN -> HALF_OPEN)
 *   - Strict per-call timeout via AbortSignal.timeout
 *   - Idempotency-Key propagation for safe retries
 */
export class CircuitOpenError extends Error {
  constructor(serviceName) {
    super(`Circuit OPEN for ${serviceName} — failing fast`);
    this.name = "CircuitOpenError";
  }
}

export class ResilientHttpClient {
  constructor(
    serviceName,
    { failureThreshold = 3, recoveryTimeoutMs = 10_000, timeoutMs = 1500 } = {}
  ) {
    this.serviceName = serviceName;
    this.failureThreshold = failureThreshold;
    this.recoveryTimeoutMs = recoveryTimeoutMs;
    this.timeoutMs = timeoutMs;
    this.state = "CLOSED";
    this.failureCount = 0;
    this.openedAt = 0;
  }

  async request(
    url,
    { method = "GET", body = null, idempotencyKey = null } = {}
  ) {
    if (this.state === "OPEN") {
      if (Date.now() - this.openedAt >= this.recoveryTimeoutMs) {
        this.state = "HALF_OPEN";
      } else {
        throw new CircuitOpenError(this.serviceName);
      }
    }

    const headers = { "Content-Type": "application/json" };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (res.status >= 500) {
        throw new Error(`Upstream HTTP ${res.status}`);
      }

      // Success resets failure counter and closes HALF_OPEN circuit
      this.failureCount = 0;
      this.state = "CLOSED";
      return await res.json();
    } catch (err) {
      this.failureCount++;
      if (
        this.state === "HALF_OPEN" ||
        this.failureCount >= this.failureThreshold
      ) {
        this.state = "OPEN";
        this.openedAt = Date.now();
      }
      throw err;
    }
  }
}
```

### B. Zero-Dependency `SagaOrchestrator` (Forward Execution + Reverse Compensation)

Below is a clean async JavaScript Saga coordinator that tracks completed steps and runs compensating rollbacks in reverse order whenever a downstream microservice fails:

```javascript
/**
 * Orchestrated Saga runner with automatic reverse compensating rollbacks.
 */
export class SagaOrchestrator {
  constructor(name, steps) {
    this.name = name;
    this.steps = steps; // [{ name, execute(ctx), compensate(ctx) }]
  }

  async run(context = {}) {
    const completed = [];

    for (const step of this.steps) {
      try {
        await step.execute(context);
        completed.push(step);
      } catch (err) {
        const compensationErrors = [];
        for (const doneStep of [...completed].reverse()) {
          try {
            await doneStep.compensate(context);
          } catch (compErr) {
            // Persist failed compensations to an Outbox / DLQ for ops recovery
            compensationErrors.push({
              step: doneStep.name,
              error: compErr.message,
            });
          }
        }
        return {
          status: "ROLLED_BACK",
          failedStep: step.name,
          error: err.message,
          compensatedSteps: completed.map((s) => s.name).reverse(),
          compensationErrors,
        };
      }
    }

    return {
      status: "COMMITTED",
      completedSteps: completed.map((s) => s.name),
      context,
    };
  }
}
```

### C. Try It Live in Your Browser: Distributed Resilience Simulator

Click **Run Code** below to execute three distributed algorithms directly in your browser: watch a **Circuit Breaker** trip and recover after cooldown, watch a **Saga** automatically roll back payment and inventory when shipping fails, and watch **Consistent Hashing** remap only ~25% of 1,000 keys when adding a 4th shard.

<CodePlayground
  title="Distributed Systems Simulator (Circuit Breaker + Saga + Hash Ring)"
  description="Run live JavaScript to watch state transitions, reverse compensating transactions, and virtual-node consistent hashing."
  :code="distributedPlaygroundCode"
  editorHeight="340px"
/>

---

## 6. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="Global E-Commerce Checkout" icon="🛒" difficulty="intermediate" :tags="['saga', 'idempotency', 'outbox']">
Coordinate Payment, Inventory, and Shipping microservices using an orchestrated <strong>Saga</strong> paired with <code>Idempotency-Key</code> headers and a <strong>Transactional Outbox</strong> so orders never double-charge or lose stock.
</ConceptCard>

<ConceptCard title="High-Throughput Payment Gateways" icon="💳" difficulty="advanced" :tags="['circuit-breaker', 'bulkhead', 'cp']">
Isolate slow bank processors behind <strong>Bulkheads</strong> and <strong>Circuit Breakers</strong> while enforcing strict <strong>CP</strong> ledger writes so account balances remain consistent during network splits.
</ConceptCard>

<ConceptCard title="Cluster Coordination & Metadata" icon="🧭" difficulty="advanced" :tags="['raft', 'quorum', 'etcd']">
Systems like Kubernetes (<code>etcd</code>), Consul, and ZooKeeper use <strong>Raft</strong> consensus quorums to elect leaders and manage cluster topology without split-brain corruption.
</ConceptCard>

<ConceptCard title="Elastic Distributed Caching" icon="⚡" difficulty="intermediate" :tags="['consistent-hashing', 'vnodes', 'redis']">
Sharded caches and object stores distribute keys across nodes using <strong>Consistent Hashing</strong> with virtual nodes so scaling out moves only <code>1/(N+1)</code> of cached entries.
</ConceptCard>

<ConceptCard title="Event Streaming & Multi-Region Feeds" icon="📨" difficulty="intermediate" :tags="['kafka', 'ap', 'backpressure']">
Social timelines and telemetry pipelines favor <strong>AP</strong> availability with Kafka consumer groups, decoupling producers from downstream analytics, search indexing, and notifications.
</ConceptCard>

<ConceptCard title="Distributed Root-Cause Tracing" icon="🔍" difficulty="intermediate" :tags="['otel', 'traces', 'logs']">
Propagate OpenTelemetry <code>traceparent</code> headers across gateways, gRPC services, and queues to pinpoint which exact microservice hop inflated p99 tail latency.
</ConceptCard>

</div>

---

## 7. Technology Decision Matrix, Pitfalls & Knowledge Check

```mermaid
flowchart TD
    Q1{"What workload &<br/>consistency model?"}

    Q1 -->|"Relational + Strict ACID"| Q2{"Fits on 1 Primary?"}
    Q2 -->|"Yes"| PG["PostgreSQL<br/>(ACID + Read Replicas)"]
    Q2 -->|"No (Global Horizontal)"| SPANNER["Spanner / CockroachDB<br/>(Raft + Distributed SQL)"]

    Q1 -->|"High-Write Telemetry / AP"| CASS["Cassandra / DynamoDB<br/>(Tunable Quorums)"]
    Q1 -->|"Flexible JSON Docs"| MONGO["MongoDB<br/>(Sharded Replica Sets)"]
    Q1 -->|"Sub-ms Cache / Locks"| REDIS["Redis Cluster<br/>(16,384 Hash Slots)"]
    Q1 -->|"Connected Graph Relations"| NEO["Neo4j<br/>(Graph Traversal)"]
```

::: warning Production Pitfalls to Guard Against

1. **Dual-Write Without Transactional Outbox:** Writing to PostgreSQL and then calling `kafka.publish()` directly drops events whenever the network blips or process crashes between the two calls.
2. **Retries Without Timeouts or Idempotency Keys:** Unbounded retries multiply traffic during brownouts ("retry storms"), and retrying non-idempotent POST requests creates duplicate charges.
3. **Distributed Monolith (Long Sync Chains):** If Service A calls B → C → D → E synchronously via REST/gRPC, total availability multiplies down (`0.99^5 = 95%`) and p99 latencies add up. Decouple non-critical side effects onto queues.
4. **Shared Database Across Services:** Letting two microservices read/write the same SQL tables destroys independent deployments and schema evolution.
   :::

- [ ] I can apply the **8 Network Fallacies** to justify timeouts, backoff with jitter, and idempotency keys.
- [ ] I can explain **CAP & PACELC** trade-offs and why `W + R > N` / **Raft** quorums prevent split-brain.
- [ ] I know how **Circuit Breakers**, **Bulkheads**, and **Consistent Hashing** stabilize distributed systems.
- [ ] I can choose between **2PC** and **Saga Orchestration/Choreography** and trace requests with `trace_id`.

<Quiz quiz-id="06-microservices-patterns" />

<RelatedConcepts
  :related="[
    {
      slug: '06-microservices/README',
      title: 'Microservices Overview',
      icon: '🔧',
      description: 'Monolith vs. microservices, API Gateways, service meshes, and database-per-service.'
    },
    {
      slug: '03-databases/distributed-databases',
      title: 'Distributed Databases',
      icon: '🗄️',
      description: 'Interactive quorum read/write simulator, read repair, Spanner, and Cassandra.'
    },
    {
      slug: '02-scalability/load-balancing',
      title: 'Load Balancing & Hash Rings',
      icon: '⚖️',
      description: 'Layer 4 vs Layer 7 routing, health checks, and interactive ConsistentHashRing visualizer.'
    },
    {
      slug: '05-messaging/dead-letter-queues',
      title: 'Dead Letter Queues (DLQ)',
      icon: '☠️',
      description: 'Poison-pill isolation, error classification, and throttled re-drive replays.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern Deep Dive',
      icon: '🔄',
      description: 'Choreography vs. Orchestration workflows and idempotent compensations.'
    }
  ]"
/>

---

➡️ **Next:** [Microservices Overview →](./README.md) — or explore [gRPC Deep Dive →](./grpc.md)
