# 📈 Level 2 — Scalability

> Learn how to design systems that grow from 100 users to 100 million.

---

## 2.1 Vertical vs Horizontal Scaling

```
VERTICAL SCALING (Scale Up)
Before:  [Server: 4 CPU, 8GB RAM]
After:   [Server: 32 CPU, 256GB RAM] ← Bigger machine, single point of failure

HORIZONTAL SCALING (Scale Out)
Before:  [Server 1]
After:   [Server 1] [Server 2] [Server 3] [Server 4] ← More machines, distributed
```

| | Vertical | Horizontal |
|---|---|---|
| **Cost** | Expensive hardware | Commodity servers |
| **Limit** | Hardware ceiling | Nearly unlimited |
| **Fault Tolerance** | Single point of failure | Redundant |
| **Complexity** | Simple | Requires coordination |

---

## 2.2 CAP Theorem

> A distributed system can only guarantee **2 out of 3** properties simultaneously.

```
          Consistency
              /\
             /  \
            /    \
           /  ??  \
          /________\
   Availability    Partition Tolerance
```

| System Type | Guarantees | Examples |
|---|---|---|
| **CP** (Consistent + Partition Tolerant) | Always returns correct data, may be unavailable | HBase, Zookeeper, MongoDB |
| **AP** (Available + Partition Tolerant) | Always responds, may return stale data | Cassandra, CouchDB, DynamoDB |
| **CA** (Consistent + Available) | Works on single node only (no partitions!) | Traditional RDBMS (MySQL, Postgres) |

### Real-World Example

```
Banking System (needs CP):
  User asks: "What's my balance?"
  System: Returns error if network split → better than returning wrong amount ✓

Social Media Feed (needs AP):
  User asks: "Show my feed"
  System: Returns slightly stale data → better than showing nothing ✓
```

---

## 2.3 Consistency Models

```
STRONG CONSISTENCY
  Write ──► [All nodes updated] ──► Read returns latest value
  Example: Bank transfers

EVENTUAL CONSISTENCY
  Write ──► [Primary updated] ──► Propagates to replicas over time
  Read may return stale data temporarily
  Example: DNS propagation, Social media likes

CAUSAL CONSISTENCY
  Causally related events are seen in order by all
  Example: Comment replies must appear after the comment
```

---

## 2.4 How to Scale: Step by Step

### Stage 1: Single Server (0 → 1K users)
```
[Users] ──► [Single Server (App + DB)]
```

### Stage 2: Separate DB (1K → 10K users)
```
[Users] ──► [App Server] ──► [Database Server]
```

### Stage 3: Add Cache (10K → 100K users)
```
[Users] ──► [App Server] ──► [Cache (Redis)]
                           └──► [Database] (cache miss only)
```

### Stage 4: Load Balancer + Multiple App Servers (100K → 1M users)
```
[Users] ──► [Load Balancer]
                 ├──► [App Server 1]
                 ├──► [App Server 2] ──► [Cache Cluster]
                 └──► [App Server 3]          └──► [DB Primary]
                                                    └──► [DB Replica 1]
                                                    └──► [DB Replica 2]
```

### Stage 5: Multi-Region (1M → 100M users)
```
        ┌──────────────── Global DNS (GeoDNS) ─────────────────┐
        │                                                        │
        ▼                                                        ▼
[US-East Region]                                        [EU-West Region]
  Load Balancer                                           Load Balancer
  App Servers                                             App Servers
  Cache                                                   Cache
  DB Primary ◄──────── Async Replication ────────────► DB Primary
```

---

## 2.5 Rate Limiting

Protects your system from being overwhelmed by too many requests.

```
[Client] ──► [Rate Limiter] ──► [API Server]
               │
               ├── Token Bucket: allows bursts
               ├── Leaky Bucket: smooth output rate
               ├── Fixed Window: 100 req/min
               └── Sliding Window: more precise

Response when limit exceeded:
  HTTP 429 Too Many Requests
  Retry-After: 60 (seconds)
```

---

## ✅ Checklist Before Moving On

- [ ] I can explain CAP theorem with a real-world example
- [ ] I know when to scale vertically vs horizontally
- [ ] I understand eventual vs strong consistency
- [ ] I can draw the 5-stage scaling journey

---

➡️ **Next:** [Level 3 — Databases](../03-databases/README.md)
