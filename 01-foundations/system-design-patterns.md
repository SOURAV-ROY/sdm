---
title: System Design Interview Patterns — Complete Guide
related:
  - foundations/design-patterns
  - foundations/fault-tolerance-crashes
  - design-patterns/circuit-breakers
  - design-patterns/saga-pattern
  - design-patterns/exponential-backoff
  - microservices/distributed-systems
---

<script setup>
const patternsPlaygroundCode = `// Interactive System Design Patterns Lab
// Click "Run Code" to test:
//   1) Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)
//   2) Exponential Backoff + Full Jitter Schedule
//   3) Bulkhead Pool Isolation (Slow Search never blocks Payments)
//   4) Saga Orchestrator (Reverse Compensating Rollback)

// === 1. Circuit Breaker ===
class CircuitBreaker {
  constructor({ threshold = 2, cooldownMs = 3000 } = {}) {
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
    this.state = "CLOSED";
    this.failures = 0;
    this.openedAt = 0;
    this.nowMs = 0;
  }

  advance(ms) { this.nowMs += ms; }

  exec(fn) {
    if (this.state === "OPEN") {
      if (this.nowMs - this.openedAt >= this.cooldownMs) {
        this.state = "HALF_OPEN";
      } else {
        return { ok: false, state: this.state, fallback: "CACHED_OR_QUEUED" };
      }
    }
    try {
      const data = fn();
      this.failures = 0;
      this.state = "CLOSED";
      return { ok: true, state: this.state, data };
    } catch (err) {
      this.failures++;
      if (this.state === "HALF_OPEN" || this.failures >= this.threshold) {
        this.state = "OPEN";
        this.openedAt = this.nowMs;
      }
      return { ok: false, state: this.state, error: err.message };
    }
  }
}

log("=== 1. Circuit Breaker State Machine ===");
const cb = new CircuitBreaker({ threshold: 2, cooldownMs: 3000 });
let dbUp = false;
const callBilling = () => { if (!dbUp) throw new Error("504 Timeout"); return "charged"; };
log("Call #1:", cb.exec(callBilling));
log("Call #2:", cb.exec(callBilling)); // trips OPEN
log("Call #3 (fail-fast):", cb.exec(callBilling));
cb.advance(3500);
dbUp = true;
log("Call #4 (probe HALF_OPEN -> CLOSED):", cb.exec(callBilling));

// === 2. Exponential Backoff + Full Jitter ===
function computeBackoffDelays(attempts = 4, baseMs = 100, capMs = 1000) {
  return Array.from({ length: attempts }, (_, i) => {
    const ceiling = Math.min(capMs, baseMs * 2 ** i);
    const jittered = Math.round(ceiling * (0.55 + ((i * 17) % 40) / 100));
    return { attempt: i + 1, ceilingMs: ceiling, chosenMs: Math.min(ceiling, jittered) };
  });
}
log("\\n=== 2. Exponential Backoff + Jitter Schedule ===");
log(computeBackoffDelays());

// === 3. Bulkhead Resource Isolation ===
class Bulkhead {
  constructor(name, maxConcurrent) {
    this.name = name;
    this.maxConcurrent = maxConcurrent;
    this.active = 0;
  }
  acquire(taskName) {
    if (this.active >= this.maxConcurrent) {
      return { accepted: false, pool: this.name, task: taskName, status: "429_BULKHEAD_FULL" };
    }
    this.active++;
    return { accepted: true, pool: this.name, task: taskName, active: this.active };
  }
  release() { this.active = Math.max(0, this.active - 1); }
}

const searchPool = new Bulkhead("SearchPool", 2);
const paymentPool = new Bulkhead("PaymentPool", 2);
log("\\n=== 3. Bulkhead Isolation (Search Saturated, Payments Safe) ===");
log("Search #1:", searchPool.acquire("search-shoes"));
log("Search #2:", searchPool.acquire("search-hats"));
log("Search #3 (rejected cleanly):", searchPool.acquire("search-bags"));
log("Payment #1 (isolated pool unaffected!):", paymentPool.acquire("checkout-42"));

// === 4. Saga Orchestrator (Reverse Rollback) ===
function runCheckoutSaga() {
  const trail = [];
  const steps = [
    { name: "CreateOrder", do: () => "ord-1", undo: () => "Order Cancelled" },
    { name: "ChargeCard", do: () => "pay-9", undo: () => "Payment Refunded" },
    { name: "ReserveShipping", do: () => { throw new Error("Carrier Down"); }, undo: () => "Label Voided" },
  ];
  const done = [];
  for (const s of steps) {
    try {
      trail.push("DO   [" + s.name + "] -> " + s.do());
      done.push(s);
    } catch (e) {
      trail.push("FAIL [" + s.name + "] -> " + e.message);
      for (const prev of [...done].reverse()) {
        trail.push("UNDO [" + prev.name + "] -> " + prev.undo());
      }
      return trail;
    }
  }
  return trail;
}
log("\\n=== 4. Saga Reverse Compensation ===");
runCheckoutSaga().forEach((line) => log(" ", line));`;
</script>

# 🏛️ System Design Interview Patterns — Complete Guide

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** **System design architectural patterns** are battle-tested blueprints for surviving partial failures (**Circuit Breaker**, **Retry + Jitter**, **Bulkhead**), coordinating distributed data (**Saga**, **CQRS**), and offloading cross-cutting infrastructure (**Sidecar**) across large-scale microservices.

While **GoF Design Patterns** (Singleton, Factory, Observer) organize classes _inside_ a single service, **System Design Patterns** solve macro-level distributed problems _between_ services — where network hops fail, downstream databases stall, and cross-service ACID locks break availability.

::: tip TL;DR — How These 6 Macro Patterns Protect Production Systems

- **Stop Cascading Failures:** Wrap downstream calls in a **Circuit Breaker** (`CLOSED → OPEN → HALF_OPEN`) and isolate thread/socket pools with **Bulkheads**.
- **Survive Transient Blips Safely:** Retry brief `5xx`/network timeouts with **Exponential Backoff + Full Jitter** paired with **`Idempotency-Key` headers**.
- **Coordinate Multi-Service Workflows:** Replace blocking 2-Phase Commit with the **Saga Pattern** (forward steps + reverse compensations).
- **Scale Asymmetric Reads/Writes & Legacy Apps:** Split heavy reads and writes via **CQRS** and attach **Sidecar Proxies** for zero-code mTLS, logging, and tracing.
  :::

---

## Quick Navigation

- [The 6 Patterns at a Glance](#the-6-patterns-at-a-glance)
- [1. Circuit Breaker Pattern](#1-circuit-breaker-pattern)
- [2. Saga Pattern (Distributed Transactions)](#2-saga-pattern-distributed-transactions)
- [3. Retry Pattern with Exponential Backoff & Jitter](#3-retry-pattern-with-exponential-backoff-jitter)
- [4. Sidecar Pattern (Service Mesh & Cross-Cutting Offload)](#4-sidecar-pattern-service-mesh-cross-cutting-offload)
- [5. CQRS (Command Query Responsibility Segregation)](#5-cqrs-command-query-responsibility-segregation)
- [6. Bulkhead Pattern (Resource Isolation)](#6-bulkhead-pattern-resource-isolation)
- [7. Interactive Sandbox, Real-World Use Cases & Knowledge Check](#7-interactive-sandbox-real-world-use-cases-knowledge-check)

---

## The 6 Patterns at a Glance

Notice how these patterns work together inside a modern distributed backend:

```mermaid
flowchart LR
    Client["📱 Client"] --> GW["🛡️ API Gateway"]
    GW -->|"Bulkhead Pool A"| Search["🔍 Search (CQRS Read DB)"]
    GW -->|"Bulkhead Pool B"| Order["🛒 Order Service + Sidecar Proxy"]
    Order -->|"Retry + Circuit Breaker"| Pay["💳 Payment Svc"]
    Order -->|"Saga Events"| MQ[["📬 Kafka / Event Bus"]]
    MQ -->|"Async Step / Rollback"| Inv["📦 Inventory Svc"]
```

<div class="concept-grid">

<ConceptCard title="1. Circuit Breaker" icon="🔌" difficulty="beginner" :tags="['fail-fast', 'resilience']">
Trips <code>OPEN</code> when failures cross a threshold so callers fail fast (or use a fallback) instead of piling onto a dead service.
</ConceptCard>

<ConceptCard title="2. Saga Pattern" icon="🔄" difficulty="intermediate" :tags="['distributed-tx', 'rollback']">
Executes multi-service workflows as local transactions; runs reverse compensating actions when a step fails.
</ConceptCard>

<ConceptCard title="3. Retry + Backoff Jitter" icon="⏳" difficulty="beginner" :tags="['transient-errors', 'idempotency']">
Retries temporary network blips with exponentially growing random delays so recovering servers aren't hit by a retry storm.
</ConceptCard>

<ConceptCard title="4. Sidecar Pattern" icon="🛸" difficulty="beginner" :tags="['service-mesh', 'envoy']">
Runs logging, metrics, mTLS encryption, and proxy routing in a companion container next to your main app without touching business code.
</ConceptCard>

<ConceptCard title="5. CQRS" icon="🔀" difficulty="intermediate" :tags="['read-write-split', 'projections']">
Separates the normalized write model from denormalized, cache-friendly read views so 100:1 read workloads scale independently.
</ConceptCard>

<ConceptCard title="6. Bulkhead Pattern" icon="🚢" difficulty="beginner" :tags="['isolation', 'pools']">
Partitions threads, sockets, and workers per dependency so one slow endpoint cannot starve healthy critical APIs like Checkout.
</ConceptCard>

</div>

### Why Cascading Availability Demands Isolation

When a single synchronous API calls 5 downstream microservices sequentially, total system availability drops multiplicatively:

<MathFormula
  latex="A_{\text{chain}} = \prod_{i=1}^{n} A_i \qquad \text{Example: } (0.99)^5 \approx 95.1\%\ \text{(~1.5 days downtime/month!)}"
  tooltip="Even if every service individually promises 99% uptime, chaining 5 synchronous calls drops end-to-end availability to 95.1%. Circuit Breakers, Bulkheads, and Async Sagas break that dependency chain!"
  display
/>

---

## 1. Circuit Breaker Pattern

**Goal:** Prevent a slow or crashed downstream service from exhausting caller threads and taking down the entire platform.

### 🔌 How the State Machine Works

1. **CLOSED:** Normal traffic flows through while a sliding window counts failures.
2. **OPEN:** Once failures cross `threshold`, the breaker trips `OPEN` and **fails fast in `<1 ms`** (returning cached data or a friendly fallback) without calling the broken dependency.
3. **HALF_OPEN:** After `resetTimeoutMs`, a limited probe request tests whether the dependency has recovered. Success closes the circuit; failure re-opens it.

```mermaid
stateDiagram-v2
    [*] --> Closed: Initial State
    Closed --> Open: Failures >= Threshold
    Open --> HalfOpen: Cooldown Timeout Elapsed
    HalfOpen --> Open: Probe Request Fails
    HalfOpen --> Closed: Probe Request Succeeds

    Closed : CLOSED (Normal Traffic)
    Open : OPEN (Fail Fast / Fallback)
    HalfOpen : HALF-OPEN (Test Recovery Probe)
```

### 💻 JavaScript Example: `CircuitBreaker`

```javascript
// circuit-breaker.mjs — CLOSED / OPEN / HALF_OPEN state machine
export class CircuitBreaker {
  constructor(service, { threshold = 3, resetTimeoutMs = 5000 } = {}) {
    this.service = service;
    this.threshold = threshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.failures = 0;
    this.state = "CLOSED";
    this.openedAt = 0;
  }

  async call(args) {
    if (this.state === "OPEN") {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = "HALF_OPEN";
      } else {
        throw new Error("Circuit is OPEN (failing fast)");
      }
    }

    try {
      const result = await this.service(args);
      this.failures = 0;
      this.state = "CLOSED";
      return result;
    } catch (err) {
      this.failures++;
      if (this.state === "HALF_OPEN" || this.failures >= this.threshold) {
        this.state = "OPEN";
        this.openedAt = Date.now();
      }
      throw err;
    }
  }
}
```

- **Interview & Production Use Case:** When the **Recommendations Service** on Netflix or Amazon times out during peak traffic, an open Circuit Breaker lets the homepage return cached trending movies in `1 ms` instead of blocking every browser tab for 30 seconds. _(Deep dive: [Circuit Breakers](../09-design-patterns/circuit-breakers.md))_

---

## 2. Saga Pattern (Distributed Transactions)

**Goal:** Coordinate multi-step business workflows across separate microservice databases without slow, blocking **2-Phase Commit (2PC)** locks.

### 🔄 Orchestration & Reverse Compensation

Each service commits its own local ACID transaction and emits completion or failure. If **Step 3 (Shipping)** fails after **Step 1 (Order)** and **Step 2 (Payment)** already succeeded, the Saga executes **compensating transactions in reverse order** (`Refund Payment → Cancel Order`).

```mermaid
sequenceDiagram
    autonumber
    participant O as "🧭 Saga Orchestrator"
    participant OS as "📝 Order Svc"
    participant PS as "💳 Payment Svc"
    participant SS as "📦 Shipping Svc"

    O->>OS: 1. CreateOrder (status = PENDING)
    OS-->>O: Order #42 Created
    O->>PS: 2. ChargeCard ($120)
    PS-->>O: Charge #pay_99 Succeeded
    O->>SS: 3. BookShipment (Order #42)
    SS-->>O: ❌ Failed (Carrier API Unavailable)

    Note over O,SS: Reverse Compensating Rollback
    O->>PS: 4. Compensate -> Refund (#pay_99)
    O->>OS: 5. Compensate -> Cancel Order (#42)
```

<TradeOffTable
  left-title="Orchestration (Central Coordinator)"
  left-tagline="Explicit workflow engine directs every step"
  right-title="Choreography (Event-Driven Pub/Sub)"
  right-tagline="Services react independently to domain events"
  :rows="[
    {
      label: 'Visibility & Debugging',
      left: 'Crystal clear — entire multi-step workflow lives in one orchestrator',
      right: 'Harder — logic is scattered across 5+ topic subscribers',
      why: 'In complex 6-step checkout or travel-booking flows, centralized orchestration makes rollback tracking dramatically easier.'
    },
    {
      label: 'Service Coupling',
      left: 'Orchestrator knows all participant endpoints/commands',
      right: 'Zero central bottleneck — services only know event schemas',
      why: 'Choreography shines for simple 2–3 service pipelines; Orchestration wins once workflows branch or require strict undo ordering.'
    }
  ]"
/>

### 💻 JavaScript Example: `createOrderSaga`

```javascript
// order-saga.mjs — Orchestrated Saga with reverse compensating rollback
export async function createOrderSaga(orderData, services) {
  const ctx = { orderData };
  const steps = [
    {
      name: "CreateOrder",
      action: async () => {
        ctx.orderId = await services.order.create(orderData);
      },
      undo: async () => {
        await services.order.cancel(ctx.orderId);
      },
    },
    {
      name: "ChargePayment",
      action: async () => {
        ctx.chargeId = await services.payment.charge(orderData.amount);
      },
      undo: async () => {
        await services.payment.refund(ctx.chargeId);
      },
    },
    {
      name: "BookShipment",
      action: async () => {
        ctx.shipmentId = await services.shipping.book(ctx.orderId);
      },
      undo: async () => {
        await services.shipping.cancel(ctx.shipmentId);
      },
    },
  ];

  const completed = [];
  for (const step of steps) {
    try {
      await step.action();
      completed.push(step);
    } catch (err) {
      for (const done of [...completed].reverse()) {
        await done.undo();
      }
      return {
        status: "ROLLED_BACK",
        failedAt: step.name,
        reason: err.message,
      };
    }
  }
  return { status: "COMPLETED", orderId: ctx.orderId };
}
```

### Try It Live: Event-Driven Queues, Retries & DLQ Simulator

Many Sagas run asynchronously over message brokers like **Kafka**. Produce normal and poison-pill (`PaymentFail`) messages below to watch consumer groups process partitions and quarantine repeated failures to a **Dead Letter Queue (DLQ)**:

<ClientOnly>
  <MQ />
</ClientOnly>

> **Interview & Production Use Case:** Booking an international flight + hotel + rental car on Expedia/Booking.com, or e-commerce checkouts where Payment, Inventory, and Shipping own separate databases. _(Deep dive: [Saga Pattern](../09-design-patterns/saga-pattern.md))_

---

## 3. Retry Pattern with Exponential Backoff & Jitter

**Goal:** Recover cleanly from momentary network blips or pod restarts _without_ hammering a struggling service with synchronized waves of retries (**Retry Storms**).

### ⏳ Why Jitter Is Mandatory

Pure exponential backoff (`100 ms → 200 ms → 400 ms`) causes 10,000 failed clients to wake up at the **exact same millisecond**! Adding **Full Jitter** spreads retries randomly across the backoff window:

<MathFormula
  latex="d_k = \text{random}\!\Big(0,\ \min\big(d_{\max},\ d_0 \cdot 2^k\big)\Big)"
  tooltip="Full jitter chooses a uniform random delay between 0 and the capped exponential ceiling, smoothing traffic spikes as a failing dependency recovers."
  display
/>

```mermaid
sequenceDiagram
    autonumber
    participant App as "⚙️ API Caller"
    participant DB as "🗄️ Downstream Service"

    App->>DB: Attempt 1 (+ Idempotency-Key: req-99)
    DB-->>App: 503 Temporarily Overloaded
    Note over App: Wait random jitter in [0, 100ms]
    App->>DB: Attempt 2 (+ Idempotency-Key: req-99)
    DB-->>App: 503 Temporarily Overloaded
    Note over App: Wait random jitter in [0, 200ms]
    App->>DB: Attempt 3 (+ Idempotency-Key: req-99)
    DB-->>App: 200 OK ✅ (Duplicate charge prevented!)
```

<TradeOffTable
  left-title="Retry + Backoff Jitter"
  left-tagline="Handles brief 100 ms–2 s hiccups"
  right-title="Circuit Breaker"
  right-tagline="Handles sustained 30 s+ outages"
  :rows="[
    {
      label: 'When It Helps',
      left: 'Isolated packet loss, pod rotation, brief lock contention',
      right: 'Downstream DB crashed or saturated for minutes',
      why: 'Retrying a dead database only multiplies traffic 3x; a Circuit Breaker stops wasting sockets until cooldown expires.'
    },
    {
      label: 'Safety Requirement',
      left: 'Must only retry idempotent ops (or pass Idempotency-Key)',
      right: 'Requires graceful fallback or cached degraded response',
      why: 'Never blindly retry a non-idempotent POST /charge without an Idempotency-Key or you will double-charge customers!'
    }
  ]"
/>

### 💻 JavaScript Example: `retryWithJitter`

```javascript
// retry-backoff.mjs — Bounded retries with full jitter & non-retryable guard
export async function retryWithJitter(
  fn,
  { maxRetries = 3, baseDelayMs = 100, maxDelayMs = 2000 } = {}
) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      // Never retry permanent 4xx validation errors
      if (err.retryable === false || attempt === maxRetries) throw err;

      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const delayMs = Math.floor(Math.random() * ceiling);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
```

- **Interview & Production Use Case:** Calling third-party webhooks (Stripe, Twilio) or cloud object storage (`S3`) during brief `503 SlowDown` throttling windows. _(Deep dive: [Exponential Backoff](../09-design-patterns/exponential-backoff.md) · [Idempotency Keys](../09-design-patterns/idempotency-keys.md))_

---

## 4. Sidecar Pattern (Service Mesh & Cross-Cutting Offload)

**Goal:** Attach cross-cutting infrastructure capabilities (**mTLS encryption, structured logging, Prometheus metrics, distributed tracing, traffic routing**) to any service _without modifying its application code_.

```mermaid
flowchart LR
    subgraph Pod["📦 Kubernetes Pod / Host"]
        App["⚙️ Legacy App Container<br/>(Pure Business Logic)"] <-->|"Localhost IPC"| Sidecar["🛸 Sidecar Proxy<br/>(Envoy / Fluent Bit)"]
    end
    Sidecar -->|"Logs"| Logs[("🔍 Elasticsearch")]
    Sidecar -->|"Metrics"| Prom[("📊 Prometheus")]
    Sidecar <-->|"mTLS Traffic"| Mesh(("🌐 Service Mesh"))
```

### 💻 JavaScript Concept: Decoupled Sidecar Proxy (`sidecar-proxy.mjs`)

Notice how the business container stays untouched while the companion proxy injects distributed `X-Request-Id` headers, records latency metrics, and handles logging:

```javascript
// sidecar-proxy.mjs — Companion proxy offloading observability & headers
import http from "node:http";
import crypto from "node:crypto";

const APP_TARGET = "http://127.0.0.1:8080";

http
  .createServer(async (req, res) => {
    const start = performance.now();
    const traceId = req.headers["x-request-id"] || crypto.randomUUID();

    try {
      const upstream = await fetch(`${APP_TARGET}${req.url}`, {
        method: req.method,
        headers: { ...req.headers, "x-request-id": traceId },
        signal: AbortSignal.timeout(3000),
      });
      const body = await upstream.text();
      const durationMs = Math.round(performance.now() - start);
      console.log(
        JSON.stringify({
          traceId,
          path: req.url,
          status: upstream.status,
          durationMs,
        })
      );
      res.writeHead(upstream.status, { "x-request-id": traceId }).end(body);
    } catch (err) {
      res.writeHead(502).end(JSON.stringify({ error: "Upstream unavailable" }));
    }
  })
  .listen(9000);
```

- **Interview & Production Use Case:** Adding **zero-trust mTLS**, **canary traffic splitting**, and **OpenTelemetry tracing** uniformly across polyglot microservices (Node.js, Go, Python, Java) via **Istio / Envoy** sidecars.

---

## 5. CQRS (Command Query Responsibility Segregation)

**Goal:** Separate the **Write Model (Commands)** from the **Read Model (Queries)** so write correctness and massive read scale never fight over the same table structure.

```mermaid
flowchart TD
    Client["📱 Client"] -->|"POST /orders (Command)"| WriteSvc["✍️ Command Service"]
    Client -->|"GET /orders/history (Query)"| ReadSvc["📖 Query Service"]

    WriteSvc -->|"Normalized ACID Write"| WriteDB[("🏛️ Write DB (PostgreSQL)")]
    WriteDB -.->|"Async CDC / Kafka Event"| ReadDB[("⚡ Read Store (Redis / Elasticsearch)")]
    ReadSvc -->|"Fast Pre-Joined Read"| ReadDB
```

<TradeOffTable
  left-title="Single CRUD Model"
  left-tagline="Same SQL schema serves reads & writes"
  right-title="CQRS (Split Models)"
  right-tagline="Normalized writes + denormalized read views"
  :rows="[
    {
      label: 'Operational Complexity',
      left: 'Simple — immediate read-your-own-writes consistency',
      right: 'Higher — requires async event sync and eventual consistency handling',
      why: 'Only adopt CQRS when heavy reporting, full-text search, or multi-table JOINs bottleneck your transactional write DB.'
    },
    {
      label: 'Read Latency at Scale',
      left: 'Slows down as complex JOINs and indexes grow',
      right: 'Sub-10 ms — reads hit pre-computed, flat JSON projections',
      why: 'Each view (mobile feed, admin dashboard, search bar) gets an index tailored exactly to its query shape.'
    }
  ]"
/>

### 💻 JavaScript Example: `OrderCQRS` Projection Store

```javascript
// cqrs-orders.mjs — Transactional write store + denormalized fast read view
export class OrderCQRS {
  constructor() {
    this.writeStore = new Map();
    this.readIndex = new Map(); // Pre-joined customer view
  }

  // Command: validates & stores authoritative record, then updates projection
  placeOrder({ orderId, userId, userName, items, total }) {
    const record = {
      orderId,
      userId,
      items,
      total,
      status: "PAID",
      createdAt: Date.now(),
    };
    this.writeStore.set(orderId, record);

    const userFeed = this.readIndex.get(userId) || [];
    userFeed.unshift({
      orderId,
      customer: userName,
      itemCount: items.length,
      total,
      status: "PAID",
    });
    this.readIndex.set(userId, userFeed);
    return record;
  }

  // Query: O(1) lookup with zero runtime JOINs
  getOrderHistory(userId) {
    return this.readIndex.get(userId) || [];
  }
}
```

- **Interview & Production Use Case:** E-commerce order dashboards (**PostgreSQL** for checkout transactions, **Elasticsearch + Redis** for instant full-text search and order history) and social media feeds. _(Deep dive: [Event Sourcing](../09-design-patterns/event-sourcing.md))_

---

## 6. Bulkhead Pattern (Resource Isolation)

**Goal:** Partition concurrency pools (threads, DB connections, worker queues, containers) per critical capability so one degraded feature cannot sink the whole application — just like watertight compartments in a ship's hull.

```mermaid
flowchart LR
    LB["⚖️ Load Balancer"] -->|"Max 20 concurrent"| PoolA["🔍 Bulkhead A: Search Pool<br/>(Saturated by slow query ⚠️)"]
    LB -->|"Max 30 concurrent"| PoolB["💳 Bulkhead B: Payment Pool<br/>(Healthy & Responsive ✅)"]
```

### 💻 JavaScript Example: `BulkheadPool` Concurrency Guard

```javascript
// bulkhead.mjs — Isolated per-dependency concurrency caps
export class BulkheadPool {
  constructor(name, maxConcurrent = 10) {
    this.name = name;
    this.maxConcurrent = maxConcurrent;
    this.inFlight = 0;
  }

  async run(taskFn) {
    if (this.inFlight >= this.maxConcurrent) {
      throw new Error(
        `Bulkhead [${this.name}] saturated (${this.maxConcurrent} active)`
      );
    }
    this.inFlight++;
    try {
      return await taskFn();
    } finally {
      this.inFlight--;
    }
  }
}
```

- **Interview & Production Use Case:** Ensuring a slow **PDF Export** or **Analytics Search** endpoint never consumes all Node.js connections or `pg.Pool` slots needed by **Login** and **Checkout**.

---

## 7. Interactive Sandbox, Real-World Use Cases & Knowledge Check

### 7.1 Interactive JavaScript Sandbox: 4 Patterns in One Lab

Click **Run Code** to watch a **Circuit Breaker** trip and recover, inspect **Exponential Backoff + Jitter** timings, watch a **Bulkhead** reject excess Search load while protecting Payments, and trace a **Saga** rolling back failed Checkout steps automatically:

<CodePlayground
  title="System Design Patterns Interactive Lab"
  description="Execute Circuit Breaker, Backoff Jitter, Bulkhead Isolation, and Saga Reverse Compensation directly in your browser."
  :code="patternsPlaygroundCode"
  editorHeight="380px"
/>

### 7.2 Real-World Use Cases Matrix

| Real-World Problem                         | Patterns Applied                          | How They Work Together                                                                                                        |
| :----------------------------------------- | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **E-Commerce Checkout (Amazon / Shopify)** | **Saga + Idempotency + Retry + Bulkhead** | Bulkhead isolates Checkout pool; Retry + Idempotency-Key handles transient bank blips; Saga refunds Payment if Shipping fails |
| **Streaming Homepage (Netflix / YouTube)** | **Circuit Breaker + Bulkhead + Fallback** | If personalized ML recommender lags, Circuit Breaker trips `OPEN` and serves cached trending catalog in `<2 ms`               |
| **High-Read Order & Search UI (Airbnb)**   | **CQRS + Async Queue Projection**         | Booking writes commit to ACID PostgreSQL; Kafka/CDC asynchronously updates Elasticsearch for fast map & filter searches       |
| **Zero-Trust Microservice Fleet (Uber)**   | **Sidecar Proxy (Envoy) + mTLS**          | Companion proxy handles TLS rotation, tracing headers, and metrics identically across Go, Java, and Node services             |

### 7.3 Knowledge Check

<Quiz
  quiz-id="01-foundations-sd-patterns"
  title="System Design Interview Patterns Knowledge Check"
  description="Test your ability to choose and combine Circuit Breakers, Sagas, Retries, Sidecars, CQRS, and Bulkheads."
  :questions="[
    {
      id: 'sdp-1',
      question: 'A downstream recommendation microservice has been timing out for 2 minutes. Which pattern immediately fails fast and returns a cached fallback instead of exhausting caller sockets?',
      options: [
        'CQRS',
        'Circuit Breaker (tripped OPEN)',
        'Sidecar Logging',
        'Pure Exponential Backoff with 10 retries'
      ],
      answer: 1,
      hint: 'Look for the state machine that stops sending traffic after consecutive failures exceed a threshold.',
      explanation: 'A Circuit Breaker transitions from CLOSED to OPEN when failures exceed the threshold, failing fast or returning fallbacks while giving the downstream service breathing room to recover.'
    },
    {
      id: 'sdp-2',
      question: 'In a Checkout Saga (1. CreateOrder -> 2. ChargeCard -> 3. BookShipment), Step 3 fails. What must the Saga do?',
      options: [
        'Leave the customer charged and retry Step 3 next week',
        'Use a global 2-Phase Commit lock across external shipping APIs',
        'Execute compensating transactions in reverse order (Refund Card -> Cancel Order)',
        'Delete the entire database shard'
      ],
      answer: 2,
      hint: 'Sagas undo completed local transactions in reverse.',
      explanation: 'Sagas maintain eventual consistency across microservices by running reverse compensating transactions for all previously completed steps.'
    },
    {
      id: 'sdp-3',
      question: 'Why do production retry strategies combine Exponential Backoff with Random Jitter?',
      options: [
        'To encrypt payloads with TLS',
        'To prevent thousands of failed clients from retrying at the exact same millisecond (retry storm)',
        'To skip database indexes',
        'To convert synchronous REST into GraphQL'
      ],
      answer: 1,
      hint: 'What happens if 5,000 clients all wait exactly 200 ms and fire again together?',
      explanation: 'Without jitter, synchronized clients create repeated thundering-herd spikes at 100 ms, 200 ms, and 400 ms; random jitter spreads load smoothly.'
    },
    {
      id: 'sdp-4',
      question: 'Which benefits do Bulkheads and Sidecars provide in microservice architectures? (Select all that apply)',
      type: 'multiple',
      options: [
        'Bulkheads isolate thread/connection pools so one slow API cannot starve critical endpoints',
        'Sidecars offload mTLS, tracing, and logging without rewriting legacy service code',
        'CQRS optimizes normalized write stores separately from denormalized read stores',
        'Bulkheads guarantee zero network partitions globally'
      ],
      answer: [0, 1, 2],
      hint: 'Three statements accurately describe Bulkhead, Sidecar, and CQRS.',
      explanation: 'Bulkheads prevent resource starvation, Sidecars offload cross-cutting infra, and CQRS decouples read/write models. No pattern can prevent physical network partitions.'
    },
    {
      id: 'sdp-5',
      question: 'Retrying a non-idempotent POST /payments request without an Idempotency-Key can accidentally double-charge a user if the first response timed out after succeeding on the server.',
      type: 'boolean',
      answer: true,
      hint: 'Did the payment fail, or did only the network acknowledgment drop on the way back?',
      explanation: 'True! Always pair retries on state-mutating operations with Idempotency-Key tokens so the server safely deduplicates repeated attempts.'
    }
  ]"
/>

### Mastery Checklist

- [ ] I can explain the `CLOSED → OPEN → HALF_OPEN` lifecycle of a **Circuit Breaker**.
- [ ] I can trace a **Saga** forward and design reverse **compensating transactions** instead of blocking 2PC locks.
- [ ] I know why **Exponential Backoff + Jitter** needs **Idempotency Keys** on mutations.
- [ ] I know when to apply **Sidecar Proxies**, **CQRS** read projections, and **Bulkhead** resource isolation.

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/circuit-breakers',
      title: 'Circuit Breakers Deep Dive',
      icon: '🔌',
      description: 'Sliding failure windows, half-open probes, and graceful fallbacks.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern Deep Dive',
      icon: '🔄',
      description: 'Choreography vs. Orchestration and idempotent compensating actions.'
    },
    {
      slug: '09-design-patterns/exponential-backoff',
      title: 'Exponential Backoff & Jitter',
      icon: '⏳',
      description: 'Full jitter, decorrelated jitter, and preventing retry storms.'
    },
    {
      slug: '06-microservices/distributed-systems',
      title: 'Distributed Systems Guide',
      icon: '🌐',
      description: 'CAP/PACELC, Raft consensus, consistent hashing, and distributed tracing.'
    },
    {
      slug: '01-foundations/fault-tolerance-crashes',
      title: 'Fault Tolerance & Crashes',
      icon: '💥',
      description: 'Detecting server crashes and keeping systems alive under failure.'
    }
  ]"
/>

---

⬅️ **Previous:** [GoF Design Patterns](design-patterns.md) · ➡️ **Next:** [Level 9 — Design Patterns Overview](../09-design-patterns/README.md)
