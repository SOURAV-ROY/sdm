# 📡 Level 1 — Foundations (Introduction)

> **Welcome to System Design Mastery!** 🚀
> This project is a comprehensive, structured guide to mastering system design from the ground up. Whether you are preparing for technical interviews or aiming to become a better software architect, this roadmap will guide you through fundamentals, scalability, databases, and real-world architectures.
>
> Everything starts here. Master these foundational concepts before moving forward.

---

## 1.1 How the Web Works

When you type `https://google.com` in your browser, a complex sequence of events is triggered to resolve the name and fetch the content.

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

### Flow Diagram: HTTP Request-Response Cycle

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
// A simple client-side request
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

---

## 1.2 Load Balancing

A Load Balancer distributes incoming traffic across multiple servers to ensure high availability and reliability.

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

Here's how a basic round-robin algorithm looks in code:

```javascript
class LoadBalancer {
  constructor(servers) {
    this.servers = servers;
    this.currentIndex = 0;
  }

  getNextServer() {
    const server = this.servers[this.currentIndex];
    // Rotate to next server, loop back to 0 if at end
    this.currentIndex = (this.currentIndex + 1) % this.servers.length;
    return server;
  }
}

const lb = new LoadBalancer(["Server-A", "Server-B", "Server-C"]);
console.log(lb.getNextServer()); // Server-A
console.log(lb.getNextServer()); // Server-B
```

> [!TIP]
> Deep Dive: [Load Balancing Algorithms - Detailed Explanations, Diagrams, and Code](load-balancing-algorithms.md)

---

## 1.3 DNS — Domain Name System

DNS translates human-readable domain names (like `example.com`) to IP addresses.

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
> Deep Dive: [DNS Lookup & Resolution - Hierarchies, Caching, and Resolution Flow](dns-lookup.md)

---

## 1.4 CDN — Content Delivery Network

CDNs cache static content (images, CSS, JS) at servers close to users globally to reduce latency.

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

---

## 1.5 Proxies: Forward vs Reverse

> [!NOTE]
> **Forward Proxy**: Protects/Hides the **Client**.
> **Reverse Proxy**: Protects/Optimizes the **Server**.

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

A reverse proxy usually intercepts requests and forwards them.

```javascript
const http = require("http");
const httpProxy = require("http-proxy");

const proxy = httpProxy.createProxyServer({});

// A simple reverse proxy server
http
  .createServer((req, res) => {
    // Logic to decide which server to forward to
    const target = "http://localhost:8080";

    console.log(`Forwarding request to: ${target}`);
    proxy.web(req, res, { target });
  })
  .listen(3000);
```

---

## 1.6 Design Patterns in System Design

Understanding how Design Patterns (Micro level) fit into System Design (Macro level) is crucial.
Check out the dedicated guides:

- **[GoF Design Patterns](design-patterns.md)** (Micro level / Code structure)
- **[System Design Interview Patterns](system-design-patterns.md)** (Macro level / Architecture)

---

## 1.7 Server Crashes & Fault Tolerance

In distributed systems, we assume servers **will** crash. We use health checks, redundancy, and statelessness to ensure the system stays alive.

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
> Deep Dive: **[What Happens When Servers Crash? — Detection, Replication, and Code Examples](fault-tolerance-crashes.md)**

---

## 1.8 Clustering Fundamentals

A Cluster is a group of individual servers (nodes) that work together as a single system. Clusters provide the foundation for horizontal scaling and fault tolerance.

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
> Deep Dive: **[Clustering Fundamentals — Scaling, High Availability, and Process Clustering](clustering-fundamentals.md)**

---

## 1.9 Native mobile stacks — React Native vs Flutter (Dart) vs Kotlin

Choosing how to build **native mobile apps** affects team skills, release process, and how you integrate with each operating system. There is no single winner: compare **cross‑platform** frameworks (**React Native**, **Flutter**) with **native Android (Kotlin)** and know when **Kotlin Multiplatform** fits.

> [!TIP]
> Deep Dive: **[Native mobile apps — React Native vs Flutter (Dart) vs Kotlin](native-mobile-stacks.md)**

---

## 🧪 Practice Exercise

**Design the networking layer for a simple blog:**

- 1 million monthly readers
- Static images + dynamic posts
- Global audience

**Hint:** Think about **DNS** → **CDN** → **Load Balancer** → **Web Servers** → **Database**.

> 👉 **[View the Solution / Architecture Breakdown](practice-simple-blog.md)**

---

## ✅ Checklist Before Moving On

- [ ] I understand how DNS resolves a domain name
- [ ] I can explain what a load balancer does
- [ ] I know the difference between forward and reverse proxy
- [ ] I understand what a CDN is used for

---

➡️ **Next:** [Level 2 — Scalability](../02-scalability/README.md)
