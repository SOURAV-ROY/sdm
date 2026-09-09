---
title: Microservices
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Microservices Architecture — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Very High** — Understanding how services talk to each other, how clients find them, and how traffic enters the system is fundamental to every large-scale design.

---

## Monolith vs. Microservices

```mermaid
flowchart LR
    subgraph MONO["❌ Monolith"]
        direction TB
        M_ALL["Single deployable unit\n───────────────\nUser Module\nOrder Module\nPayment Module\nEmail Module\nAnalytics Module\n───────────────\nOne DB · One process"]
        M_PROB["Problems at scale:\n• Deploy everything to change one module\n• One bug can crash the whole app\n• Can't scale modules independently\n• Tech stack locked to one language"]
    end

    subgraph MICRO["✅ Microservices"]
        direction TB
        SVC1["User\nService"]
        SVC2["Order\nService"]
        SVC3["Payment\nService"]
        SVC4["Email\nService"]
        SVC5["Analytics\nService"]
        M_PROS["Benefits:\n• Deploy, scale, and fail independently\n• Each team owns their service\n• Different tech stacks per service\n• Fault isolation"]
    end

    style MONO fill:#fee2e2,stroke:#ef4444
    style MICRO fill:#dcfce7,stroke:#22c55e
```

**The trade-off:**

```
Monolith:       Simple to develop, test, and deploy at small scale
                Painful at large scale (tight coupling, team bottlenecks)

Microservices:  Complex to operate (networking, discovery, observability)
                Essential at FAANG scale (hundreds of services, thousands of engineers)
```

---

## API Gateway

The API Gateway is the **single entry point** for all client traffic into a microservice system.

### What an API Gateway Does

```mermaid
flowchart TD
    MOBILE(["📱 Mobile App"])
    WEB(["🖥️ Web Browser"])
    PARTNER(["🏢 Partner API"])

    subgraph GW["🌐 API Gateway\n(Kong / AWS API Gateway / Nginx / Envoy)"]
        AUTH_M["🔐 Authentication\n& Authorization\n(JWT/OAuth2 validation)"]
        RATE_M["⏱️ Rate Limiting\n(100 req/sec per user)"]
        ROUTE_M["🗺️ Request Routing\n(URL → service mapping)"]
        TRANS_M["🔄 Protocol Translation\n(REST → gRPC)"]
        LOG_M["📊 Logging &\nObservability"]
        LB_M["⚖️ Load Balancing\nacross service instances"]
    end

    subgraph SERVICES["Internal Microservices"]
        US["User Service\n:8001"]
        OS["Order Service\n:8002"]
        PS["Payment Service\n:8003"]
        NS["Notification Service\n:8004"]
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

### API Gateway Request Flow

```mermaid
sequenceDiagram
    participant C as 📱 Client
    participant GW as 🌐 API Gateway
    participant AUTH as 🔐 Auth Service
    participant SVC as ⚙️ Order Service
    participant CACHE as 🔴 Redis

    C->>GW: POST /orders\nAuthorization: Bearer <JWT>

    Note over GW: Step 1 — Rate limit check
    GW->>CACHE: INCR rate:user:42:min
    CACHE-->>GW: 47 (under limit ✅)

    Note over GW: Step 2 — Auth validation
    GW->>AUTH: ValidateToken(JWT)
    AUTH-->>GW: { user_id: 42, role: "customer" }

    Note over GW: Step 3 — Route to service
    GW->>SVC: CreateOrder({ user_id:42, items:[...] })
    SVC-->>GW: { order_id: 789, status: "pending" }

    GW-->>C: 201 Created\n{ order_id: 789 }
```

### API Gateway vs. Load Balancer

| Feature                    | Load Balancer                       | API Gateway                            |
| -------------------------- | ----------------------------------- | -------------------------------------- |
| **Purpose**                | Distribute traffic across instances | Smart routing + cross-cutting concerns |
| **OSI Layer**              | L4 (TCP) or L7 (HTTP)               | L7 (HTTP/gRPC)                         |
| **Auth**                   | ❌ No                               | ✅ Yes                                 |
| **Rate limiting**          | ❌ No                               | ✅ Yes                                 |
| **Protocol translation**   | ❌ No                               | ✅ Yes (REST↔gRPC)                     |
| **Request transformation** | ❌ No                               | ✅ Yes                                 |
| **Routing granularity**    | By IP/port                          | By URL path, method, header            |
| **Examples**               | AWS NLB, Nginx, HAProxy             | Kong, AWS API GW, Apigee, Envoy        |

> **Use both:** LB distributes traffic across API Gateway instances. API Gateway then routes to the correct microservice.

---

## Service Discovery

In a dynamic environment, service instances come and go (autoscaling, deployments). **Service Discovery** solves: _"How does Service A find the current IP:port of Service B?"_

### The Problem

```mermaid
flowchart LR
    subgraph STATIC["❌ Static Configuration (Doesn't Scale)"]
        direction TB
        CFG["Order Service config:\nPAYMENT_HOST=192.168.1.10:8003\n\nBut what if Payment Service:\n• Scales to 5 instances?\n• Restarts on a new IP?\n• Crashes and moves to a new pod?\n→ Config is stale immediately"]
    end

    subgraph DYNAMIC["✅ Service Discovery (Dynamic)"]
        direction TB
        SD["Service Registry\n(Consul / Eureka / etcd / k8s DNS)\n\nOrder Service asks:\n'Where is Payment Service right now?'\n→ Gets: [192.168.1.10, 192.168.1.11, 192.168.1.12]\n→ Always up-to-date ✅"]
    end

    style STATIC fill:#fee2e2,stroke:#ef4444
    style DYNAMIC fill:#dcfce7,stroke:#22c55e
```

### Client-Side vs. Server-Side Discovery

```mermaid
flowchart TD
    subgraph CLIENT_SIDE["Client-Side Discovery\n(e.g., Netflix Eureka + Ribbon)"]
        direction LR
        CS_CLIENT["Order Service\n(client)"]
        CS_REG["Service Registry\n(Eureka)"]
        CS_PAY1["Payment\nInstance 1"]
        CS_PAY2["Payment\nInstance 2"]

        CS_CLIENT -->|"1. Query registry\n'Where is Payment?'"| CS_REG
        CS_REG -->|"2. Return: [IP1, IP2]"| CS_CLIENT
        CS_CLIENT -->|"3. Load-balance\n& call directly"| CS_PAY1

        CS_NOTE["Client is responsible for:\n• Querying the registry\n• Load balancing\n• Retry logic"]
    end

    subgraph SERVER_SIDE["Server-Side Discovery\n(e.g., AWS ALB + ECS / Kubernetes)"]
        direction LR
        SS_CLIENT["Order Service\n(client)"]
        SS_LB["Load Balancer\n(ALB / k8s Service)"]
        SS_REG["Service Registry\n(k8s etcd)"]
        SS_PAY1["Payment\nInstance 1"]
        SS_PAY2["Payment\nInstance 2"]

        SS_CLIENT -->|"1. Call 'payment-service'"| SS_LB
        SS_LB -->|"2. Lookup registry"| SS_REG
        SS_REG -->|"3. Return instances"| SS_LB
        SS_LB -->|"4. Route to instance"| SS_PAY1

        SS_NOTE["LB handles registry + routing.\nClient just calls a stable DNS name."]
    end

    style CLIENT_SIDE fill:#dbeafe,stroke:#3b82f6
    style SERVER_SIDE fill:#dcfce7,stroke:#22c55e
```

### Service Registration & Health Checks

```mermaid
sequenceDiagram
    participant SVC as ⚙️ Payment Service
    participant REG as 📋 Service Registry (Consul)
    participant CLIENT as 🔄 Order Service

    Note over SVC,REG: Service Startup — Registration
    SVC->>REG: Register({ name:"payment", ip:"10.0.1.5", port:8003, ttl:30s })
    REG-->>SVC: ✅ Registered

    Note over SVC,REG: Heartbeat — Health Check
    loop Every 10 seconds
        SVC->>REG: Heartbeat (I'm alive)
        REG-->>SVC: ✅ Acknowledged
    end

    Note over SVC,REG: Service crash — no heartbeat
    REG->>REG: TTL expired (30s no heartbeat)
    REG->>REG: Mark 10.0.1.5:8003 as UNHEALTHY
    REG->>REG: Remove from service list

    CLIENT->>REG: Discover payment-service
    REG-->>CLIENT: [10.0.1.6:8003, 10.0.1.7:8003]
    Note over CLIENT: 10.0.1.5 not returned — already removed ✅
```

### Service Discovery Tools

| Tool               | Type                      | Used By                | Notes                                       |
| ------------------ | ------------------------- | ---------------------- | ------------------------------------------- |
| **Consul**         | Client-side + Server-side | HashiCorp ecosystem    | Health checks, KV store, multi-DC           |
| **Eureka**         | Client-side               | Netflix / Spring Cloud | Simple, Java-centric                        |
| **etcd**           | Key-value store           | Kubernetes             | Kubernetes uses etcd under the hood         |
| **Kubernetes DNS** | Server-side               | k8s environments       | `payment-service.default.svc.cluster.local` |
| **AWS Cloud Map**  | Server-side               | AWS ECS/EKS            | Managed, integrated with ALB                |
| **Zookeeper**      | Coordination              | Kafka, older systems   | More complex, being replaced                |

---

## RPC vs. REST

How do microservices talk to each other? Two dominant styles.

### REST (Representational State Transfer)

```mermaid
sequenceDiagram
    participant OS as Order Service
    participant PS as Payment Service

    Note over OS,PS: REST over HTTP/JSON
    OS->>PS: POST /payments\nContent-Type: application/json\n{"order_id":789,"amount":99.99,"currency":"USD"}

    Note over PS: Parse JSON body\nValidate fields\nProcess payment
    PS-->>OS: 201 Created\n{"payment_id":"pay_abc","status":"success"}

    Note over OS,PS: Error case
    OS->>PS: POST /payments\n{"amount":-1}
    PS-->>OS: 400 Bad Request\n{"error":"amount must be positive"}
```

### gRPC (Remote Procedure Call)

```mermaid
sequenceDiagram
    participant OS as Order Service
    participant PS as Payment Service

    Note over OS,PS: gRPC over HTTP/2 + Protobuf
    OS->>PS: ProcessPayment(PaymentRequest{\n  order_id: 789,\n  amount_cents: 9999,\n  currency: "USD"\n})
    Note over PS: Deserialize Protobuf\n(~5x smaller than JSON)\nProcess payment
    PS-->>OS: PaymentResponse{\n  payment_id: "pay_abc",\n  status: SUCCESS\n}
    Note over OS,PS: Strongly typed — compile-time safety
```

### RPC vs. REST — Full Comparison

| Dimension           | REST                                   | gRPC                                   |
| ------------------- | -------------------------------------- | -------------------------------------- |
| **Protocol**        | HTTP/1.1 or HTTP/2                     | HTTP/2 only                            |
| **Data format**     | JSON (text — human readable)           | Protobuf (binary — ~5-10x smaller)     |
| **Contract**        | OpenAPI/Swagger (optional)             | `.proto` file (mandatory, enforced)    |
| **Type safety**     | ❌ Runtime only                        | ✅ Compile-time (generated clients)    |
| **Streaming**       | ❌ Limited (SSE, WebSocket workaround) | ✅ Native (4 streaming modes)          |
| **Browser support** | ✅ Native                              | ❌ Needs grpc-web proxy                |
| **Latency**         | Higher (JSON parsing + headers)        | Lower (binary, header compression)     |
| **Multiplexing**    | HTTP/1.1: no · HTTP/2: yes             | ✅ Always (HTTP/2)                     |
| **Code generation** | Optional (Swagger codegen)             | ✅ Auto-generated clients in 10+ langs |
| **Discoverability** | ✅ Self-documenting URLs               | ❌ Need proto files + tooling          |
| **Use case**        | Public APIs, browsers, mobile          | Internal microservice RPC              |

### When to Use Which

```mermaid
flowchart TD
    Q1{"Is this a\npublic API?"}
    Q2{"Browser or\nmobile client?"}
    Q3{"Need streaming\nor bidirectional?"}
    Q4{"Payload size /\nlatency critical?"}

    REST_ANS["✅ REST / HTTP\nUniversally compatible\nHuman readable"]
    GRPC_ANS["✅ gRPC\nHigh performance\nStrongly typed"]

    Q1 -- Yes --> REST_ANS
    Q1 -- No --> Q2
    Q2 -- Yes --> REST_ANS
    Q2 -- No --> Q3
    Q3 -- Yes --> GRPC_ANS
    Q3 -- No --> Q4
    Q4 -- Yes --> GRPC_ANS
    Q4 -- No --> REST_ANS

    style REST_ANS fill:#6366f1,color:#fff,stroke:none
    style GRPC_ANS fill:#ef4444,color:#fff,stroke:none
```

---

## Putting It All Together — Full Microservice Architecture

```mermaid
flowchart TD
    CLIENTS(["📱 Mobile · 🖥️ Web · 🏢 Partners"])

    subgraph EDGE["Edge Layer"]
        CDN["🌐 CDN\n(Static assets)"]
        GW["🌐 API Gateway\n(Kong / AWS API GW)\nAuth · Rate Limit · Route"]
    end

    subgraph DISCOVERY["Service Mesh + Discovery\n(Consul / k8s)"]
        SD_REG["Service Registry"]
    end

    subgraph SERVICES["Microservices (Internal — gRPC)"]
        USER_SVC["👤 User Service\n:8001"]
        ORDER_SVC["📦 Order Service\n:8002"]
        PAY_SVC["💳 Payment Service\n:8003"]
        NOTIF_SVC["🔔 Notification Service\n:8004"]
        SEARCH_SVC["🔍 Search Service\n:8005"]
    end

    subgraph ASYNC["Async Layer"]
        KAFKA_BUS["📨 Kafka\n(event bus)"]
    end

    subgraph DATA["Data Layer"]
        USER_DB[("👤 User DB\nPostgreSQL")]
        ORDER_DB[("📦 Order DB\nPostgreSQL")]
        PAY_DB[("💳 Payment DB\nPostgreSQL (ACID)")]
        SEARCH_DB[("🔍 Search Index\nElasticsearch")]
        REDIS_GW["🔴 Redis\n(rate limit counters\n& session cache)"]
    end

    CLIENTS --> CDN
    CLIENTS -->|"HTTPS"| GW
    GW <-->|"Lookup service\nlocations"| SD_REG
    GW -->|"REST"| USER_SVC
    GW -->|"REST"| ORDER_SVC
    GW -->|"REST"| SEARCH_SVC
    GW <--> REDIS_GW

    ORDER_SVC -->|"gRPC"| PAY_SVC
    ORDER_SVC -->|"gRPC"| USER_SVC
    ORDER_SVC -->|"Publish event"| KAFKA_BUS
    KAFKA_BUS -->|"Consume"| NOTIF_SVC
    KAFKA_BUS -->|"Consume"| SEARCH_SVC

    USER_SVC --- USER_DB
    ORDER_SVC --- ORDER_DB
    PAY_SVC --- PAY_DB
    SEARCH_SVC --- SEARCH_DB

    style GW fill:#0ea5e9,color:#fff,stroke:none
    style KAFKA_BUS fill:#ef4444,color:#fff,stroke:none
    style SD_REG fill:#10b981,color:#fff,stroke:none
```

**Key architectural decisions visible here:**

| Decision                 | Choice           | Reason                                        |
| ------------------------ | ---------------- | --------------------------------------------- |
| **Client → Gateway**     | REST/HTTPS       | Browsers and mobile apps need standard HTTP   |
| **Gateway → Services**   | REST             | Simple, compatible with all service types     |
| **Service → Service**    | gRPC             | Internal: lower latency, typed contracts      |
| **Async events**         | Kafka            | Decouple Order → Notification, Order → Search |
| **Service discovery**    | k8s DNS / Consul | Dynamic IP resolution for scaling             |
| **Database per service** | Yes              | Loose coupling, independent schemas           |

---

## Interview Cheat Sheet

### One-Line Summaries

```
API Gateway:        Single entry point — auth, rate limiting, routing, protocol translation
Service Discovery:  Dynamic registry so services find each other's current IP:port
Client-side SD:     Service queries registry, then load-balances itself (Eureka + Ribbon)
Server-side SD:     Service calls stable DNS; LB queries registry (k8s, AWS ALB)
REST:               HTTP + JSON — universal, human-readable, great for public APIs
gRPC:               HTTP/2 + Protobuf — fast, typed, streaming — great for internal RPCs
Service Mesh:       Infrastructure layer (Istio/Linkerd) adding mTLS, retries, tracing to all RPC
```

### The Interview Phrase

```
"Clients hit the API Gateway, which handles authentication via JWT
 validation, rate limiting via Redis counters, and routes to the
 correct service by URL path. Internal service-to-service calls use
 gRPC for lower latency and type safety — the generated proto clients
 catch mismatches at compile time. Services register with Consul on
 startup; the gateway uses Consul to resolve IPs dynamically so
 autoscaling is transparent. Async operations like sending notifications
 go through Kafka so the Order Service returns immediately without
 waiting for downstream services."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                            | 🟢 Green Flag                                                  |
| -------------------------------------- | -------------------------------------------------------------- |
| Share a database between microservices | Database per service — each owns its data                      |
| Skip the API Gateway                   | Always explain auth, rate limiting, and routing at the gateway |
| Use REST for all internal calls        | gRPC for internal service-to-service; REST for public APIs     |
| Hardcode service IPs in config         | Service Discovery (Consul, k8s DNS) for dynamic resolution     |
| Synchronous call chains (A→B→C→D)      | Async events via Kafka for non-critical paths                  |
| Ignore the API Gateway as a SPOF       | Deploy gateway in HA (multiple AZs, managed service)           |

> [!IMPORTANT]
> **Database per service is non-negotiable.** If two services share a database, they are not truly independent. A schema change in one breaks the other. Always state this explicitly.

> [!TIP]
> Mentioning a **service mesh** (Istio or Linkerd) for features like **mutual TLS (mTLS)** between services, automatic retries, and distributed tracing is a strong senior signal in system design interviews.
