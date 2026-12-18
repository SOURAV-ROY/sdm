---
title: README
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# System Design Interview Crack in FAANG

<DifficultyBadge level="advanced" />

Cracking a System Design interview at a FAANG (Facebook/Meta, Amazon, Apple, Netflix, Google) company or any top-tier tech firm requires more than just technical knowledge. It requires a structured approach to problem-solving, strong communication skills, and the ability to navigate ambiguity.

> 🌟 **Start Here:** Read the **[Insider's Guide to System Design](insiders-guide.md)** for a complete end-to-end framework walkthrough featuring an excellent URL Shortener example with detailed diagrams.

This guide provides a comprehensive framework to approach and ace your system design interviews.

## 1. The Interview Structure

A typical system design interview lasts 45 to 60 minutes. The structure generally follows this timeline:

1.  **Requirements Clarification (5-10 mins):** Understand the problem, clarify ambiguities, and define the scope.
2.  **Back-of-the-Envelope Estimation (5 mins):** Estimate scale, throughput, and storage requirements. (Optional, depending on the interviewer and company).
3.  **High-Level Design (10-15 mins):** Propose a core architecture with key components (APIs, databases, core services).
4.  **Deep Dive & Detailed Design (15-20 mins):** Address bottlenecks, discuss trade-offs, and refine specific components.
5.  **Wrap-Up (5 mins):** Summarize, discuss potential future improvements, and ask questions.

## 2. The Step-by-Step Framework (The 4-Step Approach)

To ensure you stay on track, follow a structured framework. A widely accepted framework is the 4-step approach:

### Step 1: Understand the Problem and Establish Design Scope

_Never jump straight into the design._ This is a major red flag.

- **Ask Clarifying Questions:**
  - What are the core features we need to build?
  - Who are the users? How many users do we have?
  - What is the expected read-to-write ratio?
  - Are there any specific latency or consistency requirements?
- **Define Functional Requirements:** E.g., "Users can post tweets," "Users can follow others," "Users can view a timeline."
- **Define Non-Functional Requirements:** E.g., "Highly available," "Low latency (under 200ms)," "Eventual consistency is acceptable."

### Step 2: Propose High-Level Design and Get Buy-In

Sketch out the core components to solve the functional requirements.

- **Define APIs:** What are the core API endpoints? (e.g., `POST /tweet`, `GET /timeline`).
- **Data Model:** What are the key database tables and their relationships? (e.g., `User`, `Tweet`, `Follow`). Choose between SQL and NoSQL based on requirements.
- **Draw the Core Architecture:** Draw the happy path. Include the Client, Load Balancer, Web/App Servers, and Database.

### Step 3: Design Deep Dive

This is where you demonstrate your seniority and technical depth. The interviewer will guide you toward areas they care about.

- **Identify Bottlenecks:** Where will the system fail under load? (e.g., Single point of failure, database write contention).
- **Address the Bottlenecks (Scale):**
  - _Database:_ Do we need sharding, replication, or indexing?
  - _Caching:_ Where can we introduce a cache (e.g., Redis, Memcached) to reduce database load and latency?
  - _Asynchronous Processing:_ Can we use message queues (e.g., Kafka, RabbitMQ) to decouple services and handle spikes in traffic?
- **Discuss Trade-offs:** Every architectural decision has trade-offs (e.g., SQL vs. NoSQL, Strong vs. Eventual Consistency, Push vs. Pull models for feeds). _Explain why you chose one over the other._

### Step 4: Wrap Up

- **Identify single points of failure (SPOF)** and discuss how to mitigate them.
- **Monitoring and Alerting:** How will you know if the system goes down?
- **Future Scaling:** How would the design change if traffic increased 10x or 100x?

## 3. Core Concepts You Must Know

To succeed, you must have a solid understanding of these foundational building blocks:

1.  **Network Protocols:** HTTP/HTTPS, TCP/UDP, WebSockets, gRPC.
2.  **Load Balancing:** Hardware vs. Software (Nginx, HAProxy), Layer 4 vs. Layer 7, algorithms (Round Robin, Consistent Hashing).
3.  **Caching:** Client-side, CDN, Web Server, Database, Application-level (Redis, Memcached), cache eviction policies (LRU, LFU), cache invalidation strategies.
4.  **Databases:**
    - _Relational (SQL):_ MySQL, PostgreSQL. ACID properties, indexing, normalization vs. denormalization.
    - _Non-Relational (NoSQL):_ Key-Value (DynamoDB, Redis), Document (MongoDB), Column-Family (Cassandra), Graph (Neo4j). BASE properties, CAP theorem.
5.  **Database Scaling:** Master-Slave replication, Multi-Master, Partitioning/Sharding (consistent hashing).
6.  **Message Queues / Pub-Sub:** Kafka, RabbitMQ, SQS, SNS. Decoupling, asynchronous processing, backpressure.
7.  **Microservices Architecture:** API Gateways, Service Discovery, RPC vs. REST.
8.  **API Design:** [GraphQL vs REST](graphql-vs-rest.md) — over/under-fetching, schema, resolvers, N+1 problem, Federation.
9.  **Security:** HTTPS, Authentication (OAuth, JWT), Authorization, Rate Limiting, WAF.

## 4. Evaluation Criteria

Interviewer rubrics generally assess you on:

- **Problem Solving:** Can you break down a complex, ambiguous problem into manageable pieces?
- **Technical Knowledge:** Do you know the right tools for the job and how they work under the hood?
- **Trade-off Analysis:** Can you articulate the pros and cons of your decisions? (e.g., "I chose eventual consistency here because availability is more critical than strong consistency for this feature").
- **Communication:** Are you thinking out loud? Are you receptive to hints and feedback? Are your diagrams clear?
- **Scope and Ambiguity:** Did you clarify the requirements before designing?

## 5. Common Interview Questions to Practice

- Design a URL Shortener (e.g., bit.ly)
- Design a Social Media Feed (e.g., Twitter, Instagram)
- Design a Chat System (e.g., WhatsApp, Discord)
- Design a Key-Value Store
- Design a Ride-Sharing App (e.g., Uber, Lyft)
- Design a Video Streaming Platform (e.g., Netflix, YouTube)
- Design a Rate Limiter
- Design a Web Crawler

## 6. Hands-On Practice Problems

**🎯 Full-Stack Path** — End-to-end reference for full-stack loops (frontend, backend, data, mobile, DevOps, system design, behavioural, project walkthrough, 8-week study plan): **[Full-Stack Engineer Interview Prep](full-stack-engineer-interview-prep.md)**

**📡 Telecom / Messaging Path** — Interviewing for an SMS gateway, CPaaS, or channel-integration role? **[Telecom Messaging Engineer Interview Prep](telecom-messaging-interview-prep.md)** drills SMPP depth, WhatsApp/Viber/Telegram rules, throughput, and reconciliation — pair it with the [SMPP v3.4 Protocol Reference](../05-messaging/smpp-protocol.md).

**[📝 Practice Problems](practice-problems.md)** — Coding problems with solutions and diagrams across three areas:

| Area        | Problems Covered                                                        |
| ----------- | ----------------------------------------------------------------------- |
| **Node.js** | Rate limiter middleware, async queue, JWT auth, debounce/throttle       |
| **SQL**     | E-commerce schema design, complex joins, window functions, blog queries |
| **GraphQL** | Schema design, resolvers, DataLoader, N+1 fix, bug spotting             |

Each problem includes a **diagram**, a full **solution with comments**, and a **self-assessment checklist** at the end.

## Final Tips

- **Drive the Conversation:** Don't wait for the interviewer to tell you what to do next. Lead the discussion.
- **Think Out Loud:** A silent candidate is impossible to evaluate. Even if you're stuck, explain your thought process.
- **Keep it Simple initially:** Start with a naive, functional design, then iterate and optimize it for scale.
- **Draw Clean Diagrams:** Use boxes and arrows clearly. Label your components.

---

## 🃏 Key Terms Flashcards (Spaced Repetition)

Reinforce core distributed system patterns, consistency models, and key architectural trade-offs using the open-source FSRS algorithm (`ts-fsrs`). Strive to meet your daily 10-card goal!

<ClientOnly>
  <Flashcards />
</ClientOnly>

---

## 🧠 Knowledge Check

<Quiz quiz-id="12-interview-prep-framework" />
