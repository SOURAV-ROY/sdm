---
title: Wrap Up
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Wrap-Up (Step 5 Deep Dive)

<DifficultyBadge level="advanced" />

> **Time Budget: 5 minutes** — The final act. Leave a lasting impression by showing system thinking beyond the immediate design.

The Wrap-Up is your closing argument. You've built the system — now you demonstrate that you think like a **senior engineer**: someone who considers failure, operational concerns, future growth, and the limits of what you've built.

---

## Why It Matters

Most candidates stop when the architecture is drawn. The Wrap-Up is your chance to stand out:

- **Operational maturity** — You think about how a system _lives in production_, not just how it's built on paper.
- **Self-awareness** — You know the limitations of your own design and can articulate them.
- **Long-term thinking** — You can anticipate what breaks at 10x traffic before it happens.
- **Curiosity** — Asking thoughtful questions about their real system signals genuine interest and intelligence.

---

## The Wrap-Up Flow

```mermaid
flowchart TD
    A(["🔍 Deep Dive Complete\n(from Step 4)"])

    B["1️⃣  Summarize the Design\n⏱ 2 mins\nTop 3 decisions + NFR achievement"]
    C["2️⃣  Call Out Remaining Risks\n⏱ 1 min\nSPOFs you didn't fully solve"]
    D["3️⃣  Propose Future Improvements\n⏱ 1 min\nScale roadmap: 1x → 10x → 100x"]
    E["4️⃣  Ask Meaningful Questions\n⏱ 1 min\nAbout their real system"]

    F(["✅ Interview Complete\nStrong Lasting Impression"])

    A --> B --> C --> D --> E --> F

    style A fill:#6366f1,color:#fff,stroke:none
    style B fill:#0ea5e9,color:#fff,stroke:none
    style C fill:#ef4444,color:#fff,stroke:none
    style D fill:#f59e0b,color:#fff,stroke:none
    style E fill:#8b5cf6,color:#fff,stroke:none
    style F fill:#10b981,color:#fff,stroke:none
```

---

## Component 1 — Summarize the Design (2 mins)

### The Formula

> _"We built a **[system name]** that handles **[scale]**.
> The three key design decisions were **[1]**, **[2]**, and **[3]**.
> The system achieves **[non-functional requirements]** through **[mechanisms]**."_

### What to Include vs. Skip

```mermaid
flowchart LR
    subgraph INCLUDE["✅ Include in Summary"]
        I1["Top 3 architectural decisions\n(with one-line rationale each)"]
        I2["How NFRs are met\n(availability, latency, scale)"]
        I3["The primary data flow\nin one sentence"]
    end

    subgraph SKIP["❌ Skip in Summary"]
        S1["Repeating every component\nin exhaustive detail"]
        S2["Technical minutiae\n(e.g., exact Redis config)"]
        S3["Anything that takes\nmore than 2 minutes to say"]
    end

    style INCLUDE fill:#dcfce7,stroke:#22c55e
    style SKIP fill:#fee2e2,stroke:#ef4444
```

### Worked Script — URL Shortener

> _"Let me quickly summarize what we designed._
>
> _We built a URL Shortener handling **1,200 writes/sec** and **116,000 redirects/sec** — a 100:1 read-heavy system._
>
> _Our three most important decisions:_
>
> _**First**, we chose **Cassandra over MySQL** because our 182 TB storage need and key-value access pattern make it the natural fit — sharding by `short_code` gives even distribution with no hotspots._
>
> _**Second**, we put **Redis cache** (10 GB, LRU) in front of Cassandra, absorbing 95% of redirect traffic and reducing Cassandra load from 116K to just ~6K reads/sec._
>
> _**Third**, we used **Snowflake ID + Base62 encoding** for collision-free short code generation across all app servers — 62⁷ gives us 3.5 trillion unique codes, ~92 years of runway._
>
> _The system hits **99.99% availability** through Redis Sentinel, Cassandra RF=3 quorum, and auto-scaling across 3 AZs."_

---

## Component 2 — Call Out Remaining Risks (1 min)

### The Risk Quadrant

Categorize the risks you're aware of but didn't fully solve:

```mermaid
quadrantChart
    title Design Risks: Impact vs Effort to Fix
    x-axis "Low Effort" --> "High Effort"
    y-axis "Low Impact" --> "High Impact"
    quadrant-1 "Fix Now (Quick Win)"
    quadrant-2 "Plan & Schedule"
    quadrant-3 "Accept & Monitor"
    quadrant-4 "Reconsider Approach"

    "Alias collisions": [0.25, 0.65]
    "Cache cold start on deploy": [0.2, 0.45]
    "Cross-region replication lag": [0.82, 0.88]
    "Cassandra tombstone buildup": [0.45, 0.38]
    "DDoS on redirect endpoint": [0.6, 0.87]
    "Analytics gap for 301s": [0.3, 0.58]
    "Hotspot viral URLs per shard": [0.5, 0.72]
```

### How to Present a Risk (Script)

> _"One risk I want to flag that we didn't fully resolve: **hotspot short codes**. If a URL goes viral — say, a tweet from a celebrity with 50 million followers — 100% of traffic hits a single Cassandra shard. Our Redis cache handles most of it, but the cache miss storm on cold start could still overwhelm that shard._
>
> _To fix this properly, I'd add a **local in-process L1 cache** (e.g., a simple LRU map on each app server) for the top 1,000 URLs. That prevents even a Redis round-trip for the hottest content."_

### The Risk Presentation Template

```mermaid
flowchart LR
    RISK["⚠️ Name the risk\nclearly"] --> IMPACT["💥 Explain the\nconsequence\n(what fails, how bad)"] --> MITIGATION["🛠️ Propose the\nmitigation\n(how to fix it)"] --> PRIORITY["🎯 State the\npriority\n(fix now vs later)"]

    style RISK fill:#fee2e2,stroke:#ef4444
    style IMPACT fill:#fef9c3,stroke:#eab308
    style MITIGATION fill:#dbeafe,stroke:#3b82f6
    style PRIORITY fill:#dcfce7,stroke:#22c55e
```

---

## Component 3 — Propose Future Improvements (1 min)

Link every improvement to a **specific scale trigger**. Never say "we could improve X" — say "when we hit Y traffic, we'd need X because Z".

### Scale Roadmap: 1x → 10x → 100x

```mermaid
flowchart TD
    subgraph V1["✅ v1 — Launch (Current Design)\n~1K writes/sec · ~116K reads/sec"]
        direction LR
        V1A["Single-region\n(us-east-1)"]
        V1B["Redis Cluster\n(3 primary nodes)"]
        V1C["Cassandra\n(RF=3, 8 shards)"]
        V1D["Basic IP rate limiting\nat Load Balancer"]
    end

    subgraph V2["🔶 v2 — 10x Growth\n~10K writes/sec · ~1M reads/sec"]
        direction LR
        V2A["Multi-region\nActive-Active\n(US + EU + APAC)"]
        V2B["CDN caches\nredirects at edge\n(CloudFront TTL=60s)"]
        V2C["Cassandra auto-scale\n(8 → 32 shards)\nper region"]
        V2D["WAF + tiered\nrate limiting\nper user/API key"]
    end

    subgraph V3["🚀 v3 — 100x Growth\n~100K writes/sec · ~10M reads/sec"]
        direction LR
        V3A["Global Anycast\n(Cloudflare Magic Transit)\nGeoDNS per city"]
        V3B["Pre-signed CDN URLs\nzero-server redirects\nfor top 1M URLs"]
        V3C["Separate read/write\nCassandra clusters\nper region"]
        V3D["ML anomaly detection\nfor abuse & spam\n(URL poisoning)"]
    end

    V1 -->|"Traffic 10×\nLatency SLA tightens"| V2
    V2 -->|"Traffic 100×\nRegional expansion"| V3

    style V1 fill:#dcfce7,stroke:#22c55e
    style V2 fill:#fef9c3,stroke:#eab308
    style V3 fill:#dbeafe,stroke:#3b82f6
```

### The Improvement Script

> _"If our traffic grew 10x to 1 million redirects/sec, the first thing I'd tackle is **multi-region active-active deployment**. Right now we're single-region, so a us-east-1 outage takes the whole system down. At 10x, the business impact justifies the complexity of cross-region replication._
>
> _At 100x — 10 million redirects/sec — I'd investigate **pre-signed CDN URLs** for the top million short codes, so redirects happen entirely at the edge with zero origin server hits. That's the endgame for a redirect-heavy system."_

---

## Component 4 — Ask Meaningful Questions (1 min)

This turns a test into a conversation. The best candidates leave the interviewer thinking _"I'd like to work with this person."_

### Question Categories

```mermaid
mindmap
  root(("Questions\nto Ask"))
    About Their System
      How does the real system\nhandle cache invalidation?
      What database does\nthe real system use?
    About Scale Challenges
      What was the biggest\nunexpected bottleneck?
      How did traffic patterns\nsurprise the team?
    About Trade-offs Made
      Did you choose strong\nor eventual consistency?
      How do you handle\nhotspot partitions?
    About Team Practices
      When do you shard vs\nadd read replicas?
      How do you decide\nwhen to introduce Kafka?
    About The Role
      What systems will I\ndesign on day one?
      How does the team\napproach design reviews?
```

### Worked Questions — URL Shortener Context

```text
✅ GREAT QUESTION (system-specific):
"I chose eventual consistency for redirects in this design.
 Does [Company]'s real URL shortening service make the same
 trade-off, or did you find a use case that required stronger
 consistency guarantees?"

✅ GREAT QUESTION (about scale surprises):
"We estimated a 100:1 read-to-write ratio. Was the actual
 ratio in production what the team expected, or did usage
 patterns surprise you?"

✅ GREAT QUESTION (about evolution):
"At what point did the team decide to move from a SQL
 database to a distributed store, and what triggered that
 migration?"

❌ WEAK QUESTION (too generic):
"What's it like working at [Company]?"

❌ WEAK QUESTION (already answered):
"Should I have used MySQL instead of Cassandra?"
```

---

## The Complete Interview Dialogue (URL Shortener)

A beat-by-beat example of how the Wrap-Up sounds in a real interview:

```mermaid
sequenceDiagram
    participant Y as 🧑‍💻 You
    participant I as 🧑‍💼 Interviewer

    Note over Y,I: ⏱ T+45 min — Deep Dive Complete
    Y->>I: "We're coming up on time — let me quickly summarize."
    Y->>Y: [Delivers 60-second summary: Cassandra, Redis, Snowflake ID]
    I->>Y: "Good. Any risks you'd flag?"
    Y->>I: "Two main ones: hotspot viral URLs and the cache cold-start\nproblem on deploys. For hotspots, I'd add an L1 in-process\ncache on each app server. For cold starts, pre-warm Redis\nfrom a snapshot of the top 10K URLs on boot."
    I->>Y: "What would change at 10x traffic?"
    Y->>I: "First thing: multi-region active-active to eliminate\nthe single-region SPOF. Then CDN caching of redirect\nresponses to push reads to the edge entirely."
    I->>Y: "Makes sense. Any questions for me?"
    Y->>I: "Yes — I chose eventual consistency for redirects.\nDoes [Company]'s real system make the same trade-off,\nor was there a consistency use case that surprised you?"
    I->>Y: "Great question. Actually, we found analytics required..."
    Note over Y,I: ✅ Strong finish — real conversation, not a test
```

---

## The Complete System — Final Architecture Snapshot

The system as it stands after all 5 steps:

```mermaid
flowchart TD
    USER(["👤 User\n(Browser / Mobile)"])

    subgraph EDGE["🌐 Edge Layer (Global)"]
        DNS["Route 53\n(GeoDNS)"]
        CDN["CloudFront\nCaches hot redirects\nTTL = 60s"]
        WAF["WAF + Rate Limiter\n1,000 req/min per IP"]
    end

    subgraph COMPUTE["⚙️ Compute Layer (us-east-1, Multi-AZ)"]
        LB["ALB — Multi-AZ\nSSL termination\nHealth checks"]
        subgraph ASG["Auto Scaling Group (3–20 instances)"]
            A1["App Server\n(Stateless, Go)"]
            A2["App Server"]
            A3["App Server N"]
        end
        IDG["🔢 Snowflake ID Service\n(per-node, no coordination)"]
    end

    subgraph CACHE["🔴 Cache Layer"]
        RD["Redis Cluster\n3 primary + 3 replica\n10 GB · LRU · TTL-aware\n~95% hit rate"]
    end

    subgraph DATA["💾 Data Layer"]
        CS[("Cassandra Cluster\nRF=3 · 8 shards\nPartitioned by short_code\n182 TB / 10 years")]
    end

    subgraph OPTIONAL["🔮 Future / Optional Extensions (out of baseline scope)"]
        CL["Cleanup Lambda\nWeekly tombstone purge"]
        KF["Kafka\nClick events stream"]
        WK["Analytics Workers\n(aggregate, dedupe)"]
        CH[("ClickHouse\nAnalytics DB")]
    end

    USER --> DNS --> CDN
    CDN -->|"Cache MISS"| WAF --> LB --> ASG
    ASG -->|"1. Check cache"| RD
    RD -->|"Cache MISS"| CS
    CS -->|"long_url"| RD -->|"long_url"| ASG
    ASG -->|"301 Redirect"| USER
    ASG --> IDG
    ASG -->|"Write on shorten"| CS
    CL -.->|"Purge expired tombstones"| CS
    ASG -.->|"Click event (async, optional)"| KF -.-> WK -.-> CH

    style USER fill:#6366f1,color:#fff,stroke:none
    style CDN fill:#0ea5e9,color:#fff,stroke:none
    style RD fill:#ef4444,color:#fff,stroke:none
    style CS fill:#10b981,color:#fff,stroke:none
    style CH fill:#8b5cf6,color:#fff,stroke:none
    style WAF fill:#f59e0b,color:#fff,stroke:none
    style OPTIONAL fill:#f8fafc,stroke:#94a3b8,stroke-dasharray:5
```

---

## Interviewer Scoring Rubric

Understanding how interviewers score the Wrap-Up phase:

| Dimension           | Below Bar                          | Meets Bar                           | Exceeds Bar                                         |
| ------------------- | ---------------------------------- | ----------------------------------- | --------------------------------------------------- |
| **Summary**         | Skips it or just says "we're done" | Restates components                 | Top 3 decisions + NFR achievement in 60 seconds     |
| **Risk Awareness**  | Claims design is complete          | Notes 1 obvious risk                | 2-3 risks with mitigations and priorities           |
| **Future Thinking** | No improvement ideas               | Generic "add more servers"          | Scale-triggered roadmap (1x → 10x → 100x)           |
| **Questions**       | No questions                       | Generic questions about the company | System-specific questions that show deep engagement |
| **Overall Tone**    | Defensive or rushed                | Professional                        | Collaborative — feels like working with a colleague |

---

## The Complete Interview Journey — All 5 Steps

```mermaid
flowchart LR
    subgraph S1["Step 1 · 5–10 mins"]
        direction TB
        T1["Requirements\nClarification"]
        D1["Functional + Non-functional\nClarify scale & scope\nSummarize back"]
    end

    subgraph S2["Step 2 · 5 mins"]
        direction TB
        T2["Back-of-Envelope\nEstimation"]
        D2["Throughput · Storage\nBandwidth · Cache size\nRead/Write ratio"]
    end

    subgraph S3["Step 3 · 10–15 mins"]
        direction TB
        T3["High-Level\nDesign"]
        D3["APIs · Data model\nArchitecture diagram\nHappy path walkthrough"]
    end

    subgraph S4["Step 4 · 15–20 mins"]
        direction TB
        T4["Deep Dive &\nDetailed Design"]
        D4["Bottlenecks · Trade-offs\nSPOF & HA · Edge cases\nFailure scenarios"]
    end

    subgraph S5["Step 5 · 5 mins"]
        direction TB
        T5["Wrap-Up"]
        D5["60-sec summary\nRisks & mitigations\nScale roadmap\nAsk questions"]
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

| 🔴 Red Flag                                | 🟢 Green Flag                                                  |
| ------------------------------------------ | -------------------------------------------------------------- |
| _"That's the design, any questions?"_      | Deliver a crisp 60-second structured summary                   |
| Pretend the design is complete and perfect | Proactively surface 2-3 remaining risks                        |
| Generic improvements: _"add more servers"_ | Tie improvements to specific traffic thresholds                |
| No questions for the interviewer           | Ask 1-2 system-specific, thoughtful questions                  |
| Ask about salary or perks at this stage    | Ask about real technical challenges they faced                 |
| Summarize every technical detail again     | Only hit the top 3 decisions + their rationale                 |
| Passive tone — waiting to be dismissed     | Drive: _"Let me summarize and then I have a question for you"_ |

---

## Final Mindset Checklist

Run through this mentally in the last 60 seconds:

```text
□ Did I clarify requirements before designing?
□ Did I estimate scale and let it drive architecture?
□ Did I define APIs and a data model before drawing boxes?
□ Did I walk through the happy path end-to-end?
□ Did I address 2-3 bottlenecks with explicit trade-off reasoning?
□ Did I identify SPOFs and explain mitigations?
□ Did I summarize in under 2 minutes hitting only the top decisions?
□ Did I name 1-2 remaining risks with mitigations?
□ Did I propose improvements tied to specific scale triggers?
□ Did I ask at least one system-specific question?
□ Did I drive the conversation or wait to be led?
□ Did every design decision connect back to a stated requirement?
```

> [!TIP]
> The best system design interviews feel like a **collaborative design session** with a colleague, not a test you're being evaluated on. Drive the conversation, think out loud, and invite feedback as you go.

> [!IMPORTANT]
> **The interviewer does not expect a perfect design.** They want to see _how you think_. A candidate who reasons clearly about a flawed design beats a candidate who presents a polished diagram without explaining the rationale behind it.

> [!NOTE]
> The Wrap-Up is also your chance to **correct yourself gracefully**. If the interviewer's questions during the session revealed a flaw in your design, the summary is where you say: _"Looking back, I think I'd reconsider [X] because [Y] — a better approach would be [Z]."_ That kind of intellectual honesty is a strong positive signal.
