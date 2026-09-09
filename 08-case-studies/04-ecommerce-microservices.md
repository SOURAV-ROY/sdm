---
title: Ecommerce Microservices
related:
  - case-studies/01-url-shortener
  - case-studies/02-chat-application
  - case-studies/03-netflix-video-streaming
  - case-studies/how-to-manage-case-studies
  - case-studies/README
---

# 🛒 E-Commerce Platform — Microservices Architecture & System Design

<DifficultyBadge level="advanced" />

> **Difficulty:** Advanced | **Category:** Write-Heavy, Event-Driven | **Similar Systems:** Amazon, Daraz, Shopify, Shopee

An end-to-end case study of how a production e-commerce platform handles millions of orders — covering domain decomposition, key user flows, distributed transactions, resilience patterns, and deployment infrastructure.

---

## 📚 Table of Contents

1. [Requirements Clarification](#requirements)
2. [Back-of-the-Envelope Estimation](#estimation)
3. [API Design](#api-design)
4. [Monolith vs Microservices — Why Switch?](#monolith-vs-micro)
5. [High-Level Architecture Overview](#high-level-arch)
6. [Domain Breakdown — Every Service Explained](#domain-breakdown)
7. [Key User Flows — Step-by-Step](#key-flows)
   - [User Places an Order](#flow-order)
   - [Payment Processing](#flow-payment)
   - [Real-Time Inventory Update](#flow-inventory)
   - [Notification Delivery](#flow-notification)
8. [Communication Patterns](#communication)
9. [Data Management — Database per Service](#data-mgmt)
10. [Resilience Patterns](#resilience)
11. [Infrastructure & Deployment](#infra)
12. [Trade-offs & Lessons Learned](#tradeoffs)

---

## 1. Requirements Clarification {#requirements}

### Functional Requirements

- **Browse & Search:** Users can search and filter products by keyword, category, price, brand, and rating.
- **Place Orders:** Users can add items to a cart and place orders with address and payment details.
- **Payment:** Support multiple methods — card, mobile wallet (bKash), cash on delivery.
- **Inventory:** Accurately track stock levels; prevent overselling even under concurrent purchases.
- **Seller Portal:** Vendors can list products, manage inventory, and view payouts.
- **Order Tracking:** Users can track their package from "Placed" → "Shipped" → "Delivered".
- **Notifications:** Real-time SMS/email for order updates, payment receipts, and promotions.

### Non-Functional Requirements

- **High Availability:** Target 99.9% uptime; no single point of failure.
- **Low Latency:** Product pages < 100ms; order placement < 500ms end-to-end.
- **Write-Heavy under bursts:** 10× normal traffic during flash sales.
- **Consistency:** Payment and inventory must be strongly consistent. Notifications can be eventual.
- **Scalability:** Must scale individual bottlenecks (search, payments) without scaling everything.

---

## 2. Back-of-the-Envelope Estimation {#estimation}

Assume a **mid-size marketplace** like Daraz Bangladesh.

```text
Daily Active Users (DAU):     5 million
Sellers:                      50,000
Products in catalog:          10 million
Orders per day (normal):      200,000
Orders per day (flash sale):  2,000,000 (10× spike)
Read-to-Write ratio:          ~100:1 (browsing >> purchasing)
```

### Traffic Estimates

| Operation            | Normal (req/sec) | Peak Flash Sale |
| -------------------- | ---------------- | --------------- |
| Product page views   | ~2,300           | ~23,000         |
| Search queries       | ~580             | ~5,800          |
| Order placements     | ~2.3             | ~23             |
| Payment transactions | ~2.3             | ~23             |

> [!TIP]
> The read-to-write ratio of **100:1** tells us to invest heavily in **caching** (Redis) and **read replicas** for product and search data, while keeping transactional services (Order, Payment, Inventory) consistent and strongly isolated.

### Storage Estimates

```text
Per Order record:    ~2 KB (items, address, status history)
Orders per year:     200,000/day × 365 = 73 million
Order storage/year:  73M × 2 KB = ~146 GB

Per Product record:  ~5 KB (name, description, images metadata)
Total catalog:       10M × 5 KB = ~50 GB in PostgreSQL
Images:              10M × 5 images × 200 KB = ~10 TB in S3/CDN

Kafka event log:     ~500 events/sec × 1 KB = 500 MB/hour retained
```

> [!NOTE]
> 146 GB/year for orders is very manageable. The real challenge is the **10 TB of images** (solved by S3 + CDN) and the **10× traffic spikes** (solved by auto-scaling + circuit breakers).

---

## 3. API Design {#api-design}

All APIs are versioned under `/api/v1/`. The API Gateway enforces JWT auth before forwarding to services.

### Core REST Endpoints

**Product Service**

```http
GET  /api/v1/products?category=shoes&brand=Nike&minPrice=500&page=1
GET  /api/v1/products/:productId
POST /api/v1/products                    (Seller auth required)
PUT  /api/v1/products/:productId         (Seller auth required)
```

**Order Service**

```http
POST /api/v1/orders
```

_Request body:_

```json
{
  "items": [{ "productId": "P-101", "quantity": 2, "price": 1200 }],
  "shippingAddressId": "ADDR-55",
  "paymentMethod": "bkash",
  "idempotencyKey": "uuid-client-generated-key"
}
```

_Response (201 Created):_

```json
{
  "orderId": "ORD-2024-00123",
  "status": "PENDING_PAYMENT",
  "totalAmount": 2400,
  "estimatedDelivery": "2024-12-18"
}
```

```http
GET    /api/v1/orders/:orderId            (Customer: own orders)
GET    /api/v1/orders?userId=42&status=SHIPPED
DELETE /api/v1/orders/:orderId            (Cancel, if still PENDING)
```

**Inventory Service (internal only — not exposed to clients)**

```http
POST /internal/v1/inventory/reserve      (Called by Order Service)
POST /internal/v1/inventory/release      (Called on order cancel/fail)
GET  /internal/v1/inventory/:productId   (Check stock level)
```

**Payment Controller**

```http
POST /api/v1/payments
```

_Request:_

```json
{
  "orderId": "ORD-2024-00123",
  "method": "bkash",
  "amount": 2400,
  "idempotencyKey": "same-uuid-as-order-request"
}
```

_Response (200 OK):_

```json
{
  "transactionId": "TXN-BKash-789XYZ",
  "status": "SUCCESS",
  "gatewayRef": "BKASH-TRX-2024"
}
```

### Order State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : Order created
    PENDING_PAYMENT --> CONFIRMED : Payment success
    PENDING_PAYMENT --> FAILED : Payment failed / timeout
    CONFIRMED --> PROCESSING : Logistics picks up
    PROCESSING --> SHIPPED : Handed to courier
    SHIPPED --> DELIVERED : Customer receives
    SHIPPED --> RETURN_REQUESTED : Customer return
    DELIVERED --> RETURN_REQUESTED : Return within 7 days
    RETURN_REQUESTED --> REFUNDED : Return approved
    CONFIRMED --> CANCELLED : Seller/customer cancels
    CANCELLED --> REFUNDED : Refund issued
    FAILED --> [*]
    REFUNDED --> [*]
    DELIVERED --> [*]
```

> [!IMPORTANT]
> The **`idempotencyKey`** on both Order and Payment endpoints is critical. If a mobile client's request times out and it retries, the server uses this key (stored in Redis for 24 hours) to detect the duplicate and return the original response instead of charging the customer twice.

---

## 4. Monolith vs Microservices {#monolith-vs-micro}

> **The Core Challenge**: Requirements and scale are defined — now, why does a monolith fail here, and why are microservices the right answer?

### Starting Point — The Monolith

In the beginning, the team builds everything as one big application. This is called a **Monolith**.

```mermaid
graph TD
    subgraph Monolith["🏢 Single Monolith Application"]
        UI[Web/Mobile UI]
        UI --> APP[Single App Server]
        APP --> Auth[Auth Module]
        APP --> Products[Product Module]
        APP --> Orders[Order Module]
        APP --> Payment[Payment Module]
        APP --> Inventory[Inventory Module]
        APP --> Notifications[Notification Module]
        APP --> DB[(Single Shared Database)]
    end
```

**What goes wrong as you grow?**

| Problem                                              | Real Impact                |
| ---------------------------------------------------- | -------------------------- |
| One bug in Payments crashes the entire site          | Black Friday sale ruined   |
| Need to scale Product search → must scale everything | Expensive & wasteful       |
| Two teams editing the same codebase                  | Conflicts, slow releases   |
| One database gets overloaded                         | Entire platform slows down |

### The Fix — Break It Into Microservices

Each **business capability** becomes its own independent service with its own database.

```mermaid
graph TD
    subgraph Micro["🌐 Microservices Architecture"]
        direction LR
        AuthSvc["Auth Service\n(Own DB)"]
        ProdSvc["Product Service\n(Own DB)"]
        OrderSvc["Order Service\n(Own DB)"]
        PaySvc["Payment Service\n(Own DB)"]
        InvSvc["Inventory Service\n(Own DB)"]
        NotifSvc["Notification Service\n(Own DB)"]
    end
```

**Key Benefits**

| Feature        | Monolith                 | Microservices                |
| -------------- | ------------------------ | ---------------------------- |
| **Deploy**     | Redeploy entire app      | Deploy only changed service  |
| **Scale**      | Scale everything         | Scale only what needs it     |
| **Failure**    | One bug = site down      | One service fails, rest work |
| **Team**       | All devs in one repo     | Each team owns their service |
| **Technology** | Same language/DB for all | Best tool for each job       |

---

## 5. High-Level Architecture Overview {#high-level-arch}

This is the **full picture** of how all services connect. Clients never talk directly to services — they go through the **API Gateway**.

```mermaid
graph TD
    Client["📱 Client Apps\n(Web / Mobile / Seller Portal)"]
    Client --> APIGW["🛡️ API Gateway\n(Auth, Rate Limiting, Routing)"]

    APIGW --> CoreCommerce
    APIGW --> SearchDomain
    APIGW --> SellerDomain
    APIGW --> CustomerDomain

    subgraph CoreCommerce["1️⃣ Core Commerce Domain"]
        PS[Product Service]
        OS[Order Service]
        IBS[Inventory Service]
        PC[Payment Controller]
        PBS[Payment Backend]
    end

    subgraph SearchDomain["2️⃣ Search & Discovery"]
        SS[Search Service]
        AS[Advanced Search / AI]
    end

    subgraph SellerDomain["3️⃣ Seller Domain"]
        SBP[Seller Backend]
        BUS[Bulk Uploader]
        SBW[Seller Worker]
    end

    subgraph CustomerDomain["4️⃣ Customer & Support"]
        CSB[Customer Service Backend]
        CBS[Chat Backend]
    end

    subgraph OpsLogistics["5️⃣ Operations & Logistics"]
        LSB[Logistics Service]
        ThreePL[3PL Integration]
        FE[Fraud Engine]
    end

    subgraph Finance["6️⃣ Finance & Reporting"]
        ASB[Accounting Service]
        RBS[Report Service]
    end

    subgraph Infra["7️⃣ Infrastructure (Cross-cutting)"]
        Auth[Auth Service]
        NBS[Notifications Service]
        IPBS[Image Processing Service]
        LMS[Log Management]
    end

    %% Event Bus connections
    CoreCommerce -->|"📨 Kafka Events"| OpsLogistics
    CoreCommerce -->|"📨 Kafka Events"| Finance
    CoreCommerce -->|"📨 Kafka Events"| Infra

    %% External systems
    subgraph External["☁️ External Services"]
        PG[(PostgreSQL)]
        Redis[(Redis Cache)]
        Kafka[[Kafka Event Bus]]
        ES[(Elasticsearch)]
        SMS[SMS Gateway]
        Email[Email Gateway]
        CDN[CDN / S3 Storage]
    end

    Infra -.->|"Read/Write"| PG
    Infra -.->|"Cache"| Redis
    Infra -.->|"Publish/Subscribe"| Kafka
    SearchDomain -.->|"Full-text search"| ES
    NBS -.->|"Send SMS"| SMS
    NBS -.->|"Send Email"| Email
    IPBS -.->|"Store Media"| CDN
```

> [!NOTE]
> The **API Gateway** is the single entry point. It handles JWT verification, rate limiting, and routes requests to the right service. Services never expose their ports to the public internet.

---

## 4. Domain Breakdown — Every Service Explained {#domain-breakdown}

### 🛍️ Domain 1: Core Commerce

This is the **heartbeat** of the platform — the critical path for every purchase.

```mermaid
graph LR
    subgraph CoreCommerce["Core Commerce Domain"]
        PS["📦 Product Service\nManages catalog, attributes, categories"]
        OS["🧾 Order Service\nOrder lifecycle & state machine"]
        IBS["📊 Inventory Service\nStock levels, prevents overselling"]
        PC["💳 Payment Controller\nEntry point for payment requests"]
        PBS["🏦 Payment Backend\nIntegrates with payment gateways"]

        OS -->|"Check stock"| IBS
        OS -->|"Charge customer"| PC
        PC -->|"Process transaction"| PBS
    end
```

| Service                | Responsibility                                    | Database                   |
| ---------------------- | ------------------------------------------------- | -------------------------- |
| **Product Service**    | Product catalog, images, categories, attributes   | PostgreSQL + Redis (cache) |
| **Order Service**      | Create, update, cancel orders (state machine)     | PostgreSQL                 |
| **Inventory Service**  | Track stock, lock inventory on order              | PostgreSQL + Redis (locks) |
| **Payment Controller** | Accept payment request, return response to client | Redis (idempotency keys)   |
| **Payment Backend**    | Talk to Stripe/bKash/SSLCommerz, handle webhooks  | PostgreSQL                 |

---

### 🔍 Domain 2: Search & Discovery

Dedicated domain for helping users **find products fast**.

```mermaid
graph LR
    User["👤 User types 'Nike shoes'"]
    User --> SS[Search Service]
    SS -->|"Simple keyword match"| ES[(Elasticsearch Index)]
    SS --> AS[Advanced Search]
    AS -->|"AI ranking, filters, facets"| ES
    ES -->|"Returns ranked results"| SS
    SS --> User

```

- **Search Service**: Simple keyword search, autocomplete
- **Advanced Search**: Faceted filters (brand, price, rating), AI-powered ranking, personalized results

> [!TIP]
> Products are indexed into Elasticsearch **asynchronously** via Kafka events. When a seller updates a product, the Product Service publishes a `product.updated` event → Search Service consumes it and re-indexes.

---

### 🏪 Domain 3: Seller Domain

Everything the **vendor/seller** needs to manage their store.

```mermaid
graph TB
    SellerPortal[Seller Portal UI]
    SellerPortal --> SBP[Seller Backend]
    SBP --> SSV2[Seller Service V2\nOnboarding, profile, settings]
    SBP --> BUS[Bulk Uploader Service\nHandle large CSV/Excel imports]
    BUS -->|"Async job queue"| SBW[Seller Worker\nProcess uploads in background]
    SBP --> SABS[Seller Admin Backend\nInternal moderation tools]
```

**Real-World Example**: A seller uploads a CSV file with 5,000 products.

1. `Bulk Uploader Service` accepts the file and puts it in a **job queue**
2. `Seller Worker` picks up the job, validates rows, and publishes events to Kafka
3. `Product Service` consumes events and creates products
4. Seller gets an email notification when done

---

### 👥 Domain 4: Customer & Support

Manages the **buyer side** and customer service operations.

| Service                      | Responsibility                                                   |
| ---------------------------- | ---------------------------------------------------------------- |
| **Customer Service Backend** | User profiles, address book, order history, preferences          |
| **CS Backend Service**       | Support tickets, agent tools, resolution workflows               |
| **Chat Backend Service**     | Real-time chat (WebSocket) between customers and support/sellers |

---

### 🚚 Domain 5: Operations & Logistics

Handles the **physical movement** of goods and platform security.

```mermaid
graph LR
    OS[Order Service] -->|"order.confirmed event"| LSB
    subgraph Logistics
        LSB[Logistics Service\nInternal fulfillment]
        ThreePL[3PL Integration\nOutsourced shipping - Pathao, Steadfast]
        FE[Fraud Engine\nRisk scoring on orders & payments]
    end
    LSB -->|"If 3PL needed"| ThreePL
    FE -->|"Risk score"| OS
```

- **Fraud Engine**: Every order runs through ML-based risk scoring before payment is processed
- **3PL Integration**: Connects with external delivery partners via their APIs

---

### 💰 Domain 6: Finance & Reporting

The money flow and business intelligence layer.

```mermaid
graph LR
    CoreCommerce -->|"order.paid event"| ASB[Accounting Service\nLedger, seller payouts, reconciliation]
    CoreCommerce -->|"Various events"| RBS[Report Service\nAnalytics, dashboards, export]
    ASB --> DB[(Finance DB - PostgreSQL)]
    RBS --> DW[(Data Warehouse)]
```

---

### ⚙️ Domain 7: Infrastructure (Cross-cutting Concerns)

Services that **every other domain** depends on.

```mermaid
graph TD
    subgraph Infra["Infrastructure Layer"]
        Auth["🔐 Auth Service\nJWT issue/verify, OAuth2, RBAC"]
        NBS["🔔 Notifications Service\nSMS + Email orchestration"]
        IPBS["🖼️ Image Processing\nResize, compress, CDN upload"]
        LMS["📋 Log Management\nCentralized structured logs"]
        Admin["🛠️ Admin Backend\nGlobal platform settings"]
    end

    Auth --> Redis[(Redis — Token Store)]
    NBS --> SMS[SSLWireless SMS]
    NBS --> Email[ZeptoMail]
    IPBS --> S3[AWS S3 / CDN]
    LMS --> ES[(Elasticsearch — Logs)]
```

---

## 5. Key User Flows — Step-by-Step {#key-flows}

### 🛒 Flow 1: User Places an Order {#flow-order}

This is the most critical flow. Let's trace every step.

```mermaid
sequenceDiagram
    actor User as 👤 User (Browser/App)
    participant GW as 🛡️ API Gateway
    participant Auth as 🔐 Auth Service
    participant OS as 🧾 Order Service
    participant IBS as 📊 Inventory Service
    participant FE as 🕵️ Fraud Engine
    participant PC as 💳 Payment Controller
    participant Kafka as 📨 Kafka

    User->>GW: POST /orders (cart items, address)
    GW->>Auth: Validate JWT Token
    Auth-->>GW: ✅ Valid (userId = 42)

    GW->>OS: Create Order (userId=42, items, address)

    OS->>IBS: Lock inventory for items
    IBS-->>OS: ✅ Stock reserved

    OS->>FE: Risk check (userId, amount, address)
    FE-->>OS: ✅ Low risk (score: 0.12)

    OS->>PC: Request payment authorization
    PC-->>OS: ✅ Payment authorized (txnId: TXN789)

    OS->>OS: Create Order (status: CONFIRMED)
    OS->>Kafka: Publish "order.confirmed" event

    OS-->>GW: 201 Created (orderId: ORD-001)
    GW-->>User: ✅ Order placed successfully!

    Note over Kafka: Async consumers react to event
    Kafka-->>NBS: Send confirmation SMS/Email
    Kafka-->>LSB: Assign to logistics for pickup
    Kafka-->>ASB: Record sale in accounting
```

**What happens in plain English:**

1. User submits order → Gateway verifies their login token
2. Order Service starts the workflow
3. Inventory is **locked** (reserved) so no one else can buy the last item
4. **Fraud Engine** scores the order for risk
5. Payment is charged
6. Order is confirmed and an event is published to **Kafka**
7. Multiple services react **independently and asynchronously**: SMS sent, logistics notified, accounts updated

---

### 💳 Flow 2: Payment Processing {#flow-payment}

```mermaid
sequenceDiagram
    actor User
    participant PC as 💳 Payment Controller
    participant PBS as 🏦 Payment Backend
    participant Gateway as SSLCommerz / bKash
    participant OS as 🧾 Order Service
    participant Kafka

    User->>PC: Pay for Order ORD-001
    PC->>PC: Check idempotency key (prevent duplicate charge)
    PC->>PBS: Process payment (amount, method)
    PBS->>Gateway: Charge card/mobile wallet
    Gateway-->>PBS: ✅ Success (txnId: GW-XYZ)
    PBS-->>PC: Payment confirmed
    PC->>Kafka: Publish "payment.success" event
    Kafka-->>OS: Update order to PAID
    Kafka-->>NBS: Send payment receipt
```

> [!IMPORTANT]
> **Idempotency** is critical here. If the user clicks "Pay" twice, the system must not charge them twice. The Payment Controller stores a unique idempotency key in Redis for each request and rejects duplicates.

---

### 📦 Flow 3: Real-Time Inventory Update {#flow-inventory}

```mermaid
sequenceDiagram
    participant OS as Order Service
    participant IBS as Inventory Service
    participant Redis as Redis Cache
    participant PG as PostgreSQL

    OS->>IBS: Reserve 2x "Nike Air Max" (productId: 101)

    IBS->>Redis: DECR inventory:101 by 2 (atomic operation)
    Redis-->>IBS: New count = 8 ✅

    IBS->>PG: Write reservation record (async)
    PG-->>IBS: Saved

    IBS-->>OS: Reserved successfully

    Note over Redis: Stock count lives in Redis for speed
    Note over PG: PostgreSQL is the source of truth
```

**Why Redis for inventory?**

- `DECR` in Redis is **atomic** — even with 1,000 concurrent buyers, it will never go below 0
- PostgreSQL is updated asynchronously for durability
- This prevents the "overselling problem"

---

### 🔔 Flow 4: Notification Delivery {#flow-notification}

```mermaid
graph TD
    Kafka[["📨 Kafka Event Bus"]]

    Kafka -->|"order.confirmed"| NBS[Notification Service]
    Kafka -->|"order.shipped"| NBS
    Kafka -->|"payment.success"| NBS

    NBS --> Router{Notification Router}

    Router -->|"SMS preference"| SMSAdapter[SMS Adapter]
    Router -->|"Email preference"| EmailAdapter[Email Adapter]
    Router -->|"Push preference"| PushAdapter[Push Adapter]

    SMSAdapter --> SSLWireless[SSLWireless API]
    EmailAdapter --> ZeptoMail[ZeptoMail API]
    PushAdapter --> FCM[Firebase Cloud Messaging]
```

The Notification Service is a **pure consumer** — it only listens to Kafka events and never gets called directly by other services. This means you can update, restart, or even replace it without affecting the Order or Payment flow.

---

## 8. Communication Patterns {#communication}

The platform uses two types of communication between services:

```mermaid
graph TB
    subgraph Sync["🔗 Synchronous (REST/gRPC)"]
        direction LR
        OS1[Order Service] -->|"HTTP: Is stock available?"| IBS1[Inventory Service]
        IBS1 -->|"Response: Yes, 10 in stock"| OS1
        Note1["✅ Use when: You need an immediate answer\n❌ Risk: If Inventory is down, Order fails too"]
    end

    subgraph Async["📨 Asynchronous (Kafka Events)"]
        direction LR
        OS2[Order Service] -->|"Publish: order.confirmed"| K[Kafka]
        K -->|"Consume"| LSB2[Logistics Service]
        K -->|"Consume"| ASB2[Accounting Service]
        K -->|"Consume"| NBS2[Notification Service]
        Note2["✅ Use when: You don't need an immediate answer\n✅ Benefit: Services are fully decoupled"]
    end
```

### When to use each?

| Scenario                                  | Pattern                                                | Why                                                         |
| ----------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- |
| Check if email exists during signup       | **REST**                                               | Need immediate yes/no answer                                |
| Place an order                            | **REST** (for sync steps) + **Kafka** (for downstream) | Need confirmation, but logistics/notifications can be async |
| Bulk product reindex after catalog update | **Kafka**                                              | Fire-and-forget, Search Service handles it when ready       |
| Inter-service calls needing response      | **gRPC**                                               | Strongly typed, low latency, internal network               |

---

## 7. Data Management — Database per Service {#data-mgmt}

Each service **owns its own data**. No service reads another service's database directly.

```mermaid
graph TD
    subgraph "❌ WRONG — Shared Database (Monolith Anti-Pattern)"
        OS_W[Order Service] --> SharedDB[(Shared DB)]
        PS_W[Product Service] --> SharedDB
        IBS_W[Inventory Service] --> SharedDB
    end

    subgraph "✅ CORRECT — Database per Service"
        OS_C[Order Service] --> ODB[(Orders DB\nPostgreSQL)]
        PS_C[Product Service] --> PDB[(Products DB\nPostgreSQL + Redis)]
        IBS_C[Inventory Service] --> IDB[(Inventory DB\nPostgreSQL + Redis)]
        SS_C[Search Service] --> ES[(Elasticsearch\nSearch Index)]
    end
```

### Technology Choices

| Service                    | Database                   | Reason                             |
| -------------------------- | -------------------------- | ---------------------------------- |
| Order, Payment, Product    | **PostgreSQL**             | ACID transactions, relational data |
| Session, Cart, Rate Limits | **Redis**                  | Sub-millisecond reads, TTL support |
| Product Search             | **Elasticsearch**          | Full-text search, facets, ranking  |
| Logs & Metrics             | **Elasticsearch + Kibana** | Log analysis, dashboards           |
| Job Queues                 | **Redis / Kafka**          | Reliable async task processing     |

### The Saga Pattern — Distributed Transactions

> **Problem**: An order involves multiple services. What if payment succeeds but inventory reservation fails?

```mermaid
sequenceDiagram
    participant OS as Order Service (Saga Orchestrator)
    participant IBS as Inventory Service
    participant PBS as Payment Service

    OS->>IBS: Step 1: Reserve Inventory
    IBS-->>OS: ✅ Reserved

    OS->>PBS: Step 2: Process Payment
    PBS-->>OS: ❌ Payment Failed!

    Note over OS: Saga Rollback begins...
    OS->>IBS: Compensate: Release Inventory
    IBS-->>OS: ✅ Stock released
    OS->>OS: Mark Order as FAILED
```

The **Saga Pattern** solves this by defining a sequence of local transactions, each with a **compensating transaction** to undo if something fails downstream.

---

## 10. Database Schema — Deep Dive {#db-schema}

Each service owns its schema completely. Below are the key table definitions for the most critical services.

### Orders DB (PostgreSQL)

```sql
-- Core order record
CREATE TABLE orders (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL,
    status        VARCHAR(30) NOT NULL DEFAULT 'PENDING_PAYMENT',
    -- PENDING_PAYMENT | CONFIRMED | PROCESSING | SHIPPED | DELIVERED
    -- CANCELLED | RETURN_REQUESTED | REFUNDED | FAILED
    total_amount  NUMERIC(12, 2) NOT NULL,
    currency      CHAR(3) NOT NULL DEFAULT 'BDT',
    idempotency_key VARCHAR(128) UNIQUE NOT NULL,   -- prevents duplicate orders
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Line items for each order
CREATE TABLE order_items (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id   UUID NOT NULL,
    seller_id    UUID NOT NULL,
    quantity     INT NOT NULL CHECK (quantity > 0),
    unit_price   NUMERIC(10, 2) NOT NULL,
    total_price  NUMERIC(12, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

-- Full audit trail of every status change
CREATE TABLE order_status_history (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id   UUID NOT NULL REFERENCES orders(id),
    old_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    reason     TEXT,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common query patterns
CREATE INDEX idx_orders_user_id   ON orders(user_id);
CREATE INDEX idx_orders_status    ON orders(status);
CREATE INDEX idx_order_items_order ON order_items(order_id);
```

### Products DB (PostgreSQL)

```sql
CREATE TABLE products (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id    UUID NOT NULL,
    name         VARCHAR(500) NOT NULL,
    description  TEXT,
    category_id  UUID NOT NULL,
    base_price   NUMERIC(10, 2) NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE | INACTIVE | DELETED
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Flexible key-value attributes (color, size, material, etc.)
CREATE TABLE product_attributes (
    product_id   UUID NOT NULL REFERENCES products(id),
    attr_key     VARCHAR(100) NOT NULL,
    attr_value   VARCHAR(500) NOT NULL,
    PRIMARY KEY (product_id, attr_key)
);

-- Image URLs stored as array (actual files live in S3)
CREATE TABLE product_images (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id   UUID NOT NULL REFERENCES products(id),
    image_url    TEXT NOT NULL,        -- CDN URL
    is_primary   BOOLEAN DEFAULT FALSE,
    display_order INT DEFAULT 0
);

CREATE INDEX idx_products_seller   ON products(seller_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_status   ON products(status);
```

### Inventory DB (PostgreSQL + Redis)

```sql
CREATE TABLE inventory (
    product_id        UUID PRIMARY KEY,
    warehouse_id      UUID NOT NULL,
    total_stock       INT NOT NULL DEFAULT 0 CHECK (total_stock >= 0),
    reserved_stock    INT NOT NULL DEFAULT 0 CHECK (reserved_stock >= 0),
    -- available = total_stock - reserved_stock
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Log every reservation and release for auditability
CREATE TABLE inventory_transactions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id   UUID NOT NULL,
    order_id     UUID,
    type         VARCHAR(20) NOT NULL,  -- RESERVE | RELEASE | RESTOCK | ADJUST
    quantity     INT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Redis Key Pattern for Hot Inventory:**

```text
Key:   inventory:{productId}
Type:  String (integer)
Value: Available stock count (available = total - reserved)
TTL:   None (permanent, synced from PostgreSQL)

Operation: DECRBY inventory:P-101 2   → atomic, thread-safe reservation
           INCRBY inventory:P-101 2   → atomic release on cancel
```

> [!NOTE]
> The Redis count is the **real-time source of truth** for availability checks. PostgreSQL is the **durable source of truth** for the actual stock ledger. A background job syncs them every 60 seconds and on any discrepancy.

### Payments DB (PostgreSQL)

```sql
CREATE TABLE payments (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id          UUID NOT NULL,
    method            VARCHAR(30) NOT NULL,  -- bkash | card | cod | sslcommerz
    amount            NUMERIC(12, 2) NOT NULL,
    currency          CHAR(3) NOT NULL DEFAULT 'BDT',
    status            VARCHAR(20) NOT NULL,  -- PENDING | SUCCESS | FAILED | REFUNDED
    gateway_txn_id    VARCHAR(200),          -- External gateway reference
    idempotency_key   VARCHAR(128) UNIQUE NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    settled_at        TIMESTAMPTZ            -- When funds confirmed by gateway
);

CREATE INDEX idx_payments_order_id ON payments(order_id);
-- Unique partial index: only one SUCCESS payment per order
CREATE UNIQUE INDEX idx_payments_order_success
    ON payments(order_id) WHERE status = 'SUCCESS';
```

---

## 11. Resilience Patterns {#resilience}

### Circuit Breaker

Prevents a slow/failing service from crashing everything else.

```mermaid
stateDiagram-v2
    [*] --> CLOSED: System starts normally

    CLOSED --> CLOSED: Requests succeed ✅
    CLOSED --> OPEN: 5+ failures in 60 seconds ❌

    OPEN --> OPEN: All requests rejected immediately\n(Return fallback/cached response)
    OPEN --> HALF_OPEN: After 30 second timeout ⏱️

    HALF_OPEN --> CLOSED: Test request succeeds ✅
    HALF_OPEN --> OPEN: Test request fails ❌
```

**Real Example**: Payment gateway is slow during peak hours.

- Without circuit breaker: Every order hangs for 30 seconds, threads pile up, site crashes
- With circuit breaker: After 5 failures, the breaker opens → Orders get "Payment temporarily unavailable, try again" within milliseconds

### Rate Limiting at the API Gateway

```mermaid
graph LR
    Users["1000 req/sec from Users"] --> GW[API Gateway]
    GW --> RL{Rate Limiter\nRedis Token Bucket}
    RL -->|"Within limit"| Services[Backend Services]
    RL -->|"Exceeded: 429 Too Many Requests"| Block[🚫 Rejected]
```

### Retry with Exponential Backoff

When a transient failure occurs (network hiccup), retry intelligently:

```text
Attempt 1 → fails → wait 1s
Attempt 2 → fails → wait 2s
Attempt 3 → fails → wait 4s
Attempt 4 → success ✅
```

---

## 12. Infrastructure & Deployment {#infra}

### Container Orchestration with Kubernetes

Each microservice runs in its own **Docker container**, managed by Kubernetes.

```mermaid
graph TD
    subgraph K8s["☸️ Kubernetes Cluster"]
        subgraph NodeA["Node A (VM)"]
            P1["Pod: Order Service\n(3 replicas)"]
            P2["Pod: Inventory Service\n(2 replicas)"]
        end
        subgraph NodeB["Node B (VM)"]
            P3["Pod: Payment Service\n(2 replicas)"]
            P4["Pod: Auth Service\n(3 replicas)"]
        end
        LB["⚖️ Load Balancer\n(Distributes traffic across replicas)"]
        LB --> P1
        LB --> P3
    end
```

### CI/CD Pipeline

```mermaid
graph LR
    Dev[Developer pushes code] --> GH[GitHub]
    GH -->|Trigger| CI[CI Pipeline\nTest + Lint + Build]
    CI -->|Build| Docker[Docker Image]
    Docker -->|Push| Registry[Container Registry]
    Registry -->|Deploy| K8s[Kubernetes\nRolling Update]
    K8s -->|Monitor| Grafana[📊 Grafana + Prometheus]
```

### Observability Stack

```mermaid
graph TD
    Services[All Microservices]
    Services -->|"Structured Logs"| ELK["📋 ELK Stack\n(Elasticsearch + Kibana)"]
    Services -->|"Metrics"| Prometheus["📈 Prometheus"]
    Services -->|"Traces"| Jaeger["🔍 Jaeger\n(Distributed Tracing)"]
    Prometheus --> Grafana["📊 Grafana Dashboard"]
    Jaeger --> Grafana
```

**Distributed Tracing Example**: A single order request touches 6 services. Jaeger shows you the **full call chain** with timing for each hop — so you can pinpoint exactly which service is slow.

---

## 13. Trade-offs & Lessons Learned {#tradeoffs}

### The Good

| Benefit                    | How It Helps                                                       |
| -------------------------- | ------------------------------------------------------------------ |
| **Independent Scaling**    | Scale Payment Service 10x during sale without touching others      |
| **Independent Deployment** | Fix a bug in Notifications without redeploying the whole platform  |
| **Fault Isolation**        | Chat Service goes down → Orders still work perfectly               |
| **Tech Flexibility**       | Use Go for high-throughput services, Python for ML/fraud detection |
| **Team Autonomy**          | 6 teams work in parallel without blocking each other               |

### The Hard Parts

| Challenge                    | Solution                                                       |
| ---------------------------- | -------------------------------------------------------------- |
| **Distributed Transactions** | Saga Pattern with compensating transactions                    |
| **Data Consistency**         | Eventual consistency via Kafka events                          |
| **Service Discovery**        | Kubernetes DNS or Consul                                       |
| **Debugging**                | Distributed tracing (Jaeger), correlation IDs on every request |
| **Testing**                  | Contract testing (Pact), integration tests per service         |
| **Operational Complexity**   | Kubernetes, Helm charts, centralized config (Vault/ConfigMap)  |

> [!WARNING]
> **Don't start with microservices**. Most successful companies (Amazon, Netflix, Uber) started as monoliths and **evolved** to microservices as the team and traffic scaled. Starting with microservices too early adds enormous complexity for no benefit.

---

## 🗺️ Summary — The Big Picture

```mermaid
graph TD
    A["👤 User opens the app"]
    A --> B["🛡️ API Gateway checks JWT token"]
    B --> C["🛒 Browses products\n(Product Service + Elasticsearch)"]
    C --> D["📦 Adds to cart\n(Cart stored in Redis)"]
    D --> E["🧾 Places order\n(Order Service)"]
    E --> F["📊 Inventory locked\n(Inventory Service - Redis atomic decrement)"]
    F --> G["🕵️ Fraud check\n(Fraud Engine - ML risk score)"]
    G --> H["💳 Payment charged\n(Payment Backend - SSLCommerz/bKash)"]
    H --> I["📨 Kafka event published: order.confirmed"]
    I --> J1["🚚 Logistics notified\n(Logistics Service)"]
    I --> J2["📧 SMS + Email sent\n(Notification Service)"]
    I --> J3["📒 Finance recorded\n(Accounting Service)"]
    J1 --> K["📦 Package picked up and delivered"]
    K --> L["✅ User receives their order!"]
```

This is the complete journey of a single order — touching **10+ microservices**, using **4 external integrations**, and processing **3 async Kafka events**, all within a few seconds.

---

## 📖 Key Concepts Glossary

| Term                     | Meaning                                                                       |
| ------------------------ | ----------------------------------------------------------------------------- |
| **API Gateway**          | Single entry point that routes requests to the right service                  |
| **Kafka**                | Distributed message bus for async event-driven communication                  |
| **Saga Pattern**         | Distributed transaction handling with compensating rollbacks                  |
| **Circuit Breaker**      | Pattern to stop calling a failing service and return fallback                 |
| **Idempotency**          | Doing the same operation twice produces the same result (no double charges)   |
| **Eventual Consistency** | Data will be consistent across services — just not instantly                  |
| **Domain-Driven Design** | Organizing services around business domains (Orders, Payments, etc.)          |
| **Service Mesh**         | Infrastructure layer (Istio) handling mTLS, tracing, retries between services |
| **CQRS**                 | Command Query Responsibility Segregation — separate read and write models     |
| **Database per Service** | Each service owns its own database; no shared databases                       |

---

> ➡️ **Next:** [Case Study: Netflix Video Streaming](./03-netflix-video-streaming.md) — a similar event-driven architecture with extreme bandwidth requirements.
>
> 🔗 **Related:** [Level 6 — Microservices Patterns](../06-microservices/) | [Level 5 — Messaging & Kafka](../05-messaging/) | [Level 2 — Scalability](../02-scalability/)
