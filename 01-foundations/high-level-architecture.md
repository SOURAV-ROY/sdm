---
title: High-Level System Architecture
related:
  - foundations/clustering-fundamentals
  - foundations/dns-lookup
  - foundations/load-balancing-algorithms
  - caching/caching
  - messaging/README
---

# 🏗️ High-Level System Architecture

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** **High-Level System Architecture (HLD)** organizes an application into specialized, independent layers — traffic routing, stateless compute, caching, databases, object storage, and async queues — so every layer can scale and fail safely on its own.

Imagine a busy restaurant serving 1,000 orders/hour: **DNS** is the street address, the **CDN** is a grab-and-go fridge, the **Load Balancer** seats guests evenly, **Stateless APIs** are cooks following recipes, **Redis** is the hot pickup shelf, the **Database** is the permanent ledger, **S3** is an off-site warehouse for bulky crates, and the **Message Queue** handles slow side tasks (receipts, custom cakes) without holding up the counter.

---

## Quick Navigation

- [1. The 8-Layer Architecture](#1-the-8-layer-architecture)
- [2. Component Breakdown](#2-component-breakdown)
- [3. Write Path vs. Read Path](#3-write-path-vs-read-path)
- [4. Key Trade-Offs](#4-key-trade-offs)
- [5. JavaScript Code & Live Simulator](#5-javascript-code--live-simulator)
- [6. Evolving Safely & Quiz](#6-evolving-safely--quiz)

---

## 1. The 8-Layer Architecture

Traffic splits cleanly into **static media** (edge CDN), **fast API calls**, and **async background work**:

```mermaid
flowchart TD
    Client["📱 Client (Web / Mobile)"]
    DNS["🌐 DNS<br/>Resolves domain → IP"]
    CDN["⚡ CDN Edge<br/>Static JS, CSS, Images & Video"]
    LB["⚖️ Load Balancer & API Gateway<br/>TLS · Auth · Rate Limit · Routing"]

    subgraph Compute["⚙️ Stateless API Tier (Clustered)"]
        PostSvc["📝 Post Service"]
        FeedSvc["📰 Feed Service"]
        UserSvc["👤 User Service"]
    end

    subgraph Data["🗄️ Data & Storage Tier"]
        Cache[("⚡ Redis Cache<br/>Hot Feeds & Sessions")]
        PrimaryDB[("🏛️ Primary DB<br/>Writes (PostgreSQL)")]
        ReplicaDB[("📖 Read Replicas<br/>Fast Reads")]
        S3[("📦 Object Storage (S3)<br/>Images & Videos")]
    end

    subgraph Async["📨 Asynchronous Tier"]
        MQ{{"📬 Message Queue<br/>(Kafka / SQS)"}}
        Workers["🔧 Async Workers<br/>Thumbnails · Push Alerts"]
    end

    Client -.->|"1. Lookup"| DNS
    Client -->|"2. Static media"| CDN
    CDN -.->|"Cache miss"| S3
    Client -->|"3. HTTPS API calls"| LB

    LB --> PostSvc
    LB --> FeedSvc
    LB --> UserSvc

    PostSvc -->|"Upload media"| S3
    PostSvc -->|"Save metadata"| PrimaryDB
    PostSvc -->|"Invalidate cache"| Cache
    PostSvc -->|"Publish event"| MQ

    PrimaryDB -->|"Replicate"| ReplicaDB
    FeedSvc -->|"Read first"| Cache
    FeedSvc -.->|"Cache miss"| ReplicaDB

    MQ --> Workers
    Workers -->|"Update feeds / resize"| Cache
    Workers -->|"Process media"| S3
```

---

## 2. Component Breakdown

<div class="concept-grid">

<ConceptCard title="1. Client & DNS" icon="🌐" difficulty="beginner" :tags="['entry-point']">
Browser or mobile app resolves a domain (<code>api.app.com</code>) via <strong>DNS</strong> into an IP address.
</ConceptCard>

<ConceptCard title="2. CDN Edge" icon="⚡" difficulty="beginner" :tags="['static-assets']">
Caches images, videos, CSS, and JS close to users, cutting latency and origin load.
</ConceptCard>

<ConceptCard title="3. Load Balancer & Gateway" icon="⚖️" difficulty="beginner" :tags="['routing', 'auth']">
Terminates TLS, enforces auth and rate limits, checks node health, and distributes traffic.
</ConceptCard>

<ConceptCard title="4. Stateless APIs" icon="⚙️" difficulty="beginner" :tags="['compute']">
Runs business logic with zero local memory state so nodes scale and restart freely.
</ConceptCard>

<ConceptCard title="5. Cache (Redis)" icon="🔥" difficulty="beginner" :tags="['sub-ms']">
Stores hot feeds, profiles, and sessions in RAM, absorbing 80–95% of read load.
</ConceptCard>

<ConceptCard title="6. Databases" icon="🗄️" difficulty="beginner" :tags="['sql', 'nosql']">
Durable source of truth. Writes go to <strong>Primary</strong>; reads scale across <strong>Replicas</strong>.
</ConceptCard>

<ConceptCard title="7. Object Storage (S3)" icon="📦" difficulty="beginner" :tags="['media']">
Stores large media blobs cheaply; the database only stores the short file URL.
</ConceptCard>

<ConceptCard title="8. Message Queue & Workers" icon="📬" difficulty="beginner" :tags="['async']">
Buffers slow jobs (emails, thumbnails, billing) so APIs respond in milliseconds.
</ConceptCard>

</div>

---

## 3. Write Path vs. Read Path

Understanding **static boxes** is half the picture; real system design comes alive when you trace **how requests move through those boxes** on writes versus reads!

### 3.1 The Write Path (`POST /api/posts` — With Async Offloading)

Notice how the API stays blazingly fast: it stores heavy media in S3, commits core metadata to the database, drops background tasks onto a queue, and replies **`201 Created`** immediately without waiting for push notifications or thumbnail resizing!

```mermaid
sequenceDiagram
    participant C as 📱 Client
    participant LB as ⚖️ Load Balancer
    participant API as ⚙️ Post Service
    participant S3 as 📦 Object Storage (S3)
    participant DB as 🏛️ Primary DB
    participant Cache as ⚡ Redis Cache
    participant MQ as 📬 Message Queue
    participant W as 🔧 Async Worker

    C->>LB: POST /api/posts (text + photo)
    LB->>API: Forward to healthy node
    API->>S3: 1. Upload image binary
    S3-->>API: Return imageUrl (https://cdn.../img.jpg)
    API->>DB: 2. INSERT text + imageUrl
    DB-->>API: Post ID #9042 saved
    API->>Cache: 3. Delete stale feed cache key
    API->>MQ: 4. Enqueue { event: "POST_CREATED", postId: 9042 }
    API-->>C: 5. 201 Created (~45 ms! ✅)

    Note over MQ,W: Runs asynchronously in background
    MQ->>W: Deliver POST_CREATED event
    W->>S3: Generate thumbnail variant
    W->>Cache: Fan-out post ID to follower feeds
```

### 3.2 The Read Path (`GET /api/timeline` — Cache-Aside Pattern)

Most consumer apps have **10× to 100× more reads than writes**. Checking Redis first (**Cache-Aside**) keeps latency tiny and protects your database:

```mermaid
sequenceDiagram
    participant C as 📱 Client
    participant API as ⚙️ Feed Service
    participant Cache as ⚡ Redis Cache
    participant Replica as 📖 Read Replica DB

    C->>API: GET /api/timeline/user42
    API->>Cache: GET timeline:user42

    alt Cache Hit (90-95% of requests)
        Cache-->>API: Cached feed JSON (~1 ms)
        API-->>C: 200 OK ⚡
    else Cache Miss
        Cache-->>API: null (Miss)
        API->>Replica: SELECT recent posts (~30 ms)
        Replica-->>API: Rows returned
        API->>Cache: SET timeline:user42 (TTL = 60s)
        API-->>C: 200 OK
    end
```

### Why Caching Matters Mathematically

Average read latency drops rapidly as your cache hit ratio <MathFormula latex="h" tooltip="Fraction of read requests served directly from Redis cache (0.0 to 1.0)." /> grows:

<MathFormula
  latex="L_{\text{avg}} = h \times L_{\text{cache}} + (1 - h) \times L_{\text{db}}"
  tooltip="Average Latency = (Hit Rate × Cache Latency) + (Miss Rate × Database Latency). With 95% cache hits (1 ms) and 5% DB reads (40 ms), average latency falls from 40 ms down to 2.95 ms!"
  display
/>

---

## 4. Key Trade-Offs

<TradeOffTable
  left-title="Synchronous HTTP"
  left-tagline="Finish everything before replying"
  right-title="Async Queue (Kafka / SQS)"
  right-tagline="Reply fast, finish heavy work later"
  :rows="[
    {
      label: 'Latency',
      left: 'Slow — waits for emails and media resizing',
      right: 'Fast — returns 201/202 in milliseconds',
      why: 'Offloading slow tasks keeps UI latency under ~200 ms.'
    },
    {
      label: 'Traffic spikes',
      left: 'Burst traffic causes 504 timeouts',
      right: 'Queue buffers bursts until workers catch up',
      why: 'Queues act as shock absorbers for sudden traffic spikes.'
    }
  ]"
/>

<TradeOffTable
  left-title="DB BLOB Storage"
  left-tagline="Save image bytes in SQL"
  right-title="Object Storage (S3) + CDN"
  right-tagline="Save media in S3, URL string in SQL"
  :rows="[
    {
      label: 'Cost & Scale',
      left: 'Expensive SSD, slow DB backups',
      right: 'Cheap, virtually unlimited blob storage',
      why: 'DB storage costs ~10x more per GB than S3 and bloats RAM caches.'
    },
    {
      label: 'Delivery',
      left: 'API wastes CPU streaming media',
      right: 'CDN serves bytes directly from edge PoPs',
      why: 'APIs stay free for JSON logic while CDNs handle media bandwidth.'
    }
  ]"
/>

---

## 5. JavaScript Code & Live Simulator

### 5.1 Interactive Sandbox: End-to-End HLD Request Simulator

Click **Run Code** to trace a **Write Path** (S3 + Primary DB + Cache invalidation + Queue), **Cache-Aside Read Path** (Miss → Replica DB → Warm Cache → Hit!), and **Async Worker Drain**:

<CodePlayground
  title="End-to-End HLD Request Simulator"
  description="Simulates S3 uploads, Primary/Replica DB, Redis Cache-Aside, and Async Queue Workers."
  editor-height="380px"
  :code="[
    'const s3 = new Map(), primaryDB = [], replicaDB = [], cache = new Map(), queue = [];',
    '',
    'function createPost({ userId, text, imageBytes }) {',
    '  let imageUrl = null;',
    '  if (imageBytes) {',
    '    const key = \'posts/\' + userId + \'-\' + (primaryDB.length + 1) + \'.jpg\';',
    '    s3.set(key, imageBytes);',
    '    imageUrl = \'https://cdn.example.com/\' + key;',
    '    log(\'📦 [S3] Uploaded -> \' + imageUrl);',
    '  }',
    '  const post = { id: primaryDB.length + 1, userId, text, imageUrl };',
    '  primaryDB.push(post);',
    '  replicaDB.push({ ...post });',
    '  cache.delete(\'feed:\' + userId);',
    '  queue.push({ event: \'POST_CREATED\', postId: post.id });',
    '  log(\'🏛️ [Primary DB] Saved #\' + post.id + \' | ⚡ Cache cleared | 📬 Queued job\');',
    '  return post;',
    '}',
    '',
    'function getFeed(userId) {',
    '  const key = \'feed:\' + userId;',
    '  if (cache.has(key)) {',
    '    log(\'⚡ [Redis HIT] ~1ms (DB skipped)\');',
    '    return cache.get(key);',
    '  }',
    '  log(\'❄️ [Redis MISS] Reading Replica DB...\');',
    '  const rows = replicaDB.filter((p) => p.userId === userId);',
    '  cache.set(key, rows);',
    '  return rows;',
    '}',
    '',
    'function runWorker() {',
    '  while (queue.length) {',
    '    const job = queue.shift();',
    '    log(\'🔧 [Worker] Processed \' + job.event + \' for post #\' + job.postId);',
    '  }',
    '}',
    '',
    'createPost({ userId: \'u42\', text: \'Hello HLD!\', imageBytes: \'<1.8MB>\' });',
    'log(\'Read 1:\', getFeed(\'u42\'));',
    'log(\'Read 2:\', getFeed(\'u42\'));',
    'runWorker();'
  ].join('\n')"
/>

---

### 5.2 Node.js Implementation (`post-service.mjs`)

Clean ESM orchestration using `@aws-sdk/client-s3`, `pg` (Primary + Read Replica), `redis`, and an async queue helper:

```javascript
// post-service.mjs — Layered HLD in Node.js (ESM)
import express from "express";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { createClient } from "redis";
import { Pool } from "pg";

const app = express();
app.use(express.json());

const s3 = new S3Client({ region: "us-east-1" });
const writeDb = new Pool({ connectionString: process.env.PRIMARY_DB_URL });
const readDb = new Pool({ connectionString: process.env.REPLICA_DB_URL });
const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

// WRITE: S3 media -> Primary DB -> Invalidate cache -> Enqueue background work
app.post("/api/posts", async (req, res) => {
  const { userId, text, imageBuffer } = req.body;
  let imageUrl = null;

  if (imageBuffer) {
    const key = `posts/${userId}-${Date.now()}.jpg`;
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.MEDIA_BUCKET,
        Key: key,
        Body: imageBuffer,
        ContentType: "image/jpeg",
      })
    );
    imageUrl = `https://cdn.example.com/${key}`;
  }

  const { rows } = await writeDb.query(
    `INSERT INTO posts (user_id, content, image_url)
     VALUES ($1, $2, $3) RETURNING id, user_id, content, image_url`,
    [userId, text, imageUrl]
  );

  await redis.del(`timeline:${userId}`);
  await enqueueEvent("POST_CREATED", { postId: rows[0].id, userId });
  res.status(201).json({ success: true, data: rows[0] });
});

// READ: Cache-Aside (Redis -> Read Replica fallback)
app.get("/api/timeline/:userId", async (req, res) => {
  const key = `timeline:${req.params.userId}`;
  const cached = await redis.get(key);
  if (cached) return res.json({ source: "cache", items: JSON.parse(cached) });

  const { rows } = await readDb.query(
    `SELECT id, content, image_url FROM posts
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [req.params.userId]
  );
  await redis.set(key, JSON.stringify(rows), { EX: 60 });
  res.json({ source: "replica-db", items: rows });
});

app.listen(8080);
```

---

## 6. Evolving Safely & Quiz

| Stage      | Traffic          | Recommended Architecture                                                 |
| :--------- | :--------------- | :----------------------------------------------------------------------- |
| **MVP**    | `0 – 10k` users  | Modular monolith + 1 PostgreSQL + S3/CDN                                 |
| **Growth** | `10k – 1M` users | Load Balancer + Clustered stateless APIs + Redis + Read Replicas + Queue |
| **Scale**  | `1M – 100M+`     | Microservices by bottleneck + Sharded DBs + Multi-region GeoDNS/CDN      |

**4 Mistakes to Avoid:** (1) Skipping a CDN for static media; (2) Reading everything from the Primary DB before adding Redis/Replicas; (3) Blocking HTTP requests on slow emails/video jobs instead of using a queue; (4) Storing sessions or files in local API server RAM.

### Test Your Understanding

<Quiz
  quiz-id="01-foundations-hld"
  title="High-Level System Architecture Check"
  :questions="[
    {
      id: 'hld-1',
      question: 'Where should uploaded photos and videos be stored in a scalable backend?',
      options: [
        'In a PostgreSQL BYTEA column',
        'In Object Storage (S3) behind a CDN, with only the URL saved in the DB',
        'In local RAM on each API container',
        'In DNS TXT records'
      ],
      answer: 1,
      explanation: 'Object Storage scales cheaply for media and pairs with CDNs while keeping database rows and backups lean.'
    },
    {
      id: 'hld-2',
      question: 'In Cache-Aside reads, what happens on a Redis cache miss?',
      options: [
        'Return 404 immediately',
        'Query the Database (or Read Replica), cache the result in Redis with a TTL, and return it',
        'Restart the Load Balancer',
        'Send the read to Kafka'
      ],
      answer: 1,
      explanation: 'On a miss, the service reads from the DB and warms Redis with a TTL so subsequent reads hit RAM.'
    },
    {
      id: 'hld-3',
      question: 'Why push slow tasks (emails, video resizing) to a Message Queue?',
      options: [
        'So APIs reply in milliseconds while workers process bursts safely in the background',
        'Because Express cannot return JSON without Kafka',
        'To replace DNS lookups',
        'Because SQL cannot store strings'
      ],
      answer: 0,
      explanation: 'Queues decouple slow jobs from HTTP latency and absorb sudden traffic spikes.'
    },
    {
      id: 'hld-4',
      question: 'Why route read-heavy queries to Read Replicas instead of the Primary DB?',
      options: [
        'Replicas encrypt JSON faster',
        'Offloading 80–95% of reads protects Primary DB write throughput',
        'Primary DBs reject GET requests',
        'Replicas replace Redis'
      ],
      answer: 1,
      explanation: 'Separating reads onto replicas prevents heavy read load from slowing down writes.'
    },
    {
      id: 'hld-5',
      question: 'Stateless API servers let any node handle any request without relying on local memory.',
      type: 'boolean',
      answer: true,
      explanation: 'True — externalizing state to Redis/DB enables seamless horizontal scaling and crash recovery.'
    }
  ]"
/>

### Checklist

- [ ] Draw the 8-layer stack (**Client → DNS / CDN → LB → Stateless APIs → Cache / DB / S3 / Queue**).
- [ ] Trace both the **Write Path** (async offloading) and **Cache-Aside Read Path**.
- [ ] Explain why media lives in **S3** and hot reads live in **Redis** / **Read Replicas**.

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/clustering-fundamentals',
      title: 'Clustering Fundamentals',
      icon: '🧩',
      description: 'How stateless API nodes unite behind load balancers.'
    },
    {
      slug: '01-foundations/practice-simple-blog',
      title: 'Practice: Simple Blog HLD',
      icon: '🧪',
      description: 'Apply DNS, CDN, LB, and DBs to a 1M-reader blog.'
    },
    {
      slug: '03-databases/database-management',
      title: 'Database Management',
      icon: '🗄️',
      description: 'SQL vs NoSQL and read/write scaling.'
    },
    {
      slug: '04-caching/caching',
      title: 'Caching Strategies',
      icon: '⚡',
      description: 'Cache-Aside, Write-Through, and eviction.'
    },
    {
      slug: '05-messaging/README',
      title: 'Messaging & Queues',
      icon: '📬',
      description: 'Kafka, RabbitMQ, and async workers.'
    }
  ]"
/>
