---
title: High Level Design
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# High-Level Design (Step 3 Deep Dive)

<DifficultyBadge level="advanced" />

> **Time Budget: 10–15 minutes** — Sketch the core architecture. Cover the happy path first, then expand.

High-Level Design (HLD) is where you transform your scoped requirements and scale estimates into a **working blueprint** of the system. You are not solving every detail — you are proposing a coherent architecture that the interviewer can react to and guide.

---

## Why It Matters

This is the phase where most candidates either shine or struggle. The interviewer wants to see:

- Can you identify the **right building blocks** for the problem?
- Do you know **where each component lives** in the architecture?
- Can you articulate the **data flow** end-to-end?
- Do you **drive the conversation** or wait to be led?

---

## The HLD Flow

```mermaid
flowchart TD
    A(["📊 Estimation Results\n(from Step 2)"])
    B["Define the Core APIs\n(What does the system expose?)"]
    C["Design the Data Model\n(What does the system store?)"]
    D["Draw the High-Level Architecture\n(How do components connect?)"]
    E["Walk Through the Happy Path\n(Trace a request end-to-end)"]
    F["Identify Obvious Bottlenecks\n(What will break first?)"]
    G(["✅ HLD Complete\n→ Move to Deep Dive"])

    A --> B --> C --> D --> E --> F --> G

    style A fill:#6366f1,color:#fff,stroke:none
    style G fill:#10b981,color:#fff,stroke:none
    style D fill:#0ea5e9,color:#fff,stroke:none
```

---

## The 5 Core Building Blocks

Every system design uses some combination of these five layers. Know them cold.

```mermaid
flowchart LR
    subgraph CLIENT["🖥️ Client Layer"]
        CL["Web Browser\nMobile App"]
    end

    subgraph EDGE["🌐 Edge Layer"]
        DNS["DNS"]
        CDN["CDN\n(CloudFront, Fastly)"]
        LB["Load Balancer\n(Nginx, ALB)"]
    end

    subgraph APP["⚙️ Application Layer"]
        API["API Gateway\n(Rate Limiting, Auth)"]
        SVC["App Servers\n(Stateless, Horizontally Scalable)"]
    end

    subgraph DATA["💾 Data Layer"]
        CACHE["Cache\n(Redis, Memcached)"]
        DB["Primary Database\n(SQL or NoSQL)"]
        REPLICA["Read Replicas"]
    end

    subgraph ASYNC["📨 Async Layer"]
        MQ["Message Queue\n(Kafka, SQS)"]
        WORKER["Background Workers"]
    end

    CLIENT --> EDGE --> APP --> DATA
    APP --> ASYNC --> DATA

    style CLIENT fill:#8b5cf6,color:#fff,stroke:none
    style EDGE fill:#0ea5e9,color:#fff,stroke:none
    style APP fill:#f59e0b,color:#fff,stroke:none
    style DATA fill:#10b981,color:#fff,stroke:none
    style ASYNC fill:#ef4444,color:#fff,stroke:none
```

---

## Worked Example: URL Shortener

Carrying forward from Steps 1 & 2:

- **Functional:** Shorten URL, Redirect, Custom Aliases, Expiration
- **Scale:** ~1,200 writes/sec, ~116,000 reads/sec (100:1 read-heavy)
- **Storage:** ~182 TB over 10 years → sharding needed
- **Cache:** 10 GB working set → fits in Redis

### Part 1 — Define the Core APIs

Before drawing anything, define what the system **exposes to the outside world**.

```http
POST /api/v1/urls
  Request:  { long_url: string, custom_alias?: string, expiry_days?: number }
  Response: { short_url: string, expires_at: timestamp }

GET /{short_code}
  Response: HTTP 301 Redirect → long_url
            HTTP 404 if not found or expired

DELETE /api/v1/urls/{short_code}
  Response: HTTP 204 No Content
```

> **301 vs 302?** — This is a classic interview trade-off:
>
> - **301 (Permanent):** Browser caches the redirect → fewer requests to our servers → lower load, but we lose click analytics.
> - **302 (Temporary):** Browser always hits our server → we can track analytics, but higher load.
>
> _Decision: Since analytics are out of scope for our baseline requirements, we will use **301 Permanent** to minimize server load._

---

### Part 2 — Design the Data Model

```mermaid
erDiagram
    URL_MAPPING {
        varchar(7)   short_code    PK  "e.g. abc1234"
        text         long_url          "Original URL"
        varchar(255) custom_alias      "Optional alias"
        bigint       user_id       FK  "Nullable"
        timestamp    created_at
        timestamp    expires_at
    }

    USER {
        bigint    id         PK
        varchar   email
        varchar   api_key
        timestamp created_at
    }

    USER ||--o{ URL_MAPPING : "creates"
```

**Key decision — SQL vs NoSQL?**

| Factor        | Choice                           | Reason                                |
| ------------- | -------------------------------- | ------------------------------------- |
| Schema        | Simple, fixed                    | Either works                          |
| Read pattern  | Key-value lookup by `short_code` | ✅ Favors NoSQL (Cassandra, DynamoDB) |
| Scale         | 182 TB, 116K reads/sec           | ✅ Favors NoSQL (sharding built-in)   |
| Consistency   | Eventual OK                      | ✅ Favors NoSQL                       |
| Joins needed? | No                               | ✅ Favors NoSQL                       |

> **Decision:** Use **Cassandra** or **DynamoDB** (NoSQL) with `short_code` as the partition key. This gives us distributed writes, fast key-value reads, and horizontal scaling out of the box.

---

### Part 3 — Draw the High-Level Architecture

This is the core diagram you draw on the whiteboard.

```mermaid
flowchart TD
    USER(["👤 User\n(Browser / Mobile App)"])

    DNS["🌐 DNS\n(Route 53)"]
    CDN["⚡ CDN\n(CloudFront)\nCaches 301 redirects\nfor hot short URLs"]
    LB["⚖️ Load Balancer\n(AWS ALB)\nDistributes traffic\nRound Robin"]

    subgraph APP_SERVERS["⚙️ Application Servers (Stateless, Auto-Scaled)"]
        direction LR
        WS1["App Server 1"]
        WS2["App Server 2"]
        WS3["App Server N"]
    end

    REDIS["🔴 Redis Cache\n(~10 GB working set)\nshort_code → long_url\nLRU eviction\nTTL = URL expiry"]
    DB[("🐘 NoSQL Database\n(Cassandra / DynamoDB)\nPartitioned by short_code\n~182 TB, 10 years")]

    IDGen["🔢 ID Generator Service\nGenerates unique short codes\n(Snowflake-style or Base62)"]
    CLEANUP["🗑️ Cleanup Worker\n(Cron Job)\nDeletes expired URLs\nfrom DB periodically"]

    USER -->|"GET sho.rt/abc123"| DNS --> CDN
    CDN -->|"Cache MISS"| LB --> APP_SERVERS
    APP_SERVERS -->|"1. Check cache"| REDIS
    REDIS -->|"Cache MISS"| DB
    DB -->|"long_url"| REDIS
    REDIS -->|"long_url"| APP_SERVERS
    APP_SERVERS -->|"HTTP 301 Redirect"| USER

    APP_SERVERS -->|"POST: shorten URL"| IDGen
    IDGen -->|"short_code"| APP_SERVERS
    APP_SERVERS -->|"Write mapping"| DB
    CLEANUP -.->|"Purge expired"| DB

    style USER fill:#6366f1,color:#fff,stroke:none
    style CDN fill:#0ea5e9,color:#fff,stroke:none
    style REDIS fill:#ef4444,color:#fff,stroke:none
    style DB fill:#10b981,color:#fff,stroke:none
    style IDGen fill:#f59e0b,color:#fff,stroke:none
```

---

### Part 4 — Walk the Happy Path

Narrate the request flow end-to-end. This is exactly what you say to the interviewer:

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant CDN as ⚡ CDN
    participant LB as ⚖️ Load Balancer
    participant APP as ⚙️ App Server
    participant REDIS as 🔴 Redis
    participant DB as 🐘 Database

    Note over U,DB: Happy Path: Redirect (Read Flow)
    U->>CDN: GET sho.rt/abc123
    CDN-->>U: Cache HIT → 301 Redirect (no server hit!)

    Note over U,DB: Cache Miss Path (first request for this URL)
    U->>CDN: GET sho.rt/xyz789
    CDN->>LB: Cache MISS → forward request
    LB->>APP: Route to available server
    APP->>REDIS: GET xyz789
    REDIS-->>APP: Cache MISS (nil)
    APP->>DB: SELECT long_url WHERE short_code='xyz789'
    DB-->>APP: https://very-long-url.com/path?params=...
    APP->>REDIS: SET xyz789 → long_url (TTL = 24h)
    APP-->>U: HTTP 301 Redirect → long_url

    Note over U,DB: Write Flow: Shorten a URL
    U->>LB: POST /api/v1/urls { long_url }
    LB->>APP: Route to available server
    APP->>APP: Validate URL, check custom alias
    APP->>APP: Generate short_code (Base62 encode)
    APP->>DB: INSERT { short_code, long_url, expires_at }
    DB-->>APP: Success
    APP-->>U: { short_url: "sho.rt/abc123" }
```

---

### Part 5 — The Short Code Generation Deep Dive

A common follow-up question: **"How do you generate unique short codes?"**

```mermaid
flowchart LR
    subgraph OPTION_A["Option A: Hash + Truncate"]
        A1["MD5/SHA256\nlong_url"] --> A2["Take first 7 chars"] --> A3["Collision check\nin DB"] --> A4["⚠️ Collision possible\nNeed retry logic"]
    end

    subgraph OPTION_B["Option B: Auto-increment ID + Base62"]
        B1["DB auto-increment\nID = 2,009,215,674"] --> B2["Base62 encode\n(0-9, a-z, A-Z)"] --> B3["'abc1234'\n7 chars"] --> B4["✅ No collisions\nDeterministic"]
    end

    subgraph OPTION_C["Option C: Pre-generated Key DB"]
        C1["Background job\npre-generates keys"] --> C2["Key Database\n(unused keys pool)"] --> C3["App picks\none key"] --> C4["✅ No collision\nFastest on write"]
    end

    style OPTION_A fill:#fef3c7,stroke:#f59e0b
    style OPTION_B fill:#d1fae5,stroke:#10b981
    style OPTION_C fill:#dbeafe,stroke:#3b82f6
```

> **Best choice for interview:** Option B (Base62 encoding of a distributed ID like Snowflake). It's collision-free, requires no extra DB lookup, and 7 Base62 characters gives us 62^7 = **3.5 trillion** unique URLs — more than enough.

---

## The HLD Output: At a Glance

| Component          | Technology Choice        | Reason                              |
| ------------------ | ------------------------ | ----------------------------------- |
| **DNS**            | Route 53 / Cloudflare    | GeoDNS routing                      |
| **CDN**            | CloudFront / Fastly      | Cache hot redirects at the edge     |
| **Load Balancer**  | AWS ALB / Nginx          | Distribute traffic, SSL termination |
| **App Servers**    | Node.js / Go (stateless) | Horizontally scalable, auto-scaled  |
| **Cache**          | Redis (LRU, TTL-aware)   | 10 GB working set, ~95% hit rate    |
| **Database**       | Cassandra / DynamoDB     | Native sharding, 182 TB scale       |
| **ID Generator**   | Snowflake / Base62       | Collision-free short codes          |
| **Cleanup Worker** | Cron job / Lambda        | Purge expired URLs periodically     |

---

## The Universal HLD Template

Apply this same structure to **any** system design question:

```mermaid
flowchart LR
    subgraph TEMPLATE["Universal HLD Template"]
        direction TB
        T1["1️⃣  Define APIs\n(What does it expose?)"]
        T2["2️⃣  Design Data Model\n(What does it store?)"]
        T3["3️⃣  Draw Architecture\nClient → Edge → App → Data"]
        T4["4️⃣  Walk the Happy Path\n(Trace a request)"]
        T5["5️⃣  Note Bottlenecks\n(What breaks first?)"]
        T1 --> T2 --> T3 --> T4 --> T5
    end

    style TEMPLATE fill:#f8fafc,stroke:#e2e8f0
```

| Step                       | What You Do                                    | Time    |
| -------------------------- | ---------------------------------------------- | ------- |
| **APIs**                   | Write 2-3 key endpoints on the board           | 2 min   |
| **Data Model**             | Sketch key tables/documents and relationships  | 2-3 min |
| **Architecture Diagram**   | Draw boxes and arrows, label each component    | 5 min   |
| **Happy Path Walkthrough** | Narrate a request end-to-end                   | 2-3 min |
| **Bottleneck Callout**     | Point to where the system will fail under load | 1-2 min |

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                                       | 🟢 Green Flag                                              |
| ------------------------------------------------- | ---------------------------------------------------------- |
| Draw the architecture without defining APIs first | Always start with APIs — they define the system's contract |
| Use a single giant server                         | Show horizontal scaling from the start                     |
| Never mention the database choice                 | Explicitly state SQL vs NoSQL and _why_                    |
| Draw components but don't explain data flow       | Walk through the happy path out loud                       |
| Jump to optimization before the basics work       | Get the happy path working, _then_ optimize                |
| Generic diagram that could apply to any system    | Tailor every component to your specific requirements       |

---

## Next Steps

With the high-level design in place, move to **Step 4: Deep Dive & Detailed Design →** where you zoom into individual components to address bottlenecks, edge cases, and trade-offs.

> [!IMPORTANT]
> **Always get buy-in before moving on.** After drawing your architecture, ask: _"Does this high-level design look reasonable? Are there areas you'd like me to go deeper on?"_ This is your chance to show collaboration and redirect your energy to what the interviewer cares most about.

> [!TIP]
> If you run out of time, a complete HLD with clear trade-off reasoning is more impressive than a partial deep-dive. Breadth first, then depth.
