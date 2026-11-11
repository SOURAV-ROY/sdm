---
title: Load Balancing
related:
  - scalability/README
  - scalability/scalability
  - scalability/scaling-1-to-1-billion
---

# ⚖️ Load Balancing: The Traffic Director

<DifficultyBadge level="intermediate" />

> A **load balancer** sits in front of a pool of servers and distributes incoming requests so that no single server becomes a bottleneck. It is the component that makes horizontal scaling actually work.

---

## Why Load Balancing Exists

Without a load balancer, every client must know which server to talk to. That breaks the moment you add or remove a server and forces clients to deal with server failures directly.

```mermaid
graph LR
    subgraph Without["❌ Without Load Balancer"]
        C1[Client A] --> S1[Server 1]
        C2[Client B] --> S1
        C3[Client C] --> S1
        C4[Client D] --> S2[Server 2]
        note1["Client must know server addresses\nUneven traffic — Server 1 overloaded"]
    end
```

```mermaid
graph LR
    subgraph With["✅ With Load Balancer"]
        CA[Client A] --> LB{Load Balancer}
        CB[Client B] --> LB
        CC[Client C] --> LB
        CD[Client D] --> LB
        LB --> SA[Server 1]
        LB --> SB[Server 2]
        LB --> SC[Server 3]
    end
```

**Benefits at a glance:**

<TradeOffTable
  left-title="Without Load Balancer"
  left-tagline="Single server handles everything"
  right-title="With Load Balancer"
  right-tagline="Traffic distributed across a pool"
  :rows="[
    { label: 'Load distribution', left: 'One server gets crushed', right: 'Traffic is spread evenly', why: 'Even cheap commodity boxes can serve far more traffic when load is spread across them.' },
    { label: 'Failure handling', left: 'A dead server kills users', right: 'LB detects failure and skips it', why: 'Health checks let the LB pull bad nodes out of rotation within seconds.' },
    { label: 'Scaling', left: 'Adding servers is painful', right: 'LB pool grows transparently', why: 'Just point the LB at the new node — no DNS changes, no client updates.' },
    { label: 'Single point of failure', left: 'Yes — the lone server', right: 'Active-passive LB pairs remove that risk' }
  ]"
/>

---

## Layer 4 vs Layer 7 Load Balancing

Load balancers operate at different layers of the network stack. This is the most important architectural decision.

```mermaid
graph TD
    subgraph L7 ["Layer 7 — Application (HTTP/HTTPS)"]
        L7_LB{L7 Load Balancer}
        L7_LB -- "/api/*" --> API[API Servers]
        L7_LB -- "/images/*" --> IMG[Image Servers]
        L7_LB -- "/auth/*" --> AUTH[Auth Servers]
        note_L7["Reads HTTP headers, URL, cookies.\nCan route by content. SSL termination here."]
    end

    subgraph L4 ["Layer 4 — Transport (TCP/UDP)"]
        L4_LB{L4 Load Balancer}
        L4_LB --> T1[Server 1]
        L4_LB --> T2[Server 2]
        note_L4["Only sees IP + port.\nFaster — no content inspection."]
    end
```

<TradeOffTable
  left-title="Layer 4 (Transport)"
  left-tagline="Fast, simple, network-level"
  right-title="Layer 7 (Application)"
  right-tagline="Smart, flexible, content-aware"
  :rows="[
    { label: 'Routing basis', left: 'IP + Port only', right: 'URL, headers, cookies, body', why: 'L4 reads only packet headers; L7 parses the full HTTP request to make smarter routing decisions.' },
    { label: 'Speed', left: 'Faster — minimal inspection', right: 'Slightly slower — full request parse', why: 'L7 has to buffer and inspect the request, which costs CPU and adds a few ms of latency.' },
    { label: 'SSL termination', left: 'No — passes encrypted traffic through', right: 'Yes — decrypts and re-encrypts', why: 'L7 LBs can read headers only after TLS is terminated, so they must own the certificates.' },
    { label: 'Content-based rules', left: 'No — every request to the same backend gets the same treatment', right: 'Yes — route /api/* to one pool, /static/* to another', why: 'L7 can pattern-match on the URL or headers; L4 only sees where the connection started.' },
    { label: 'Use case', left: 'Raw TCP, databases, UDP gaming', right: 'HTTP APIs, microservices, A/B testing' }
  ]"
/>

---

## Load Balancing Algorithms

### 1. Round Robin

Requests are handed out in sequence — first to Server 1, next to Server 2, and so on, cycling back.

```mermaid
sequenceDiagram
    participant C as Clients
    participant LB as Load Balancer
    participant S1 as Server 1
    participant S2 as Server 2
    participant S3 as Server 3

    C->>LB: Request 1
    LB->>S1: Forward (turn 1)
    C->>LB: Request 2
    LB->>S2: Forward (turn 2)
    C->>LB: Request 3
    LB->>S3: Forward (turn 3)
    C->>LB: Request 4
    LB->>S1: Forward (turn 4 — cycle repeats)
```

```javascript
class RoundRobinBalancer {
  constructor(servers) {
    this.servers = servers;
    this.index = 0;
  }

  next() {
    const server = this.servers[this.index];
    this.index = (this.index + 1) % this.servers.length;
    return server;
  }
}

const lb = new RoundRobinBalancer(["s1:3001", "s2:3002", "s3:3003"]);

// Simulate 6 requests
for (let i = 1; i <= 6; i++) {
  console.log(`Request ${i} → ${lb.next()}`);
}
// Request 1 → s1:3001
// Request 2 → s2:3002
// Request 3 → s3:3003
// Request 4 → s1:3001  ← cycle restarts
// Request 5 → s2:3002
// Request 6 → s3:3003
```

**Best for:** Homogeneous servers with similar processing times.

---

### 2. Weighted Round Robin

Servers with more capacity get proportionally more requests.

```mermaid
graph LR
    LB{Load Balancer}
    LB -- "3 requests" --> S1["Server 1\n(weight: 3)"]
    LB -- "2 requests" --> S2["Server 2\n(weight: 2)"]
    LB -- "1 request"  --> S3["Server 3\n(weight: 1)"]
```

```javascript
class WeightedRoundRobinBalancer {
  constructor(servers) {
    // servers = [{ host, weight }]
    this.pool = servers.flatMap((s) => Array(s.weight).fill(s.host));
    this.index = 0;
  }

  next() {
    const server = this.pool[this.index];
    this.index = (this.index + 1) % this.pool.length;
    return server;
  }
}

const lb = new WeightedRoundRobinBalancer([
  { host: "s1:3001", weight: 3 }, // gets 3/6 = 50% of traffic
  { host: "s2:3002", weight: 2 }, // gets 2/6 = 33%
  { host: "s3:3003", weight: 1 }, // gets 1/6 = 17%
]);

// Pool becomes: [s1, s1, s1, s2, s2, s3]
for (let i = 1; i <= 6; i++) {
  console.log(`Request ${i} → ${lb.next()}`);
}
```

---

### 3. Least Connections

Route each new request to the server currently handling the fewest active connections. Excellent for long-lived connections (WebSockets, file uploads).

```mermaid
graph LR
    LB{Load Balancer}
    S1["Server 1\n12 active connections"]
    S2["Server 2\n3 active connections ✅"]
    S3["Server 3\n9 active connections"]

    LB -- "New request goes here" --> S2
```

```javascript
class LeastConnectionsBalancer {
  constructor(hosts) {
    this.servers = hosts.map((host) => ({ host, connections: 0 }));
  }

  acquire() {
    const server = this.servers.reduce((min, s) =>
      s.connections < min.connections ? s : min
    );
    server.connections++;
    return server;
  }

  release(server) {
    server.connections = Math.max(0, server.connections - 1);
  }
}

const lb = new LeastConnectionsBalancer(["s1:3001", "s2:3002", "s3:3003"]);

async function handleRequest(requestId) {
  const server = lb.acquire();
  console.log(
    `Request ${requestId} → ${server.host} (${server.connections} conns)`
  );

  // Simulate work (variable duration)
  await new Promise((r) => setTimeout(r, Math.random() * 200));

  lb.release(server);
  console.log(`Request ${requestId} done — ${server.host} freed`);
}

// Fire 5 concurrent requests
Promise.all([1, 2, 3, 4, 5].map(handleRequest));
```

---

### 4. IP Hash (Sticky Routing)

A hash of the client's IP address deterministically selects the server. The same client always lands on the same server — critical for session data not stored externally.

```mermaid
graph LR
    C1["Client 192.168.1.10\nhash → 0"] --> LB{Load Balancer}
    C2["Client 192.168.1.20\nhash → 1"] --> LB
    C3["Client 192.168.1.30\nhash → 2"] --> LB

    LB -- "hash % 3 = 0" --> S1[Server 1]
    LB -- "hash % 3 = 1" --> S2[Server 2]
    LB -- "hash % 3 = 2" --> S3[Server 3]
```

```javascript
function ipToInt(ip) {
  return (
    ip.split(".").reduce((acc, oct) => (acc << 8) + parseInt(oct), 0) >>> 0
  );
}

class IpHashBalancer {
  constructor(servers) {
    this.servers = servers;
  }

  next(clientIp) {
    const hash = ipToInt(clientIp);
    return this.servers[hash % this.servers.length];
  }
}

const lb = new IpHashBalancer(["s1:3001", "s2:3002", "s3:3003"]);

console.log(lb.next("192.168.1.10")); // Always same server for this IP
console.log(lb.next("192.168.1.20")); // Always same server for this IP
console.log(lb.next("192.168.1.10")); // Same as first call ✅
```

**⚠️ Downside:** Adding or removing a server re-maps most clients. Use **Consistent Hashing** to fix this.

<ClientOnly>
  <LoadBalancer />
</ClientOnly>

---

### 5. Consistent Hashing

Maps both servers and requests onto a virtual ring. Adding or removing a server only remaps a small fraction of keys — the rest stay put.

```mermaid
graph TD
    subgraph Ring ["Virtual Hash Ring (0 → 2³²)"]
        direction LR
        K1((Key A\nhash=120)) --> S1((Server 1\nhash=180))
        K2((Key B\nhash=300)) --> S2((Server 2\nhash=350))
        K3((Key C\nhash=600)) --> S3((Server 3\nhash=700))
        S3 --> K4((Key D\nhash=800))
        K4 --> S1_wrap((Server 1\nwrap-around))
    end
    note["Each key routes to the\nnext server clockwise on the ring"]
```

<ClientOnly>
  <ConsistentHashRing />
</ClientOnly>

```javascript
const crypto = require("crypto");

class ConsistentHashRing {
  constructor(servers, virtualNodes = 150) {
    this.ring = new Map();
    this.sortedKeys = [];

    for (const server of servers) {
      for (let v = 0; v < virtualNodes; v++) {
        const key = this._hash(`${server}:${v}`);
        this.ring.set(key, server);
        this.sortedKeys.push(key);
      }
    }
    this.sortedKeys.sort((a, b) => a - b);
  }

  _hash(str) {
    const hex = crypto.createHash("md5").update(str).digest("hex");
    return parseInt(hex.slice(0, 8), 16);
  }

  getServer(requestKey) {
    const hash = this._hash(requestKey);
    // Walk the ring clockwise to find the first server >= hash
    for (const ringKey of this.sortedKeys) {
      if (hash <= ringKey) return this.ring.get(ringKey);
    }
    // Wrap around to first server
    return this.ring.get(this.sortedKeys[0]);
  }

  addServer(server, virtualNodes = 150) {
    for (let v = 0; v < virtualNodes; v++) {
      const key = this._hash(`${server}:${v}`);
      this.ring.set(key, server);
      this.sortedKeys.push(key);
    }
    this.sortedKeys.sort((a, b) => a - b);
  }

  removeServer(server, virtualNodes = 150) {
    for (let v = 0; v < virtualNodes; v++) {
      const key = this._hash(`${server}:${v}`);
      this.ring.delete(key);
    }
    this.sortedKeys = this.sortedKeys.filter((k) => this.ring.has(k));
  }
}

const ring = new ConsistentHashRing(["s1:3001", "s2:3002", "s3:3003"]);

// Same request key always routes to same server
console.log(ring.getServer("user:42")); // e.g. s2:3002
console.log(ring.getServer("user:42")); // s2:3002 — consistent ✅

// Add a server — only ~25% of keys remapped
ring.addServer("s4:3004");
console.log(ring.getServer("user:42")); // may stay s2:3002 or move to s4:3004
```

### 📐 The Math of Consistent Hashing

Why does adding one server only remap ~25% of keys instead of re-shuffling everything? The math is straightforward — each server owns a contiguous arc of the ring, and adding a new server carves out a piece of one existing arc.

**Remap ratio when adding one server to a ring of N:**

<MathFormula
  latex="R_{\text{add}} = \frac{1}{N+1}"
  tooltip="Fraction of keys that must move when a server is added. With N=3 servers and 1 new server joining, R = 1/(3+1) = 0.25 — exactly the 25% quoted above."
  display
/>

**Virtual nodes per server — controls variance:**

<MathFormula
  latex="\sigma^{2} = \frac{1}{V}"
  tooltip="With V virtual nodes per physical server, the relative standard deviation of load across servers drops as 1/sqrt(V). V=150 (the code default) gives ~8% relative std-dev."
  display
/>

The takeaway: consistent hashing turns a **N → O(N)** remap problem into an **O(1/N)** expected remap, and adding virtual nodes flattens the distribution.

---

## Health Checks

A load balancer is only useful if it stops sending traffic to dead servers.

```mermaid
sequenceDiagram
    participant LB as Load Balancer
    participant S1 as Server 1 (Healthy)
    participant S2 as Server 2 (Down)

    loop Every 5 seconds
        LB->>S1: GET /health
        S1-->>LB: 200 OK ✅
        LB->>S2: GET /health
        S2-->>LB: Connection refused ❌
        Note over LB: Mark S2 unhealthy\nRemove from pool
    end

    LB-->>S1: All new traffic routed here
    Note over S2: After 3 consecutive failures\nserver is removed
```

```javascript
class HealthAwareBalancer {
  constructor(servers, checkIntervalMs = 5000) {
    this.all = servers.map((host) => ({ host, healthy: true, failures: 0 }));
    this._startHealthChecks(checkIntervalMs);
  }

  get healthy() {
    return this.all.filter((s) => s.healthy);
  }

  next() {
    const pool = this.healthy;
    if (!pool.length) throw new Error("No healthy servers available");
    // Round-robin over healthy servers only
    this._rr = ((this._rr ?? -1) + 1) % pool.length;
    return pool[this._rr].host;
  }

  _startHealthChecks(intervalMs) {
    setInterval(async () => {
      await Promise.all(this.all.map((s) => this._check(s)));
    }, intervalMs);
  }

  async _check(server) {
    try {
      const res = await fetch(`http://${server.host}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        server.failures = 0;
        server.healthy = true;
      } else {
        this._handleFailure(server);
      }
    } catch {
      this._handleFailure(server);
    }
  }

  _handleFailure(server) {
    server.failures++;
    if (server.failures >= 3) {
      server.healthy = false;
      console.warn(`[LB] ${server.host} marked unhealthy after 3 failures`);
    }
  }
}
```

---

## Complete: Minimal HTTP Load Balancer in Node.js

This is a working Layer 7 proxy that combines round-robin, health checks, and retry logic in ~80 lines.

```javascript
const http = require("http");
const { request: proxyReq } = require("http");

const SERVERS = [
  { host: "localhost", port: 3001, healthy: true, failures: 0 },
  { host: "localhost", port: 3002, healthy: true, failures: 0 },
  { host: "localhost", port: 3003, healthy: true, failures: 0 },
];

let rrIndex = 0;

function pickServer() {
  const pool = SERVERS.filter((s) => s.healthy);
  if (!pool.length) return null;
  const server = pool[rrIndex % pool.length];
  rrIndex++;
  return server;
}

function forward(req, res, server) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: server.host,
      port: server.port,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        "x-forwarded-for": req.socket.remoteAddress,
        host: `${server.host}:${server.port}`,
      },
    };

    const proxy = proxyReq(options, (upstream) => {
      res.writeHead(upstream.statusCode, upstream.headers);
      upstream.pipe(res);
      resolve();
    });

    proxy.on("error", reject);
    req.pipe(proxy);
  });
}

// Main proxy server
const lb = http.createServer(async (req, res) => {
  const server = pickServer();

  if (!server) {
    res.writeHead(503);
    return res.end("No healthy servers");
  }

  try {
    await forward(req, res, server);
    server.failures = 0;
  } catch (err) {
    server.failures++;
    if (server.failures >= 3) {
      server.healthy = false;
      console.error(`[LB] ${server.host}:${server.port} removed from pool`);
    }
    res.writeHead(502);
    res.end("Bad Gateway");
  }
});

// Health check loop
setInterval(async () => {
  for (const server of SERVERS) {
    try {
      await new Promise((resolve, reject) => {
        const req = proxyReq(
          {
            hostname: server.host,
            port: server.port,
            path: "/health",
            method: "GET",
          },
          (r) => (r.statusCode === 200 ? resolve() : reject())
        );
        req.on("error", reject);
        req.setTimeout(2000, () => {
          req.destroy();
          reject();
        });
        req.end();
      });
      if (!server.healthy) {
        server.healthy = true;
        server.failures = 0;
        console.log(`[LB] ${server.host}:${server.port} recovered ✅`);
      }
    } catch {
      server.healthy = false;
    }
  }
}, 5000);

lb.listen(8080, () => console.log("[LB] Listening on :8080"));
```

---

## Real-World Architecture: Multi-Tier Load Balancing

Production systems typically stack two layers of load balancing.

```mermaid
graph TD
    Internet["🌍 Internet"] --> DNS["GeoDNS\n(routes by region)"]

    DNS --> LB_US["L4 Load Balancer\nUS-East (Active)"]
    DNS --> LB_EU["L4 Load Balancer\nEU-West (Active)"]

    subgraph US ["US-East Cluster"]
        LB_US --> NginxA["L7 Reverse Proxy\n(Nginx)"]
        LB_US --> NginxB["L7 Reverse Proxy\n(Nginx)"]
        NginxA --> API1[API Server 1]
        NginxA --> API2[API Server 2]
        NginxB --> API3[API Server 3]
        NginxB --> API4[API Server 4]
        API1 & API2 & API3 & API4 --> Cache[(Redis)]
        API1 & API2 & API3 & API4 --> DB[(Primary DB)]
    end

    subgraph EU ["EU-West Cluster"]
        LB_EU --> NginxC["L7 Reverse Proxy"]
        NginxC --> API5[API Server 5]
        NginxC --> API6[API Server 6]
    end
```

---

## Algorithm Comparison

| Algorithm                | Best For                               | Downside                   |
| ------------------------ | -------------------------------------- | -------------------------- |
| **Round Robin**          | Uniform servers, short requests        | Ignores server load        |
| **Weighted Round Robin** | Mixed server capacities                | Weights need manual tuning |
| **Least Connections**    | Long-lived connections, file uploads   | Requires shared state      |
| **IP Hash**              | Simple session stickiness              | Uneven if few client IPs   |
| **Consistent Hashing**   | Caches, sharded data, microservices    | More complex to implement  |
| **Random**               | Stateless services, large server pools | Can cause hot spots        |

---

## Sticky Sessions vs. Stateless Design

```mermaid
graph TD
    subgraph Sticky ["Sticky Sessions (IP Hash / Cookie)"]
        SC[Same client] -->|always| SS[Server 2]
        SS --> LocalSession[(Session in memory)]
        note_s["Simpler — no external store\nBreaks if Server 2 goes down"]
    end

    subgraph Stateless ["Stateless + External Store"]
        AC[Any client] --> ALB{Load Balancer}
        ALB --> AS1[Server 1]
        ALB --> AS2[Server 2]
        ALB --> AS3[Server 3]
        AS1 & AS2 & AS3 --> Redis[(Redis Session Store)]
        note_a["Any server handles any request\nSurvives server failure"]
    end
```

**Rule of thumb:** Prefer stateless architecture backed by Redis or a database over sticky sessions. Stickiness is a workaround; statelessness is a design principle.

---

## Common Load Balancer Tools

| Tool           | Layer   | Use Case                            |
| -------------- | ------- | ----------------------------------- |
| **Nginx**      | L4 + L7 | Most common, easy config            |
| **HAProxy**    | L4 + L7 | High-performance TCP/HTTP balancing |
| **AWS ALB**    | L7      | AWS-native, path/header routing     |
| **AWS NLB**    | L4      | Ultra-low latency TCP/UDP           |
| **Cloudflare** | L7      | Global, with DDoS protection        |
| **Envoy**      | L4 + L7 | Service mesh (Istio, Consul)        |
| **Traefik**    | L7      | Kubernetes-native, auto-discovery   |

---

## ✅ Checklist Before Moving On

- [ ] I can explain the difference between L4 and L7 load balancing
- [ ] I know when to use Round Robin vs Least Connections
- [ ] I understand why Consistent Hashing is better than IP Hash for dynamic pools
- [ ] I can describe how health checks keep a pool clean
- [ ] I know why stateless services scale better than sticky sessions

---

## 🧠 Knowledge Check

<Quiz quiz-id="02-scalability-load-balancing" />

---

➡️ **Next:** [Level 3 — Databases](../03-databases/README.md)
