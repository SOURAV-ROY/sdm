---
title: README
related:
  - scalability/load-balancing
  - scalability/scalability
  - scalability/scaling-1-to-1-billion
---

# 📈 Level 2 — Scalability

<DifficultyBadge level="intermediate" />

> Learn how to design systems that grow from 100 users to 100 million.

---

## 2.1 Vertical vs Horizontal Scaling

### Visual Comparison

```mermaid
graph TD
    subgraph Vertical ["Vertical Scaling (Scale Up)"]
    V[Server] --- V1[+ CPU/RAM]
    end

    subgraph Horizontal ["Horizontal Scaling (Scale Out)"]
    H1[Server 1]
    H2[Server 2]
    H3[Server 3]
    H4[Server 4]
    end
```

<TradeOffTable
  left-title="Vertical Scaling"
  left-tagline="Scale Up — bigger machine"
  right-title="Horizontal Scaling"
  right-tagline="Scale Out — more machines"
  :rows="[
    { label: 'Cost', left: 'Expensive hardware', right: 'Commodity servers', why: 'Vertical scaling requires buying the next SKU up; horizontal scaling uses cheaper, easier-to-source hardware.' },
    { label: 'Limit', left: 'Hardware ceiling', right: 'Nearly unlimited', why: 'Physics dictates hardware limits — there is only so much you can cram into one chassis.' },
    { label: 'Fault Tolerance', left: 'Single point of failure', right: 'Redundant', why: 'A single beefy box has one power supply, one NIC, one OS to crash.' },
    { label: 'Complexity', left: 'Simple', right: 'Requires coordination', why: 'More nodes means more moving parts to keep in sync — load balancers, sticky sessions, data partitioning.' }
  ]"
/>

### 💻 JS Example: Horizontal Scaling with Node.js Cluster

In Node.js, you can scale horizontally across multiple CPU cores on a single machine using the `cluster` module.

```javascript
const cluster = require("cluster");
const http = require("http");
const numCPUs = require("os").cpus().length;

if (cluster.isMaster) {
  console.log(`Master ${process.pid} is running`);

  // Fork workers for each CPU core
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on("exit", (worker) => {
    console.log(`worker ${worker.process.pid} died. Respawning...`);
    cluster.fork();
  });
} else {
  // Workers can share any TCP connection
  http
    .createServer((req, res) => {
      res.writeHead(200);
      res.end("Hello from scaled server!\n");
    })
    .listen(8000);
}
```

---

## 2.2 CAP Theorem

> A distributed system can only guarantee **2 out of 3** properties simultaneously.

```mermaid
graph TD
    C(Consistency) --- A(Availability)
    A --- P(Partition Tolerance)
    P --- C

    node_CP(CP: MongoDB, HBase) .-> P
    node_CP .-> C

    node_AP(AP: DynamoDB, Cassandra) .-> A
    node_AP .-> P

    node_CA(CA: MySQL, Postgres) .-> C
    node_CA .-> A
```

| System Type | Guarantees                             | Example Scenario                                                                |
| ----------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| **CP**      | Correct data, may be unavailable       | **Banking**: Reject transaction if network split to avoid double spending.      |
| **AP**      | Always responds, may return stale data | **Social Media**: Show old feed rather than an error page.                      |
| **CA**      | Consistent + Available                 | **Local DB**: High reliability on a single machine, but fails on network split. |

---

## 2.3 Consistency Models

### Eventual vs Strong Consistency

```mermaid
sequenceDiagram
    participant W as Write
    participant N1 as Node 1 (Primary)
    participant N2 as Node 2 (Replica)
    participant R as Read

    W->>N1: Update Value to 100
    Note over N1,N2: Replication Lag...
    R->>N2: Get Value
    N2-->>R: 95 (Stale!)
    N1->>N2: Update Sync
    R->>N2: Get Value
    N2-->>R: 100 (Correct)
```

### 💻 JS Example: Handling Eventual Consistency

When dealing with eventual consistency, clients often need to retry or "poll" for the latest state.

```javascript
async function getConsistentData(id, expectedValue, retries = 3) {
  for (let i = 0; i < retries; i++) {
    const data = await fetch(`/api/data/${id}`).then((r) => r.json());
    if (data.value === expectedValue) return data;

    console.log(`Stale data detected, retry ${i + 1}...`);
    await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1s
  }
  throw new Error("Failed to reach consistency");
}
```

---

## 2.4 How to Scale: Step by Step

### The 5-Stage Journey

```mermaid
graph TD
    subgraph S1 [Stage 1: Single Server]
    A1[App + DB]
    end

    subgraph S2 [Stage 2: Separate DB]
    A2[App Server] --> D2[(Database Server)]
    end

    subgraph S3 [Stage 3: Add Cache]
    A3[App Server] --> C3[(Redis Cache)]
    A3 --> D3[(Database)]
    end

    subgraph S4 [Stage 4: Load Balancer + Scaling]
    LB4{LB} --> AS1[App 1]
    LB4 --> AS2[App 2]
    AS1 & AS2 --> D4_P[(DB Primary)]
    D4_P --> D4_R[(DB Replica)]
    end
```

---

## 2.5 Rate Limiting

Protects your system from being overwhelmed by too many requests.

### 💻 JS Example: Basic Token Bucket Implementation

A conceptual look at how a rate limiter might track requests in memory.

```javascript
class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.requests = new Map(); // Store counts per IP
  }

  isAllowed(ip) {
    const now = Date.now();
    const count = this.requests.get(ip) || 0;

    if (count >= this.limit) {
      return false; // Rate limit exceeded
    }

    this.requests.set(ip, count + 1);
    // Reset limit after window expires
    setTimeout(() => this.requests.delete(ip), 60000);
    return true;
  }
}
```

---

## ✅ Checklist Before Moving On

- [ ] I can explain CAP theorem with a real-world example
- [ ] I know when to scale vertically vs horizontally
- [ ] I understand eventual vs strong consistency
- [ ] I can draw the 5-stage scaling journey

---

➡️ **Next:** [Level 3 — Databases](../03-databases/README.md)
