---
title: Database Sharding
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/distributed-databases
  - databases/faiss-vector-database
---

<script setup>
const shardingPlaygroundCode = `// Interactive User ID Shard Router & Resharding Simulator
// Click "Run" to compare Modulo Routing vs. Virtual Bucket Routing!

function fnv1aHash(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0; // unsigned 32-bit integer
}

// Strategy 1: Direct Modulo (hash(userId) % shardCount)
function routeModulo(userId, shardCount) {
  return fnv1aHash(String(userId)) % shardCount;
}

// Strategy 2: Logical Virtual Buckets -> Physical Shards
const TOTAL_BUCKETS = 12;
const bucketMap3 = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]; // 4 buckets each
const bucketMap4 = [0, 0, 0, 3, 1, 1, 1, 3, 2, 2, 2, 3]; // Move 1 bucket from each shard to Shard 3

function routeVirtualBucket(userId, bucketMap) {
  const bucket = fnv1aHash(String(userId)) % TOTAL_BUCKETS;
  return bucketMap[bucket];
}

// 1. Simulate 1,200 users across 3 shards
const counts = [0, 0, 0];
for (let id = 1; id <= 1200; id++) {
  const shard = routeModulo("user_" + id, 3);
  counts[shard]++;
}
log("=== Distribution of 1,200 Users (3 Shards) ===");
log("Shard 0:", counts[0], "| Shard 1:", counts[1], "| Shard 2:", counts[2]);

// 2. Trace specific user IDs
log("\\n=== Sample User Routing ===");
["user_101", "user_204", "user_999", "alice_uuid_8f3a"].forEach((uid) => {
  log(uid, "-> Shard", routeModulo(uid, 3));
});

// 3. Compare Resharding Impact (3 Shards -> 4 Shards)
let moduloMoved = 0;
let virtualMoved = 0;
for (let id = 1; id <= 1200; id++) {
  const uid = "user_" + id;
  if (routeModulo(uid, 3) !== routeModulo(uid, 4)) moduloMoved++;
  if (routeVirtualBucket(uid, bucketMap3) !== routeVirtualBucket(uid, bucketMap4)) {
    virtualMoved++;
  }
}

log("\\n=== Scaling from 3 -> 4 Shards (1,200 Users) ===");
log("Direct Modulo moved:", moduloMoved, "(" + ((moduloMoved / 1200) * 100).toFixed(1) + "%)");
log("Virtual Buckets moved:", virtualMoved, "(" + ((virtualMoved / 1200) * 100).toFixed(1) + "%)");`;
</script>

# Database Sharding (by User ID)

<DifficultyBadge level="intermediate" />

When an application grows to millions of users and billions of rows, a single database server eventually runs out of **CPU, RAM, disk IOPS, and network connections**. Buying a bigger server (**vertical scaling**) hits hard hardware and cost ceilings, and adding **read replicas** only scales reads — every write still has to land on one primary machine.

**Database Sharding** solves this by splitting one massive logical database horizontally across multiple independent database servers called **shards**. Each shard holds a distinct subset of the rows (for example, one-third of your users), multiplying both **write throughput** and **storage capacity** as you add machines.

::: tip TL;DR — Why Shard by `user_id`?
In user-centric apps (social networks, SaaS, e-commerce, messaging), sharding by `user_id` gives you **data locality**: a user's profile, posts, orders, and preferences all live on the **same physical shard**. Every user dashboard request hits **one database server** instead of fanning out across the cluster.
:::

---

## 1. Core Mental Model: Sharding vs. Partitioning vs. Replication

Learners often mix up three related database scaling terms. Think of a giant library:

| Technique              | Analogy                                                           | What It Scales                          | Number of Machines               |
| ---------------------- | ----------------------------------------------------------------- | --------------------------------------- | -------------------------------- |
| **Replication**        | Photocopying the entire book onto 3 desks                         | **Read throughput** & High Availability | Multiple (full copies)           |
| **Table Partitioning** | Splitting one thick book into folders inside the **same** cabinet | Query pruning & index maintenance       | **Single** database server       |
| **Database Sharding**  | Splitting chapters across 3 separate cabinets in different rooms  | **Write throughput**, RAM, & Storage    | **Multiple** independent servers |

### What Is a Shard Key (`user_id`)?

Every shard architecture needs a **Shard Key** — a column whose value acts as a deterministic routing address telling the application which server owns a row.

When you choose `user_id` as the shard key:

1. **Co-location (Data Locality):** Every table keyed by `user_id` (`users`, `profiles`, `orders`, `notifications`) routes to the same shard.
2. **Single-Shard Reads & Writes:** Loading a user's profile + recent orders requires **zero cross-network joins**.
3. **Local ACID Transactions:** Updating a user's wallet balance and inserting an order record happen inside one database transaction on one shard — no slow Two-Phase Commit (2PC) needed.

---

## 2. Sharding Strategies for `user_id`

Choosing `user_id` answers _what_ you shard on. Next, you must choose _how_ `user_id` maps to a shard server.

### 1. Range-Based Sharding

Users are split by contiguous ID intervals: `1–1,000,000` on Shard 0, `1,000,001–2,000,000` on Shard 1, and so on.

- **Strength:** Easy to reason about and great for range scans (`WHERE user_id BETWEEN 100 AND 500`).
- **Trap:** Newly registered users are usually the most active. If IDs increase monotonically, **all new signups hammer the newest shard** while older shards sit mostly idle (a write hotspot).

### 2. Hash-Based Sharding (`hash(user_id) % N`)

You run `user_id` through a fast, uniform hash function (such as FNV-1a, MurmurHash, or CRC32) and take modulo `N` (the number of shards).

- **Strength:** Spreads active users evenly across every shard, eliminating sequential signup hotspots. Works equally well for integer IDs and string UUIDs.
- **Trap:** Changing `N` (for example, scaling from 3 to 4 shards) changes `hash(user_id) % N` for almost every user (~75% of keys must migrate!).

### 3. Virtual Shards / Consistent Hashing (Production Favorite)

Instead of mapping `user_id` straight to a physical server, you map `user_id` to a large fixed pool of **logical virtual shards** (say `1,024` buckets), and keep a lightweight routing map assigning buckets to physical servers (or place servers on a **consistent hash ring**).

- **Strength:** Adding a 4th server only requires reassigning ~25% of buckets (`1 / N`) instead of ~75%, and you can migrate one bucket at a time with near-zero downtime.

### 4. Directory / Lookup-Table Sharding

A fast lookup service (e.g., Redis + a small config database) explicitly stores `user_id -> shard_id`.

- **Strength:** Maximum flexibility — you can pin EU users to Frankfurt shards (GDPR compliance) or isolate a high-traffic VIP tenant onto a dedicated shard without changing any hash math.
- **Trap:** Every query depends on the lookup service, so it must be heavily cached and highly available.

<TradeOffTable
  left-title="Hash Modulo (hash % N)"
  left-tagline="Simple stateless routing"
  right-title="Virtual Shards / Directory"
  right-tagline="Production-grade elasticity"
  :rows="[
    { label: 'Traffic Distribution', left: 'Even across all shards', right: 'Even + controllable per bucket/region', why: 'Both avoid sequential ID hotspots, while virtual shards and lookup directories also let operators rebalance uneven load manually.' },
    { label: 'Routing Overhead', left: 'Zero network hops (pure math)', right: 'In-memory map or cached lookup', why: 'Modulo is computed locally in nanoseconds; virtual bucket maps are tiny (~KB) and cached in app memory.' },
    { label: 'Adding a New Shard', left: 'Moves ~(N-1)/N of all rows', right: 'Moves only ~1/N of rows', why: 'Changing the divisor N reshuffles almost every modulo result, whereas virtual buckets only reassign a small slice.' },
    { label: 'Data Residency (EU/US)', left: 'Not supported natively', right: 'Supported natively via mapping', why: 'A lookup table or region-tagged bucket map can guarantee European users stay on EU database hosts.' }
  ]"
/>

---

## 3. Architecture & Request Flow Diagrams

### High-Level Hash Sharding Architecture

When the API receives a request carrying `user_id`, the **Shard Router** computes `hash(user_id) % 3` in memory and sends the SQL query **only** to the owning shard.

```mermaid
graph TD
    Client["Client (Web / Mobile)"] --> LB["Load Balancer"]
    LB --> API["API Server (Node.js)"]

    subgraph Routing ["Stateless Shard Router"]
        API --> Router{"Compute Shard:<br/>fnv1a(user_id) % 3"}
    end

    subgraph Fleet ["Independent Shard Fleet"]
        Router -->|"Result: 0"| S0[("Shard 0 Primary<br/>users: 3, 6, 9...")]
        Router -->|"Result: 1"| S1[("Shard 1 Primary<br/>users: 1, 4, 7...")]
        Router -->|"Result: 2"| S2[("Shard 2 Primary<br/>users: 2, 5, 8...")]

        S0 -.->|"Async Replication"| S0R[("Shard 0 Replica")]
        S1 -.->|"Async Replication"| S1R[("Shard 1 Replica")]
        S2 -.->|"Async Replication"| S2R[("Shard 2 Replica")]
    end
```

### Single-Shard Fast Path vs. Cross-Shard Scatter-Gather

This sequence diagram shows why **querying by `user_id` is fast** (`O(1)` shard hop) while **querying without `user_id`** (e.g., searching by email when email isn't indexed in a global lookup) forces an expensive **scatter-gather** across every shard.

```mermaid
sequenceDiagram
    autonumber
    participant U as Client
    participant A as API + Shard Router
    participant S0 as DB Shard 0
    participant S1 as DB Shard 1
    participant S2 as DB Shard 2

    Note over U,S2: Fast Path: Request includes shard key (user_id = 104)
    U->>A: GET /api/users/104/dashboard
    A->>A: fnv1a("104") % 3 = Shard 2
    A->>S2: SELECT profile + recent orders WHERE user_id = 104
    S2-->>A: User 104 rows (single shard, local join)
    A-->>U: 200 OK (low latency)

    Note over U,S2: Slow Path: No user_id (Scatter-Gather across ALL shards)
    U->>A: GET /api/admin/users?email=alex@example.com
    par Fan-out to every shard
        A->>S0: SELECT * FROM users WHERE email = ?
        A->>S1: SELECT * FROM users WHERE email = ?
        A->>S2: SELECT * FROM users WHERE email = ?
    end
    S0-->>A: []
    S1-->>A: [Alex row]
    S2-->>A: []
    A->>A: Merge results in app memory
    A-->>U: 200 OK (tail latency = slowest shard)
```

### Why Virtual Buckets Beat Direct Modulo During Scaling

```mermaid
flowchart LR
    subgraph DirectModulo ["Direct Modulo: N=3 -> N=4"]
        DM1["user_104 -> 104 % 3 = Shard 2"] --> DM2["104 % 4 = Shard 0 (MOVED!)"]
        DM3["~75% of all users must move"]
    end

    subgraph VirtualBuckets ["Virtual Buckets: 12 Buckets -> 4 Shards"]
        VB1["user_104 -> Bucket 8"] --> VB2["Before: Bucket 8 -> Shard 2<br/>After: Bucket 8 stays on Shard 2"]
        VB3["Only ~25% (3 of 12 buckets) move to Shard 3"]
    end
```

### Interactive Sharding & Rebalancing Simulator

Try adding and removing shards below, then route different keys (like `user_101`, `user_204`, `user_999`) to see how logical slots rebalance across the cluster in real time.

<ClientOnly>
  <Sharding />
</ClientOnly>

---

## 4. JavaScript / Node.js Implementation Examples

### A. Production-Style Node.js Shard Router (`express` + `mysql2`)

Notice three critical details in real-world JavaScript sharding:

1. **Hash strings and numbers consistently** with an unsigned 32-bit hash (`fnv1aHash`) — raw `userId % N` breaks on UUIDs (`"a91c-..."`) and can return negative numbers in JS if a signed bitwise hash isn't forced unsigned with `>>> 0`.
2. **Co-located local transactions**: Checkout (`POST /api/users/:userId/orders`) inserts the order and deducts credits inside one transaction on the **same shard**.
3. **Explicit scatter-gather helper**: Useful for internal admin tools, never for high-QPS user endpoints.

```javascript
import express from "express";
import mysql from "mysql2/promise";

const app = express();
app.use(express.json());

// 1. Independent connection pools — one per physical database shard
const shardPools = [
  mysql.createPool({
    host: "db-shard-0.internal",
    user: "app_user",
    password: process.env.DB_PASSWORD,
    database: "app_shard_0",
    connectionLimit: 20,
  }),
  mysql.createPool({
    host: "db-shard-1.internal",
    user: "app_user",
    password: process.env.DB_PASSWORD,
    database: "app_shard_1",
    connectionLimit: 20,
  }),
  mysql.createPool({
    host: "db-shard-2.internal",
    user: "app_user",
    password: process.env.DB_PASSWORD,
    database: "app_shard_2",
    connectionLimit: 20,
  }),
];

/**
 * FNV-1a 32-bit hash -> works uniformly for integer IDs AND UUID strings.
 * Using `>>> 0` guarantees a non-negative integer for modulo arithmetic.
 */
function fnv1aHash(value) {
  const str = String(value);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic Shard Router:
 * Always routes a given userId to the exact same shard pool.
 */
export function getShardForUser(userId) {
  if (userId === undefined || userId === null || userId === "") {
    throw new Error("Shard key 'userId' is required");
  }
  const shardIndex = fnv1aHash(userId) % shardPools.length;
  return { shardIndex, pool: shardPools[shardIndex] };
}

// 2. Single-Shard Write + Local ACID Transaction
// Because both user_wallets and orders are sharded by user_id,
// we get full ACID guarantees with ZERO distributed 2PC overhead.
app.post("/api/users/:userId/orders", async (req, res) => {
  const { userId } = req.params;
  const { orderId, itemSku, amountCents } = req.body;

  const { shardIndex, pool } = getShardForUser(userId);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [walletResult] = await conn.query(
      `UPDATE user_wallets
       SET balance_cents = balance_cents - ?
       WHERE user_id = ? AND balance_cents >= ?`,
      [amountCents, userId, amountCents]
    );

    if (walletResult.affectedRows === 0) {
      await conn.rollback();
      return res.status(409).json({ error: "Insufficient balance" });
    }

    await conn.query(
      `INSERT INTO orders (order_id, user_id, item_sku, amount_cents)
       VALUES (?, ?, ?, ?)`,
      [orderId, userId, itemSku, amountCents]
    );

    await conn.commit();
    res.status(201).json({ success: true, shardIndex, orderId });
  } catch (err) {
    await conn.rollback();
    console.error(`[Shard ${shardIndex}] Order failed:`, err);
    res.status(500).json({ error: "Internal Server Error" });
  } finally {
    conn.release();
  }
});

// 3. Single-Shard Read (Dashboard: Profile + Recent Orders in 1 shard)
app.get("/api/users/:userId/dashboard", async (req, res) => {
  const { userId } = req.params;
  const { shardIndex, pool } = getShardForUser(userId);

  try {
    const [[profile]] = await pool.query(
      `SELECT user_id, display_name, bio FROM user_profiles WHERE user_id = ?`,
      [userId]
    );

    const [recentOrders] = await pool.query(
      `SELECT order_id, item_sku, amount_cents, created_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`,
      [userId]
    );

    res.json({ shardIndex, profile: profile || null, recentOrders });
  } catch (err) {
    console.error(`[Shard ${shardIndex}] Dashboard read failed:`, err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// 4. Scatter-Gather Helper (Use ONLY for low-QPS admin/analytics queries!)
app.get("/api/admin/users/by-email", async (req, res) => {
  const { email } = req.query;
  if (!email) return res.status(400).json({ error: "email is required" });

  try {
    const results = await Promise.all(
      shardPools.map(async (pool, shardIndex) => {
        const [rows] = await pool.query(
          `SELECT user_id, email FROM user_profiles WHERE email = ? LIMIT 1`,
          [email]
        );
        return rows.map((row) => ({ ...row, shardIndex }));
      })
    );

    const match = results.flat()[0] || null;
    if (!match) return res.status(404).json({ error: "User not found" });
    res.json(match);
  } catch (err) {
    console.error("Scatter-gather failed:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.listen(8080, () => {
  console.log(`Sharded API listening on :8080 (${shardPools.length} shards)`);
});
```

### B. Try It Live in Your Browser: Routing & Resharding Playground

Run this interactive JavaScript simulation directly below to see how `user_id`s distribute across 3 shards and why **virtual buckets** move ~3x fewer users than **direct modulo** when scaling to 4 shards.

<CodePlayground
  title="User ID Shard Router & Resharding Simulator"
  description="Test FNV-1a distribution across 1,200 users and compare Direct Modulo vs. Virtual Bucket migration when adding a 4th shard."
  :code="shardingPlaygroundCode"
  editorHeight="320px"
/>

---

## 5. Real-World Use Cases of Sharding by `user_id`

Where does `user_id` sharding shine in production? Whenever **95%+ of application requests operate inside one user's or one tenant's boundary**.

<div class="concept-grid">

<ConceptCard title="Social Media & Creator Profiles" icon="📱" difficulty="intermediate" :tags="['instagram', 'x', 'feeds']">
User profiles, bios, drafts, bookmarks, and DMs are sharded by <code>user_id</code>. Opening your profile or posting an update hits a single shard. Celebrity followers (hotspots) are absorbed by a Redis cache + async fan-out queues.
</ConceptCard>

<ConceptCard title="E-Commerce & Digital Wallets" icon="🛒" difficulty="intermediate" :tags="['orders', 'ledger', 'acid']">
A shopper's cart, saved addresses, order history, and wallet balance share the <code>user_id</code> shard key. Checkout deducts balance and creates the order in one local ACID transaction without distributed locking.
</ConceptCard>

<ConceptCard title="Multi-Tenant SaaS & Workspaces" icon="🏢" difficulty="advanced" :tags="['slack', 'notion', 'gdpr']">
Sharding by <code>tenant_id</code> / <code>user_id</code> isolates noisy neighbors, lets you restore a single customer backup without affecting others, and pins EU customer shards inside EU data centers for GDPR compliance.
</ConceptCard>

<ConceptCard title="Messaging & Email Inboxes" icon="💬" difficulty="intermediate" :tags="['whatsapp', 'gmail', 'low-latency']">
Each user's mailbox threads, read/unread flags, and search index live on their assigned shard, delivering predictable single-digit millisecond inbox loads even at billions of messages.
</ConceptCard>

</div>

::: warning When NOT to Shard Yet
Sharding adds permanent operational complexity (cross-shard queries, schema migrations across `N` hosts, resharding). Before sharding a database, exhaust simpler wins first:

1. **Optimize slow queries & add proper composite indexes.**
2. **Add a caching layer (Redis / Memcached)** for hot reads.
3. **Add read replicas** if your bottleneck is read QPS rather than writes or disk capacity.
4. **Use single-server table partitioning** (e.g., Postgres range partitioning by month) if data management is the only pain point.
   :::

---

## 6. Benefits, Trade-Offs & Production Challenges

### Key Benefits

1. **Near-Linear Write & Storage Scaling:** 10 shards deliver roughly 10x the write IOPS and storage capacity of a single node.
2. **Smaller B-Tree Indexes Fit in RAM:** Keeping each shard under a few hundred GB lets hot indexes stay memory-resident, keeping `p99` query latency flat as total data grows.
3. **Fault Isolation (Smaller Blast Radius):** If Shard 2 goes down for hardware maintenance or crashes, the other `N - 1` shards keep serving traffic normally.

### Common Pitfalls & How Teams Solve Them

| Challenge                             | Why It Happens                                                          | Proven Production Solution                                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No Cross-Shard SQL `JOIN`s**        | Data for User A (Shard 0) and User B (Shard 2) live on separate servers | Denormalize read views, fetch by IDs in app code, or sync to an analytics warehouse (ClickHouse/BigQuery) for global reports                               |
| **Lookup by Non-Shard Key (`email`)** | Router only knows `user_id`, not `email`                                | Maintain a small global lookup table (`email -> user_id`) in Redis/SQL, or use an auth service that returns `user_id` inside the JWT                       |
| **Celebrity / Hotspot Shard**         | One viral account gets 100x normal traffic, saturating its single shard | Place Redis read-through caching in front of hot profiles; buffer likes/views in Kafka/Redis and batch-flush to DB                                         |
| **`AUTO_INCREMENT` ID Collisions**    | Shard 0 and Shard 1 both generate `order_id = 1001`                     | Generate globally unique IDs in app/ID service using **Snowflake IDs** (64-bit time-ordered) or **UUIDv7**                                                 |
| **Resharding Without Downtime**       | Moving terabytes of rows while users are actively writing               | Route via **virtual buckets** (e.g., Vitess / Citus), dual-write or stream CDC (Debezium) to the new shard, verify checksums, then flip the bucket pointer |

---

## 🧠 Knowledge Check

<Quiz quiz-id="03-databases-replication-sharding" />
