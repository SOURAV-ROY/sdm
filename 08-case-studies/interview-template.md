# 🎯 System Design Interview — Master Template

> Use this framework for every system design interview. Interviewers expect structure.

---

## ⏱️ 45-Minute Interview Timeline

```
0-5 min:   Clarify Requirements
5-10 min:  Estimate Scale
10-15 min: High-Level Design (draw the boxes)
15-25 min: Deep Dive (APIs, DB schema, algorithms)
25-35 min: Scale & Reliability
35-45 min: Trade-offs & Edge Cases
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
```
[Client] → [DNS/CDN] → [Load Balancer] → [App Servers] → [Cache] → [DB]
```

Then add:
- Auth service
- Message queues
- Storage (S3 for media)
- Search (Elasticsearch)

---

### Step 4: API Design (5 min)

```
REST Convention:
  POST   /resource        → create
  GET    /resource/:id    → read
  PUT    /resource/:id    → update (full)
  PATCH  /resource/:id    → update (partial)
  DELETE /resource/:id    → delete

Example for URL shortener:
  POST   /api/v1/urls              → { longUrl } → { shortCode }
  GET    /api/v1/urls/:shortCode   → 302 redirect
  DELETE /api/v1/urls/:shortCode   → delete URL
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

| Mistake | Fix |
|---|---|
| Jumping to solution without clarifying | Always spend 5 min on requirements |
| Not thinking about scale | Do back-of-envelope estimates |
| Single point of failure | Add redundancy everywhere |
| Forgetting the cache | Most read-heavy systems need Redis |
| Ignoring failure modes | "What if the DB goes down?" |
| Overly complex from the start | Start simple, scale incrementally |
| Not discussing trade-offs | Every choice has costs — say them |

---

## 💡 Common Patterns to Memorize

```
High read load?        → Cache (Redis) + Read Replicas + CDN
High write load?       → Cassandra + Message Queue + Async processing
Fan-out to many?       → Kafka + Worker Pool
Geospatial queries?    → Geohash + Redis GEO
Full-text search?      → Elasticsearch
Real-time updates?     → WebSocket or SSE
Distributed ID gen?    → Snowflake ID
Prevent cascade fail?  → Circuit Breaker
Global availability?   → Multi-region + GeoDNS
Exactly-once delivery? → Idempotency keys
```

---

## 🏆 Systems to Master (Priority Order)

```
Beginner:
  1. URL Shortener ← Start here
  2. Pastebin
  3. Rate Limiter

Intermediate:
  4. Twitter/Instagram feed
  5. WhatsApp/Chat
  6. File storage (Dropbox/Google Drive)

Advanced:
  7. Uber/ride-sharing
  8. Netflix/video streaming
  9. Search autocomplete
  10. Distributed key-value store (like DynamoDB)
  11. Web crawler
  12. Ad click aggregation
```
