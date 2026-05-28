# 🏗️ System Design Mastery — Comprehensive Guide

> **Master system design from fundamentals to real-world architectures.** A complete, structured guide for software engineers to confidently design large-scale distributed systems used at companies like Google, Netflix, Uber, and Amazon.

<div align="center">

[![Level](https://img.shields.io/badge/Level-Beginner%20to%20Advanced-blue?style=flat-square)](https://souravsdm.vercel.app)
[![License](https://img.shields.io/badge/License-ISC-green?style=flat-square)](https://opensource.org/licenses/ISC)
[![Contributions](https://img.shields.io/badge/Contributions-Welcome-orange?style=flat-square)](https://github.com/SOURAV-ROY/sdm/pulls)
[![VitePress](https://img.shields.io/badge/Built%20with-VitePress-44A566?style=flat-square)](https://vitepress.dev)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=flat-square&logo=vercel)](https://souravsdm.vercel.app)

**[🚀 Live Site](https://souravsdm.vercel.app) · [📖 GitHub Repo](https://github.com/SOURAV-ROY/sdm) · [🗺️ Roadmap](./roadmap.md) · [⭐ Star Us](https://github.com/SOURAV-ROY/sdm)**

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Golden Rules for System Engineers](#-golden-rules-for-system-engineers)
- [Journey to Mastery (Flow Guide)](#-journey-to-mastery-flow-guide)
- [Learning Roadmap](#-learning-roadmap)
- [Repository Structure](#-repository-structure)
- [Getting Started](#-getting-started)
- [The 8-Step System Design Framework](#the-8-step-system-design-framework)
- [System Design Cheat Sheet](#-system-design-cheat-sheet)
- [How to Think Like a System Architect](#-how-to-think-like-a-system-architect)
- [How to Use This Repository](#-how-to-use-this-repository)
- [Technical Stack](#-technical-stack)
- [Build & Deployment](#-build--deployment)
- [Contributing](#-contributing)
- [License & Author](#-license--author)

---

## 💡 Overview

This repository is a **comprehensive, free, and open-source learning platform** dedicated to mastering system design. Whether you're preparing for technical interviews, building production systems, or deepening your architectural knowledge, this resource provides:

- ✅ **Structured Learning Path** - 10 progressive levels from fundamentals to advanced patterns
- ✅ **Real-World Case Studies** - In-depth analysis of Netflix, Uber, Twitter, WhatsApp, and more
- ✅ **Interactive Diagrams** - Mermaid visualizations for every concept
- ✅ **Interview Preparation** - Step-by-step frameworks and common mistakes to avoid
- ✅ **Practical Examples** - Actionable insights and design patterns
- ✅ **Always Updated** - Community contributions and latest best practices

### Who Should Use This?

| Role                     | Path                                                         |
| ------------------------ | ------------------------------------------------------------ |
| **New to System Design** | Start with Level 1-3 (Foundations → Scalability → Databases) |
| **Backend Engineers**    | Levels 3-6 (Databases → Caching → Messaging → Microservices) |
| **Interview Candidates** | Level 8 + Real-World Systems for targeted practice           |
| **Architects**           | Levels 6-10 (Microservices → Design Patterns → Monitoring)   |
| **Tech Leads**           | All levels + Design Patterns for architectural decisions     |

---

## ⚡ Golden Rules for System Engineers

> These are the non-negotiable principles that separate great system designers from average ones.

### 1. Always Start with Requirements, Never with Solutions

Before drawing a single box, ask: _Who uses this? What must it do? What are the performance constraints?_ Jumping to solutions without understanding the problem leads to overengineering.

### 2. Numbers Don't Lie — Estimate Everything

Back every design decision with math. If you say "we need caching," prove it:

- **DAU × requests/day = total RPS**
- **Object size × writes/day × retention = storage**
- **Bandwidth = RPS × average payload size**

### 3. No Silver Bullets — Everything is a Trade-off

| Decision           | You Gain                | You Lose               |
| ------------------ | ----------------------- | ---------------------- |
| SQL → NoSQL        | Horizontal scale        | ACID, complex queries  |
| Caching            | Speed                   | Consistency, staleness |
| Async queues       | Decoupling, resilience  | Latency, complexity    |
| Microservices      | Independent deployments | Operational overhead   |
| Strong consistency | Correctness             | Availability, latency  |

### 4. Design for Failure First

Assume every component **will** fail. Ask: _What happens when the DB goes down? When does a service crash? When the network partitions?_ Good systems degrade gracefully, not catastrophically.

### 5. Scale Incrementally — Don't Pre-Optimize

Start simple. A single server handles more than you think. Scale only when you have data showing you need to. Premature optimization is the root of all evil in distributed systems.

### 6. The Three Pillars of Production Systems

Every system you design must explicitly address:

- **📊 Observability**: Metrics, logging, distributed tracing
- **🔒 Security**: AuthN/AuthZ, encryption, rate limiting
- **🔧 Operability**: Deploy, rollback, runbooks

---

## 🗺️ Journey to Mastery (Flow Guide)

To make it easy to understand how to start and progress through this documentation, we have created a dedicated **Guide Life Flow**. This includes visual Mermaid diagrams and tailored learning paths for Beginners, Intermediate Engineers, and Interview Candidates.

👉 **[View the full Guide Life Flow here](./guidelife-flow.md)**

---

## 🗺️ Learning Roadmap

```
LEVEL 1 — Foundations
  ├── Networking basics, HTTP, DNS, Load Balancing
  ├── High-level architecture concepts
  ├── Design patterns fundamentals
  ├── What happens when you type google.com?
  ├── Proxy & Reverse Proxy
  ├── Server Crashes & Fault Tolerance
  ├── Clustering Fundamentals

LEVEL 2 — Scalability
  ├── Horizontal vs Vertical scaling
  ├── CAP Theorem & Trade-offs
  ├── Consistency models
  └── Scaling from 1 to 1 billion users

LEVEL 3 — Databases
  ├── SQL vs NoSQL comparison
  ├── Database sharding & replication
  ├── Indexing strategies
  └── Database management best practices

LEVEL 4 — Caching
  ├── Cache strategies & patterns
  ├── Redis architecture
  ├── CDN optimization
  └── Cache eviction policies

LEVEL 5 — Messaging & Queues
  ├── Event-driven architecture
  ├── Kafka & RabbitMQ basics
  ├── Dead letter queues
  └── Pub/Sub patterns

LEVEL 6 — Microservices
  ├── Service mesh concepts
  ├── API Gateway patterns
  ├── Circuit breaker pattern
  └── Service-to-service communication

LEVEL 7 — Real-World Systems
  ├── URL Shortener (tinyurl.com)
  ├── Twitter Clone (X)
  ├── Netflix architecture
  ├── Uber system design
  ├── WhatsApp infrastructure
  ├── Notification System (1B/day)
  ├── Instagram Architecture
  ├── Amazon E-commerce Scale
  ├── YouTube Video Platform
  ├── Google Search Architecture
  ├── GitHub Repository Hosting
  ├── TikTok Recommendation Engine
  ├── Candy Crush Saga at 1 Billion Users
  └── Airbnb Availability & Booking

LEVEL 8 — Case Studies
  ├── Interview framework & approach
  ├── Common mistakes & pitfalls
  ├── System design templates
  └── Discussion strategies

LEVEL 9 — Design Patterns
  ├── Architectural patterns
  ├── Distributed patterns
  ├── Performance patterns
  └── Reliability patterns

LEVEL 10 — Monitoring
  ├── System observability
  ├── Metrics & logging
  ├── Tracing & debugging
  └── Performance optimization

LEVEL 11 — Academic & PhD Research
  ├── Finding a Research Niche
  ├── Required Seminal Papers
  └── The Academic Publication Flow
```

---

## 📂 Repository Structure

```
sdm/
├── 01-foundations/                    # Core system design concepts
│   ├── README.md                     # Overview & syllabus
│   ├── networking.md                 # TCP/IP, HTTP, DNS basics
│   ├── dns-lookup.md                 # DNS resolution process
│   ├── load-balancing-algorithms.md  # LB strategies (Round Robin, Consistent Hash, etc.)
│   ├── high-level-architecture.md    # System design fundamentals
│   ├── design-patterns.md            # Common architectural patterns
│   ├── what-happens-when-you-type-google.md  # End-to-end request journey
│   ├── fault-tolerance-crashes.md    # Handling server failures
│   └── how-i-learned-system-design.md # Learning strategies
│
├── 02-scalability/                    # Scalability principles
│   ├── README.md                     # Overview
│   ├── scaling-1-to-1-billion.md     # Growth strategies
│   └── ...                           # Additional scalability topics
│
├── 03-databases/                      # Database systems
│   ├── README.md                     # Database overview
│   ├── database-management.md        # DB best practices
│   ├── database-sharding.md          # Sharding strategies
│   └── ...                           # SQL, NoSQL comparisons
│
├── 04-caching/                        # Caching strategies
│   ├── README.md                     # Caching fundamentals
│   ├── cdn-optimization.md           # CDN design & optimization
│   └── ...                           # Redis, cache patterns
│
├── 05-messaging/                      # Event-driven architectures
│   ├── README.md                     # Message systems overview
│   ├── dead-letter-queues.md         # DLQ patterns
│   └── ...                           # Kafka, RabbitMQ
│
├── 06-microservices/                  # Microservices architecture
│   ├── README.md                     # Microservices fundamentals
│   ├── grpc.md                       # RPC communication
│   └── ...                           # Service mesh, API gateway
│
├── 07-real-world-systems/             # Case studies of major systems
│   ├── url-shortener/README.md       # Design of URL shortening service
│   ├── twitter-clone/README.md       # Twitter/X system architecture
│   ├── netflix/README.md             # Netflix streaming platform
│   ├── uber/README.md                # Uber ride-sharing platform
│   ├── whatsapp/README.md            # WhatsApp messaging system
│   ├── notification-system/README.md # 1B/day Notification system
│   ├── instagram/README.md           # Instagram system architecture
│   ├── amazon/README.md              # Amazon e-commerce architecture
│   ├── youtube/README.md             # YouTube video platform design
│   ├── google-search/README.md       # Google Search architecture
│   ├── github/README.md              # GitHub repository infrastructure
│   ├── tiktok/README.md              # TikTok recommendation system
│   ├── candy-crush/README.md         # Candy Crush at 1B scale
│   └── airbnb/README.md              # Airbnb availability & booking

│
├── 08-case-studies/                   # Interview preparation
│   ├── interview-template.md         # Step-by-step approach framework
│   └── common-mistakes.md            # Pitfalls & how to avoid them
│
├── 09-design-patterns/                # Advanced patterns
│   ├── README.md                     # Design patterns overview
│   └── ...                           # Architectural patterns, reliability patterns
│
├── 10-monitoring/                     # Observability & monitoring
│   ├── README.md                     # Monitoring fundamentals
│   └── ...                           # Metrics, logging, tracing
│
├── 11-academic-research/              # Path to a PhD in Systems
│   ├── README.md                     # Research flow & material
│
├── .vitepress/                        # VitePress configuration
│   ├── config.ts                     # Site configuration (sidebar, search, mermaid)
│   ├── theme/index.ts                # Custom theme settings
│   └── theme/custom.css              # Custom styling
│
├── public/                            # Static assets (logo, images)
│   └── logo.png                      # Site logo
│
├── .github/workflows/                 # CI/CD pipelines
│   └── vercel-deploy.yml             # Automated deployment to Vercel
│
├── index.md                           # Home page (VitePress home layout)
├── roadmap.md                         # Interactive learning roadmap
├── roadmap.html                       # Standalone roadmap (HTML version)
│
├── package.json                       # Project dependencies & scripts
├── .vitepress/config.ts              # VitePress configuration
├── .prettierrc                        # Code formatting rules
└── README.md                          # This file
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x or **yarn**
- **Git** (for cloning & contributions)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/SOURAV-ROY/sdm.git
   cd sdm
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Start a development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:5173](http://localhost:5173) in your browser.

4. **Build for production**

   ```bash
   npm run build
   ```

5. **Preview production build**
   ```bash
   npm run preview
   ```

---

## 🔑 The 8-Step System Design Framework

When asked to design any system in an interview or real project, follow this systematic approach:

### Step-by-Step Breakdown

| Step                        | Focus                            | Key Questions                                                               |
| --------------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| **1. Clarify Requirements** | Functional + Non-functional      | Who are the users? What features needed? Latency, throughput, consistency?  |
| **2. Estimate Scale**       | Users, RPS, Storage, Bandwidth   | Daily/monthly active users? Concurrent connections? Data size? Growth rate? |
| **3. High-Level Design**    | System components & flow         | What are the main services? How do they interact? Where are bottlenecks?    |
| **4. Deep Dive**            | Database design, APIs, data flow | Schema design? Primary keys? Indexing? API endpoints? Data models?          |
| **5. Scalability**          | Handle 10x, 100x load            | How to scale databases? Cache layers? Load balancing? Replication?          |
| **6. Reliability**          | Fault tolerance, redundancy      | How to handle failures? Backup strategies? Monitoring? Alerting?            |
| **7. Trade-offs**           | Analyze sacrifices               | Why NoSQL over SQL? Cache vs accuracy? Strong vs eventual consistency?      |
| **8. Final Review**         | Optimization & improvements      | Any bottlenecks? Can we optimize further? What would we do next?            |

### Framework in Action — URL Shortener Example

| Step           | What You Say in an Interview                                                                 |
| -------------- | -------------------------------------------------------------------------------------------- |
| 1. Clarify     | "Is this read-heavy or write-heavy? Do we need analytics? Custom aliases?"                   |
| 2. Estimate    | "100M DAUs, 100:1 read/write = 100K reads/s, ~1KB per URL = 100GB storage/year"              |
| 3. HLD         | "Client → API Gateway → App Server → DB. Reads via Cache layer (Redis)."                     |
| 4. Deep Dive   | "URL table: (id, short_code, original_url, user_id, created_at). Use Base62 encoding."       |
| 5. Scalability | "Shard DB by short_code hash. Cache top 20% URLs (handles 80% traffic)."                     |
| 6. Reliability | "Multi-region replication, health checks, circuit breakers on downstream calls."             |
| 7. Trade-offs  | "Chose NoSQL for write scalability over ACID guarantees. Eventual consistency on analytics." |
| 8. Review      | "Add rate limiting to prevent abuse. Geo-routing for lower latency."                         |

---

## 📋 System Design Cheat Sheet

> Quick-reference for the most commonly tested concepts.

### When to Use What — Database Cheat Sheet

| Use Case                      | Best Choice              | Why                 |
| ----------------------------- | ------------------------ | ------------------- |
| User profiles, orders         | **PostgreSQL / MySQL**   | ACID, complex joins |
| Social graph, relationships   | **Neo4j**                | Graph traversal     |
| Product catalog, content      | **MongoDB**              | Flexible schema     |
| Session storage, leaderboards | **Redis**                | In-memory, fast     |
| Time-series (metrics, logs)   | **InfluxDB / Cassandra** | Write-optimized     |
| Search / autocomplete         | **Elasticsearch**        | Full-text search    |
| Blob storage (images, video)  | **S3 / GCS**             | Object storage      |

### Caching Decision Tree

```
Is the data read frequently but written rarely?
  └─ YES → Cache it!
      ├── Data changes rarely → Long TTL (hours/days)
      ├── Data changes often → Short TTL + Cache-aside pattern
      └── Must be real-time → Skip cache OR use write-through
  └─ NO  → Don't cache. Complexity isn't worth it.
```

### Load Balancing Algorithms at a Glance

| Algorithm                | Best For                            | Avoid When                      |
| ------------------------ | ----------------------------------- | ------------------------------- |
| **Round Robin**          | Stateless services, equal capacity  | Sessions, stateful services     |
| **Least Connections**    | Long-lived connections (WebSockets) | Short-lived HTTP requests       |
| **Consistent Hashing**   | Caching, DB sharding                | Heterogeneous server capacities |
| **IP Hash**              | Sticky sessions needed              | Dynamic server fleets           |
| **Weighted Round Robin** | Mixed-capacity servers              | All servers are identical       |

### CAP Theorem — Practical Cheat Sheet

| System Type                              | Prioritizes                   | Example Systems              |
| ---------------------------------------- | ----------------------------- | ---------------------------- |
| **CP** (Consistent + Partition Tolerant) | Correctness over availability | HBase, Zookeeper, etcd       |
| **AP** (Available + Partition Tolerant)  | Availability over consistency | Cassandra, DynamoDB, CouchDB |
| **CA** (Consistent + Available)          | Only works without partitions | Single-node RDBMS (MySQL)    |

> **Key Insight**: In distributed systems, network partitions are inevitable. You always choose between CP or AP.

### Message Queue Selection Guide

| Need                            | Tool                     | Why                                 |
| ------------------------------- | ------------------------ | ----------------------------------- |
| High throughput event streaming | **Apache Kafka**         | Persistent, replayable, partitioned |
| Task queues (jobs, emails)      | **RabbitMQ / SQS**       | Lightweight, flexible routing       |
| Real-time pub/sub               | **Redis Pub/Sub**        | Ultra-low latency                   |
| Exactly-once semantics          | **Kafka + transactions** | Strong delivery guarantees          |

### 🇧🇩 Dead Letter Queue (DLQ) - সহজ বাংলায়

**Dead Letter Queue (DLQ)** হলো মেসেজিং সিস্টেমের (যেমন: AWS SQS, RabbitMQ, Kafka) একটি প্যাটার্ন। এটি মূলত ব্যর্থ বা এরর হওয়া মেসেজগুলোর জন্য একটি "ডাস্টবিন" বা "রিজার্ভ এরিয়া", যাতে মেসেজগুলো হারিয়ে না যায় এবং মেইন সিস্টেম ব্লক না করে।

**কেন মেসেজ DLQ-তে যায়?**
১. **Max Retries Exceeded:** কনজিউমার নির্দিষ্ট সংখ্যকবার চেষ্টা করার পরও প্রসেস করতে ব্যর্থ হলে।
২. **Message Format Error:** মেসেজের ডাটা বা পেলোড (Payload) ফরম্যাট ভুল থাকলে।
৩. **Message Expiration (TTL):** কিউতে মেসেজটি অনেকক্ষণ পড়ে থাকার কারণে তার মেয়াদ শেষ হয়ে গেলে।

> 💡 **বাস্তব উদাহরণ:** ফুড ডেলিভারি অ্যাপে ইনভ্যালিড ফোন নাম্বারের কারণে কনফার্মেশন SMS পাঠানো বারবার ব্যর্থ হলে, মেসেজটি DLQ-তে চলে যায়। এতে মেইন কিউ ব্লক হয় না এবং অন্য গ্রাহকরা ঠিকমতো SMS পায়।

---

## 🧠 How to Think Like a System Architect

> Mental models that transform how you approach any system design problem.

### Mental Model 1: The Bottleneck First Principle

Every system has **one** primary bottleneck at any given scale. Find it, fix it, then find the next one.

- At 1K RPS → Application server is the bottleneck
- At 10K RPS → Database becomes the bottleneck → Add read replicas, cache
- At 100K RPS → Cache becomes the bottleneck → Horizontal shard, CDN
- At 1M RPS → Network/IO is the bottleneck → Edge computing, geo-distribution

### Mental Model 2: The 80/20 Rule of Traffic

In almost every system:

- **20% of data** accounts for **80% of traffic** → Cache that 20%
- **20% of users** generate **80% of writes** → Rate-limit them
- **20% of endpoints** get **80% of requests** → Optimize those paths first

### Mental Model 3: Synchronous vs. Asynchronous Thinking

```
Ask: "Does the user need to wait for this to complete?"
  └─ YES (payment confirmation, auth) → Synchronous, strong consistency
  └─ NO  (email notification, log processing) → Asynchronous, eventual consistency
```

Pushing work to async queues is one of the highest-leverage optimizations in distributed systems.

### Mental Model 4: Data Locality

The closer data is to compute, the faster the system:

```
L1 Cache → L2 Cache → RAM → SSD → HDD → Local Network → Cross-DC → Cross-Region
   1ns       4ns      100ns   1µs   10µs      1ms           10ms        100ms
```

Design so that hot data lives in the fastest tier for your latency SLA.

### Mental Model 5: Failure Modes Taxonomy

Classify every failure your system can experience:
| Failure Type | Example | Defense |
| --- | --- | --- |
| **Transient** | Network blip | Retry with exponential backoff |
| **Permanent** | Disk failure | Replication, failover |
| **Correlated** | DC power outage | Multi-region deployment |
| **Cascading** | Slow DB → timeouts → overload | Circuit breakers, bulkheads |
| **Byzantine** | Corrupted data | Checksums, idempotency |

---

## 📖 How to Use This Repository

### Learning Paths by Role

#### For **Beginners** (0-2 years experience)

1. Start with **Level 1: Foundations** to learn core concepts
2. Read through "What happens when you type google.com?"
3. Study **Level 2: Scalability** and CAP Theorem
4. Then explore **Level 3: Databases**
5. Build confidence with real-world systems in **Level 7**

**Estimated time**: 4-6 weeks (2-3 hours/week)

#### For **Intermediate Engineers** (2-5 years)

1. Skip Level 1-2, start with **Level 3: Databases**
2. Deep dive into **Level 4: Caching** patterns
3. Master **Level 5: Messaging & Queues** for event-driven systems
4. Study **Level 6: Microservices** architecture
5. Practice with **Level 7: Real-World Systems** case studies

**Estimated time**: 3-4 weeks (4-5 hours/week)

#### For **Interview Preparation**

1. Quick review of **Level 1-2** (skip if familiar)
2. Focus on **Level 7: Real-World Systems** (practice 5-10 systems)
3. Study **Level 8: Case Studies** framework and common mistakes
4. Do mock interview practice
5. Review **Level 9: Design Patterns** for advanced concepts

**Estimated time**: 2-3 weeks (5-6 hours/week)

#### For **Tech Leads & Architects**

1. Review all levels for context
2. Focus on **Level 6: Microservices** for system organization
3. Master **Level 9: Design Patterns** for architectural decisions
4. Study **Level 10: Monitoring** for production systems
5. Use content for team knowledge sharing

**Estimated time**: Ongoing (2-3 hours/week for depth)

### Better Learning Tips

✅ **Do read the fundamentals** - Don't skip Level 1, consistency models matter
✅ **Draw diagrams** - Visualize systems, use the Mermaid examples as templates
✅ **Take notes** - Write your own design templates based on frameworks
✅ **Practice systems repeatedly** - Design URL Shortener 3-5 times, improve each time
✅ **Engage in discussions** - Explain designs to peers for deeper understanding
✅ **Check out real implementations** - Reference GitHub repos implementing these patterns

❌ **Don't memorize** - Focus on understanding trade-offs and reasoning
❌ **Don't skip scalability** - Always ask "what if we had 10x load?"
❌ **Don't give up on hard concepts** - CAP Theorem takes time, revisit it
❌ **Don't design in isolation** - Always consider monitoring, deployment, operations

---

## 🛠️ Technical Stack & Architecture

### Technology Stack

| Category                  | Technology               | Version   | Purpose                                      |
| ------------------------- | ------------------------ | --------- | -------------------------------------------- |
| **Static Site Generator** | VitePress                | 1.6.4     | Fast, modern documentation site builder      |
| **Frontend Framework**    | Vue                      | 3.5.30    | Reactive UI components & interactivity       |
| **Language**              | TypeScript               | 5.9.3     | Type-safe configuration & development        |
| **Diagrams**              | Mermaid                  | 10.9.5    | Flow charts, sequence diagrams, architecture |
| **Mermaid Plugin**        | vitepress-plugin-mermaid | 2.0.17    | Seamless Mermaid integration in VitePress    |
| **Code Formatter**        | Prettier                 | 3.8.1     | Consistent code & markdown formatting        |
| **Node Runtime**          | Node.js                  | >= 18.x   | JavaScript runtime                           |
| **Build Tool**            | Vite                     | (bundled) | Ultra-fast build tool                        |

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser / Client                         │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│     VitePress Static Site (SPA) + Mermaid Diagrams          │
│               (.vitepress/dist build output)                │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│              Deployment Platform (Vercel)                   │
│        CDN + Edge Functions + Caching                       │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    GitHub Repository                        │
│     (Source control, CI/CD pipelines, version history)      │
└─────────────────────────────────────────────────────────────┘
```

### Project Structure Explanation

```
sdm/
├── Content Directories (01-10)     ← Markdown lesson files
├── .vitepress/                     ← VitePress configuration
│   ├── config.ts                   ← Main config (routing, plugins)
│   ├── theme/index.ts              ← Theme customization
│   ├── theme/custom.css            ← Custom styles
│   └── dist/                       ← Production build output
├── public/                         ← Static assets (images, logo)
├── .github/workflows/              ← GitHub Actions CI/CD
├── index.md                        ← Landing page
└── package.json                    ← Dependencies & npm scripts
```

---

## 🚀 Build & Deployment

### Available npm Scripts

```bash
# Development
npm run dev              # Start VitePress dev server (http://localhost:5173)
npm run build            # Production build (Vercel / CI)
npm run build:local      # Format with Prettier, then build
npm run preview          # Preview production build locally

# Code Quality
npm run format           # Format all markdown, JS, JSON with Prettier
npm run format:check     # Check if files are formatted correctly

# CI/CD (Automatic)
# Vercel deploys on push to 'sourav' branch via GitHub Actions
```

### Local Development Workflow

```bash
# 1. Clone and set up
git clone https://github.com/SOURAV-ROY/sdm.git
cd sdm
npm install

# 2. Create a new branch for your changes
git checkout -b feature/your-feature

# 3. Start dev server (auto-reloads on file changes)
npm run dev

# 4. Edit markdown files in any level directory
# Changes appear instantly in browser

# 5. Format and commit
npm run format
git add .
git commit -m "feat: add new content"
git push origin feature/your-feature

# 6. Create a Pull Request on GitHub
```

### Deployment Platforms

#### **Vercel Deployment** (Current)

- **Branch**: `sourav` (default)
- **Build Command**: `npm run build`
- **Output Directory**: `.vitepress/dist`
- **Automatic**: Deploys on every push to `sourav` branch
- **Live URL**: https://souravsdm.vercel.app

#### **GitHub Pages** (Alternative)

```bash
# Manual deployment
npm run build
# Commit .vitepress/dist to gh-pages branch
git subtree push --prefix .vitepress/dist origin gh-pages
```

#### **Local Deployment** (Testing)

```bash
npm run preview  # Serves .vitepress/dist locally
# Open http://localhost:4173
```

---

## 📝 Contributing

We welcome contributions! Whether it's fixing typos, adding content, or improving diagrams, every contribution helps the community.

### How to Contribute

1. **Fork the repository**

   ```bash
   git clone https://github.com/YOUR_USERNAME/sdm.git
   cd sdm
   ```

2. **Create a feature branch**

   ```bash
   git checkout -b feature/add-new-topic
   ```

3. **Make your changes**
   - Add/edit Markdown files in the appropriate level directories
   - Follow the existing Markdown structure and formatting
   - Add Mermaid diagrams where helpful

4. **Format your code**

   ```bash
   npm run format
   ```

5. **Push and create Pull Request**
   ```bash
   git add .
   git commit -m "feat: add comprehensive XYZ guide"
   git push origin feature/add-new-topic
   ```

### Content Guidelines

✅ **Good contributions**:

- Clear, concise explanations with examples
- Mermaid diagrams for visual concepts
- References to real-world implementations
- Proper Markdown formatting
- No grammatical errors

❌ **Avoid**:

- Overly long paragraphs without structure
- Promotional content or spam
- Untested information
- Broken links or outdated references

### Issues & Discussions

- **Found a bug?** → Open an issue with details
- **Want to suggest content?** → Open a discussion
- **Need clarification?** → Ask in issues

---

## ❓ FAQ

### Q: Which level should I start with?

**A**: Start with **Level 1: Foundations** unless you already understand networking and distributed systems. Everyone needs foundational knowledge to understand higher levels.

### Q: Is this free?

**A**: Yes, completely free and open-source under the ISC license. No hidden costs or premium content.

### Q: How long will it take to complete?

**A**: Depends on your background. Beginners: 4-6 weeks (2-3 hours/week). Experienced: 2-3 weeks (4-5 hours/week).

### Q: Can I use this for interview prep?

**A**: Absolutely! Level 8 (Case Studies) is specifically designed for interview preparation. Practice the real-world systems multiple times.

### Q: Are there real code examples?

**A**: No, this is theory and high-level design focused. For implementations, check the resources section for GitHub repositories.

### Q: Can I offline the content?

**A**: Yes! Clone the repository and run `npm run build`, then open `.vitepress/dist/index.html` in your browser.

### Q: How often is this updated?

**A**: Content is updated regularly based on community feedback and new technologies. The latest updates are in the main branch.

### Q: Is there a video version?

**A**: Not currently, but the Markdown content is compatible with PDF generators if you need offline reading.

### Q: Can I translate this?

**A**: Contributions with translations are welcome! Open an issue to discuss translation to other languages.

---

## 🔗 Resources & References

### Related Learning Resources

- [System Design Primer](https://github.com/donnemartin/system-design-primer) - Detailed reference guide
- [Grokking System Design Interview](https://www.educative.io/courses/grokking-the-system-design-interview) - Interactive course
- [High Scalability Blog](http://highscalability.com/) - Case studies and architecture blogs
- [NGINX Blog](https://www.nginx.com/blog/) - Load balancing and web architecture

### Technology Documentation

- [Redis Documentation](https://redis.io/documentation) - Caching & data structures
- [Kafka Documentation](https://kafka.apache.org/documentation/) - Message streaming
- [PostgreSQL Docs](https://www.postgresql.org/docs/) - Relational databases
- [MongoDB Manual](https://docs.mongodb.com/manual/) - Document databases

### Real-World Architectures

- [AWS Architecture](https://aws.amazon.com/architecture/) - Cloud design patterns
- [Google Cloud Solutions](https://cloud.google.com/solutions) - Large-scale systems
- [LinkedIn Engineering Blog](https://engineering.linkedin.com/blog) - Production systems
- [Netflix Tech Blog](https://netflixtechblog.com/) - Streaming architecture

### Books Worth Reading

- "Designing Data-Intensive Applications" by Martin Kleppmann
- "The Art of Scalability" by Martin Abbott & Michael Fisher
- "Building Microservices" by Sam Newman
- "Site Reliability Engineering" by Google

---

## 📊 Project Stats

| Metric                         | Value |
| ------------------------------ | ----- |
| **Total Levels**               | 11    |
| **Total Markdown Files**       | 50+   |
| **Total Lines of Content**     | 5000+ |
| **Real-World Systems Covered** | 14+   |
| **Code Examples & Diagrams**   | 100+  |
| **Interview Frameworks**       | 3     |
| **Last Updated**               | 2026  |
| **License**                    | ISC   |

---

## 📄 License & Author

### License

This project is licensed under the **ISC License** - You can freely use, modify, and distribute this content.

```
ISC License (ISC)

Copyright (c) 2024-2026 Sourav Roy

Permission to use, copy, modify, and/or distribute this software for any purpose with or
without fee is hereby granted, provided that the above copyright notice and this permission
notice appear in all copies.
```

### Author

**2024-2026 Contributions by**: Sourav Roy  
📧 **Email**: [Check GitHub profile](https://github.com/SOURAV-ROY)  
💼 **GitHub**: [@SOURAV-ROY](https://github.com/SOURAV-ROY)  
🐦 **Twitter**: [@SouravRoy](https://twitter.com/SouravRoy)

### Contributors

We appreciate all contributions! See [GitHub Contributors Page](https://github.com/SOURAV-ROY/sdm/contributors) for the full list.

---

## 🙏 Show Your Support

If this repository has helped you by saving time, improving your interview preparation, or deepening your system design knowledge:

- **⭐ Star this repository** - It helps others discover this resource
- **🐦 Share on social media** - Help spread the word
- **💬 Provide feedback** - Open issues or discussions with suggestions
- **🤝 Contribute** - Add content, fix typos, improve diagrams
- **📢 Recommend to friends** - Share with engineers who need help

---

## 🚀 Next Steps

1. **Choose your learning path** based on your experience level
2. **Start with Level 1** or jump to a level that interests you
3. **Take notes and draw diagrams** as you learn
4. **Apply knowledge** to real projects or interview prep
5. **Contribute** feedback or improvements back to the community

---

## 📞 Get Help

- 🐛 **Bug Reports**: Open an [Issue](https://github.com/SOURAV-ROY/sdm/issues)
- 💬 **Discussions**: Start a [Discussion](https://github.com/SOURAV-ROY/sdm/discussions)
- 🔗 **Pull Requests**: Submit a [PR](https://github.com/SOURAV-ROY/sdm/pulls)
- 📧 **Direct Contact**: Check GitHub profile for emails/socials

---

## 📚 Version History

| Version | Date | Changes                                         |
| ------- | ---- | ----------------------------------------------- |
| 1.0.0   | 2024 | Initial release with 8 levels                   |
| 1.1.0   | 2025 | Added Level 9 & 10, improved diagrams           |
| 1.2.0   | 2026 | Enhanced real-world systems, monitoring content |

---

## ⚡ Pro Tips for Success

### 📚 Study Effectively

- ✅ **Read one level per week** — depth beats breadth; understand, don't skim
- ✅ **Design from memory** — after reading, close the guide and redraw the system
- ✅ **The Feynman Technique** — explain the concept to a rubber duck; if you can't, you don't know it
- ✅ **Keep a design journal** — write one-page summaries of every system you study
- ✅ **Build a concept map** — connect ideas: how does CAP Theorem affect your DB choice?
- ✅ **Revisit hard concepts** — CAP Theorem, consensus (Raft/Paxos), and distributed transactions need multiple passes

### 🎯 Interview Preparation — Level-Specific Tips

**Week 1 — Framework Mastery**

- Memorize and internalize the **8-Step Framework** above
- Practice estimations: DAU → RPS → Storage → Bandwidth for any system
- Study the cheat sheets in this README until they're automatic

**Week 2 — System Practice**

- Design these 5 systems using the 8-step framework:
  1. URL Shortener (simpler, great for practicing estimation)
  2. Twitter Feed (complex read path, fan-out problem)
  3. WhatsApp (real-time messaging, presence indicators)
  4. Uber (geo-spatial data, matching problem)
  5. Netflix (video streaming, CDN strategy)

**Week 3 — Polish & Refine**

- ✅ Record yourself for 45 minutes per system (simulate the actual interview)
- ✅ Time-box each step: 5 min clarify, 5 min estimate, 10 min HLD, 15 min deep dive, 10 min trade-offs
- ✅ Always ask clarifying questions before drawing — interviewers reward this
- ✅ Speak your reasoning aloud: _"I'm choosing Cassandra here because we prioritize write throughput over ACID"_
- ✅ Proactively identify bottlenecks: _"The DB will be the bottleneck at 100K RPS, so I'll add a read replica"_

### 🏭 Real-World Application

- ✅ **Run your next design review** using the 8-step framework as the agenda
- ✅ **Create an Architecture Decision Record (ADR)** for every major system decision at work
- ✅ **Mentor juniors** by walking them through systems you've studied here
- ✅ **Read engineering blogs** from the companies whose systems you study (Netflix, Uber, Slack)
- ✅ **Contribute back** — if you learn something new, open a PR and share it

---

<div align="center">

### **Start your system design mastery journey today!**

[🚀 Get Started](./01-foundations/README.md) • [📖 Full Roadmap](./roadmap.md) • [🌐 Live Site](https://souravsdm.vercel.app)

Made with ❤️ by [Sourav Roy](https://github.com/SOURAV-ROY)

</div>
