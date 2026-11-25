---
title: Design Patterns
related:
  - foundations/system-design-patterns
  - design-patterns/system-design-connection
  - design-patterns/design-patterns-in-system-design
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
---

# Design Patterns in System Design

<DifficultyBadge level="beginner" />

> **From clean code to scalable architecture.** Understanding **Design Patterns** alongside **System Design** gives software engineers a unified mental model — the same blueprints that keep a single Node.js codebase maintainable also govern how distributed microservices communicate, fail safely, and scale.

To understand how **Design Patterns** and **System Design** work together, think of building a city:

- **System Design (Macro Architecture):** This is the **city plan**. It decides where power plants go, how highways handle rush-hour traffic, and how water pipelines serve millions of residents (load balancers, microservices, caches, message queues, sharded databases).
- **Design Patterns (Micro Architecture):** This is **how you engineer each building**. It dictates the structural blueprint of the walls, standardized wiring, and modular plumbing (code organization, loose coupling, testability, extensibility).

Every major distributed architecture concept is essentially an **in-process design pattern scaled across a network**.

```mermaid
flowchart TB
    L1["1. Code Object<br/>(Classes, Functions)"]
    L2["2. GoF Design Pattern<br/>(In-Process: Singleton, Proxy, Observer)"]
    L3["3. Service Component<br/>(API Server, Worker, DB Pool)"]
    L4["4. Distributed Pattern<br/>(Cross-Network: Reverse Proxy, Pub/Sub, Circuit Breaker)"]
    L5["5. Global Infrastructure<br/>(Multi-Region, CDN, Sharded Clusters)"]

    L1 --> L2 --> L3 --> L4 --> L5
```

---

## Table of Contents

1. [Pattern Selection Guide (Decision Tree)](#pattern-selection-guide)
2. [Part 1: Creational Patterns](#part-1-creational-patterns)
   - [1. Singleton Pattern — Shared Resource Management](#1-singleton-pattern)
   - [2. Factory Pattern — Multi-Provider Abstraction](#2-factory-pattern)
   - [3. Builder Pattern — Complex Config & Query Assembly](#3-builder-pattern)
3. [Part 2: Structural Patterns](#part-2-structural-patterns)
   - [4. Proxy Pattern — Reverse Proxy, Caching, Sidecar & Ambassador](#4-proxy-pattern)
   - [5. Adapter Pattern — Anti-Corruption Layer](#5-adapter-pattern)
   - [6. Decorator Pattern — Middleware & Cross-Cutting Wrappers](#6-decorator-pattern)
   - [7. Facade Pattern — API Gateway & BFF](#7-facade-pattern)
4. [Part 3: Behavioral Patterns](#part-3-behavioral-patterns)
   - [8. Observer Pattern (Pub/Sub) — Event-Driven Decoupling](#8-observer-pattern-pubsub)
   - [9. Strategy Pattern — Interchangeable Runtime Algorithms](#9-strategy-pattern)
   - [10. Chain of Responsibility — Request & Validation Pipelines](#10-chain-of-responsibility-pattern)
   - [11. Command Pattern — Queued Jobs, Retries & Rollbacks](#11-command-pattern)
   - [12. State Pattern — Lifecycles & Circuit Breakers](#12-state-pattern)
5. [Pattern Comparison & Trade-Offs](#pattern-comparison-and-trade-offs)
6. [Micro-to-Macro Cheat Sheet](#micro-to-macro-cheat-sheet)
7. [Interactive JavaScript Sandbox](#interactive-javascript-sandbox)
8. [Knowledge Check](#knowledge-check)

---

## Pattern Selection Guide {#pattern-selection-guide}

When facing a design problem in production code or a system design interview, trace the symptom through this decision tree:

```mermaid
flowchart TD
    Start{"What problem are you solving?"}

    Start -->|"Need one shared expensive resource"| P1["Singleton Pattern<br/>(DB Pool, Redis Client)"]
    Start -->|"Need to swap providers without changing callers"| P2["Factory Pattern<br/>(Stripe vs PayPal, SMS vs Email)"]
    Start -->|"Constructing objects with many optional params"| P3["Builder Pattern<br/>(SQL Queries, HTTP Requests)"]

    Start -->|"Need caching, rate limiting, or access control"| P4["Proxy Pattern<br/>(Read-Through Cache, Reverse Proxy, Sidecar)"]
    Start -->|"Integrating incompatible legacy/3rd-party API"| P5["Adapter Pattern<br/>(Anti-Corruption Layer)"]
    Start -->|"Layering auth, logging, retries dynamically"| P6["Decorator Pattern<br/>(Middleware, Service Wrappers)"]
    Start -->|"Simplifying calls across many microservices"| P7["Facade Pattern<br/>(API Gateway / BFF)"]

    Start -->|"Decoupling producers from multiple consumers"| P8["Observer / Pub-Sub<br/>(EventEmitter, Kafka, SNS)"]
    Start -->|"Switching algorithms at runtime"| P9["Strategy Pattern<br/>(Rate Limiters, Storage, Auth)"]
    Start -->|"Sequential validation/filtering pipeline"| P10["Chain of Responsibility<br/>(Gateway Filters, L1/L2 Cache)"]
    Start -->|"Queueing, retrying, or undoing operations"| P11["Command Pattern<br/>(Job Queues, Saga Steps)"]
    Start -->|"Strict lifecycle state transitions"| P12["State Pattern<br/>(Order Flow, Circuit Breaker)"]
```

---

## Part 1: Creational Patterns {#part-1-creational-patterns}

Creational patterns abstract **how objects and system resources are initialized**, preventing tight coupling to concrete implementations and avoiding catastrophic resource exhaustion.

### 1. Singleton Pattern {#1-singleton-pattern}

**Concept:** Guarantee that a class/module produces **at most one instance** in a process and provides a single global access point to it.

#### Architecture Diagram

```mermaid
flowchart LR
    R1["GET /users Handler"] --> Pool["DatabasePool Singleton<br/>(1 Pool, max 20 connections)"]
    R2["POST /orders Handler"] --> Pool
    R3["GET /profile Handler"] --> Pool
    Pool --> DB[("PostgreSQL Primary")]
```

#### All System Design Use Cases

| Use Case                                | Why Singleton Matters                                                                                               |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| **Database Connection Pools**           | Opening a new TCP + TLS socket per HTTP request exhausts `max_connections` and crashes PostgreSQL/MySQL under load. |
| **Redis / Cache Clients**               | Maintaining a single multiplexed connection prevents socket leaks and port exhaustion.                              |
| **Application Configuration & Secrets** | Parsing `.env` or fetching AWS Secrets Manager once at startup avoids repeated disk/network I/O.                    |
| **Structured Logger & Telemetry**       | Ensures consistent log buffering, trace ID correlation, and single open file/stream handles.                        |
| **Feature Flag SDK Clients**            | Polls remote flag rules on a single background interval instead of spawning duplicate pollers per request.          |

#### JavaScript Code Sample (Thread-Safe / Async-Safe Pool Singleton)

In Node.js, ES Modules and CommonJS cache exports automatically, but explicit lazy initialization with an initialization promise prevents duplicate connections when concurrent requests trigger startup simultaneously:

```javascript
class DatabasePool {
  static #instance = null;
  static #initPromise = null;

  constructor(config) {
    if (DatabasePool.#instance)
      throw new Error("Use DatabasePool.getInstance()");
    this.config = config;
    this.activeCount = 0;
  }

  static async getInstance(config = { host: "localhost", maxConnections: 20 }) {
    if (DatabasePool.#instance) return DatabasePool.#instance;
    if (!DatabasePool.#initPromise) {
      DatabasePool.#initPromise = (async () => {
        const pool = new DatabasePool(config);
        console.log(`[DB Pool] Connected to ${config.host}`);
        DatabasePool.#instance = pool;
        return pool;
      })();
    }
    return DatabasePool.#initPromise;
  }

  async query(sql, params = []) {
    if (this.activeCount >= this.config.maxConnections) {
      throw new Error("Connection pool exhausted — apply backpressure");
    }
    this.activeCount++;
    try {
      return { rows: [], sql, params };
    } finally {
      this.activeCount--;
    }
  }
}

const db1 = await DatabasePool.getInstance();
const db2 = await DatabasePool.getInstance();
console.log("Same pool instance?", db1 === db2); // true
```

> [!WARNING]
> **Pitfalls & Distributed Caveat:**
>
> 1. **Testing friction:** Hardcoded singletons hide dependencies. Inject the instance into constructors (`new UserService(db)`) in production code so unit tests can pass mocks.
> 2. **Per-process scope only:** A Singleton guarantees one instance **per Node.js process**, not across 50 containers in Kubernetes. For cross-machine uniqueness (like a scheduled cron leader), use a distributed lock in Redis/etcd (**Leader Election**).

---

### 2. Factory Pattern {#2-factory-pattern}

**Concept:** Centralize object creation behind a dedicated factory interface so callers request _what_ capability they need without knowing _which concrete class_ gets instantiated.

#### Architecture Diagram

```mermaid
flowchart LR
    API["Order Service"] -->|"create('sms')"| Factory{"NotificationFactory<br/>(Registry Map)"}
    Factory -->|"email"| Email["EmailNotifier<br/>(SendGrid)"]
    Factory -->|"sms"| SMS["SmsNotifier<br/>(Twilio)"]
    Factory -->|"push"| Push["PushNotifier<br/>(FCM / APNs)"]
    Factory -->|"slack"| Slack["SlackNotifier<br/>(Webhook)"]
```

#### All System Design Use Cases

| Use Case                        | Why Factory Matters                                                                                           |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------ |
| **Multi-Channel Notifications** | Dispatch alerts via Email, SMS, Push, or Slack using a single `.send()` contract.                             |
| **Payment Gateways**            | Route transactions to Stripe (US), Razorpay (India), or Adyen (EU) dynamically based on user region/currency. |
| **Multi-Cloud Storage Drivers** | Switch between AWS S3, Google Cloud Storage, Azure Blob, or local disk via environment config.                |
| **Document / Report Exporters** | Generate PDF, CSV, Excel, or JSON exports from the same data model.                                           |
| **Database / Queue Drivers**    | Swap between In-Memory (testing), RabbitMQ, and AWS SQS message producers seamlessly.                         |

#### JavaScript Code Sample (Extensible Registry-Based Factory)

Using a `Map` registry instead of a massive `switch` statement satisfies the **Open/Closed Principle**: you can register new providers without editing the factory core.

```javascript
class EmailNotifier {
  async send(to, msg) {
    console.log(`[Email -> ${to}] ${msg.title}`);
    return { channel: "email", status: "sent" };
  }
}

class SmsNotifier {
  async send(to, msg) {
    console.log(`[SMS -> ${to}] ${msg.body}`);
    return { channel: "sms", status: "sent" };
  }
}

class PushNotifier {
  async send(deviceToken, msg) {
    console.log(`[Push -> ${deviceToken}] ${msg.title}`);
    return { channel: "push", status: "sent" };
  }
}

class NotificationFactory {
  static #registry = new Map();
  static register(channel, creator) {
    NotificationFactory.#registry.set(channel.toLowerCase(), creator);
  }
  static create(channel) {
    const creator = NotificationFactory.#registry.get(channel?.toLowerCase());
    if (!creator) throw new Error(`Unsupported channel: ${channel}`);
    return creator();
  }
}

NotificationFactory.register("email", () => new EmailNotifier());
NotificationFactory.register("sms", () => new SmsNotifier());
NotificationFactory.register("push", () => new PushNotifier());

const notifier = NotificationFactory.create("sms");
await notifier.send("+1-555-0100", { body: "Your order shipped!" });
```

> [!TIP]
> **When NOT to use:** Avoid factories if you only have one concrete implementation that never varies—adding a factory layer prematurely introduces unnecessary indirection.

---

### 3. Builder Pattern {#3-builder-pattern}

**Concept:** Construct complex, multi-step objects or configurations using a fluent, readable chain of methods rather than error-prone constructors with 10+ positional arguments.

#### Architecture Diagram

```mermaid
flowchart LR
    C["Caller"] --> B1[".setMethod('POST')"]
    B1 --> B2[".setUrl('/payments')"]
    B2 --> B3[".withAuth(token)"]
    B3 --> B4[".withTimeout(3000)"]
    B4 --> B5[".withRetries(3)"]
    B5 --> B6[".build()"]
    B6 --> Out["Validated Immutable<br/>Request Config"]
```

#### All System Design Use Cases

| Use Case                                    | Why Builder Matters                                                                                            |
| :------------------------------------------ | :------------------------------------------------------------------------------------------------------------- |
| **SQL / Elasticsearch Query Builders**      | Safely compose dynamic filters, joins, sorting, pagination, and projections without string concatenation bugs. |
| **Outbound Microservice HTTP/gRPC Clients** | Configure base URL, auth headers, circuit breaker policy, timeout, and retry backoff cleanly per endpoint.     |
| **Workflow & DAG Job Definitions**          | Assemble data pipeline stages (extract, validate, transform, sink) with custom SLA rules.                      |
| **Rich Notification / Email Payloads**      | Incrementally attach recipients, CC/BCC, templates, localization, and attachments.                             |
| **Integration Test Data Fixtures**          | Create readable test payloads (`new OrderBuilder().withDiscount(20).asExpired().build()`).                     |

#### JavaScript Code Sample (Outbound Service Request Builder)

```javascript
class HttpRequestBuilder {
  #cfg = {
    method: "GET",
    url: "",
    headers: {},
    body: null,
    timeoutMs: 5000,
    retries: 0,
  };

  setMethod(m) {
    this.#cfg.method = m.toUpperCase();
    return this;
  }
  setUrl(url) {
    this.#cfg.url = url;
    return this;
  }
  withHeader(k, v) {
    this.#cfg.headers[k] = v;
    return this;
  }
  withBearerToken(t) {
    return this.withHeader("Authorization", `Bearer ${t}`);
  }
  withIdempotencyKey(k) {
    return this.withHeader("Idempotency-Key", k);
  }
  withBody(data) {
    this.#cfg.body = JSON.stringify(data);
    return this.withHeader("Content-Type", "application/json");
  }
  withTimeout(ms) {
    if (ms <= 0) throw new Error("Timeout must be positive");
    this.#cfg.timeoutMs = ms;
    return this;
  }
  withRetries(n) {
    this.#cfg.retries = n;
    return this;
  }

  build() {
    if (!this.#cfg.url) throw new Error("Request URL is required");
    return Object.freeze({
      ...this.#cfg,
      headers: Object.freeze({ ...this.#cfg.headers }),
    });
  }
}

const req = new HttpRequestBuilder()
  .setMethod("POST")
  .setUrl("https://payments.internal/v1/charges")
  .withBearerToken("svc_token_abc")
  .withIdempotencyKey("order-98765")
  .withBody({ amountCents: 4999, currency: "USD" })
  .withTimeout(3000)
  .withRetries(2)
  .build();
```

---

## Part 2: Structural Patterns {#part-2-structural-patterns}

Structural patterns govern **how components wrap, translate, and compose interfaces**—and they map directly to networking proxies, API gateways, and service boundaries.

### 4. Proxy Pattern {#4-proxy-pattern}

**Concept:** Provide a **stand-in wrapper** that shares the exact same interface as the real object/service to control access, cache responses, rate-limit callers, or lazy-load heavy resources.

#### Architecture Diagram (Cache Proxy Flow & Distributed Topologies)

```mermaid
sequenceDiagram
    participant Client as API Handler
    participant Proxy as CachedUserProxy
    participant Cache as In-Memory / Redis Cache
    participant DB as Origin Database

    Client->>Proxy: getUser("u-42")
    Proxy->>Cache: GET user:u-42
    alt Cache Hit (Fast Path)
        Cache-->>Proxy: Cached User JSON
        Proxy-->>Client: Return immediately (1ms)
    else Cache Miss (Origin Fetch)
        Cache-->>Proxy: null
        Proxy->>DB: SELECT * FROM users WHERE id='u-42'
        DB-->>Proxy: User Row
        Proxy->>Cache: SET user:u-42 (TTL 60s)
        Proxy-->>Client: Return User JSON (45ms)
    end
```

At the **distributed infrastructure level**, the Proxy pattern manifests in three distinct architectural shapes:

```mermaid
flowchart LR
    subgraph RP["Reverse Proxy (Server-Side)"]
        C1["Internet Client"] --> Nginx["Nginx / Cloudflare<br/>(TLS, Cache, Load Balance)"]
        Nginx --> App1["Backend Server"]
    end

    subgraph SC["Sidecar Proxy (Pod-Level)"]
        Svc["App Container"] <-->|"localhost"| Envoy["Envoy Sidecar<br/>(mTLS, Metrics, Retries)"]
        Envoy <--> Mesh["Service Mesh"]
    end

    subgraph AM["Ambassador Proxy (Client Helper)"]
        Legacy["Legacy App"] -->|"local socket"| Amb["Ambassador Proxy<br/>(Sharding, Connection Pool)"]
        Amb --> Shard0[("DB Shard 0")]
        Amb --> Shard1[("DB Shard 1")]
    end
```

#### All System Design Use Cases

| Proxy Type                   | Software / Code Example                                                                               | Distributed System Equivalent                            |
| :--------------------------- | :---------------------------------------------------------------------------------------------------- | :------------------------------------------------------- |
| **Caching Proxy**            | Memoize expensive database queries with TTL.                                                          | **CDN Edge (Cloudflare)** / **Read-Through Redis Proxy** |
| **Protection Proxy**         | Enforce RBAC permissions, JWT verification, or rate limits before reaching core logic.                | **Reverse Proxy (Nginx)** / **WAF / API Gateway**        |
| **Coalescing / Smart Proxy** | Deduplicate identical concurrent in-flight requests (_Singleflight_ pattern) to stop cache stampedes. | **Request Coalescing Proxy (Varnish / Go singleflight)** |
| **Sidecar Proxy**            | Attach cross-cutting telemetry, mTLS, and timeouts alongside a process.                               | **Envoy / Istio Sidecar** in Kubernetes                  |
| **Ambassador Proxy**         | Offload outbound sharding, circuit breaking, and protocol translation for a legacy app.               | **Twemproxy / Vitess VTGate / Envoy Outbound**           |

#### JavaScript Code Sample (Caching + Singleflight Protection Proxy)

Notice how this proxy protects the origin database from **both** repeated reads (via TTL cache) and **cache stampedes** (by sharing a single in-flight promise across concurrent callers):

```javascript
class UserRepository {
  async getById(userId) {
    console.log(`[Origin DB] Slow query for user ${userId}...`);
    await new Promise((r) => setTimeout(r, 40));
    return { id: userId, name: "Ada Lovelace", role: "architect" };
  }
}

class CachedUserProxy {
  constructor(originRepo, ttlMs = 10_000) {
    this.originRepo = originRepo;
    this.ttlMs = ttlMs;
    this.cache = new Map();
    this.inFlight = new Map(); // Coalesces concurrent cold reads (Singleflight)
  }

  async getById(userId) {
    const cached = this.cache.get(userId);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (this.inFlight.has(userId)) return this.inFlight.get(userId);

    const promise = this.originRepo
      .getById(userId)
      .then((user) => {
        this.cache.set(userId, {
          value: user,
          expiresAt: Date.now() + this.ttlMs,
        });
        return user;
      })
      .finally(() => this.inFlight.delete(userId));

    this.inFlight.set(userId, promise);
    return promise;
  }
}

// 3 concurrent calls trigger only 1 DB query!
const repo = new CachedUserProxy(new UserRepository(), 5000);
await Promise.all([repo.getById("42"), repo.getById("42"), repo.getById("42")]);
```

---

### 5. Adapter Pattern {#5-adapter-pattern}

**Concept:** Convert the interface of an existing, incompatible component (legacy system, third-party SDK) into the unified interface your application expects.

#### Architecture Diagram

```mermaid
flowchart LR
    Core["Checkout Service<br/>calls charge({ amountCents, currency })"] --> Contract["Unified Payment Interface"]
    Contract --> A1["StripeAdapter"]
    Contract --> A2["LegacyBankAdapter"]
    A1 -->|"stripe.charges.create({ amount, currency })"| Stripe["Modern Stripe SDK"]
    A2 -->|"XML PayReq ($49.99)"| Bank["Legacy XML Bank API"]
```

#### All System Design Use Cases

| Use Case                              | Why Adapter Matters                                                                                                                            |
| :------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **Anti-Corruption Layer (DDD)**       | Isolates your clean microservice domain model from messy legacy monolith tables or SOAP/XML responses.                                         |
| **Third-Party Vendor Abstraction**    | Normalizes differing SDK signatures (e.g., cents vs dollars, callback vs Promise, different error codes) across Stripe, PayPal, and Braintree. |
| **API Version Bridging**              | Translates incoming `/v1` legacy payloads into internal `/v2` service contracts during phased migrations.                                      |
| **Cloud Queue / Storage Portability** | Wraps AWS SQS, GCP Pub/Sub, or Kafka clients behind a uniform `publish(topic, payload)` signature.                                             |

#### JavaScript Code Sample

```javascript
class LegacyBankGateway {
  submitTxn(dollars, isoCurrency, ref) {
    console.log(`[LegacyBank] $${dollars.toFixed(2)} ${isoCurrency}`);
    return { txn_status: "APPROVED", ref_id: "BNK-991" };
  }
}

class StripeClient {
  async createCharge({ amount, currency, customer }) {
    console.log(`[Stripe] ${amount} cents (${currency}) for ${customer}`);
    return { id: "ch_3xyz", paid: true };
  }
}

// Adapters normalize both to: charge({ customerId, amountCents, currency })
class LegacyBankAdapter {
  constructor(bank) {
    this.bank = bank;
  }
  async charge({ customerId, amountCents, currency }) {
    const res = this.bank.submitTxn(amountCents / 100, currency, customerId);
    return {
      success: res.txn_status === "APPROVED",
      transactionId: res.ref_id,
    };
  }
}

class StripeAdapter {
  constructor(stripe) {
    this.stripe = stripe;
  }
  async charge({ customerId, amountCents, currency }) {
    const res = await this.stripe.createCharge({
      amount: amountCents,
      currency: currency.toLowerCase(),
      customer: customerId,
    });
    return { success: res.paid, transactionId: res.id };
  }
}

const adapter = new StripeAdapter(new StripeClient());
console.log(
  await adapter.charge({ customerId: "u1", amountCents: 4999, currency: "USD" })
);
```

---

### 6. Decorator Pattern {#6-decorator-pattern}

**Concept:** Dynamically wrap an object or function with additional behavior (logging, timing, authentication, retries, compression) **without modifying its core source code**.

#### Architecture Diagram

```mermaid
flowchart LR
    Req(["Incoming Call"]) --> D1["withLogging"]
    D1 --> D2["withMetricsTiming"]
    D2 --> D3["withRetry (backoff)"]
    D3 --> Core["Core Business Handler<br/>(Pure Logic)"]
    Core --> Res(["Result / Response"])
```

#### All System Design Use Cases

| Use Case                            | Why Decorator Matters                                                                                        |
| :---------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **HTTP Middleware Stacks**          | Express, Koa, and Fastify compose `cors → helmet → auth → rateLimit → routeHandler` via decorators.          |
| **Resilience Wrappers**             | Wrap raw HTTP/gRPC calls with `withTimeout`, `withRetry`, and `withCircuitBreaker` layers cleanly.           |
| **Observability & Tracing**         | Inject OpenTelemetry spans, latency histograms, and audit logs without polluting domain logic.               |
| **Stream Compression & Encryption** | Pipe Node.js streams through `Gzip` and `AES Encryption` decorators (`readStream.pipe(gzip).pipe(encrypt)`). |

#### JavaScript Code Sample (Composable Functional Decorators)

In modern JavaScript, higher-order functions make decorators concise and composable:

```javascript
async function fetchInventory(sku) {
  if (Math.random() < 0.3) throw new Error("Transient timeout");
  return { sku, stock: 42 };
}

const withTiming =
  (label, fn) =>
  async (...args) => {
    const t0 = performance.now();
    try {
      return await fn(...args);
    } finally {
      console.log(
        `[Metric] ${label}: ${(performance.now() - t0).toFixed(1)}ms`
      );
    }
  };

const withRetry =
  (max, delayMs, fn) =>
  async (...args) => {
    for (let i = 1; i <= max; i++) {
      try {
        return await fn(...args);
      } catch (err) {
        if (i === max) throw err;
        await new Promise((r) => setTimeout(r, delayMs * 2 ** (i - 1)));
      }
    }
  };

const withTimeout =
  (ms, fn) =>
  async (...args) =>
    Promise.race([
      fn(...args),
      new Promise((_, rej) => setTimeout(() => rej(new Error("Timeout")), ms)),
    ]);

const resilientFetch = withTiming(
  "inventory.fetch",
  withRetry(3, 25, withTimeout(500, fetchInventory))
);
await resilientFetch("SKU-1001");
```

---

### 7. Facade Pattern {#7-facade-pattern}

**Concept:** Expose a **single simplified interface** that coordinates a complex subsystem of multiple services, reducing client chattiness and hiding orchestration details.

#### Architecture Diagram

```mermaid
flowchart LR
    Mobile["Mobile App"] -->|"1 call: POST /checkout"| BFF["CheckoutFacade<br/>(API Gateway / BFF)"]
    BFF -->|"1. Verify"| Auth["Auth Service"]
    BFF -->|"2. Check"| Inv["Inventory Service"]
    BFF -->|"3. Charge"| Pay["Payment Service"]
    BFF -->|"4. Notify"| Notif["Notification Service"]
```

#### All System Design Use Cases

| Use Case                                     | Why Facade Matters                                                                                                                       |
| :------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **API Gateway / BFF (Backend-for-Frontend)** | Prevents mobile apps from making 6 slow sequential HTTP round-trips over cellular networks; aggregates them on the server side.          |
| **Complex E-Commerce Checkout**              | Hides multi-service coordination (Fraud Check → Inventory Reservation → Payment Capture → Email Receipt) behind one `placeOrder()` call. |
| **Third-Party SDK Simplification**           | Exposes `uploadProfilePhoto(file)` while internally handling resize, format conversion, S3 upload, and CDN invalidation.                 |
| **Strangler Fig Legacy Facade**              | Sits in front of a monolith and gradually routes specific features to newly built microservices transparently.                           |

#### JavaScript Code Sample (Checkout Orchestration Facade)

```javascript
class CheckoutFacade {
  constructor({ auth, inventory, payment, notifications }) {
    Object.assign(this, { auth, inventory, payment, notifications });
  }

  async placeOrder({ authToken, items, paymentMethodId }) {
    const [user, inStock] = await Promise.all([
      this.auth.verifyToken(authToken),
      this.inventory.checkStock(items),
    ]);
    if (!inStock) throw new Error("Out of stock");

    const reservation = await this.inventory.reserve(items, user.id);
    try {
      const amountCents = items.reduce((s, i) => s + i.priceCents * i.qty, 0);
      const payment = await this.payment.charge({
        customerId: user.id,
        paymentMethodId,
        amountCents,
      });
      this.notifications.sendReceipt(user.email, payment.id).catch(() => {});
      return {
        orderId: reservation.orderId,
        transactionId: payment.id,
        status: "CONFIRMED",
      };
    } catch (err) {
      await this.inventory.release(reservation.id);
      throw err;
    }
  }
}
```

---

## Part 3: Behavioral Patterns {#part-3-behavioral-patterns}

Behavioral patterns control **communication, state transitions, and runtime algorithm selection** between decoupled components.

### 8. Observer Pattern (Pub/Sub) {#8-observer-pattern-pubsub}

**Concept:** A **Subject (Publisher)** emits events whenever state changes, and zero or more **Observers (Subscribers)** react independently—without the publisher knowing who is listening.

#### Architecture Diagram (Local Observer vs. Distributed Pub/Sub)

```mermaid
flowchart LR
    subgraph Local["In-Process: Node.js EventEmitter"]
        UC["UserService"] -->|"emit('USER_CREATED')"| EB(("EventBus"))
        EB --> E1["WelcomeEmailListener"]
        EB --> E2["AnalyticsListener"]
    end

    subgraph Distributed["Distributed: Kafka / RabbitMQ / Redis Pub/Sub"]
        OS["Order Microservice"] -->|"publish topic: orders"| Broker(("Message Broker"))
        Broker --> W1["Billing Service"]
        Broker --> W2["Shipping Service"]
        Broker --> W3["Search Indexer"]
    end
```

#### All System Design Use Cases

| Use Case                            | Why Observer / Pub-Sub Matters                                                                                               |
| :---------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **User Registration / Onboarding**  | `UserService` saves the user and returns `201 Created` fast; Email, CRM, and Analytics subscribers react asynchronously.     |
| **Event-Driven Microservices**      | Decouples `OrderService` from `Inventory`, `Shipping`, and `Loyalty` services via Kafka or RabbitMQ topics.                  |
| **Cache Invalidation Across Nodes** | When an admin updates a product, publish `PRODUCT_UPDATED` via Redis Pub/Sub so all API servers evict stale local L1 caches. |
| **Real-Time Feeds & WebSockets**    | Broadcast live chat messages, stock tickers, or sports scores to subscribed socket rooms.                                    |
| **Audit Logging & SIEM Compliance** | Independently stream security events (`LOGIN_FAILED`, `ROLE_CHANGED`) to immutable audit storage.                            |

#### JavaScript Code Sample (Error-Isolated EventBus with Unsubscribe)

In production Node.js services, a raw `EventEmitter` has two gotchas: uncaught errors in listeners can break emission, and forgotten listeners leak memory. Here is a safe, async-aware Observer EventBus:

```javascript
class SafeEventBus {
  #topics = new Map();

  subscribe(event, handler) {
    if (!this.#topics.has(event)) this.#topics.set(event, new Set());
    this.#topics.get(event).add(handler);
    return () => this.#topics.get(event)?.delete(handler); // unsubscribe
  }

  async publish(event, payload) {
    const listeners = this.#topics.get(event);
    if (!listeners?.size) return [];
    // Isolate errors per listener so one crash never breaks others
    return Promise.allSettled(
      [...listeners].map((fn) => Promise.resolve(fn(payload)))
    );
  }
}

const bus = new SafeEventBus();
const unsub = bus.subscribe("USER_REGISTERED", (u) =>
  console.log(`[Email] -> ${u.email}`)
);
bus.subscribe("USER_REGISTERED", (u) =>
  console.log(`[Analytics] +1 signup: ${u.id}`)
);

await bus.publish("USER_REGISTERED", {
  id: "usr_101",
  email: "dev@example.com",
});
unsub();
```

---

### 9. Strategy Pattern {#9-strategy-pattern}

**Concept:** Encapsulate interchangeable algorithms behind a common interface and swap them cleanly at runtime or via configuration—eliminating brittle `if / else if` chains.

#### Architecture Diagram

```mermaid
flowchart LR
    Ctx["StorageContext<br/>upload(file)"] -->|"delegates to active strategy"| Ifc{"StorageStrategy<br/>save(file)"}
    Ifc -->|"NODE_ENV === 'production'"| S3["AwsS3Strategy<br/>(Upload to Bucket)"]
    Ifc -->|"NODE_ENV === 'development'"| Disk["LocalDiskStrategy<br/>(Write to ./uploads)"]
    Ifc -->|"NODE_ENV === 'test'"| Mem["InMemoryStrategy<br/>(Store in Map)"]
```

#### All System Design Use Cases

| Use Case                                   | Why Strategy Matters                                                                                                 |
| :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **Authentication Providers (Passport.js)** | Swap between `JwtStrategy`, `GoogleOAuth2Strategy`, `SamlStrategy`, and `ApiKeyStrategy` on the same login pipeline. |
| **Environment-Aware File Storage**         | Save uploads to Local Disk in dev, In-Memory in unit tests, and AWS S3 / Cloudflare R2 in production.                |
| **Load Balancing & Routing**               | Switch between `RoundRobin`, `LeastConnections`, `WeightedRandom`, or `ConsistentHashing` dynamically.               |
| **Rate Limiting Algorithms**               | Pick `TokenBucket` (allows bursts), `SlidingWindow` (smooth precision), or `FixedWindow` per API tier.               |
| **Cache Eviction Policies**                | Configure `LRU` (Least Recently Used), `LFU` (Least Frequently Used), or `FIFO` in a cache engine.                   |
| **Dynamic Pricing & Tax Engines**          | Apply `BlackFridayDiscount`, `VipTierDiscount`, or `RegionalVatStrategy` without modifying checkout logic.           |

#### JavaScript Code Sample (Swappable Compression / Storage Strategy)

```javascript
class AwsS3StorageStrategy {
  constructor(bucket) {
    this.bucket = bucket;
  }
  async save(key, buf) {
    console.log(`[S3] ${buf.length}B -> s3://${this.bucket}/${key}`);
    return { url: `https://${this.bucket}.s3.amazonaws.com/${key}` };
  }
}

class LocalDiskStorageStrategy {
  constructor(dir) {
    this.dir = dir;
  }
  async save(key, buf) {
    console.log(`[Disk] ${buf.length}B -> ${this.dir}/${key}`);
    return { url: `file://${this.dir}/${key}` };
  }
}

class MediaUploadService {
  constructor(strategy) {
    this.strategy = strategy;
  }
  setStrategy(strategy) {
    this.strategy = strategy;
  }
  async uploadAvatar(userId, buf) {
    return this.strategy.save(`avatars/${userId}.webp`, buf);
  }
}

const strategy =
  process.env.NODE_ENV === "production"
    ? new AwsS3StorageStrategy("prod-assets")
    : new LocalDiskStorageStrategy("./tmp/uploads");

const uploader = new MediaUploadService(strategy);
await uploader.uploadAvatar("u-77", Buffer.from("img-bytes"));
```

---

### 10. Chain of Responsibility Pattern {#10-chain-of-responsibility-pattern}

**Concept:** Pass a request sequentially along a chain of independent handlers. Each handler inspects the request and either **processes & forwards** it (`next()`) or **short-circuits & rejects** it immediately.

#### Architecture Diagram

```mermaid
flowchart LR
    Req(["HTTP Request"]) --> H1["1. Auth Check"]
    H1 -->|"Valid Token"| H2["2. Rate Limiter"]
    H1 -->|"Invalid / Missing"| E1["401 Unauthorized"]

    H2 -->|"Under Quota"| H3["3. Schema Validator"]
    H2 -->|"Quota Exceeded"| E2["429 Too Many Requests"]

    H3 -->|"Valid Body"| H4["4. Business Controller"]
    H3 -->|"Bad Input"| E3["400 Bad Request"]
```

#### All System Design Use Cases

| Use Case                             | Why Chain of Responsibility Matters                                                                            |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| **API Gateway / Express Middleware** | Composable security & validation checks where each stage can halt bad traffic early.                           |
| **Multi-Tier Cache Lookup**          | Check `L1 In-Memory Cache` → if miss, check `L2 Redis` → if miss, query `L3 Primary DB` and backfill upstream. |
| **Fraud & Abuse Detection**          | Run fast cheap checks first (IP blocklist → velocity rule) before slow ML scoring models.                      |
| **Escalation & Fallback Chains**     | Try Primary Payment Gateway → Backup Gateway → Queue for Manual Review.                                        |

#### JavaScript Code Sample (Async Middleware / Filter Pipeline)

```javascript
class RequestPipeline {
  #handlers = [];
  use(fn) {
    this.#handlers.push(fn);
    return this;
  }

  async execute(ctx) {
    let idx = -1;
    const dispatch = async (i) => {
      if (i <= idx) throw new Error("next() called multiple times");
      idx = i;
      if (this.#handlers[i])
        await this.#handlers[i](ctx, () => dispatch(i + 1));
    };
    await dispatch(0);
    return ctx;
  }
}

const authCheck = async (ctx, next) => {
  if (!ctx.headers.authorization) {
    ctx.res = { status: 401 };
    return;
  }
  ctx.user = { id: "usr_42" };
  await next();
};

const rateLimit = async (ctx, next) => {
  if (ctx.count > 100) {
    ctx.res = { status: 429 };
    return;
  }
  await next();
};

const controller = async (ctx) => {
  ctx.res = { status: 201, owner: ctx.user.id };
};

const result = await new RequestPipeline()
  .use(authCheck)
  .use(rateLimit)
  .use(controller)
  .execute({ headers: { authorization: "Bearer jwt" }, count: 12 });
console.log(result.res); // { status: 201, owner: 'usr_42' }
```

---

### 11. Command Pattern {#11-command-pattern}

**Concept:** Encapsulate a request or action as a standalone **Command object** containing all parameters needed to execute, queue, log, retry, or **undo** it later.

#### Architecture Diagram

```mermaid
flowchart LR
    API["API Server"] -->|"Enqueue Command JSON"| Q[("Job Queue<br/>(SQS / BullMQ)")]
    Q --> Worker["Worker Process"]
    Worker -->|"Success"| Exec["command.execute()"]
    Worker -->|"Failure / Saga Rollback"| Undo["command.undo()"]
```

#### All System Design Use Cases

| Use Case                              | Why Command Matters                                                                                                     |
| :------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| **Background Job Queues**             | Serialize heavy jobs (`GeneratePdfCommand`, `TranscodeVideoCommand`) onto SQS/BullMQ/RabbitMQ for asynchronous workers. |
| **Distributed Saga Rollbacks**        | Pair every step with a compensating `undo()` command (e.g., `DebitAccountCommand` + `RefundAccountCommand`).            |
| **CQRS (Command Query Segregation)**  | Separate state-mutating `Command` payloads from read-only `Query` paths.                                                |
| **Audit Trails & Time-Travel Replay** | Persist every executed command so state can be audited or replayed after recovery.                                      |

#### JavaScript Code Sample (Transactional Command Queue with Rollback)

```javascript
class ReserveStockCmd {
  constructor(store, sku, qty) {
    Object.assign(this, { store, sku, qty, done: false });
  }
  async execute() {
    const left = this.store.get(this.sku) ?? 0;
    if (left < this.qty) throw new Error(`Out of stock: ${this.sku}`);
    this.store.set(this.sku, left - this.qty);
    this.done = true;
  }
  async undo() {
    if (this.done)
      this.store.set(this.sku, this.store.get(this.sku) + this.qty);
  }
}

class ChargeWalletCmd {
  constructor(wallets, uid, amt) {
    Object.assign(this, { wallets, uid, amt, done: false });
  }
  async execute() {
    const bal = this.wallets.get(this.uid) ?? 0;
    if (bal < this.amt) throw new Error(`Insufficient funds for ${this.uid}`);
    this.wallets.set(this.uid, bal - this.amt);
    this.done = true;
  }
  async undo() {
    if (this.done)
      this.wallets.set(this.uid, this.wallets.get(this.uid) + this.amt);
  }
}

async function runTransaction(commands) {
  const executed = [];
  try {
    for (const cmd of commands) {
      await cmd.execute();
      executed.push(cmd);
    }
    return { ok: true };
  } catch (err) {
    for (const cmd of executed.reverse()) await cmd.undo();
    return { ok: false, error: err.message };
  }
}

const stock = new Map([["LAPTOP-PRO", 5]]);
const wallets = new Map([["user-1", 100]]);
await runTransaction([
  new ReserveStockCmd(stock, "LAPTOP-PRO", 1),
  new ChargeWalletCmd(wallets, "user-1", 1500),
]);
console.log("Stock after rollback:", stock.get("LAPTOP-PRO")); // 5
```

---

### 12. State Pattern {#12-state-pattern}

**Concept:** Allow an object or service to alter its behavior completely when its internal state changes, replacing scattered status-checking conditionals with explicit, guarded state transitions.

#### Architecture Diagram (Circuit Breaker & Order State Machines)

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PAID : pay()
    PENDING --> CANCELLED : cancel()
    PAID --> SHIPPED : ship()
    PAID --> REFUNDED : refund()
    SHIPPED --> DELIVERED : deliver()
    DELIVERED --> [*]
    CANCELLED --> [*]
    REFUNDED --> [*]
```

#### All System Design Use Cases

| Use Case                                  | Why State Pattern Matters                                                                                   |
| :---------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| **Circuit Breakers**                      | Transitions cleanly between `CLOSED` (allow traffic), `OPEN` (fail fast), and `HALF_OPEN` (probe recovery). |
| **E-Commerce Order & Payment Lifecycles** | Guarantees an order cannot be shipped before payment or cancelled after delivery.                           |
| **Distributed Job / Task Runners**        | Manages states like `QUEUED → RUNNING → RETRYING → COMPLETED / DEAD_LETTER`.                                |
| **Network & Socket Connections**          | Handles `DISCONNECTED → CONNECTING → AUTHENTICATED → CLOSING` transitions cleanly.                          |

#### JavaScript Code Sample (Guarded Order State Machine)

```javascript
const TRANSITIONS = {
  PENDING: { pay: "PAID", cancel: "CANCELLED" },
  PAID: { ship: "SHIPPED", refund: "REFUNDED" },
  SHIPPED: { deliver: "DELIVERED" },
};

class OrderStateMachine {
  constructor(orderId) {
    this.orderId = orderId;
    this.state = "PENDING";
  }

  transition(action) {
    const next = TRANSITIONS[this.state]?.[action];
    if (!next)
      throw new Error(`Cannot "${action}" order in "${this.state}" state`);
    console.log(`[${this.orderId}] ${this.state} --(${action})--> ${next}`);
    return (this.state = next);
  }
}

const order = new OrderStateMachine("ORD-501");
order.transition("pay"); // PENDING -> PAID
order.transition("ship"); // PAID -> SHIPPED
```

---

## Pattern Comparison & Trade-Offs {#pattern-comparison-and-trade-offs}

Software engineers frequently confuse **Proxy**, **Decorator**, **Adapter**, **Facade**, **Factory**, and **Strategy** because their structural shapes look similar on paper. The critical difference lies in **intent**:

<TradeOffTable
  left-title="Confused Pair"
  left-tagline="Focus & Primary Intent"
  right-title="Key Architectural Distinction"
  right-tagline="How to Tell Them Apart in Interviews"
  :rows="[
    {
      label: 'Proxy vs. Decorator',
      left: 'Proxy controls access (caching, auth, rate-limit) using the same interface.',
      right: 'Decorator dynamically stacks extra behavior/layers onto an object.',
      why: 'A Proxy typically manages lifecycle/access to a target (like a Reverse Proxy or CDN cache), whereas Decorators compose enhancements like Express middleware or retry wrappers.'
    },
    {
      label: 'Adapter vs. Facade',
      left: 'Adapter translates one existing interface into another.',
      right: 'Facade builds a brand-new simplified interface over a complex subsystem.',
      why: 'Adapter makes incompatible things fit (e.g., XML legacy bank SDK -> JSON contract). Facade hides 5 microservice calls behind one API Gateway endpoint.'
    },
    {
      label: 'Factory vs. Strategy',
      left: 'Factory decides WHICH object to instantiate (Creational).',
      right: 'Strategy swaps HOW an operation executes at runtime (Behavioral).',
      why: 'They frequently pair together: a Factory creates the Strategy object based on config (e.g., Factory picks AwsS3Strategy vs LocalDiskStrategy).'
    },
    {
      label: 'Observer vs. Distributed Pub/Sub',
      left: 'Observer notifies in-process subscribers via memory references.',
      right: 'Pub/Sub routes serialized messages across machines via a Broker (Kafka, RabbitMQ).',
      why: 'Observer is fast and synchronous/in-process (EventEmitter), while Distributed Pub/Sub adds persistence, retries, consumer groups, and horizontal scaling.'
    }
  ]"
/>

---

## Micro-to-Macro Cheat Sheet {#micro-to-macro-cheat-sheet}

Use this reference when bridging code-level design and system-level architecture in interviews:

| Interview Question / Requirement                       | In-Process Design Pattern               | Distributed System Counterpart                     | Deep Dive                                                                     |
| :----------------------------------------------------- | :-------------------------------------- | :------------------------------------------------- | :---------------------------------------------------------------------------- |
| _"How do we avoid exhausting DB connections?"_         | **Singleton** (Shared Pool)             | **PgBouncer / RDS Proxy Pool**                     | § 1                                                                           |
| _"How do we support Stripe, PayPal, & local wallets?"_ | **Factory + Adapter**                   | **Payment Gateway Router + Anti-Corruption Layer** | § 2, § 5                                                                      |
| _"How do we speed up hot reads & prevent stampedes?"_  | **Proxy** (Cache + Singleflight)        | **CDN Edge + Redis Read-Through Cache**            | § 4                                                                           |
| _"How do we add auth, tracing, & retries uniformly?"_  | **Decorator + Chain of Responsibility** | **API Gateway Filter Chain + Istio Sidecar**       | § 6, § 10                                                                     |
| _"How should a mobile app load a complex dashboard?"_  | **Facade**                              | **Backend-for-Frontend (BFF) / API Gateway**       | § 7                                                                           |
| _"How do Order & Shipping services stay decoupled?"_   | **Observer** (`EventEmitter`)           | **Pub/Sub Event Bus (Kafka / RabbitMQ)**           | [System Design Connection](../09-design-patterns/system-design-connection.md) |
| _"How do we isolate & stop cascading failures?"_       | **State**                               | **Circuit Breaker + Bulkhead**                     | [Circuit Breakers](../09-design-patterns/circuit-breakers.md)                 |
| _"How do we handle multi-service rollbacks?"_          | **Command** (`execute` / `undo`)        | **Saga Pattern (Orchestrator)**                    | [Saga Pattern](../09-design-patterns/saga-pattern.md)                         |

---

## Interactive JavaScript Sandbox {#interactive-javascript-sandbox}

Run and experiment with a complete mini-architecture combining **Singleton (Config/Registry)** + **Factory** + **Strategy** + **Observer** directly in your browser. Click **Run Code** to trace the output!

<CodePlayground
  title="Patterns Combined: Factory + Strategy + Observer Event Pipeline"
  description="Simulate an order checkout pipeline using Factory (channel selection), Strategy (pricing rules), and Observer (decoupled event subscribers)."
  editor-height="360px"
  :code="[
    '// 1. STRATEGY PATTERN: Interchangeable pricing rules',
    'const PricingStrategies = {',
    '  standard: (amount) => amount,',
    '  vip: (amount) => Math.round(amount * 0.85),        // 15% off',
    '  launchPromo: (amount) => Math.max(0, amount - 500) // $5.00 off (cents)',
    '};',
    '',
    '// 2. FACTORY PATTERN: Instantiate channel notifier dynamically',
    'const NotifierFactory = {',
    '  create(channel) {',
    '    const channels = {',
    '      email: (to, msg) => log(\'[Email -> \' + to + \'] \' + msg),',
    '      sms: (to, msg) => log(\'[SMS -> \' + to + \'] \' + msg),',
    '      push: (to, msg) => log(\'[Push -> \' + to + \'] \' + msg)',
    '    };',
    '    if (!channels[channel]) throw new Error(\'Unknown channel: \' + channel);',
    '    return { send: channels[channel] };',
    '  }',
    '};',
    '',
    '// 3. OBSERVER PATTERN: Decoupled Event Bus',
    'class EventBus {',
    '  constructor() { this.listeners = {}; }',
    '  on(event, fn) {',
    '    this.listeners[event] = this.listeners[event] || [];',
    '    this.listeners[event].push(fn);',
    '  }',
    '  emit(event, data) {',
    '    (this.listeners[event] || []).forEach((fn) => fn(data));',
    '  }',
    '}',
    '',
    'const bus = new EventBus();',
    'bus.on(\'ORDER_PAID\', (order) => {',
    '  const notifier = NotifierFactory.create(order.channel);',
    '  notifier.send(order.contact, \'Paid $\' + (order.finalCents / 100).toFixed(2) + \' for #\' + order.id);',
    '});',
    'bus.on(\'ORDER_PAID\', (order) => {',
    '  log(\'[Analytics] Recorded conversion for tier: \' + order.tier);',
    '});',
    '',
    'function checkout({ id, subtotalCents, tier, channel, contact }) {',
    '  const priceFn = PricingStrategies[tier] || PricingStrategies.standard;',
    '  const finalCents = priceFn(subtotalCents);',
    '  log(\'--- Processing Order #\' + id + \' ---\');',
    '  bus.emit(\'ORDER_PAID\', { id, finalCents, tier, channel, contact });',
    '}',
    '',
    'checkout({ id: 101, subtotalCents: 5000, tier: \'vip\', channel: \'email\', contact: \'alex@dev.io\' });',
    'checkout({ id: 102, subtotalCents: 2000, tier: \'launchPromo\', channel: \'sms\', contact: \'+1-555-0199\' });'
  ].join('\n')"
/>

---

## Knowledge Check {#knowledge-check}

Test your intuition on choosing the right pattern for production systems:

<Quiz
  quiz-id="01-foundations-design-patterns"
  title="Design Patterns in System Design Quiz"
  description="Check your understanding of Creational, Structural, and Behavioral patterns and their distributed counterparts."
  :questions="[
    {
      id: 'dp-1',
      question: 'Which pattern prevents exhausting database connections across HTTP handlers in a single Node.js service?',
      options: ['Singleton Pattern (shared connection pool)', 'Builder Pattern', 'State Pattern', 'Adapter Pattern'],
      answer: 0,
      explanation: 'A Singleton ensures one shared connection pool manages a bounded number of open database connections across the process.'
    },
    {
      id: 'dp-2',
      question: 'You need to support Stripe, PayPal, and a legacy XML bank API using one consistent charge() signature in your Checkout service. Which two patterns fit best?',
      options: ['Singleton + State', 'Adapter + Factory', 'Builder + Observer', 'Memento + Visitor'],
      answer: 1,
      explanation: 'Adapters normalize the incompatible 3rd-party SDK signatures into a single interface, and a Factory instantiates the right adapter based on config or region.'
    },
    {
      id: 'dp-3',
      question: 'What is the distributed architecture counterpart of the in-process Observer pattern?',
      options: ['Database Sharding', 'Pub/Sub over a Message Broker (Kafka / RabbitMQ)', 'API Gateway Facade', 'SQL Query Builder'],
      answer: 1,
      explanation: 'Observer decouples a local Subject from Listeners in memory; Distributed Pub/Sub decouples producer and consumer microservices across the network using a message broker.'
    },
    {
      id: 'dp-4',
      question: 'Why does a Read-Through Cache / Reverse Proxy represent the Proxy pattern rather than the Adapter pattern?',
      options: [
        'It changes the method names of the backend API',
        'It keeps the exact same interface as the origin while controlling access and caching responses',
        'It merges 5 unrelated microservices into one',
        'It forces state transitions between OPEN and CLOSED'
      ],
      answer: 1,
      explanation: 'A Proxy exposes the same interface as the underlying target so callers use it transparently while it handles caching, auth, rate limiting, or coalescing.'
    },
    {
      id: 'dp-5',
      question: 'Which pattern cleanly models a Circuit Breaker switching between CLOSED, OPEN, and HALF_OPEN behaviors?',
      options: ['State Pattern', 'Builder Pattern', 'Singleton Pattern', 'Facade Pattern'],
      answer: 0,
      explanation: 'The State pattern encapsulates state-specific behavior and guards valid transitions such as CLOSED -> OPEN -> HALF_OPEN -> CLOSED.'
    }
  ]"
/>

---

## Next Steps

Now that you understand how in-process patterns work inside services, explore how they scale into full distributed architecture patterns:

- ➡️ **Next in Level 1:** [System Design Interview Patterns](./system-design-patterns.md) — Circuit Breaker, Saga, Retry with Exponential Backoff, Sidecar, CQRS, and Bulkhead.
- 🔗 **Deep Dive:** [Connecting System Design with Design Patterns](../09-design-patterns/system-design-connection.md) — How Observer evolves into distributed Pub/Sub.
- 📘 **Full Catalog:** [Level 9 — Design Patterns Reference](../09-design-patterns/design-patterns-in-system-design.md) — Complete GoF + distributed systems reference.
