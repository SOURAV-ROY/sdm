# 🏗️ System Design Mastery — Zero to Hero

> A complete, structured guide to mastering system design for software engineers — from fundamentals to real-world architectures.

![System Design](https://img.shields.io/badge/Level-Beginner%20to%20Advanced-blue)
![License](https://img.shields.io/badge/License-MIT-green)
![Contributions](https://img.shields.io/badge/Contributions-Welcome-orange)

---

## 📚 What You'll Learn

This repository takes you from **zero knowledge** to **confidently designing large-scale distributed systems** used at companies like Google, Netflix, Uber, and Amazon.

---

## 🗺️ Learning Roadmap

```text
LEVEL 1 — Foundations
  └── Networking basics, HTTP, DNS, Load Balancing

LEVEL 2 — Scalability
  └── Horizontal vs Vertical, CAP Theorem, Consistency Models

LEVEL 3 — Databases
  └── SQL vs NoSQL, Sharding, Replication, Indexing

LEVEL 4 — Caching
  └── Cache strategies, Redis, CDN, Eviction Policies

LEVEL 5 — Messaging & Queues
  └── Kafka, RabbitMQ, Event-Driven Architecture

LEVEL 6 — Microservices
  └── Service Mesh, API Gateway, Circuit Breaker

LEVEL 7 — Real-World Systems
  └── URL Shortener, Twitter, Netflix, Uber, WhatsApp

LEVEL 8 — Case Studies & Interviews
  └── Step-by-step interview approach + templates
```

---

## 📂 Repository Structure

```text
system-design-mastery/
├── 01-foundations/
│   ├── README.md          # Core concepts
│   ├── networking.md
│   └── diagrams/
├── 02-scalability/
│   ├── README.md
│   ├── cap-theorem.md
│   └── diagrams/
├── 03-databases/
│   ├── README.md
│   ├── sql-vs-nosql.md
│   └── diagrams/
├── 04-caching/
│   ├── README.md
│   └── diagrams/
├── 05-messaging/
│   ├── README.md
│   └── diagrams/
├── 06-microservices/
│   ├── README.md
│   └── diagrams/
├── 07-real-world-systems/
│   ├── url-shortener/
│   ├── twitter-clone/
│   ├── netflix/
│   ├── uber/
│   └── whatsapp/
├── 08-case-studies/
│   ├── interview-template.md
│   └── common-mistakes.md
└── diagrams/              # Shared Mermaid diagrams
```

---

## 🚀 How to Use This Repo

1. **Beginners** → Start at `01-foundations/`
2. **Intermediate** → Jump to `03-databases/` or `04-caching/`
3. **Interview Prep** → Go to `08-case-studies/`
4. **Build something** → Check `07-real-world-systems/`

---

## 🔑 The 8-Step System Design Framework

When asked to design any system in an interview or real project:

```text
Step 1: Clarify Requirements  →  Functional + Non-functional
Step 2: Estimate Scale        →  Users, RPS, Storage, Bandwidth
Step 3: High-Level Design     →  Boxes & arrows (components)
Step 4: Deep Dive             →  Database schema, APIs
Step 5: Scalability           →  Handle 10x, 100x load
Step 6: Reliability           →  Fault tolerance, redundancy
Step 7: Trade-offs            →  What did you sacrifice?
Step 8: Final Review          →  Bottlenecks, improvements
```

---

## 🛠️ Technical Details

### Architecture

This project is a **VitePress-based documentation site** deployed to GitHub Pages.

```text
├── .vitepress/               # VitePress configuration
│   ├── config.ts            # Main config (sidebar, search, mermaid)
│   ├── theme/               # Custom theme (index.ts, custom.css)
│   └── dist/                # Build output
├── .github/workflows/       # CI/CD deployment pipelines
├── 01-foundations/          # Level 1 docs
├── 02-scalability/          # Level 2 docs
├── 03-databases/            # Level 3 docs
├── 04-caching/              # Level 4 docs
├── 05-messaging/            # Level 5 docs
├── 06-microservices/        # Level 6 docs
├── 07-real-world-systems/    # Level 7 (URL Shortener, Twitter, Uber, WhatsApp)
├── 08-case-studies/         # Level 8 (Interview prep)
├── index.md                 # Home page
├── roadmap.html             # Standalone interactive roadmap
├── roadmap.md               # VitePress version of roadmap
└── package.json             # Dependencies and scripts
```

### Technologies Used

| Technology                   | Version | Purpose                 |
| ---------------------------- | ------- | ----------------------- |
| **VitePress**                | 1.6.4   | Static site generator   |
| **Vue**                      | 3.5.30  | Frontend framework      |
| **TypeScript**               | 5.9.3   | Type-safe configuration |
| **Mermaid**                  | 10.9.5  | Diagram generation      |
| **vitepress-plugin-mermaid** | 2.0.17  | Mermaid integration     |
| **Prettier**                 | 3.8.1   | Code formatting         |

### Deployment

#### 📦 Vercel (Recommended)

1. Connect this repository to **Vercel**.
2. Configure build settings:
   - **Framework Preset**: Others (or Vite if detected)
   - **Build Command**: `npm run build`
   - **Output Directory**: `.vitepress/dist`
3. Click **Deploy**.

#### 🐙 GitHub Actions (Optional)

Configure your repository secrets for automated deployment using the provided workflows:

- **.github/workflows/vercel-deploy.yml** - Deploys to Vercel on push to `sourav` branch.
- **.github/workflows/deno-deploy.yml** - (Legacy) Deploys to Deno Deploy.

### Build & Development

```bash
# Development server
npm run dev

# Production build
npm run build

# Preview production build
npm run preview
```

### Key Features

- **Mermaid Diagrams** - Flowcharts, sequence diagrams, Gantt charts in Markdown
- **Local Search** - Fast client-side search
- **Interactive Roadmaps** - Both standalone HTML and VitePress versions
- **8-Step Framework** - Structured approach to system design interviews
- **Real-World Case Studies** - Deep dives into systems like Uber, Netflix, WhatsApp

---

## ⭐ Star this repo if it helps you

> Contributions, PRs, and issues are welcome. Let's build the best free system design resource together.
