# High-Scale Personal Income, Expense & Budget Tracking System (100M+ DAU)

Designing a global, enterprise-grade Personal Income, Expense, and Budget Tracking system capable of serving **100 million Daily Active Users (DAU)** requires a highly resilient, low-latency, and event-driven architecture.

The core challenge lies in handling **high write throughput** for financial transactions while simultaneously serving **instant (<100ms) daily, weekly, monthly, and yearly aggregation queries** and **real-time budget threshold alert notifications**.

---

## 1. System Requirements & Scope

### Functional Requirements

1. **Transaction Management**:
   - Record income and expense entries across multiple accounts (Cash, Bank, Credit Cards) with multi-currency support.
   - Categorize transactions (e.g., Food, Rent, Salary, Entertainment).
2. **Budget Management**:
   - Set flexible budget limits per category or globally across different time windows: **Daily**, **Weekly**, **Monthly**, and **Yearly**.
   - Track live budget consumption with real-time alerts when threshold levels (e.g., 80%, 100%) are breached.
3. **Analytics & Aggregations**:
   - Provide sub-second dashboard responses for breakdown views: **Daily trends**, **Weekly rollups**, **Monthly summaries**, and **Yearly reports**.
   - Compare current spending against historical periods.
4. **Multi-Device Sync & Idempotency**:
   - Support seamless sync across mobile and web clients with strict idempotency to prevent duplicate transaction posting.

### Non-Functional Requirements

- **High Availability**: 99.99% uptime ($< 52$ minutes downtime/year).
- **Scalability**: Handle 100M DAU with peak traffic spikes (e.g., end-of-month salary credits, holiday sales).
- **Low Latency**:
  - Transaction Ingestion (Write Path): $\le 50\text{ ms}$ (P99).
  - Analytical Dashboard Queries (Read Path): $\le 100\text{ ms}$ (P99).
  - Budget Alert Triggering: $\le 2\text{ seconds}$ from transaction entry.
- **Data Consistency & Durability**:
  - **ACID compliance** for individual user ledger transactions (zero data loss).
  - **Eventual consistency** ($\le 2\text{ seconds}$) for analytical rollups and aggregate materialized views.
- **Security & Privacy**: End-to-end encryption at rest (AES-256) and in transit (TLS 1.3), PCI-DSS alignment.

---

## 2. Capacity Estimation & Math (100M DAU Scale)

### Traffic Estimation

- **Daily Active Users (DAU)**: $100,000,000$ (100M)
- **Monthly Active Users (MAU)**: $200,000,000$ (200M)
- **Transactions per User/Day**: Average 5 transactions per active user.
- **Total Daily Transactions**:
  $$\text{Daily Write Volume} = 100\text{M} \times 5 = 500,000,000 \text{ transactions/day}$$
- **Average Write Throughput (TPS)**:
  $$\text{Avg Write TPS} = \frac{500,000,000}{86,400 \text{ seconds}} \approx 5,787 \text{ TPS}$$
- **Peak Write Throughput (Peak TPS)**:
  $$\text{Peak Write TPS} = 5,787 \times 4 \text{ (Peak Multiplier)} \approx 23,148 \text{ TPS}$$
- **Read Query Traffic (Dashboard Views & Budget Checks)**:
  - Average 15 read requests per active user per day (app launches, category browsing, monthly charts).
  - Total Daily Reads: $100\text{M} \times 15 = 1.5 \text{ Billion reads/day}$.
  - **Avg Read QPS**: $1.5\text{B} / 86,400 \approx 17,361 \text{ QPS}$.
  - **Peak Read QPS**: $17,361 \times 4 \approx 69,444 \text{ QPS}$.

### Storage Estimation

- **Single Transaction Record Payload**: ~250 Bytes
  - `transaction_id` (UUID - 16B), `user_id` (UUID - 16B), `account_id` (UUID - 16B), `category_id` (INT - 8B), `amount` (DECIMAL - 8B), `currency` (CHAR(3) - 3B), `transaction_time` (TIMESTAMP - 8B), `notes` (VARCHAR - 150B), Index Metadata (~25B).
- **Daily Raw Data Ingestion**:
  $$500\text{M transactions} \times 250\text{ bytes} = 125 \text{ GB/day}$$
- **Yearly Raw Data Ingestion**:
  $$125 \text{ GB/day} \times 365 \approx 45.6 \text{ TB/year}$$
- **5-Year Storage Footprint** (including DB indexes and 3x Replication Factor):
  $$\text{Total Storage} = 45.6 \text{ TB/year} \times 5 \text{ years} \times 3 = \mathbf{684 \text{ TB}}$$

### Memory / Cache Estimation

- Cache active user budget limits and current month category consumption counters in Redis.
- Active state size per user: ~1 KB.
- Active daily cached working set (100M users):
  $$100\text{M users} \times 1 \text{ KB} = \mathbf{100 \text{ GB Redis Cluster Memory}}$$

---

## 3. High-Level Architecture (HLD)

To handle high concurrency write traffic while serving instant aggregate queries across Daily, Weekly, Monthly, and Yearly dimensions, we adopt a **CQRS (Command Query Responsibility Segregation)** and **Event-Driven Architecture**.

```mermaid
graph TD
    Client[Mobile Apps / Web Clients] -->|HTTPS / gRPC| CDN[Cloudflare / AWS CloudFront]
    CDN --> LB[External API Gateway / Load Balancer]

    subgraph "Ingestion & Command Gateway (Write Path)"
        LB --> Auth[Auth & Rate Limiter Service]
        Auth --> TxIngest[Transaction Ingestion Service]
        TxIngest --> IdemCache{Idempotency Check\nRedis Cluster}
        TxIngest --> ShardedOLTP[(Sharded OLTP DB\nPostgreSQL Cluster)]
    end

    subgraph "Event Streaming Platform"
        ShardedOLTP --> CDC[Debezium CDC / Connector]
        CDC --> KafkaBus[[Apache Kafka Cluster\nPartitioned by User ID]]
    end

    subgraph "Real-Time Processing & Aggregation Engine"
        KafkaBus --> FlinkEngine[Apache Flink Stream Processor]
        FlinkEngine --> BudgetWorker[Budget & Alert Service]
        FlinkEngine --> RollupWorker[Hierarchical Rollup Service]
    end

    subgraph "State & Fast Storage Layer"
        BudgetWorker --> RedisBudget[(Redis Cluster\nAtomic Budget Counters)]
        BudgetWorker --> PushGateway[Notification Gateway\nFCM / APNs / Email]
        RollupWorker --> ClickHouse[(ClickHouse Columnar OLAP\nDaily/Weekly/Monthly/Yearly Aggregates)]
    end

    subgraph "Query & Analytics Engine (Read Path)"
        LB --> AnalyticsService[Analytics & Reporting API]
        AnalyticsService --> RedisBudget
        AnalyticsService --> ClickHouse
    end
```

### Architectural Component Breakdown

1. **API Gateway & Auth**: Handles TLS termination, OAuth2/JWT validation, global rate-limiting (Token Bucket), and request routing.
2. **Transaction Ingestion Service (Write Path)**:
   - Accepts transaction creation/modification requests.
   - Enforces **Idempotency** via Redis using client-supplied UUIDs to prevent double-entries.
   - Writes directly to the **Sharded OLTP Database** (PostgreSQL/MySQL sharded by `user_id`).
3. **Change Data Capture (CDC) & Event Streaming**:
   - Uses **Debezium CDC** to capture database commit logs asynchronously and push them to **Apache Kafka**.
   - Kafka topics (`transaction.events`) are partitioned strictly by `user_id`, ensuring in-order processing per user.
4. **Apache Flink Stream Aggregations Engine**:
   - Consumes transaction events in real time.
   - Calculates **sliding window aggregations** and updates hierarchical time buckets (Daily $\rightarrow$ Weekly $\rightarrow$ Monthly $\rightarrow$ Yearly).
5. **Budget & Alert Service**:
   - Maintains real-time budget balances in Redis.
   - Checks budget threshold triggers (e.g. 80%, 100%) atomically using **Redis Lua Scripts**.
   - Pushes alert messages to notification queues (FCM, APNs, Email) within <2 seconds.
6. **ClickHouse OLAP Database (Read Path)**:
   - Stores pre-aggregated columnar data for daily, weekly, monthly, and yearly summaries.
   - Enables sub-10ms analytical queries across millions of rows per user.

---

## 4. Low-Level System Design (LLD)

### Database Schema Design

#### A. Relational OLTP (Sharded PostgreSQL / MySQL)

_Sharded by `user_id` using consistent hashing._

```sql
-- Users Table
CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    base_currency CHAR(3) DEFAULT 'USD',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Accounts Table (Bank, Cash, Credit Card)
CREATE TABLE accounts (
    account_id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    account_name VARCHAR(100) NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- CASH, BANK, CREDIT_CARD
    balance DECIMAL(15, 4) NOT NULL DEFAULT 0.0000,
    currency CHAR(3) NOT NULL DEFAULT 'USD',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(user_id)
);
CREATE INDEX idx_accounts_user ON accounts(user_id);

-- Categories Table
CREATE TABLE categories (
    category_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id UUID NULL, -- NULL for system defaults, UUID for custom user categories
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL, -- INCOME, EXPENSE
    icon_url VARCHAR(255)
);

-- Transactions Table (Partitioned by Range on transaction_date)
CREATE TABLE transactions (
    transaction_id UUID NOT NULL,
    user_id UUID NOT NULL,
    account_id UUID NOT NULL,
    category_id INT NOT NULL,
    amount DECIMAL(15, 4) NOT NULL,
    currency CHAR(3) NOT NULL,
    transaction_type VARCHAR(20) NOT NULL, -- INCOME, EXPENSE, TRANSFER
    transaction_date TIMESTAMP WITH TIME ZONE NOT NULL,
    notes TEXT,
    idempotency_key VARCHAR(128) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, transaction_date, transaction_id)
) PARTITION BY RANGE (transaction_date);

CREATE INDEX idx_tx_user_date ON transactions(user_id, transaction_date DESC);
CREATE INDEX idx_tx_category ON transactions(user_id, category_id, transaction_date);

-- Budgets Table
CREATE TABLE budgets (
    budget_id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    category_id INT NULL, -- NULL implies total overall budget
    period_type VARCHAR(20) NOT NULL, -- DAILY, WEEKLY, MONTHLY, YEARLY
    amount_limit DECIMAL(15, 4) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'USD',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    alert_threshold_percent INT DEFAULT 80,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_budgets_user_period ON budgets(user_id, period_type, start_date, end_date);
```

#### B. Analytical OLAP (ClickHouse Pre-Aggregated Schema)

_Engine: `SummingMergeTree` for instant sums without full table scans._

```sql
-- Daily Category Rollups Table in ClickHouse
CREATE TABLE daily_user_aggregates (
    user_id UUID,
    aggregate_date Date,
    category_id UInt32,
    currency LowCardinality(String),
    total_income Decimal(15, 4),
    total_expense Decimal(15, 4),
    transaction_count UInt32
) ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(aggregate_date)
ORDER BY (user_id, aggregate_date, category_id, currency);

-- Monthly User Rollups Table
CREATE TABLE monthly_user_aggregates (
    user_id UUID,
    year_month UInt32, -- e.g. 202608
    category_id UInt32,
    currency LowCardinality(String),
    total_income Decimal(15, 4),
    total_expense Decimal(15, 4),
    transaction_count UInt32
) ENGINE = SummingMergeTree()
PARTITION BY toYYYY(toDate(concat(toString(year_month), '01')))
ORDER BY (user_id, year_month, category_id, currency);
```

---

### Core API Specifications

#### 1. Ingest New Transaction

- **Endpoint**: `POST /v1/transactions`
- **Headers**: `X-Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`

```json
// Request Payload
{
  "account_id": "e7b72f88-12ab-4c3e-821e-123456789abc",
  "category_id": 12,
  "amount": 45.50,
  "currency": "USD",
  "transaction_type": "EXPENSE",
  "transaction_date": "2026-08-08T14:30:00Z",
  "notes": "Grocery shopping at Walmart"
}

// Response Payload (201 Created)
{
  "status": "SUCCESS",
  "data": {
    "transaction_id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "user_id": "u9876543-210a-4b3c-8d7e-6f5a4b3c2d1e",
    "amount": 45.50,
    "currency": "USD",
    "budget_status": {
      "budget_id": "b1112223-3344-5566-7788-99aabbccddeeff",
      "limit": 500.00,
      "spent": 385.50,
      "percentage_used": 77.10,
      "alert_triggered": false
    }
  }
}
```

#### 2. Get Aggregated Analytics (Daily / Weekly / Monthly / Yearly)

- **Endpoint**: `GET /v1/analytics/summary`
- **Query Params**: `timeframe=MONTHLY&start_date=2026-01-01&end_date=2026-08-08&currency=USD`

```json
// Response Payload (200 OK)
{
  "timeframe": "MONTHLY",
  "currency": "USD",
  "summary": {
    "total_income": 32000.0,
    "total_expense": 14250.75,
    "net_savings": 17749.25,
    "savings_rate_percent": 55.46
  },
  "period_breakdown": [
    {
      "period": "2026-08",
      "income": 4000.0,
      "expense": 1850.5,
      "top_categories": [
        { "category_id": 1, "name": "Rent", "amount": 1200.0 },
        { "category_id": 12, "name": "Groceries", "amount": 385.5 }
      ]
    }
  ]
}
```

---

## 5. Algorithms & Core Mechanics

### A. Incremental Hierarchical Aggregation Algorithm

Instead of computing sum aggregates dynamically over raw transaction tables (which degrades to $O(N)$ query speed as transaction volume grows), we maintain **Hierarchical Time Buckets** updated incrementally ($O(1)$ amortized time).

```mermaid
graph LR
    Tx[Raw Transaction Event] -->|Stream Ingest| DailyBucket[Daily Rollup Bucket\nYYYY-MM-DD]
    DailyBucket -->|Batch / Trigger| WeeklyBucket[Weekly Rollup Bucket\nYYYY-Www]
    DailyBucket -->|Batch / Trigger| MonthlyBucket[Monthly Rollup Bucket\nYYYY-MM]
    MonthlyBucket -->|Batch / Trigger| YearlyBucket[Yearly Rollup Bucket\nYYYY]
```

#### Mathematical Aggregation Formulation

Let $T_i = (u, c, a, t)$ be a transaction where $u$ is `user_id`, $c$ is `category_id`, $a$ is `amount`, and $t$ is timestamp.

1. **Daily Bucket Aggregate**:
   $$A_{\text{day}}(u, c, \text{YYYY-MM-DD}) = \sum_{t \in \text{Day}} a_i$$
2. **Monthly Bucket Aggregate**:
   $$A_{\text{month}}(u, c, \text{YYYY-MM}) = \sum_{\text{day} \in \text{Month}} A_{\text{day}}(u, c, \text{day})$$
3. **Yearly Bucket Aggregate**:
   $$A_{\text{year}}(u, c, \text{YYYY}) = \sum_{\text{month} \in \text{Year}} A_{\text{month}}(u, c, \text{month})$$

### B. Atomic Redis Lua Script for Budget Consumption

To avoid race conditions when concurrent requests (e.g., dual card swipes or automated subscription charges) hit the budget service simultaneously, we execute atomic updates in Redis via Lua scripts:

```lua
-- Key 1: budget:user_id:category_id:month (e.g. budget:u123:cat12:2026-08)
-- Key 2: budget_limit:user_id:category_id:month
-- ARGV[1]: Transaction Amount
-- ARGV[2]: Alert Threshold Percent (e.g. 80)

local current_spent = redis.call("INCRBYFLOAT", KEYS[1], ARGV[1])
local limit = tonumber(redis.call("GET", KEYS[2]) or "0")

local percentage = 0
if limit > 0 then
    percentage = (current_spent / limit) * 100
end

local trigger_alert = false
if percentage >= tonumber(ARGV[2]) then
    -- Check if alert was already sent for this period
    local alert_key = "alert_sent:" .. KEYS[1]
    if redis.call("SET", alert_key, "1", "NX", "EX", 86400 * 30) then
        trigger_alert = true
    end
end

return {tostring(current_spent), tostring(limit), tostring(percentage), trigger_alert and "1" or "0"}
```

---

## 6. High Availability, Sharding & Scalability Strategy

### Database Sharding Architecture

To support **100M active users**, relational databases are sharded by `user_id` using **Consistent Hashing**:

$$\text{Shard ID} = \text{MurmurHash3}(\text{user\_id}) \pmod{N_{\text{shards}}}$$

- **Zero Cross-Shard Transactions**: Because `user_id` is the shard key, all accounts, transactions, and budgets for a given user reside on the exact same physical DB shard.
- **Replication**: Each shard operates as a Multi-AZ Primary-Replica cluster (1 Primary Write Node, 2 Read Replicas).

```mermaid
graph TD
    Router[Vitess / Sharding Router] --> Hash{Hash user_id}
    Hash -->|Shard 0..255| Shard1[(Shard 1 DB Node\nUsers 00-3F)]
    Hash -->|Shard 256..511| Shard2[(Shard 2 DB Node\nUsers 40-7F)]
    Hash -->|Shard 512..1023| Shard3[(Shard 3 DB Node\nUsers 80-FF)]
```

### Idempotency & Fault Tolerance

1. **Idempotency Key**:
   - Clients generate a UUID for every transaction creation attempt and send it in the header `X-Idempotency-Key`.
   - API Gateway checks Redis: `SET idempotency:<key> <tx_id> NX EX 86400`.
   - If the key exists, the service returns the cached transaction response without re-executing writes.
2. **Kafka Partitioning**:
   - Kafka topics are configured with `user_id` as the message key.
   - Guarantees strict ordering of updates per user even under heavy streaming retry conditions.
3. **Disaster Recovery**:
   - Multi-region deployment (Active-Active across AWS `us-east-1` and `eu-west-1`).
   - Cross-Region Replication for Kafka clusters and ClickHouse tables.

---

## 7. Summary & Technical Trade-offs

| Design Axis          | Chosen Strategy                 | Alternative              | Trade-off Rationale                                                                                               |
| :------------------- | :------------------------------ | :----------------------- | :---------------------------------------------------------------------------------------------------------------- |
| **Write/Read Split** | CQRS + CDC (Debezium + Kafka)   | Single Dual-Write in API | Prevents DB write locks, decouples analytics from core transaction processing, guarantees event consistency.      |
| **Analytical Store** | ClickHouse (`SummingMergeTree`) | PostgreSQL Aggregations  | ClickHouse provides 100x faster rollup query speeds over hundreds of millions of historical rows.                 |
| **Budget Counters**  | Redis + Lua Scripting           | RDBMS `UPDATE ... WHERE` | Lua scripts guarantee atomic, lock-free counter increments under extreme concurrency.                             |
| **Sharding Key**     | `user_id`                       | `transaction_id` or Date | `user_id` ensures 100% of single-user transactions execute on a single node without distributed cross-node joins. |
