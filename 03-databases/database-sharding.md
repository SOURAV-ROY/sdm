---
title: Database Sharding
related:
  - databases/ann-hnsw-index
  - databases/data-storage-patterns
  - databases/database-management
  - databases/distributed-databases
  - databases/faiss-vector-database
---

# Database Sharding (by User ID)

<DifficultyBadge level="intermediate" />

When an application grows massively (e.g., millions of users), a single database server cannot handle the sheer volume of data and the high number of read/write operations. Even if you upgrade the server to the most expensive hardware available (Vertical Scaling), you will eventually hit a physical limit.

**Database Sharding** is the ultimate horizontal scaling solution for databases. It means taking a massive database and breaking it logically and physically into smaller, more manageable pieces called "shards". Each shard is stored on a completely separate, independent database server machine.

---

## 1. What is Sharding by `user_id`?

Sharding requires a **Shard Key**—a piece of data used as the "routing address" to determine which server to send a specific query to. The most common and effective shard key in multi-tenant applications (like Social Media, SaaS apps, or E-commerce) is the `user_id`.

If you shard by `user_id`, it guarantees that **all data belonging to User A** (their profile, their posts, their settings, their billing info) lives on the exact same database shard machine. This is crucial because it means you don't have to query multiple servers across the network to load a single user's dashboard.

### Common Sharding Strategies:

1. **Range-Based Sharding**: E.g., Users `1 to 1,000,000` go to Shard A, Users `1,000,001 to 2,000,000` go to Shard B. (Can lead to uneven traffic if new users are much more active than old users).
2. **Hash-Based Sharding (Most Popular)**: You run the `user_id` through a mathematical formula (like `user_id % number_of_shards`). The resulting integer dictates which shard they go to. This algorithm evenly distributes users perfectly across all servers regardless of when they signed up.

---

## 2. High-Level Architecture Diagram (Hash Sharding)

Imagine an app with 3 separate database servers (shards). When the API receives a request, the **Shard Router** calculates `user_id % 3` to figure out identically which database has the user's data.

```mermaid
graph TD
    Client["Client / Load Balancer"] --> API["API Server (Node.js)"]

    subgraph "Database Routing Logic"
        API --> Router{"Router:\nWhich Shard?\n(user_id % 3)"}
    end

    subgraph "Database Fleet (Independent Servers)"
        Router -->|Result: 0| Shard0[("DB Shard 0\n(e.g., user_id 3, 6, 9)")]
        Router -->|Result: 1| Shard1[("DB Shard 1\n(e.g., user_id 4, 7, 10)")]
        Router -->|Result: 2| Shard2[("DB Shard 2\n(e.g., user_id 5, 8, 11)")]
    end
```

<ClientOnly>
  <Sharding />
</ClientOnly>

---

## 3. Architectural Code Example

Here is an easy-to-understand Node.js layout demonstrating how Hash-based Sharding actually works in code. The router seamlessly redirects queries based on the user's ID before it even talks to the database.

```javascript
const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
app.use(express.json());

// 1. Establish connections to completely separate database servers (Shards)
// In a real cloud infrastructure, these would be totally different server IP addresses.
const dbShards = [
  mysql.createPool({
    host: "db-shard-0.internal",
    user: "db_user",
    database: "app_data",
  }),
  mysql.createPool({
    host: "db-shard-1.internal",
    user: "db_user",
    database: "app_data",
  }),
  mysql.createPool({
    host: "db-shard-2.internal",
    user: "db_user",
    database: "app_data",
  }),
];

const NUM_SHARDS = dbShards.length; // We have 3 total shards

// 2. The Shard Router Logic (Hash-based)
// This tiny mathematical function determines EXACTLY which database to connect to.
function getDatabaseForUser(userId) {
  // Hash formula: User ID modulo the number of total shards
  // Example: user_id 104 % 3 = 2 (Thus, it routes strictly to Shard 2)
  const shardIndex = userId % NUM_SHARDS;

  console.log(`[Router] User ${userId} is mapped to DB Shard ${shardIndex}`);
  return dbShards[shardIndex];
}

// 3. The API Endpoint Example
app.post("/api/user/profile", async (req, res) => {
  const { userId, bio, hometown } = req.body;

  if (!userId) return res.status(400).send("User ID is required!");

  try {
    // 💥 MAGIC HAPPENS HERE: We grab the specific database connection for this user ID
    const userDB = getDatabaseForUser(userId);

    // Any query we run now goes EXCLUSIVELY to that user's specific server
    await userDB.query(
      `INSERT INTO user_profiles (user_id, bio, hometown) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE bio=?, hometown=?`,
      [userId, bio, hometown, bio, hometown]
    );

    res.status(200).json({
      success: true,
      message: "Profile saved securely to the correct shard!",
    });
  } catch (error) {
    console.error("Database Error:", error);
    res.status(500).send("Internal Server Error");
  }
});

app.listen(8080, () => console.log("Sharded Database API running..."));
```

---

## 4. Pros & Cons of Sharding

### Why It's Amazing (Pros)

1. **Infinite Scaling**: If your 3 shards get completely filled up, you can migrate data and scale out horizontally to 30 or 300 shards. You never max out.
2. **Blast Radius (Fault Tolerance)**: If `DB Shard 0` crashes, ONLY the 33% of users living on that specific shard go offline. Users on `Shard 1` and `Shard 2` can continue using the app completely uninterrupted.
3. **Blazing Speed**: Because the servers hold mathematically less data, their indexes fit easily into the server's RAM, making database searches incredibly fast.

### The Trade-offs (Cons)

1. **No "Cross-Shard" Joins**: You cannot run a SQL `JOIN` command between a user living on Shard 0 and a user living on Shard 2. If you need to combine their data, your Application Server has to make two separate queries across the network and manually stitch them together in Javascript/Python framework.
2. **Celebrity Problem (Hotspots)**: If a highly active celebrity (who happens to live on Shard 1) gets millions of likes in 10 minutes, Shard 1 will burn under extreme load while Shard 0 and 2 are doing nothing. This requires advanced caching layers (Redis) placed in front of the database to absorb the heat.

---

## 🧠 Knowledge Check

<Quiz quiz-id="03-databases-replication-sharding" />
