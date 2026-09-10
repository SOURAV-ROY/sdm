---
title: Scaling 1 To 1 Billion
related:
  - scalability/load-balancing
  - scalability/README
  - scalability/scalability
---

# 🚀 Scaling from 1 to 1 Billion Users — The Complete Journey

<DifficultyBadge level="intermediate" />

> A step-by-step architectural evolution of a real-world system, from a single laptop server to a globally distributed platform serving billions of users — with real company examples, detailed diagrams, code, and failure-mode analysis at every stage.

---

## 🗺️ The Full Road Map at a Glance

```mermaid
graph LR
    P1["⬛ Phase 1<br/>🖥️ Monolith<br/>1 – 1 K users"]
    P2["⬛ Phase 2<br/>🗄️ DB Separation<br/>1 K – 10 K"]
    P3["⬛ Phase 3<br/>⚖️ Load Balancer<br/>10 K – 100 K"]
    P4["⬛ Phase 4<br/>⚡ Cache + CDN<br/>100 K – 1 M"]
    P5["⬛ Phase 5<br/>🔀 DB Sharding<br/>1 M – 10 M"]
    P6["⬛ Phase 6<br/>🧩 Microservices<br/>10 M – 100 M"]
    P7["⬛ Phase 7<br/>🌍 Global DC<br/>100 M – 1 B"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7
```

| Phase | Users        | Key Bottleneck                        | Key Solution                     |
| ----- | ------------ | ------------------------------------- | -------------------------------- |
| 1     | 1 – 1 K      | Everything on one box                 | Monolith — just ship it          |
| 2     | 1 K – 10 K   | App & DB fight over CPU/RAM           | Separate the database            |
| 3     | 10 K – 100 K | Single app server maxes out           | Load balancer + read replicas    |
| 4     | 100 K – 1 M  | DB reads are too slow/expensive       | Redis cache + CDN                |
| 5     | 1 M – 10 M   | Single DB can't hold all data/writes  | Database sharding                |
| 6     | 10 M – 100 M | Monolith deployment is unmanageable   | Microservices + message queues   |
| 7     | 100 M – 1 B  | Latency from physics (speed of light) | Multi-region global distribution |

> [!IMPORTANT]
> There is no single "correct" architecture. Each phase is a **response to a real bottleneck**. The goal is to solve today's problem without over-engineering tomorrow's problem.

---

## 🏢 Real-World Company Reference

Throughout this guide, we will track how real companies evolved through these exact phases:

| Company       | Phase 1                                | Where they are today                                       |
| ------------- | -------------------------------------- | ---------------------------------------------------------- |
| **Instagram** | Django + PostgreSQL on a single server | Multi-region microservices with Cassandra, Memcached       |
| **Twitter**   | Ruby on Rails monolith                 | Distributed Manhattan DB + Kafka event bus                 |
| **WhatsApp**  | Erlang + FreeBSD on a single server    | 2 billion users, ~50 engineers, Erlang BEAM clusters       |
| **Netflix**   | DVD mailers → single Java monolith     | AWS-native, 3-region active-active, 1000s of microservices |
| **Slack**     | PHP monolith                           | Vitess (MySQL sharding) + Kafka + multi-datacenter         |

---

## Phase 1 — The Monolith (1 to 1,000 Users)

### Philosophy: _"Make it work."_

**Everything lives on a single machine.** Web server, application logic, and the database all run on the same box.

```mermaid
graph LR
    User["👤 User<br/>(browser / mobile)"] -->|"HTTP / HTTPS"| Server["🖥️ Single Server<br/><br/>┌───────────────┐<br/>│  Nginx (web)  │<br/>│  Node.js/App  │<br/>│  PostgreSQL   │<br/>└───────────────┘<br/><br/>e.g., $5/mo DigitalOcean"]
    Server -->|"HTML / JSON"| User
```

### What it looks like in practice

You deploy a **Node.js + Express** app with **SQLite or PostgreSQL** on a single cloud instance. DNS (`myapp.com`) points directly to the server's public IP address.

```
myapp.com  →  A record  →  104.21.45.200 (your single server)
```

### Code — The Classic Express Monolith

```javascript
// server.js — Everything in one file
const express = require("express");
const Database = require("better-sqlite3");

const app = express();
const db = new Database("./myapp.db");

// Route: Get a user by ID
app.get("/api/users/:id", (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.params.id);

  if (!user) return res.status(404).json({ error: "Not found" });
  return res.json(user);
});

// Route: Create a user
app.post("/api/users", express.json(), (req, res) => {
  const { name, email } = req.body;
  const result = db
    .prepare("INSERT INTO users (name, email) VALUES (?, ?)")
    .run(name, email);

  return res.status(201).json({ id: result.lastInsertRowid, name, email });
});

app.listen(3000, () => console.log("🚀 Server running on port 3000"));
```

### Pros & Cons

| ✅ Pros                              | ❌ Cons                                                  |
| ------------------------------------ | -------------------------------------------------------- |
| Extremely simple to build and deploy | **Single Point of Failure** — server crash = 100% outage |
| Cheapest possible ($5–$20/month)     | Cannot handle traffic spikes                             |
| Zero operational complexity          | App & DB compete for the same CPU and RAM                |
| Fast iteration cycles                | Vertical scaling has a hard ceiling                      |

### 🏢 Instagram at Phase 1

> In 2010, Instagram launched on a single EC2 `m1.large` instance running **Django + PostgreSQL**. They had 25,000 users on launch day. The single server held until about 1 week post-launch.

### 💥 Failure Mode at this Phase

```
📱 10,000 users hit the site at once
    ↓
🖥️ Single server CPU → 100%
    ↓
💀 DB queries time out (same CPU, competing with web requests)
    ↓
🔴 All users see 502 Bad Gateway
    ↓
⏱️ Server takes 10 minutes to recover after traffic subsides
```

**Trigger to move to Phase 2:** You notice the DB process consuming 60–70% CPU, starving the web server. Response times exceed 500ms.

---

## Phase 2 — Database Separation (1,000 to 10,000 Users)

### Philosophy: _"Stop the fighting over resources."_

Move the database to its own dedicated server so they no longer compete for CPU and RAM.

```mermaid
graph LR
    User["👤 User"] -->|"HTTPS"| App["🖥️ Application Server<br/><br/>t3.medium / 2 vCPU / 4 GB<br/>Handles HTTP requests<br/>Runs business logic"]

    App -->|"SQL over private<br/>VPC network"| DB[("🗄️ Database Server<br/><br/>db.r5.large / 2 vCPU / 16 GB<br/>Dedicated to PostgreSQL<br/>All RAM = DB page cache")]
```

### Key insight: Private Network

The app server and DB server communicate over a **private VPC subnet** — never exposed to the internet. This is both **faster** (no TLS overhead) and **safer** (DB is not reachable from outside).

```
App Server IP:  10.0.1.10  (private)
DB  Server IP:  10.0.2.20  (private — NOT routable from internet)
```

### Vertical Scaling Strategy

At this phase you scale both servers independently by **vertical scaling** — buying a bigger machine:

```mermaid
graph TD
    subgraph Before["Before: 1 Server (4 GB RAM)"]
        B_App["App Process: 1.5 GB"]
        B_DB["DB Process:  1.5 GB"]
        B_OS["OS/Buffer:   1.0 GB"]
    end

    subgraph After["After: 2 Dedicated Servers"]
        A_App["App Server (4 GB)<br/>App Process: 3.5 GB<br/>OS: 0.5 GB"]
        A_DB["DB Server (32 GB)<br/>DB Cache: 28 GB<br/>OS: 4 GB"]
    end

    Before -->|"Separate them"| After
```

With 28 GB of RAM dedicated to PostgreSQL, the DB can cache **entire tables in memory** — making reads 100× faster.

### 🏢 WhatsApp at Phase 2

> WhatsApp ran a highly optimized **Erlang** server on a single FreeBSD machine before separating their Mnesia (Erlang DB) to dedicated nodes. At 1 million users, they had 2 servers total — one for app logic, one for messages.

### 💥 Failure Mode at this Phase

```
📈 Traffic grows: one app server can't handle 10K concurrent users
    ↓
🖥️ App server CPU pegged at 100%
    ↓
📊 DB is fine (it has headroom), but the app can't forward requests fast enough
    ↓
⏱️ New requests queue up → timeout → users see 504 Gateway Timeout
```

**Trigger to move to Phase 3:** CPU on the app server consistently above 70% during peak hours.

---

## Phase 3 — Horizontal Scaling & Load Balancers (10,000 to 100,000 Users)

### Philosophy: _"Stop relying on one horse. Build a team."_

Vertical scaling has limits. Instead of one powerful server, run **many commodity servers** and distribute traffic among them.

```mermaid
graph TD
    User["👤 User"] -->|"HTTPS"| LB["⚖️ Load Balancer<br/>(Nginx / AWS ALB)<br/>Public IP: 104.21.45.200"]

    LB -->|"Round robin"| App1["🖥️ App Server 1<br/>10.0.1.11"]
    LB -->|"Round robin"| App2["🖥️ App Server 2<br/>10.0.1.12"]
    LB -->|"Round robin"| App3["🖥️ App Server 3<br/>10.0.1.13"]

    App1 -->|"Writes"| Master[("✍️ Master DB<br/>All WRITE operations")]
    App2 -->|"Writes"| Master
    App3 -->|"Writes"| Master

    App1 -->|"Reads"| Read1[("📖 Read Replica 1")]
    App2 -->|"Reads"| Read2[("📖 Read Replica 2")]

    Master -.->|"Async replication<br/>(< 10 ms lag)"| Read1
    Master -.->|"Async replication<br/>(< 10 ms lag)"| Read2
```

### ⚠️ Critical Rule: Stateless App Servers

For horizontal scaling to work, **app servers MUST be stateless**. This means:

```
❌ WRONG — Stateful (breaks with multiple servers):
   User logs in → Session stored in App Server 1's memory
   Next request goes to App Server 2 → "Who are you? Please log in again."

✅ CORRECT — Stateless (works with any number of servers):
   User logs in → Session token stored in Redis (shared)
   Next request goes to App Server 3 → Reads token from Redis → Authenticated ✅
```

### Code — Stateless Session Management with Redis

```javascript
// session-middleware.js
const session = require("express-session");
const RedisStore = require("connect-redis")(session);
const redis = require("redis");

// ✅ Sessions stored in Redis — NOT in app server memory
const redisClient = redis.createClient({
  url: process.env.REDIS_URL, // e.g. redis://10.0.3.10:6379
});

module.exports = session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: true, // HTTPS only
    httpOnly: true, // No JS access to cookie
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
});

// Now ANY app server can handle ANY user's request
// because session data lives in shared Redis, not local RAM
```

### Load Balancing Algorithms

```mermaid
graph LR
    subgraph RoundRobin["Round Robin"]
        direction LR
        RR_LB["LB"] --> RR1["Server 1"]
        RR_LB --> RR2["Server 2"]
        RR_LB --> RR3["Server 3"]
        RR3 -.->|"next goes to 1"| RR1
    end

    subgraph LeastConn["Least Connections"]
        direction LR
        LC_LB["LB"] -->|"active: 2"| LC1["Server 1 ✅"]
        LC_LB -->|"active: 10"| LC2["Server 2 ⬛"]
        LC_LB -->|"active: 3"| LC3["Server 3 ⬛"]
    end

    subgraph IPHash["IP Hash (Sticky)"]
        direction LR
        IH_LB["LB"] -->|"hash(1.2.3.4) % 3 = 2"| IH1["Always → Server 2"]
    end
```

| Algorithm             | Best For                                       | Gotcha                         |
| --------------------- | ---------------------------------------------- | ------------------------------ |
| **Round Robin**       | Equal-capacity servers, stateless APIs         | Bad for long-lived connections |
| **Least Connections** | Mixed request durations (some fast, some slow) | Requires connection tracking   |
| **IP Hash**           | When you need "sticky" sessions                | Uneven distribution if few IPs |
| **Weighted**          | Mixed hardware (some servers are bigger)       | Manual weight tuning required  |

### Master-Slave Read/Write Split

Most applications are **80–90% reads** and only 10–20% writes. Read replicas exploit this asymmetry:

```mermaid
sequenceDiagram
    participant App as 🖥️ App Server
    participant M as ✍️ Master DB
    participant R as 📖 Read Replica

    Note over App,R: Write operation (20% of queries)
    App->>M: INSERT INTO orders (user_id=42, total=99.99)
    M-->>App: ✅ OK, row_id=1001

    Note over M,R: Async replication (< 10ms lag)
    M-)R: Replicate: INSERT orders row 1001

    Note over App,R: Read operation (80% of queries)
    App->>R: SELECT * FROM products WHERE category='shoes'
    R-->>App: [500 rows] ✅
```

### 🏢 Twitter at Phase 3

> By 2007, Twitter introduced a **Nginx load balancer** in front of multiple Rails servers. They split reads/writes across a MySQL master/slave setup. The famous "fail whale" era — their bottleneck wasn't the LB, it was the DB write master becoming a hot spot.

---

## Phase 4 — Caching & CDNs (100,000 to 1 Million Users)

### Philosophy: _"Never compute the same thing twice."_

The database is now the bottleneck — not because it's underpowered, but because you're asking it the **same questions millions of times**. The solution is caching.

```mermaid
graph TD
    User["👤 User"] -->|"Request for<br/>image / CSS / JS"| CDN["🌐 CDN<br/>(CloudFront / Cloudflare)<br/>Edge server near user<br/>~20ms response"]

    User -->|"API request"| LB["⚖️ Load Balancer"]
    LB --> App["🖥️ App Servers"]

    App -->|"1️⃣ Check cache first<br/>(sub-millisecond)"| Cache[("⚡ Redis Cache<br/>~0.5ms response")]
    App -->|"2️⃣ Cache miss only<br/>(rare)"| DB[("🗄️ Database<br/>~50ms response")]
    App -->|"3️⃣ Populate cache<br/>for next request"| Cache

    CDN -.->|"Origin pull<br/>(first request only)"| App
```

### Two Layers of Caching

#### Layer 1: Application Cache (Redis) — for dynamic data

```mermaid
flowchart TD
    A["Request: GET /api/product/789"] --> B{"Is 'product:789'<br/>in Redis?"}
    B -->|"✅ Cache HIT<br/>(99% of the time)"| C["Return cached JSON<br/>⏱️ ~0.5ms"]
    B -->|"❌ Cache MISS<br/>(first time only)"| D["Query PostgreSQL<br/>⏱️ ~50ms"]
    D --> E["Store result in Redis<br/>TTL = 5 minutes"]
    E --> F["Return JSON to client"]
```

#### Layer 2: CDN — for static assets

```mermaid
graph LR
    subgraph Without_CDN["Without CDN 🐢"]
        W_User["👤 User (Tokyo)"] -->|"300ms latency"| W_Server["🖥️ Server (Virginia)"]
    end

    subgraph With_CDN["With CDN 🚀"]
        C_User["👤 User (Tokyo)"] -->|"20ms latency"| C_Edge["📦 CDN Edge (Tokyo)<br/>Cached image served locally"]
        C_Edge -.->|"Origin pull<br/>(once only)"| C_Server["🖥️ Origin Server (Virginia)"]
    end
```

### Code — The Cache-Aside Pattern (Full Implementation)

```javascript
// cache-service.js — Production-grade cache wrapper
const redis = require("redis");

class CacheService {
  constructor() {
    this.client = redis.createClient({
      url: process.env.REDIS_URL,
      socket: { reconnectStrategy: (retries) => Math.min(retries * 50, 2000) },
    });
    this.client.connect();
  }

  /**
   * Cache-Aside Pattern: Read-Through with automatic population
   * @param {string} key       - Unique cache key (e.g. "product:789")
   * @param {Function} fetcher - Async function to fetch from DB on cache miss
   * @param {number} ttl       - Time-to-live in seconds (default: 5 min)
   */
  async getOrSet(key, fetcher, ttl = 300) {
    // 1️⃣ Try cache first (ultra-fast)
    const cached = await this.client.get(key);

    if (cached !== null) {
      console.log(`⚡ CACHE HIT: ${key}`);
      return JSON.parse(cached);
    }

    // 2️⃣ Cache miss — go to DB
    console.log(`🐢 CACHE MISS: ${key} — querying database...`);
    const data = await fetcher();

    if (data === null) return null;

    // 3️⃣ Populate cache for the next request
    await this.client.setEx(key, ttl, JSON.stringify(data));
    return data;
  }

  // Invalidate cache when data changes (e.g. user updates their profile)
  async invalidate(key) {
    await this.client.del(key);
    console.log(`🗑️  Cache invalidated: ${key}`);
  }
}

// ─────────────────────────────────────────────────────────
// Usage in a route handler
// ─────────────────────────────────────────────────────────
const cache = new CacheService();

app.get("/api/products/:id", async (req, res) => {
  const { id } = req.params;

  const product = await cache.getOrSet(
    `product:${id}`, // cache key
    () => db.query("SELECT * FROM products WHERE id = ?", [id]), // DB fetcher
    600 // 10-minute TTL
  );

  if (!product) return res.status(404).json({ error: "Not found" });
  res.json(product);
});

// When a product is updated, invalidate its cache
app.put("/api/products/:id", async (req, res) => {
  const { id } = req.params;
  await db.query("UPDATE products SET ... WHERE id = ?", [id]);
  await cache.invalidate(`product:${id}`); // 🗑️ Clear stale cache
  res.json({ success: true });
});
```

### Cache Hit Rate Math — Why This Matters

```
📊 Scenario: Product page queried 100,000 times/hour
             DB query cost: $0.00001 per query
             Cache hit rate: 99%

Without cache:
  100,000 queries × $0.00001 = $1.00 / hour = $720 / month

With 99% cache hit rate:
  1,000 DB queries × $0.00001 = $0.01 / hour = $7.20 / month

💰 Savings: ~$712/month just on one endpoint
⚡ Latency: 50ms → 0.5ms (100× faster for cached requests)
```

### Caching Strategies Compared

| Strategy          | How It Works                                                 | Best For                                  | Risk                                    |
| ----------------- | ------------------------------------------------------------ | ----------------------------------------- | --------------------------------------- |
| **Cache-Aside**   | App checks cache → miss → query DB → populate cache          | General purpose reads                     | Thundering herd on cold start           |
| **Write-Through** | Every write updates DB AND cache simultaneously              | Data that's written and read frequently   | Write latency increases                 |
| **Write-Behind**  | Write to cache first, async flush to DB                      | Very high-write scenarios                 | Data loss if cache crashes before flush |
| **Read-Through**  | Cache sits between app and DB; cache fetches from DB on miss | When you want cache logic hidden from app | Cache library required                  |

### 🏢 Instagram at Phase 4

> Instagram deployed **Memcached** (later Redis) in front of their PostgreSQL database at ~100K users. Their cache hit rate reached **99.5%** — meaning only 1 in 200 requests actually hit the DB. They also adopted **CloudFront** for photo serving, reducing their bandwidth costs by 75%.

---

## Phase 5 — Database Sharding (1 Million to 10 Million Users)

### Philosophy: _"When one database can't hold the world, give it neighbors."_

Even with caching, eventually:

- The Master DB disk fills up (100 million rows = hundreds of GBs)
- Write throughput hits hardware limits (~5,000 writes/sec for a single PostgreSQL instance)
- Table locks during writes cause read slowdowns

**Sharding** splits data horizontally across multiple independent database servers.

```mermaid
graph TD
    App["🖥️ App Servers"] --> Router["🔀 Shard Router<br/>(Consistent Hashing / Proxy)"]

    Router -->|"shard_id = hash(user_id) % 4 = 0"| S0[("🗄️ Shard 0<br/>Users: 0, 4, 8, 12...")]
    Router -->|"shard_id = hash(user_id) % 4 = 1"| S1[("🗄️ Shard 1<br/>Users: 1, 5, 9, 13...")]
    Router -->|"shard_id = hash(user_id) % 4 = 2"| S2[("🗄️ Shard 2<br/>Users: 2, 6, 10, 14...")]
    Router -->|"shard_id = hash(user_id) % 4 = 3"| S3[("🗄️ Shard 3<br/>Users: 3, 7, 11, 15...")]

    S0 -.->|"Each shard has<br/>its own replica"| S0R[("📖 Replica 0")]
    S1 -.-> S1R[("📖 Replica 1")]
```

### Sharding Key Selection — The Most Important Decision

```mermaid
graph TD
    Question["What is the most common<br/>access pattern for this table?"] --> A{"Is data always<br/>accessed per user?"}
    A -->|"Yes"| B["✅ Shard Key: user_id<br/>Example: Posts, Orders, Messages"]
    A -->|"No"| C{"Is data accessed<br/>by geography?"}
    C -->|"Yes"| D["✅ Shard Key: region_id<br/>Example: Restaurants, Local events"]
    C -->|"No"| E["✅ Shard Key: created_at range<br/>Example: Logs, Analytics events"]
```

### Code — Shard Router Implementation

```javascript
// shard-router.js — Simple hash-based shard routing
const crypto = require("crypto");

class ShardRouter {
  constructor(shards) {
    // shards: array of database connection pools
    // e.g. [pool_shard0, pool_shard1, pool_shard2, pool_shard3]
    this.shards = shards;
    this.numShards = shards.length;
  }

  /**
   * Determine which shard holds data for a given key
   * Uses consistent hashing to avoid modulo remapping issues
   */
  getShardId(shardKey) {
    // Convert shardKey to a consistent numeric hash
    const hash = crypto
      .createHash("md5")
      .update(String(shardKey))
      .digest("hex");

    // Take first 8 hex chars → integer → modulo
    return parseInt(hash.substring(0, 8), 16) % this.numShards;
  }

  /**
   * Get the database pool for a specific user
   */
  getDb(userId) {
    const shardId = this.getShardId(userId);
    console.log(`🔀 user_id=${userId} → Shard #${shardId}`);
    return this.shards[shardId];
  }
}

// ─────────────────────────────────────────────────────────
// Usage
// ─────────────────────────────────────────────────────────
const router = new ShardRouter([
  createPool("postgresql://shard-0:5432/myapp"),
  createPool("postgresql://shard-1:5432/myapp"),
  createPool("postgresql://shard-2:5432/myapp"),
  createPool("postgresql://shard-3:5432/myapp"),
]);

app.get("/api/users/:userId/orders", async (req, res) => {
  const { userId } = req.params;

  // 🔀 Automatically routes to the correct shard
  const db = router.getDb(userId);
  const orders = await db.query(
    "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );

  res.json(orders);
});
```

### Sharding Strategies Compared

| Strategy               | How                                              | Pros                                     | Cons                                     |
| ---------------------- | ------------------------------------------------ | ---------------------------------------- | ---------------------------------------- |
| **Hash-based**         | `hash(key) % N`                                  | Even data distribution                   | Resharding moves ALL data                |
| **Range-based**        | IDs 0–1M → Shard A, 1M–2M → Shard B              | Easy range scans                         | Hotspots (new users all on latest shard) |
| **Geographic**         | US users → US shard                              | Data sovereignty compliance              | Uneven sizes                             |
| **Consistent Hashing** | Keys map on a ring; add node → minimal migration | Minimal data movement when adding shards | More complex                             |
| **Directory-based**    | Lookup table maps key → shard                    | Flexible, easy re-assignment             | Lookup table = single point of failure   |

### Cross-Shard Queries — The Painful Reality

```mermaid
graph TD
    Problem["🚨 Problem: 'Show all orders for users who signed up this month'"]
    Problem --> Q1["Query Shard 0"]
    Problem --> Q2["Query Shard 1"]
    Problem --> Q3["Query Shard 2"]
    Problem --> Q4["Query Shard 3"]
    Q1 --> Merge["🔀 Merge Results in App Layer"]
    Q2 --> Merge
    Q3 --> Merge
    Q4 --> Merge
    Merge --> Sort["Sort / Deduplicate / Paginate"]
    Sort --> Result["Return to client<br/>(significantly slower)"]
```

> [!WARNING]
> Cross-shard joins are the #1 pain point of sharding. Avoid them by designing your shard key around your most common access pattern. For analytics queries that span all shards, consider a separate **data warehouse** (BigQuery, Redshift) that receives replicated data from all shards.

### 🏢 Slack at Phase 5

> Slack uses **Vitess** (a MySQL sharding framework, also used by YouTube) to shard their channel/message data by `workspace_id`. Each workspace's messages live on a single shard, making queries fast. Cross-workspace analytics go to a separate Redshift data warehouse.

---

## Phase 6 — Microservices & Message Queues (10 Million to 100 Million Users)

### Philosophy: _"Conway's Law — your architecture mirrors your org chart."_

> _"Organizations which design systems are constrained to produce designs which are copies of the communication structures of those organizations."_ — Mel Conway, 1967

At 10M+ users, you have hundreds of engineers. A monolith means:

- One team's buggy code can crash the entire app
- You can't deploy the payment fix without redeploying the whole 500,000-line codebase
- You can't scale media processing without scaling everything

**Microservices** split the monolith into independently deployable services.

```mermaid
graph TD
    User["👤 User"] --> GW["🚪 API Gateway<br/>(Rate limiting, Auth, Routing)"]

    GW --> US["👤 User Service<br/>📦 Own Postgres DB"]
    GW --> MS["🎬 Media Service<br/>📦 Own Cassandra DB"]
    GW --> PS["💳 Payment Service<br/>📦 Own MySQL DB (ACID)"]
    GW --> SS["🔍 Search Service<br/>📦 Own Elasticsearch"]
    GW --> NS["🔔 Notification Service<br/>📦 No DB (stateless)"]

    MS -->|"'encode video #7892'"| MQ[["📬 Message Queue<br/>Apache Kafka"]]
    MQ -->|"Dequeue task"| VW["⚙️ Video Encoding Workers<br/>(Auto-scaled)"]
    VW -->|"'video #7892 ready'"| NS
    NS -->|"Push notification"| User

    US -.->|"Emits UserCreated event"| MQ
    MQ -.->|"Consumed by"| NS
    MQ -.->|"Consumed by"| PS
```

### API Gateway Pattern

The API Gateway is the **single entry point** for all clients. It handles:

```mermaid
graph LR
    Client["📱 Mobile App"] --> GW["🚪 API Gateway"]
    GW --> Auth{"✅ Auth<br/>Valid JWT?"}
    Auth -->|"Invalid"| E401["401 Unauthorized"]
    Auth -->|"Valid"| Rate{"⏱️ Rate<br/>Limit OK?"}
    Rate -->|"Exceeded"| E429["429 Too Many Requests"]
    Rate -->|"OK"| Route["🔀 Route to<br/>correct microservice"]
    Route --> Svc["Target Service"]
```

### Message Queues — The Shock Absorber

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant API as 🚪 API
    participant Q as 📬 Kafka Queue
    participant W as ⚙️ Worker

    U->>API: POST /videos (upload 4K video)
    API->>Q: Enqueue { task: "encode", videoId: 7892 }
    API-->>U: 202 Accepted ✅ "Your video is being processed"
    Note over U: User continues browsing (doesn't wait 30 min!)

    Q->>W: Dequeue task (when worker is free)
    W->>W: Encode video to 1080p, 720p, 480p (30 minutes)
    W->>W: Upload to S3
    W->>Q: Emit "VideoReady" event
    Q->>API: Notification service consumed "VideoReady"
    API-->>U: 🔔 Push notification: "Your video is ready!"
```

**Why this is powerful:**

- API responds in **milliseconds**, not 30 minutes
- If 10,000 videos are uploaded at once, they queue up — workers process at their own pace without crashing
- If a worker crashes mid-encoding, the message is **not acknowledged** → Kafka requeues it → another worker picks it up → **at-least-once delivery**

### Code — Producer/Consumer with Kafka (Node.js)

```javascript
// producer.js — API Server side (fast, returns immediately)
const { Kafka } = require("kafkajs");

const kafka = new Kafka({ brokers: ["kafka-broker:9092"] });
const producer = kafka.producer();

async function enqueueVideoProcessing(videoId, userId, s3Key) {
  await producer.send({
    topic: "video-processing-tasks",
    messages: [
      {
        key: String(videoId), // Kafka partitions by key → same video always same partition
        value: JSON.stringify({
          videoId,
          userId,
          s3Key,
          enqueuedAt: new Date().toISOString(),
        }),
      },
    ],
  });

  console.log(`📬 Enqueued video encoding task for videoId=${videoId}`);
}

// API Route — returns immediately
app.post("/api/videos/upload", async (req, res) => {
  const s3Key = await uploadToS3(req.file); // Store raw file
  const video = await db.insertVideo({ userId: req.user.id, s3Key });

  await enqueueVideoProcessing(video.id, req.user.id, s3Key);

  res.status(202).json({
    message: "Video uploaded! Processing will complete in a few minutes.",
    videoId: video.id,
  });
});

// ─────────────────────────────────────────────────────────
// consumer.js — Worker side (separate process / container)
// ─────────────────────────────────────────────────────────
const consumer = kafka.consumer({ groupId: "video-encoding-group" });

async function startWorker() {
  await consumer.connect();
  await consumer.subscribe({ topic: "video-processing-tasks" });

  await consumer.run({
    eachMessage: async ({ message }) => {
      const { videoId, userId, s3Key } = JSON.parse(message.value);
      console.log(`⚙️ Processing video ${videoId}...`);

      try {
        // Encode video to multiple qualities (takes minutes)
        const outputs = await ffmpegEncode(s3Key);
        await db.updateVideo(videoId, { status: "ready", outputs });

        // Notify the user
        await notificationService.push(userId, {
          title: "🎬 Your video is ready!",
          body: `Video #${videoId} has finished processing.`,
        });

        // ✅ Commit offset — message is "done"
        // If we crash before this line, Kafka will re-deliver to another worker
      } catch (err) {
        console.error(`❌ Failed to encode video ${videoId}:`, err);
        // Message NOT committed → Kafka will retry
      }
    },
  });
}
```

### Microservices vs Monolith Trade-offs

<TradeOffTable
  left-title="Monolith"
  left-tagline="Single deployable, shared DB"
  right-title="Microservices"
  right-tagline="Independent services, distributed data"
  :rows="[
    { label: 'Deployment', left: 'One deployable unit', right: 'Independent per service', why: 'Monolith ships the whole app at once; microservices can release one service at a time, lowering blast radius per deploy.' },
    { label: 'Scaling', left: 'Must scale everything together', right: 'Scale only what needs it', why: 'A monolith scales the entire app even when only one feature is hot; microservices let you scale hot paths independently.' },
    { label: 'Fault isolation', left: 'One bug can crash everything', right: 'One service down ≠ system down', why: 'A bug in the monolith takes the whole product offline; in microservices a single service crash is contained.' },
    { label: 'Developer experience', left: 'Simple local dev', right: 'Complex (Docker Compose, service mesh)', why: 'Monoliths are one git checkout and one command to run; microservices need container orchestration even in dev.' },
    { label: 'Data consistency', left: 'Easy (same DB, transactions)', right: 'Hard (distributed transactions, sagas)', why: 'A monolith can wrap related writes in a single ACID transaction; microservices usually need eventual consistency via sagas.' },
    { label: 'Network overhead', left: 'Function calls (nanoseconds)', right: 'HTTP/gRPC (milliseconds)', why: 'In-process calls are essentially free; cross-service calls add serialization and network latency.' },
    { label: 'Team ownership', left: 'Shared, risky', right: 'Clear per-service ownership' }
  ]"
/>

> [!TIP]
> **Don't start with microservices.** Start with a modular monolith (well-organized code with clear boundaries), and extract services only when you have a clear scaling or team-independence need. Martin Fowler's rule: _"Don't start with microservices. Let them emerge from a monolith."_

### 🏢 Netflix at Phase 6

> Netflix migrated from a **single Java monolith** to **700+ microservices** between 2009–2012. Key extractions:
>
> - **Zuul** (API Gateway) — handles auth, routing, A/B testing
> - **Hystrix** (Circuit Breaker) — stops cascade failures
> - **Eureka** (Service Discovery) — services find each other dynamically
>   They created most of these tools and then **open-sourced them** as Netflix OSS.

---

## Phase 7 — Global Distribution (100 Million to 1 Billion Users)

### Philosophy: _"You cannot beat the speed of light. You can only get closer."_

> Light travels through fiber optic cable at ~200,000 km/s.
> Distance from New York to Tokyo: ~10,800 km.
> Minimum one-way latency: **~54 ms** (and that's just physics, before any processing).

For 1 billion users across continents, you must bring the servers **geographically closer to the users**.

```mermaid
graph TD
    EU_User["🇩🇪 User in Berlin"]   --> DNS
    US_User["🇺🇸 User in New York"] --> DNS
    AP_User["🇯🇵 User in Tokyo"]    --> DNS

    DNS["🌐 Geo-DNS<br/>(AWS Route 53 Latency Routing)<br/>Detects user location<br/>Returns IP of nearest DC"]

    DNS -->|"Routed to EU DC (20ms)"| DC_EU["🏢 EU Data Center<br/>Frankfurt, Germany<br/>— Full stack deployed —<br/>LB → App Servers → DB Shard"]
    DNS -->|"Routed to US DC (10ms)"| DC_US["🏢 US Data Center<br/>Virginia, USA<br/>— Full stack deployed —<br/>LB → App Servers → DB Shard"]
    DNS -->|"Routed to AP DC (15ms)"| DC_AP["🏢 Asia-Pacific DC<br/>Tokyo, Japan<br/>— Full stack deployed —<br/>LB → App Servers → DB Shard"]

    DC_EU <-.->|"Async cross-region<br/>replication (~150ms)"| DC_US
    DC_US <-.->|"Async cross-region<br/>replication (~180ms)"| DC_AP
    DC_AP <-.->|"Async cross-region<br/>replication (~250ms)"| DC_EU
```

### Active-Active vs Active-Passive

```mermaid
graph LR
    subgraph ActiveActive["Active-Active (Preferred)"]
        AA_DNS["DNS"] --> AA_DC1["DC 1 ✅<br/>Serving traffic"]
        AA_DNS --> AA_DC2["DC 2 ✅<br/>Serving traffic"]
        AA_DNS --> AA_DC3["DC 3 ✅<br/>Serving traffic"]
        note1["If DC2 fails → DNS health check removes it<br/>DC1 and DC3 absorb traffic automatically"]
    end

    subgraph ActivePassive["Active-Passive (Failover)"]
        AP_DNS["DNS"] --> AP_DC1["DC 1 ✅<br/>PRIMARY — Serving traffic"]
        AP_DNS -.->|"Only if DC1 fails"| AP_DC2["DC 2 ⏸️<br/>STANDBY — Hot spare"]
        note2["If DC1 fails → DNS failover to DC2<br/>~60-120 second failover window (DNS TTL)"]
    end
```

| Aspect            | Active-Active                        | Active-Passive                |
| ----------------- | ------------------------------------ | ----------------------------- |
| **Capacity**      | Full capacity across all DCs         | 50% capacity (standby wasted) |
| **Failover time** | Instant (DNS health check)           | 30–120 seconds                |
| **Complexity**    | High (data conflicts, write routing) | Lower                         |
| **Cost**          | Higher (all DCs running)             | Lower (standby is cheaper)    |
| **Who uses it**   | Netflix, Google, Facebook            | Most mid-size companies       |

### Data Replication at Global Scale

```mermaid
sequenceDiagram
    participant User_US as 🇺🇸 User (NY)
    participant DC_US as 🏢 US DC (Primary Write)
    participant DC_EU as 🏢 EU DC
    participant DC_AP as 🏢 AP DC

    User_US->>DC_US: POST /api/posts (new post)
    DC_US-->>User_US: 201 Created ✅

    Note over DC_US,DC_AP: Asynchronous replication (~100-250ms)
    DC_US-)DC_EU: Replicate post #99999
    DC_US-)DC_AP: Replicate post #99999

    Note over DC_AP: EU/AP users may see<br/>stale feed for ~250ms
    Note over DC_AP: This is "eventual consistency"<br/>across regions — acceptable trade-off
```

### The Conflict Problem — When Two DCs Write the Same Record

```
🇺🇸 US User: Updates their profile bio at T=0ms
🇪🇺 EU User (same account, different device): Updates profile bio at T=100ms

Both DCs accept the write locally.
At T=200ms, replication arrives:
    US DC receives EU's update
    EU DC receives US's update

⚠️ Which one wins?
```

**Common Resolution Strategies:**

| Strategy                  | How                                         | Risk                                                |
| ------------------------- | ------------------------------------------- | --------------------------------------------------- |
| **Last-Write-Wins (LWW)** | Highest timestamp wins                      | Clock skew → wrong winner                           |
| **CRDTs**                 | Data structures that auto-merge             | Only works for specific data types (counters, sets) |
| **Vector Clocks**         | Track causality chains                      | Complex client-side logic                           |
| **Write to one region**   | All writes go to US primary, reads anywhere | Adds latency for EU/AP writers                      |

### Auto-Scaling at Global Scale

```mermaid
graph LR
    Metric["📊 CloudWatch Metric<br/>CPU > 70% for 5 min"] --> Scale["⚙️ Auto-Scaling Group<br/>Desired: 10 → 15 instances"]
    Scale --> Launch["🚀 New EC2 instances launched<br/>+ AMI baked image<br/>+ Ready in ~90 seconds"]
    Launch --> LB["⚖️ ALB<br/>Auto-registers new instances"]
```

```yaml
# aws-autoscaling-policy.yaml
AutoScalingGroup:
  MinSize: 5
  MaxSize: 50
  DesiredCapacity: 10
  HealthCheckType: ELB
  HealthCheckGracePeriod: 300

ScaleOutPolicy:
  MetricName: CPUUtilization
  Threshold: 70
  ComparisonOperator: GreaterThanThreshold
  EvaluationPeriods: 2
  AdjustmentType: PercentChangeInCapacity
  ScalingAdjustment: 50 # Add 50% more instances

ScaleInPolicy:
  MetricName: CPUUtilization
  Threshold: 30
  ComparisonOperator: LessThanThreshold
  EvaluationPeriods: 10 # Be conservative — don't scale in too fast
  AdjustmentType: ChangeInCapacity
  ScalingAdjustment: -2 # Remove 2 instances at a time
```

### 🏢 Netflix at Phase 7 — "Chaos Engineering"

> Netflix runs in **3 AWS regions** (us-east-1, eu-west-1, ap-southeast-1) in an **active-active** configuration. To ensure their system truly survives regional failures, they created **Chaos Monkey** — a tool that **randomly kills production servers** to verify that auto-recovery works.
>
> They extended this to **Chaos Kong**, which simulates an entire AWS region going offline. Their systems must automatically reroute 1/3 of global traffic with no user impact.

---

## 🌐 The Complete Architecture Picture — 1 to 1 Billion

```mermaid
graph TD
    subgraph Clients["Clients (Everywhere)"]
        Mobile["📱 Mobile"]
        Web["💻 Web"]
        TV["📺 Smart TV"]
    end

    subgraph Edge["Edge Layer (Global)"]
        DNS["🌐 Geo-DNS"]
        CDN["📦 CDN (CloudFront)<br/>Static: images, CSS, JS, videos"]
    end

    subgraph USDC["🏢 US Data Center"]
        LB_US["⚖️ ALB Load Balancer"]
        AppUS["🖥️ App Servers (Auto-scaled, stateless)"]
        Cache_US[("⚡ Redis Cluster (HA)")]
        DB_US[("🗄️ Sharded DB<br/>+ Read Replicas")]

        GW_US["🚪 API Gateway"]
        UserSvc["👤 User Svc"]
        MediaSvc["🎬 Media Svc"]
        PaySvc["💳 Payment Svc"]
        MQ_US[["📬 Kafka"]]
        Workers_US["⚙️ Workers"]
    end

    subgraph EUDC["🏢 EU Data Center"]
        LB_EU["⚖️ ALB"]
        AppEU["🖥️ App Servers"]
        Cache_EU[("⚡ Redis")]
        DB_EU[("🗄️ Sharded DB")]
    end

    Clients --> DNS
    Clients --> CDN
    CDN -.->|"Origin pull"| LB_US
    DNS -->|"Geo-route"| LB_US
    DNS -->|"Geo-route"| LB_EU

    LB_US --> GW_US
    GW_US --> UserSvc & MediaSvc & PaySvc
    MediaSvc --> MQ_US --> Workers_US
    AppUS --> Cache_US
    AppUS --> DB_US

    DB_US <-.->|"Cross-region replication"| DB_EU
```

---

## 📊 The Numbers at Each Phase

| Phase | Users | RPS (est.) | DB Reads/s | Engineers | AWS Monthly Cost (est.) |
| ----- | ----- | ---------- | ---------- | --------- | ----------------------- |
| 1     | 1K    | 10         | 50         | 1–2       | ~$20                    |
| 2     | 10K   | 100        | 500        | 2–5       | ~$200                   |
| 3     | 100K  | 1,000      | 5,000      | 5–15      | ~$2,000                 |
| 4     | 1M    | 10,000     | 500\*      | 15–50     | ~$10,000                |
| 5     | 10M   | 100,000    | 5,000\*    | 50–200    | ~$100,000               |
| 6     | 100M  | 1,000,000  | 50,000\*   | 200–2K    | ~$1,000,000             |
| 7     | 1B    | 10,000,000 | 500,000\*  | 2K–10K+   | ~$10,000,000+           |

> _\* Cache-adjusted: actual DB reads are a tiny fraction of total reads at scale_

---

## ⚡ Latency Numbers Every Engineer Must Know

| Operation                          | Time                    |
| ---------------------------------- | ----------------------- |
| L1 cache reference                 | 0.5 ns                  |
| L2 cache reference                 | 7 ns                    |
| Main memory (RAM) reference        | 100 ns                  |
| SSD random read                    | 150,000 ns (0.15 ms)    |
| Redis `GET` (local network)        | 500,000 ns (0.5 ms)     |
| PostgreSQL query (indexed, cached) | 10,000,000 ns (10 ms)   |
| PostgreSQL query (disk read)       | 50,000,000 ns (50 ms)   |
| HTTP request NYC → London          | 80,000,000 ns (80 ms)   |
| HTTP request NYC → Tokyo           | 150,000,000 ns (150 ms) |

> [!TIP]
> These numbers reveal **why caching is so impactful**: a Redis hit (0.5ms) is 100× faster than a DB query (50ms). Serving a user in Tokyo from a Tokyo data center (15ms) vs Virginia (150ms) is 10× faster.

---

## 🏆 The Golden Rules of Scalability

```mermaid
mindmap
  root["🏆 Scalability<br/>Golden Rules"]
    Statelessness
      Never store session in app memory
      Use Redis for shared state
      Any server handles any request
    Redundancy
      No single point of failure
      N+1 for every component
      Health checks + auto-replace
    Caching
      Cache-aside for dynamic data
      CDN for static assets
      99%+ cache hit rate target
    Async Processing
      Never make the user wait
      Message queues for heavy tasks
      Workers scale independently
    Data Strategy
      Read replicas for read load
      Shard for write/volume load
      Choose shard key carefully
    Global Distribution
      Geo-DNS to nearest DC
      Active-Active when possible
      Eventual consistency is OK
    Observability
      Metrics for every service
      Distributed tracing
      Alert on SLOs not servers
```

| #   | Rule                               | Why                                                      |
| --- | ---------------------------------- | -------------------------------------------------------- |
| 1   | **Keep web tier stateless**        | Enables horizontal scaling — add/remove servers freely   |
| 2   | **Build redundancy at every tier** | Eliminates single points of failure                      |
| 3   | **Cache aggressively**             | 90%+ of DB load can be absorbed by Redis                 |
| 4   | **Decouple with queues**           | Systems absorb traffic bursts without cascade failures   |
| 5   | **Separate reads from writes**     | Most apps are 80–90% reads — exploit this asymmetry      |
| 6   | **Shard data horizontally**        | When one DB can't hold the world                         |
| 7   | **Go global**                      | Physics limits latency; proximity is the only fix        |
| 8   | **Measure everything**             | "You can't scale what you can't measure"                 |
| 9   | **Embrace eventual consistency**   | Strong consistency is expensive; most apps don't need it |
| 10  | **Don't pre-optimize**             | Solve today's bottleneck, not tomorrow's imagined one    |

---

> [!NOTE]
> **Continue learning:**
>
> - **[Scalability Concepts](./scalability.md)** — CAP Theorem, consistency models, rate limiting in depth
> - **[Databases Deep Dive](../03-databases/README.md)** — SQL vs NoSQL, indexing, ACID, replication strategies
> - **[Caching Strategies](../04-caching/README.md)** — Redis patterns, eviction policies, cache stampede
> - **[Messaging Systems](../05-messaging/README.md)** — Kafka, RabbitMQ, event-driven architectures
> - **[Microservices](../06-microservices/README.md)** — Service mesh, circuit breakers, distributed transactions
