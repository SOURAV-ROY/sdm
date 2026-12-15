---
title: Design Patterns in System Design
related:
  - design-patterns/system-design-connection
  - design-patterns/circuit-breakers
  - design-patterns/saga-pattern
  - design-patterns/event-sourcing
  - foundations/design-patterns
  - databases/database-sharding
---

<script setup>
const indexPipelineCode = `// End-to-End Composition: GoF (Strategy + Decorator) + Distributed (Outbox + Sharding)
// 1. GoF Strategy: Region-specific fee calculation
const PricingStrategies = {
  US: (amount) => +(amount * 0.029 + 0.30).toFixed(2),
  EU: (amount) => +(amount * 0.015 + 0.25).toFixed(2),
};

// 2. GoF Decorator: Wraps processor with telemetry & audit tracing
function withAuditDecorator(name, fn) {
  return (payload) => {
    const res = fn(payload);
    log("[Decorator:" + name + "] tenant=" + payload.tenantId + " region=" + payload.region + " fee=$" + res.fee);
    return res;
  };
}

// 3. Distributed Sharding: Deterministic partition routing for ordered delivery
function partitionForKey(key, partitionCount = 3) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash % partitionCount;
}

// 4. Distributed Transactional Outbox: Atomic DB commit + Kafka partition relay
const dbTables = { orders: [], outbox: [] };
const kafkaPartitions = { 0: [], 1: [], 2: [] };

const chargePipeline = withAuditDecorator("CheckoutFee", ({ region, amount }) => {
  const strategy = PricingStrategies[region] || PricingStrategies.US;
  const fee = strategy(amount);
  return { fee, net: +(amount - fee).toFixed(2) };
});

function createOrderAtomic(req) {
  const pricing = chargePipeline(req);
  const order = { id: "ord_" + (dbTables.orders.length + 1), ...req, ...pricing };
  const event = { eventId: "evt_" + order.id, type: "OrderCreated", partitionKey: req.tenantId, published: false };
  dbTables.orders.push(order);
  dbTables.outbox.push(event);
  log("[DB Commit] Saved " + order.id + " + Outbox " + event.eventId + " atomically");
}

function runOutboxRelay() {
  for (const evt of dbTables.outbox) {
    if (!evt.published) {
      const p = partitionForKey(evt.partitionKey, 3);
      kafkaPartitions[p].push(evt);
      evt.published = true;
      log("[Outbox Relay] Routed " + evt.eventId + " (key=" + evt.partitionKey + ") -> Partition " + p);
    }
  }
}

createOrderAtomic({ tenantId: "tenant-1", region: "US", amount: 100 });
createOrderAtomic({ tenantId: "tenant-2", region: "EU", amount: 100 });
createOrderAtomic({ tenantId: "tenant-3", region: "US", amount: 250 });
createOrderAtomic({ tenantId: "tenant-1", region: "US", amount: 75 });
runOutboxRelay();
log("Partition counts:", JSON.stringify({
  p0: kafkaPartitions[0].length,
  p1: kafkaPartitions[1].length,
  p2: kafkaPartitions[2].length,
}));`;
</script>

# Design Patterns in System Design — Complete Reference Guide

<DifficultyBadge level="advanced" />

Software architecture runs on two interlocking toolkits: **Gang of Four (GoF) OOP patterns** that structure maintainable code inside a single service, and **Distributed System Design patterns** that protect availability, data integrity, and latency when calls cross unreliable networks.

This complete reference pairs **working modern ESM JavaScript**, **Mermaid architecture diagrams**, and **direct micro-to-macro mappings** so you know exactly _which_ pattern solves _which_ production bottleneck.

<div class="concept-grid">
<ConceptCard
  title="GoF Creational"
  icon="🏗️"
  difficulty="intermediate"
  :tags="['Singleton', 'Factory', 'Builder', 'Prototype']"
>
Control how objects, clients, connection pools, and immutable state snapshots are instantiated cleanly.
</ConceptCard>
<ConceptCard
  title="GoF Structural"
  icon="🔌"
  difficulty="intermediate"
  :tags="['Adapter', 'Decorator', 'Facade', 'Proxy', 'Composite']"
>
Wrap legacy systems, layer auth/caching middleware, and compose unified BFF API facades.
</ConceptCard>
<ConceptCard
  title="GoF Behavioral"
  icon="🎛️"
  difficulty="intermediate"
  :tags="['Observer', 'Strategy', 'State', 'Chain']"
>
Route requests dynamically, enforce legal order transitions, and decouple state publishers cleanly.
</ConceptCard>
<ConceptCard
  title="Distributed Scale Patterns"
  icon="🌐"
  difficulty="advanced"
  :tags="['CQRS', 'Bulkhead', 'Outbox', 'Sidecar', 'Sharding']"
>
Eliminate dual-write bugs, isolate thread pools, partition terabyte datasets, and coordinate cluster leaders.
</ConceptCard>
</div>

---

## 1. GoF Creational Patterns

### 1.1 Singleton Pattern

Ensure only **one shared instance** exists per process—ideal for database connection pools or configuration registries. In distributed fleets, a local Singleton only lives per container; share cluster-wide state externally via **Redis, etcd, or ZooKeeper**.

```javascript
// Shared per-process Connection Pool Singleton
class DatabasePool {
  static #instance = null;

  constructor(connectionUrl) {
    if (DatabasePool.#instance) return DatabasePool.#instance;
    this.connectionUrl = connectionUrl;
    this.activeSockets = 0;
    DatabasePool.#instance = this;
  }

  static getInstance(url = "postgres://prod:5432/app") {
    return DatabasePool.#instance ?? new DatabasePool(url);
  }
}

const poolA = DatabasePool.getInstance();
const poolB = DatabasePool.getInstance();
console.log(poolA === poolB); // true — identical pool across all imports
```

### 1.2 Factory Method & Abstract Factory

Decouple instantiation logic from callers so your app switches **S3 vs. GCS blob stores** or **Stripe vs. Adyen** gateways via environment configuration alone.

```javascript
export function createStorageAdapter(provider = process.env.CLOUD_PROVIDER) {
  const drivers = {
    aws: () => ({ upload: (key) => `Uploaded ${key} -> s3://bucket` }),
    gcp: () => ({ upload: (key) => `Uploaded ${key} -> gs://bucket` }),
  };
  const factory = drivers[provider] ?? drivers.aws;
  return factory();
}
```

### 1.3 Builder Pattern

Construct complex immutable payloads (SQL queries, HTTP client configs, Kubernetes manifests) step-by-step instead of brittle 10-argument constructors.

```javascript
export class QueryBuilder {
  #table = "";
  #filters = [];
  #limit = 50;

  from(table) {
    this.#table = table;
    return this;
  }
  where(clause) {
    this.#filters.push(clause);
    return this;
  }
  limit(n) {
    this.#limit = n;
    return this;
  }

  build() {
    const whereSql = this.#filters.length
      ? ` WHERE ${this.#filters.join(" AND ")}`
      : "";
    return `SELECT * FROM ${this.#table}${whereSql} LIMIT ${this.#limit}`;
  }
}
```

### 1.4 Prototype Pattern

Clone expensive initialized baselines (`structuredClone`)—exactly how **Container Images, VM Snapshots, and Event Sourcing Snapshots** spin up new instances in milliseconds.

---

## 2. GoF Structural Patterns

### 2.1 Adapter (Anti-Corruption Layer)

Translate incompatible third-party or legacy mainframe contracts into clean modern domain interfaces (**Strangler Fig migrations**).

```javascript
// Adapts legacy SOAP/XML carrier tracking responses into unified JSON
export class LegacyCarrierAdapter {
  constructor(soapClient) {
    this.soapClient = soapClient;
  }

  async getStatus(trackingId) {
    const rawXml = await this.soapClient.fetchXmlStatus(trackingId);
    const inTransit = rawXml.includes("<STATE>SHIPPED</STATE>");
    return { trackingId, status: inTransit ? "IN_TRANSIT" : "PENDING" };
  }
}
```

### 2.2 Decorator & Chain of Responsibility

Layer **retries, telemetry, auth checks, and rate limiting** without modifying core business handlers—mirrored at the cluster level by **Express/Fastify middleware** and **Envoy Sidecars**.

```javascript
export const withTiming =
  (label, fn) =>
  async (...args) => {
    const start = performance.now();
    try {
      return await fn(...args);
    } finally {
      const elapsed = (performance.now() - start).toFixed(1);
      console.log(`[Metric] ${label} finished in ${elapsed}ms`);
    }
  };
```

### 2.3 Facade (Backend-for-Frontend / API Gateway)

Hide 5 noisy microservice calls behind one streamlined endpoint tailored for mobile bandwidth:

```mermaid
flowchart LR
    Mobile["Mobile Client<br/>(1 HTTP Call)"] --> BFF["API Gateway / Facade"]
    BFF --> User["Users Service"]
    BFF --> Orders["Orders Service"]
    BFF --> Recs["Recommendations Service"]

    style BFF fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
```

### 2.4 Proxy (Caching, Auth, Rate Limiting Edge)

Stand in front of real servers to serve **CDN cached hits**, terminate **TLS**, or enforce **Token Bucket quotas** before upstream apps wake up.

### 2.5 Composite

Treat individual leaves and nested containers uniformly via identical interfaces—found across **IAM Permission Trees, File Systems, and Kubernetes Namespace hierarchies**.

---

### 2.6 GoF Behavioral Patterns

| Pattern                     | Core Mechanism                                       | System Design Counterpart                              |
| :-------------------------- | :--------------------------------------------------- | :----------------------------------------------------- |
| **Observer**                | Notify N registered listeners on state change        | **Kafka / SNS Pub/Sub Event Bus**                      |
| **Strategy**                | Swap algorithms at runtime cleanly                   | **Canary Load Balancing / Payment Acquirer Router**    |
| **State**                   | Enforce legal transitions (`NEW -> PAID -> SHIPPED`) | **Temporal / Saga Orchestrator State Machine**         |
| **Chain of Responsibility** | Pass request down sequential filter pipeline         | **API Gateway Auth -> RateLimit -> WAF Chain**         |
| **Template Method**         | Fixed skeleton workflow with overridable hooks       | **Base ETL Pipeline (`extract -> transform -> load`)** |
| **Command**                 | Encapsulate action + inputs as queueable payload     | **Async Background Job Queue (`BullMQ`, Celery)**      |
| **Mediator**                | Central hub coordinating N components                | **Kubernetes Control Plane / Saga Orchestrator**       |

---

## 3. Essential Distributed System Design Patterns

### 3.1 CQRS (Command Query Responsibility Segregation)

Separate **Write (Command) Models**—normalized for strict ACID consistency—from **Read (Query) Models**—denormalized materialized views optimized for sub-millisecond reads in **Elasticsearch** or **Redis**.

```mermaid
flowchart LR
    WriteReq["POST /orders<br/>(Command)"] --> WriteDB[("PostgreSQL<br/>Normalized Writes")]
    WriteDB -->|"CDC / Domain Events"| Projector["Async Projector"]
    Projector --> ReadDB[("Elasticsearch / Redis<br/>Pre-Joined Fast Views")]
    ReadReq["GET /dashboard<br/>(Query)"] --> ReadDB

    style WriteDB fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    style ReadDB fill:#dcfce7,stroke:#16a34a,color:#14532d
```

### 3.2 Bulkhead Pattern

Just as watertight compartments stop one hull breach from sinking an entire ship, **Bulkheads** assign strict, separate connection/concurrency pools per downstream dependency so slow video transcoding cannot starve checkout logins.

```javascript
// Simple Concurrency-Bounded Bulkhead Semaphore
export class BulkheadPool {
  constructor(name, maxConcurrent = 10) {
    this.name = name;
    this.maxConcurrent = maxConcurrent;
    this.active = 0;
  }

  async run(task) {
    if (this.active >= this.maxConcurrent) {
      throw new Error(
        `Bulkhead [${this.name}] saturated (max=${this.maxConcurrent})`
      );
    }
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
    }
  }
}
```

### 3.3 Transactional Outbox Pattern

Eliminate the **Dual-Write Bug**: if you `INSERT INTO orders` and then crash 5ms _before_ calling `kafka.publish()`, downstream billing never learns the order exists! Instead, write the business entity and an `outbox` event row inside the **exact same SQL database transaction**, then let an async relay (or Debezium CDC) stream committed rows to Kafka safely.

```mermaid
flowchart LR
    Svc["Order Service"] -->|"Single ACID BEGIN..COMMIT"| DB[("SQL DB<br/>1. INSERT Orders<br/>2. INSERT Outbox")]
    DB -->|"Tail Log / CDC (Debezium)"| Relay["Outbox Relay"]
    Relay -->|"At-least-once"| Kafka(["Kafka Topic"])

    style DB fill:#dcfce7,stroke:#16a34a,color:#14532d
```

### 3.4 Sidecar Pattern

Attach a helper container inside the exact same pod as your app to handle log shipping, TLS certificates, or Envoy service-mesh routing uniformly across languages.

### 3.5 Ambassador Pattern

Attach an outbound helper proxy sitting beside an app that offloads service discovery, connection pooling, and retries when talking to external third-party APIs.

### 3.6 Sharding

Split massive tables or queues horizontally across $N$ independent nodes by hashing a **Partition Key** (`tenant_id` or `user_id`) so reads/writes scale linearly without single-machine hardware ceilings. Explore key-to-shard mapping interactively below:

<ClientOnly><Sharding /></ClientOnly>

### 3.7 Leader Election

Distributed cron jobs, partition leaders, and metadata coordinators elect **one active Leader** using **leases + monotonic Fencing Tokens** (`etcd`, `Raft`, `ZooKeeper`) so partitioned "zombie leaders" cannot overwrite newer writes.

---

## 4. Interactive Code Lab: Micro-to-Macro Pattern Pipeline

Click **Run** below to watch four patterns cooperate in one checkout workflow: **Strategy** selects US/EU fee formulas, **Decorator** instruments telemetry, **Transactional Outbox** commits Orders + Events together, and **Consistent Sharding** pins `"tenant-1"`, `"tenant-2"`, `"tenant-3"` cleanly across Partitions `0`, `1`, and `2`:

<CodePlayground
  title="Interactive Lab: Strategy + Decorator + Transactional Outbox + Sharding"
  description="Inspect how GoF code patterns compose directly into durable outbox commits and deterministic shard partitioning."
  :code="indexPipelineCode"
  editorHeight="450px"
/>

---

## 5. Architectural Trade-Offs

<TradeOffTable
  left-title="Unified CRUD + Synchronous Calls"
  left-tagline="Fastest velocity for small teams & low TPS"
  right-title="CQRS + Outbox + Bulkhead + Sharding"
  right-tagline="Required when scale, team count, or reliability spikes"
  :rows="[
    {
      label: 'Consistency vs latency',
      left: 'Immediate strong SQL consistency across single-DB joins',
      right: 'Eventual consistency (5ms-500ms projection lag) with massive horizontal read throughput',
      why: 'Adding an Outbox + Elasticsearch read tier decouples analytical dashboards from OLTP write locks.'
    },
    {
      label: 'Operational footprint',
      left: 'One database + one stateless app cluster',
      right: 'Requires CDC/relays, schema upcasting, bulkhead sizing, and shard rebalancing tooling',
      why: 'Always earn complexity through measured bottlenecks—avoid introducing CQRS or Sagas prematurely!'
    }
  ]"
/>

---

## 6. Pattern Selection Decision Flowchart

```mermaid
flowchart TD
    Q["What Is Your Bottleneck?"] -->|"Downstream service hangs or crashes"| R1["Circuit Breaker + Bulkhead + Jittered Backoff"]
    Q -->|"Duplicate charges on POST retry"| R2["Idempotency Keys (Redis SET NX + TTL)"]
    Q -->|"Need atomicity across microservices"| R3["Saga Pattern + Transactional Outbox"]
    Q -->|"Heavy read traffic / complex queries"| R4["CQRS Read Projections + Cache Proxy"]
    Q -->|"Need complete audit & time-travel"| R5["Event Sourcing + Snapshots"]
    Q -->|"Database exceeds single-node storage/IOPS"| R6["Consistent Sharding (Partition Key)"]

    style R1 fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    style R2 fill:#fef3c7,stroke:#d97706,color:#78350f
    style R3 fill:#dcfce7,stroke:#16a34a,color:#14532d
    style R4 fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
```

---

## 7. Real-World Production Combinations

| System                        | Active Pattern Stack                        | Why Each Piece Matters                                                                             |
| :---------------------------- | :------------------------------------------ | :------------------------------------------------------------------------------------------------- |
| **Shopify Flash Sales**       | Proxy/CDN + Bulkhead + Sharding + Outbox    | Bulkheads protect checkout from inventory bots; Outbox prevents lost orders during Kafka spikes    |
| **Slack / Discord Messaging** | Pub/Sub + Consistent Sharding + Sidecar     | Messages shard by `channel_id` so chat history stays ordered; Sidecars enforce pod-level telemetry |
| **Stripe Billing Platform**   | Strategy + Idempotency Key + Event Sourcing | Swaps global payment rails via Strategy while auditing every penny deterministically               |

---

## 8. Check Your Understanding

<Quiz
  quiz-id="09-design-patterns-reference"
  title="Complete Design Patterns Mastery Quiz"
  description="Test your ability to choose the right GoF or Distributed pattern for real engineering bottlenecks."
  :questions="[
    {
      question: 'Why does writing directly to Postgres AND publishing to Kafka in two separate network calls fail under crashes—and how do you fix it?',
      options: [
        'Dual-write inconsistency: a crash between DB commit and Kafka publish leaves missing events. Fix via the Transactional Outbox pattern',
        'Kafka rejects Postgres timestamps unless converted to XML',
        'Use a GoF Singleton to wrap both sockets in RAM',
        'Disable database ACID transactions entirely'
      ],
      correctIndex: 0,
      explanation: 'Writing both the domain entity and the outbox event row in ONE SQL transaction guarantees atomicity; an async CDC/relay then safely pushes outbox rows to Kafka.'
    },
    {
      question: 'Which pattern isolates thread or connection pools per downstream dependency so slow Image Resizing cannot exhaust sockets needed for User Login?',
      options: [
        'Prototype',
        'Bulkhead Isolation',
        'Singleton',
        'Composite'
      ],
      correctIndex: 1,
      explanation: 'Named after watertight compartments on ships, Bulkheads cap concurrency per dependency so one saturated service cannot sink unrelated routes.'
    },
    {
      question: 'When should you AVOID introducing full CQRS + Event Sourcing?',
      options: [
        'On small CRUD admin tools with low traffic where single-DB SQL transactions already meet latency and audit requirements cleanly',
        'On high-throughput multi-entry financial ledgers',
        'When independent read search engines (Elasticsearch) are needed',
        'When regulatory compliance forbids overwriting state'
      ],
      correctIndex: 0,
      explanation: 'CQRS and Event Sourcing carry real operational complexity (eventual consistency, projections, schema evolution). Do not over-engineer simple CRUD domains.'
    }
  ]"
/>

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/system-design-connection',
      title: 'GoF to System Design Bridge',
      icon: '🌉',
      description: 'Understand the mental leap from shared memory to unreliable networks.'
    },
    {
      slug: '09-design-patterns/circuit-breakers',
      title: 'Circuit Breakers',
      icon: '⚡',
      description: 'Fail fast and degrade gracefully when downstream services stall.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern',
      icon: '🔄',
      description: 'Maintain multi-database consistency without slow 2PC locks.'
    },
    {
      slug: '03-databases/database-sharding',
      title: 'Database Sharding',
      icon: '🗂️',
      description: 'Deep dive into partition keys, hotspots, and shard rebalancing.'
    }
  ]"
/>
