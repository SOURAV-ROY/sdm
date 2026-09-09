---
title: Insiders Guide
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# System Design Interview: An Insider's Guide

<DifficultyBadge level="advanced" />

> **"A system design interview is an open-ended conversation. There is no single correct answer. The goal is to evaluate your ability to navigate ambiguity, design scalable architectures, and articulate trade-offs."**

This guide provides a comprehensive framework to master the System Design Interview, acting as your ultimate "Insider's Guide." We will cover the definitive 4-Step Framework and apply it end-to-end to an excellent, concrete example: **Designing a URL Shortener**.

---

## The 4-Step Framework

Every successful system design interview follows a predictable rhythm. Memorize this framework to ensure you never get stuck.

```mermaid
flowchart TD
    S1["Step 1: Requirements Clarification\n(5-10 mins)"]
    S2["Step 2: Back-of-the-Envelope Estimation\n(5 mins)"]
    S3["Step 3: High-Level Design (HLD)\n(10-15 mins)"]
    S4["Step 4: Deep Dive & Trade-offs\n(15-20 mins)"]

    S1 --> S2 --> S3 --> S4

    style S1 fill:#6366f1,color:#fff,stroke:none
    style S2 fill:#8b5cf6,color:#fff,stroke:none
    style S3 fill:#ec4899,color:#fff,stroke:none
    style S4 fill:#f43f5e,color:#fff,stroke:none
```

### 1. Requirements Clarification

Never jump straight into drawing architecture. Ask targeted questions to define the problem scope.

- **Functional Requirements:** What does the system _do_? (e.g., "Users can upload photos", "Users can send messages").
- **Non-Functional Requirements:** How does the system _perform_? (e.g., "Highly available", "Low latency", "Eventual consistency").

### 2. Back-of-the-Envelope Estimation

Estimate scale to justify your architectural choices.

- **Traffic:** Requests per second (RPS), Read/Write ratio.
- **Storage:** How much data over 5-10 years?
- **Memory/Cache:** 80/20 rule (cache 20% of the daily read volume).

### 3. High-Level Design (HLD)

Draw the blueprint. Define APIs, Data Models, and the core architecture connecting the Client → Edge → Application → Database. Narrate a "Happy Path" request flow.

### 4. Deep Dive

Address the bottlenecks. If traffic spikes 100x, where does the system break? Discuss Database Sharding, Caching strategies, Message Queues for async processing, and explicitly state your trade-offs.

---

## Excellent Example: Design a URL Shortener (e.g., Bit.ly)

Let's apply the framework to one of the most common and illustrative interview questions.

> **Interviewer:** "Design a URL shortening service like Bit.ly."

---

### Step 1: Requirements Clarification

**Candidate:** "Before I design the architecture, I'd like to ask a few clarifying questions. Are we focusing just on shortening a URL and redirecting, or do we need analytics and user accounts?"
**Interviewer:** "Just core shortening, redirecting, and let's add custom aliases. Skip analytics."
**Candidate:** "Great. And what is the expected scale? How many URLs are generated per day?"
**Interviewer:** "Assume 100 million new URLs per day, and a 100:1 read-to-write ratio."

✅ **Scoped Requirements:**

- **Functional:**
  1. Given a long URL, generate a short URL (e.g., `sho.rt/abc123`).
  2. Redirect users to the original URL.
  3. Support custom aliases (e.g., `sho.rt/my-brand`).
- **Non-Functional:**
  1. Highly available (99.99%). Redirects must not fail.
  2. Extremely low latency for redirects (< 50ms).
  3. Short URLs cannot be predictable.

---

### Step 2: Back-of-the-Envelope Estimation

Based on 100M new URLs per day:

- **Writes (URL generation):** 100M / 24 / 3600 ≈ **1,160 requests/sec**
- **Reads (Redirects):** 100:1 ratio = 1,160 \* 100 ≈ **116,000 requests/sec**
- **Storage (10 years):** 100M _ 365 _ 10 = 365 Billion records. At ~500 bytes per record: 365B \* 500B ≈ **182 TB**

> [!TIP]
> **Estimation Takeaway:** This is a heavily **read-bound** system that will require aggressive caching. Furthermore, 182 TB of data means a single relational database instance won't suffice; we **must** shard our data.

---

### Step 3: High-Level Design (HLD)

#### 1. API Design

```http
POST /api/v1/urls
  Body: { "long_url": "https://example.com/very/long/article", "custom_alias": "my-article" }
  Response: { "short_url": "sho.rt/abc123" }

GET /{short_code}
  Response: HTTP 301 Redirect to long_url
```

_Note: We use HTTP 301 (Permanent Redirect) to allow browser caching, which reduces server load significantly compared to HTTP 302._

#### 2. Data Model

Because we need horizontal scalability for 182TB of data and we only do key-value lookups (no complex JOINs), a **NoSQL Database** (like DynamoDB or Cassandra) is the perfect choice.

```mermaid
erDiagram
    URL_MAPPING {
        string short_code PK "Partition Key (e.g. abc123)"
        string long_url "Original URL"
        timestamp created_at
    }
```

#### 3. Core Architecture

Here is the high-level architecture diagram demonstrating the write and read flows.

```mermaid
flowchart TD
    USER(["👤 User"])

    CDN["⚡ Edge / CDN\n(Caches hot redirects)"]
    LB["⚖️ Load Balancer"]

    subgraph APP["⚙️ Application Layer"]
        API["Web Servers\n(Stateless)"]
        IDG["ID Generator\n(Base62 Encoder)"]
    end

    subgraph DATA["💾 Data Layer"]
        CACHE["🔴 Redis Cache\n(LRU Eviction)"]
        DB[("🐘 NoSQL DB\n(Cassandra / DynamoDB)\nPartitioned by short_code")]
    end

    USER -->|"1. GET /abc123"| CDN
    CDN -->|"2. Cache Miss"| LB
    LB --> API
    API <-->|"3. Check Cache"| CACHE
    API <-->|"4. Read DB\n(if cache miss)"| DB
    API <-->|"POST /urls"| IDG

    style USER fill:#6366f1,color:#fff,stroke:none
    style CDN fill:#0ea5e9,color:#fff,stroke:none
    style APP fill:#f59e0b,color:#fff,stroke:none
    style DATA fill:#10b981,color:#fff,stroke:none
```

---

### Step 4: Deep Dive

This is where you show your seniority. The interviewer will ask you to zoom in on specific bottlenecks.

#### Deep Dive 1: How do we generate the Short Code?

This is the most critical technical challenge for a URL shortener.
If we use a hashing function (like MD5) and take the first 7 characters, we might experience **hash collisions**. Resolving collisions requires database lookups during writes, increasing latency.

**The Insider Solution: Base62 Encoding of an Auto-Incrementing ID**
Instead of hashing, we generate a unique, distributed integer ID (e.g., using Twitter Snowflake) and convert that base-10 number into base-62 [0-9, a-z, A-Z].

- A 7-character base-62 string supports `62^7 = 3.5 Trillion` unique URLs.
- Since the integer ID is guaranteed to be unique, the base-62 string is **guaranteed to be collision-free**. No database checks required!

```mermaid
flowchart LR
    A["Twitter Snowflake\n(Distributed ID Generator)"] -->|"Yields Unique ID:\n2009215674"| B["Base62 Conversion"]
    B -->|"Yields String:\n'abc1234'"| C["Short URL:\nsho.rt/abc1234"]

    style A fill:#dbeafe,stroke:#3b82f6
    style B fill:#fef3c7,stroke:#f59e0b
    style C fill:#d1fae5,stroke:#10b981
```

#### Deep Dive 2: Caching Strategy

At 116,000 reads per second, hitting the database for every redirect will melt the system.

- **What to cache:** The mapping of `short_code` -> `long_url`.
- **Where to cache:**
  1. **Browser Cache:** HTTP 301 responses are cached natively by the browser.
  2. **Edge/CDN:** Hot URLs (like a viral tweet) are cached at CloudFront/Fastly edge nodes.
  3. **Application Cache:** Redis clusters in our data center.
- **Eviction Policy:** Least Recently Used (LRU). We only cache the "hot" URLs since keeping 182TB in RAM is economically impossible.

#### Deep Dive 3: Database Scaling & Sharding

We have 182 TB of data. We will use a NoSQL database partitioned by the `short_code`.

- **Consistent Hashing:** We use consistent hashing to distribute the data evenly across hundreds of database nodes. When a request for `abc1234` comes in, the system hashes the string to determine exactly which database node holds that record, ensuring `O(1)` read performance regardless of how large the database grows.

---

## Wrap-Up & Trade-offs

At the end of the interview, summarize your design and proactively state your trade-offs.

> [!NOTE]
> **Candidate Summary:** "To summarize, we designed a highly scalable URL shortener. By using a Base62 encoding strategy fed by a distributed ID generator, we eliminated collision latency entirely. We addressed our massive read-heavy load (~116K RPS) by layering caching at the browser level (HTTP 301), CDN edge, and an internal Redis cluster. Finally, we mitigated storage bottlenecks by utilizing a NoSQL database partitioned via consistent hashing, allowing infinite horizontal scaling. A primary trade-off made was prioritizing Availability over strict Consistency (Eventual Consistency), which is acceptable for a URL redirector."

By structuring your interview this way—moving logically from requirements to scale, from blueprint to bottleneck—you demonstrate the exact traits that top tech companies look for in senior engineers.
