---
title: Networking in System Design — Complete Guide
related:
  - foundations/protocols-communication
  - foundations/dns-lookup
  - foundations/what-happens-when-you-type-google
  - foundations/load-balancing-algorithms
  - foundations/clustering-fundamentals
---

<script setup>
const networkingPlaygroundCode = `// Interactive System Design Networking Simulator
// Click "Run Code" to trace DNS caching, Cold vs. Warm TCP+TLS Keep-Alive,
// and API Gateway Rate Limiting / Auth / VPC Microservice Routing!

class NetworkSimulator {
  constructor() {
    this.dnsCache = new Map();   // domain -> { ip, expiresAt }
    this.socketPool = new Set(); // warm keep-alive origins
    this.rateCounts = new Map(); // clientIp -> requestCount
    this.clockMs = 1000;
    this.services = {
      users: (id) => ({ id, name: "Ada Lovelace", tier: "pro" }),
      orders: (id) => ({ orderId: id, total: 149, status: "shipped" }),
    };
  }

  resolveDns(domain) {
    const entry = this.dnsCache.get(domain);
    if (entry && entry.expiresAt > this.clockMs) {
      return { ip: entry.ip, dnsMs: 0, cache: "HIT" };
    }
    const ip = "203.0.113.42"; // Anycast edge IP
    this.dnsCache.set(domain, { ip, expiresAt: this.clockMs + 60000 });
    return { ip, dnsMs: 32, cache: "MISS" };
  }

  connectOrReuse(origin, rttMs = 18) {
    if (this.socketPool.has(origin)) {
      return { handshakeMs: 0, connection: "WARM_KEEP_ALIVE" };
    }
    this.socketPool.add(origin);
    // Cold TCP 3-way (1 RTT) + TLS 1.3 (1 RTT) = 2 RTTs before first byte
    return { handshakeMs: rttMs * 2, connection: "COLD_TCP_TLS" };
  }

  send({ ip, domain = "api.shop.dev", path, token }) {
    const dns = this.resolveDns(domain);
    const conn = this.connectOrReuse("https://" + domain);
    const networkRttMs = 18;

    // Edge Rate Limiter (max 3 requests per client window)
    const count = (this.rateCounts.get(ip) || 0) + 1;
    this.rateCounts.set(ip, count);
    if (count > 3) {
      return {
        status: 429,
        error: "Rate Limit Exceeded",
        totalMs: dns.dnsMs + conn.handshakeMs + networkRttMs,
        dns: dns.cache,
        conn: conn.connection,
      };
    }

    // Edge Authentication Check
    if (!token) {
      return {
        status: 401,
        error: "Unauthorized",
        totalMs: dns.dnsMs + conn.handshakeMs + networkRttMs,
        dns: dns.cache,
        conn: conn.connection,
      };
    }

    // Route into Private VPC Service
    const [, , resource, id] = path.split("/");
    const handler = this.services[resource];
    if (!handler) {
      return { status: 404, error: "Route Not Found" };
    }

    const serviceMs = 8;
    return {
      status: 200,
      dns: dns.cache,
      conn: conn.connection,
      totalMs: dns.dnsMs + conn.handshakeMs + networkRttMs + serviceMs,
      payload: handler(id),
    };
  }
}

const net = new NetworkSimulator();
log("=== 1. Cold First Request (DNS Miss + TCP/TLS Handshake) ===");
log("Req #1:", net.send({ ip: "198.51.100.5", path: "/api/users/42", token: "jwt-ok" }));

log("\\n=== 2. Warm Keep-Alive Request (DNS Hit + Reused Socket) ===");
log("Req #2:", net.send({ ip: "198.51.100.5", path: "/api/orders/99", token: "jwt-ok" }));

log("\\n=== 3. Edge Security (Missing Token -> 401) & Rate Limit (-> 429) ===");
log("Req #3:", net.send({ ip: "198.51.100.5", path: "/api/users/7", token: null }));
log("Req #4:", net.send({ ip: "198.51.100.5", path: "/api/users/7", token: "jwt-ok" }));`;
</script>

# 🌐 Networking in System Design — Complete Guide

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** **Networking** is how separate machines find each other (**IP & Anycast DNS**), choose between guaranteed delivery or raw speed (**TCP vs. UDP**), encrypt bytes in transit (**TLS**), reuse connections (**Keep-Alive & HTTP/2–3**), and isolate private infrastructure behind **VPCs & API Gateways**.

Think of sending information across the internet like delivering mail across a city:

- **IP Address & Subnet** is the street address (`203.0.113.42`) and gated neighborhood (`VPC`).
- **DNS (`A`, `AAAA`, `CNAME`, `MX`)** is the global address directory translating `api.shop.dev` into that IP — or routing you to the nearest **Anycast** branch office.
- **TCP** is certified courier mail with delivery receipts (`SYN → SYN-ACK → ACK`) — slower startup, zero missing pages.
- **UDP** is throwing numbered postcards over a fence at full speed — tiny 8-byte header, zero waiting for receipts.
- **TLS (HTTPS)** seals every envelope so nobody inspecting the wire can read or alter it.
- **HTTP, WebSockets, SSE & gRPC** are the structured languages written inside the envelope.

::: tip TL;DR — The 5 Networking Rules Every System Architect Uses

- **Latency is physical:** Speed-of-light distance creates `10–200+ ms` RTTs — shrink distance with **Anycast DNS & CDN Edge PoPs**.
- **Reuse sockets aggressively:** Cold `TCP + TLS` costs **2–3 RTTs** per request; use **HTTP Keep-Alive**, **HTTP/2 multiplexing**, and **DB connection pools**.
- **Pick transport & HTTP version intentionally:** Use **TCP** for strict reliability, **UDP / HTTP/3 (QUIC)** to eliminate Head-of-Line stalls, **WebSockets/SSE** for live streams, and **gRPC** for fast internal service calls.
- **Protect private networks:** Terminate TLS, Auth, and Rate Limits at a **Public Subnet API Gateway**; hide microservices and databases inside a **Private Subnet**.
- **Bound every network call:** Never wait forever on a hung socket — enforce strict `AbortSignal.timeout()` / socket timeouts everywhere.
  :::

---

## Quick Navigation

- [1. The Networking Layers & DNS Anycast Routing](#1-the-networking-layers-dns-anycast-routing)
- [2. Transport Layer: TCP, UDP, Slow Start & Latency Math](#2-transport-layer-tcp-udp-slow-start-latency-math)
- [3. HTTP Evolution (`1.1 → 2 → 3`) & API Protocols](#3-http-evolution-11-2-3-api-protocols)
- [4. Production Topology: VPC Subnets, API Gateway & Edge Protection](#4-production-topology-vpc-subnets-api-gateway-edge-protection)
- [5. Interactive JavaScript Sandbox & Production Code](#5-interactive-javascript-sandbox-production-code)
- [6. Real-World Networking Use Cases](#6-real-world-networking-use-cases)
- [7. Common Pitfalls & Knowledge Check](#7-common-pitfalls-knowledge-check)

---

## 1. The Networking Layers & DNS Anycast Routing

Every distributed request crosses four practical layers before reaching application code:

<div class="concept-grid">

<ConceptCard title="1. IP, Subnets & NAT (Network)" icon="🧭" difficulty="beginner" :tags="['ip', 'cidr', 'vpc']">
Routes packets across networks. <strong>Public subnets</strong> face the internet; <strong>private subnets</strong> isolate microservices and databases from direct external access.
</ConceptCard>

<ConceptCard title="2. DNS & Anycast (Discovery)" icon="🔍" difficulty="beginner" :tags="['a-record', 'cname', 'anycast']">
Maps hostnames to IPs via <code>A</code> (IPv4), <code>AAAA</code> (IPv6), <code>CNAME</code> (canonical alias), or <code>MX</code> (mail) records — using <strong>Anycast BGP</strong> to hit the nearest region.
</ConceptCard>

<ConceptCard title="3. TCP, UDP & QUIC (Transport)" icon="🚚" difficulty="beginner" :tags="['tcp', 'udp', 'quic']">
<strong>TCP</strong> guarantees ordered, reliable byte streams; <strong>UDP</strong> delivers minimal 8-byte datagrams for real-time media, DNS, and <strong>HTTP/3 (QUIC)</strong>.
</ConceptCard>

<ConceptCard title="4. TLS 1.3 (Security)" icon="🔒" difficulty="beginner" :tags="['https', 'certs', 'mtls']">
Encrypts traffic in transit and verifies server identity via certificates — and uses <strong>mTLS</strong> inside private service meshes for zero-trust service calls.
</ConceptCard>

<ConceptCard title="5. HTTP/1.1 → HTTP/3 (Web)" icon="⚡" difficulty="beginner" :tags="['http2', 'http3', 'keep-alive']">
Reuses persistent connections, multiplexes concurrent streams, and eliminates TCP Head-of-Line stalls over lossy mobile networks.
</ConceptCard>

<ConceptCard title="6. REST, WS, SSE & gRPC (APIs)" icon="💬" difficulty="beginner" :tags="['rest', 'websockets', 'grpc']">
Chooses the right application contract: <strong>REST/GraphQL</strong> for public web/mobile, <strong>WebSockets/SSE</strong> for push updates, and <strong>gRPC</strong> for internal microservices.
</ConceptCard>

</div>

### How DNS Records & Anycast Route Global Users

When a browser asks `"Where is api.shop.dev?"`, DNS record types determine how resolution works:

| DNS Record         | Purpose                                               | Example                               |
| :----------------- | :---------------------------------------------------- | :------------------------------------ |
| **`A` Record**     | Maps domain directly to an **IPv4** address           | `api.shop.dev → 203.0.113.42`         |
| **`AAAA` Record**  | Maps domain directly to an **IPv6** address           | `api.shop.dev → 2001:db8::1`          |
| **`CNAME` Record** | Aliases one domain name to its **canonical hostname** | `www.shop.dev → edge.cdnprovider.net` |
| **`MX` Record**    | Routes email to mail servers                          | `shop.dev → mail.shop.dev`            |

With **Anycast DNS / Anycast CDN**, dozens of edge servers across Tokyo, Frankfurt, Virginia, and São Paulo advertise the **exact same IP address** via BGP routing. The internet automatically routes each user's packets to the **topologically closest server**!

Test how physical distance and **Anycast Edge routing** slash network latency worldwide:

<ClientOnly>
  <CDN />
</ClientOnly>

---

## 2. Transport Layer: TCP, UDP, Slow Start & Latency Math

### 2.1 TCP 3-Way Handshake, TLS 1.3 & Slow Start

Every fresh HTTPS connection over TCP runs a **TCP 3-Way Handshake** (`SYN → SYN-ACK → ACK`, `1 RTT`) followed by a **TLS 1.3 Handshake** (`1 RTT`) before sending the very first byte of application JSON:

```mermaid
sequenceDiagram
    autonumber
    participant C as "💻 Client"
    participant S as "🖥️ Server"

    Note over C,S: 1. TCP 3-Way Handshake (1 RTT)
    C->>S: SYN (seq = 100)
    S-->>C: SYN-ACK (seq = 200, ack = 101)
    C->>S: ACK (Connected!)

    Note over C,S: 2. TLS 1.3 Encryption (1 RTT)
    C->>S: ClientHello + KeyShare
    S-->>C: ServerHello + Certificate + Finished

    Note over C,S: 3. Application Data (TCP Slow Start active)
    C->>S: GET /api/users/42 (HTTPS)
    S-->>C: 200 OK { id: 42 }
```

**Three critical TCP mechanics every engineer should know:**

1. **TCP Slow Start:** A brand-new TCP connection doesn't blast packets at full gigabit speed immediately (which would overflow router buffers). Instead, it starts with a small **congestion window (`cwnd`)** and doubles it with each acknowledged round trip until hitting capacity or detecting packet loss.
2. **Connection Reuse (`Keep-Alive` / Pooling):** Closing and re-opening TCP sockets per API call forces you to repay both the `2–3 RTT` handshake penalty _and_ TCP Slow Start! Reusing warm sockets skips handshakes completely.
3. **Ephemeral Port Exhaustion:** Creating thousands of unpooled outbound HTTP connections leaves sockets stuck in `TIME_WAIT` (~60s), eventually exhausting all ~64k local ports on a busy backend node!

### 2.2 TCP vs. UDP Trade-Offs

<TradeOffTable
  left-title="TCP (Transmission Control)"
  left-tagline="Reliable, ordered, congestion-controlled"
  right-title="UDP (User Datagram)"
  right-tagline="Connectionless, minimal 8-byte header"
  :rows="[
    {
      label: 'Reliability & Ordering',
      left: 'Guarantees ordered byte delivery; retries dropped packets',
      right: 'Fire-and-forget — lost packets are skipped or handled by app/QUIC',
      why: 'In SQL transactions or payments, missing 1 packet breaks state. In a live 60 FPS video call, waiting 200 ms to resend a stale frame causes frozen audio.'
    },
    {
      label: 'Latency & Header Size',
      left: 'Higher — handshake + 20-byte header + Slow Start + HoL blocking',
      right: 'Minimal — zero handshake + 8-byte header + no congestion stalls',
      why: 'UDP eliminates handshake round trips, making it ideal for DNS lookups, real-time telemetry, gaming, and QUIC.'
    },
    {
      label: 'Best Use Cases',
      left: 'REST/GraphQL APIs, SQL/NoSQL DBs, Checkout, File Uploads',
      right: 'WebRTC video calls, Multiplayer gaming, DNS, HTTP/3 (QUIC)',
      why: 'Default to TCP for correctness; pick UDP/QUIC when tail latency and real-time freshness matter most.'
    }
  ]"
/>

### 2.3 Latency & Throughput Math

Distributed systems live or die by network round trips and queue delays:

**Total request latency:**

<MathFormula
  latex="t_{\text{req}} = t_{\text{DNS}} + t_{\text{TCP+TLS}} + t_{\text{net}} + t_{\text{queue}} + t_{\text{proc}}"
  tooltip="End-to-end latency equals DNS lookup + cold handshake overhead + wire propagation RTT + queue wait + backend processing time. Caching DNS and pooling connections eliminates the first two terms!"
  display
/>

**Bandwidth-Delay Product (bytes in flight needed to saturate a link):**

<MathFormula
  latex="\text{BDP} = R \times C \qquad \text{Throughput}\ (\lambda) = \frac{W}{S}"
  tooltip="BDP = round-trip time (R) × link capacity (C). If a TCP window (W) is smaller than BDP, the sender stalls waiting for ACKs even on a fast fiber line."
  display
/>

### 2.4 JavaScript Example: Connection Pooling with `http.Agent` Keep-Alive

```javascript
// pooled-http-client.mjs — Reuse warm TCP sockets & enforce strict timeouts
import http from "node:http";

// Pool up to 64 warm sockets so internal microservice calls skip handshakes
const keepAliveAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 64,
  keepAliveMsecs: 30_000,
});

export async function callInternalService(path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "user-svc.internal",
        port: 4001,
        path,
        method: "GET",
        agent: keepAliveAgent,
        timeout: 1500, // Never hang indefinitely on a dead peer
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () =>
          resolve({ status: res.statusCode, body: JSON.parse(body) })
        );
      }
    );

    req.on("timeout", () => req.destroy(new Error("Upstream timeout (504)")));
    req.on("error", reject);
    req.end();
  });
}
```

---

## 3. HTTP Evolution (`1.1 → 2 → 3`) & API Protocols

### 3.1 From HTTP/1.1 to HTTP/3 (Eliminating Head-of-Line Blocking)

| Protocol     | Transport           | Concurrency Model                                            | Key Network Breakthrough                                                              |
| :----------- | :------------------ | :----------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| **HTTP/1.1** | TCP                 | 1 active request per TCP socket (`~6` sockets per browser)   | Added `Keep-Alive`, but blocked by **HTTP Head-of-Line (HoL)** stalls                 |
| **HTTP/2**   | TCP                 | **Multiplexed binary streams** over 1 TCP connection         | Fixes HTTP HoL blocking, **but a single dropped TCP packet still stalls all streams** |
| **HTTP/3**   | **QUIC (over UDP)** | **Independent encrypted streams** over UDP (`0-RTT`/`1-RTT`) | **Eliminates TCP Head-of-Line blocking** — one lost packet pauses only that stream    |

```mermaid
flowchart LR
    subgraph H1["HTTP/1.1 (TCP) — Sequential"]
        A1["Req 1"] --> A2["Req 2 waits for Req 1 ❌"]
    end

    subgraph H2["HTTP/2 (TCP) — Multiplexed"]
        B1["Stream 1 + Stream 2 + Stream 3"] --> B2["Single TCP Socket<br/>(1 dropped packet pauses all ⚠️)"]
    end

    subgraph H3["HTTP/3 (QUIC / UDP) — Independent"]
        C1["Stream 1 (Independent)"]
        C2["Stream 2 (Packet lost — only Stream 2 retries)"]
        C3["Stream 3 (Keeps flowing ✅)"]
    end
```

### 3.2 Choosing the Right API Communication Style

```mermaid
flowchart LR
    Client["📱 Web / Mobile Client"] -->|"REST / GraphQL (HTTPS)"| Gateway["🛡️ API Gateway"]
    Client <-->|"WebSockets (Full-Duplex)"| Chat["💬 Live Chat & Multiplayer"]
    Client -.->|"SSE (Server -> Client Stream)"| Feed["📡 AI Tokens & Live Tickers"]
    Gateway -->|"gRPC / Protobuf (HTTP/2)"| Internal["🔧 Internal Microservices"]
```

<TradeOffTable
  left-title="REST (JSON over HTTP)"
  left-tagline="Human-readable, cache-friendly, universal"
  right-title="gRPC (Protobuf over HTTP/2)"
  right-tagline="Binary contracts, streaming, ultra-fast"
  :rows="[
    {
      label: 'Payload Size & Speed',
      left: 'Text JSON — easy to inspect, heavier over the wire',
      right: 'Binary Protobuf — 30–50% smaller and ~5–10× faster to serialize',
      why: 'Internal service-to-service meshes serialize millions of payloads/sec where binary encoding saves substantial CPU and egress.'
    },
    {
      label: 'Browser & Edge Caching',
      left: 'Native browser fetch + standard CDN HTTP GET caching',
      right: 'Requires gRPC-Web proxy for browsers; POST-based so not CDN-cached',
      why: 'Public web/mobile APIs favor REST/GraphQL for universal browser compatibility and HTTP caching.'
    },
    {
      label: 'Best Fit',
      left: 'Public APIs, third-party developer webhooks, CRUD endpoints',
      right: 'Low-latency internal microservice calls, bidirectional streaming',
      why: 'Use REST/GraphQL at the public edge and gRPC inside your private VPC.'
    }
  ]"
/>

### 3.3 JavaScript Example: Lightweight Server-Sent Events (`SSE`) Stream

When a client only needs real-time **server-to-client updates** (AI LLM token streaming, live order tracking, stock tickers), **SSE** works over standard HTTP/HTTPS without full WebSocket upgrade complexity:

```javascript
// sse-stream-server.mjs — Persistent HTTP stream for live server push updates
import http from "node:http";

http
  .createServer((req, res) => {
    if (req.url === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      const timer = setInterval(() => {
        const payload = JSON.stringify({ ts: Date.now(), status: "healthy" });
        res.write(`event: heartbeat\ndata: ${payload}\n\n`);
      }, 5000);

      // Clean up server timer immediately when client disconnects
      req.on("close", () => clearInterval(timer));
    }
  })
  .listen(3001);
```

---

## 4. Production Topology: VPC Subnets, API Gateway & Edge Protection

Never expose internal microservices or databases directly to the public internet! Place your **Load Balancer** and **API Gateway** inside a **Public Subnet** (DMZ) and hide backend services and databases inside a **Private Subnet** inside your Virtual Private Cloud (**VPC**):

```mermaid
flowchart TD
    Clients["📱 Web & Mobile Clients"] -->|"1. DNS Lookup"| DNS["🌐 Anycast DNS"]
    Clients -->|"2. HTTPS :443"| LB["⚖️ Edge Load Balancer"]
    LB --> Gateway["🛡️ API Gateway (Public Subnet)<br/>TLS · JWT Auth · Rate Limiting · Routing"]

    subgraph VPC["🔒 Private VPC Subnet (No Public IPs)"]
        Gateway -->|"/api/users + X-Request-Id"| UserSvc["👤 User Service :4001"]
        Gateway -->|"/api/orders + X-Request-Id"| OrderSvc["🛒 Order Service :4002"]
        UserSvc <-->|"gRPC + mTLS"| AuthSvc["🔐 Auth Service"]
        OrderSvc <-->|"gRPC + mTLS"| AuthSvc
        UserSvc --> DB1[("🗄️ Users DB")]
        OrderSvc --> DB2[("🗄️ Orders DB")]
    end
```

### Try It Live: API Gateway Rate Limiter at the Network Edge

Before malicious bots or bursty clients saturate your private microservices, the **API Gateway** drops excess traffic with `429 Too Many Requests`. Experiment with **Token Bucket**, **Leaky Bucket**, and **Sliding Window** limits below:

<ClientOnly>
  <RateLimiter />
</ClientOnly>

---

## 5. Interactive JavaScript Sandbox & Production Code

### 5.1 Interactive Sandbox: End-to-End Network Stack & API Gateway Lab

Click **Run Code** to trace a **Cold Request** (`DNS MISS + Cold TCP/TLS = 94 ms`), a **Warm Keep-Alive Request** (`DNS HIT + Reused Socket = 26 ms`), an **Unauthorized `401`**, and a **Rate-Limited `429`**:

<CodePlayground
  title="End-to-End Network & API Gateway Simulator"
  description="Run live JavaScript comparing Cold TCP/TLS vs. Warm Keep-Alive latency, DNS TTL hits, edge auth, and rate limiting."
  :code="networkingPlaygroundCode"
  editorHeight="380px"
/>

### 5.2 Production-Style Node.js API Gateway Proxy (`gateway.mjs`)

Modern ESM Express gateway enforcing **per-IP rate limiting (`429`)**, **Bearer auth (`401`)**, **`X-Request-Id` distributed tracing headers**, and **strict `2s` timeouts (`504` / `502`)**:

```javascript
// gateway.mjs — Public-subnet reverse proxy routing to private VPC services
import express from "express";
import crypto from "node:crypto";

const app = express();
const SERVICES = {
  users: process.env.USER_SVC_URL || "http://user-svc.internal:4001",
  orders: process.env.ORDER_SVC_URL || "http://order-svc.internal:4002",
};

const ipWindow = new Map();

// Edge Guard: Rate Limiting + Authentication + Request Tracing ID
app.use((req, res, next) => {
  const count = (ipWindow.get(req.ip) || 0) + 1;
  ipWindow.set(req.ip, count);
  if (count > 100) {
    return res
      .status(429)
      .set("Retry-After", "60")
      .json({ error: "Too Many Requests" });
  }
  if (!req.headers.authorization) {
    return res.status(401).json({ error: "Missing Authorization header" });
  }
  req.requestId = req.headers["x-request-id"] || crypto.randomUUID();
  next();
});

async function proxyGet(targetUrl, req, res) {
  try {
    const upstream = await fetch(targetUrl, {
      headers: { "X-Request-Id": req.requestId },
      signal: AbortSignal.timeout(2000), // Never hang indefinitely on slow services
    });
    const payload = await upstream.json();
    res.status(upstream.status).json(payload);
  } catch (err) {
    const code = err.name === "TimeoutError" ? 504 : 502;
    res
      .status(code)
      .json({ error: code === 504 ? "Gateway Timeout" : "Bad Gateway" });
  }
}

app.get("/api/users/:id", (req, res) =>
  proxyGet(`${SERVICES.users}/users/${req.params.id}`, req, res)
);

app.get("/api/orders/:id", (req, res) =>
  proxyGet(`${SERVICES.orders}/orders/${req.params.id}`, req, res)
);

app.listen(3000, () => console.log("API Gateway listening on :3000"));
```

---

## 6. Real-World Networking Use Cases

<div class="concept-grid">

<ConceptCard title="1. Live Video & Gaming (Zoom / Valorant)" icon="🎮" difficulty="beginner" :tags="['udp', 'webrtc', 'anycast']">
<strong>Requirement:</strong> Sub-50 ms real-time frame updates.<br/>
<strong>Network Choice:</strong> <strong>UDP / WebRTC</strong> via Anycast relays — skips dropped stale packets instead of stalling the whole stream.
</ConceptCard>

<ConceptCard title="2. Payments & Checkout (Stripe / Shopify)" icon="💳" difficulty="intermediate" :tags="['tcp', 'tls1.3', 'http2']">
<strong>Requirement:</strong> 100% payload integrity + fast mobile checkout.<br/>
<strong>Network Choice:</strong> <strong>TLS 1.3 + HTTP/2 (or HTTP/3)</strong> over pooled connections with strict timeouts and <code>Idempotency-Key</code> retries.
</ConceptCard>

<ConceptCard title="3. Chat & AI Token Streaming (Slack / ChatGPT)" icon="💬" difficulty="beginner" :tags="['websockets', 'sse', 'keep-alive']">
<strong>Requirement:</strong> Instant push messages without polling.<br/>
<strong>Network Choice:</strong> <strong>WebSockets</strong> for bidirectional group chat; <strong>SSE</strong> over HTTP/2 for unidirectional LLM token streams.
</ConceptCard>

<ConceptCard title="4. Internal Microservice Mesh (Uber / Netflix)" icon="🔧" difficulty="intermediate" :tags="['grpc', 'protobuf', 'vpc']">
<strong>Requirement:</strong> Millions of low-latency internal RPCs/sec.<br/>
<strong>Network Choice:</strong> Private VPC subnets + <strong>gRPC (Protobuf over HTTP/2)</strong> + <strong>mTLS</strong> behind a public API Gateway.
</ConceptCard>

</div>

| Workload                        | Transport & Protocol            | Connection Strategy                      | Key Latency Win                                  |
| :------------------------------ | :------------------------------ | :--------------------------------------- | :----------------------------------------------- |
| **Global Web & Media Assets**   | `HTTP/3 (QUIC/UDP)` + `HTTPS`   | Anycast CDN Edge PoPs                    | Eliminates TCP HoL stalls + cuts cross-ocean RTT |
| **Public Mobile & Web APIs**    | `REST / GraphQL` over `HTTP/2`  | Keep-Alive + Edge Compression (`Brotli`) | Multiplexes assets & API calls over 1 TLS socket |
| **Live Chat / Collaboration**   | `WebSockets` over `TCP/TLS`     | Persistent stateful sockets + Heartbeats | Zero HTTP header overhead per message            |
| **Internal Service-to-Service** | `gRPC (Protobuf)` over `HTTP/2` | Warm socket pools + `mTLS` inside VPC    | 5–10× faster serialization than JSON             |

---

## 7. Common Pitfalls & Knowledge Check

### Four Classic Networking Mistakes

1. **Opening New TCP/TLS Connections Per Request:** Paying `2–3 RTT` handshakes plus TCP Slow Start on every internal call crushes p99 latency and exhausts ephemeral ports. Always reuse sockets via `Keep-Alive` and connection pools.
2. **Missing Timeouts (`AbortSignal.timeout`):** A single hung downstream service without a timeout exhausts every open socket and thread on your API Gateway, causing a site-wide outage.
3. **Putting Databases on Public IPs:** Keep databases and internal services strictly inside **Private VPC Subnets** reachable only from your Gateway/API tier.
4. **Ignoring Mobile Packet Loss (Head-of-Line Blocking):** On lossy cellular networks, **HTTP/3 (QUIC)** keeps unrelated requests flowing when one UDP datagram drops, whereas HTTP/2 over TCP stalls the entire connection.

### Knowledge Check

<Quiz quiz-id="01-foundations-networking" />

### Mastery Checklist

- [ ] I can trace a request from **Anycast DNS (`A`, `AAAA`, `CNAME`) → TCP + TLS 1.3 → HTTP/2 or HTTP/3 → API Gateway → Private VPC**.
- [ ] I know why **TCP Slow Start** and **Keep-Alive connection pooling** dramatically impact tail latency.
- [ ] I can choose intentionally between **TCP vs. UDP**, **HTTP/2 vs. HTTP/3 (QUIC)**, and **REST vs. WebSockets vs. SSE vs. gRPC**.
- [ ] I know how **Public vs. Private VPC subnets**, **Rate Limiting**, and **timeouts** protect production systems.

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/protocols-communication',
      title: 'Protocols & Communication',
      icon: '🔌',
      description: 'Deep dive into REST, GraphQL, WebSockets, SSE, and gRPC.'
    },
    {
      slug: '01-foundations/dns-lookup',
      title: 'DNS Lookup & Resolution',
      icon: '🔍',
      description: 'How domains resolve to IPs via Root, TLD, and Authoritative servers.'
    },
    {
      slug: '01-foundations/what-happens-when-you-type-google',
      title: 'What Happens When You Type Google.com',
      icon: '🌐',
      description: 'Trace DNS, TCP handshake, TLS, CDN, and HTTP end to end.'
    },
    {
      slug: '01-foundations/load-balancing-algorithms',
      title: 'Load Balancing Algorithms',
      icon: '⚖️',
      description: 'Distributing traffic across healthy backend nodes.'
    },
    {
      slug: '06-microservices/grpc',
      title: 'gRPC & Protobuf',
      icon: '⚡',
      description: 'High-performance binary RPCs over HTTP/2 for internal microservices.'
    }
  ]"
/>
