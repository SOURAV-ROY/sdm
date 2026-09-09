---
title: Design Patterns In System Design
related:
  - design-patterns/circuit-breakers
  - design-patterns/event-sourcing
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
  - design-patterns/README
---

# Design Patterns in System Design — Full Reference

<DifficultyBadge level="advanced" />

> **How to use this page.** Think of this as the **index** for the entire `09-design-patterns/` module. It catalogs every pattern you will meet while designing large-scale systems, shows the smallest possible Node.js sketch of each, and links out to the deep-dive pages in this folder for the full treatment.

---

## 1. The Mental Model — From Code Object to Data Center

Design patterns and system design are the **same idea at different scales**:

- A **GoF pattern** solves a recurring problem **inside one process** (objects talking to objects).
- A **distributed pattern** solves the same kind of recurring problem **across processes and machines** (services talking to services).

Once you internalise the table below, almost every system-design topic becomes familiar — it is just the network-aware version of a pattern you already know.

| Layer                      | What you manipulate                                       | Why it matters at scale                    |
| -------------------------- | --------------------------------------------------------- | ------------------------------------------ |
| 🧱 **Code object**         | Class instances, function calls                           | A bug here affects one process.            |
| 🧩 **GoF pattern**         | Objects in memory (Singleton, Factory, Observer, …)       | Reusable solution to local complexity.     |
| 🏢 **Service**             | APIs, threads, queues owned by one team                   | A bug here affects one service / one team. |
| 🌐 **Distributed pattern** | Services across machines (Circuit Breaker, Saga, CQRS, …) | A bug here can cascade across the company. |
| 🏭 **Data center**         | Regions, replication, sharding                            | A bug here affects availability globally.  |

### Layered View

```mermaid
flowchart TB
    L0["🧱 Code Object<br/>(class, function)"]
    L1["🧩 GoF Pattern<br/>(in-process)"]
    L2["🏢 Service<br/>(owned by one team)"]
    L3["🌐 Distributed Pattern<br/>(cross-service)"]
    L4["🏭 Data Center<br/>(region, replication)"]

    L0 --> L1 --> L2 --> L3 --> L4

    style L0 fill:#ECEFF1,stroke:#333,stroke-width:1px
    style L1 fill:#C8E6C9,stroke:#333,stroke-width:1px
    style L2 fill:#BBDEFB,stroke:#333,stroke-width:1px
    style L3 fill:#FFE0B2,stroke:#333,stroke-width:1px
    style L4 fill:#FFCDD2,stroke:#333,stroke-width:1px
```

---

## 2. GoF Patterns at a Glance

The original _Gang of Four_ (Gamma, Helm, Johnson, Vlissides) catalogued **23 patterns** in three groups. Below is the subset you will keep meeting in system-design interviews and code reviews. Each entry follows the same shape:

> **Intent → When to use → System-design counterpart → Tiny Node.js sketch.**

---

### 2.1 Creational Patterns (How objects are _born_)

#### A. Singleton

- **Intent:** Guarantee exactly **one instance** of a thing for the whole process.
- **When to use:** A resource that is expensive to create _and_ safe to share (DB pool, Redis client, feature-flag client).
- **Distributed counterpart:** **Connection pool / shared cache cluster** (one logical instance behind a load balancer).

```mermaid
flowchart LR
    W1[Worker 1] --> P[(Shared DB Pool)]
    W2[Worker 2] --> P
    W3[Worker 3] --> P
    P --> DB[(Primary DB)]

    style P fill:#FFE082,stroke:#333,stroke-width:2px
```

```javascript
// dbPool.js — Node.js modules are cached, so the instance is shared naturally.
const { Pool } = require("pg");

class DbPool {
  static #instance;
  static get() {
    if (!DbPool.#instance) {
      DbPool.#instance = new Pool({
        max: 20,
        connectionString: process.env.DATABASE_URL,
      });
    }
    return DbPool.#instance;
  }
}

module.exports = DbPool;
```

#### B. Factory

- **Intent:** Hide the _which-class-do-I-instantiate_ decision behind one function.
- **When to use:** You support multiple back-ends (Stripe / Razorpay, Email / SMS / Push) and the rest of the code should not care.
- **Distributed counterpart:** **Strategy** at the service level + **API Gateway** routing rules.

```mermaid
flowchart LR
    Caller --> F{NotifierFactory.create}
    F -->|email| E[EmailService]
    F -->|sms| S[SmsService]
    F -->|push| P[PushService]

    style F fill:#FFE082,stroke:#333,stroke-width:2px
```

```javascript
class EmailSender {
  send(m) {
    console.log("email:", m);
  }
}
class SmsSender {
  send(m) {
    console.log("sms:", m);
  }
}
class PushSender {
  send(m) {
    console.log("push:", m);
  }
}

class NotifierFactory {
  static create(channel) {
    return {
      email: new EmailSender(),
      sms: new SmsSender(),
      push: new PushSender(),
    }[channel];
  }
}

NotifierFactory.create(process.env.CHANNEL).send("Welcome!");
```

#### C. Builder

- **Intent:** Step-by-step assembly of a complex object without a giant constructor.
- **When to use:** Building a complex SQL query, an Elasticsearch DSL, or a request DTO with many optional fields.
- **Distributed counterpart:** **Pipeline / Chain-of-Responsibility** assembled in config.

```javascript
class QueryBuilder {
  constructor() {
    this.q = { fields: [], where: [], limit: 0 };
  }
  select(fields) {
    this.q.fields.push(...fields);
    return this;
  }
  where(c) {
    this.q.where.push(c);
    return this;
  }
  setLimit(n) {
    this.q.limit = n;
    return this;
  }
  toString() {
    return `SELECT ${this.q.fields.join(", ")} FROM users WHERE ${this.q.where.join(" AND ")} LIMIT ${this.q.limit}`;
  }
}

new QueryBuilder()
  .select("id", "email")
  .where("active = true")
  .setLimit(10)
  .toString();
```

#### D. Prototype

- **Intent:** Clone an existing object instead of building one from scratch.
- **When to use:** Caching heavy parsed templates, response shapes, or pre-warmed config objects.
- **Distributed counterpart:** **Read-through cache** that returns a _copy_ of the cached value (so callers can mutate it freely).

```javascript
const baseConfig = Object.freeze({ region: "ap-south-1", retries: 3 });
const clone = (overrides) => ({ ...structuredClone(baseConfig), ...overrides });
clone({ retries: 5 }); // → { region: "ap-south-1", retries: 5 }
```

---

### 2.2 Structural Patterns (How objects are _composed_)

#### A. Adapter

- **Intent:** Translate one interface into another so incompatible pieces fit.
- **When to use:** Wrapping a legacy SOAP service behind a JSON REST endpoint, or normalising a third-party API.
- **Distributed counterpart:** **Anti-Corruption Layer (DDD)** at a service boundary.

```javascript
// Legacy GPS service returns minutes, our app needs seconds.
class LegacyGps {
  minutesTo(coord) {
    /* … */ return 8;
  }
}
class GpsAdapter {
  constructor(gps) {
    this.gps = gps;
  }
  secondsTo(coord) {
    return this.gps.minutesTo(coord) * 60;
  }
}
```

#### B. Decorator

- **Intent:** Wrap an object to add behaviour without changing its class.
- **When to use:** Express/Koa middleware (`auth → logging → rateLimit → handler`), retries, metrics.
- **Distributed counterpart:** **Service mesh sidecar** (Envoy/Istio decorators like auth, mTLS, retries).

```mermaid
flowchart LR
    Req([Request]) --> M1[Auth]
    M1 --> M2[Logging]
    M2 --> M3[RateLimit]
    M3 --> M4[Business Handler]
    M4 --> Res([Response])

    style M1 fill:#C8E6C9,stroke:#333
    style M2 fill:#C8E6C9,stroke:#333
    style M3 fill:#C8E6C9,stroke:#333
    style M4 fill:#BBDEFB,stroke:#333
```

```javascript
const withLogging = (fn) => async (req, res, next) => {
  console.log(req.method, req.url);
  return fn(req, res, next);
};
const withAuth = (fn) => async (req, res, next) => {
  if (!req.headers.authorization) return res.status(401).end();
  return fn(req, res, next);
};
```

#### C. Facade

- **Intent:** One simple entry point that hides a complex subsystem.
- **When to use:** A BFF (Backend-for-Frontend) that aggregates profile + orders + recommendations.
- **Distributed counterpart:** **API Gateway** / BFF — the canonical Facade at company scale.

```mermaid
flowchart LR
    App[Mobile App] --> GW{{API Gateway / BFF}}
    GW --> A[Auth Service]
    GW --> P[Profile Service]
    GW --> O[Orders Service]
    GW --> R[Recommendations Service]

    style GW fill:#FFE082,stroke:#333,stroke-width:2px
```

#### D. Proxy

- **Intent:** A stand-in that controls access to the real object.
- **When to use:** Lazy loading, access control, **CDN** (cache proxy), **API gateway** (rate-limit proxy), **circuit breaker** wrapper.
- **Distributed counterpart:** **Reverse proxy / CDN / Circuit Breaker wrapper** — same idea, network-aware.

```mermaid
flowchart LR
    C[Client] --> CDN[(CDN / Reverse Proxy)]
    CDN -->|miss| O[Origin Server]
    CDN -->|hit| O

    style CDN fill:#FFE082,stroke:#333,stroke-width:2px
```

#### E. Composite

- **Intent:** Treat a group of objects the same way as a single object (tree of files, menu of menus).
- **When to use:** Building hierarchical permissions, org charts, recursive part-explosion in e-commerce.
- **Distributed counterpart:** **Tree-sharded data** + recursive RPC traversal.

```javascript
class MenuItem {
  constructor(name) {
    this.name = name;
    this.children = [];
  }
  add(item) {
    this.children.push(item);
  }
  print(indent = "") {
    console.log(indent + this.name);
    this.children.forEach((c) => c.print(indent + "  "));
  }
}
```

---

### 2.3 Behavioral Patterns (How objects _talk_ and _make decisions_)

#### A. Observer

- **Intent:** Subject maintains a list of dependents and notifies them on state change.
- **When to use:** React/Angular reactivity, EventEmitter, UI state stores.
- **Distributed counterpart:** **Pub/Sub over a Message Broker** (Redis, RabbitMQ, Kafka, NATS).
- 📖 Deep dive: [Connecting System Design with Design Patterns](./system-design-connection)

```mermaid
flowchart LR
    S((Subject)) -->|notify| O1[LogObserver]
    S -->|notify| O2[EmailObserver]
    S -->|notify| O3[MetricsObserver]

    style S fill:#FFE082,stroke:#333,stroke-width:2px
```

#### B. Strategy

- **Intent:** Pick an algorithm at runtime without `if/else` soup.
- **When to use:** Cache eviction (LRU / LFU / FIFO), routing policies, pricing rules.
- **Distributed counterpart:** **Pluggable routing/replication policy** (consistent hash vs round-robin).

```javascript
const routing = {
  roundRobin: (servers, key) => servers[Math.abs(hash(key)) % servers.length],
  consistentHash: (servers, key) => servers[hash(key) % servers.length],
};
routing[process.env.ROUTER || "roundRobin"](serverList, userId);
```

#### C. State

- **Intent:** Behaviour changes with internal state; the object looks like a different class.
- **When to use:** TCP connection states, HTTP request lifecycle, **Circuit Breaker** states.
- **Distributed counterpart:** **Circuit Breaker state machine** (`CLOSED → OPEN → HALF-OPEN`).
- 📖 Deep dive: [Circuit Breakers](./circuit-breakers)

#### D. Chain of Responsibility

- **Intent:** Pass a request along a chain until something handles it.
- **When to use:** Express middleware, validation pipelines, log levels (info → warn → drop).
- **Distributed counterpart:** **API Gateway filter chain / Sidecar pipeline / Saga step links**.

```mermaid
flowchart LR
    Req([Request]) --> A[AuthCheck]
    A -->|pass| B[RateLimit]
    B -->|pass| C[Validation]
    C -->|pass| D[Business Logic]
    A -->|fail| E[401]
    B -->|fail| F[429]
    C -->|fail| G[400]

    style D fill:#C8E6C9,stroke:#333
```

#### E. Template Method

- **Intent:** Base class defines the skeleton; subclasses fill in the steps.
- **When to use:** Job runners, test fixtures, ETL pipelines.
- **Distributed counterpart:** **Workflow engines** (Airflow, Temporal, Step Functions) that fix the skeleton and let you plug in steps.

```javascript
class JobRunner {
  run() {
    this.setup();
    this.execute();
    this.teardown();
  }
}
class EmailJob extends JobRunner {
  setup() {
    /*load template*/
  }
  execute() {
    /*send*/
  }
  teardown() {
    /*release*/
  }
}
```

#### F. Command / Mediator / Iterator / Memento / Visitor / Interpreter

Less common in system design, but still useful:

| Pattern         | Intent                                    | System-design echo                                    |
| --------------- | ----------------------------------------- | ----------------------------------------------------- |
| **Command**     | Encapsulate a request as an object        | **Command queue / CQRS command side**                 |
| **Mediator**    | Central hub coordinates peers             | **Service registry / Orchestrator** in Saga           |
| **Iterator**    | Stream items without exposing internals   | **Cursor-based pagination / Kafka consumer iterator** |
| **Memento**     | Save/restore snapshots                    | **Snapshotting (DB, Redis RDB)**                      |
| **Visitor**     | Add operations without changing the class | **Linting / static analysis passes**                  |
| **Interpreter** | Grammar for a custom language             | **Rule engines / feature flags DSL**                  |

---

## 3. Distributed / Architectural Patterns

These are the patterns you **must** know for any system-design interview. Most are treated in their own deep-dive pages — click through for the long-form version.

| #   | Pattern                         | One-line summary                                                  | Deep dive                                    |
| --- | ------------------------------- | ----------------------------------------------------------------- | -------------------------------------------- |
| 1   | **Circuit Breaker**             | Stop calling a downstream that is failing, recover slowly.        | [circuit-breakers](./circuit-breakers)       |
| 2   | **Saga**                        | Distributed transaction built from local steps + compensations.   | [saga-pattern](./saga-pattern)               |
| 3   | **Event Sourcing**              | Persist every change as an immutable event; derive state on read. | [event-sourcing](./event-sourcing)           |
| 4   | **CQRS**                        | Separate _write_ and _read_ models for the same domain.           | § 3.1 below                                  |
| 5   | **Bulkhead**                    | Isolate failures into separate resource pools.                    | § 3.2 below                                  |
| 6   | **Retry + Exponential Backoff** | Retry with growing + jittered delay.                              | [exponential-backoff](./exponential-backoff) |
| 7   | **Idempotency Keys**            | Deduplicate retries of mutating operations.                       | [idempotency-keys](./idempotency-keys)       |
| 8   | **Outbox**                      | Atomically write a DB change _and_ a message to publish.          | § 3.3 below                                  |
| 9   | **Sidecar**                     | Run a helper container/process next to the main one.              | § 3.4 below                                  |
| 10  | **Ambassador**                  | Out-of-process proxy that handles cross-cutting network concerns. | § 3.5 below                                  |
| 11  | **Sharding**                    | Split one huge dataset across many smaller ones.                  | § 3.6 below                                  |
| 12  | **Leader Election**             | Elect exactly one coordinator among peers.                        | § 3.7 below                                  |

---

### 3.1 CQRS — Command Query Responsibility Segregation

Split the _write path_ from the _read path_. Writes go through a normalised model and produce events; reads are served from denormalised projections tuned for the query.

```mermaid
flowchart LR
    C[Client] -->|POST command| CMD[Command API]
    CMD --> WDB[(Write DB<br/>normalised)]
    WDB -->|events| BUS{{Event Bus}}
    BUS --> PROJ[Projection Worker]
    PROJ --> RDB[(Read DB<br/>denormalised)]
    C -->|GET query| QRY[Query API]
    QRY --> RDB

    style WDB fill:#FFE0B2
    style RDB fill:#C8E6C9
```

```javascript
// Command side
async function createOrder(cmd) {
  await writeDb.orders.insert({
    id: cmd.id,
    status: "PENDING",
    total: cmd.total,
  });
  await bus.publish("OrderCreated", { id: cmd.id, total: cmd.total });
}

// Projection (Read side)
bus.subscribe("OrderCreated", async (e) => {
  await readDb.orderSummary.upsert({ id: e.id, total: e.total, open: 1 });
});
```

**When to use:** the read workload is very different from the write workload (analytics vs. OLTP), you need **scalable reads**, or you want independent evolution of each side.
**Watch out:** eventual consistency on the read side; you must design queries to tolerate staleness.

---

### 3.2 Bulkhead

Partition resources into isolated pools so one tenant's flood cannot sink the whole ship.

```mermaid
flowchart LR
    L[Load Balancer] --> P1[Pool A<br/>Premium users<br/>100 threads]
    L --> P2[Pool B<br/>Free users<br/>20 threads]
    P1 --> S1[Service]
    P2 --> S2[Same Service<br/>(separate instance)]

    style P1 fill:#C8E6C9
    style P2 fill:#FFCDD2
```

```javascript
// Conceptual limits per tenant
const LIMITS = {
  premium: { concurrency: 100, qps: 1000 },
  free: { concurrency: 20, qps: 100 },
};
```

Real-world example: **Hystrix thread pools**, **Istio connection pools**, **Kubernetes namespaces with quotas**.

---

### 3.3 Outbox Pattern

Guarantee atomic "change the DB _and_ tell someone about it" without a 2-phase commit.

```mermaid
flowchart LR
    S[Service] -->|INSERT (order + outbox row)| DB[(App DB + outbox table)]
    DB -->|Poll / CDC| P[Outbox Poller]
    P -->|publish| B{{Message Broker}}
    B --> C1[Email Worker]
    B --> C2[Shipping Worker]

    style DB fill:#FFE0B2
    style B fill:#FFE082
```

```sql
-- Inside one transaction
INSERT INTO orders (id, total) VALUES (1, 500);
INSERT INTO outbox (topic, payload) VALUES ('OrderCreated', '{"id":1,"total":500}');
COMMIT;
-- A poller/CDC streams the outbox table onto Kafka.
```

**When to use:** you must publish a message _and_ update your DB exactly once across both. Pair with CDC (Debezium) for the streaming tail.

---

### 3.4 Sidecar

Deploy a **helper process** alongside the main app to absorb cross-cutting concerns (mTLS, retries, metrics). This is the same idea as the GoF **Decorator**, scaled to a whole pod.

```mermaid
flowchart LR
    subgraph POD[Kubernetes Pod]
        A[App Container<br/>business logic]
        S[Sidecar Proxy<br/>mTLS, retries, metrics]
    end
    A <-->|localhost| S
    S <-->|mutual TLS| N((Service Mesh))

    style S fill:#C8E6C9
```

---

### 3.5 Ambassador

An **out-of-process proxy** dedicated to _one_ client (typically a legacy or specialised app) that handles protocol translation, retries, sharding, etc. Same pattern as **Proxy / Adapter**, but at process boundary.

```mermaid
flowchart LR
    App[Legacy App] -->|local socket| Am[Ambassador<br/>sharding + retries]
    Am -->|shard 0| A[(Shard 0)]
    Am -->|shard 1| B[(Shard 1)]
    Am -->|shard 2| C[(Shard 2)]

    style Am fill:#C8E6C9
```

---

### 3.6 Sharding

Split one logical dataset across N physical nodes. The two classic strategies are **hash-based** (uniform distribution) and **range-based** (range scans friendly).

```mermaid
flowchart LR
    R[Router / Hasher] -->|key % 3 == 0| S0[(Shard 0)]
    R -->|key % 3 == 1| S1[(Shard 1)]
    R -->|key % 3 == 2| S2[(Shard 2)]

    style R fill:#FFE082
```

```javascript
const shard = (key, n) =>
  key.split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0) % n;
shard("user_42", 4); // → 2
```

The hard parts: **re-sharding** (consistent hashing helps), **cross-shard joins** (denormalise or do them in the app), **hot keys** (split by range, add a cache).

---

### 3.7 Leader Election

Pick **exactly one** coordinator among peers. The elected leader holds a lease (often via a lock in ZooKeeper / etcd / Redis + Redlock) and the others stand by.

```mermaid
sequenceDiagram
    participant N1 as Node 1
    participant N2 as Node 2
    participant N3 as Node 3
    participant L as Lock Service (etcd)

    N1->>L: Acquire lease (key=leader)
    N2->>L: Acquire lease (key=leader)
    N3->>L: Acquire lease (key=leader)
    L-->>N1: ✅ GRANTED (TTL=10s)
    L-->>N2: ❌ DENIED
    L-->>N3: ❌ DENIED
    Note over N1: N1 is the leader<br/>serves traffic, renews lease
    N2->>L: (next election) Acquire after N1's lease expires
    L-->>N2: ✅ GRANTED → new leader
```

```javascript
// Pseudo-code with a TTL-based lock
async function tryLead(id) {
  const ok = await lock.acquire("scheduler-leader", { ttl: 10_000 });
  if (ok) setInterval(() => lock.renew("scheduler-leader"), 5_000);
}
```

---

## 4. Pattern → Distributed Counterpart Cheat-Sheet

Use this as a flash-card set before an interview.

| GoF pattern             | Distributed counterpart                   | Why the similarity holds                     |
| ----------------------- | ----------------------------------------- | -------------------------------------------- |
| Singleton               | Connection pool, Service registry entry   | "One shared thing everyone else reaches for" |
| Factory                 | Strategy + config-driven routing          | Hide the choice of backend                   |
| Builder                 | Pipeline / chain of transformers          | Step-by-step construction                    |
| Prototype               | Read-through cache, snapshot              | "Copy an already-built thing"                |
| Adapter                 | Anti-corruption layer (DDD)               | Translate between incompatible systems       |
| Decorator               | Service mesh sidecar, middleware chain    | Wrap behaviour at the edge                   |
| Facade                  | API Gateway / BFF                         | One simple entry, many subsystems            |
| Proxy                   | CDN, API Gateway, Circuit Breaker wrapper | Stand-in that controls access                |
| Composite               | Tree-sharded data, recursive crawlers     | Same operation over a tree                   |
| Observer                | Pub/Sub over a message broker             | Fan-out notifications                        |
| Strategy                | Pluggable routing/replication policy      | Pick behaviour at runtime                    |
| State                   | Circuit Breaker state machine             | Behaviour depends on internal state          |
| Chain of Responsibility | API Gateway filters, Saga steps           | Pass-along pipeline                          |
| Template Method         | Workflow engine (Airflow / Temporal)      | Fix the skeleton, vary the steps             |
| Command                 | Command queue, CQRS command side          | Request as a first-class object              |
| Mediator                | Saga Orchestrator, Service Registry       | Central coordinator                          |
| Iterator                | Cursor pagination, Kafka consumer         | Stream items without exposing internals      |
| Memento                 | DB snapshots, Redis RDB                   | Save / restore snapshots                     |

---

## 5. How to Choose a Pattern (Decision Flow)

```mermaid
flowchart TD
    Q1{Is the problem in one<br/>process or across many?}
    Q1 -->|One process| A1[Classic GoF pattern<br/>check §2]
    Q1 -->|Across processes| Q2{What kind of failure?}
    Q2 -->|Slow / dead downstream| P1[Circuit Breaker]
    Q2 -->|Transient blip| P2[Retry + Exponential Backoff]
    Q2 -->|Retried duplicate operation| P3[Idempotency Key]
    Q2 -->|Cross-service transaction| P4[Saga]
    Q2 -->|Need full audit trail| P5[Event Sourcing]
    Q2 -->|Reads and writes look nothing alike| P6[CQRS]
    Q2 -->|Worried about blast radius| P7[Bulkhead]
    Q2 -->|Need to publish atomically with DB write| P8[Outbox]
    Q2 -->|Huge single dataset| P9[Sharding]
    Q2 -->|Pick one coordinator| P10[Leader Election]
```

---

## 6. Cross-References in This Module

- [Connecting System Design with Design Patterns](./system-design-connection) — Observer ↔ Pub/Sub evolution
- [Circuit Breakers](./circuit-breakers) — full state-machine + sequence diagrams
- [Saga Pattern](./saga-pattern) — orchestration vs choreography
- [Event Sourcing](./event-sourcing) — append-only + read models
- [Retries with Exponential Backoff](./exponential-backoff) — retry math + jitter
- [Idempotency Keys](./idempotency-keys) — duplicate-charge prevention

For the foundational GoF-in-Node.js examples, see also [Foundations → Design Patterns](../01-foundations/design-patterns).
