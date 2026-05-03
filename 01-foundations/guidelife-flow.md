# 🗺️ System Design Mastery — Guide Life Flow

Welcome to the **System Design Mastery** journey! This guide provides a visual map to help you navigate the content effectively, whether you're a beginner, an experienced engineer, or preparing for high-stakes interviews.

---

## 🌊 The Journey to Mastery (Full Flow)

This diagram shows the logical progression of concepts. While you can jump around, following this flow ensures you build the necessary mental models for complex architectures.

```mermaid
graph TD
    Start([🚀 Start Here]) --> Prerequisites{Local Setup?}

    Prerequisites -- No --> Install[Clone Repo & npm install]
    Prerequisites -- Yes --> Foundations[Level 1: Foundations]

    Install --> Foundations

    Foundations --> Scalability[Level 2: Scalability]
    Scalability --> Databases[Level 3: Databases]
    Databases --> Caching[Level 4: Caching]
    Caching --> Messaging[Level 5: Messaging & Queues]
    Messaging --> Microservices[Level 6: Microservices]

    Microservices --> RealWorld[Level 7: Real-World Systems]

    RealWorld --> Interview[Level 8: Case Studies / Interview Prep]
    RealWorld --> Patterns[Level 9: Design Patterns]
    RealWorld --> Monitoring[Level 10: Monitoring & Observability]

    Patterns --> Academic[Level 11: Academic Research]
    Monitoring --> Academic

    style Start fill:#7c6af7,stroke:#fff,stroke-width:2px,color:#fff
    style Foundations fill:#2ef8c0,stroke:#111,stroke-width:1px
    style RealWorld fill:#f87c6a,stroke:#111,stroke-width:1px
    style Academic fill:#c06af8,stroke:#111,stroke-width:1px
```

---

## 🎯 Choose Your Path

Not everyone needs to read every page sequentially. Find the path that matches your current goal:

### 🟢 The Beginner Path (0-2 yrs exp)

_Goal: Understand how the internet and large systems work._

1. **Level 1: Foundations** (DNS, HTTP, Load Balancing)
2. **Level 2: Scalability** (CAP Theorem, Vertical vs Horizontal)
3. **Level 3: Databases** (SQL vs NoSQL basics)
4. **Level 7: Real-World Systems** (Pick: URL Shortener & Twitter)

### 🟡 The Intermediate Path (2-5 yrs exp)

_Goal: Master distributed systems and backend complexity._

1. **Level 3: Databases** (Sharding, Replication)
2. **Level 4: Caching** (Redis, CDN)
3. **Level 5: Messaging** (Kafka, Pub/Sub)
4. **Level 6: Microservices** (API Gateways, Circuit Breakers)
5. **Level 7: Real-World Systems** (Pick: Uber & WhatsApp)

### 🔴 The Interview Prep Path

_Goal: Ace the System Design Interview in 2-3 weeks._

1. **Level 8: Case Studies** (The 8-Step Framework)
2. **Level 7: Real-World Systems** (Practice 5-10 systems)
3. **Level 9: Design Patterns** (Advanced reliability patterns)
4. **Mock Practice** (Use the templates in Level 8)

### 🟣 The Architect / Tech Lead Path

_Goal: Design production-ready, reliable, and observable systems._

1. **Level 6: Microservices** (Service Mesh, Sidecars)
2. **Level 9: Design Patterns** (Distributed patterns)
3. **Level 10: Monitoring** (Observability & Tracing)
4. **Level 11: Research** (Seminal papers for deep tech knowledge)

---

## 🛠️ How to Start Effectively

1. **Don't Just Read, Visualize**: Every lesson includes Mermaid diagrams. Try to redraw them from memory after reading.
2. **Setup Locally**: Running the site locally allows you to see changes instantly and experiment with the code.
   ```bash
   git clone https://github.com/SOURAV-ROY/sdm.git
   cd sdm
   npm install
   npm run dev
   ```
3. **Follow the 8-Step Framework**: When reading Level 7 (Real-World Systems), notice how every design follows the framework introduced in Level 8.
4. **Contribute**: If you find a concept hard to understand, open an issue or a PR with a better explanation. That's how you truly master a topic!

---

## 🧭 Navigation Tips

- **Sidebar**: Use the sidebar to quickly jump between levels.
- **Search**: Press `Ctrl + K` to search for specific topics like "Kafka" or "Sharding".
- **Roadmap**: Visit the [Interactive Roadmap](./roadmap.md) for a vertical visual guide.

---

[⬅️ Back to Home](./README.md) | [🚀 Start with Foundations](./01-foundations/README.md)
