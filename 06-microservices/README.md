# 🔧 Level 6 — Microservices Architecture

> Breaking monoliths apart — and the trade-offs that come with it.

---

## 6.1 Monolith vs Microservices

```
MONOLITH:
┌────────────────────────────────────────┐
│  Single Application                    │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ │
│  │ Auth │ │Order │ │Email │ │Notif │ │
│  └──────┘ └──────┘ └──────┘ └──────┘ │
│           Single Database              │
└────────────────────────────────────────┘
Deploy everything together, scale everything together

MICROSERVICES:
┌────────┐   ┌────────┐   ┌────────┐   ┌────────┐
│  Auth  │   │ Order  │   │ Email  │   │ Notif  │
│Service │   │Service │   │Service │   │Service │
│  DB    │   │  DB    │   │  DB    │   │  DB    │
└────────┘   └────────┘   └────────┘   └────────┘
Deploy and scale each independently
```

| | Monolith | Microservices |
|---|---|---|
| **Simplicity** | ✅ Simple | ❌ Complex |
| **Scaling** | ❌ Scale all | ✅ Scale specific services |
| **Deployment** | ✅ One deploy | ❌ Many deploys |
| **Tech diversity** | ❌ One stack | ✅ Best tool per service |
| **Failure isolation** | ❌ One bug = all down | ✅ Isolated failures |
| **Team ownership** | ❌ Shared codebase | ✅ Clear ownership |

---

## 6.2 API Gateway

The single entry point for all client requests.

```
                     ┌─────────────────────────┐
Mobile App ─────────►│                         │
Web App ────────────►│      API Gateway        │
Third-party ────────►│                         │
                     │ - Authentication        │
                     │ - Rate Limiting         │
                     │ - Request Routing       │
                     │ - SSL Termination       │
                     │ - Load Balancing        │
                     │ - Response Caching      │
                     └───────────┬─────────────┘
                                 │
              ┌──────────────────┼───────────────────┐
              ▼                  ▼                    ▼
       [User Service]    [Order Service]     [Product Service]
```

---

## 6.3 Service Discovery

How do services find each other in a dynamic environment?

### Client-Side Discovery
```
Service A wants to call Service B:
  1. Service A ──► [Service Registry (Consul/Eureka)] ──► Gets Service B's IPs
  2. Service A picks an instance and calls it directly
```

### Server-Side Discovery
```
Service A wants to call Service B:
  1. Service A ──► [Load Balancer]
  2. Load Balancer ──► [Service Registry] ──► Gets Service B's IP
  3. Load Balancer forwards to Service B
```

---

## 6.4 Circuit Breaker Pattern

Prevents cascading failures when a downstream service is slow or down.

```
States:

CLOSED (normal):           OPEN (tripped):           HALF-OPEN (testing):
  Request ──► Service        Request ──► ✗             1 Request ──► Service
  Success                    Fail fast!                Success? ──► CLOSED
  Failure count += 1         After timeout...          Failure? ──► OPEN
  Count > threshold?
  ──► OPEN
  
Flow:
  [Service A] ──► [Circuit Breaker] ──► [Service B]
                       │
                  Closed: pass through
                  Open: return fallback immediately
                  Half-Open: test one request
```

---

## 6.5 Service Mesh (Istio/Linkerd)

Handles cross-cutting concerns at the infrastructure level.

```
WITHOUT SERVICE MESH:
  Each service implements: auth, retry, tracing, rate-limit...
  Code duplication everywhere!

WITH SERVICE MESH:
  ┌──────────────────────────────────────────┐
  │  Service A   [Sidecar Proxy (Envoy)]     │──► mesh handles all cross-cutting
  └──────────────────────────────────────────┘
  ┌──────────────────────────────────────────┐
  │  Service B   [Sidecar Proxy (Envoy)]     │
  └──────────────────────────────────────────┘
  
  Sidecar handles:
  - mTLS between services (security)
  - Retries and timeouts
  - Circuit breaking
  - Distributed tracing
  - Traffic shaping (canary deploys)
```

---

## 6.6 Microservices Communication

```
SYNCHRONOUS (Request/Response):
  REST:    HTTP/HTTPS, easy to use, stateless
  gRPC:    Binary protocol, fast, strongly typed (Protobuf)
  GraphQL: Client specifies what data it needs

ASYNCHRONOUS (Event-Driven):
  Message Queue: Fire and forget, decoupled
  Event Streaming: Replay, audit trail, analytics
  
Choose:
  Need immediate response?    ──► REST or gRPC
  Need to fan out to many?    ──► Pub/Sub
  Need durability + replay?   ──► Kafka
  Need low latency + typed?   ──► gRPC
```

---

## ✅ Checklist Before Moving On

- [ ] I can explain when to choose microservices over monolith
- [ ] I know what an API Gateway does
- [ ] I can describe the Circuit Breaker pattern
- [ ] I understand the service mesh concept

---

➡️ **Next:** [Level 7 — Real-World Systems](../07-real-world-systems/)
