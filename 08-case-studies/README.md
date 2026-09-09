---
title: README
related:
  - case-studies/01-url-shortener
  - case-studies/02-chat-application
  - case-studies/03-netflix-video-streaming
  - case-studies/04-ecommerce-microservices
  - case-studies/how-to-manage-case-studies
---

# 🎯 System Design Interview — Master Template

<DifficultyBadge level="advanced" />

> Use this framework for every system design interview. Interviewers expect structure.

> [!TIP]
> **New to Case Studies?** Read our [Guidelines on How to Manage & Study Case Studies](./how-to-manage-case-studies.md) first to maximize your learning.

---

## ⏱️ 45-Minute Interview Timeline

```mermaid
gantt
    title System Design Interview Timeline (45 mins)
    dateFormat  mm:ss
    axisFormat  %M:%S

    section Requirements
    Clarify Requirements     :00:00, 5m

    section Scale
    Estimate Scale           :05:00, 5m

    section Architecture
    High-Level Design        :10:00, 5m
    Deep Dive (APIs, DBs)    :15:00, 10m

    section Polish
    Scale & Reliability      :25:00, 10m
    Trade-offs & Edge Cases  :35:00, 10m
```

---

## 📋 Step-by-Step Framework

### Step 1: Clarify Requirements (5 min)

**ALWAYS ask these before drawing anything:**

```
Functional:
  "What are the core features? Can I focus on X, Y, Z?"
  "Do we need auth? Analytics? Admin panel?"

Scale:
  "How many users? Daily active users?"
  "Read-heavy or write-heavy?"
  "Is this global or a single region?"

Constraints:
  "Any tech constraints? Existing infrastructure?"
  "What latency targets matter?"
  "How much data retention? Any compliance requirements?"
```

---

### Step 2: Back-of-Envelope Estimates (5 min)

```
Template:
  DAU (Daily Active Users): ___
  Requests/sec (peak):       DAU × actions_per_day / 86,400
  Storage/day:               requests × data_per_request
  Storage total:             storage/day × retention_days
  Bandwidth:                 requests/sec × data_per_request

Example for Twitter-scale:
  DAU: 200M
  Tweets/day: 500M → ~5,800/sec
  Storage/tweet: 300 bytes
  Storage/day: 500M × 300 = 150 GB/day
  5-year storage: 150 GB × 365 × 5 = ~274 TB
```

---

### Step 3: High-Level Design (5 min)

Draw these 6 boxes first, always:

```mermaid
graph LR
    Client[Client] --> DNS[DNS / CDN]
    DNS --> LB[Load Balancer]
    LB --> App[App Servers]
    App --> Cache[(Cache)]
    App --> DB[(Database)]

    %% Optional Add-ons based on requirements
    App -.-> Auth[Auth Service]
    App -.-> MQ[Message Queue]
    App -.-> S3[(Blob Storage)]
```

### Example: Simple App Server wrapping Cache & DB

```javascript
const express = require("express");
const app = express();
const cache = require("./myCacheLayer"); // e.g., Redis client
const db = require("./myDatabaseLayer"); // e.g., Postgres client

app.get("/api/v1/user/:id", async (req, res) => {
  const userId = req.params.id;

  try {
    // 1. Check Cache first (The Load Balancer routes here)
    const cachedUser = await cache.get(`user:${userId}`);
    if (cachedUser) {
      return res.json(JSON.parse(cachedUser));
    }

    // 2. Cache Miss: Query Database
    const user = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
    if (!user) return res.status(404).send("Not found");

    // 3. Populate Cache for next time
    await cache.setex(`user:${userId}`, 3600, JSON.stringify(user));

    // 4. Return to Client
    res.json(user);
  } catch (error) {
    res.status(500).send("Server Error");
  }
});
```

---

### Step 4: API Design (5 min)

REST Convention:

- `POST   /resource` → create
- `GET    /resource/:id` → read
- `PUT    /resource/:id` → update (full)
- `PATCH  /resource/:id` → update (partial)
- `DELETE /resource/:id` → delete

### Example: URL Shortener API Routes

```javascript
const express = require("express");
const router = express.Router();

// CREATE: POST /api/v1/urls
router.post("/urls", async (req, res) => {
  const { longUrl } = req.body;
  const shortCode = await urlService.shorten(longUrl);
  res.status(201).json({ shortUrl: `http://short.ly/${shortCode}`, longUrl });
});

// READ: GET /api/v1/urls/:shortCode (Actually redirects)
router.get("/urls/:shortCode", async (req, res) => {
  const longUrl = await urlService.resolve(req.params.shortCode);
  res.redirect(302, longUrl);
});

// DELETE: DELETE /api/v1/urls/:shortCode
router.delete("/urls/:shortCode", async (req, res) => {
  // Requires authentication/authorization
  await urlService.delete(req.params.shortCode);
  res.status(204).send(); // 204 No Content
});

module.exports = router;
```

---

### Step 5: Database Design (5 min)

```
Questions to answer:
  1. What data do I need to store?
  2. SQL or NoSQL? Why?
  3. What are the access patterns? (query shapes)
  4. What indexes do I need?
  5. How do I handle relationships?

SQL (PostgreSQL/MySQL):
  - User accounts
  - Transactional data (orders, payments)
  - Complex relational queries

NoSQL:
  - Cassandra: write-heavy, time-series (messages, events)
  - Redis: cache, sessions, leaderboards, geolocation
  - Elasticsearch: full-text search
  - MongoDB: flexible schema, document storage
  - DynamoDB: serverless, managed, key-value
```

---

### Step 6: Scale & Reliability (10 min)

```
Scaling Checklist:
  □ Load balancer in front of app servers
  □ Multiple availability zones
  □ Database replication (read replicas)
  □ Caching layer (Redis)
  □ CDN for static assets
  □ Async processing (message queue)
  □ Rate limiting

Reliability Checklist:
  □ Circuit breakers between services
  □ Retry with exponential backoff
  □ Health checks + auto-restart
  □ Data backups + disaster recovery
  □ Graceful degradation
```

---

### Step 7: Trade-offs (5 min)

**Every design choice has trade-offs. Name yours:**

```
"I chose Cassandra for message storage because of its write throughput,
 but the trade-off is that complex JOIN queries aren't supported."

"I used eventual consistency in the feed service for performance,
 but users might see slightly stale data for a few seconds."

"I'm pre-computing feeds on write (fan-out on write), which uses more storage
 but makes reads instant. For celebrity accounts, I switch to fan-out on read."
```

---

## 🚫 Common Mistakes to Avoid

| Mistake                                | Fix                                |
| -------------------------------------- | ---------------------------------- |
| Jumping to solution without clarifying | Always spend 5 min on requirements |
| Not thinking about scale               | Do back-of-envelope estimates      |
| Single point of failure                | Add redundancy everywhere          |
| Forgetting the cache                   | Most read-heavy systems need Redis |
| Ignoring failure modes                 | "What if the DB goes down?"        |
| Overly complex from the start          | Start simple, scale incrementally  |
| Not discussing trade-offs              | Every choice has costs — say them  |

---

## 💡 Common Patterns to Memorize

```mermaid
graph LR
    subgraph Bottleneck
        Read[High Read Load]
        Write[High Write Load]
        Fan[Fan-out to Many]
        Search[Full-text Search]
        Geo[Geospatial]
    end

    subgraph Solution
        R_Sol[Cache + Read Replicas + CDN]
        W_Sol[Cassandra + Async MQ]
        F_Sol[Kafka + Worker Pool]
        S_Sol[Elasticsearch]
        G_Sol[Geohash + Redis GEO]
    end

    Read --> R_Sol
    Write --> W_Sol
    Fan --> F_Sol
    Search --> S_Sol
    Geo --> G_Sol

    subgraph Advanced Patterns
        RT[Real-time updates] -.-> |WebSocket / SSE| S1
        ID[Distributed ID] -.-> |Snowflake ID| S2
        Fail[Prevent Cascade] -.-> |Circuit Breaker| S3
        Avail[Global Avail] -.-> |Multi-Region + GeoDNS| S4
    end
```

---

## 🏆 Systems to Master (Priority Order)

### Beginner

1. [URL Shortener](./01-url-shortener.md) ← Start here
2. Pastebin
3. Rate Limiter

### Intermediate

4. Twitter/Instagram feed
5. [WhatsApp/Chat Application](./02-chat-application.md)
6. File storage (Dropbox/Google Drive)

### Advanced

7. Uber/ride-sharing
8. [Netflix/Video Streaming](./03-netflix-video-streaming.md)
9. [E-Commerce Platform (Microservices)](./04-ecommerce-microservices.md) ← Full system design
10. Search autocomplete
11. Distributed key-value store (like DynamoDB)
12. Web crawler
13. Ad click aggregation

---

## 📊 Case Study Quick Reference

| Case Study                                                  | Difficulty      | Category                  | Key Patterns                         |
| ----------------------------------------------------------- | --------------- | ------------------------- | ------------------------------------ |
| [URL Shortener](./01-url-shortener.md)                      | 🟢 Beginner     | Read-Heavy                | Base62, Redis Cache, ID Generator    |
| [Chat Application](./02-chat-application.md)                | 🟡 Intermediate | Real-Time                 | WebSocket, Kafka, Cassandra, Fan-out |
| [Video Streaming](./03-netflix-video-streaming.md)          | 🔴 Advanced     | Bandwidth-Intensive       | CDN, HLS/DASH, DAG Transcoding       |
| [E-Commerce Microservices](./04-ecommerce-microservices.md) | 🔴 Advanced     | Write-Heavy, Event-Driven | Saga, Circuit Breaker, DDD, Kafka    |
