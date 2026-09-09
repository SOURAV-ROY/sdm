---
title: README
related:
  - microservices/distributed-systems
  - microservices/docker
  - microservices/grpc
  - microservices/model-context-protocol
  - microservices/role-menu-permission
---

# 🔧 Level 6 — Microservices Architecture

<DifficultyBadge level="intermediate" />

> Breaking monoliths apart — and the trade-offs that come with it.

Microservices architecture splits a large application into **small, independent services**. Each service owns one business capability, runs in its own process, and can be deployed, scaled, and maintained on its own.

Think of it like a restaurant kitchen: instead of one chef doing everything (monolith), you have specialists — grill, pastry, drinks — each with their own station and tools, coordinated by a head chef (API Gateway).

---

## 📚 Table of Contents

1. [What Are Microservices?](#61-what-are-microservices)
2. [Monolith vs Microservices](#62-monolith-vs-microservices)
3. [Anatomy of a Microservices System](#63-anatomy-of-a-microservices-system)
4. [API Gateway](#64-api-gateway)
5. [How Services Communicate](#65-how-services-communicate)
6. [Real-World Example: E-Commerce Order Flow](#66-real-world-example-e-commerce-order-flow)
7. [Service Discovery](#67-service-discovery)
8. [Circuit Breaker Pattern](#68-circuit-breaker-pattern)
9. [Data Management — Database per Service](#69-data-management--database-per-service)
10. [Service Mesh (Istio / Linkerd)](#610-service-mesh-istio--linkerd)
11. [When to Use (and When Not To)](#611-when-to-use-and-when-not-to)
12. [Trade-offs — The Honest Picture](#612-trade-offs--the-honest-picture)
13. [Checklist Before Moving On](#checklist-before-moving-on)

---

## 6.1 What Are Microservices? {#61-what-are-microservices}

A **monolith** is one big deployable unit:

- One codebase
- One database (usually)
- One deployment

A **microservices** system is many small deployable units:

- One service per business domain (Auth, Orders, Payments, etc.)
- **Database per service** — each team owns its data
- Independent deployments and scaling

```mermaid
graph TD
    subgraph Monolith["🏢 Monolith"]
        M[Single Application]
        M --> Auth[Auth Module]
        M --> Orders[Order Module]
        M --> Email[Email Module]
        M --> DB[(One Shared Database)]
    end

    subgraph Microservices["🌐 Microservices"]
        AS[Auth Service] --> ADB[(Auth DB)]
        OS[Order Service] --> ODB[(Order DB)]
        ES[Email Service] --> EDB[(Email DB)]
    end
```

> [!TIP]
> **Rule of thumb:** Start with a monolith. Move to microservices when team size, scale, or deployment pain justify the operational cost. Interviewers love hearing this — it shows maturity, not hype.

---

## 6.2 Monolith vs Microservices {#62-monolith-vs-microservices}

### Architecture Comparison

```mermaid
flowchart LR
    subgraph MONO["❌ Monolith"]
        direction TB
        M_ALL["Single deployable unit\n───────────────\nUser · Order · Payment\nEmail · Analytics\n───────────────\nOne DB · One process"]
        M_PROB["Problems at scale:\n• Deploy everything to change one module\n• One bug can crash the whole app\n• Can't scale modules independently"]
    end

    subgraph MICRO["✅ Microservices"]
        direction TB
        SVC1["User Service"]
        SVC2["Order Service"]
        SVC3["Payment Service"]
        SVC4["Email Service"]
        M_PROS["Benefits:\n• Deploy, scale, and fail independently\n• Each team owns their service\n• Different tech stacks per service"]
    end

    style MONO fill:#fee2e2,stroke:#ef4444
    style MICRO fill:#dcfce7,stroke:#22c55e
```

|                       | Monolith              | Microservices              |
| --------------------- | --------------------- | -------------------------- |
| **Simplicity**        | ✅ Simple             | ❌ Complex                 |
| **Scaling**           | ❌ Scale all          | ✅ Scale specific services |
| **Deployment**        | ✅ One deploy         | ❌ Many deploys            |
| **Tech diversity**    | ❌ One stack          | ✅ Best tool per service   |
| **Failure isolation** | ❌ One bug = all down | ✅ Isolated failures       |
| **Team ownership**    | ❌ Shared codebase    | ✅ Clear ownership         |

### The Trade-off in One Line

```text
Monolith:       Simple to develop, test, and deploy at small scale.
                Painful at large scale (tight coupling, team bottlenecks).

Microservices:  Complex to operate (networking, discovery, observability).
                Essential at FAANG scale (hundreds of services, thousands of engineers).
```

---

## 6.3 Anatomy of a Microservices System {#63-anatomy-of-a-microservices-system}

Here is the full picture of how the pieces fit together. Clients never call microservices directly — they go through the **API Gateway**.

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        WEB[Web App]
        MOB[Mobile App]
    end

    subgraph Edge["Edge Layer"]
        GW[API Gateway]
    end

    subgraph Services["Microservices"]
        US[User Service]
        OS[Order Service]
        PS[Payment Service]
        IS[Inventory Service]
        NS[Notification Service]
    end

    subgraph Infra["Infrastructure"]
        SD[Service Discovery]
        MQ[Message Queue]
        CACHE[Redis Cache]
    end

    WEB --> GW
    MOB --> GW

    GW --> US
    GW --> OS
    GW --> PS

    OS --> IS
    OS --> PS
    OS --> MQ
    MQ --> NS

    US --> SD
    OS --> SD
    PS --> SD

    OS --> CACHE
```

### Key Building Blocks

| Component                | Role                                                            |
| ------------------------ | --------------------------------------------------------------- |
| **API Gateway**          | Single entry point; handles auth, rate limiting, routing        |
| **Service Discovery**    | Services find each other dynamically (Consul, Eureka, K8s DNS)  |
| **Message Queue**        | Async communication (Kafka, RabbitMQ, SQS)                      |
| **Circuit Breaker**      | Stops cascading failures when a service is down                 |
| **Service Mesh**         | Handles networking (mTLS, retries, tracing) via sidecar proxies |
| **Database per Service** | Each service owns its data — no shared tables across services   |

---

## 6.4 API Gateway {#64-api-gateway}

The **API Gateway** is the single entry point for all client requests. It handles cross-cutting concerns so individual services stay focused on business logic.

### What an API Gateway Does

```mermaid
flowchart TD
    MOBILE(["📱 Mobile App"])
    WEB(["🖥️ Web Browser"])
    PARTNER(["🏢 Partner API"])

    subgraph GW["🌐 API Gateway\n(Kong / AWS API Gateway / Nginx / Envoy)"]
        AUTH_M["🔐 Authentication\n& Authorization"]
        RATE_M["⏱️ Rate Limiting"]
        ROUTE_M["🗺️ Request Routing"]
        TRANS_M["🔄 Protocol Translation"]
        LOG_M["📊 Logging & Observability"]
        LB_M["⚖️ Load Balancing"]
    end

    subgraph SERVICES["Internal Microservices"]
        US["User Service"]
        OS["Order Service"]
        PS["Payment Service"]
        NS["Notification Service"]
    end

    MOBILE --> GW
    WEB --> GW
    PARTNER --> GW

    GW -->|"GET /users/*"| US
    GW -->|"POST /orders/*"| OS
    GW -->|"POST /payments/*"| PS
    GW -->|"POST /notify/*"| NS

    style GW fill:#0ea5e9,color:#fff,stroke:none
```

### Request Flow

```mermaid
sequenceDiagram
    participant Client as 📱 Mobile/Web App
    participant GW as 🛡️ API Gateway
    participant Auth as 🔐 Auth Service
    participant OS as 🛒 Order Service

    Client->>GW: POST /orders (JWT token)
    GW->>GW: Rate limit check
    GW->>Auth: Validate JWT
    Auth-->>GW: user_id: 42
    GW->>OS: CreateOrder(user_id, items)
    OS-->>GW: order_id: 789
    GW-->>Client: 201 Created
```

### API Gateway vs Load Balancer

| Feature                  | Load Balancer                       | API Gateway                            |
| ------------------------ | ----------------------------------- | -------------------------------------- |
| **Purpose**              | Distribute traffic across instances | Smart routing + cross-cutting concerns |
| **Auth**                 | ❌ No                               | ✅ Yes                                 |
| **Rate limiting**        | ❌ No                               | ✅ Yes                                 |
| **Protocol translation** | ❌ No                               | ✅ Yes (REST ↔ gRPC)                   |
| **Routing**              | By IP/port                          | By URL path, method, header            |

### Gateway Routing (JavaScript Example)

Using `express` and `http-proxy-middleware`:

```javascript
const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const app = express();

// Log every request
app.use((req, res, next) => {
  console.log(`[GATEWAY] ${req.method} ${req.path}`);
  next();
});

// Route paths to the right microservice
app.use("/auth", createProxyMiddleware({ target: "http://auth-service:3001" }));
app.use(
  "/orders",
  createProxyMiddleware({ target: "http://order-service:3002" })
);
app.use(
  "/payments",
  createProxyMiddleware({ target: "http://payment-service:3003" })
);

app.listen(8080);
```

---

## 6.5 How Services Communicate {#65-how-services-communicate}

Services talk to each other in two main ways: **synchronously** (wait for a response) or **asynchronously** (fire and forget).

### Communication Styles

```mermaid
graph LR
    subgraph Sync["Synchronous (REST / gRPC)"]
        S1[Client] -- "Wait for Result" --> S2[Service]
    end

    subgraph Async["Asynchronous (Pub/Sub)"]
        A1[Service A] -- "Emit Event" --> MQ[Message Queue]
        MQ -- "Notify" --> A2[Service B]
        MQ -- "Notify" --> A3[Service C]
    end
```

### Synchronous — REST vs gRPC

|               | REST + JSON           | gRPC + Protobuf             |
| ------------- | --------------------- | --------------------------- |
| **Best for**  | Public APIs, browsers | Internal service-to-service |
| **Speed**     | Good                  | Faster (binary, HTTP/2)     |
| **Debugging** | Easy (human-readable) | Harder (needs tooling)      |
| **Contract**  | Implicit              | Strict `.proto` schema      |

> [!INFO]
> For a deep dive on when to pick gRPC over REST, see [gRPC — When & Why to Use It](./grpc.md).
>
> For a deep dive on connecting AI clients to external microservices and tools using a unified client-server interface, see [Model Context Protocol (MCP)](./model-context-protocol.md).

### Asynchronous — Events & Message Queues

The caller publishes an event and moves on. Other services react when ready.

**Good for:** notifications, analytics, search indexing — anything that does not need an immediate response.

**Trade-off:** You get **eventual consistency** instead of instant consistency. That is usually fine for emails and dashboards, but not for payment confirmation.

> [!TIP]
> Level 5 covers messaging in depth: [Messaging & Event-Driven Architecture](../05-messaging/README).

---

## 6.6 Real-World Example: E-Commerce Order Flow {#66-real-world-example-e-commerce-order-flow}

Imagine a marketplace like Amazon, Shopify, or Daraz. Here is how microservices handle **"User places an order"** — a flow everyone can relate to.

### Service Breakdown

| Service          | Responsibility        | Database                   |
| ---------------- | --------------------- | -------------------------- |
| **Product**      | Catalog, search       | PostgreSQL + Elasticsearch |
| **User**         | Accounts, addresses   | PostgreSQL                 |
| **Order**        | Order lifecycle       | PostgreSQL                 |
| **Inventory**    | Stock levels          | PostgreSQL + Redis         |
| **Payment**      | Card, wallet, refunds | PostgreSQL                 |
| **Notification** | Email, SMS, push      | None (stateless)           |

### High-Level Architecture

```mermaid
flowchart TB
    User([Customer]) --> GW[API Gateway]

    GW --> Product[Product Service]
    GW --> Order[Order Service]

    Order --> Inventory[Inventory Service]
    Order --> Payment[Payment Service]
    Order --> MQ[Kafka]

    MQ --> Notification[Notification Service]
    MQ --> Analytics[Analytics Service]

    Product --> PDB[(Product DB)]
    Order --> ODB[(Order DB)]
    Inventory --> IDB[(Inventory DB)]
    Payment --> PayDB[(Payment DB)]
```

### Step-by-Step: Placing an Order

```mermaid
sequenceDiagram
    participant U as Customer
    participant GW as API Gateway
    participant O as Order Service
    participant I as Inventory Service
    participant P as Payment Service
    participant K as Kafka
    participant N as Notification Service

    U->>GW: POST /orders { items, paymentMethod }
    GW->>O: CreateOrder()

    O->>I: ReserveStock(productId, qty)
    alt Stock available
        I-->>O: Reserved ✅
    else Out of stock
        I-->>O: 409 Conflict ❌
        O-->>GW: Order failed
        GW-->>U: 409 Out of stock
    end

    O->>P: ChargePayment(amount, method)
    alt Payment success
        P-->>O: Payment confirmed ✅
        O->>O: Save order as CONFIRMED
        O->>K: Publish OrderPlaced event
        K->>N: Consume event
        N->>U: Send confirmation email/SMS
        O-->>GW: 201 Created
        GW-->>U: Order confirmed
    else Payment failed
        P-->>O: Payment declined ❌
        O->>I: ReleaseStock()
        O-->>GW: 402 Payment failed
        GW-->>U: Try again
    end
```

### Example API Request

```http
POST /api/v1/orders
Authorization: Bearer <jwt>
```

```json
{
  "items": [{ "productId": "P-101", "quantity": 2, "price": 1200 }],
  "shippingAddressId": "ADDR-55",
  "paymentMethod": "card",
  "idempotencyKey": "uuid-client-generated-key"
}
```

> [!IMPORTANT]
> The **`idempotencyKey`** prevents double-charging. If the mobile app retries after a timeout, the server recognizes the duplicate key and returns the original response instead of creating a second order.

### Why Microservices Here?

| Problem                        | Microservices Solution           |
| ------------------------------ | -------------------------------- |
| Product browsing is read-heavy | Scale Product + cache separately |
| Payments need strict isolation | Own service + own database       |
| Flash sales spike orders 10×   | Scale Order + Inventory only     |
| Notifications can lag slightly | Async via Kafka — no blocking    |

> [!TIP]
> Want the full production case study with capacity math, saga patterns, and deployment? See [E-Commerce Microservices Case Study](../08-case-studies/04-ecommerce-microservices).

---

## 6.7 Service Discovery {#67-service-discovery}

In the cloud, service IP addresses change constantly — containers restart, auto-scaling adds new instances. **Service Discovery** lets services find each other without hard-coded URLs.

```mermaid
sequenceDiagram
    participant OS as Order Service
    participant SR as Service Registry
    participant IS as Inventory Service

    IS->>SR: Register inventory-service @ 10.0.0.5:3003
    IS->>SR: Heartbeat every 10s

    OS->>SR: Lookup inventory-service
    SR-->>OS: [10.0.0.5:3003, 10.0.0.8:3003]
    OS->>IS: POST /reserve (pick one instance)
```

**Common tools:** Consul, Eureka, etcd. **Kubernetes** does this automatically via DNS: `inventory-service.default.svc.cluster.local`.

### Client-Side Discovery (JavaScript Example)

```javascript
async function callOrderService() {
  // 1. Fetch available instances from registry (e.g. Consul)
  const instances = await serviceRegistry.get("order-service");
  // Example: ["10.0.0.1:3001", "10.0.0.2:3001"]

  // 2. Pick one instance (simple random load balancing)
  const target = instances[Math.floor(Math.random() * instances.length)];

  // 3. Make the call
  return fetch(`http://${target}/orders`);
}
```

---

## 6.8 Circuit Breaker Pattern {#68-circuit-breaker-pattern}

If the Payment Service is slow or down, the Order Service should **not** keep hammering it and drag the whole system down. The **Circuit Breaker** acts like an electrical fuse — it trips open when failures exceed a threshold.

### State Transitions

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN : Failure Count > Threshold
    OPEN --> HALF_OPEN : Wait Timeout
    HALF_OPEN --> CLOSED : Success (Test Pass)
    HALF_OPEN --> OPEN : Failure (Test Fail)
```

| State         | Behavior                                                  |
| ------------- | --------------------------------------------------------- |
| **CLOSED**    | Normal — requests go through                              |
| **OPEN**      | Service is down — return fallback immediately, no waiting |
| **HALF_OPEN** | Try one test request to see if the service recovered      |

### Logic (JavaScript Example)

```javascript
class CircuitBreaker {
  constructor(requestFunc) {
    this.requestFunc = requestFunc;
    this.state = "CLOSED";
    this.failures = 0;
  }

  async exec() {
    if (this.state === "OPEN") {
      return { fallback: true, message: "Payment service unavailable" };
    }

    try {
      const data = await this.requestFunc();
      this.failures = 0;
      this.state = "CLOSED";
      return data;
    } catch (err) {
      this.failures++;
      if (this.failures > 3) {
        this.state = "OPEN";
        setTimeout(() => (this.state = "HALF_OPEN"), 5000);
      }
      throw err;
    }
  }
}
```

> [!TIP]
> More on circuit breakers in production: [Circuit Breakers Pattern](../09-design-patterns/circuit-breakers.md).

---

## 6.9 Data Management — Database per Service {#69-data-management--database-per-service}

Each microservice owns its data. **No direct SQL joins across services** — if Order Service needs stock info, it calls Inventory Service's API.

```mermaid
graph LR
    OS[Order Service] --> ODB[(orders table)]
    IS[Inventory Service] --> IDB[(stock table)]
    PS[Payment Service] --> PDB[(payments table)]

    OS -. "API call, not SQL join" .-> IS
    OS -. "API call" .-> PS
```

### The Hard Part: No ACID Across Services

In a monolith, one database transaction can update orders and inventory atomically. In microservices, that is gone. You need patterns to stay consistent.

| Pattern                    | Use Case                                              |
| -------------------------- | ----------------------------------------------------- |
| **Saga**                   | Multi-step workflows with compensating rollback steps |
| **Event Sourcing**         | Rebuild state from an immutable event log             |
| **Idempotency keys**       | Safe retries on payment and order APIs                |
| **2PC (Two-Phase Commit)** | Rare — too slow and brittle for microservices         |

### Saga Example — Order Fails After Payment Declined

```text
Step 1: Reserve inventory     ✅ success
Step 2: Charge payment      ❌ fails
Step 3: Compensate          → Release inventory (rollback)
```

```mermaid
sequenceDiagram
    participant O as Order Service
    participant I as Inventory Service
    participant P as Payment Service

    O->>I: ReserveStock()
    I-->>O: Reserved ✅
    O->>P: ChargePayment()
    P-->>O: Declined ❌
    O->>I: ReleaseStock()
    I-->>O: Released ✅
    Note over O: Order marked FAILED — no money charged, stock restored
```

> [!WARNING]
> Never share one database between two microservices. It creates hidden coupling — two teams editing the same tables, schema conflicts, and you lose independent deployment.

---

## 6.10 Service Mesh (Istio / Linkerd) {#610-service-mesh-istio--linkerd}

At large scale (Netflix, Uber), networking logic moves into **sidecar proxies** so application code stays clean. A **service mesh** handles encryption, retries, and tracing at the infrastructure level.

```mermaid
graph LR
    subgraph ServiceA["Service A Container"]
        A[App Code] --- SA[Sidecar Proxy]
    end
    subgraph ServiceB["Service B Container"]
        SB[Sidecar Proxy] --- B[App Code]
    end
    SA -- "mTLS + Tracing" --> SB
```

**Sidecars handle:**

- Mutual TLS encryption between services
- Automatic retries and timeouts
- Distributed tracing (Jaeger, Zipkin)
- Traffic splitting for canary deployments

> [!INFO]
> You do not need a service mesh on day one. Most teams add it after they have 20+ services and networking code is duplicated everywhere.

---

## 6.11 When to Use (and When Not To) {#611-when-to-use-and-when-not-to}

### ✅ Use Microservices When

- Multiple teams need to deploy **independently**
- Different parts of the system have **very different scale** profiles (search vs payments)
- You need **fault isolation** for critical paths
- You want **polyglot services** — different languages per domain

### ❌ Avoid Microservices When

- Team is small (**< 10 engineers**)
- Product is still finding product-market fit
- You lack strong DevOps / observability practices
- Domain boundaries are unclear

### Quick Decision Guide

```text
Small startup (5 engineers):      Monolith is usually better
Mid-size (20–50 engineers):         Start splitting hot domains
FAANG scale (1000+ engineers):        Microservices are essential
```

---

## 6.12 Trade-offs — The Honest Picture {#612-trade-offs--the-honest-picture}

### Benefits

- **Independent scaling** — scale Payment during sales, not Email
- **Independent deployment** — ship Order Service without touching User Service
- **Team autonomy** — each team owns one service end-to-end
- **Technology freedom** — Go for payments, Node for API, Python for ML
- **Fault isolation** — Email down does not break checkout

### Costs

- **Distributed complexity** — network failures, latency, partial failures
- **Data consistency** — no simple transactions across services
- **Observability** — need tracing, centralized logging, metrics
- **DevOps overhead** — CI/CD per service, Kubernetes, service mesh
- **Testing** — integration tests across services are harder

---

## ✅ Checklist Before Moving On {#checklist-before-moving-on}

- [ ] I can explain what microservices are in plain language
- [ ] I can compare monolith vs microservices with real trade-offs
- [ ] I know what an API Gateway does (auth, routing, rate limiting)
- [ ] I understand sync (REST/gRPC) vs async (Kafka/events) communication
- [ ] I can walk through an e-commerce order flow step by step
- [ ] I can describe the Circuit Breaker pattern (CLOSED → OPEN → HALF_OPEN)
- [ ] I understand database-per-service and the Saga compensation pattern
- [ ] I know when **not** to use microservices

---

## 📖 Related Reading

| Topic                           | Link                                                                      |
| ------------------------------- | ------------------------------------------------------------------------- |
| gRPC for internal communication | [gRPC — When & Why](./grpc.md)                                            |
| Model Context Protocol (MCP)    | [MCP — AI-Tool Standard](./model-context-protocol.md)                     |
| Messaging & event-driven design | [Level 5 — Messaging](../05-messaging/README)                             |
| E-commerce full case study      | [E-Commerce Microservices](../08-case-studies/04-ecommerce-microservices) |
| Circuit breaker deep dive       | [Circuit Breakers](../09-design-patterns/circuit-breakers.md)             |
| Saga pattern                    | [Saga Pattern](../09-design-patterns/saga-pattern.md)                     |
| Interview prep                  | [Microservices — Interview Guide](../12-interview-prep/microservices.md)  |

---

➡️ **Next:** [Level 7 — Real-World Systems](../07-real-world-systems/)
