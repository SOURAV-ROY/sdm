# 🗄️ Level 3 — Databases

> The right database choice can make or break your system.

---

## 3.1 SQL vs NoSQL

```
SQL (Relational)                    NoSQL (Non-Relational)
─────────────────                   ──────────────────────
Tables with rows/columns            Documents, Key-Value, Graph, Column
Fixed schema                        Flexible/dynamic schema
ACID transactions                   BASE (Basically Available, Soft state)
Great for complex queries           Great for scale & flexibility
Examples: MySQL, PostgreSQL         Examples: MongoDB, Cassandra, Redis
```

### When to Use SQL

- Financial transactions (orders, payments)
- User accounts and auth
- Reporting and analytics with JOINs
- Data with clear relationships

### When to Use NoSQL

- User-generated content (tweets, posts)
- Product catalogs with varying attributes
- Real-time leaderboards (Redis)
- High-write workloads (Cassandra)
- Recommendation graphs (Neo4j)

---

## 3.2 Database Replication

Replication = copies of the same data on multiple servers.

### Primary-Replica (Master-Slave) Replication

```
          WRITES
            │
            ▼
      [Primary DB] ──── synchronous/async replication ────►
            │                                          [Replica 1]
            │                                          [Replica 2]
            │                                          [Replica 3]
          READS ─────────────────────────────────────────────►
                                                       (all replicas handle reads)
```

**Benefits:**
- Read scalability (distribute reads)
- High availability (replica takes over if primary fails)
- Data backup

**Problem:** If primary fails, a replica must be promoted. Some data may be lost (replication lag).

### Multi-Primary Replication

```
[Primary 1] ◄──────────────► [Primary 2]
     │     both accept writes      │
     ▼                             ▼
[Replicas]                    [Replicas]
```

**Problem:** Write conflicts (same record updated simultaneously on both primaries).

---

## 3.3 Database Sharding (Partitioning)

When a single database can't handle the data — split it horizontally.

```
WITHOUT SHARDING:
[All Users A-Z] ──► [Single DB] ← overwhelmed!

WITH SHARDING:
[Users A-H] ──► [Shard 1 DB]
[Users I-P] ──► [Shard 2 DB]
[Users Q-Z] ──► [Shard 3 DB]
```

### Sharding Strategies

| Strategy | How | Pros | Cons |
|---|---|---|---|
| **Range-based** | Shard by value range (A-H, I-P…) | Simple | Hotspots |
| **Hash-based** | `shard = hash(user_id) % N` | Even distribution | Resharding is painful |
| **Directory-based** | Lookup table maps key → shard | Flexible | Extra lookup hop |
| **Geo-based** | By region/country | Data locality laws | Uneven distribution |

### The Resharding Problem

```
Before: 3 shards, hash(id) % 3
After:  4 shards, hash(id) % 4

→ Most keys map to different shards! Massive data migration needed.

Solution: Consistent Hashing
  - Place shards on a virtual ring
  - Only ~1/N keys need to move when adding a shard
```

---

## 3.4 Indexes

Indexes speed up reads at the cost of write performance and storage.

```
WITHOUT INDEX:
SELECT * FROM users WHERE email = 'bob@example.com'
→ Full table scan: O(N) ← reads every row!

WITH INDEX on email:
→ B-tree lookup: O(log N) ← jumps directly to result
```

### Types of Indexes

```
B-Tree Index:      Great for range queries (age > 25 AND age < 35)
Hash Index:        Great for exact lookups (id = 12345)
Full-Text Index:   Great for text search (LIKE '%keyword%')
Composite Index:   Index on multiple columns (first_name, last_name)
```

---

## 3.5 ACID vs BASE

```
ACID (SQL):
  Atomicity    — All or nothing (transaction)
  Consistency  — DB always in valid state
  Isolation    — Concurrent transactions don't interfere
  Durability   — Committed data survives crashes

BASE (NoSQL):
  Basically Available   — System always responds
  Soft State            — State may change without input (replication)
  Eventual Consistency  — Will be consistent eventually
```

---

## 3.6 Choosing the Right Database

```
                         ┌─ Need ACID transactions? ──► PostgreSQL / MySQL
                         │
Is your data relational? ─┤
                         │
                         └─ No strict transactions? ──► MongoDB / DynamoDB

Is your data a graph? ──────────────────────────────► Neo4j

Need time-series? ──────────────────────────────────► InfluxDB / TimescaleDB

Need full-text search? ─────────────────────────────► Elasticsearch

Need caching / sessions? ───────────────────────────► Redis

Need wide-column writes? ───────────────────────────► Cassandra / HBase
```

---

## ✅ Checklist Before Moving On

- [ ] I know when to pick SQL vs NoSQL
- [ ] I can explain primary-replica replication
- [ ] I understand sharding and consistent hashing
- [ ] I know what ACID means

---

➡️ **Next:** [Level 4 — Caching](../04-caching/README.md)
