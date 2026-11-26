---
title: Networking
related:
  - foundations/protocols-communication
  - foundations/dns-lookup
  - foundations/what-happens-when-you-type-google
  - foundations/load-balancing-algorithms
  - foundations/clustering-fundamentals
---

# 🌐 Networking in System Design

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** **Networking** is how separate computers find each other (`IP` & `DNS`), agree on reliable or ultra-fast delivery (`TCP` vs. `UDP`), encrypt data (`TLS`), and speak structured application languages (`HTTP`, `WebSockets`, `gRPC`).

Think of sending information across the internet like delivering mail across a city:

- **IP Address** is the street address (`142.250.190.46`).
- **TCP** is certified mail with delivery receipts (`SYN → SYN-ACK → ACK`) — slower, zero missing pages.
- **UDP** is throwing postcards over a fence at top speed — no receipts, zero waiting.
- **TLS (HTTPS)** seals the envelope so nobody reading the wire can inspect or tamper with it.
- **HTTP / WebSockets / gRPC** are the languages written inside the letter.

---

## 1. The 4 Networking Layers That Matter

<div class="concept-grid">

<ConceptCard title="1. IP & Subnets (Network)" icon="🧭" difficulty="beginner" :tags="['ip', 'vpc']">
Routes packets across the internet. Public subnets face users; private subnets hide databases and internal APIs.
</ConceptCard>

<ConceptCard title="2. TCP & UDP (Transport)" icon="🚚" difficulty="beginner" :tags="['tcp', 'udp']">
<strong>TCP</strong> guarantees ordered delivery; <strong>UDP</strong> trades reliability for raw speed in streaming, gaming, and DNS.
</ConceptCard>

<ConceptCard title="3. TLS / HTTPS (Security)" icon="🔒" difficulty="beginner" :tags="['encryption', 'certs']">
Encrypts traffic in transit and verifies server identity using public-key certificates before sending sensitive data.
</ConceptCard>

<ConceptCard title="4. HTTP, WS & gRPC (App)" icon="💬" difficulty="beginner" :tags="['rest', 'grpc']">
Defines request/response formats: <strong>REST/GraphQL</strong> for web/mobile APIs, <strong>WebSockets</strong> for chat, <strong>gRPC</strong> for fast internal calls.
</ConceptCard>

</div>

---

## 2. TCP vs. UDP & Connection Handshakes

Every TCP/HTTPS connection starts with a **3-Way Handshake** (`SYN → SYN-ACK → ACK`) plus TLS negotiation before the first byte of JSON moves:

```mermaid
sequenceDiagram
    participant C as 💻 Client
    participant S as 🖥️ Server

    Note over C,S: 1. TCP 3-Way Handshake (1 RTT)
    C->>S: SYN (Can we connect?)
    S-->>C: SYN-ACK (Yes, ready!)
    C->>S: ACK (Connected!)

    Note over C,S: 2. TLS 1.3 Encryption (1 RTT)
    C->>S: ClientHello + KeyShare
    S-->>C: ServerHello + Certificate + Finished

    Note over C,S: 3. Application Data
    C->>S: GET /api/users/42 (HTTPS)
    S-->>C: 200 OK { id: 42 }
```

> [!TIP]
> **Why Connection Pooling & Keep-Alive Matter:** Opening a fresh TCP + TLS connection takes **2–3 network round trips (RTTs)** before sending data. Reusing warm connections (`Keep-Alive` / HTTP/2 multiplexing / DB connection pools) eliminates that overhead!

<TradeOffTable
  left-title="TCP (Transmission Control)"
  left-tagline="Reliable, ordered, connection-based"
  right-title="UDP (User Datagram)"
  right-tagline="Fast, connectionless, fire-and-forget"
  :rows="[
    {
      label: 'Reliability',
      left: 'Retries lost packets and reorders out-of-order data',
      right: 'Drops lost packets silently — app handles recovery if needed',
      why: 'TCP guarantees every byte arrives in exact order, whereas UDP skips acknowledgments to avoid stalls.'
    },
    {
      label: 'Latency & Overhead',
      left: 'Higher — 3-way handshake + 20-byte header + congestion control',
      right: 'Minimal — zero handshake + 8-byte header',
      why: 'In live gaming or voice calls, waiting 200 ms to resend an old packet is worse than skipping one stale frame.'
    },
    {
      label: 'Best Use Cases',
      left: 'REST/GraphQL APIs, SQL/NoSQL databases, payments, file uploads',
      right: 'Video calls, live gaming, DNS lookups, HTTP/3 (QUIC)',
      why: 'Most backend APIs default to TCP; real-time media and DNS choose UDP for minimal delay.'
    }
  ]"
/>

### 📐 Latency Math — The Numbers Behind "Fast"

Distributed systems live or die by latency budgets. Three classic calculations show up in capacity-planning discussions:

**Total request latency:**

<MathFormula
  latex="t_{\text{req}} = t_{\text{net}} + t_{\text{queue}} + t_{\text{proc}}"
  tooltip="Total request latency equals network travel time + queue wait time + server processing time."
  display
/>

**Single-connection throughput (Little's Law):**

<MathFormula
  latex="\lambda = \frac{W}{S}"
  tooltip="Connection throughput (λ) equals window size in bytes (W) divided by service time per byte (S)."
  display
/>

**Bandwidth-delay product (bytes in flight to saturate a link):**

<MathFormula
  latex="BDP = R \times C"
  tooltip="Bytes in flight = round-trip time (R) × link capacity (C). Smaller TCP windows leave the link underutilized."
  display
/>

---

## 3. HTTP Evolution & API Styles

| Protocol     | Transport    | Key Breakthrough                                                |
| :----------- | :----------- | :-------------------------------------------------------------- |
| **HTTP/1.1** | TCP          | Text-based; 1 active request per TCP connection (Head-of-Line). |
| **HTTP/2**   | TCP          | Binary framing + **multiplexed streams** over 1 TCP connection. |
| **HTTP/3**   | **QUIC/UDP** | Independent streams over UDP — **eliminates TCP HoL blocking**. |

```mermaid
flowchart LR
    Client["📱 Client App"] -->|"REST / GraphQL (HTTP)"| PublicAPI["🌐 Public APIs"]
    Client <-->|"WebSockets (Persistent TCP)"| Realtime["⚡ Live Chat & Feeds"]
    PublicAPI -.->|"gRPC / Protobuf (HTTP/2)"| Internal["🔧 Internal Microservices"]
```

- **REST:** Standard HTTP verbs (`GET`, `POST`, `PUT`, `DELETE`) — easy caching and universal client support.
- **GraphQL:** Clients request exact fields needed — avoids over/under-fetching on mobile.
- **WebSockets:** Full-duplex persistent socket for chat, live dashboards, and multiplayer games.
- **gRPC:** Compact binary **Protobuf** payloads over HTTP/2 — ideal for fast internal microservice calls.

---

## 4. Architecture: Public Subnet & API Gateway

Never expose internal microservices or databases directly to the internet. Place an **API Gateway** in a **public subnet** to terminate TLS, check auth/rate limits, and forward requests into a **private subnet**:

```mermaid
flowchart TD
    Clients["📱 Web & Mobile Clients"] -->|"HTTPS"| DNS["🌐 DNS"]
    DNS -.->|"IP"| Clients
    Clients -->|"TLS"| LB["⚖️ Load Balancer"]
    LB --> Gateway["🛡️ API Gateway (Public Subnet)<br/>Auth · Rate Limit · Routing"]

    subgraph VPC["🔒 Private Internal Network"]
        Gateway -->|"/api/users"| UserSvc["👤 User Service :4001"]
        Gateway -->|"/api/orders"| OrderSvc["🛒 Order Service :4002"]
        UserSvc -.->|"gRPC"| AuthSvc["🔐 Auth Service"]
        OrderSvc -.->|"gRPC"| AuthSvc
        UserSvc --> DB1[("🗄️ Users DB")]
        OrderSvc --> DB2[("🗄️ Orders DB")]
    end
```

---

## 5. JavaScript Code Examples & Live Simulator

### 5.1 Interactive Sandbox: API Gateway Router + Rate Limiter

Click **Run Code** to trace requests flowing through an **API Gateway** enforcing **IP logging**, **per-client rate limiting (`429`)**, **auth headers (`401`)**, and **path routing** to private microservices:

<CodePlayground
  title="API Gateway Network Router Simulator"
  description="Simulates auth checks, rate limiting, and routing from public endpoints to internal private services."
  editor-height="360px"
  :code="[
    'class ApiGateway {',
    '  constructor() {',
    '    this.hits = new Map();',
    '    this.services = {',
    '      users: (id) => ({ id, name: \'Ada Lovelace\', tier: \'pro\' }),',
    '      orders: (id) => ({ orderId: id, total: 149, status: \'shipped\' })',
    '    };',
    '  }',
    '',
    '  handle({ ip, path, token }) {',
    '    const count = (this.hits.get(ip) || 0) + 1;',
    '    this.hits.set(ip, count);',
    '    if (count > 3) return log(\'🛑 429 Rate Limited -> \' + ip);',
    '    if (!token) return log(\'🔒 401 Unauthorized -> \' + path);',
    '',
    '    const [, , resource, id] = path.split(\'/\');',
    '    const svc = this.services[resource];',
    '    if (!svc) return log(\'❓ 404 Not Found -> \' + path);',
    '    log(\'✅ 200 OK [\' + ip + \'] \' + path + \' ->\', svc(id));',
    '  }',
    '}',
    '',
    'const gw = new ApiGateway();',
    'gw.handle({ ip: \'203.0.113.5\', path: \'/api/users/42\', token: \'jwt-ok\' });',
    'gw.handle({ ip: \'203.0.113.5\', path: \'/api/orders/99\', token: \'jwt-ok\' });',
    'gw.handle({ ip: \'203.0.113.5\', path: \'/api/users/7\', token: null });',
    'gw.handle({ ip: \'203.0.113.5\', path: \'/api/users/7\', token: \'jwt-ok\' });'
  ].join('\n')"
/>

### 5.2 Node.js API Gateway Proxy (`gateway.mjs`)

Modern ESM Express gateway forwarding real HTTP calls into an internal private network using native `fetch()` and strict timeouts:

```javascript
// gateway.mjs — Reverse proxy routing public requests to private VPC services
import express from "express";

const app = express();
const SERVICES = {
  users: process.env.USER_SVC_URL || "http://user-svc.internal:4001",
  orders: process.env.ORDER_SVC_URL || "http://order-svc.internal:4002",
};

// Global logging + bearer token check at the edge
app.use((req, res, next) => {
  console.log(`[Gateway] ${req.method} ${req.url} from ${req.ip}`);
  if (!req.headers.authorization) {
    return res.status(401).json({ error: "Missing Authorization header" });
  }
  next();
});

async function proxyGet(targetUrl, res) {
  try {
    const upstream = await fetch(targetUrl, {
      signal: AbortSignal.timeout(2000), // Never hang forever on slow services
    });
    const payload = await upstream.json();
    res.status(upstream.status).json(payload);
  } catch (err) {
    console.error("Upstream network error:", err.message);
    res.status(502).json({ error: "Bad Gateway" });
  }
}

app.get("/api/users/:id", (req, res) =>
  proxyGet(`${SERVICES.users}/users/${req.params.id}`, res)
);

app.get("/api/orders/:id", (req, res) =>
  proxyGet(`${SERVICES.orders}/orders/${req.params.id}`, res)
);

app.listen(3000, () => console.log("API Gateway listening on :3000"));
```

---

## 6. Pitfalls & Knowledge Check

- **Opening new TCP/TLS connections per request:** Use HTTP Keep-Alive and connection pools.
- **Putting databases on public IPs:** Keep databases and internal services inside a private subnet behind your Gateway.
- **Missing timeouts:** Always set `AbortSignal.timeout()` so one slow internal service cannot exhaust Gateway sockets.

<Quiz quiz-id="01-foundations-networking" />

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
    }
  ]"
/>
