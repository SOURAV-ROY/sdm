---
title: Load Balancing
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Load Balancing — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Very High** — Every scalable system needs a load balancer. Know the layers, algorithms, and trade-offs cold.

A load balancer distributes incoming traffic across multiple backend servers to ensure **no single server becomes a bottleneck**, improve fault tolerance, and enable horizontal scaling.

---

## Why Load Balancing Matters

```mermaid
flowchart LR
    subgraph WITHOUT["❌ Without Load Balancer"]
        U1(["👤 User 1"]) --> S_SINGLE["Single Server\n⚠️ Overloaded\nSingle Point of Failure"]
        U2(["👤 User 2"]) --> S_SINGLE
        U3(["👤 User 3"]) --> S_SINGLE
        U4(["👤 User 4"]) --> S_SINGLE
    end

    subgraph WITH["✅ With Load Balancer"]
        U5(["👤 User 1"]) --> LB["⚖️ Load Balancer"]
        U6(["👤 User 2"]) --> LB
        U7(["👤 User 3"]) --> LB
        U8(["👤 User 4"]) --> LB
        LB --> SA["Server A\n~25% load"]
        LB --> SB["Server B\n~25% load"]
        LB --> SC["Server C\n~25% load"]
        LB --> SD["Server D\n~25% load"]
    end

    style WITHOUT fill:#fee2e2,stroke:#ef4444
    style WITH fill:#dcfce7,stroke:#22c55e
```

---

## Hardware vs. Software Load Balancers

```mermaid
flowchart TD
    subgraph HW["🖥️ Hardware Load Balancers"]
        direction TB
        HW1["Examples:\nF5 BIG-IP, Citrix ADC,\nA10 Networks"]
        HW2["Dedicated physical appliance\nASIC-accelerated (very fast)\nProprietary software"]
        HW3["✅ Extremely high throughput\n✅ Line-rate performance\n❌ Expensive ($50K–$500K)\n❌ Hard to scale dynamically\n❌ Vendor lock-in"]
    end

    subgraph SW["💻 Software Load Balancers"]
        direction TB
        SW1["Examples:\nNginx, HAProxy, Envoy,\nAWS ALB, Traefik"]
        SW2["Runs on commodity servers\nor as a container/sidecar\nOpen-source or managed"]
        SW3["✅ Cheap / free\n✅ Highly configurable\n✅ Scales horizontally\n✅ Cloud-native friendly\n❌ Lower raw throughput than hardware"]
    end

    style HW fill:#fef9c3,stroke:#eab308
    style SW fill:#dcfce7,stroke:#22c55e
```

### Comparison Table

| Factor          | Hardware LB                | Software LB                     |
| --------------- | -------------------------- | ------------------------------- |
| **Examples**    | F5, Citrix ADC             | Nginx, HAProxy, AWS ALB, Envoy  |
| **Cost**        | $50K–$500K+                | Free (or pay-per-use on cloud)  |
| **Throughput**  | Millions of req/sec (ASIC) | Hundreds of thousands req/sec   |
| **Scalability** | Fixed capacity             | Add more instances              |
| **Flexibility** | Limited (proprietary)      | Highly configurable             |
| **Deployment**  | Rack-mounted physical box  | Container, VM, managed service  |
| **Use case**    | Telcos, banks, on-premise  | Startups to hyperscalers, cloud |

> **Interview answer:** _"In a modern cloud-native system, I'd use a software load balancer — either a managed service like AWS ALB/NLB or self-hosted Nginx/HAProxy. Hardware LBs are rarely justified unless you're a telco or have extreme on-premise throughput requirements."_

---

## Layer 4 vs. Layer 7 Load Balancing

This is the most commonly tested load balancing concept in FAANG interviews.

```mermaid
flowchart TD
    subgraph OSI["OSI Model Reference"]
        direction TB
        L7["Layer 7 — Application\n(HTTP, HTTPS, gRPC, WebSocket)"]
        L4["Layer 4 — Transport\n(TCP, UDP)"]
        L3["Layer 3 — Network\n(IP)"]
        L2["Layer 2 — Data Link"]
        L7 --> L4 --> L3 --> L2
    end

    subgraph L4_LB["Layer 4 Load Balancer"]
        direction TB
        L4A["Sees: IP address + TCP port only"]
        L4B["Does NOT inspect HTTP headers,\nURL paths, or cookies"]
        L4C["Forwards raw TCP/UDP packets\nto backend servers"]
        L4D["✅ Extremely fast (less processing)\n✅ Works for any protocol (TCP/UDP)\n❌ No content-based routing\n❌ No SSL termination insight"]
        L4A --> L4B --> L4C --> L4D
    end

    subgraph L7_LB["Layer 7 Load Balancer"]
        direction TB
        L7A["Sees: Full HTTP request\n(method, URL, headers, cookies, body)"]
        L7B["Can inspect and modify\nHTTP content"]
        L7C["Routes based on URL path,\nhost header, JWT claims, etc."]
        L7D["✅ Smart content-based routing\n✅ SSL termination\n✅ A/B testing, canary deploys\n❌ Slightly higher latency\n❌ More CPU per connection"]
        L7A --> L7B --> L7C --> L7D
    end

    style L4_LB fill:#dbeafe,stroke:#3b82f6
    style L7_LB fill:#fce7f3,stroke:#ec4899
```

### How Layer 4 Routes Traffic

```mermaid
sequenceDiagram
    participant C as 🖥️ Client
    participant L4 as ⚖️ L4 Load Balancer
    participant S1 as 🖧 Server 1 (192.168.1.10)
    participant S2 as 🖧 Server 2 (192.168.1.11)

    C->>L4: TCP SYN to 203.0.113.1:443
    Note over L4: Sees: src IP, dst IP, dst port 443 only
    Note over L4: Does NOT open the packet — just routes
    L4->>S1: Forward TCP stream to 192.168.1.10:443
    S1-->>C: TCP ACK + TLS Handshake + Response
    Note over C,S1: Connection is a direct TCP tunnel through the LB
```

### How Layer 7 Routes Traffic

```mermaid
sequenceDiagram
    participant C as 🖥️ Client
    participant L7 as ⚖️ L7 Load Balancer (Nginx/ALB)
    participant API as 🖧 API Servers
    participant IMG as 🖼️ Image Servers
    participant AUTH as 🔐 Auth Service

    C->>L7: GET /api/users HTTP/1.1\nHost: example.com
    Note over L7: Inspects HTTP method, URL path, headers
    L7->>API: Route to /api/* → API server pool

    C->>L7: GET /images/photo.jpg HTTP/1.1
    Note over L7: URL starts with /images/
    L7->>IMG: Route to /images/* → Image server pool

    C->>L7: POST /auth/login HTTP/1.1
    Note over L7: URL starts with /auth/
    L7->>AUTH: Route to /auth/* → Auth service
```

### Layer 4 vs. Layer 7 Comparison

| Feature             | L4 (Network LB)                     | L7 (Application LB)             |
| ------------------- | ----------------------------------- | ------------------------------- |
| **OSI Layer**       | Transport (TCP/UDP)                 | Application (HTTP)              |
| **Inspects**        | IP + Port only                      | Full HTTP headers, URL, cookies |
| **Routing basis**   | IP/port rules                       | URL path, host, headers, JWT    |
| **SSL termination** | Pass-through (TLS stays end-to-end) | ✅ Yes (decrypts at LB)         |
| **Performance**     | ✅ Faster (no packet inspection)    | Slightly more CPU               |
| **Use case**        | Non-HTTP protocols, raw TCP         | HTTP/HTTPS microservices        |
| **AWS equivalent**  | Network Load Balancer (NLB)         | Application Load Balancer (ALB) |
| **Examples**        | AWS NLB, HAProxy (TCP mode)         | AWS ALB, Nginx, Envoy, Traefik  |

> **When to use each:**
>
> - **L4:** Gaming servers (UDP), database proxies, raw TCP services, when you need the highest possible throughput
> - **L7:** Web APIs, microservices routing, canary deployments, A/B testing, SSL termination

---

## Load Balancing Algorithms

The algorithm determines **which server gets the next request**. Choosing the right one depends on your workload.

```mermaid
flowchart LR
    subgraph ALGOS["Load Balancing Algorithms"]
        direction TB
        A1["Round Robin"]
        A2["Weighted Round Robin"]
        A3["Least Connections"]
        A4["Least Response Time"]
        A5["IP Hash"]
        A6["Consistent Hashing"]
        A7["Random"]
    end

    style ALGOS fill:#f8fafc,stroke:#e2e8f0
```

### Algorithm 1 — Round Robin

The simplest algorithm. Requests are distributed **sequentially** across all servers in order.

```mermaid
sequenceDiagram
    participant LB as ⚖️ Load Balancer
    participant S1 as 🖧 Server 1
    participant S2 as 🖧 Server 2
    participant S3 as 🖧 Server 3

    LB->>S1: Request 1 → Server 1
    LB->>S2: Request 2 → Server 2
    LB->>S3: Request 3 → Server 3
    LB->>S1: Request 4 → Server 1 (cycle repeats)
    LB->>S2: Request 5 → Server 2
    LB->>S3: Request 6 → Server 3
```

```
✅ Simple, predictable, works well when all servers are equal
❌ Ignores server load — a slow request on Server 1 doesn't stop
   new requests from being sent there
❌ Doesn't account for different server capacities
```

---

### Algorithm 2 — Weighted Round Robin

Like Round Robin but servers with higher capacity receive **proportionally more requests**.

```mermaid
flowchart TD
    subgraph WRR["Weighted Round Robin"]
        LB2["⚖️ Load Balancer"]
        WS1["🖧 Server 1\nWeight: 3\n(High-spec: 16 core)"]
        WS2["🖧 Server 2\nWeight: 2\n(Mid-spec: 8 core)"]
        WS3["🖧 Server 3\nWeight: 1\n(Low-spec: 4 core)"]

        LB2 -->|"3 out of every 6\nrequests"| WS1
        LB2 -->|"2 out of every 6\nrequests"| WS2
        LB2 -->|"1 out of every 6\nrequests"| WS3
    end

    style WRR fill:#dbeafe,stroke:#3b82f6
```

```
Distribution pattern: S1, S1, S1, S2, S2, S3, S1, S1, S1, S2, S2, S3...

✅ Accounts for heterogeneous server hardware
✅ Still simple to implement
❌ Still ignores real-time server load
```

---

### Algorithm 3 — Least Connections

Routes the next request to the server with the **fewest active connections** at that moment.

```mermaid
flowchart TD
    subgraph LC["Least Connections"]
        LB3["⚖️ Load Balancer\n(tracks active connections)"]
        LC1["🖧 Server 1\n🔴 Active: 85 connections\n(heavy long-running requests)"]
        LC2["🖧 Server 2\n🟡 Active: 12 connections"]
        LC3["🖧 Server 3\n🟢 Active: 3 connections\n← Next request goes HERE"]

        LB3 -->|"New request"| LC3
        LB3 -.->|"Skipped (too busy)"| LC1
        LB3 -.->|"Skipped (busier)"| LC2
    end

    style LC fill:#dcfce7,stroke:#22c55e
```

```
✅ Adapts to actual server load in real-time
✅ Excellent for long-lived connections (WebSockets, file uploads)
✅ Works well with heterogeneous request times
❌ Requires the LB to maintain connection state (slight overhead)
```

---

### Algorithm 4 — IP Hash (Session Stickiness)

The client's IP address is **hashed** to always route them to the **same server** — guaranteeing session affinity.

```mermaid
flowchart TD
    subgraph IPHASH["IP Hash (Sticky Sessions)"]
        C_A(["👤 Alice\nIP: 203.0.113.5\nhash(203.0.113.5) mod 3 = 0"])
        C_B(["👤 Bob\nIP: 198.51.100.7\nhash(198.51.100.7) mod 3 = 1"])
        C_C(["👤 Carol\nIP: 192.0.2.9\nhash(192.0.2.9) mod 3 = 0"])

        LB4["⚖️ Load Balancer"]
        IH1["🖧 Server 0\n(Alice's session data)"]
        IH2["🖧 Server 1\n(Bob's session data)"]
        IH3["🖧 Server 2"]

        C_A --> LB4 --> IH1
        C_B --> LB4 --> IH2
        C_C --> LB4 -->|"Same hash as Alice"| IH1
    end

    style IPHASH fill:#fce7f3,stroke:#ec4899
```

```
✅ Ensures a user always hits the same server
✅ Required for stateful apps with in-memory sessions
❌ Uneven distribution if some IPs have many more users
❌ If a server dies, all its users are rehashed → sessions lost
❌ Bad with NAT (many users share one IP → same server)
```

---

### Algorithm 5 — Consistent Hashing ⭐ (Most Important for Interviews)

Consistent hashing distributes requests across servers using a **virtual ring**, so when a server is added or removed, only a fraction of keys need to be remapped.

```mermaid
flowchart TD
    subgraph RING["Consistent Hash Ring"]
        direction TB
        CONCEPT["Imagine all hash values\n(0 to 2^32) arranged in a circle.\nEach server occupies a position\non the ring based on hash(server_id).\nA request is routed to the first\nserver clockwise from hash(request)."]
    end

    subgraph NORMAL["Normal State (3 Servers)"]
        direction LR
        N_R1["Request A\nhash=15 → Server 1"]
        N_R2["Request B\nhash=45 → Server 2"]
        N_R3["Request C\nhash=75 → Server 3"]
        N_S1["🖧 Server 1\n@position 20"]
        N_S2["🖧 Server 2\n@position 50"]
        N_S3["🖧 Server 3\n@position 80"]
        N_R1 --> N_S1
        N_R2 --> N_S2
        N_R3 --> N_S3
    end

    subgraph ADD["Server Added (Server 4 @ position 60)"]
        direction LR
        A_R1["Request A → Server 1 ✅ (unchanged)"]
        A_R2["Request B → Server 2 ✅ (unchanged)"]
        A_R3["Request C → Server 4 🔄 (only this one moved!)"]
        A_R4["Other requests → Server 3 ✅ (unchanged)"]
    end

    NORMAL -->|"Add Server 4"| ADD

    style NORMAL fill:#dcfce7,stroke:#22c55e
    style ADD fill:#dbeafe,stroke:#3b82f6
```

#### Why Consistent Hashing is Superior

```
Simple Hash (hash(key) mod N):
  N=3 servers. Server 4 added → N=4
  hash(key) mod 3 ≠ hash(key) mod 4
  → Almost ALL keys remapped!
  → Catastrophic cache invalidation at scale

Consistent Hashing:
  N=3 servers → N=4 (add Server 4)
  Only ~25% of keys remapped (1/N of the ring)
  → Minimal disruption ✅
  → Cache stays warm for 75% of keys ✅
```

#### Virtual Nodes — Solving Uneven Distribution

```mermaid
flowchart LR
    subgraph WITHOUT_VN["Without Virtual Nodes\n(Uneven)"]
        direction TB
        UV1["Server 1 handles\n60% of the ring 🔴"]
        UV2["Server 2 handles\n30% of the ring 🟡"]
        UV3["Server 3 handles\n10% of the ring 🟢"]
    end

    subgraph WITH_VN["With Virtual Nodes\n(150 vnodes per server)"]
        direction TB
        WV1["Server 1: vnodes at\n15 positions around ring\n→ ~33% of traffic ✅"]
        WV2["Server 2: vnodes at\n15 positions around ring\n→ ~33% of traffic ✅"]
        WV3["Server 3: vnodes at\n15 positions around ring\n→ ~33% of traffic ✅"]
    end

    style WITHOUT_VN fill:#fee2e2,stroke:#ef4444
    style WITH_VN fill:#dcfce7,stroke:#22c55e
```

```
Virtual Nodes: Each physical server is assigned multiple positions
(virtual nodes) on the ring. Cassandra uses 256 vnodes by default.

Result: Even distribution even with servers of different capacities
(give powerful servers more vnodes).
```

---

## Algorithm Decision Guide

```mermaid
flowchart TD
    START(["🤔 Which LB Algorithm?"])

    Q1{"Are servers\nhomogeneous\n(same specs)?"}
    Q2{"Are requests\nstateful?\n(need session affinity)"}
    Q3{"Are requests\nlong-lived?\n(WebSockets, uploads)"}
    Q4{"Is this a\ncache cluster or\ndistributed DB?"}
    Q5{"Are servers\nof different\ncapacities?"}

    RR["✅ Round Robin\nSimple & even\ndistribution"]
    WRR["✅ Weighted Round Robin\nAccounts for\nserver differences"]
    STICKY["✅ IP Hash\nor Cookie-based\nSticky Sessions"]
    LC["✅ Least Connections\nReal-time\nload awareness"]
    CH["✅ Consistent Hashing\nMinimal remapping\non topology changes"]

    START --> Q1
    Q1 -- Yes --> Q2
    Q1 -- No --> Q5
    Q5 -- Yes --> WRR
    Q2 -- Yes --> STICKY
    Q2 -- No --> Q3
    Q3 -- Yes --> LC
    Q3 -- No --> Q4
    Q4 -- Yes --> CH
    Q4 -- No --> RR

    style RR fill:#10b981,color:#fff,stroke:none
    style WRR fill:#0ea5e9,color:#fff,stroke:none
    style STICKY fill:#8b5cf6,color:#fff,stroke:none
    style LC fill:#f59e0b,color:#fff,stroke:none
    style CH fill:#ef4444,color:#fff,stroke:none
```

---

## Nginx vs. HAProxy — The Two Giants

Both are the industry-standard open-source software load balancers. Here's when to reach for each:

```mermaid
flowchart LR
    subgraph NGINX["Nginx"]
        direction TB
        NG1["Web Server + Reverse Proxy\n+ Load Balancer"]
        NG2["Excellent at:\n• Serving static files\n• SSL termination\n• HTTP/2 + HTTP/3\n• API Gateway (Nginx Plus)\n• High concurrency (event-driven)"]
        NG3["Algorithms supported:\n• Round Robin (default)\n• Least Connections\n• IP Hash\n• Consistent Hash (with module)"]
    end

    subgraph HAPROXY["HAProxy"]
        direction TB
        HA1["Pure Load Balancer\n+ TCP Proxy"]
        HA2["Excellent at:\n• Raw L4 TCP/UDP balancing\n• Extremely high connection count\n• Advanced health checking\n• Detailed stats dashboard\n• Database proxying"]
        HA3["Algorithms supported:\n• Round Robin\n• Weighted Round Robin\n• Least Connections\n• Source IP Hash\n• URI Hash\n• Random"]
    end

    style NGINX fill:#dbeafe,stroke:#3b82f6
    style HAPROXY fill:#fef9c3,stroke:#eab308
```

| Feature                 | Nginx                            | HAProxy                        |
| ----------------------- | -------------------------------- | ------------------------------ |
| **Primary role**        | Web server + LB + reverse proxy  | Pure load balancer + TCP proxy |
| **Static file serving** | ✅ Excellent                     | ❌ Not designed for it         |
| **L4 TCP balancing**    | Limited                          | ✅ Excellent                   |
| **L7 HTTP routing**     | ✅ Full feature                  | ✅ Full feature                |
| **WebSocket support**   | ✅ Yes                           | ✅ Yes                         |
| **SSL termination**     | ✅ Native                        | ✅ Native                      |
| **Health checks**       | Basic                            | ✅ Advanced (active + passive) |
| **Stats dashboard**     | Via plugin                       | ✅ Built-in                    |
| **Config syntax**       | Block-based                      | Line-based                     |
| **Best for**            | HTTP workloads, static + dynamic | High-throughput TCP, databases |

---

## High Availability: Making the LB Itself Fault-Tolerant

The Load Balancer itself can become a SPOF. Here's how to eliminate that:

```mermaid
flowchart TD
    subgraph SPOF["❌ Single LB = SPOF"]
        C1(["Users"]) --> LB_SINGLE["⚖️ Load Balancer\n(if this dies, everything dies)"]
        LB_SINGLE --> SS1["Server 1"]
        LB_SINGLE --> SS2["Server 2"]
    end

    subgraph HA_LB["✅ Active-Passive HA Pair"]
        C2(["Users"]) --> VIP["🌐 Virtual IP (VIP)\n203.0.113.1"]
        VIP --> LB_PRIMARY["⚖️ Primary LB\n(ACTIVE — handles all traffic)"]
        LB_PRIMARY -.->|"Heartbeat every 1s"| LB_BACKUP["⚖️ Backup LB\n(PASSIVE — standby)"]
        LB_PRIMARY --> HS1["Server 1"]
        LB_PRIMARY --> HS2["Server 2"]
        Note1["If primary fails:\nBackup detects via heartbeat\nTakes over VIP in <1 second\n(VRRP / Keepalived)"]
    end

    subgraph CLOUD_LB["✅ Cloud Managed LB (Best for Interviews)"]
        C3(["Users"]) --> ALB["AWS ALB / GCP Load Balancer\n(Managed — HA built-in\nacross multiple AZs)"]
        ALB --> CS1["Server (AZ-a)"]
        ALB --> CS2["Server (AZ-b)"]
        ALB --> CS3["Server (AZ-c)"]
    end

    style SPOF fill:#fee2e2,stroke:#ef4444
    style HA_LB fill:#fef9c3,stroke:#eab308
    style CLOUD_LB fill:#dcfce7,stroke:#22c55e
```

---

## Worked Example: Load Balancing for a URL Shortener

Revisiting our URL Shortener (1,200 writes/sec, 116,000 reads/sec):

```mermaid
flowchart TD
    USER(["👤 Users\n~116K req/sec"])

    subgraph EDGE_LB["Edge — Layer 7 Load Balancer (AWS ALB)"]
        ALB["AWS ALB\nLayer 7 · Content-based routing\nSSL termination\nRound Robin across app servers\nSticky: NO (stateless app tier)"]
    end

    subgraph APP_TIER["App Server Pool (Auto Scaling Group)"]
        direction LR
        APP1["App 1"]
        APP2["App 2"]
        APP3["App N"]
    end

    subgraph REDIS_LB["Cache — Consistent Hashing"]
        REDIS_PROXY["Redis Cluster\nConsistent Hashing\n(hash slot 0–16383)\nEach shard owns a range"]
        R1["Redis Shard 1\nSlots 0–5460"]
        R2["Redis Shard 2\nSlots 5461–10922"]
        R3["Redis Shard 3\nSlots 10923–16383"]
        REDIS_PROXY --> R1 & R2 & R3
    end

    subgraph DB_LB["Database — Consistent Hashing"]
        CASS["Cassandra\nConsistent Hashing by token\n(vnodes = 256 per node)"]
        DB1[("Cassandra\nNode 1")]
        DB2[("Cassandra\nNode 2")]
        DB3[("Cassandra\nNode 3")]
        CASS --> DB1 & DB2 & DB3
    end

    USER --> ALB --> APP_TIER
    APP_TIER --> REDIS_LB
    REDIS_LB -->|"Cache MISS"| DB_LB

    style ALB fill:#0ea5e9,color:#fff,stroke:none
    style REDIS_PROXY fill:#ef4444,color:#fff,stroke:none
    style CASS fill:#10b981,color:#fff,stroke:none
```

**Decision summary:**

| Layer             | Algorithm                   | Reason                                   |
| ----------------- | --------------------------- | ---------------------------------------- |
| **ALB (HTTP)**    | Round Robin                 | Stateless app servers, equal specs       |
| **Redis Cluster** | Consistent Hashing          | Minimize cache invalidation on scale-out |
| **Cassandra**     | Consistent Hashing (vnodes) | Even data distribution across nodes      |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Round Robin:        Sequential distribution — simple, works for equal servers
Weighted R.R.:      Like Round Robin but servers get proportional traffic by weight
Least Connections:  New request → server with fewest active connections (best for variable latency)
IP Hash:            Same IP always hits same server (session affinity, but inflexible)
Consistent Hashing: Hash ring — add/remove servers with minimal remapping (~1/N keys move)
Layer 4 LB:         Routes on IP+port — fast, protocol-agnostic, no content inspection
Layer 7 LB:         Routes on HTTP content — smart routing, SSL termination, canary deploys
```

### The Three Interview Phrases

```
ON CHOOSING AN ALGORITHM:
"The app servers are stateless so I'll use Round Robin on the ALB —
 simple and it distributes evenly. For the Redis cluster, I'll use
 Consistent Hashing so that adding a cache node only remaps ~1/N of
 keys instead of invalidating the whole cache."

ON LAYER 4 vs LAYER 7:
"I'd use a Layer 7 load balancer (AWS ALB) for the HTTP API tier
 because I need SSL termination and URL path-based routing to
 different microservices. For the database connection pool, I'd
 use Layer 4 (AWS NLB) since it's raw TCP and I want the lowest
 possible latency."

ON HIGH AVAILABILITY:
"The load balancer itself is a potential SPOF. In AWS I'd use ALB
 which is a managed service with multi-AZ redundancy built in.
 For self-hosted Nginx/HAProxy, I'd run an Active-Passive pair
 with Keepalived and VRRP to fail over a Virtual IP in under a second."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                                     | 🟢 Green Flag                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| Use Round Robin for stateful apps               | Use IP Hash or cookie-based sticky sessions for session affinity |
| Forget the LB is a SPOF                         | Always discuss HA pair or managed LB (ALB)                       |
| Use a single LB type for everything             | L7 for HTTP services, L4 for DB proxies and TCP services         |
| Say "consistent hashing" without explaining why | Explain: adds/removes nodes remap only ~1/N keys                 |
| Ignore virtual nodes                            | Know that vnodes fix the uneven distribution problem             |
| Mix up L4 and L7                                | L4 = IP+port only; L7 = HTTP headers, URL, cookies               |

> [!TIP]
> In a FAANG interview, mentioning **consistent hashing** with **virtual nodes** for cache and DB clusters is a strong senior signal. Most candidates only know Round Robin.

> [!IMPORTANT]
> Always mention **health checks**. A load balancer without health checks sends traffic to dead servers. Say: _"The ALB performs active health checks every 30 seconds on `/health`. A server failing 3 consecutive checks is removed from the pool."_
