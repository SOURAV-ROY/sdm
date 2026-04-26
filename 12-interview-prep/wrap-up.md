# Wrap-Up (Step 5 Deep Dive)

> **Time Budget: 5 minutes** — The final act. Leave a lasting impression by showing system thinking beyond the immediate design.

The Wrap-Up is your closing argument. You've built the system — now you demonstrate that you think like a **senior engineer**: someone who considers failure, operational concerns, future growth, and the limits of what you've built.

---

## Why It Matters

Most candidates stop when the architecture is drawn. The Wrap-Up is your chance to show:

- **Operational maturity** — You think about how a system lives in production, not just how it's built.
- **Self-awareness** — You know the limitations of your own design.
- **Long-term thinking** — You can anticipate what breaks at 10x scale.
- **Curiosity** — Asking good questions about their actual system shows genuine interest.

---

## The Wrap-Up Flow

```mermaid
flowchart TD
    A(["🔍 Deep Dive Complete\n(from Step 4)"])

    B["1️⃣ Summarize the Design\n(2 mins)"]
    C["2️⃣ Identify Remaining Risks\n& SPOFs (1 min)"]
    D["3️⃣ Propose Future Improvements\n(1 min)"]
    E["4️⃣ Ask the Interviewer\nMeaningful Questions (1 min)"]

    F(["✅ Interview Complete\nStrong Lasting Impression"])

    A --> B --> C --> D --> E --> F

    style A fill:#6366f1,color:#fff,stroke:none
    style F fill:#10b981,color:#fff,stroke:none
    style B fill:#0ea5e9,color:#fff,stroke:none
    style C fill:#ef4444,color:#fff,stroke:none
    style D fill:#f59e0b,color:#fff,stroke:none
    style E fill:#8b5cf6,color:#fff,stroke:none
```

---

## The 4 Wrap-Up Components

### 1. Summarize the Design

Narrate a crisp, 60-second summary of the architecture. The interviewer should be able to hand this to another engineer and have them understand the system instantly.

**The formula:**

> _"We built a [system name] that handles [scale]. The key design decisions were: [1], [2], [3]. The system achieves [non-functional requirements] through [mechanisms]."_

---

### 2. Identify Remaining Risks

These are known limitations you're aware of but didn't fully solve in the time available.

```mermaid
quadrantChart
    title Design Risks: Impact vs Effort to Fix
    x-axis Low Effort --> High Effort
    y-axis Low Impact --> High Impact
    quadrant-1 Fix Now
    quadrant-2 Plan & Schedule
    quadrant-3 Accept & Monitor
    quadrant-4 Reconsider

    Custom alias collisions: [0.3, 0.7]
    Cache warm-up on deploy: [0.2, 0.5]
    Cross-region replication lag: [0.8, 0.9]
    Cassandra tombstone accumulation: [0.4, 0.4]
    DDoS on redirect endpoint: [0.6, 0.85]
    Analytics missing for 301 redirects: [0.35, 0.6]
```

**How to present risks:**

> _"One thing I didn't fully address is [risk]. In production, this could cause [impact]. To mitigate it, we'd want to [solution], which I'd prioritize in the next design iteration."_

---

### 3. Propose Future Improvements

Show that you understand the system evolves. Link improvements directly to scale thresholds.

```mermaid
flowchart LR
    subgraph NOW["✅ Current Design\n(Launch / v1)"]
        N1["Single-region\ndeployment"]
        N2["Redis Cluster\n(3 nodes)"]
        N3["Cassandra\n(RF=3, 4 shards)"]
        N4["Basic rate limiting\nper API key"]
    end

    subgraph NEXT["🔶 Next (10x Growth)"]
        X1["Multi-region\nActive-Active\n(US + EU + APAC)"]
        X2["Redis + CDN\nRedirect caching\nat the edge"]
        X3["Cassandra auto-scaling\n(8→16 shards)"]
        X4["Tiered rate limiting\n+ WAF for DDoS"]
    end

    subgraph FUTURE["🚀 Future (100x Growth)"]
        F1["Global anycast\nrouting (Cloudflare)"]
        F2["Pre-signed CDN URLs\n(zero-server redirects)"]
        F3["Separate read/write\nclusters per region"]
        F4["ML-based anomaly\ndetection for abuse"]
    end

    NOW --> NEXT --> FUTURE

    style NOW fill:#dcfce7,stroke:#22c55e
    style NEXT fill:#fef9c3,stroke:#eab308
    style FUTURE fill:#dbeafe,stroke:#3b82f6
```

---

### 4. Ask Meaningful Questions

This shows you're genuinely curious and treats the interview as a **conversation**, not a performance.

**Great questions to ask:**

```
ABOUT THEIR ACTUAL SYSTEM:
"How does [Company]'s actual URL shortening service handle
 cache invalidation when a URL is updated? Is that a real use case?"

ABOUT SCALE & CHALLENGES:
"What was the biggest unexpected scaling challenge you hit
 in a system like this at [Company]'s traffic levels?"

ABOUT TRADE-OFFS THEY MADE:
"I chose eventual consistency for this design — did the
 real system also make that trade-off, or did consistency
 requirements push you toward a different choice?"

ABOUT TEAM PRACTICES:
"How does [Company]'s team typically decide when to shard
 a database vs. adding read replicas first?"
```

---

## Worked Example: URL Shortener Wrap-Up

### The 60-Second Summary

> _"Let me quickly recap what we designed:_
>
> _We built a URL shortening service capable of handling 1,200 writes per second and 116,000 redirects per second — a 100:1 read-to-write ratio._
>
> _The three most important decisions we made:_
>
> _**First**, we chose Cassandra over MySQL because our 182 TB storage requirement and purely key-value read pattern make it the natural fit. Sharding by short_code gives us even distribution._
>
> _**Second**, we front-loaded the system with Redis — a 10 GB cache that absorbs 95% of redirect traffic. This drops Cassandra's read load from 116K to ~6K reads/sec._
>
> _**Third**, we used Snowflake IDs encoded in Base62 for collision-free short code generation across distributed servers, giving us 92 years of runway at current scale._
>
> _The system achieves 99.99% availability through Redis Sentinel, Cassandra RF=3 with quorum reads, and an auto-scaling app tier across 3 availability zones."_

---

### Remaining Risks

```mermaid
flowchart TD
    subgraph RISKS["⚠️ Known Risks & Mitigations"]
        R1["Custom Alias Collisions\n→ Two users pick 'my-brand'\n→ First-write-wins with\n   Cassandra LWT (Lightweight Transactions)"]

        R2["Cache Warm-Up on Deploy\n→ Cold start: all traffic\n   falls through to Cassandra\n→ Pre-warm cache from\n   DB hot-URL snapshot on boot"]

        R3["Hotspot Short Codes\n→ A viral URL gets 100% of traffic\n   to one shard\n→ Mitigate with local in-memory\n   cache on app servers (L1 cache)"]

        R4["DDoS on Redirect Endpoint\n→ Attacker floods random short codes\n→ Rate limit by IP at\n   Load Balancer + WAF rule"]
    end

    style RISKS fill:#fff7ed,stroke:#f97316
```

---

### The Complete System — Final Architecture

```mermaid
flowchart TD
    USER(["👤 User"])

    subgraph EDGE["🌐 Edge (Global)"]
        DNS["Route 53\n(GeoDNS)"]
        CDN["CloudFront\nCaches 302 responses\nfor hot URLs (TTL=60s)"]
        WAF["WAF + Rate Limiter\n(IP-based, 1000 req/min)"]
    end

    subgraph COMPUTE["⚙️ Compute (us-east-1)"]
        LB["ALB\n(Multi-AZ, HA built-in)"]
        subgraph ASG["Auto Scaling Group (3–20 instances)"]
            APP1["App Server\n(Go/Node.js, Stateless)"]
            APP2["App Server"]
            APP3["App Server N"]
        end
        IDGen["🔢 Snowflake\nID Service"]
    end

    subgraph CACHE_LAYER["🔴 Cache Layer"]
        REDIS["Redis Cluster\n(3 primary + 3 replica)\n~10 GB working set\nLRU eviction, TTL-aware"]
    end

    subgraph DB_LAYER["💾 Data Layer"]
        CASS["Cassandra Cluster\n(RF=3, 8 shards)\nSharded by short_code\n~182 TB over 10 years"]
    end

    subgraph ASYNC["📨 Async Layer"]
        MQ["Kafka\nAnalytics events\n(click tracking)"]
        WORKER["Analytics Workers\n(aggregate click data)"]
        CLEANUP["Cleanup Lambda\n(weekly tombstone purge)"]
        ANALYTICS_DB[("Analytics DB\n(ClickHouse)")]
    end

    USER --> DNS --> CDN
    CDN -->|Cache MISS| WAF --> LB
    LB --> ASG
    ASG --> REDIS
    REDIS -->|Cache MISS| CASS
    ASG --> IDGen
    ASG --> CASS
    ASG -->|Async click event| MQ --> WORKER --> ANALYTICS_DB
    CLEANUP -.-> CASS

    style USER fill:#6366f1,color:#fff,stroke:none
    style CDN fill:#0ea5e9,color:#fff,stroke:none
    style REDIS fill:#ef4444,color:#fff,stroke:none
    style CASS fill:#10b981,color:#fff,stroke:none
    style ANALYTICS_DB fill:#8b5cf6,color:#fff,stroke:none
```

---

## The Complete Interview Journey (All 5 Steps)

```mermaid
flowchart LR
    subgraph S1["Step 1\n5–10 mins"]
        A1["Requirements\nClarification"]
        A1D["Define scope\nFunctional + Non-functional\nClarify scale"]
    end

    subgraph S2["Step 2\n5 mins"]
        A2["Back-of-Envelope\nEstimation"]
        A2D["Throughput\nStorage\nBandwidth\nCache sizing"]
    end

    subgraph S3["Step 3\n10–15 mins"]
        A3["High-Level\nDesign"]
        A3D["APIs\nData model\nArchitecture\nHappy path"]
    end

    subgraph S4["Step 4\n15–20 mins"]
        A4["Deep Dive &\nDetailed Design"]
        A4D["Bottlenecks\nTrade-offs\nSPOF & HA\nEdge cases"]
    end

    subgraph S5["Step 5\n5 mins"]
        A5["Wrap-Up"]
        A5D["Summarize\nRisks\nFuture growth\nAsk questions"]
    end

    S1 --> S2 --> S3 --> S4 --> S5

    style S1 fill:#6366f1,color:#fff,stroke:none
    style S2 fill:#0ea5e9,color:#fff,stroke:none
    style S3 fill:#f59e0b,color:#fff,stroke:none
    style S4 fill:#ef4444,color:#fff,stroke:none
    style S5 fill:#10b981,color:#fff,stroke:none
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                            | 🟢 Green Flag                                    |
| -------------------------------------- | ------------------------------------------------ |
| "That's the design. Any questions?"    | Give a structured 60-second summary              |
| Pretend the design is perfect          | Proactively acknowledge limitations              |
| No questions for the interviewer       | Ask 1–2 thoughtful, system-specific questions    |
| Improvements disconnected from scale   | Tie improvements to specific traffic thresholds  |
| Summarize every technical detail again | Hit the top 3 decisions and their reasoning only |

---

## Final Mindset Checklist

Before leaving the interview, mentally run through:

```
□ Did I clarify requirements before designing?
□ Did I estimate scale and let it drive decisions?
□ Did I define APIs and a data model first?
□ Did I walk through the happy path end-to-end?
□ Did I address at least 2-3 bottlenecks with trade-offs?
□ Did I call out SPOFs and their mitigations?
□ Did I wrap up with a summary and remaining risks?
□ Did I ask at least one genuine question?
□ Did I drive the conversation or wait to be led?
□ Did I connect every design decision to requirements?
```

> [!TIP]
> The best system design interviews feel like a **collaborative design session** with a colleague, not a test you're taking alone. Drive the conversation, think out loud, and ask for feedback as you go.

> [!IMPORTANT]
> **The interviewer doesn't expect a perfect design.** They want to see how you _think_. A candidate who reasons clearly about a flawed design beats a candidate who presents a polished design without explaining the rationale.
