---
title: Data Storage Patterns
related:
  - databases/ann-hnsw-index
  - databases/database-management
  - databases/database-sharding
  - databases/distributed-databases
  - databases/faiss-vector-database
---

# 🗃️ Data Storage Patterns in System Design

<DifficultyBadge level="intermediate" />

> How you store data is as critical as how you process it. The right storage pattern determines your system's scalability, reliability, and performance.

---

## Overview

```mermaid
mindmap
  root((Data Storage Patterns))
    SQL Patterns
      Normalization
      Denormalization
      Partitioning
    NoSQL Patterns
      Document Store
      Key-Value Store
      Wide Column
      Graph DB
    Architectural Patterns
      CQRS
      Event Sourcing
      Data Lake
      Data Warehouse
    Replication Patterns
      Primary-Replica
      Multi-Primary
      Quorum Writes
    Caching Patterns
      Cache-Aside
      Write-Through
      Write-Behind
```

---

## 1. 📦 Normalization vs Denormalization

### Normalization — Eliminate Redundancy

Organize data to reduce duplication. Data is split into multiple related tables.

```mermaid
erDiagram
    USERS {
        int user_id PK
        string name
        string email
    }
    ORDERS {
        int order_id PK
        int user_id FK
        date created_at
    }
    ORDER_ITEMS {
        int item_id PK
        int order_id FK
        int product_id FK
        int quantity
    }
    PRODUCTS {
        int product_id PK
        string name
        float price
    }

    USERS ||--o{ ORDERS : "places"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    PRODUCTS ||--o{ ORDER_ITEMS : "included in"
```

**✅ When to Use:** Write-heavy systems, financial applications, when data integrity is critical.

```sql
-- Normalized Query: Join required
SELECT u.name, p.name, oi.quantity
FROM users u
JOIN orders o ON u.user_id = o.user_id
JOIN order_items oi ON o.order_id = oi.order_id
JOIN products p ON oi.product_id = p.product_id
WHERE u.user_id = 42;
```

---

### Denormalization — Optimize for Reads

Intentionally duplicate data to avoid expensive JOINs.

```mermaid
erDiagram
    ORDER_SUMMARY {
        int order_id PK
        string user_name
        string user_email
        string product_name
        float product_price
        int quantity
        float total_amount
        date created_at
    }
```

**✅ When to Use:** Read-heavy workloads, analytics dashboards, reporting systems.

```javascript
// MongoDB denormalized document — no joins needed
const order = {
  orderId: "ord_123",
  user: { id: 42, name: "Alice", email: "alice@example.com" },
  items: [
    { productId: "p1", name: "Laptop", price: 999.99, qty: 1 },
    { productId: "p2", name: "Mouse", price: 29.99, qty: 2 },
  ],
  totalAmount: 1059.97,
  createdAt: new Date(),
};
```

|                 | Normalization         | Denormalization             |
| --------------- | --------------------- | --------------------------- |
| **Storage**     | Less (no duplication) | More (data duplicated)      |
| **Read Speed**  | Slower (JOINs needed) | Faster (single query)       |
| **Write Speed** | Faster (one place)    | Slower (update many places) |
| **Consistency** | Easier                | Harder                      |

---

## 2. 🔑 Key-Value Store Pattern

Data stored as simple `key → value` pairs. Extremely fast lookups by key.

```mermaid
flowchart LR
    Client --> LB[Load Balancer]
    LB --> App1[App Server]
    LB --> App2[App Server]
    App1 --> KV[(Key-Value Store\nRedis)]
    App2 --> KV
    KV --> |Cache Miss| DB[(Primary DB\nPostgres)]

    style KV fill:#e74c3c,color:#fff
    style DB fill:#3498db,color:#fff
```

**Real-world example: Session Management**

```javascript
// Store session — O(1) write
await redis.setex(
  `session:${userId}`,
  3600,
  JSON.stringify({
    userId,
    role: "admin",
    loginAt: Date.now(),
  })
);

// Retrieve session — O(1) read
const session = JSON.parse(await redis.get(`session:${userId}`));

// Rate limiting with atomic increment
const hits = await redis.incr(`rate:${ip}:${minute}`);
if (hits > 100) throw new Error("Rate limit exceeded");
```

**✅ Best For:** Sessions, caching, rate limiting, feature flags, leaderboards  
**❌ Not For:** Complex queries, relationships, full-text search

---

## 3. 📄 Document Store Pattern

Stores self-contained JSON/BSON documents. No rigid schema required.

```mermaid
flowchart TD
    subgraph DocumentStore["Document Store (MongoDB)"]
        C1[/"users collection"\]
        C2[/"products collection"\]
        C3[/"orders collection"\]
    end
    C1 --> D1["{ _id, name, address: {city, zip}, tags: [] }"]
    C2 --> D2["{ _id, name, specs: {ram, cpu}, price }"]
    C3 --> D3["{ _id, userId, items: [], status, total }"]
```

**Real-world example: E-commerce Product Catalog**

```javascript
// Products can have completely different structures — schema-flexible
const smartphone = {
  _id: "prod_001",
  name: "iPhone 15",
  category: "electronics",
  specs: { storage: "256GB", camera: "48MP", battery: "3877mAh" },
  variants: [
    { color: "Black", stock: 50 },
    { color: "White", stock: 30 },
  ],
  price: 999,
  tags: ["apple", "5g", "flagship"],
};

const book = {
  _id: "prod_002",
  name: "Clean Code",
  category: "books",
  author: "Robert C. Martin",
  isbn: "978-0132350884",
  pages: 464,
  price: 35,
};

// Query with embedded arrays — no JOIN needed
const results = await db.products.find({
  category: "electronics",
  "variants.stock": { $gt: 0 },
  tags: "5g",
});
```

**✅ Best For:** Catalogs, CMS, user profiles, event logs  
**❌ Not For:** Multi-entity transactions, complex reporting with aggregations

---

## 4. 🏛️ Wide-Column Store Pattern

Rows have dynamic columns grouped into column families. Optimized for time-series and heavy writes.

```mermaid
flowchart LR
    subgraph Cassandra["Wide-Column Store (Cassandra)"]
        direction TB
        PK["Partition Key\n(user_id)"]
        CK["Clustering Key\n(timestamp DESC)"]
        CF1["Column Family:\nevents"]
    end

    PK --> CF1
    CK --> CF1
    CF1 --> Row1["user:101 | 2024-01-15 | type:login, ip:1.2.3.4"]
    CF1 --> Row2["user:101 | 2024-01-14 | type:purchase, amount:99"]
    CF1 --> Row3["user:102 | 2024-01-15 | type:signup, plan:pro"]
```

**Real-world example: IoT Sensor Time-Series**

```javascript
// Cassandra data model — partition by device, sort by time
// Table: CREATE TABLE sensor_data (
//   device_id text,
//   recorded_at timestamp,
//   temperature float,
//   humidity float,
//   PRIMARY KEY (device_id, recorded_at)
// ) WITH CLUSTERING ORDER BY (recorded_at DESC);

// Insert — extremely fast, append-only
await client.execute(
  `INSERT INTO sensor_data (device_id, recorded_at, temperature, humidity)
   VALUES (?, ?, ?, ?)`,
  ["device_abc", new Date(), 23.5, 61.2],
  { prepare: true }
);

// Range query on one partition — millisecond response even at billions of rows
const result = await client.execute(
  `SELECT * FROM sensor_data
   WHERE device_id = 'device_abc'
   AND recorded_at > ? AND recorded_at < ?`,
  [yesterday, now],
  { prepare: true }
);
```

**✅ Best For:** Time-series, IoT, analytics, write-heavy append logs  
**❌ Not For:** Ad-hoc queries, joins, secondary filtering

---

## 5. 🕸️ Graph Database Pattern

Entities are nodes; relationships are edges with properties. Perfect for connected data.

```mermaid
graph LR
    Alice((Alice)) -->|FOLLOWS| Bob((Bob))
    Alice -->|FOLLOWS| Carol((Carol))
    Bob -->|FOLLOWS| Dave((Dave))
    Carol -->|FOLLOWS| Dave
    Alice -->|LIKES| P1[Post: System Design]
    Bob -->|LIKES| P1
    Bob -->|WROTE| P1

    style Alice fill:#9b59b6,color:#fff
    style Bob fill:#3498db,color:#fff
    style Carol fill:#e74c3c,color:#fff
    style Dave fill:#2ecc71,color:#fff
    style P1 fill:#f39c12,color:#fff
```

**Real-world example: Social Network Friend Recommendations**

```cypher
// Neo4j Cypher Query — Find friends-of-friends (2nd degree connections)
MATCH (me:User {id: "alice"})
      -[:FOLLOWS]->(:User)
      -[:FOLLOWS]->(recommended:User)
WHERE NOT (me)-[:FOLLOWS]->(recommended)
  AND me <> recommended
RETURN recommended.name, COUNT(*) AS mutualConnections
ORDER BY mutualConnections DESC
LIMIT 10;
```

```javascript
// Node.js with Neo4j driver
const session = driver.session();
const result = await session.run(
  `
  MATCH (u:User {id: $userId})-[:PURCHASED]->(p:Product)
        <-[:PURCHASED]-(similar:User)-[:PURCHASED]->(rec:Product)
  WHERE NOT (u)-[:PURCHASED]->(rec)
  RETURN rec.name, COUNT(*) AS score
  ORDER BY score DESC LIMIT 5
`,
  { userId: "user_42" }
);

const recommendations = result.records.map((r) => r.get("rec.name"));
```

**✅ Best For:** Social graphs, fraud detection, recommendation engines, knowledge graphs  
**❌ Not For:** Simple key lookups, bulk analytics, high-throughput writes

---

## 6. ⚡ CQRS Pattern (Command Query Responsibility Segregation)

Separate the **write model** (Commands) from the **read model** (Queries).

```mermaid
flowchart TD
    Client -->|Command: PlaceOrder| CmdHandler[Command Handler]
    Client -->|Query: GetOrderHistory| QueryHandler[Query Handler]

    CmdHandler --> WriteDB[(Write DB\nNormalized SQL)]
    CmdHandler -->|Publish Event| EventBus[Event Bus\nKafka]

    EventBus --> Projector[Read Projector]
    Projector --> ReadDB[(Read DB\nDenormalized NoSQL)]

    QueryHandler --> ReadDB

    style CmdHandler fill:#e74c3c,color:#fff
    style QueryHandler fill:#27ae60,color:#fff
    style WriteDB fill:#3498db,color:#fff
    style ReadDB fill:#f39c12,color:#fff
    style EventBus fill:#9b59b6,color:#fff
```

**Real-world example: Order Management System**

```typescript
// COMMAND — Write side (strict validation, normalized)
class PlaceOrderCommand {
  constructor(
    public readonly userId: string,
    public readonly items: OrderItem[]
  ) {}
}

class OrderCommandHandler {
  async handle(cmd: PlaceOrderCommand) {
    const order = Order.create(cmd.userId, cmd.items); // domain logic
    await this.orderRepo.save(order); // save to write DB
    await this.eventBus.publish(new OrderPlacedEvent(order)); // notify
  }
}

// QUERY — Read side (pre-aggregated, fast)
class GetUserOrdersQuery {
  constructor(public readonly userId: string) {}
}

class OrderQueryHandler {
  async handle(query: GetUserOrdersQuery) {
    // Read from pre-projected, denormalized read model
    return this.readModel.findByUserId(query.userId);
  }
}

// READ PROJECTOR — keeps read DB in sync
class OrderProjector {
  async on(event: OrderPlacedEvent) {
    await this.readModel.upsert({
      orderId: event.orderId,
      userName: await this.userService.getName(event.userId),
      itemCount: event.items.length,
      totalAmount: event.items.reduce((s, i) => s + i.price, 0),
      status: "pending",
      createdAt: event.timestamp,
    });
  }
}
```

**✅ Benefits:** Independent scaling of reads/writes, optimized query models, audit trail  
**⚠️ Tradeoff:** Eventual consistency, added complexity

---

## 7. 📜 Event Sourcing Pattern

Store state as a **sequence of events**, not current values. Reconstruct state by replaying events.

```mermaid
sequenceDiagram
    participant Client
    participant App
    participant EventStore
    participant ReadModel

    Client->>App: Deposit $500
    App->>EventStore: Append MoneyDeposited {amount: 500}

    Client->>App: Withdraw $200
    App->>EventStore: Append MoneyWithdrawn {amount: 200}

    Client->>App: GetBalance
    App->>EventStore: Fetch all events for account
    EventStore-->>App: [Deposited $500, Withdrawn $200]
    App-->>Client: Balance = $300

    EventStore-->>ReadModel: Project events (async)
    ReadModel-->>Client: Pre-computed balance view
```

**Real-world example: Bank Account**

```typescript
// Events — immutable facts that happened
type AccountEvent =
  | { type: "AccountOpened"; initialBalance: number; timestamp: Date }
  | { type: "MoneyDeposited"; amount: number; timestamp: Date }
  | { type: "MoneyWithdrawn"; amount: number; timestamp: Date };

// Reconstruct state by replaying events (pure function)
function replayEvents(events: AccountEvent[]): { balance: number } {
  return events.reduce(
    (state, event) => {
      switch (event.type) {
        case "AccountOpened":
          return { balance: event.initialBalance };
        case "MoneyDeposited":
          return { balance: state.balance + event.amount };
        case "MoneyWithdrawn":
          return { balance: state.balance - event.amount };
      }
    },
    { balance: 0 }
  );
}

// Usage
const events = await eventStore.getEvents("account_42");
const currentState = replayEvents(events);
// { balance: 300 }

// Time travel — what was balance on Jan 10?
const jan10Events = events.filter((e) => e.timestamp <= new Date("2024-01-10"));
const historicState = replayEvents(jan10Events);
```

**✅ Benefits:** Full audit log, time-travel queries, event replay for debugging  
**⚠️ Tradeoff:** Larger storage, complex to query current state

---

## 8. 🏗️ Data Lake vs Data Warehouse Pattern

```mermaid
flowchart TD
    subgraph Sources["Data Sources"]
        DB1[(Transactional DB)]
        Logs[Application Logs]
        API[Third-party APIs]
        IoT[IoT Streams]
    end

    subgraph Lake["Data Lake (Raw - S3/GCS)"]
        Raw[Raw Zone\nParquet / JSON]
        Processed[Processed Zone\nCleaned & Enriched]
        Curated[Curated Zone\nAggregated]
    end

    subgraph Warehouse["Data Warehouse (Structured)"]
        DW[(BigQuery / Snowflake\nColumnar Storage)]
    end

    subgraph Consumers["Consumers"]
        DS[Data Scientists\nML Models]
        BI[BI Dashboards\nTableau / Metabase]
        Analysts[Analysts\nSQL Queries]
    end

    DB1 & Logs & API & IoT --> Raw
    Raw --> Processed --> Curated
    Curated --> DW
    Lake --> DS
    DW --> BI & Analysts

    style Lake fill:#1a252f,color:#ecf0f1
    style Warehouse fill:#1a3a1a,color:#ecf0f1
```

|             | Data Lake                | Data Warehouse       |
| ----------- | ------------------------ | -------------------- |
| **Schema**  | Schema-on-read           | Schema-on-write      |
| **Format**  | Raw (JSON, CSV, Parquet) | Structured, columnar |
| **Cost**    | Cheap storage (S3)       | Expensive compute    |
| **Users**   | Data Scientists          | Analysts, BI         |
| **Latency** | Hours/batch              | Seconds/interactive  |
| **Example** | AWS S3 + Athena          | BigQuery, Snowflake  |

---

## 9. 🔄 Replication Patterns

<ClientOnly>
  <Replication />
</ClientOnly>

### Primary-Replica (Read Scaling)

```mermaid
flowchart LR
    App --> LB{Load Balancer}
    LB -->|Writes| Primary[(Primary\nPostgres)]
    LB -->|Reads| R1[(Replica 1)]
    LB -->|Reads| R2[(Replica 2)]
    LB -->|Reads| R3[(Replica 3)]
    Primary -->|WAL Stream| R1 & R2 & R3

    style Primary fill:#e74c3c,color:#fff
    style R1 fill:#3498db,color:#fff
    style R2 fill:#3498db,color:#fff
    style R3 fill:#3498db,color:#fff
```

### Multi-Primary (Write Scaling + High Availability)

```mermaid
flowchart TD
    subgraph Region1["Region: US-East"]
        P1[(Primary 1)]
    end
    subgraph Region2["Region: EU-West"]
        P2[(Primary 2)]
    end
    subgraph Region3["Region: AP-South"]
        P3[(Primary 3)]
    end

    P1 <-->|Sync| P2
    P2 <-->|Sync| P3
    P1 <-->|Sync| P3

    User1[US Users] --> P1
    User2[EU Users] --> P2
    User3[AP Users] --> P3
```

### Quorum-Based Replication (Consistency Control)

```mermaid
flowchart TD
    Client -->|Write: W=2| Coord[Coordinator]
    Coord --> N1[Node 1 ✅]
    Coord --> N2[Node 2 ✅]
    Coord --> N3[Node 3 ⏳]
    N1 & N2 -->|Ack| Coord
    Coord -->|Success W=2/3| Client

    note["R + W > N ensures consistency\nN=3, W=2, R=2"]
```

```text
Formula: R + W > N (Quorum)
- N = total replicas (e.g., 3)
- W = write acknowledgments required (e.g., 2)
- R = read replicas to consult (e.g., 2)
- R + W > N = 4 > 3 ✅ Consistent reads guaranteed
```

---

## 10. 💾 Caching Storage Patterns

```mermaid
flowchart TD
    subgraph Patterns["Caching Patterns"]
        direction LR
        CA["Cache-Aside\n(Lazy Loading)"]
        WT["Write-Through\n(Sync Write)"]
        WB["Write-Behind\n(Async Write)"]
        RF["Read-Through\n(Auto-populate)"]
    end
```

### Cache-Aside (Most Common)

```javascript
async function getUser(userId: string) {
  // 1. Check cache first
  const cached = await redis.get(`user:${userId}`);
  if (cached) return JSON.parse(cached); // Cache HIT

  // 2. Cache MISS — fetch from DB
  const user = await db.users.findOne({ id: userId });

  // 3. Populate cache for next time (TTL: 1 hour)
  await redis.setex(`user:${userId}`, 3600, JSON.stringify(user));

  return user;
}

// On update — invalidate cache
async function updateUser(userId: string, data: Partial<User>) {
  await db.users.updateOne({ id: userId }, data);
  await redis.del(`user:${userId}`); // Invalidate!
}
```

### Write-Through

```javascript
async function saveUserProfile(userId: string, profile: UserProfile) {
  // Write to BOTH cache and DB simultaneously
  await Promise.all([
    redis.setex(`user:${userId}`, 3600, JSON.stringify(profile)),
    db.users.updateOne({ id: userId }, profile)
  ]);
}
// ✅ Cache always fresh  ⚠️ Higher write latency
```

### Write-Behind (Write-Back)

```javascript
// Write to cache immediately, flush to DB asynchronously
async function updateCounter(key: string, value: number) {
  await redis.set(key, value); // Instant return
  await queue.push({ type: "DB_WRITE", key, value }); // Async flush
}

// Background worker flushes every N seconds
setInterval(async () => {
  const batch = await queue.drain();
  await db.bulkWrite(batch); // Efficient bulk write
}, 5000);
// ✅ Very fast writes  ⚠️ Risk of data loss if cache crashes
```

---

## 11. 🧩 Polyglot Persistence Pattern

Use **multiple database technologies** for different parts of the same system.

```mermaid
flowchart TD
    subgraph ECommerce["E-Commerce Platform"]
        direction TB
        Users[User Auth\nPostgreSQL ♟️]
        Products[Product Catalog\nMongoDB 📄]
        Cart[Shopping Cart\nRedis ⚡]
        Orders[Order History\nPostgreSQL ♟️]
        Search[Product Search\nElasticsearch 🔍]
        Analytics[Analytics\nClickHouse 📊]
        Media[Images & Files\nS3 + CDN 🖼️]
        Social[Reviews & Graph\nNeo4j 🕸️]
    end

    Client --> Users & Products & Cart & Search
    Orders --> Analytics
    Products --> Search
    Products --> Media

    style Users fill:#3498db,color:#fff
    style Products fill:#27ae60,color:#fff
    style Cart fill:#e74c3c,color:#fff
    style Search fill:#f39c12,color:#fff
    style Analytics fill:#9b59b6,color:#fff
    style Social fill:#1abc9c,color:#fff
```

**Why polyglot?** No single database is best for everything. Optimize each component with the right tool.

| Component       | Storage       | Reason                          |
| --------------- | ------------- | ------------------------------- |
| User Auth       | PostgreSQL    | ACID, relational integrity      |
| Product Catalog | MongoDB       | Flexible schema, nested docs    |
| Shopping Cart   | Redis         | Sub-millisecond speed, TTL      |
| Search          | Elasticsearch | Full-text, faceted search       |
| Analytics       | ClickHouse    | Columnar, OLAP queries          |
| Media           | S3 + CDN      | Cheap blob storage, global edge |
| Recommendations | Neo4j         | Graph traversal                 |

---

## 12. 🌊 Lambda vs Kappa Architecture

### Lambda Architecture (Batch + Streaming)

```mermaid
flowchart LR
    Input[Data Stream\nKafka] --> BL[Batch Layer\nSpark / Hadoop]
    Input --> SL[Speed Layer\nFlink / Storm]

    BL -->|Pre-computed| BS[(Batch Views\nHDFS)]
    SL -->|Real-time| RT[(Real-time Views\nDruid)]

    BS & RT --> SL2[Serving Layer\nMerge Views]
    SL2 --> Client

    style BL fill:#3498db,color:#fff
    style SL fill:#e74c3c,color:#fff
```

### Kappa Architecture (Streaming Only — Simpler)

```mermaid
flowchart LR
    Input[Data Stream\nKafka] --> SP[Stream Processor\nFlink / Spark Streaming]
    SP --> Views[(Materialized Views\nCassandra / Redis)]
    Views --> Client

    style SP fill:#9b59b6,color:#fff
    style Views fill:#27ae60,color:#fff
```

|                  | Lambda                         | Kappa              |
| ---------------- | ------------------------------ | ------------------ |
| **Complexity**   | High (two systems)             | Lower (one system) |
| **Accuracy**     | High (batch reprocessing)      | Depends on stream  |
| **Latency**      | Mixed (batch=hours, stream=ms) | Low (ms)           |
| **Reprocessing** | Easy (batch layer)             | Replay from Kafka  |

---

## 13. 🗺️ Pattern Selection Guide

```mermaid
flowchart TD
    Start{What is your\nprimary need?}

    Start -->|Fast key lookups\nCaching, Sessions| KV[Key-Value Store\nRedis / DynamoDB]
    Start -->|Flexible schema\nNested documents| Doc[Document Store\nMongoDB / Firestore]
    Start -->|Heavy writes\nTime-series data| WC[Wide-Column\nCassandra / HBase]
    Start -->|Relationships\nGraph traversal| GDB[Graph DB\nNeo4j / Neptune]
    Start -->|Complex queries\nACID transactions| SQL[Relational DB\nPostgres / MySQL]
    Start -->|Read/Write ratio very high| CQRS[CQRS Pattern\nSeparate Read/Write DBs]
    Start -->|Need full audit log\nTime-travel queries| ES[Event Sourcing\nEvent Store / Kafka]
    Start -->|Analytics &\nBig Data| DW[Data Warehouse\nBigQuery / Snowflake]
    Start -->|Multiple needs\nin one system| PP[Polyglot Persistence\nUse multiple DBs]

    style KV fill:#e74c3c,color:#fff
    style Doc fill:#27ae60,color:#fff
    style WC fill:#3498db,color:#fff
    style GDB fill:#9b59b6,color:#fff
    style SQL fill:#f39c12,color:#fff
    style CQRS fill:#1abc9c,color:#fff
    style ES fill:#e67e22,color:#fff
    style DW fill:#2c3e50,color:#fff
    style PP fill:#8e44ad,color:#fff
```

---

## ✅ Checklist

- [ ] I understand when to normalize vs denormalize
- [ ] I can explain Key-Value, Document, Wide-Column, and Graph stores
- [ ] I know how CQRS separates reads from writes
- [ ] I can explain Event Sourcing and its benefits (audit trail, time-travel)
- [ ] I understand Primary-Replica vs Multi-Primary replication
- [ ] I know the Quorum formula: R + W > N
- [ ] I can explain Cache-Aside, Write-Through, and Write-Behind
- [ ] I understand why Polyglot Persistence is used in large systems
- [ ] I can distinguish Lambda from Kappa architecture
- [ ] I can pick the right storage pattern for a given use case

---

## 📚 Related Topics

- [Database Sharding →](./database-sharding.md)
- [Distributed Databases →](./distributed-databases.md)
- [Database Management →](./database-management.md)
- [Vector Databases →](./vector-databases.md)

---

➡️ **Next:** [Level 4 — Caching](../04-caching/README.md)
