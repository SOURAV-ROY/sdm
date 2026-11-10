---
title: README
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/CODING-STANDARDS
  - foundations/design-patterns
---

# 📡 Level 1 — Foundations (Introduction)

<DifficultyBadge level="beginner" />

> **Welcome to System Design Mastery!** 🚀
>
> This is where every journey in this project begins. Before you design Netflix, Uber, or a billion-user notification system, you need to understand **how the internet and distributed systems actually work** — DNS, HTTP, load balancers, CDNs, proxies, and fault tolerance.
>
> **Everything in this project builds on Level 1.** Master these foundations first, then every later module will make sense.

---

## 📚 Table of Contents

1. [Project Overview — Why Foundations Matter](#11-project-overview--why-foundations-matter)
2. [How Foundations Build the Full Curriculum](#12-how-foundations-build-the-full-curriculum)
3. [The Foundation Stack — Layers Explained](#13-the-foundation-stack--layers-explained)
4. [Real Example: What Happens When You Open a Website](#14-real-example-what-happens-when-you-open-a-website)
5. [How the Web Works](#15-how-the-web-works)
6. [Load Balancing](#16-load-balancing)
7. [DNS — Domain Name System](#17-dns--domain-name-system)
8. [CDN — Content Delivery Network](#18-cdn--content-delivery-network)
9. [Proxies: Forward vs Reverse](#19-proxies-forward-vs-reverse)
10. [Design Patterns in System Design](#110-design-patterns-in-system-design)
11. [Server Crashes & Fault Tolerance](#111-server-crashes--fault-tolerance)
12. [Clustering Fundamentals](#112-clustering-fundamentals)
13. [Native Mobile Stacks](#113-native-mobile-stacks)
14. [Practice Exercise](#practice-exercise)
15. [Checklist & Deep Dives](#checklist-before-moving-on)
16. [🧩 Core Concepts at a Glance](#-core-concepts-at-a-glance)

---

## 🧩 Core Concepts at a Glance {#-core-concepts-at-a-glance}

> The seven foundational pillars you must understand before designing any
> large-scale system. Each card links to its full deep-dive.

<div class="concept-grid">

<ConceptCard title="DNS Lookup" icon="🔍" difficulty="beginner" :tags="['networking', 'infrastructure']">
Translates human-readable domains (`google.com`) into IP addresses via a
hierarchical, cached lookup chain. The **first** network hop for nearly
every user request.
</ConceptCard>

<ConceptCard title="Load Balancing" icon="⚖️" difficulty="intermediate" :tags="['scaling', 'traffic']">
Distributes incoming requests across a pool of backend servers using
strategies like **round-robin**, **least-connections**, or **consistent
hashing** — and terminates unhealthy nodes automatically.
</ConceptCard>

<ConceptCard title="CDN & Caching" icon="🌐" difficulty="intermediate" :tags="['performance', 'edge']">
Replicates static and dynamic content to **edge nodes** close to users,
shaving round-trip time and shielding origin servers from traffic spikes.
</ConceptCard>

<ConceptCard title="Proxies" icon="🛡️" difficulty="beginner" :tags="['networking', 'security']">
**Forward** proxies hide clients; **reverse** proxies hide servers.
Both enable caching, TLS termination, auth, and request transformation.
</ConceptCard>

<ConceptCard title="Clustering & HA" icon="🧩" difficulty="advanced" :tags="['reliability', 'scaling']">
Multiple nodes cooperate to present a **single logical service** with
no single point of failure — via leader election, quorum, and replica
rebalancing.
</ConceptCard>

<ConceptCard title="Fault Tolerance" icon="💥" difficulty="advanced" :tags="['reliability', 'resilience']">
Designs systems that **degrade gracefully** when components fail —
using retries with backoff, circuit breakers, bulkheads, and idempotent
operations.
</ConceptCard>

<ConceptCard title="AuthN & AuthZ" icon="🔐" difficulty="intermediate" :tags="['security', 'identity']">
**Authentication** answers *"who are you?"*; **Authorization** answers
*"what can you do?"* — implemented via sessions, JWT, OAuth 2.0, and
RBAC/ABAC policies.
</ConceptCard>

<ConceptCard title="Networking Fundamentals" icon="📡" difficulty="beginner" :tags="['tcp/ip', 'http']">
The OSI layers, the TCP three-way handshake, TLS handshakes, and how
HTTP/1.1, HTTP/2, and HTTP/3 differ at the wire level.
</ConceptCard>

</div>

---

## 1.1 Project Overview — Why Foundations Matter {#11-project-overview--why-foundations-matter}

**System Design Mastery (SDM)** is a free, structured learning platform that teaches you how to design large-scale distributed systems — the same kind of architectures used at Google, Netflix, Uber, Amazon, and Meta.

### What This Project Teaches

| Goal                       | How SDM Helps                                              |
| -------------------------- | ---------------------------------------------------------- |
| **Interview preparation**  | Step-by-step frameworks for system design interviews       |
| **Production engineering** | Real-world architectures with trade-offs and capacity math |
| **Career growth**          | Progressive path from beginner to senior architect         |
| **Community learning**     | Open-source docs with diagrams, code, and case studies     |

### Mission in One Sentence

> Democratize system design knowledge — make advanced architectural concepts accessible through structured learning, visual diagrams, and real-world examples.

### Why Level 1 Comes First

Every advanced topic in this project — scaling, databases, caching, microservices, Kafka, Netflix architecture — assumes you already understand:

- How a browser reaches a server (DNS, TCP, HTTP)
- How traffic is distributed (load balancers, proxies)
- How content is delivered fast globally (CDN)
- What happens when a server crashes (fault tolerance, clustering)

```text
Without foundations → you memorize patterns but cannot explain WHY they exist.
With foundations     → you design systems with confidence and clear reasoning.
```

> [!TIP]
> New to the project? Read the full curriculum map: [Complete Guide Life Flow](./guidelife-flow.md).

---

## 1.2 How Foundations Build the Full Curriculum {#12-how-foundations-build-the-full-curriculum}

SDM is organized into **12 progressive levels**. Level 1 is the **base layer** — every other level stacks on top of it.

```mermaid
graph TD
    subgraph SDM["System Design Mastery — 12 Levels"]
        L1["📡 Level 1 — Foundations\nYOU ARE HERE"]
        L2["📈 Level 2 — Scalability"]
        L3["🗄️ Level 3 — Databases"]
        L4["⚡ Level 4 — Caching"]
        L5["📨 Level 5 — Messaging"]
        L6["🧩 Level 6 — Microservices"]
        L7["🌍 Level 7 — Real-World Systems"]
        L8["🎯 Level 8 — Case Studies"]
        L9["🔷 Level 9 — Design Patterns"]
        L10["📊 Level 10 — Monitoring"]
        L11["🔬 Level 11 — Academic Research"]
        L12["🎤 Level 12 — Interview Prep"]
    end

    L1 --> L2 --> L3 --> L4 --> L5 --> L6
    L6 --> L7
    L7 --> L8
    L7 --> L9
    L7 --> L10
    L9 --> L11
    L10 --> L11
    L8 --> L12

    style L1 fill:#2dd4bf,color:#111,stroke:none
```

### How Each Foundation Topic Powers Later Levels

| Foundation (Level 1)    | Used Later In                | Real Example                                    |
| ----------------------- | ---------------------------- | ----------------------------------------------- |
| **DNS**                 | All levels                   | Resolving `api.netflix.com` to the right region |
| **Load Balancing**      | Scalability, Microservices   | Distributing 1M req/sec across API servers      |
| **CDN**                 | Caching, Real-World Systems  | Serving Instagram images from Tokyo edge node   |
| **Reverse Proxy**       | Microservices, API Gateway   | Nginx routing `/orders` to Order Service        |
| **HTTP / Protocols**    | APIs, gRPC, Messaging        | REST endpoints, WebSocket chat                  |
| **Fault Tolerance**     | Design Patterns, Monitoring  | Circuit breaker when Payment Service is down    |
| **Clustering**          | Scalability, Databases       | Horizontal scaling of stateless web servers     |
| **Architecture Layers** | Case Studies, Interview Prep | Client → LB → API → Cache → DB diagram          |

> [!INFO]
> The homepage **Get Started** button links directly here — because every learner must start with foundations before jumping to Netflix or Uber case studies.

---

## 1.3 The Foundation Stack — Layers Explained {#13-the-foundation-stack--layers-explained}

Every modern web application follows the same layered pattern. Level 1 teaches you each layer so you can draw this diagram in any interview.

```mermaid
graph TD
    Client["👤 Client\n(Web / Mobile App)"]
    DNS["🌐 DNS\n(Resolve domain → IP)"]
    CDN["⚡ CDN\n(Cache static content globally)"]
    RP["🛡️ Reverse Proxy / Load Balancer\n(Distribute traffic)"]
    API["⚙️ API Servers\n(Stateless application logic)"]
    Cache["🔴 Cache\n(Redis — fast reads)"]
    DB["🗄️ Database\n(Source of truth)"]
    S3["📦 Object Storage\n(Images, videos, files)"]

    Client --> DNS
    DNS --> Client
    Client -->|HTTPS Request| CDN
    CDN -->|Static: cache hit| Client
    CDN -->|Dynamic: cache miss| RP
    Client -->|API calls| RP
    RP --> API
    API --> Cache
    API --> DB
    API --> S3
    Cache -.->|Cache miss| DB

    style Client fill:#e0f2fe,stroke:#0284c7
    style DNS fill:#fef3c7,stroke:#d97706
    style CDN fill:#dcfce7,stroke:#16a34a
    style RP fill:#fce7f3,stroke:#db2777
    style API fill:#ede9fe,stroke:#7c3aed
    style Cache fill:#fee2e2,stroke:#dc2626
    style DB fill:#f3f4f6,stroke:#4b5563
    style S3 fill:#f3f4f6,stroke:#4b5563
```

### Layer Responsibilities

| Layer              | Job                                            | Analogy                                        |
| ------------------ | ---------------------------------------------- | ---------------------------------------------- |
| **DNS**            | Translate `google.com` → IP address            | Phone book for the internet                    |
| **CDN**            | Serve images/CSS/JS from servers near the user | Local warehouse instead of shipping from HQ    |
| **Load Balancer**  | Spread requests across multiple servers        | Traffic cop at a busy intersection             |
| **API Servers**    | Run business logic (login, post, pay)          | The brain of the application                   |
| **Cache**          | Store hot data in memory for speed             | Sticky notes on your desk for frequent lookups |
| **Database**       | Permanent storage — source of truth            | Filing cabinet with all records                |
| **Object Storage** | Store large files (images, videos)             | Cloud photo album (S3, GCS)                    |

> [!TIP]
> Full breakdown with code: [High-Level System Architecture](./high-level-architecture.md)

---

## 1.4 Real Example: What Happens When You Open a Website {#14-real-example-what-happens-when-you-open-a-website}

This is the **classic interview question** and the best way to see all Level 1 concepts working together. When you type `https://google.com` in your browser:

```mermaid
sequenceDiagram
    participant U as You (Browser)
    participant DNS as DNS Resolver
    participant CDN as CDN Edge
    participant LB as Load Balancer
    participant S as Web Server
    participant DB as Database

    U->>DNS: What is the IP for google.com?
    DNS-->>U: 142.250.x.x

    U->>CDN: GET /logo.png (static image)
    alt CDN cache hit
        CDN-->>U: Image served in ~5ms ✅
    else CDN cache miss
        CDN->>S: Fetch from origin
        S-->>CDN: Image data
        CDN-->>U: Image + cached for next user
    end

    U->>LB: GET /search?q=system+design (HTTPS)
    LB->>S: Route to least-busy server
    S->>DB: Query data
    DB-->>S: Results
    S-->>LB: HTML / JSON response
    LB-->>U: 200 OK
```

### Step-by-Step (Plain English)

1. **DNS** — Browser asks "where is google.com?" and gets an IP address
2. **TCP + TLS** — Secure connection is established (HTTPS)
3. **CDN** — Static assets (images, CSS) served from a nearby edge server
4. **Load Balancer** — Dynamic requests routed to one of many web servers
5. **Web Server** — Processes the request, talks to database if needed
6. **Response** — HTML or JSON sent back to your browser

> [!TIP]
> Full deep dive with caching layers: [What Happens When You Type Google.com](./what-happens-when-you-type-google.md)

---

## 1.5 How the Web Works {#15-how-the-web-works}

When you type a URL in your browser, a complex sequence of events is triggered to resolve the name and fetch the content.

### System Architecture Flow

```mermaid
graph TD
    A[User Browser] -->|DNS Lookup| B(DNS Resolver)
    B --> C{Cache?}
    C -->|No| D[Root DNS]
    D --> E[TLD DNS]
    E --> F[Authoritative DNS]
    F --> B
    B -->|IP Address| A
    A -->|TCP + TLS| G[Load Balancer]
    G --> H[Web Server 1]
    G --> I[Web Server 2]
    G --> J[Web Server 3]
```

### HTTP Request-Response Cycle

```mermaid
sequenceDiagram
    participant Client
    participant Server
    participant DB

    Client->>Server: HTTP GET /page
    Server->>DB: Query User Data
    DB-->>Server: User Data Response
    Server-->>Client: HTTP 200 OK + HTML/JSON
```

### 💻 JS Example: Basic Fetch

Most web interactions start with a `fetch` request in JavaScript.

```javascript
async function getPageData() {
  try {
    const response = await fetch("https://api.example.com/data");
    if (!response.ok) throw new Error("Network response was not ok");
    const data = await response.json();
    console.log("Success:", data);
  } catch (error) {
    console.error("Error fetching data:", error);
  }
}
```

> [!TIP]
> Protocols deep dive: [Protocols & Communication](./protocols-communication.md) · [Networking Fundamentals](./networking.md)

---

## 1.6 Load Balancing {#16-load-balancing}

A **Load Balancer** distributes incoming traffic across multiple servers so no single server is overwhelmed. It is the foundation of **horizontal scaling**.

### Types of Load Balancing

| Type                  | Description                       | Use Case                |
| --------------------- | --------------------------------- | ----------------------- |
| **Round Robin**       | Each server gets requests in turn | Equal server capacity   |
| **Least Connections** | Sends to least busy server        | Varying request lengths |
| **IP Hash**           | Same client → same server         | Session persistence     |
| **Weighted**          | Powerful servers get more traffic | Mixed hardware          |

### Visualizing Load Distribution

```mermaid
graph LR
    U[Users] --- LB{Load Balancer}
    LB --> S1[Server 1]
    LB --> S2[Server 2]
    LB --> S3[Server 3]

    style LB fill:#f9f,stroke:#333,stroke-width:4px
```

### 💻 JS Example: Simplified Round Robin

```javascript
class LoadBalancer {
  constructor(servers) {
    this.servers = servers;
    this.currentIndex = 0;
  }

  getNextServer() {
    const server = this.servers[this.currentIndex];
    this.currentIndex = (this.currentIndex + 1) % this.servers.length;
    return server;
  }
}

const lb = new LoadBalancer(["Server-A", "Server-B", "Server-C"]);
console.log(lb.getNextServer()); // Server-A
console.log(lb.getNextServer()); // Server-B
```

> [!TIP]
> Deep dive: [Load Balancing Algorithms](./load-balancing-algorithms.md)

---

## 1.7 DNS — Domain Name System {#17-dns--domain-name-system}

**DNS** translates human-readable domain names (like `example.com`) to IP addresses computers understand.

### DNS Resolution Flow

```mermaid
graph TD
    User((User Input)) --> Cache{Local Cache?}
    Cache -- Yes --> Done((Browser Connects))
    Cache -- No --> Resolver[Recursive Resolver / ISP]
    Resolver --> Root[Root Nameserver]
    Root --> TLD[.com TLD Server]
    TLD --> Auth[Authoritative Server]
    Auth --> Resolver
    Resolver --> Done
```

> [!TIP]
> Deep dive: [DNS Lookup & Resolution](./dns-lookup.md)

---

## 1.8 CDN — Content Delivery Network {#18-cdn--content-delivery-network}

**CDNs** cache static content (images, CSS, JS) at servers close to users globally to reduce latency. Used by Netflix, Instagram, and every major website.

### CDN Flow Diagram

```mermaid
sequenceDiagram
    participant User in Tokyo
    participant Edge as CDN Edge (Tokyo)
    participant Origin as Origin Server (NY)

    User->>Edge: Request image.png
    alt Cache Hit
        Edge-->>User: Serve from Cache (5ms)
    else Cache Miss
        Edge->>Origin: Request from Origin
        Origin-->>Edge: Full File (200ms)
        Edge-->>User: Serve + Cache for next time
    end
```

> [!INFO]
> CDN optimization is covered in depth at [Level 4 — CDN Optimization](../04-caching/cdn-optimization.md).

---

## 1.9 Proxies: Forward vs Reverse {#19-proxies-forward-vs-reverse}

> [!NOTE]
> **Forward Proxy**: Protects/hides the **client** (e.g., corporate firewall).
> **Reverse Proxy**: Protects/optimizes the **server** (e.g., Nginx in front of API servers).

### Visual Comparison

```mermaid
graph LR
    subgraph "Forward Proxy (Client Side)"
    C1[Client] --> FP[Forward Proxy] --> I1[Internet] --> S1[Server]
    end

    subgraph "Reverse Proxy (Server Side)"
    C2[Client] --> I2[Internet] --> RP[Reverse Proxy] --> S2[Server]
    end
```

### 💻 JS Example: Reverse Proxy Logic (Node.js style)

```javascript
const http = require("http");
const httpProxy = require("http-proxy");

const proxy = httpProxy.createProxyServer({});

http
  .createServer((req, res) => {
    const target = "http://localhost:8080";
    console.log(`Forwarding request to: ${target}`);
    proxy.web(req, res, { target });
  })
  .listen(3000);
```

---

## 1.10 Design Patterns in System Design {#110-design-patterns-in-system-design}

Understanding how **design patterns** (micro level) fit into **system design** (macro level) is crucial for this project.

| Level               | Scope                    | Example                               |
| ------------------- | ------------------------ | ------------------------------------- |
| **Code patterns**   | Single application       | Singleton, Factory, Observer          |
| **System patterns** | Distributed architecture | Circuit Breaker, Saga, Event Sourcing |

**Dedicated guides in this module:**

- [GoF Design Patterns](./design-patterns.md) — micro level / code structure
- [System Design Interview Patterns](./system-design-patterns.md) — macro level / architecture

> [!INFO]
> Advanced patterns live at [Level 9 — Design Patterns](../09-design-patterns/README.md).

---

## 1.11 Server Crashes & Fault Tolerance {#111-server-crashes--fault-tolerance}

In distributed systems, we **assume servers will crash**. Health checks, redundancy, and stateless servers keep the system alive.

### Redundancy & Re-routing

```mermaid
graph LR
    U[Users] --- LB{Load Balancer}
    LB --> S1[Server 1]
    LB -. X .-> S2[Server 2 - CRASHED]
    LB --> S3[Server 3]

    style S2 fill:#f66,stroke:#333,stroke-dasharray: 5 5
```

> [!TIP]
> Deep dive: [What Happens When Servers Crash?](./fault-tolerance-crashes.md)

---

## 1.12 Clustering Fundamentals {#112-clustering-fundamentals}

A **cluster** is a group of servers (nodes) that work together as one system. Clusters are the foundation for horizontal scaling and high availability.

### The Cluster Model

```mermaid
graph LR
    LB[Load Balancer] --> C[Cluster]
    subgraph C
        N1[Node 1]
        N2[Node 2]
        N3[Node 3]
    end
```

> [!TIP]
> Deep dive: [Clustering Fundamentals](./clustering-fundamentals.md) · [Clustering: Scaling Through Unity (full reference)](./clustering-fundamentals-deep-dive.md)

---

## 1.13 Native Mobile Stacks {#113-native-mobile-stacks}

Choosing how to build **native mobile apps** affects team skills, release process, and OS integration. Compare **React Native**, **Flutter**, and **Kotlin (Android native)** — and when **Kotlin Multiplatform** fits.

> [!TIP]
> Deep dive: [Native Mobile Stacks — React Native vs Flutter vs Kotlin](./native-mobile-stacks.md)

---

## 🧪 Practice Exercise {#practice-exercise}

**Design the networking layer for a simple blog** — this exercise ties every Level 1 concept together:

- 1 million monthly readers
- Static images + dynamic posts
- Global audience

**Think through:** DNS → CDN → Load Balancer → Web Servers → Database

```mermaid
graph TD
    User((Global User)) --> DNS[DNS Resolver]
    DNS -.-> User
    User --> CDN[CDN Edge]
    CDN -->|Static| User
    CDN -->|Dynamic| LB[Load Balancer]
    LB --> WS1[Web Server 1]
    LB --> WS2[Web Server 2]
    WS1 --> DB[(Database)]
    WS2 --> DB
```

> 👉 **[View the Full Solution](./practice-simple-blog.md)**

---

## ✅ Checklist Before Moving On {#checklist-before-moving-on}

- [ ] I understand why Level 1 is the base of the entire SDM project
- [ ] I can draw the foundation stack (Client → DNS → CDN → LB → API → Cache → DB)
- [ ] I can explain what happens when you type a URL in the browser
- [ ] I understand how DNS resolves a domain name
- [ ] I can explain what a load balancer does and name 2 algorithms
- [ ] I know the difference between forward and reverse proxy
- [ ] I understand what a CDN is used for
- [ ] I know why fault tolerance and clustering matter
- [ ] I can explain the difference between Authentication and Authorization
- [ ] I completed the simple blog practice exercise

---

## 🧠 Knowledge Check

<Quiz quiz-id="01-foundations-networking" />

---

## 📖 All Deep Dives in This Module

| Topic                            | Page                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Complete curriculum map          | [Guide Life Flow](./guidelife-flow.md)                                                                                   |
| Type google.com — full breakdown | [What Happens When You Type Google](./what-happens-when-you-type-google.md)                                              |
| High-level architecture layers   | [High-Level Architecture](./high-level-architecture.md)                                                                  |
| Networking fundamentals          | [Networking](./networking.md)                                                                                            |
| Protocols (HTTP, TCP, WebSocket) | [Protocols & Communication](./protocols-communication.md)                                                                |
| DNS resolution & caching         | [DNS Lookup](./dns-lookup.md)                                                                                            |
| Load balancing algorithms        | [Load Balancing Algorithms](./load-balancing-algorithms.md)                                                              |
| Fault tolerance & crashes        | [Fault Tolerance & Crashes](./fault-tolerance-crashes.md)                                                                |
| Clustering & HA                  | [Clustering Fundamentals](./clustering-fundamentals.md) · [Clustering Deep Dive](./clustering-fundamentals-deep-dive.md) |
| Authentication & Authorization   | [Authentication and Authorization](./authentication-authorization.md)                                                    |
| GoF design patterns              | [Design Patterns](./design-patterns.md)                                                                                  |
| System design patterns           | [System Design Patterns](./system-design-patterns.md)                                                                    |
| Mobile stack comparison          | [Native Mobile Stacks](./native-mobile-stacks.md)                                                                        |
| Simple blog practice             | [Practice: Simple Blog](./practice-simple-blog.md)                                                                       |
| Personal learning journey        | [How I Learned System Design](./how-i-learned-system-design.md)                                                          |

---

➡️ **Next:** [Level 2 — Scalability](../02-scalability/README.md)
