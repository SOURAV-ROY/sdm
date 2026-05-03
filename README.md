# 🏗️ System Design Mastery (SDM)

> **The ultimate open-source guide to mastering large-scale distributed systems.**
> From fundamental networking to PhD-level research and real-world architectures.

<div align="center">

[![Level: Beginner to Advanced](https://img.shields.io/badge/Level-Beginner%20to%20Advanced-blue.svg?style=flat-square)](https://sdm.vercel.app)
[![License: ISC](https://img.shields.io/badge/License-ISC-green.svg?style=flat-square)](https://opensource.org/licenses/ISC)
[![Contributions: Welcome](https://img.shields.io/badge/Contributions-Welcome-orange.svg?style=flat-square)](./CONTRIBUTING.md)
[![Built with: VitePress](https://img.shields.io/badge/Built%20with-VitePress-44A566?style=flat-square&logo=vite)](https://vitepress.dev)
[![Deployed on: Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=flat-square&logo=vercel)](https://sdm.vercel.app)

**[🚀 Explore the Site](https://sdm.vercel.app) • [🗺️ Full Roadmap](./roadmap.md) • [💡 Interview Prep](./12-interview-prep/README.md) • [⭐ Star Us](https://github.com/SOURAV-ROY/sdm)**

</div>

---

## 🎯 Project Overview

**System Design Mastery (SDM)** is a comprehensive, open-source curriculum designed for software engineers who want to excel in architectural thinking. Whether you are a junior engineer learning the ropes, a senior engineer preparing for L5/L6+ interviews, or a tech lead designing production systems, this repository provides the structured knowledge you need.

### Why SDM?

- ✅ **Structured Curriculum**: 11 progressive levels from foundations to advanced patterns.
- ✅ **Real-World Case Studies**: In-depth analysis of systems like Netflix, Uber, and WhatsApp.
- ✅ **The 8-Step Framework**: A battle-tested approach to ace any system design interview.
- ✅ **Visual-First**: Dozens of Mermaid diagrams and flowcharts for every concept.
- ✅ **PhD/Research Track**: Deep dives into seminal papers for those seeking mastery.

---

## 🗺️ Learning Roadmap

The curriculum is organized into logical levels. Each level builds upon the previous one.

### **Phase 1: The Core Foundations**

- **[Level 1: Foundations](./01-foundations/README.md)**: DNS, HTTP, TCP/IP, Load Balancing, Proxy vs. Reverse Proxy.
- **[Level 2: Scalability](./02-scalability/README.md)**: Horizontal vs. Vertical, CAP Theorem, Consistency Models.
- **[Level 3: Databases](./03-databases/README.md)**: SQL vs. NoSQL, Sharding, Replication, Indexing.

### **Phase 2: Distributed Components**

- **[Level 4: Caching](./04-caching/README.md)**: Cache strategies, Redis architecture, CDN optimization.
- **[Level 5: Messaging](./05-messaging/README.md)**: Event-driven architecture, Kafka, RabbitMQ, Dead Letter Queues.
- **[Level 6: Microservices](./06-microservices/README.md)**: API Gateways, Service Mesh, Circuit Breakers, gRPC.

### **Phase 3: Real-World Architecture**

- **[Level 7: Real-World Systems](./07-real-world-systems/README.md)**: Netflix, Uber, Twitter, WhatsApp, YouTube, and more.
- **[Level 8: Case Studies](./08-case-studies/README.md)**: Step-by-step framework and common pitfalls.
- **[Level 9: Design Patterns](./09-design-patterns/README.md)**: Architectural and distributed patterns (Saga, CQRS, etc.).

### **Phase 4: Operations & Advanced Research**

- **[Level 10: Monitoring](./10-monitoring/README.md)**: Observability, Metrics, Logging, Tracing.
- **[Level 11: Academic Research](./11-academic-research/README.md)**: Finding a niche and reading seminal systems papers.

---

## 🔑 The 8-Step System Design Framework

This framework is the "secret sauce" for both interviews and real-world design reviews:

| Step  | Phase           | Key Objective                                           |
| :---- | :-------------- | :------------------------------------------------------ |
| **1** | **Clarify**     | Understand requirements (Functional & Non-Functional).  |
| **2** | **Estimate**    | Back-of-the-envelope calculations (DAU, RPS, Storage).  |
| **3** | **API Design**  | Define the contract between services and clients.       |
| **4** | **Data Model**  | Define schema, choice of DB, and storage patterns.      |
| **5** | **HLD**         | High-level design: Draw the core components and flows.  |
| **6** | **Deep Dive**   | Detailed design of bottlenecks and specific components. |
| **7** | **Scalability** | Handle 10x/100x load, sharding, and caching.            |
| **8** | **Conclusion**  | Trade-offs, monitoring, and future improvements.        |

👉 **[Master the Framework here](./08-case-studies/interview-template.md)**

---

## 🧭 Choose Your Path

| I am a...               | Recommended Path                                                             |
| :---------------------- | :--------------------------------------------------------------------------- |
| **Beginner (0-2y)**     | Focus on **Levels 1-3**. Learn how the internet works and basic scaling.     |
| **Intermediate (2-5y)** | Master **Levels 3-6**. Deep dive into Caching, Messaging, and Microservices. |
| **Interview Candidate** | Focus on **Levels 7-8**. Practice the 8-Step Framework on real systems.      |
| **Architect / Lead**    | Explore **Levels 9-11**. Advanced patterns and seminal research.             |

---

## 🚀 Getting Started

### Local Development

The project is built with **VitePress** for a high-performance documentation experience.

```bash
# 1. Clone the repo
git clone https://github.com/SOURAV-ROY/sdm.git

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

### Build for Production

```bash
npm run build   # Generates static site in .vitepress/dist
npm run preview # Preview the production build locally
```

---

## 🛠️ Technical Stack

- **Documentation**: [VitePress](https://vitepress.dev/) (Vue-powered SSG)
- **Diagrams**: [Mermaid.js](https://mermaid.js.org/) (Text-to-diagram)
- **Hosting**: [Vercel](https://vercel.com/)
- **Styling**: Custom CSS for premium technical aesthetics.

---

## 🤝 Contributing & Support

We love contributions! Whether it's a typo fix, a new case study, or a better diagram.

1.  **Fork** the repo.
2.  **Create** a branch: `git checkout -b feature/awesome-feature`.
3.  **Commit** changes: `git commit -m 'feat: Add XYZ case study'`.
4.  **Push**: `git push origin feature/awesome-feature`.
5.  **Open** a Pull Request.

**Give us a ⭐ if you find this project useful!**

---

## 📄 License & Author

Copyright (c) 2026 **_SOURAV ROY_**.
Licensed under the [ISC License](./LICENSE).

---

<div align="center">
Made with ❤️ for the Engineering Community
</div>
