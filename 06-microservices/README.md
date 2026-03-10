# 🔧 Level 6 — Microservices Architecture

> Breaking monoliths apart — and the trade-offs that come with it.

---

## 6.1 Monolith vs Microservices

### Architecture Comparison

```mermaid
graph TD
    subgraph Monolith["🏢 Monolith Architecture"]
        M[Single App] --- DB[(Shared DB)]
        subgraph Modules
            A[Auth] --- O[Orders] --- E[Email]
        end
    end

    subgraph Micro["🌐 Microservices Architecture"]
        AS[Auth Service] --- ADB[(Auth DB)]
        OS[Order Service] --- ODB[(Order DB)]
        ES[Email Service] --- EDB[(Email DB)]
    end
```

|                       | Monolith              | Microservices              |
| --------------------- | --------------------- | -------------------------- |
| **Simplicity**        | ✅ Simple             | ❌ Complex                 |
| **Scaling**           | ❌ Scale all          | ✅ Scale specific services |
| **Deployment**        | ✅ One deploy         | ❌ Many deploys            |
| **Tech diversity**    | ❌ One stack          | ✅ Best tool per service   |
| **Failure isolation** | ❌ One bug = all down | ✅ Isolated failures       |
| **Team ownership**    | ❌ Shared codebase    | ✅ Clear ownership         |

---

## 6.2 API Gateway

The single entry point for all client requests. It handles cross-cutting concerns like authentication, rate limiting, and routing.

### Request Flow

```mermaid
sequenceDiagram
    participant Client as 📱 Mobile/Web App
    participant GW as 🛡️ API Gateway
    participant US as 👤 User Service
    participant OS as 🛒 Order Service

    Client->>GW: GET /orders/123 (with Token)
    GW->>GW: Verify Auth Token
    GW->>OS: Proxy GET /123
    OS-->>GW: Order Data
    GW-->>Client: 200 OK (Cleaned Response)
```

### Gateway Routing (JavaScript Example)

Using `express` and `http-proxy-middleware`:

```javascript
const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const app = express();

// Auth Middleware
app.use((req, res, next) => {
  console.log(`[GATEWAY] Logging: ${req.method} ${req.path}`);
  next();
});

// Proxy Rules
app.use("/auth", createProxyMiddleware({ target: "http://auth-service:3001" }));
app.use(
  "/orders",
  createProxyMiddleware({ target: "http://order-service:3002" }),
);

app.listen(8080);
```

---

## 6.3 Service Discovery

How do services find each other in a dynamic environment? Services register their IP/Port with a central **Service Registry**.

### Client-Side Discovery (JavaScript Example)

```javascript
async function callOrderService() {
  // 1. Fetch available instances from registry (e.g. Consul)
  const instances = await serviceRegistry.get("order-service");
  // Example response: ["10.0.0.1:3001", "10.0.0.2:3001"]

  // 2. Select one instance (Load Balancing)
  const target = instances[Math.floor(Math.random() * instances.length)];

  // 3. Make the call
  return fetch(`http://${target}/orders`);
}
```

---

## 6.4 Circuit Breaker Pattern

Prevents cascading failures when a downstream service is slow or down.

### State Transitions

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN : Failure Count > Threshold
    OPEN --> HALF_OPEN : Wait Timeout
    HALF_OPEN --> CLOSED : Success (Test Pass)
    HALF_OPEN --> OPEN : Failure (Test Fail)
```

### Logic (JavaScript Example)

```javascript
class CircuitBreaker {
  constructor(requestFunc) {
    this.requestFunc = requestFunc;
    this.state = "CLOSED";
    this.failures = 0;
  }

  async exec() {
    if (this.state === "OPEN") return "Fallback Data";

    try {
      const data = await this.requestFunc();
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

---

## 6.5 Service Mesh (Istio/Linkerd)

Handles cross-cutting concerns at the infrastructure level using **Sidecar Proxies**.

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

---

## 6.6 Microservices Communication

### Communication Styles

```mermaid
graph LR
    subgraph Sync["Synchronous (REST/gRPC)"]
        S1[Client] -- "Wait for Result" --> S2[Service]
    end

    subgraph Async["Asynchronous (Pub/Sub)"]
        A1[Service A] -- "Emit Event" --> MQ[Message Queue]
        MQ -- "Notify" --> A2[Service B]
        MQ -- "Notify" --> A3[Service C]
    end
```

---

## ✅ Checklist Before Moving On

- [ ] I can explain when to choose microservices over monolith
- [ ] I know what an API Gateway does
- [ ] I can describe the Circuit Breaker pattern
- [ ] I understand the service mesh concept

---

➡️ **Next:** [Level 7 — Real-World Systems](../07-real-world-systems/)
