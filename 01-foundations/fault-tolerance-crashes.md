---
title: Fault Tolerance & Server Crashes
related:
  - foundations/clustering-fundamentals
  - foundations/load-balancing-algorithms
  - foundations/system-design-patterns
  - design-patterns/circuit-breakers
  - design-patterns/exponential-backoff
---

# 💥 What Happens When Servers Crash?

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** In a single-server app, a crash is a catastrophe; in distributed systems, a crash is **just Tuesday** — **fault tolerance** means designing your system to detect failures quickly, isolate broken parts, and keep serving users without losing data.

Think of a modern commercial airplane. Engineers do **not** assume an engine will never fail mid-flight. Instead, the plane has **redundant engines** (redundancy), **dashboard sensors** (health checks), **fuel shutoff valves** so one damaged engine doesn't catch the wing on fire (**circuit breakers & bulkheads**), and **backup flight controls** (**graceful degradation**).

Software systems at scale work the exact same way. Servers **will** crash — disks wear out, memory leaks happen, cloud VMs reboot, and network cables drop packets. Great engineers don't try to eliminate crashes; they build architectures that **survive** them effortlessly.

---

## Quick Navigation

- [1. Anatomy of a Server Crash](#1-anatomy-of-a-server-crash)
- [2. Step 1 — Detect Failures Fast (Health Checks & Probes)](#2-step-1--detect-failures-fast-health-checks--probes)
- [3. Step 2 — Contain the Crash (Redundancy, Statelessness & Draining)](#3-step-2--contain-the-crash-redundancy-statelessness--draining)
- [4. Step 3 — Prevent Cascading Failures (4 Defensive Patterns)](#4-step-3--prevent-cascading-failures-4-defensive-patterns)
- [5. JavaScript Code Examples & Live Simulator](#5-javascript-code-examples--live-simulator)
- [6. Recovery Targets (RTO vs. RPO) & Knowledge Check](#6-recovery-targets-rto-vs-rpo--knowledge-check)

---

## 1. Anatomy of a Server Crash

A server stops serving users for four main reasons — and not all of them look like a clean power-off!

<div class="concept-grid">

<ConceptCard title="Out of Memory (OOM Kill)" icon="🧠" difficulty="beginner" :tags="['ram', 'leak', 'spike']">
A sudden traffic spike or memory leak fills 100% of available RAM. The
operating system kernel steps in and kills the process instantly to protect the
machine.
</ConceptCard>

<ConceptCard title="Software Bugs & Deadlocks" icon="🐛" difficulty="beginner" :tags="['exception', 'freeze']">
An uncaught exception crashes the process — or worse, an infinite loop or
database lock freezes the server so it stops responding while still appearing
"running."
</ConceptCard>

<ConceptCard title="Hardware & Host Failures" icon="🔌" difficulty="beginner" :tags="['disk', 'cloud-vm']">
A physical SSD fails, a power supply drops, a CPU overheats, or a cloud
provider terminates a spot/preemptible VM for maintenance.
</ConceptCard>

<ConceptCard title="Network Partitions & Grey Failures" icon="🌐" difficulty="beginner" :tags="['latency', 'packet-loss']">
The server itself is completely healthy, but a switch misconfiguration or packet
loss disconnects it from the database or delays responses by 30+ seconds.
</ConceptCard>

</div>

### What Breaks Without Fault Tolerance? (The Domino Effect)

If you have no isolation or recovery strategy, **one server crashing often kills the healthy servers too** — a disaster known as a **Cascading Failure**:

```mermaid
flowchart TD
    Crash["💥 Server 2 Crashes<br/>(Memory Spike)"] --> Shift["📈 Load Balancer Shifts 100% Traffic<br/>to Servers 1 & 3"]
    Shift --> Overload["🔥 Servers 1 & 3 Hit 100% CPU & RAM"]
    Overload --> Retry["🔁 Impatient Clients Retry Immediately<br/>(Thundering Herd — 3× Extra Traffic!)"]
    Retry --> Total["☠️ Servers 1 & 3 Crash Too<br/>(Full Outage: 502 / 504 Errors)"]
```

---

## 2. Step 1 — Detect Failures Fast (Health Checks & Probes)

Before your system can route around a broken server, the **Load Balancer** or **Orchestrator** (like Kubernetes or AWS ECS) must **detect** that the server is sick.

It does this using periodic **Health Checks** — sending a lightweight `GET /healthz` ping every few seconds.

```mermaid
sequenceDiagram
    participant LB as ⚖️ Load Balancer
    participant S1 as 🟢 Server 1 (Healthy)
    participant S2 as 💥 Server 2 (Crashed)

    LB->>S1: GET /healthz
    S1-->>LB: 200 OK { status: "ready" }
    Note right of LB: Keep Server 1 in traffic pool

    LB->>S2: GET /healthz
    Note over S2: Process crashed or DB lost!
    LB--xS2: Timeout / 503 Service Unavailable
    Note right of LB: Failed 3 checks in a row → Remove Server 2!
    LB->>S1: Route all user requests to healthy servers
```

### Liveness vs. Readiness Probes (Don't Mix Them Up!)

Modern platforms like Kubernetes split health checks into two separate questions:

<TradeOffTable
  left-title="Liveness Probe (/livez)"
  left-tagline="Should I restart this process?"
  right-title="Readiness Probe (/readyz)"
  right-tagline="Should I send user traffic right now?"
  :rows="[
    {
      label: 'Question it answers',
      left: 'Is the app deadlocked or completely broken?',
      right: 'Is the app warmed up and connected to dependencies (DB/Redis)?',
      why: 'A server booting up or temporarily waiting for Redis might still be alive — restarting it would only make recovery slower.'
    },
    {
      label: 'Action when it fails',
      left: 'Kill and restart the container/process',
      right: 'Temporarily stop sending traffic from the Load Balancer',
      why: 'Removing an unready node from the Load Balancer protects users immediately without destroying useful debugging state or triggering a restart loop.'
    },
    {
      label: 'What it should check',
      left: 'Lightweight check: event loop responsive, process not deadlocked',
      right: 'Real dependencies: database pool, Redis connection, not shutting down',
      why: 'Never tie Liveness to external database health — if the database restarts for 5 seconds, you do not want Kubernetes rebooting every web server simultaneously!'
    }
  ]"
/>

---

## 3. Step 2 — Contain the Crash (Redundancy, Statelessness & Draining)

Once a broken server is detected, three architectural habits ensure users barely notice anything happened.

### 3.1 Redundancy + Stateless Design

```mermaid
flowchart LR
    User["👥 User Requests"] --> LB["⚖️ Load Balancer"]
    LB --> S1["🟢 Server 1 (Healthy)"]
    LB -. "X Removed from pool" .-> S2["💥 Server 2 (Crashed)"]
    LB --> S3["🟢 Server 3 (Healthy)"]
    S1 --> Redis[("⚡ Shared Redis & DB")]
    S3 --> Redis
```

- **Active-Active Redundancy:** Run at least **N+1** (ideally **N+2**) instances so losing one node leaves enough capacity to serve live traffic smoothly.
- **Stateless Servers:** Never keep login sessions, shopping carts, or uploaded files only in server RAM. Store them in **Redis**, **PostgreSQL**, or **S3** so when Server 2 explodes, Server 1 can seamlessly finish the user's next click!

### 3.2 Graceful Shutdown (`SIGTERM` Draining) vs. Hard Crash

Not every crash is an unexpected power outage — servers also stop during deployments, autoscaling scale-ins, and rolling OS updates. If you terminate a process instantly (`SIGKILL`), every user mid-checkout gets a `502 Bad Gateway`!

Instead, production servers catch `SIGTERM` and perform a **Graceful Shutdown**:

```mermaid
sequenceDiagram
    participant Orch as 🧠 Orchestrator (K8s / ECS)
    participant LB as ⚖️ Load Balancer
    participant S as 🖥️ App Server

    Orch->>S: 1. Send SIGTERM ("Please shut down soon")
    S->>S: 2. Flip isShuttingDown = true (/readyz returns 503)
    LB->>S: 3. Health check sees 503 → Stops sending NEW requests
    Note over S: 4. Finish active in-flight HTTP requests & DB writes
    S->>S: 5. Close DB & Redis connection pools cleanly
    S-->>Orch: 6. Exit code 0 (Zero dropped user requests! ✅)
```

---

## 4. Step 3 — Prevent Cascading Failures (4 Defensive Patterns)

When a downstream server or API slows down or crashes, **the worst thing your callers can do is keep hammering it without limits**. Combine these four protective patterns:

### 1. Strict Timeouts (Never Wait Forever)

If a crashed/frozen dependency hangs for 60 seconds per request, your calling server runs out of open sockets and memory waiting on it. Always set tight client timeouts (e.g., `2–3 seconds`).

### 2. Exponential Backoff with Jitter

Retrying immediately after a failure creates a **Thundering Herd** — thousands of clients slam a struggling server at the exact same instant. Instead, double the wait time after each failure and add random **jitter** so retries spread out smoothly:

<MathFormula
  latex="T_{\text{wait}} = T_{\text{base}} \times 2^{\text{attempt}} + \text{jitter}"
  tooltip="Each retry waits exponentially longer (for example 200ms, 400ms, 800ms) plus a random jitter offset so thousands of clients do not retry at the exact same millisecond."
  display
/>

> [!WARNING]
> **Only retry safe errors:** Retry transient network errors, timeouts, `429 Too Many Requests`, and `5xx` server errors (`502`, `503`, `504`). **Never** retry `400 Bad Request`, `401 Unauthorized`, or `404 Not Found` — retrying invalid user input only wastes resources!

### 3. Circuit Breaker (`CLOSED` → `OPEN` → `HALF-OPEN`)

Just like an electrical breaker in your home prevents an overloaded wire from burning down the house, a software **Circuit Breaker** stops calling a broken service once errors cross a threshold:

```mermaid
flowchart LR
    Closed["🟢 CLOSED<br/>Normal Traffic Flows"] -->|"Failures ≥ Threshold<br/>(e.g., 5 errors in a row)"| Open["🔴 OPEN<br/>Fail Fast Instantly!<br/>Return Cached Fallback"]
    Open -->|"Cooldown Timer Expires<br/>(e.g., after 10 seconds)"| Half["🟡 HALF-OPEN<br/>Allow 1 Test Probe Request"]
    Half -->|"Probe Succeeds ✅"| Closed
    Half -->|"Probe Fails ❌"| Open
```

### 4. Idempotency Keys & Graceful Degradation

- **Idempotency Keys:** If a payment server crashes _after_ charging a card but _before_ sending the HTTP response back, retrying without protection could charge the user twice! Sending a unique `Idempotency-Key` header lets the server return the saved first result instead of repeating the charge.
- **Graceful Degradation (Fallbacks):** If the **Recommendations** microservice crashes on an e-commerce site, don't crash the whole product page — hide the "Recommended for You" box (or show popular cached items) and let the customer check out!

---

## 5. JavaScript Code Examples & Live Simulator

Let's bring all of these resilience patterns together in JavaScript — starting with an **interactive browser simulator** you can run right here, followed by **production Node.js server & client implementations**.

### 5.1 Interactive Sandbox: Circuit Breaker + Retry Simulator

Click **Run Code** below to simulate calling an unstable downstream server: watch transient retries succeed, watch consecutive crashes trip the **Circuit Breaker** to `OPEN` (returning a friendly fallback instead of waiting on timeouts), and watch the `HALF-OPEN` probe heal automatically once the server comes back!

<CodePlayground
  title="Resilient Client: Circuit Breaker + Fallback Simulator"
  description="Watch requests flow through CLOSED -> OPEN (fast-fail fallback) -> HALF-OPEN -> CLOSED recovery as a server crashes and recovers."
  editor-height="400px"
  :code="[
    'class CircuitBreaker {',
    '  constructor({ failureThreshold = 3, cooldownMs = 5000 } = {}) {',
    '    this.state = \'CLOSED\'; // CLOSED | OPEN | HALF_OPEN',
    '    this.failures = 0;',
    '    this.failureThreshold = failureThreshold;',
    '    this.cooldownMs = cooldownMs;',
    '    this.nextAttemptTime = 0;',
    '  }',
    '',
    '  execute(nowMs, remoteCall, fallback) {',
    '    // 1. If circuit is OPEN, check if cooldown period has passed',
    '    if (this.state === \'OPEN\') {',
    '      if (nowMs < this.nextAttemptTime) {',
    '        log(\'  🔴 [OPEN] Fast-fail! Returning fallback without hitting dead server.\');',
    '        return fallback();',
    '      }',
    '      this.state = \'HALF_OPEN\';',
    '      log(\'  🟡 [HALF-OPEN] Cooldown finished — sending 1 probe request...\');',
    '    }',
    '',
    '    try {',
    '      const result = remoteCall();',
    '      // Success resets failure counter and heals circuit',
    '      if (this.state === \'HALF_OPEN\') {',
    '        log(\'  💚 Probe succeeded! Circuit healed -> CLOSED.\');',
    '      }',
    '      this.state = \'CLOSED\';',
    '      this.failures = 0;',
    '      return result;',
    '    } catch (err) {',
    '      this.failures += 1;',
    '      log(\'  ❌ Remote call failed (\' + err.message + \') [failures=\' + this.failures + \']\');',
    '',
    '      if (this.state === \'HALF_OPEN\' || this.failures >= this.failureThreshold) {',
    '        this.state = \'OPEN\';',
    '        this.nextAttemptTime = nowMs + this.cooldownMs;',
    '        log(\'  ⚡ Circuit TRIPPED -> OPEN for \' + (this.cooldownMs / 1000) + \'s!\');',
    '      }',
    '      return fallback();',
    '    }',
    '  }',
    '}',
    '',
    'let serverHealthy = true;',
    'const breaker = new CircuitBreaker({ failureThreshold: 3, cooldownMs: 5000 });',
    '',
    'const callRecommendationService = () => {',
    '  if (!serverHealthy) throw new Error(\'503 Server Crashed\');',
    '  return { source: \'live\', items: [\'Mechanical Keyboard\', \'USB-C Hub\'] };',
    '};',
    'const cachedFallback = () => ({ source: \'fallback-cache\', items: [\'Top Sellers\'] });',
    '',
    'log(\'--- Phase 1: Healthy Server (t=0s) ---\');',
    'log(\'Response:\', breaker.execute(0, callRecommendationService, cachedFallback));',
    '',
    'log(\'\');',
    'log(\'--- Phase 2: Server Crashes (t=1s..4s) ---\');',
    'serverHealthy = false;',
    'for (let t = 1000; t <= 4000; t += 1000) {',
    '  log(\'Request at t=\' + (t / 1000) + \'s:\');',
    '  log(\'  Result:\', breaker.execute(t, callRecommendationService, cachedFallback));',
    '}',
    '',
    'log(\'\');',
    'log(\'--- Phase 3: Server Recovers & Cooldown Ends (t=9s) ---\');',
    'serverHealthy = true;',
    'log(\'Response:\', breaker.execute(9000, callRecommendationService, cachedFallback));'
  ].join('\n')"
/>

---

### 5.2 Server-Side Resilience in Node.js (Readiness + Graceful `SIGTERM` Drain)

Here is how a production Express/Node.js service handles `/livez`, `/readyz`, and zero-downtime `SIGTERM` draining:

```javascript
// server.mjs — Production health probes + graceful shutdown
import express from "express";

const app = express();
let isShuttingDown = false;

// Mock dependency check (replace with real pool.query('SELECT 1') / redis.ping())
async function checkDatabase() {
  return true;
}

// 1. Liveness Probe: Is the Node event loop alive?
app.get("/livez", (_req, res) => {
  res.status(200).json({ status: "alive" });
});

// 2. Readiness Probe: Should the Load Balancer send live user traffic here?
app.get("/readyz", async (_req, res) => {
  if (isShuttingDown) {
    // Returning 503 makes the LB drain traffic BEFORE the server stops
    return res.status(503).json({ status: "draining" });
  }

  const dbOk = await checkDatabase().catch(() => false);
  if (!dbOk) {
    return res.status(503).json({ status: "db_unavailable" });
  }

  res.status(200).json({ status: "ready" });
});

app.get("/api/orders", (_req, res) => {
  res.json({ ok: true, pid: process.pid });
});

const server = app.listen(3000, () => {
  console.log(`Server listening on port 3000 (PID ${process.pid})`);
});

// 3. Graceful Shutdown: Finish in-flight requests before exiting
function gracefulShutdown(signal) {
  console.log(`${signal} received — draining active connections...`);
  isShuttingDown = true;

  // Stop accepting brand new TCP connections, wait for active requests to finish
  server.close(() => {
    console.log("All in-flight requests completed. Exiting cleanly.");
    process.exit(0);
  });

  // Safety valve: force exit if a hung connection refuses to close after 10s
  setTimeout(() => {
    console.error("Drain timeout exceeded — forcing shutdown.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
```

---

### 5.3 Client-Side Resilience (`fetch` with Timeout, Jittered Backoff & `Idempotency-Key`)

When calling downstream APIs from JavaScript (browser or Node.js `18+`), wrap `fetch` with a hard timeout, jittered retries for `5xx`/network failures, and an `Idempotency-Key` so retries never duplicate mutations:

```javascript
// resilient-fetch.js — Safe client retries with timeout, jitter, and idempotency
async function fetchWithResilience(url, options = {}, config = {}) {
  const { maxRetries = 3, baseDelayMs = 200, timeoutMs = 2500 } = config;

  // Reuse one idempotency key across all retry attempts of the same user action
  const headers = new Headers(options.headers || {});
  if (
    options.method &&
    options.method !== "GET" &&
    !headers.has("Idempotency-Key")
  ) {
    headers.set("Idempotency-Key", crypto.randomUUID());
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });

      // Retry only transient server/rate-limit errors (not 400/401/404!)
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === maxRetries) {
        return response;
      }
    } catch (error) {
      // Network failure or AbortSignal timeout
      if (attempt === maxRetries) throw error;
    }

    // Exponential backoff (200ms -> 400ms -> 800ms) + random jitter (0..150ms)
    const expDelay = baseDelayMs * 2 ** attempt;
    const jitter = Math.floor(Math.random() * 150);
    await new Promise((resolve) => setTimeout(resolve, expDelay + jitter));
  }
}
```

---

## 6. Recovery Targets (RTO vs. RPO) & Knowledge Check

When architects discuss how well a system survives crashes, they measure two numbers:

<TradeOffTable
  left-title="RTO (Recovery Time Objective)"
  left-tagline="How long can the system stay down?"
  right-title="RPO (Recovery Point Objective)"
  right-tagline="How much data loss is acceptable?"
  :rows="[
    {
      label: 'What it measures',
      left: 'Maximum acceptable downtime after a crash (minutes / seconds)',
      right: 'Maximum age of lost recent writes (seconds / zero data loss)',
      why: 'RTO is about restoring service availability; RPO is about how frequently backups or replicas persist committed writes.'
    },
    {
      label: 'Example target',
      left: 'RTO = 30 seconds (LB + health checks swap to standby nodes)',
      right: 'RPO = 0 seconds for payments (synchronous replication to standby)',
      why: 'A blog might tolerate RPO = 1 hour (hourly backups), while a bank requires RPO = 0 so zero confirmed transactions vanish on a crash.'
    }
  ]"
/>

### Test Your Understanding

<Quiz
  quiz-id="01-foundations-fault-tolerance"
  title="Fault Tolerance & Server Crashes Knowledge Check"
  description="Verify your grasp of health checks, graceful shutdowns, jittered retries, circuit breakers, and cascading failure prevention."
  :questions="[
    {
      id: 'ft-1',
      question: 'Why should retry delays include random jitter in addition to exponential backoff?',
      options: [
        'To reduce JSON payload size over HTTP',
        'To prevent thousands of clients from retrying at the exact same millisecond (Thundering Herd)',
        'To bypass TLS certificate verification',
        'To keep server RAM caches permanently warm'
      ],
      answer: 1,
      hint: 'Imagine 10,000 mobile apps all waiting exactly 2.000 seconds before retrying together.',
      explanation: 'Without jitter, clients that failed together wait identical intervals and slam the recovering server in synchronized waves. Random jitter spreads retries smoothly over time.'
    },
    {
      id: 'ft-2',
      question: 'What is the main risk of tying a Kubernetes Liveness probe (/livez) directly to an external database ping?',
      options: [
        'Liveness probes cannot return HTTP 200',
        'If the database briefly hiccups, Kubernetes may reboot every web server at once and worsen the outage',
        'Databases reject GET requests from load balancers',
        'Readiness probes automatically turn into Circuit Breakers'
      ],
      answer: 1,
      hint: 'Should a web server process be killed and restarted just because an external DB blinked for 3 seconds?',
      explanation: 'Readiness probes should reflect dependency health (stop sending new traffic), while Liveness probes should only restart processes whose own runtime is deadlocked or unrecoverable.'
    },
    {
      id: 'ft-3',
      question: 'In the Circuit Breaker pattern, what happens when the breaker enters the OPEN state?',
      options: [
        'It doubles the timeout duration for every incoming request',
        'It fails fast immediately (or returns a fallback) without calling the unhealthy downstream service',
        'It restarts the database automatically',
        'It forwards traffic to all crashed servers in Round Robin'
      ],
      answer: 1,
      hint: 'Think about why a home circuit breaker trips.',
      explanation: 'An OPEN circuit breaker immediately short-circuits calls and returns a fast error or fallback response, giving the struggling dependency breathing room to recover.'
    },
    {
      id: 'ft-4',
      question: 'Which HTTP status codes should a resilient client generally NOT retry?',
      options: [
        '503 Service Unavailable and 504 Gateway Timeout',
        '400 Bad Request and 404 Not Found',
        '502 Bad Gateway',
        '429 Too Many Requests (after backoff)'
      ],
      answer: 1,
      hint: 'Will sending the exact same invalid payload a second time suddenly become valid?',
      explanation: '4xx errors like 400 Bad Request or 404 Not Found indicate client/input issues that will fail identically on retry (aside from rate-limit 429 or timeouts like 408).'
    },
    {
      id: 'ft-5',
      question: 'During a graceful SIGTERM shutdown, an application should flip its readiness endpoint to 503 and finish active in-flight requests before exiting.',
      type: 'boolean',
      answer: true,
      hint: 'Think about how the Load Balancer knows to stop sending new work while current requests wrap up.',
      explanation: 'True! Marking /readyz as 503 tells the Load Balancer to stop routing new requests to the terminating instance while server.close() lets active user requests finish cleanly.'
    }
  ]"
/>

### Resiliency Checklist

- [ ] **Detect:** Every server exposes separate `/livez` and `/readyz` health endpoints.
- [ ] **Isolate:** Load balancers remove unhealthy nodes quickly and servers drain gracefully on `SIGTERM`.
- [ ] **Stateless:** User sessions and uploads live in Redis/DB/S3 so any node crash loses zero user state.
- [ ] **Protect Callers:** Outgoing requests enforce timeouts, jittered backoff (on safe/idempotent operations), and circuit breakers with graceful fallbacks.

---

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/clustering-fundamentals',
      title: 'Clustering Fundamentals',
      icon: '🧩',
      description: 'Unite multiple servers for horizontal scaling, heartbeats, and automatic failover.'
    },
    {
      slug: '01-foundations/load-balancing-algorithms',
      title: 'Load Balancing Algorithms',
      icon: '⚖️',
      description: 'How traffic directors route around crashed servers using Round Robin & Least Connections.'
    },
    {
      slug: '01-foundations/system-design-patterns',
      title: 'System Design Patterns',
      icon: '🏗️',
      description: 'Overview of retries, bulkheads, sagas, sidecars, and resiliency architecture.'
    },
    {
      slug: '09-design-patterns/circuit-breakers',
      title: 'Circuit Breakers Deep Dive',
      icon: '⚡',
      description: 'Production failure thresholds, sliding windows, half-open probing, and fallbacks.'
    },
    {
      slug: '09-design-patterns/exponential-backoff',
      title: 'Exponential Backoff & Jitter',
      icon: '🔁',
      description: 'Full jitter, decorrelated jitter, and retry budget math for distributed systems.'
    }
  ]"
/>

## Next Steps

- 🧩 **Scale Through Unity:** [Clustering Fundamentals](./clustering-fundamentals.md) — See how servers team up behind Load Balancers with heartbeats and stateless storage.
- ⚡ **Master Protection:** [Circuit Breakers Deep Dive](../09-design-patterns/circuit-breakers.md) — Explore sliding-window failure tracking and fallback strategies.
- 🔁 **Stop Thundering Herds:** [Exponential Backoff & Jitter](../09-design-patterns/exponential-backoff.md) · [Idempotency Keys](../09-design-patterns/idempotency-keys.md) — Learn how to retry safely at scale.
