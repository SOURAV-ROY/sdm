---
title: Scalability
related:
  - scalability/load-balancing
  - scalability/README
  - scalability/scaling-1-to-1-billion
---

# 📈 Level 2 — Scalability: Full Explanation

<DifficultyBadge level="intermediate" />

> **Source files:**
> [Overview](./README.md) and [Scaling from 1 to 1 Billion Users](./scaling-1-to-1-billion.md)

---

## What is Scalability?

**Scalability** is a system's ability to handle a growing amount of work — more users, more data, more requests — by adding resources. A _scalable_ system doesn't just survive growth; it maintains **performance**, **reliability**, and **cost-efficiency** as load increases.

> [!IMPORTANT]
> Scalability is **not** the same as performance. A fast system can still collapse under load. A scalable system is one whose performance remains acceptable as demand grows.

---

## Part A — Core Concepts [Overview](./README.md)

### 2.1 Vertical vs Horizontal Scaling

These are the two fundamental strategies for adding capacity.

```mermaid
graph TD
    subgraph Vertical ["Vertical Scaling (Scale Up)"]
    V[Server] --- V1[+ CPU / + RAM / + Disk]
    end

    subgraph Horizontal ["Horizontal Scaling (Scale Out)"]
    H1[Server 1]
    H2[Server 2]
    H3[Server 3]
    H4[Server 4]
    end
```

#### Vertical Scaling (Scale Up)

**Idea:** Make a single machine bigger — add more CPU, RAM, or faster disks.

**Real-world analogy:** You run a restaurant with one chef. Business is booming, so you give that chef a faster stove, more counter space, and sharper knives. Eventually, there's a physical limit — one chef can only cook so fast, no matter how good the equipment.

- ✅ **Simple** — No code changes; just upgrade the machine.
- ✅ **No coordination** — Single instance, so no data-consistency problems.
- ❌ **Hardware ceiling** — There's a maximum CPU/RAM you can put in one box.
- ❌ **Single point of failure** — If that one beefy machine dies, everything dies.

**When to use:** Early-stage apps, databases that are hard to distribute (e.g., relational DBs with complex joins), or when simplicity is paramount.

#### Horizontal Scaling (Scale Out)

**Idea:** Add more machines and distribute the work across them.

**Real-world analogy:** Instead of one super-chef, you hire 10 cooks and have a host (load balancer) seat customers at different tables served by different cooks. If one cook calls in sick, the others absorb the workload.

- ✅ **Nearly unlimited** — Keep adding machines.
- ✅ **Fault tolerant** — One machine failing doesn't bring down the system.
- ❌ **Complex** — Requires load balancers, stateless design, data partitioning.
- ❌ **Coordination overhead** — Keeping data consistent across machines is hard.

**When to use:** Any system expecting significant growth, web/API servers, microservices.

#### Comparison Table

<TradeOffTable
  left-title="Vertical Scaling"
  left-tagline="Scale Up — bigger machine"
  right-title="Horizontal Scaling"
  right-tagline="Scale Out — more machines"
  :rows="[
    { label: 'Cost', left: 'Expensive hardware (high-end CPUs, large memory)', right: 'Commodity servers (cheap, easy to source)', why: 'Vertical scaling requires buying the next SKU up; horizontal scaling uses whatever hardware you have.' },
    { label: 'Limit', left: 'Hardware ceiling (finite cores, RAM, IO)', right: 'Nearly unlimited (add more nodes)', why: 'Physics dictates hardware limits — there is only so much you can cram into one chassis.' },
    { label: 'Fault Tolerance', left: 'Single point of failure', right: 'Redundant — one node down ≠ system down', why: 'A single beefy box has one power supply, one NIC, one OS to crash.' },
    { label: 'Complexity', left: 'Simple — just resize the instance', right: 'Requires coordination (load balancer, sticky sessions, data partitioning)', why: 'More nodes means more moving parts to keep in sync.' },
    { label: 'Downtime', left: 'Often requires restart (resize = reboot)', right: 'Rolling deployments — zero downtime', why: 'You can take one node out, upgrade it, put it back, then take the next.' },
    { label: 'Example', left: 'Upgrading an RDS instance from db.r5.large → db.r5.4xlarge', right: 'Adding Kubernetes pods behind a Service' }
  ]"
/>

#### Code Example — Horizontal Scaling with Node.js `cluster`

The `cluster` module lets a single Node.js app fork across all CPU cores on one machine — a micro-level form of horizontal scaling:

```javascript
const cluster = require("cluster");
const http = require("http");
const numCPUs = require("os").cpus().length;

if (cluster.isMaster) {
  console.log(`Master ${process.pid} is running`);
  // Fork one worker per CPU core
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
  // Auto-respawn crashed workers
  cluster.on("exit", (worker) => {
    console.log(`Worker ${worker.process.pid} died. Respawning...`);
    cluster.fork();
  });
} else {
  // Each worker runs its own HTTP server sharing port 8000
  http
    .createServer((req, res) => {
      res.writeHead(200);
      res.end("Hello from scaled server!\n");
    })
    .listen(8000);
}
```

**What this demonstrates:**

- The master process doesn't handle traffic; it manages workers.
- Each worker is a separate OS process with its own event loop.
- If a worker crashes, the master immediately spawns a replacement — **self-healing**.
- In production you'd use this _across_ machines with a load balancer (Nginx, HAProxy, AWS ALB) in front.

---

### 2.2 CAP Theorem

> A distributed data system can guarantee at most **2 out of 3** properties: **Consistency**, **Availability**, and **Partition Tolerance**.

```mermaid
graph TD
    C("🔒 Consistency<br/>Every read gets the latest write") --- A("✅ Availability<br/>Every request gets a response")
    A --- P("🌐 Partition Tolerance<br/>System works despite network splits")
    P --- C

    node_CP("CP Systems<br/>MongoDB, HBase, Zookeeper") -.-> P
    node_CP -.-> C

    node_AP("AP Systems<br/>DynamoDB, Cassandra, CouchDB") -.-> A
    node_AP -.-> P

    node_CA("CA Systems<br/>Traditional RDBMS (single node)") -.-> C
    node_CA -.-> A
```

#### What Each Property Means

| Property                    | Meaning                                                                            | Real-World Analogy                                                    |
| --------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Consistency (C)**         | Every node returns the same, most-recent data                                      | Every bank ATM shows the exact same balance                           |
| **Availability (A)**        | Every request receives a response (even if stale)                                  | Every store is always open, even if shelves are not fully restocked   |
| **Partition Tolerance (P)** | The system continues operating even if network communication between nodes is lost | Your stores keep selling even if the phone lines between them go down |

#### Why You Can Only Pick 2

In any real distributed system, **network partitions _will_ happen** (cables cut, switches fail, cloud regions go dark). So **P is non-negotiable** in practice. The real choice is:

| Trade-off                                   | What Happens During a Partition                                            | Example Systems                        | Real Scenario                                                                                                                    |
| ------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **CP** (Consistency + Partition Tolerance)  | System **refuses** to respond rather than risk returning stale data        | MongoDB, HBase, ZooKeeper              | A **bank** rejects your withdrawal if it can't confirm your balance across all nodes — better to deny than to allow an overdraft |
| **AP** (Availability + Partition Tolerance) | System **always responds**, but might return old/stale data                | DynamoDB, Cassandra, CouchDB           | **Instagram** shows you a feed that might be a few seconds behind — better than showing an error page                            |
| **CA** (Consistency + Availability)         | Works perfectly on a **single machine**, but can't survive a network split | Traditional single-node MySQL/Postgres | A **local SQLite** database — always consistent and available, but there's no distribution to partition                          |

> [!NOTE]
> CA systems are mostly theoretical in distributed contexts. Since partitions are inevitable in distributed systems, you're really choosing between CP and AP.

---

### 2.3 Consistency Models

Once you have data replicated across multiple nodes, the key question is: **how quickly must all replicas agree on the latest value?**

```mermaid
sequenceDiagram
    participant W as ✍️ Write Client
    participant N1 as Node 1 (Primary)
    participant N2 as Node 2 (Replica)
    participant R as 📖 Read Client

    W->>N1: UPDATE balance = 100
    Note over N1,N2: ⏳ Replication Lag...
    R->>N2: SELECT balance
    N2-->>R: 95 (Stale! ❌)
    N1->>N2: Sync: balance = 100
    R->>N2: SELECT balance
    N2-->>R: 100 (Correct ✅)
```

#### Strong Consistency

> Every read **always** returns the most recent write. The system blocks until all replicas agree.

- **Analogy:** You post a status update. You and _everyone_ refreshing the page sees it instantly — no exceptions.
- **Trade-off:** Slower writes (must wait for all replicas to confirm), lower availability during partitions.
- **Use case:** Banking, inventory systems, booking systems.

#### Eventual Consistency

> Replicas **will** converge to the same value, but there's a **window** where reads might return stale data.

- **Analogy:** You update your profile picture on Facebook. For a few seconds, some friends see the old photo, some see the new one. Eventually everyone sees the new one.
- **Trade-off:** Fast writes, high availability, but clients must tolerate brief staleness.
- **Use case:** Social media feeds, DNS, shopping cart counts.

#### Code Example — Handling Eventual Consistency

When your system is eventually consistent, client-side code can compensate with a **retry/poll** pattern:

```javascript
async function getConsistentData(id, expectedValue, retries = 3) {
  for (let i = 0; i < retries; i++) {
    const data = await fetch(`/api/data/${id}`).then((r) => r.json());
    if (data.value === expectedValue) return data; // Consistent!

    console.log(`Stale data detected, retry ${i + 1}...`);
    await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1s
  }
  throw new Error("Failed to reach consistency after retries");
}
```

**When you'd use this:** After a user updates their profile, you want to immediately display the new data. But the read replica might not have caught up yet. So you poll with a known expected value.

---

### 2.4 The 5-Stage Scaling Journey

This is the classic path from a weekend project to a scalable production system:

```mermaid
graph LR
    S1["🖥️ Stage 1<br/>Single Server<br/>(App + DB together)"]
    S2["🗄️ Stage 2<br/>Separate DB<br/>(App ↔ DB split)"]
    S3["⚡ Stage 3<br/>Add Cache<br/>(Redis in front of DB)"]
    S4["⚖️ Stage 4<br/>Load Balancer<br/>(Multiple App Servers)"]
    S5["🌍 Stage 5<br/>Full Scale<br/>(Sharding, CDN, Queues)"]

    S1 --> S2 --> S3 --> S4 --> S5
```

| Stage | Architecture                                       | Why                                           | Bottleneck Solved         |
| ----- | -------------------------------------------------- | --------------------------------------------- | ------------------------- |
| **1** | Everything on one server                           | Simplicity                                    | —                         |
| **2** | App server + DB server separated                   | CPU/RAM contention between app & DB           | Resource contention       |
| **3** | Add Redis/Memcached cache                          | Repeated DB queries for same data             | DB read load              |
| **4** | Load balancer + multiple app servers + DB replicas | One app server can't handle all traffic       | App server bottleneck     |
| **5** | Sharding, CDN, message queues, microservices       | Single DB can't hold all data; global latency | Data volume & geo-latency |

---

### 2.5 Rate Limiting

**Purpose:** Protect your system from being overwhelmed — whether by a legitimate traffic spike, a misbehaving client, or a malicious DDoS attack.

#### How It Works (Token Bucket Concept)

```mermaid
graph LR
    Req["Incoming Request<br/>(from IP 1.2.3.4)"] --> Check{"Tokens<br/>remaining?"}
    Check -->|Yes| Allow["✅ Allow Request<br/>(decrement token)"]
    Check -->|No| Deny["❌ 429 Too Many Requests"]
    Refill["⏰ Timer refills tokens<br/>every N seconds"] -.-> Check
```

#### Code Example — Basic Rate Limiter

```javascript
class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit; // Max requests per window
    this.requests = new Map(); // Track counts per IP
  }

  isAllowed(ip) {
    const count = this.requests.get(ip) || 0;

    if (count >= this.limit) {
      return false; // 🚫 Rate limit exceeded
    }

    this.requests.set(ip, count + 1);
    // Auto-reset after window expires
    setTimeout(() => this.requests.delete(ip), 60000);
    return true; // ✅ Allowed
  }
}

// Usage in Express middleware:
const limiter = new RateLimiter(100, 60000); // 100 requests per minute

app.use((req, res, next) => {
  if (!limiter.isAllowed(req.ip)) {
    return res.status(429).json({ error: "Too many requests" });
  }
  next();
});
```

**Real-world implementations:** Nginx rate limiting, AWS API Gateway throttling, Cloudflare rate rules, Redis-backed sliding window counters (for distributed systems).

---

## Part B — [Scaling from 1 to 1 Billion Users](./scaling-1-to-1-billion.md)

This is the full evolutionary journey of a system architecture as it grows through 7 phases.

### The Complete Architecture Evolution

```mermaid
graph LR
    P1["Phase 1<br/>🖥️ Monolith<br/>1–1K users"]
    P2["Phase 2<br/>🗄️ DB Separation<br/>1K–10K"]
    P3["Phase 3<br/>⚖️ Load Balancer<br/>10K–100K"]
    P4["Phase 4<br/>⚡ Cache + CDN<br/>100K–1M"]
    P5["Phase 5<br/>🔀 Sharding<br/>1M–10M"]
    P6["Phase 6<br/>🧩 Microservices<br/>10M–100M"]
    P7["Phase 7<br/>🌍 Global<br/>100M–1B"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7
```

---

### Phase 1: The Monolith (1 – 1,000 Users)

**Philosophy:** _"Make it work."_

Everything — web server, application logic, and database — lives on a single machine.

```mermaid
graph LR
    Client["📱 Mobile / Web Client"] -->|HTTP| Server["🖥️ Single Server<br/>(Web + App + Database)"]
```

**Example:** You're building a to-do app. You deploy a Node.js Express server with a SQLite database on a single $5/month DigitalOcean droplet. DNS points `todoapp.com` directly to this server's IP.

| Pros                          | Cons                                                      |
| ----------------------------- | --------------------------------------------------------- |
| Dead simple to build & deploy | **Single point of failure** — server crash = total outage |
| Cheapest possible setup       | Can't handle traffic spikes                               |
| Zero operational complexity   | DB & app compete for same CPU/RAM                         |

---

### Phase 2: Database Separation (1,000 – 10,000 Users)

**Bottleneck:** The app and DB are fighting for the same CPU and RAM on one machine.

**Solution:** Move the database to its own dedicated server.

```mermaid
graph LR
    Client["📱 Client"] -->|HTTP| App["🖥️ Application Server"]
    App -->|SQL Queries| DB[("🗄️ Database Server")]
```

**What changes:**

- App server gets all its CPU for handling requests.
- DB server gets all its RAM for caching query results and indexes.
- You can now **scale them independently** via vertical scaling (bigger machines).

**Example:** Your to-do app now runs Express on a `t3.medium` EC2 instance, and the database is an RDS PostgreSQL `db.r5.large` with 16GB RAM. They communicate over a private VPC network.

---

### Phase 3: Horizontal Scaling & Load Balancers (10,000 – 100,000 Users)

**Bottleneck:** A single app server maxes out its CPU handling 10K+ concurrent connections.

**Solution:** Run multiple app servers behind a **load balancer**, and add **database read replicas**.

```mermaid
graph TD
    Client["📱 Client"] --> LB["⚖️ Load Balancer<br/>(Nginx / AWS ALB)"]
    LB --> App1["🖥️ App Server 1"]
    LB --> App2["🖥️ App Server 2"]
    LB --> App3["🖥️ App Server 3"]

    App1 --> Master[("✍️ Master DB<br/>(Writes)")]
    App2 --> Master
    App3 --> Master

    App1 --> Read1[("📖 Read Replica 1")]
    App2 --> Read2[("📖 Read Replica 2")]

    Master -.->|"Async Replication"| Read1
    Master -.->|"Async Replication"| Read2
```

**Critical architectural rule:** App servers **must be stateless**. No user sessions stored in local memory. Instead, store sessions in Redis or the database, so any app server can handle any request.

**Load balancing algorithms:**

| Algorithm             | How It Works                                               | Best For                           |
| --------------------- | ---------------------------------------------------------- | ---------------------------------- |
| **Round Robin**       | Requests go to servers in order: 1 → 2 → 3 → 1...          | Equal-capacity servers             |
| **Least Connections** | Send to the server with fewest active connections          | Varying request durations          |
| **IP Hash**           | Hash the client IP to always route to the same server      | Session affinity (sticky sessions) |
| **Weighted**          | Servers with more capacity get proportionally more traffic | Mixed hardware                     |

**Master-Slave Replication:**

- All **writes** go to the Master DB.
- All **reads** go to the Replicas (most apps are 80-90% reads).
- Replicas asynchronously sync from the Master.

---

### Phase 4: Caching & CDNs (100,000 – 1 Million Users)

**Bottleneck:** The database is being hammered with the same queries over and over.

**Solution:** Put a **cache** (Redis/Memcached) in front of the database and a **CDN** in front of static assets.

```mermaid
graph TD
    Client["📱 Client"] --> CDN["🌐 CDN<br/>(CloudFront, Cloudflare)<br/>Images, CSS, JS, Videos"]
    Client --> LB["⚖️ Load Balancer"]

    LB --> App["🖥️ App Servers"]

    App -->|"1. Check cache first"| Cache[("⚡ Redis Cache<br/>(sub-millisecond)")]
    App -->|"2. Cache miss → query DB"| DB[("🗄️ Database<br/>(10-100ms)")]
    App -->|"3. Store result in cache"| Cache
```

#### The Cache-Aside Pattern (Lazy Loading)

This is the most common caching strategy. The flow is:

```mermaid
flowchart TD
    A["Request: GET /user/42"] --> B{"Is user:42<br/>in cache?"}
    B -->|"✅ Cache HIT"| C["Return cached data<br/>(~0.5ms)"]
    B -->|"❌ Cache MISS"| D["Query Database<br/>(~50ms)"]
    D --> E["Write result to cache<br/>with TTL (1 hour)"]
    E --> F["Return data to client"]
```

#### Code Example — Cache-Aside in Node.js

```javascript
const express = require("express");
const redis = require("redis");
const db = require("./my-database-connection");

const app = express();
const cache = redis.createClient({ url: "redis://my-redis-cache:6379" });

app.get("/api/users/:id", async (req, res) => {
  const userId = req.params.id;

  // Step 1: Check the cache first (sub-millisecond)
  const cachedUser = await cache.get(`user_profile_${userId}`);
  if (cachedUser) {
    console.log("⚡ CACHE HIT");
    return res.json({ source: "cache", data: JSON.parse(cachedUser) });
  }

  // Step 2: Cache miss — query the database (slow)
  const user = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
  if (!user) return res.status(404).send("User not found");

  // Step 3: Populate cache for future requests (TTL = 1 hour)
  await cache.setEx(`user_profile_${userId}`, 3600, JSON.stringify(user));

  // Step 4: Return to client
  res.json({ source: "database", data: user });
});
```

**Impact:** A popular user profile queried 10,000 times/hour hits the DB **once** and the cache 9,999 times. DB load drops by ~99.99%.

**CDN for static assets:**

- Instead of your server sending a 2MB image from Virginia to a user in Tokyo, CloudFront/Cloudflare caches it at an edge server _in_ Tokyo.
- Response time drops from ~300ms to ~20ms.

---

### Phase 5: Database Sharding (1 Million – 10 Million Users)

**Bottleneck:** Even with caching, the single master database can't hold all the data or handle all the writes.

**Solution:** **Shard** the database — split it horizontally across multiple database servers based on a shard key.

```mermaid
graph TD
    App["🖥️ App Servers"] --> Router["🔀 Shard Router<br/>(hash user_id % 3)"]
    Router -->|"user_id % 3 = 0"| Shard0[("🗄️ Shard A<br/>Users 0, 3, 6, 9...")]
    Router -->|"user_id % 3 = 1"| Shard1[("🗄️ Shard B<br/>Users 1, 4, 7, 10...")]
    Router -->|"user_id % 3 = 2"| Shard2[("🗄️ Shard C<br/>Users 2, 5, 8, 11...")]
```

#### How Sharding Works

1. **Choose a shard key** (e.g., `user_id`).
2. **Apply a hash function:** `shard_index = hash(user_id) % number_of_shards`.
3. **Route the query** to the correct shard.

**Example:** With 3 shards and `user_id = 42`:

- `42 % 3 = 0` → query goes to **Shard A**.

#### Sharding Strategies

| Strategy               | How                                      | Pros                                              | Cons                                     |
| ---------------------- | ---------------------------------------- | ------------------------------------------------- | ---------------------------------------- |
| **Hash-based**         | `hash(key) % N`                          | Even distribution                                 | Resharding is painful (all data moves)   |
| **Range-based**        | ID 0-1M → Shard A, 1M-2M → Shard B       | Simple, easy to add shards                        | Hotspots if recent users are more active |
| **Geographic**         | US users → US shard, EU users → EU shard | Low latency                                       | Uneven data sizes                        |
| **Consistent hashing** | Keys map to a hash ring                  | Minimal data movement when adding/removing shards | More complex implementation              |

> [!WARNING]
> **Sharding challenges:** Cross-shard queries (joins across shards) are expensive. Resharding (adding a new shard) requires data migration. Choose your shard key very carefully — it's extremely hard to change later.

---

### Phase 6: Microservices & Message Queues (10M – 100M Users)

**Bottleneck:** The monolithic codebase is massive. Deploying a fix to the payment module requires redeploying the entire app. Teams step on each other.

**Solution:** Break the monolith into **independent microservices** communicating via **APIs** and **message queues**.

```mermaid
graph TD
    Client["📱 Client"] --> Gateway["🚪 API Gateway"]

    Gateway --> UserSvc["👤 User Service<br/>(Own DB)"]
    Gateway --> MediaSvc["🎬 Media Service<br/>(Own DB)"]
    Gateway --> PaySvc["💳 Payment Service<br/>(Own DB)"]

    MediaSvc -->|"Push: 'process video'"| MQ[["📬 Message Queue<br/>(Kafka / RabbitMQ)"]]
    MQ -->|"Pull & process"| Workers["⚙️ Async Workers<br/>(Video encoding)"]
    Workers -->|"Done notification"| NotifSvc["🔔 Notification Service"]
```

#### Why Microservices?

| Benefit                    | Explanation                                                          |
| -------------------------- | -------------------------------------------------------------------- |
| **Independent deployment** | Ship payment fixes without touching user service                     |
| **Independent scaling**    | Scale the media service to 50 instances while user service runs on 5 |
| **Technology freedom**     | User service in Node.js, ML service in Python, payment in Go         |
| **Fault isolation**        | If notification service crashes, payments still work                 |

#### Why Message Queues?

**Problem:** A user uploads a 4K video. Video encoding takes 30 minutes. You can't make the user wait.

**Solution with a queue:**

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant API as 🚪 API
    participant Q as 📬 Queue
    participant W as ⚙️ Worker

    U->>API: POST /upload (video file)
    API->>Q: Enqueue "encode video #123"
    API-->>U: 202 Accepted "Processing..."
    Note over U: User goes about their day
    Q->>W: Dequeue task
    W->>W: Encode video (30 min)
    W-->>U: Push notification: "Your video is ready!"
```

The API responds in **milliseconds**, the heavy work happens asynchronously. The queue also acts as a **buffer** — if 10,000 videos are uploaded simultaneously, the workers process them at their own pace without crashing.

---

### Phase 7: Global Distribution (100M – 1 Billion Users)

**Bottleneck:** Physics. Light travels at ~200,000 km/s through fiber. A request from Tokyo to a US-East server has ~150ms of latency _minimum_ — and that's just one way.

**Solution:** Deploy your entire stack across multiple **geographic data centers** with intelligent DNS routing.

```mermaid
graph TD
    EU_User["🇪🇺 European User"] --> DNS["🌐 Geo-DNS<br/>(AWS Route 53)"]
    US_User["🇺🇸 US User"] --> DNS
    Asia_User["🇯🇵 Asian User"] --> DNS

    DNS -->|"Nearest DC"| DC_EU["🏢 EU Data Center<br/>(Frankfurt)"]
    DNS -->|"Nearest DC"| DC_US["🏢 US Data Center<br/>(Virginia)"]
    DNS -->|"Nearest DC"| DC_Asia["🏢 Asia Data Center<br/>(Tokyo)"]

    DC_EU <-.->|"Async Cross-Region<br/>Replication"| DC_US
    DC_US <-.->|"Async Cross-Region<br/>Replication"| DC_Asia
    DC_Asia <-.->|"Async Cross-Region<br/>Replication"| DC_EU
```

#### Key Concepts at Global Scale

| Concept                      | What It Means                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Geo-DNS Routing**          | DNS detects the user's location and returns the IP of the nearest data center                                 |
| **Active-Active**            | All data centers serve traffic simultaneously. If one goes down, others absorb its load                       |
| **Active-Passive**           | One DC serves traffic, others are hot standbys. On failure, traffic fails over                                |
| **Cross-Region Replication** | Data is asynchronously replicated between DCs (eventual consistency across regions)                           |
| **Conflict Resolution**      | When two DCs modify the same record, a strategy (last-write-wins, CRDTs, vector clocks) resolves the conflict |

> [!TIP]
> Companies like Netflix, Google, and Facebook all use **active-active multi-region** architectures. Netflix, for example, runs in 3 AWS regions and can lose an entire region without user impact.

---

## The Complete Picture: 1 to 1 Billion

Here's every phase mapped to its architectural additions:

```mermaid
graph TD
    subgraph Phase1["Phase 1: Monolith (1-1K)"]
        M1["App + DB on one server"]
    end

    subgraph Phase2["Phase 2: DB Split (1K-10K)"]
        M2_App["App Server"] --> M2_DB[("Database")]
    end

    subgraph Phase3["Phase 3: LB + Replicas (10K-100K)"]
        M3_LB["Load Balancer"] --> M3_A1["App 1"]
        M3_LB --> M3_A2["App 2"]
        M3_A1 & M3_A2 --> M3_Master[("Master")]
        M3_Master -.-> M3_R[("Replica")]
    end

    subgraph Phase4["Phase 4: Cache + CDN (100K-1M)"]
        M4_CDN["CDN"] ~~~ M4_Cache[("Redis")]
        M4_Cache ~~~ M4_DB[("DB")]
    end

    subgraph Phase5["Phase 5: Sharding (1M-10M)"]
        M5_R["Router"] --> M5_S1[("Shard A")]
        M5_R --> M5_S2[("Shard B")]
        M5_R --> M5_S3[("Shard C")]
    end

    subgraph Phase6["Phase 6: Microservices (10M-100M)"]
        M6_GW["API Gateway"] --> M6_Svc["Services"]
        M6_Svc --> M6_Q[["Message Queue"]]
        M6_Q --> M6_W["Workers"]
    end

    subgraph Phase7["Phase 7: Global (100M-1B)"]
        M7_DNS["Geo-DNS"] --> M7_DC1["DC 🇺🇸"]
        M7_DNS --> M7_DC2["DC 🇪🇺"]
        M7_DNS --> M7_DC3["DC 🇯🇵"]
    end

    Phase1 --> Phase2 --> Phase3 --> Phase4 --> Phase5 --> Phase6 --> Phase7
```

---

## Golden Rules of Scalability

| #   | Principle                          | Why                                                          |
| --- | ---------------------------------- | ------------------------------------------------------------ |
| 1   | **Keep the web tier stateless**    | Any server can handle any request → easy horizontal scaling  |
| 2   | **Build redundancy at every tier** | No single point of failure → high availability               |
| 3   | **Cache aggressively**             | 90%+ of DB load can be absorbed by a cache → faster, cheaper |
| 4   | **Decouple with message queues**   | Systems absorb traffic bursts without cascading failures     |
| 5   | **Support multiple data centers**  | Global reach + disaster recovery                             |
| 6   | **Monitor everything**             | You can't scale what you can't measure                       |

---

## 🧠 Knowledge Check

<Quiz quiz-id="01-foundations-scalability" />

---

> [!NOTE]
> **Next in the series:** [Level 3 — Databases](../03-databases/README.md) covers the database layer in depth — SQL vs NoSQL, indexing, replication strategies, and ACID properties.
