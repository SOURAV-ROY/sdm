---
title: README
related:
  - design-patterns/circuit-breakers
  - design-patterns/design-patterns-in-system-design
  - design-patterns/event-sourcing
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
  - design-patterns/saga-pattern
  - design-patterns/system-design-connection
---

<script setup>
const readmeCode = `// End-to-End Resilient Checkout Pattern Pipeline
// Combines: Idempotency Key + Exponential Backoff + Circuit Breaker + Event Ledger
class CheckoutPipeline {
  constructor() {
    this.idempotencyCache = new Map();
    this.eventLedger = [];
    this.failures = 0;
    this.circuitState = "CLOSED";
    this.gatewayHealthy = false;
  }

  chargeWithProtection({ idempotencyKey, orderId, amount }) {
    if (this.idempotencyCache.has(idempotencyKey)) {
      return { status: "REPLAYED_CACHED", ...this.idempotencyCache.get(idempotencyKey) };
    }
    if (this.circuitState === "OPEN") {
      this.eventLedger.push({ type: "PAYMENT_QUEUED_FALLBACK", orderId, amount });
      return { status: "CIRCUIT_OPEN_FALLBACK", queuedForRetry: true };
    }

    // Retry transient network blips with backoff before tripping the breaker
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (this.gatewayHealthy) {
        this.failures = 0;
        const receipt = { orderId, amount, txId: "tx_" + orderId };
        this.idempotencyCache.set(idempotencyKey, receipt);
        this.eventLedger.push({ type: "PAYMENT_CAPTURED", ...receipt });
        return { status: "CAPTURED", attempt, ...receipt };
      }
    }

    this.failures++;
    if (this.failures >= 2) this.circuitState = "OPEN";
    return { status: "TRANSIENT_FAILURE", circuitState: this.circuitState, failures: this.failures };
  }
}

const pipe = new CheckoutPipeline();
log("1. Gateway down   :", JSON.stringify(pipe.chargeWithProtection({ idempotencyKey: "k-1", orderId: 101, amount: 49 })));
log("2. Trips breaker  :", JSON.stringify(pipe.chargeWithProtection({ idempotencyKey: "k-2", orderId: 102, amount: 49 })));
log("3. OPEN fast-fail :", JSON.stringify(pipe.chargeWithProtection({ idempotencyKey: "k-3", orderId: 103, amount: 49 })));

pipe.circuitState = "CLOSED";
pipe.gatewayHealthy = true;
log("4. Gateway healthy:", JSON.stringify(pipe.chargeWithProtection({ idempotencyKey: "k-4", orderId: 104, amount: 75 })));
log("5. Retry same key :", JSON.stringify(pipe.chargeWithProtection({ idempotencyKey: "k-4", orderId: 104, amount: 75 })));
log("6. Event Ledger   :", JSON.stringify(pipe.eventLedger));`;
</script>

# Module 09: System Design Patterns — Complete Guide

<DifficultyBadge level="advanced" />

Software design patterns began in the 1990s inside single-process object-oriented programs (**Gang of Four** patterns like Strategy, Observer, and Proxy). In distributed systems, however, every arrow between components crosses an **unreliable network**, spans **separate databases**, and faces **partial failures** where one microservice stalls while others remain healthy.

This module bridges classic object-oriented design and production distributed systems architecture. You will learn how to prevent cascading meltdowns, make retries safe without double-charging customers, coordinate transactions across independent databases without slow distributed locks, and slash disk I/O with probabilistic data structures.

---

## 1. End-to-End Architecture: How Module 09 Patterns Compose

Think of a modern e-commerce or fintech checkout endpoint. No single pattern solves every failure mode; instead, patterns layer together from the API edge down to storage:

```mermaid
flowchart LR
    Client["Client / Mobile App<br/>(Sends Idempotency-Key)"] -->|1. Pre-check| Bloom["Bloom Filter<br/>(Blocked Token / Fraud Set)"]
    Bloom -->|Allow| Idem["Idempotency Gate<br/>(Redis SET NX + Cached Reply)"]
    Idem -->|First execution| Backoff["Exponential Backoff<br/>+ Full Jitter"]
    Backoff -->|Guarded call| CB["Circuit Breaker<br/>(CLOSED / OPEN / HALF_OPEN)"]
    CB -->|Healthy| Saga["Order Saga Orchestrator<br/>(Order -> Pay -> Inventory)"]
    CB -->|OPEN fallback| Queue["Deferred Retry Queue"]
    Saga -->|Atomic append| Events["Event Store + Outbox<br/>(Immutable Audit Log)"]
    Events -->|Async stream| PubSub["Pub/Sub Consumers<br/>(Email, Analytics, Search)"]

    style Bloom fill:#ede9fe,stroke:#7c3aed,color:#1e1b4b
    style Idem fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    style Backoff fill:#fef3c7,stroke:#d97706,color:#78350f
    style CB fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    style Saga fill:#dcfce7,stroke:#16a34a,color:#14532d
    style Events fill:#f3e8ff,stroke:#9333ea,color:#3b0764
```

### Explore Every Guide in Module 09

<div class="concept-grid">
<ConceptCard
  title="GoF to System Design Bridge"
  icon="🌉"
  difficulty="advanced"
  :tags="['Foundations', 'Micro-to-Macro']"
>
How local memory patterns (Observer, Strategy, Proxy) evolve when a network hop separates caller and callee.
<br/><br/>
<a href="./system-design-connection">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Complete Pattern Reference"
  icon="🗺️"
  difficulty="advanced"
  :tags="['GoF Catalog', 'CQRS', 'Outbox', 'Sharding']"
>
A searchable index mapping 20+ GoF patterns alongside distributed counterparts (CQRS, Bulkhead, Outbox, Sidecar, Leader Election).
<br/><br/>
<a href="./design-patterns-in-system-design">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Circuit Breakers"
  icon="⚡"
  difficulty="advanced"
  :tags="['Resilience', 'Fast-Fail', 'Degradation']"
>
Stop hanging dependencies from exhausting threads using the CLOSED, OPEN, and HALF_OPEN state machine.
<br/><br/>
<a href="./circuit-breakers">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Exponential Backoff & Jitter"
  icon="⏱️"
  difficulty="advanced"
  :tags="['Retries', 'Thundering Herd']"
>
Space out retry waves and inject randomness so recovering servers are not crushed by synchronized clients.
<br/><br/>
<a href="./exponential-backoff">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Idempotency Keys"
  icon="🔑"
  difficulty="advanced"
  :tags="['Payments', 'Safety', 'Deduplication']"
>
Safely retry mutating POST requests after timeouts without ever charging a customer twice.
<br/><br/>
<a href="./idempotency-keys">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Saga Pattern"
  icon="🔄"
  difficulty="advanced"
  :tags="['Transactions', 'Compensation', 'Workflows']"
>
Maintain business consistency across microservice databases using forward actions and compensating rollbacks.
<br/><br/>
<a href="./saga-pattern">Read Guide →</a>
</ConceptCard>
<ConceptCard
  title="Event Sourcing"
  icon="📜"
  difficulty="advanced"
  :tags="['Ledger', 'Audit', 'Time-Travel']"
>
Store every state transition as an immutable append-only fact stream instead of overwriting database rows.
<br/><br/>
<a href="./event-sourcing">Read Guide →</a>
</ConceptCard>
</div>

---

## 2. Single-Process Code vs. Distributed Pattern Mindset

| Dimension                      | Single-Process Naive Code                                      | Distributed Resilience Stack                                               |
| :----------------------------- | :------------------------------------------------------------- | :------------------------------------------------------------------------- |
| **Upstream Slowdown**          | Request threads block indefinitely waiting for socket timeouts | **Circuit Breaker** trips to `OPEN` and returns a fast fallback in `< 5ms` |
| **Transient Network Drops**    | Immediate failure or tight `while` loop hammering the target   | **Exponential Backoff + Jitter** spreads load across safe windows          |
| **Client Timeout + Retry**     | Second `POST /charge` bills the user's card twice              | **Idempotency Keys** deduplicate retries and replay cached responses       |
| **Cross-Service Atomicity**    | Slow 2PC distributed locks stall all nodes if one crashes      | **Saga Pattern** chains local commits with compensating undo steps         |
| **Audit & Compliance History** | `UPDATE` overwrites prior balance with zero trace of "why"     | **Event Sourcing** preserves every immutable transition forever            |

<TradeOffTable
  left-title="Ad-Hoc Microservice Calls"
  left-tagline="Simple initially; fragile under real load"
  right-title="Layered Pattern Architecture"
  right-tagline="Higher upfront discipline; predictable failure modes"
  :rows="[
    {
      label: 'Dependency outage impact',
      left: 'Cascading thread starvation across upstream callers',
      right: 'Isolated blast radius with fast-fail fallbacks (Circuit Breaker + Bulkhead)',
      why: 'Slow responses consume worker threads longer than fast HTTP 500 errors.'
    },
    {
      label: 'Data consistency model',
      left: 'Inconsistent partial writes when step 2 of 3 fails',
      right: 'Eventual consistency enforced deterministically via Saga compensation',
      why: 'Distributed services cannot safely hold cross-network database locks at web scale.'
    },
    {
      label: 'Debugging production bugs',
      left: 'Current row state only; no replay of intermediate mutations',
      right: 'Exact historical state reconstruction via append-only Event Store',
      why: 'Immutable event logs make financial disputes and state regressions reproducible.'
    }
  ]"
/>

---

## 3. Interactive Code Lab: Resilient Checkout Pipeline

Click **Run** below to watch four patterns cooperate in memory: two consecutive failures trip the circuit breaker `OPEN` (rerouting request #3 to a queued fallback), a recovered gateway captures request #4 and appends to the event ledger, and a duplicate retry with key `k-4` returns the cached receipt without re-charging.

<CodePlayground
  title="Interactive Lab: Checkout Pipeline (Idempotency + Backoff + Breaker + Ledger)"
  description="Edit failures, keys, or gatewayHealth to see how idempotency caching, breaker tripping, fallback queuing, and event auditing work together."
  :code="readmeCode"
  editorHeight="440px"
/>

---

## 4. Probabilistic Data Structures: Bloom Filters & Count-Min Sketches

Large distributed storage engines and API edges routinely face questions like _"Has this 10-billion-row database ever seen user ID X?"_ or _"Which 100 endpoints are absorbing the most traffic right now?"_ Storing every exact key in RAM would require gigabytes of memory. **Probabilistic data structures** trade a tiny, mathematically bounded approximation error for **orders-of-magnitude memory savings**.

### How a Bloom Filter Works

A **Bloom Filter** answers **set membership** queries (_"Is `X` in the set?"_) using a compact bit array of length $m$ (initialized to `0`) and $k$ independent hash functions:

1. **Insert(`x`):** Compute $h_1(x), h_2(x), \dots, h_k(x) \pmod m$ and set those $k$ bits to `1`.
2. **Contains(`x`):** Inspect those exact $k$ bit positions:
   - If **any** bit is `0`, `x` is **definitely NOT in the set** (**0% false negatives** — false negatives are impossible).
   - If **all** bits are `1`, `x` is **probably in the set** (other inserted keys may have set those same bits by collision, causing a **false positive**).

<MathFormula
  latex="p \approx \left(1 - e^{-kn / m}\right)^k"
  tooltip="Approximate false positive rate for a Bloom filter with m bits, k hash functions, and n inserted elements"
  display
/>

### Two Critical Bloom Filter Rules in Production

- **Deletion requires Counting or Cuckoo Filters:** You cannot clear a `1` bit to `0` in a standard Bloom filter because other keys likely share that bit—clearing it would introduce **false negatives**! Use a **Counting Bloom Filter** (multi-bit counters) or **Cuckoo Filter** when deletions are needed.
- **Capacity Saturation:** If you insert significantly more items $n$ than the filter was sized for, nearly every bit flips to `1`, pushing the false-positive rate toward **100%** (every lookup returns "maybe present", defeating the optimization).

### Interactive Visualizer: Bloom Filter

Insert keys, probe unseen values, and watch bit collisions trigger false positives live:

<ClientOnly><BloomFilter /></ClientOnly>

### Bloom Filter vs. Count-Min Sketch

While both hash items into compact fixed-size arrays, they solve completely different problems:

<TradeOffTable
  left-title="Bloom Filter"
  left-tagline="Space-efficient set membership"
  right-title="Count-Min Sketch"
  right-tagline="Sublinear stream frequency estimation"
  :rows="[
    {
      label: 'Question answered',
      left: 'Have I ever seen item X before? (Boolean maybe/no)',
      right: 'Roughly how many times has item X appeared? (Estimated integer count)',
      why: 'Bloom filters store presence bits; Count-Min Sketches store integer counters across d rows x w columns.'
    },
    {
      label: 'Error guarantee',
      left: 'Zero false negatives; bounded false positives',
      right: 'Never underestimates true frequency; overestimates bounded by epsilon/delta',
      why: 'Taking the minimum counter across d hash rows bounds collision inflation upward only.'
    },
    {
      label: 'Supports deletion?',
      left: 'No (requires Counting Bloom Filter or Cuckoo Filter)',
      right: 'Only with signed updates (Turnstile model), usually sliding time windows reset sketches',
      why: 'Bit-OR cannot be reversed without knowing collision multiplicity.'
    },
    {
      label: 'Production systems',
      left: 'Cassandra / RocksDB SSTables, Google Bigtable, Chrome malicious URL check',
      right: 'CDN one-hit-wonder filters, DDoS heavy-hitter detection, Redis Top-K analytics',
      why: 'Databases skip unnecessary disk reads; streaming platforms track heavy hitters in kilobytes.'
    }
  ]"
/>

### Standalone JavaScript Implementation (Bloom Filter)

```javascript
// Minimal, dependency-free Bloom Filter using Kirsch-Mitzenmacher double hashing
export class BloomFilter {
  constructor(bitSize = 256, hashCount = 3) {
    this.m = bitSize;
    this.k = hashCount;
    this.bits = new Uint8Array(Math.ceil(bitSize / 8));
  }

  #hashes(value) {
    const str = String(value);
    let h1 = 2166136261 >>> 0; // FNV-1a
    let h2 = 5381 >>> 0; // djb2
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
      h2 = ((h2 << 5) + h2 + ch) >>> 0;
    }
    // Derive k bit indices from two base hashes: (h1 + i * h2) mod m
    const indices = [];
    for (let i = 0; i < this.k; i++) {
      indices.push((h1 + i * h2) % this.m);
    }
    return indices;
  }

  add(value) {
    for (const bitIdx of this.#hashes(value)) {
      this.bits[bitIdx >> 3] |= 1 << (bitIdx & 7);
    }
  }

  mightContain(value) {
    for (const bitIdx of this.#hashes(value)) {
      if ((this.bits[bitIdx >> 3] & (1 << (bitIdx & 7))) === 0) {
        return false; // 100% certain NOT present
      }
    }
    return true; // Probably present
  }
}

const bf = new BloomFilter(512, 4);
bf.add("sstable-key:user_1042");
bf.add("sstable-key:user_8811");

console.log(bf.mightContain("sstable-key:user_1042")); // true
console.log(bf.mightContain("sstable-key:never_seen")); // false (most of the time)
```

---

## 5. Real-World Use Cases

| Company / System                 | Pattern Combination                    | Operational Impact                                                                                 |
| :------------------------------- | :------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **Stripe Payments API**          | Idempotency Keys + Exponential Backoff | Clients retry network timeouts safely for 24 hours without duplicate charges or lost transactions  |
| **Apache Cassandra & RocksDB**   | Bloom Filters per SSTable              | Eliminates unnecessary disk seeks for non-existent keys on LSM-tree read paths                     |
| **Netflix Edge & Microservices** | Circuit Breakers + Fallbacks           | Serves cached popular titles when personalized ML recommendation clusters slow down                |
| **Uber & Travel Booking**        | Orchestrated Sagas + Outbox            | Coordinates payments, seat reservations, and driver payouts across isolated microservice databases |
| **Modern Banking Ledgers**       | Event Sourcing + Snapshots             | Guarantees tamper-evident regulatory audits and exact point-in-time balance reconstruction         |

---

## 6. Check Your Understanding

Test your mastery of Bloom Filters, Count-Min Sketches, and probabilistic space-accuracy trade-offs:

<Quiz quiz-id="09-design-patterns-bloom-filters" />

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/system-design-connection',
      title: 'GoF to System Design Bridge',
      icon: '🌉',
      description: 'See how single-process OOP patterns evolve across network hops.'
    },
    {
      slug: '09-design-patterns/circuit-breakers',
      title: 'Circuit Breakers',
      icon: '⚡',
      description: 'Prevent cascading latency and thread exhaustion with state machines.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Make mutating API endpoints safely retryable.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern',
      icon: '🔄',
      description: 'Coordinate distributed transactions via compensating rollbacks.'
    },
    {
      slug: '09-design-patterns/design-patterns-in-system-design',
      title: 'Complete Pattern Reference',
      icon: '🗺️',
      description: 'Master GoF + Distributed pattern selection with decision flows.'
    }
  ]"
/>
