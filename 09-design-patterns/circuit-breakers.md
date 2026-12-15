---
title: Circuit Breakers
related:
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
  - design-patterns/saga-pattern
  - foundations/system-design-patterns
---

<script setup>
const cbCode = `// Interactive Circuit Breaker Simulator (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)
class CircuitBreaker {
  constructor({ failureThreshold = 3, resetTimeoutMs = 4000, fallback = null } = {}) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.fallback = fallback;
    this.state = "CLOSED";
    this.failures = 0;
    this.nextAttemptAt = 0;
    this.clockMs = 1000;
  }

  advanceTime(ms) {
    this.clockMs += ms;
    log("  [Clock +" + ms + "ms -> t=" + this.clockMs + "ms]");
  }

  call(fn) {
    if (this.state === "OPEN") {
      if (this.clockMs >= this.nextAttemptAt) {
        this.state = "HALF_OPEN";
      } else {
        const fb = this.fallback ? this.fallback() : "503 Fast-Fail";
        return { executedRemote: false, state: this.state, result: fb };
      }
    }
    try {
      const value = fn();
      this.failures = 0;
      this.state = "CLOSED";
      return { executedRemote: true, state: this.state, result: value };
    } catch (err) {
      this.failures++;
      if (this.state === "HALF_OPEN" || this.failures >= this.failureThreshold) {
        this.state = "OPEN";
        this.nextAttemptAt = this.clockMs + this.resetTimeoutMs;
      }
      return { executedRemote: true, state: this.state, error: err.message };
    }
  }
}

let recsUp = false;
const getRecommendations = () => {
  if (!recsUp) throw new Error("504 Recommender Timeout");
  return ["Interstellar", "Arrival", "Dune"];
};

const breaker = new CircuitBreaker({
  failureThreshold: 3,
  resetTimeoutMs: 4000,
  fallback: () => ["Top 10 Trending (Cached Fallback)"],
});

log("=== Phase 1: Failures Trip Breaker OPEN ===");
for (let i = 1; i <= 4; i++) {
  log("Req #" + i + ":", JSON.stringify(breaker.call(getRecommendations)));
}

log("\\n=== Phase 2: Cooldown Elapsed -> HALF_OPEN Recovery ===");
breaker.advanceTime(4500);
recsUp = true;
log("Probe Req #5:", JSON.stringify(breaker.call(getRecommendations)));
log("Normal Req #6:", JSON.stringify(breaker.call(getRecommendations)));`;
</script>

# Circuit Breakers — Complete Guide

<DifficultyBadge level="advanced" />

In distributed architectures, **slowness is far deadlier than an instant crash**. If a downstream dependency dies immediately with `Connection Refused`, upstream callers finish in milliseconds. When that dependency silently hangs for 30 seconds per request, however, every caller thread, database connection, and load-balancer socket sits blocked waiting—causing **cascading failure** across unrelated features in the application.

Inspired by electrical circuit breakers that cut power before house wiring melts, the **Circuit Breaker pattern** wraps remote network calls in a stateful proxy that detects persistent failure, stops sending traffic to the struggling service (**fast-fail**), and periodically probes whether it has recovered.

---

## 1. The Problem: Cascading Thread Exhaustion

Without isolation, a secondary service outage silently destroys your primary user flows:

```mermaid
flowchart LR
    Users["Incoming Traffic<br/>(500 req/s)"] --> API["Checkout API<br/>(Max 200 Threads)"]
    API -->|"Hangs 30s per call"| Fraud["Stalled Fraud Service"]
    API -->|"No threads left!"| Health["Healthy Catalog Route<br/>(Times Out 503)"]

    style Fraud fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    style Health fill:#fef3c7,stroke:#d97706,color:#78350f
```

With a **Circuit Breaker** sitting between `Checkout API` and `Fraud Service`:

- As soon as consecutive timeouts or `5xx` failure rates exceed a threshold, the breaker **trips open**.
- Subsequent calls **immediately bypass the network** (`< 1ms`) and return a degraded fallback or `503 Service Unavailable`.
- Primary routes stay fast and responsive while the downstream team restarts or scales `Fraud Service`.

---

## 2. The Three-State Machine

<div class="concept-grid">
<ConceptCard
  title="CLOSED (Normal Operation)"
  icon="🟢"
  difficulty="beginner"
  :tags="['Baseline', 'Tracking']"
>
Requests pass straight through to the remote service. A sliding window records recent latency and failure counts. Tripping thresholds immediately open the circuit.
</ConceptCard>
<ConceptCard
  title="OPEN (Fast-Fail Isolation)"
  icon="🔴"
  difficulty="intermediate"
  :tags="['Fast-Fail', 'Zero Load']"
>
No remote requests are attempted at all—giving the overloaded dependency breathing room to flush queues and recover. Callers receive instant fallback responses or HTTP 503.
</ConceptCard>
<ConceptCard
  title="HALF_OPEN (Canary Probe)"
  icon="🟡"
  difficulty="advanced"
  :tags="['Recovery Test', 'Limited Concurrency']"
>
Once the cool-down timer expires, a limited probe budget is allowed through. Success closes the circuit again; a single failure immediately snaps back to OPEN.
</ConceptCard>
</div>

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN : Failure rate / consecutive errors >= threshold
    OPEN --> HALF_OPEN : Cooldown resetTimeout elapsed
    HALF_OPEN --> CLOSED : Probe requests succeed
    HALF_OPEN --> OPEN : Any probe fails or times out
```

### Runtime Interaction Sequence

```mermaid
sequenceDiagram
    participant Client as Checkout Service
    participant CB as Circuit Breaker Proxy
    participant Down as Payment Gateway (Struggling)

    Note over CB: State = CLOSED
    Client->>CB: charge($50)
    CB->>Down: POST /charge (2s timeout)
    Down-->>CB: Timeout / HTTP 503 (x3 -> trips!)
    CB-->>Client: Error (Circuit switches -> OPEN)

    Note over CB: State = OPEN (Cooldown = 10s)
    Client->>CB: charge($50)
    Note right of CB: Short-circuits immediately (0 network I/O)
    CB-->>Client: Instant Fallback / 503 Fast-Fail

    Note over CB: 10s Elapsed -> State = HALF_OPEN
    Client->>CB: Probe request
    CB->>Down: POST /charge
    Down-->>CB: 200 OK
    CB-->>Client: Success (Resets -> CLOSED)
```

### Quantifying When to Trip

Production breakers like **Resilience4j** and **Envoy** evaluate failure rate over a rolling window rather than relying solely on raw consecutive errors—preventing a single momentary glitch under low traffic from opening the circuit prematurely:

<MathFormula
  latex="\text{Trip OPEN if } N_{\text{window}} \ge N_{\min} \;\land\; \frac{N_{\text{5xx}} + N_{\text{timeouts}}}{N_{\text{window}}} \ge \theta_{\text{error}}"
  tooltip="Require a minimum call volume N_min before evaluating error threshold theta_error (e.g., >= 20 calls and >= 50% failures)"
  display
/>

---

## 3. Interactive Simulator: State Transitions & Recovery

Click **Run** to step through phase 1 (three `504` timeouts trip the circuit `OPEN`, causing request #4 to skip the network entirely) and phase 2 (time advances past `resetTimeoutMs`, transitioning `OPEN -> HALF_OPEN -> CLOSED`):

<CodePlayground
  title="Interactive Lab: Circuit Breaker State Machine"
  description="Experiment with failureThreshold, resetTimeoutMs, and fallback values to observe how fast-fail protects callers."
  :code="cbCode"
  editorHeight="440px"
/>

---

## 4. Production JavaScript Implementation (Node.js ESM)

When building a real Node.js circuit breaker, watch out for **two subtle production traps**:

1. **Never count `4xx` validation errors as breaker failures:** A user sending an invalid credit card number (`400 Bad Request` or `402 Card Declined`) means the gateway is _working normally_. Only trip on timeouts, network errors, and `5xx` upstream outages!
2. **Always enforce a per-request timeout:** Use `AbortSignal.timeout(ms)` so slow sockets don't hang forever waiting for a TCP FIN packet.

```javascript
// circuit-breaker.mjs — Production-ready ESM Circuit Breaker with error classification
export class CircuitOpenError extends Error {
  constructor(message = "Circuit breaker is OPEN; failing fast") {
    super(message);
    this.name = "CircuitOpenError";
    this.statusCode = 503;
  }
}

export class CircuitBreaker {
  constructor({
    failureThreshold = 5,
    resetTimeoutMs = 10_000,
    successThreshold = 2,
    isSystemFailure = (err) =>
      !err.statusCode || err.statusCode >= 500 || err.statusCode === 429,
  } = {}) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.successThreshold = successThreshold;
    this.isSystemFailure = isSystemFailure;

    this.state = "CLOSED";
    this.failureCount = 0;
    this.halfOpenSuccesses = 0;
    this.nextAttemptAt = 0;
  }

  async execute(action, fallback = null) {
    if (this.state === "OPEN") {
      if (Date.now() < this.nextAttemptAt) {
        return fallback
          ? fallback(new CircuitOpenError())
          : Promise.reject(new CircuitOpenError());
      }
      this.state = "HALF_OPEN";
      this.halfOpenSuccesses = 0;
    }

    try {
      const result = await action();
      this.#onSuccess();
      return result;
    } catch (err) {
      // Only treat infrastructure/5xx errors as downstream health failures
      if (this.isSystemFailure(err)) {
        this.#onSystemFailure();
      }
      if (fallback) return fallback(err);
      throw err;
    }
  }

  #onSuccess() {
    if (this.state === "HALF_OPEN") {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.successThreshold) {
        this.state = "CLOSED";
        this.failureCount = 0;
        this.halfOpenSuccesses = 0;
      }
    } else {
      this.failureCount = 0;
    }
  }

  #onSystemFailure() {
    this.failureCount += 1;
    if (
      this.state === "HALF_OPEN" ||
      this.failureCount >= this.failureThreshold
    ) {
      this.state = "OPEN";
      this.nextAttemptAt = Date.now() + this.resetTimeoutMs;
    }
  }
}

// Usage in an HTTP endpoint or microservice client
export async function fetchRecommendationsWithBreaker(breaker, userId) {
  return breaker.execute(
    async () => {
      const res = await fetch(`https://recs.internal/v1/users/${userId}`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) {
        const err = new Error(`Recommender responded HTTP ${res.status}`);
        err.statusCode = res.status;
        throw err;
      }
      return res.json();
    },
    // Graceful degradation fallback: return non-personalized trending items instead of crashing the homepage
    () => ({
      source: "fallback-cache",
      items: ["popular-1", "popular-2", "popular-3"],
    })
  );
}
```

---

## 5. Architectural Trade-Offs

<TradeOffTable
  left-title="Fast-Fail Error (HTTP 503)"
  left-tagline="Best for critical write paths (Payments)"
  right-title="Degraded Cached Fallback"
  right-tagline="Best for read-heavy UI enrichment"
  :rows="[
    {
      label: 'User experience',
      left: 'Explicit retry prompt or queued order confirmation',
      right: 'Seamless UI rendering using generic or stale data',
      why: 'Users prefer seeing Popular Movies when personalization fails rather than an empty screen.'
    },
    {
      label: 'Data correctness risk',
      left: 'Zero risk of acting on stale state',
      right: 'Must be safe if cached prices/inventory are slightly outdated',
      why: 'Never use stale cache fallbacks for balance checks or seat reservations.'
    },
    {
      label: 'Best used with',
      left: 'Idempotency Keys + Exponential Backoff on client retries',
      right: 'Stale-While-Revalidate cache or precomputed static JSON',
      why: 'Write mutations need safe re-attempts; read personalization favors uptime.'
    }
  ]"
/>

<TradeOffTable
  left-title="Local In-Process Breaker (Opossum / Resilience4j)"
  left-tagline="Zero network overhead inside app runtime"
  right-title="Distributed Mesh Breaker (Envoy / Istio)"
  right-tagline="Consistent outlier detection at sidecar level"
  :rows="[
    {
      label: 'Per-instance awareness',
      left: 'Each pod tracks failures independently',
      right: 'Sidecar proxies enforce uniform outlier eviction across pods',
      why: 'If you have 200 pods, per-pod breakers still send 200 x threshold probe calls before opening.'
    },
    {
      label: 'Semantic awareness',
      left: 'High — can trigger business-level fallback methods cleanly',
      right: 'Low — only inspects HTTP codes, gRPC status, and timeouts',
      why: 'An Envoy proxy cannot compute an application-specific stale cart recommendation.'
    }
  ]"
/>

---

## 6. Real-World Production Use Cases

1. **Streaming Video Homepages (Netflix / Spotify):** Personalized "Top Picks For You" ML ranking takes ~120ms normally. If GPU inference latency spikes past 500ms, the breaker opens and returns a CDN-cached regional trending carousel so playback never stalls.
2. **Payment Processor Multi-Acquirer Failover:** Checkout routes transactions through `Acquirer A` by default. If `Acquirer A`'s breaker opens (`>= 50%` `5xx`/timeouts over 50 requests), traffic fails over automatically to secondary processor `Acquirer B`.
3. **E-Commerce Shipping Rate Estimator:** If the live FedEx/UPS shipping quote API is experiencing an outage, the circuit breaker falls back to a flat-rate zone table so customers can still complete checkout while shipping labels are booked asynchronously afterward.

---

## 7. Check Your Understanding

<Quiz
  quiz-id="09-design-patterns-circuit-breakers"
  title="Circuit Breaker Mastery Quiz"
  description="Verify your grasp of state transitions, failure classification, and cascading failure prevention."
  :questions="[
    {
      question: 'Why does a Circuit Breaker transition from OPEN to HALF_OPEN instead of jumping straight back to CLOSED when the timer expires?',
      options: [
        'To reset internal thread pool counters inside Node.js',
        'To test whether the downstream dependency can handle a few canary probes before unleashing 100% of queued traffic',
        'Because HTTP/2 forbids immediate reconnection after 503 responses',
        'To allow clients to flush stale Idempotency-Key caches first'
      ],
      correctIndex: 1,
      explanation: 'Sending 100% of traffic immediately after a cooldown can re-crash a barely recovered service (a self-inflicted DoS). HALF_OPEN limits traffic to a tiny canary probe budget first.'
    },
    {
      question: 'Which downstream response should NOT trip your payment gateway Circuit Breaker?',
      options: [
        'Socket timeout after 3,000ms',
        'HTTP 503 Service Unavailable',
        'HTTP 400 Bad Request / Invalid CVV from user input',
        'ECONNRESET network disconnect'
      ],
      correctIndex: 2,
      explanation: 'HTTP 400 errors indicate invalid client input—the gateway processed the validation healthily. Counting client input errors toward tripping the breaker could let bad bots take your API offline.'
    },
    {
      question: 'What happens in HALF_OPEN state if the very first canary probe fails?',
      options: [
        'It stays CLOSED and waits for more traffic',
        'It immediately flips back to OPEN and restarts the cooldown timer',
        'It retries infinitely in a tight while-loop',
        'It degrades permanently until an engineer restarts the server'
      ],
      correctIndex: 1,
      explanation: 'A failed probe proves the downstream service is still unhealthy, so the breaker snaps right back to OPEN to protect both services.'
    }
  ]"
/>

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/exponential-backoff',
      title: 'Exponential Backoff & Jitter',
      icon: '⏱️',
      description: 'Combine jittered retries with circuit breakers for maximum resilience.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Protect payment mutations when callers retry tripped requests.'
    },
    {
      slug: '09-design-patterns/design-patterns-in-system-design',
      title: 'Complete Pattern Reference',
      icon: '🗺️',
      description: 'Compare Circuit Breakers alongside Bulkheads and Rate Limiters.'
    }
  ]"
/>
