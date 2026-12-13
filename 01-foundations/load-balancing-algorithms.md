---
title: Load Balancing Algorithms — Complete Guide
related:
  - foundations/clustering-fundamentals
  - foundations/fault-tolerance-crashes
  - foundations/high-level-architecture
  - foundations/networking
  - scalability/load-balancing
---

<script setup>
const lbPlaygroundCode = `// Interactive Load Balancing Algorithms Lab
// Click "Run Code" to compare Smooth Weighted Round Robin, Least Connections,
// and Consistent Hashing vs. Modulo Hashing!

// === 1. Smooth Weighted Round Robin (Nginx Algorithm) ===
class SmoothWeightedRR {
  constructor(nodes) {
    this.nodes = nodes.map((n) => ({ ...n, currentWeight: 0, healthy: true, hits: 0 }));
  }

  next() {
    const pool = this.nodes.filter((n) => n.healthy);
    const totalWeight = pool.reduce((sum, n) => sum + n.weight, 0);
    let best = pool[0];
    for (const node of pool) {
      node.currentWeight += node.weight;
      if (node.currentWeight > best.currentWeight) best = node;
    }
    best.currentWeight -= totalWeight;
    best.hits++;
    return best.name;
  }
}

const swrr = new SmoothWeightedRR([
  { name: "app-large (w=5)", weight: 5 },
  { name: "app-med (w=2)", weight: 2 },
  { name: "canary (w=1)", weight: 1 },
]);
const swrrSeq = Array.from({ length: 8 }, () => swrr.next());
log("=== 1. Smooth Weighted Round Robin (8 Requests, Weights 5:2:1) ===");
log("Dispatch order:", swrrSeq.join(" -> "));
log("Totals:", swrr.nodes.map((n) => n.name + ": " + n.hits));

// === 2. Least Connections (Variable Workloads) ===
class LeastConnections {
  constructor(names) {
    this.nodes = names.map((name) => ({ name, active: 0, total: 0, healthy: true }));
  }

  acquire() {
    const pool = this.nodes.filter((n) => n.healthy);
    const best = pool.reduce((a, b) => (a.active <= b.active ? a : b));
    best.active++;
    best.total++;
    return best;
  }

  release(node) {
    node.active = Math.max(0, node.active - 1);
  }
}

const lc = new LeastConnections(["S1", "S2", "S3"]);
const r1 = lc.acquire(); // S1 gets stuck on a slow DB query
const r2 = lc.acquire(); // S2 handles quick request
const r3 = lc.acquire(); // S3 handles quick request
lc.release(r2);          // S2 finishes!
lc.release(r3);          // S3 finishes!
const r4 = lc.acquire(); // Picks S2 (0 active) instead of piling on S1
const r5 = lc.acquire(); // Picks S3 (0 active)
log("\\n=== 2. Least Connections (Slow S1 Query Protection) ===");
log("R1->R5 routed to:", [r1.name, r2.name, r3.name, r4.name, r5.name].join(" -> "));
log("Active conns right now:", lc.nodes.map((n) => n.name + "=" + n.active).join(", "));

// === 3. Modulo Hash vs Ring Hash Churn When Adding a 4th Server ===
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

class MiniConsistentRing {
  constructor(servers, vnodes = 100) {
    this.ring = [];
    servers.forEach((s) => this.add(s, vnodes));
  }

  add(server, vnodes = 100) {
    for (let i = 0; i < vnodes; i++) {
      this.ring.push({ hash: fnv1a(server + "#" + i), server });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }

  pick(key) {
    const h = fnv1a(key);
    let lo = 0, hi = this.ring.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].hash >= h) { ans = mid; hi = mid - 1; }
      else lo = mid + 1;
    }
    return this.ring[ans].server;
  }
}

const clients = Array.from({ length: 1000 }, (_, i) => "10.0." + (i >> 8) + "." + (i & 255));
const modBefore = clients.map((ip) => fnv1a(ip) % 3);
const modAfter = clients.map((ip) => fnv1a(ip) % 4);
const modMoved = modBefore.filter((s, i) => s !== modAfter[i]).length;

const ring = new MiniConsistentRing(["S1", "S2", "S3"]);
const ringBefore = clients.map((ip) => ring.pick(ip));
ring.add("S4");
const ringAfter = clients.map((ip) => ring.pick(ip));
const ringMoved = ringBefore.filter((s, i) => s !== ringAfter[i]).length;

log("\\n=== 3. Sticky Routing Churn (3 -> 4 Servers across 1,000 IPs) ===");
log("Naive Modulo (hash % N) remapped:", modMoved + "/1000 (" + (modMoved / 10).toFixed(1) + "%)");
log("Consistent Hash Ring remapped:   ", ringMoved + "/1000 (" + (ringMoved / 10).toFixed(1) + "% — ~25% ideal!)");`;
</script>

# ⚖️ Load Balancing Algorithms — Complete Guide

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** A **load balancing algorithm** is the routing rule a load balancer uses to pick _which_ healthy backend server handles each incoming request — balancing throughput, response latency, hardware capacity, and cache/session affinity.

Think of a busy supermarket with 5 checkout lanes:

- Sending the next shopper to lane `1 → 2 → 3 → 4 → 5` regardless of basket size is **Round Robin** — fast and fair when everyone buys 5 items.
- Sending more shoppers to two double-speed express lanes is **Weighted Round Robin**.
- Sending each newcomer to whichever cashier currently has the shortest queue is **Least Connections**.
- Sending returning VIP shoppers back to the same cashier who already pulled their loyalty file is **IP Hash / Consistent Hashing**.

::: tip TL;DR — Picking the Right Algorithm in 10 Seconds

- **Homogeneous stateless REST APIs:** Start with **Round Robin** (or **Power of Two Choices** at very high scale).
- **Mixed server sizes or Canary rollouts (`95% v1 / 5% v2`):** Use **Smooth Weighted Round Robin**.
- **Long-lived connections (WebSockets, file uploads, slow SQL/AI streams):** Use **Least Connections** or **Least Response Time**.
- **Cache servers or stateful routing without blowing up keys on scale-out:** Use **Consistent Hashing with Virtual Nodes** (prefer **Redis** over sticky **IP Hash** for web sessions).
  :::

---

## Quick Navigation

- [Architecture Overview & Interactive Simulator](#architecture-overview-interactive-simulator)
- [1. Static Algorithms: Round Robin & Smooth Weighted Round Robin](#1-static-algorithms-round-robin-smooth-weighted-round-robin)
- [2. Dynamic Algorithms: Least Connections, Response Time & P2C](#2-dynamic-algorithms-least-connections-response-time-p2c)
- [3. Hash-Based Algorithms: IP Hash vs. Consistent Hashing](#3-hash-based-algorithms-ip-hash-vs-consistent-hashing)
- [4. Health Checks, Graceful Draining & Key Trade-Offs](#4-health-checks-graceful-draining-key-trade-offs)
- [5. Interactive JavaScript Sandbox](#5-interactive-javascript-sandbox)
- [6. Real-World Use Cases & Algorithm Matrix](#6-real-world-use-cases-algorithm-matrix)
- [7. Common Mistakes & Knowledge Check](#7-common-mistakes-knowledge-check)

---

## Architecture Overview & Interactive Simulator

A load balancer sits as a **Reverse Proxy** between clients and your private server pool. It terminates TLS, monitors server health (`/healthz`), and routes traffic only to healthy nodes:

```mermaid
flowchart LR
    Users["📱 Clients (Web / Mobile)"] -->|"HTTPS :443"| LB["⚖️ Load Balancer<br/>Health Checks · Routing Rule"]
    LB -->|"Healthy ✅"| S1["🖥️ App Server 1"]
    LB -->|"Healthy ✅"| S2["🖥️ App Server 2"]
    LB -.->|"Health Check Failed ❌ (Removed)"| S3["💥 App Server 3"]
    S1 & S2 --> Store[("⚡ Shared Redis & DB")]
```

<div class="concept-grid">

<ConceptCard title="Round Robin" icon="🔄" difficulty="beginner" :tags="['static', 'O(1)']">
Rotates sequentially across healthy servers. Zero state tracking; best when servers and request durations are uniform.
</ConceptCard>

<ConceptCard title="Weighted Round Robin" icon="⚖️" difficulty="beginner" :tags="['capacity', 'canary']">
Sends proportionally more traffic to stronger machines or smoothly steers 5–10% traffic to a canary release.
</ConceptCard>

<ConceptCard title="Least Connections" icon="📉" difficulty="beginner" :tags="['dynamic', 'websockets']">
Picks the server with the fewest open connections right now — preventing slow queries from piling onto one box.
</ConceptCard>

<ConceptCard title="Least Response Time" icon="⏱️" difficulty="intermediate" :tags="['latency', 'ewma']">
Combines active connections with recent response latency so overloaded or GC-paused nodes receive less traffic automatically.
</ConceptCard>

<ConceptCard title="IP Hash (Sticky)" icon="🔐" difficulty="beginner" :tags="['affinity', 'l4/l7']">
Hashes client IP (`hash % N`) to pin returning clients to the same backend — simple, but breaks behind shared NATs or scaling events.
</ConceptCard>

<ConceptCard title="Consistent Hashing" icon="💍" difficulty="intermediate" :tags="['ring', 'vnodes']">
Maps keys and virtual server nodes onto a 32-bit ring so adding or losing a server remaps only `~1/(N+1)` keys instead of most traffic.
</ConceptCard>

</div>

### Try It Live: Interactive Load Balancer Simulator

Switch tabs between **Round Robin**, **Weighted Round Robin** (drag server weights `1–5`), **Least Connections**, and **IP Hash** (switch Client IPs). Click **Send Request**, **Burst (5)**, or **▶ Auto Traffic** and watch the **Live Dispatch Feed** and traffic share bars react in real time:

<ClientOnly>
  <LoadBalancer />
</ClientOnly>

---

## 1. Static Algorithms: Round Robin & Smooth Weighted Round Robin

Static algorithms follow a deterministic schedule without inspecting live backend CPU, memory, or open socket counts. That makes them **blazingly fast (`O(1)`)** and easy to reason about.

### 1.1 Round Robin

**How it works:** Maintains a single atomic cursor `i` and forwards each new request to `healthyServers[i % N]`, advancing `i` every request.

```mermaid
sequenceDiagram
    autonumber
    participant C as "📱 Clients"
    participant LB as "⚖️ Load Balancer"
    participant S1 as "🖥️ Server 1"
    participant S2 as "🖥️ Server 2"
    participant S3 as "🖥️ Server 3"

    C->>LB: Request 1
    LB->>S1: Forward (cursor = 0)
    C->>LB: Request 2
    LB->>S2: Forward (cursor = 1)
    C->>LB: Request 3
    LB->>S3: Forward (cursor = 2)
    C->>LB: Request 4
    LB->>S1: Forward (cursor wraps to 0)
```

```javascript
// round-robin.mjs — O(1) Round Robin with health-check filtering
export class RoundRobinLB {
  constructor(servers) {
    this.servers = servers.map((host) => ({ host, healthy: true }));
    this.index = 0;
  }

  setHealth(host, isHealthy) {
    const server = this.servers.find((s) => s.host === host);
    if (server) server.healthy = isHealthy;
  }

  getNextServer() {
    const healthyPool = this.servers.filter((s) => s.healthy);
    if (healthyPool.length === 0) {
      throw new Error("503 Service Unavailable: no healthy backends");
    }

    const server = healthyPool[this.index % healthyPool.length];
    this.index = (this.index + 1) % healthyPool.length;
    return server.host;
  }
}

const lb = new RoundRobinLB(["api-1:8080", "api-2:8080", "api-3:8080"]);
lb.setHealth("api-2:8080", false); // Server 2 failed /healthz check
console.log(lb.getNextServer()); // api-1:8080
console.log(lb.getNextServer()); // api-3:8080 (skips crashed api-2)
console.log(lb.getNextServer()); // api-1:8080
```

- **Best use case:** Pools of identical, stateless REST/JSON servers where every request finishes in roughly `5–20 ms`.
- **Limitation:** Blind to server load — if one request triggers a heavy 10-second report export on `api-1`, Round Robin keeps piling more requests onto `api-1`.

---

### 1.2 Weighted Round Robin (`Smooth WRR`)

**How it works:** When servers have uneven CPU/RAM (e.g., an 8-vCPU VM alongside a 2-vCPU VM) or when launching a **canary deployment** (`95%` stable, `5%` new release), assign integer **weights**.

> [!TIP]
> **Why Naive Weighted Round Robin Causes Spikes:** Expanding weights `[A, A, A, A, A, B, B, C]` sends **5 consecutive requests** to `A` in a sudden micro-burst! Production proxies (like **Nginx**) use **Smooth Weighted Round Robin**, which interleaves requests evenly (`A → B → A → A → C → A → B → A`) while keeping the exact `5:2:1` ratio.

```mermaid
flowchart LR
    LB["⚖️ Smooth Weighted LB<br/>Total Weight = 8"] -->|"5/8 = 62.5%<br/>(Interleaved)"| S1["🖥️ Large Node (weight: 5)<br/>16 vCPU"]
    LB -->|"2/8 = 25.0%<br/>(Interleaved)"| S2["🖥️ Medium Node (weight: 2)<br/>8 vCPU"]
    LB -->|"1/8 = 12.5%<br/>(Canary)"| S3["🧪 Canary v2 (weight: 1)<br/>Rollout Test"]
```

```javascript
// smooth-weighted-rr.mjs — Nginx-style Smooth Weighted Round Robin
export class SmoothWeightedRoundRobinLB {
  constructor(nodes) {
    // nodes = [{ host: "s1", weight: 5 }, ...]
    this.nodes = nodes.map((n) => ({
      host: n.host,
      weight: n.weight,
      currentWeight: 0,
      healthy: true,
    }));
  }

  getNextServer() {
    const healthy = this.nodes.filter((n) => n.healthy);
    if (healthy.length === 0) throw new Error("503 No healthy servers");

    let totalWeight = 0;
    let best = healthy[0];

    for (const node of healthy) {
      node.currentWeight += node.weight;
      totalWeight += node.weight;
      if (node.currentWeight > best.currentWeight) {
        best = node;
      }
    }

    best.currentWeight -= totalWeight;
    return best.host;
  }
}

const wrr = new SmoothWeightedRoundRobinLB([
  { host: "large-node", weight: 5 },
  { host: "medium-node", weight: 2 },
  { host: "canary-v2", weight: 1 },
]);

// Notice no 5-in-a-row burst onto large-node!
console.log(Array.from({ length: 8 }, () => wrr.getNextServer()));
```

- **Best use case:** Heterogeneous cloud instance fleets (`c7g.4xlarge` + `c7g.large`) and **blue/green or canary rollouts** where you ramp traffic gradually (`1% → 10% → 50% → 100%`).

---

## 2. Dynamic Algorithms: Least Connections, Response Time & P2C

Dynamic algorithms observe **live server state** (active connections or recent latency) before routing the next request.

### 2.1 Least Connections

**How it works:** Counts how many requests/sockets are _currently open_ on each backend and sends each new request to the server with the **lowest active connection count**.

Why it beats Round Robin on mixed workloads: if `Server 1` is stuck streaming a 500 MB file or running a slow SQL join while `Server 2` and `Server 3` finish quick JSON queries in `3 ms`, Least Connections steers new traffic away from `Server 1` automatically.

```mermaid
flowchart TD
    Req["📩 Incoming Request"] --> LB["⚖️ Least Connections LB"]
    LB -->|"12 active conns (Busy)"| S1["🖥️ Server 1"]
    LB -->|"2 active conns ✅ Selected!"| S2["🖥️ Server 2"]
    LB -->|"7 active conns"| S3["🖥️ Server 3"]
```

```javascript
// least-connections.mjs — Safe connection tracking with try/finally release
export class LeastConnectionsLB {
  constructor(hosts) {
    this.servers = hosts.map((host) => ({
      host,
      activeConnections: 0,
      healthy: true,
    }));
  }

  acquire() {
    const healthy = this.servers.filter((s) => s.healthy);
    if (healthy.length === 0) throw new Error("503 No healthy backends");

    const best = healthy.reduce((min, curr) =>
      curr.activeConnections < min.activeConnections ? curr : min
    );
    best.activeConnections++;
    return best;
  }

  release(server) {
    server.activeConnections = Math.max(0, server.activeConnections - 1);
  }
}

// Usage pattern: always release inside `finally` so errors never leak counts!
async function dispatch(lb, workFn) {
  const target = lb.acquire();
  try {
    return await workFn(target.host);
  } finally {
    lb.release(target);
  }
}
```

- **Best use case:** **WebSockets**, **gRPC streams**, **AI/LLM token streaming**, **file uploads/downloads**, and GraphQL APIs where request durations vary from `5 ms` to `30 s`.

---

### 2.2 Least Response Time & Power of Two Choices (`P2C`)

1. **Least Response Time (EWMA Latency):** Tracks an **Exponentially Weighted Moving Average (EWMA)** of response time alongside active connections:

<MathFormula
  latex="\text{Score}_i = (\text{ActiveConnections}_i + 1) \times \text{EWMA\_Latency}_i"
  tooltip="Multiplying (active connections + 1) by smoothed response latency ensures a server experiencing GC pauses, CPU throttling, or noisy-neighbor slowdown gets bypassed even if its connection count looks modest."
  display
/>

> [!WARNING]
> **Watch Out for "Fast-Fail" Traps!** If a broken backend instantly returns `500 Internal Server Error` in `0.4 ms`, naive Least Response Time thinks it is the fastest server and floods it with 100% of traffic! Always ignore `5xx` responses or penalize erroring nodes in latency scoring.

```javascript
// least-response-time.mjs — Combines open connections with smoothed latency
export class LeastResponseTimeLB {
  constructor(hosts) {
    this.servers = hosts.map((host) => ({
      host,
      active: 0,
      ewmaLatencyMs: 20, // Initial optimistic baseline
    }));
  }

  acquire() {
    const best = this.servers.reduce((min, curr) => {
      const minScore = (min.active + 1) * min.ewmaLatencyMs;
      const currScore = (curr.active + 1) * curr.ewmaLatencyMs;
      return currScore < minScore ? curr : min;
    });
    best.active++;
    return best;
  }

  release(server, durationMs, ok = true) {
    server.active = Math.max(0, server.active - 1);
    // Penalize 5xx responses instead of rewarding fast failures
    const effectiveMs = ok ? durationMs : Math.max(durationMs, 500);
    server.ewmaLatencyMs = 0.7 * server.ewmaLatencyMs + 0.3 * effectiveMs;
  }
}
```

2. **Power of Two Choices (`P2C`):** Scanning 1,000 servers on every request is $O(N)$, and with multiple load balancers running in parallel, everyone picking the _single_ emptiest server creates a **thundering herd**. Instead, **Envoy** and **Linkerd** pick **two healthy servers at random** and route to whichever of those two has fewer active connections — running in $O(1)$ time while cutting max queue imbalance dramatically!

---

## 3. Hash-Based Algorithms: IP Hash vs. Consistent Hashing

Sometimes you _want_ the same client or resource ID to keep hitting the same backend — for example, to preserve **local in-memory L1 caches**, **WebSocket rooms**, or legacy **in-memory sticky sessions**.

### 3.1 IP Hash (`hash(ip) % N`)

**How it works:** Computes an integer hash of the client IP (or an HTTP header/cookie) and takes modulo `N` (number of servers) so the same IP deterministically resolves to the same server index.

```mermaid
flowchart LR
    C1["💻 192.168.1.10<br/>hash % 3 = 0"] --> LB["⚖️ IP Hash LB"]
    C2["💻 203.0.113.5<br/>hash % 3 = 1"] --> LB
    C3["💻 198.51.100.8<br/>hash % 3 = 2"] --> LB
    LB --> S1["🖥️ Server 0"]
    LB --> S2["🖥️ Server 1"]
    LB --> S3["🖥️ Server 2"]
```

```javascript
// ip-hash.mjs — FNV-1a IP Hash (avoids simple digit-sum collisions)
export class IpHashLB {
  constructor(servers) {
    this.servers = servers;
  }

  hashIp(ip) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < ip.length; i++) {
      hash ^= ip.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  getServer(clientIp) {
    if (this.servers.length === 0) throw new Error("No servers available");
    const index = this.hashIp(clientIp) % this.servers.length;
    return this.servers[index];
  }
}
```

**Two Big Catch-22s with Modulo IP Hash:**

1. **Corporate / Mobile NAT Skew:** Thousands of users behind one office router or carrier NAT share the exact same public IP — hammering one backend while siblings sit idle.
2. **Cluster Resize Storm:** Changing `N` from `3` to `4` changes `hash % N` for **~75% of all clients**, wiping out sticky sessions and local caches simultaneously!

---

### 3.2 Consistent Hashing (Hash Ring + Virtual Nodes)

**How it works:** Instead of `hash % N`, **Consistent Hashing** places both servers (replicated across `100–200` **Virtual Nodes** each for smooth balance) and request keys onto a circular `0 → 2³² - 1` ring. Each request routes clockwise to the next virtual node.

When you add or remove a server on an `N`-server ring, only keys belonging to that slice move:

<MathFormula
  latex="R_{\text{moved}} \approx \frac{1}{N + 1}"
  tooltip="Adding 1 server to a 3-server consistent hash ring moves only ~25% of keys instead of ~75% with modulo hashing!"
  display
/>

Add or remove servers and toggle **Virtual Nodes** interactively on the ring below:

<ClientOnly>
  <ConsistentHashRing />
</ClientOnly>

```javascript
// consistent-hash-lb.mjs — Binary-search ring router with virtual nodes
export class ConsistentHashLB {
  constructor(servers = [], virtualNodes = 120) {
    this.virtualNodes = virtualNodes;
    this.ring = []; // Sorted [{ hash, server }]
    for (const s of servers) this.addServer(s);
  }

  #hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  addServer(server) {
    for (let v = 0; v < this.virtualNodes; v++) {
      this.ring.push({ hash: this.#hash(`${server}#vn:${v}`), server });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }

  getServer(routingKey) {
    if (this.ring.length === 0) throw new Error("Empty hash ring");
    const target = this.#hash(String(routingKey));
    let lo = 0;
    let hi = this.ring.length - 1;
    let ans = 0;

    // Binary search O(log(N * V)) for first virtual node >= target
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].hash >= target) {
        ans = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }
    return this.ring[ans].server;
  }
}
```

- **Best use case:** Routing to **sharded in-memory caches** (Memcached, Redis proxies), **rate-limiter shards**, or **stateful multiplayer game/chat partitions** where cache warmth must survive autoscaling. _(Go deeper in [Scalability: Load Balancing & Hash Rings](../02-scalability/load-balancing.md))_

---

## 4. Health Checks, Graceful Draining & Key Trade-Offs

An algorithm is useless if it routes 25% of users straight into a crashed server! Production load balancers combine **active probes** (`GET /healthz` every 2–5 seconds), **passive outlier detection** (ejecting a node after consecutive 5xx/timeouts), and **connection draining** (letting in-flight requests finish before shutting down a node during a deploy):

```mermaid
sequenceDiagram
    autonumber
    participant LB as "⚖️ Load Balancer"
    participant S1 as "🖥️ Node 1 (Healthy)"
    participant S2 as "🖥️ Node 2 (Deploying / Draining)"

    loop Active /healthz Checks
        LB->>S1: GET /healthz
        S1-->>LB: 200 OK (DB & Cache reachable)
        LB->>S2: GET /healthz
        S2-->>LB: 503 Draining (Shutting down)
    end

    Note over LB,S2: Stop sending NEW traffic to Node 2 immediately
    LB->>S1: Route all new requests -> Node 1
    Note over S2: Finish existing in-flight requests (30s drain) -> Safe exit ✅
```

<TradeOffTable
  left-title="Static (Round Robin / Weighted)"
  left-tagline="Deterministic sequence, zero runtime tracking"
  right-title="Dynamic (Least Conns / Response Time)"
  right-tagline="Adapts live to backend load & latency"
  :rows="[
    {
      label: 'CPU & Memory Overhead',
      left: 'Near zero — single atomic counter or weight cursor',
      right: 'Tracks active socket counts and latency histograms per backend',
      why: 'Static algorithms scale effortlessly to millions of RPS at L4/L7 proxies with minimal memory.'
    },
    {
      label: 'Handling Slow Queries',
      left: 'Poor — keeps assigning requests to a stalling server',
      right: 'Strong — routes around busy or GC-paused nodes automatically',
      why: 'When one request takes 3 seconds instead of 5 ms, Least Connections shifts subsequent callers to idle servers.'
    },
    {
      label: 'Multi-LB Coordination',
      left: 'Trivial — independent LB instances rotate cleanly',
      right: 'Each LB only sees its own open connections (solved by P2C)',
      why: 'In multi-LB fleets, Power of Two Choices prevents every LB from stamping onto the same single server.'
    }
  ]"
/>

<TradeOffTable
  left-title="Modulo Hash (hash % N)"
  left-tagline="Simple array index lookup"
  right-title="Consistent Hashing (Ring + VNodes)"
  right-tagline="Minimal key movement on scaling"
  :rows="[
    {
      label: 'Resizing Impact (3 → 4 nodes)',
      left: 'Remaps ~75% of keys/clients across the fleet',
      right: 'Remaps only ~25% (1 / (N + 1)) of keys',
      why: 'Modulo depends directly on N, whereas a ring only reassigns the slice carved out for the new node.'
    },
    {
      label: 'Load Balance Uniformity',
      left: 'Uniform if input keys are well hashed',
      right: 'Requires 100–200 virtual nodes per physical server',
      why: 'Without virtual nodes, 3 servers on a circle create wildly unequal arc lengths.'
    },
    {
      label: 'Best Fit',
      left: 'Fixed static pools where N almost never changes',
      right: 'Elastic distributed caches, stateful shards, edge routing',
      why: 'Any elastic pool that autoscales or loses nodes needs Consistent Hashing to avoid cache stampedes.'
    }
  ]"
/>

---

## 5. Interactive JavaScript Sandbox

Click **Run Code** below to test **Smooth Weighted Round Robin**, **Least Connections protecting a slow server**, and **Consistent Hashing vs. Modulo Hash churn** across 1,000 client IPs live in your browser:

<CodePlayground
  title="Load Balancing Algorithms Benchmark Lab"
  description="Run and edit live JavaScript comparing Smooth WRR interleaving, Least Connections under slow queries, and 3→4 server hash churn."
  :code="lbPlaygroundCode"
  editorHeight="380px"
/>

---

## 6. Real-World Use Cases & Algorithm Matrix

| Real-World System / Scenario             | Recommended Algorithm                       | Why This Algorithm Wins                                                | Production Safeguard                                           |
| :--------------------------------------- | :------------------------------------------ | :--------------------------------------------------------------------- | :------------------------------------------------------------- |
| **Public REST / GraphQL API Fleet**      | **Round Robin** or **Power of Two Choices** | Low overhead, uniform stateless compute across identical containers    | Externalize sessions to **Redis**; pair **Active-Passive LBs** |
| **Canary Release (`v2` Rollout)**        | **Smooth Weighted Round Robin**             | Smoothly shifts `5% → 20% → 100%` traffic without bursting `v2`        | Auto-rollback weight to `0` if `v2` 5xx rate spikes            |
| **Chat / LLM Streaming / File Uploads**  | **Least Connections**                       | Long-lived sockets stay balanced even as connections close irregularly | Set connection timeouts & graceful `SIGTERM` drain             |
| **Multi-Region Edge / Mixed Hardware**   | **Weighted Least Response Time**            | Steers traffic away from degraded zones or overloaded VMs              | Penalize fast `500` errors so broken nodes aren't favored      |
| **Distributed Cache Proxy / Game Rooms** | **Consistent Hashing (VNodes)**             | Preserves cache hit rates & room locality when nodes scale out         | Replicate hot keys across adjacent nodes on the ring           |

> **Remember the Golden Rule for Web Sessions:** Avoid relying on **IP Hash** just to store user logins in server RAM! Users on mobile networks switch IPs constantly (Wi-Fi → 5G) while corporate offices share one IP behind NAT. Keep APIs **stateless** (JWTs or Redis sessions) so any algorithm can freely route requests to the healthiest node.

---

## 7. Common Mistakes & Knowledge Check

### Four Common Pitfalls to Avoid

1. **Using IP Hash for Sticky Sessions Behind NAT:** Carrier/office NAT maps thousands of users to one IP, creating hot spots, while mobile users switching towers jump servers anyway. Externalize state to Redis instead.
2. **Skipping Health Checks or Draining:** Even the smartest algorithm sends 100% errors to a dead container until `/healthz` probes remove it and `SIGTERM` handlers drain live requests.
3. **Leaving a Single Load Balancer:** Scaling app servers to 10 nodes behind **1 Load Balancer** just moves your Single Point of Failure! Run redundant LB pairs (`Active-Passive` VIP or managed cloud ALB).
4. **Rewarding Fast `500`s in Latency Routing:** A crashed backend returning `500 Error` in `0.5 ms` looks faster than healthy `25 ms` backends unless you filter/penalize `5xx` responses.

### Knowledge Check

<Quiz
  quiz-id="01-foundations-lb-algorithms"
  title="Load Balancing Algorithms Knowledge Check"
  description="Verify your ability to pick the right routing algorithm, handle slow workloads, and avoid sticky-session traps."
  :questions="[
    {
      id: 'lba-1',
      question: 'Your API serves mostly fast 5 ms endpoints alongside a few 8-second CSV export endpoints. Which algorithm prevents requests from piling up behind a slow export?',
      options: [
        'Strict Round Robin',
        'Least Connections',
        'IP Hash (hash % N)',
        'Static Random'
      ],
      answer: 1,
      hint: 'Look for an algorithm that notices which servers still have open requests in flight.',
      explanation: 'Least Connections routes new requests to whichever server currently holds the fewest active connections, naturally steering around servers busy with 8-second exports.'
    },
    {
      id: 'lba-2',
      question: 'Why does Nginx use Smooth Weighted Round Robin instead of simply repeating [A, A, A, A, A, B, B, C]?',
      options: [
        'Because repeating names breaks TCP ports',
        'To interleave requests evenly and avoid sudden bursts of 5 consecutive requests hitting Server A',
        'To encrypt TLS certificates faster',
        'Because Smooth WRR eliminates the need for health checks'
      ],
      answer: 1,
      hint: 'Think about what happens to Server A CPU if 5 requests land back-to-back in 1 millisecond.',
      explanation: 'Smooth Weighted Round Robin interleaves weighted selections across the cycle so traffic remains evenly paced while still honoring the exact target weight ratios.'
    },
    {
      id: 'lba-3',
      question: 'What happens to modulo IP Hashing (hash(ip) % N) when you scale a 3-server pool up to 4 servers?',
      options: [
        'Zero clients move to new servers',
        'Only ~25% of clients move',
        'Roughly 75% of clients get remapped to different servers, causing cache/session churn',
        'The Load Balancer automatically converts TCP to UDP'
      ],
      answer: 2,
      hint: 'Compare hash(ip) % 3 vs hash(ip) % 4 across arbitrary hashes.',
      explanation: 'Changing the divisor N in modulo hashing alters the remainder for roughly 75% of keys; Consistent Hashing solves this by limiting key movement to ~1/(N+1).'
    },
    {
      id: 'lba-4',
      question: 'Which practices make Load Balanced clusters resilient in production? (Select all that apply)',
      type: 'multiple',
      options: [
        'Running active /healthz checks plus passive 5xx outlier ejection',
        'Externalizing login sessions to Redis so API nodes stay stateless',
        'Gracefully draining active requests before shutting down a node during deployment',
        'Storing user shopping carts only inside local Node.js variables'
      ],
      answer: [0, 1, 2],
      hint: 'Any healthy server should be able to serve any user cleanly, even during crashes or deploys.',
      explanation: 'Health checks, stateless API nodes backed by Redis, and graceful connection draining eliminate downtime during crashes and rolling deploys.'
    },
    {
      id: 'lba-5',
      question: 'In Least Response Time routing, a broken server returning 500 Internal Server Error in 0.3 ms can accidentally attract extra traffic if errors are not penalized.',
      type: 'boolean',
      answer: true,
      hint: 'If the algorithm only checks response duration without checking HTTP status codes, what looks fastest?',
      explanation: 'True! Failing immediately is faster than querying a database, so production latency-based routers always penalize or eject servers returning 5xx errors.'
    }
  ]"
/>

### Mastery Checklist

- [ ] I can compare **Static** (`Round Robin`, `Smooth Weighted Round Robin`) vs. **Dynamic** (`Least Connections`, `Least Response Time`, `P2C`) algorithms.
- [ ] I know why **Consistent Hashing + Virtual Nodes** beats `hash(key) % N` during autoscaling.
- [ ] I can explain why **stateless APIs + Redis** beat IP Hash sticky sessions behind corporate/mobile NATs.
- [ ] I know how **active `/healthz` probes** and **connection draining** prevent dropped requests during crashes and deployments.

<RelatedConcepts
  :related="[
    {
      slug: '02-scalability/load-balancing',
      title: 'Load Balancing (Level 2)',
      icon: '🚦',
      description: 'Layer 4 vs. Layer 7 load balancing, SSL termination, and consistent hash rings.'
    },
    {
      slug: '01-foundations/clustering-fundamentals',
      title: 'Clustering Fundamentals',
      icon: '🧩',
      description: 'Stateless node clusters, quorum, heartbeats, and Active-Passive vs. Active-Active.'
    },
    {
      slug: '01-foundations/fault-tolerance-crashes',
      title: 'Fault Tolerance & Crashes',
      icon: '💥',
      description: 'Handling node failures, retries with jitter, and circuit breakers.'
    },
    {
      slug: '01-foundations/high-level-architecture',
      title: 'High-Level System Architecture',
      icon: '🏗️',
      description: 'Where Load Balancers sit between CDN, APIs, Redis, and Databases.'
    },
    {
      slug: '01-foundations/networking',
      title: 'Networking in System Design',
      icon: '🌐',
      description: 'TCP handshakes, TLS termination, and API Gateway routing.'
    }
  ]"
/>
