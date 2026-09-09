---
title: Requirements Clarification
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Requirements Clarification (Step 1 Deep Dive)

<DifficultyBadge level="advanced" />

> **Time Budget: 5–10 minutes** — The most critical phase. Never skip it.

The goal of this phase is to transform a vague, open-ended prompt (e.g., _"Design Twitter"_) into a well-scoped, concrete problem you can actually solve in 45 minutes.

---

## Why It Matters

Interviewers intentionally give you an ambiguous prompt. They want to observe:

- Do you make **assumptions** or ask **questions**?
- Can you **prioritize** features under constraints?
- Do you understand the difference between **functional** and **non-functional** requirements?

A candidate who jumps straight into drawing boxes has already lost points before writing a single line.

---

## The Clarification Flow

```mermaid
flowchart TD
    A(["🎯 Interviewer gives prompt\n(e.g., 'Design a URL Shortener')"])
    B["Ask: What are the CORE features?"]
    C["Ask: Who are the USERS?"]
    D["Ask: What is the SCALE?"]
    E["Ask: What are the CONSTRAINTS?"]
    F["Define Functional Requirements ✅"]
    G["Define Non-Functional Requirements ✅"]
    H(["📝 You now have a Scoped Problem\n→ Ready to design!"])

    A --> B --> C --> D --> E
    E --> F
    E --> G
    F --> H
    G --> H

    style A fill:#6366f1,color:#fff,stroke:none
    style H fill:#10b981,color:#fff,stroke:none
    style F fill:#0ea5e9,color:#fff,stroke:none
    style G fill:#0ea5e9,color:#fff,stroke:none
```

---

## The 4 Question Buckets

Organize your clarifying questions into these four categories:

| Bucket             | Goal                        | Example Questions                                     |
| ------------------ | --------------------------- | ----------------------------------------------------- |
| 🟣 **Features**    | Scope what to build         | What are the must-have features? What can we skip?    |
| 🔵 **Users**       | Understand traffic patterns | Who uses this? Are they mobile or web? Authenticated? |
| 🟡 **Scale**       | Drive technical decisions   | How many users? Reads per second? Writes per second?  |
| 🔴 **Constraints** | Avoid wrong choices         | Any SLA? Budget? Specific latency limits?             |

---

## Worked Example: Design a URL Shortener

**Interviewer:** _"Design a URL Shortener like bit.ly."_

### Step A — Ask About Features

> **You:** "Before I dive in, I want to make sure I understand the scope. Should I focus on the core URL shortening and redirection, or do we also need analytics, custom aliases, and expiration?"

> **Interviewer:** "Focus on shortening a URL, redirecting users, and let's add custom aliases. Skip analytics for now."

**✅ Functional Requirements confirmed:**

- Given a long URL, generate a short URL (e.g., `sho.rt/abc123`)
- Redirect a user who visits the short URL to the original long URL
- Users can optionally specify a custom alias (e.g., `sho.rt/my-brand`)
- Short URLs expire after a configurable time (default: 1 year)

---

### Step B — Ask About Users & Scale

> **You:** "What's the expected scale? Are we building this for a startup or something like bit.ly at full production scale?"

> **Interviewer:** "Let's assume 100 million URLs shortened per day and 10 billion redirects per day."

**📊 Back-of-envelope estimation:**

```text
Writes (URL Shortening):
  100M URLs/day ÷ 86,400 sec/day ≈ ~1,160 writes/sec

Reads (Redirects):
  10B redirects/day ÷ 86,400 sec/day ≈ ~115,700 reads/sec

Read-to-Write Ratio:  ~100:1  → Read-heavy system

Storage (10 years):
  100M URLs/day × 365 × 10 = 365 Billion URLs
  Each record ~500 bytes → ~182 TB of data
```

---

### Step C — Ask About Constraints & Non-Functionals

> **You:** "Any latency requirements for the redirect? And should we optimize for high availability or strict consistency?"

> **Interviewer:** "Redirects should be fast, under 50ms ideally. High availability is more important than perfect consistency."

**✅ Non-Functional Requirements confirmed:**

| Requirement          | Value                   |
| -------------------- | ----------------------- |
| **Availability**     | 99.99% (four nines)     |
| **Redirect Latency** | < 50ms (P99)            |
| **Consistency**      | Eventual (acceptable)   |
| **Durability**       | URLs must never be lost |
| **Scale**            | ~100K reads/sec at peak |

---

### The Scoped Problem (Output of Step 1)

```mermaid
mindmap
  root(("URL Shortener\nScoped Problem"))
    Functional
      Shorten a long URL
      Redirect short → long URL
      Support custom aliases
      URL expiration
    Non-Functional
      99.99% availability
      Redirect in < 50ms
      Handle 100K reads/sec
      Eventual consistency OK
    Out of Scope
      Analytics dashboard
      User accounts
      Link previews
```

---

## The Dialogue Pattern

Here is how a real Requirements Clarification conversation sounds, broken down beat-by-beat:

```mermaid
sequenceDiagram
    participant I as 🧑‍💼 Interviewer
    participant Y as 🧑‍💻 You (Candidate)

    I->>Y: "Design a URL Shortener"
    Y->>I: "Happy to! Can I take a few mins to clarify scope?"
    I->>Y: "Sure, go ahead."
    Y->>I: "Should I include custom aliases and analytics, or just core shortening?"
    I->>Y: "Custom aliases yes, analytics no."
    Y->>I: "What's the expected scale — daily active users or requests per second?"
    I->>Y: "100 million shortened per day, 10 billion redirects per day."
    Y->>I: "Any latency SLA for redirects? And availability vs. consistency tradeoff preference?"
    I->>Y: "Under 50ms redirects. Availability over consistency."
    Y->>Y: [Summarizes requirements back to interviewer]
    Y->>I: "So to summarize: core shortening + custom aliases, no analytics,<br/>~1K writes/sec, ~115K reads/sec, 99.99% availability,<br/>redirects under 50ms, eventual consistency is fine. Does that sound right?"
    I->>Y: "Exactly right. Let's proceed."
    Note over Y,I: ✅ Step 1 Complete — Now move to High-Level Design
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag (What NOT to do)     | 🟢 Green Flag (What TO do)                      |
| -------------------------------- | ----------------------------------------------- |
| Jump straight into drawing boxes | Ask clarifying questions first                  |
| Build everything (feature creep) | Explicitly agree on what's **out of scope**     |
| Assume scale without asking      | Estimate DAU/MAU/RPS based on numbers given     |
| Skip summarizing requirements    | **Repeat requirements back** to the interviewer |
| Treat all requirements equally   | Prioritize **must-haves** vs. **nice-to-haves** |
| Ask 10+ questions in a row       | Group questions logically, ask 2-3 at a time    |

---

## Quick Reference Cheat Sheet

```text
FUNCTIONAL                          NON-FUNCTIONAL
─────────────────────────────────   ─────────────────────────────────
What the system DOES                How the system PERFORMS
─────────────────────────────────   ─────────────────────────────────
✓ Feature list (user stories)       ✓ Latency (< 50ms P99)
✓ API surface (endpoints)           ✓ Throughput (100K req/sec)
✓ Data the system stores            ✓ Availability (99.99%)
✓ User interactions                 ✓ Consistency (strong / eventual)
                                    ✓ Durability (data never lost)
                                    ✓ Scalability (10x growth plan)
```

---

## Next Steps

Once requirements are clear, move to **Step 2: Back-of-the-Envelope Estimation →** where you estimate the scale, throughput, and storage required for your system.

> [!TIP]
> Always keep your non-functional requirements visible (written on the whiteboard or noted down). They act as guardrails throughout the rest of your design.

> [!WARNING]
> Spending more than 10 minutes on clarification is a red flag. Be efficient — ask the most impactful questions and move on.
