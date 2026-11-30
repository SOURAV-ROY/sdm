---
title: Dead Letter Queues (DLQ)
related:
  - messaging/README
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
  - design-patterns/circuit-breakers
  - databases/database-management
---

<script setup>
const dlqPlaygroundCode = `// Interactive Dead Letter Queue (DLQ), Retry Classifier & Re-Drive Simulator
// Click "Run Code" to watch how healthy jobs, transient errors, poison pills, and re-drives behave!

class NonRetryableError extends Error {
  constructor(message) {
    super(message);
    this.name = "NonRetryableError";
    this.retryable = false;
  }
}

class ResilientQueueSystem {
  constructor({ maxRetries = 3, baseDelayMs = 100, capDelayMs = 2000 } = {}) {
    this.maxRetries = maxRetries;
    this.baseDelayMs = baseDelayMs;
    this.capDelayMs = capDelayMs;
    this.mainQueue = [];
    this.dlq = [];
    this.processed = [];
    this.bugFixed = false;
  }

  publish(job) {
    this.mainQueue.push({ ...job, attempt: job.attempt || 1 });
  }

  // Exponential Backoff with Full Jitter
  backoffMs(attempt, seed = 0.5) {
    const exp = Math.min(this.capDelayMs, this.baseDelayMs * Math.pow(2, attempt - 1));
    return Math.round(exp * (0.5 + seed * 0.5));
  }

  executeJob(msg) {
    if (msg.type === "TRANSIENT_TIMEOUT" && msg.attempt < 2) {
      throw new Error("503 Upstream Timeout (transient)");
    }
    if (msg.type === "POISON_CORRUPT_FILE") {
      throw new NonRetryableError("FFmpeg invalid codec header (permanent poison pill)");
    }
    if (msg.type === "SCHEMA_BUG" && !this.bugFixed) {
      throw new Error("TypeError: Cannot read property 'currency' of undefined");
    }
    return { status: "OK", jobId: msg.id };
  }

  drainMainQueue() {
    const events = [];
    while (this.mainQueue.length > 0) {
      const msg = this.mainQueue.shift();
      try {
        this.executeJob(msg);
        this.processed.push(msg.id);
        events.push("OK  [" + msg.id + "] succeeded on attempt #" + msg.attempt);
      } catch (err) {
        const isRetryable = err.retryable !== false;
        if (isRetryable && msg.attempt < this.maxRetries) {
          const wait = this.backoffMs(msg.attempt);
          events.push("RET [" + msg.id + "] attempt #" + msg.attempt + " failed -> retry after " + wait + "ms (" + err.message + ")");
          this.mainQueue.push({ ...msg, attempt: msg.attempt + 1 });
        } else {
          const reason = isRetryable ? "max_retries_exhausted" : "non_retryable_poison_pill";
          this.dlq.push({
            id: msg.id,
            type: msg.type,
            attempts: msg.attempt,
            reason,
            error: err.message,
          });
          events.push("DLQ [" + msg.id + "] isolated to DLQ (" + reason + "): " + err.message);
        }
      }
    }
    return events;
  }

  redriveFixed({ maxBatch = 10 } = {}) {
    let requeued = 0;
    const remaining = [];
    for (const dead of this.dlq) {
      if (requeued < maxBatch && dead.reason !== "non_retryable_poison_pill") {
        this.publish({ id: dead.id, type: dead.type, attempt: 1 });
        requeued++;
      } else {
        remaining.push(dead);
      }
    }
    this.dlq = remaining;
    return requeued;
  }
}

const broker = new ResilientQueueSystem({ maxRetries: 3 });

// Enqueue mixed healthy, transient, poison-pill, and buggy-schema messages
broker.publish({ id: "video-101", type: "HEALTHY" });
broker.publish({ id: "email-102", type: "TRANSIENT_TIMEOUT" });
broker.publish({ id: "video-999", type: "POISON_CORRUPT_FILE" });
broker.publish({ id: "order-103", type: "SCHEMA_BUG" });
broker.publish({ id: "video-104", type: "HEALTHY" });

log("=== 1. Processing Main Queue (Healthy Jobs Never Blocked!) ===");
broker.drainMainQueue().forEach((line) => log(" ", line));

log("\\n=== 2. Queue State After Initial Drain ===");
log("Processed healthy jobs:", broker.processed);
log("DLQ alerts triggered (depth=" + broker.dlq.length + "):", broker.dlq);

log("\\n=== 3. Deploy Bugfix & Throttled Re-Drive ===");
broker.bugFixed = true;
const redriven = broker.redriveFixed({ maxBatch: 5 });
log("Re-drove", redriven, "recoverable message(s) (skipped permanent poison pill!)");
broker.drainMainQueue().forEach((line) => log(" ", line));
log("Final Processed:", broker.processed, "| Remaining DLQ:", broker.dlq.map((d) => d.id));`;
</script>

# ☠️ Dead Letter Queues (DLQ)

<DifficultyBadge level="intermediate" />

> Isolating poison-pill messages, preventing head-of-line blocking, and turning failed background jobs into safely inspectable, replayable events.

::: info Prerequisites
This guide builds on **[Messaging & Event-Driven Architecture →](./README.md)**, **[Exponential Backoff & Jitter →](../09-design-patterns/exponential-backoff.md)**, and **[Idempotency Keys →](../09-design-patterns/idempotency-keys.md)**.
:::

In event-driven systems, background workers pull tasks (transcoding videos, charging invoices, sending notifications) from **Message Queues** like Apache Kafka, RabbitMQ, or AWS SQS. When a transient hiccup happens (a brief database timeout or 503 API error), workers **NACK** or delay the message so it can be retried cleanly.

The danger is a **Poison Pill** — a message that fails _deterministically_ every time (a corrupted media file, malformed JSON, or unhandled null field). Without isolation, workers pull the poison pill, crash, re-queue it, and crash again in an infinite loop — burning CPU, starving healthy users' messages behind it (**Head-of-Line Blocking**), and masking real incidents. A **Dead Letter Queue (DLQ)** breaks that loop cleanly.

::: tip TL;DR — The Production DLQ Playbook

- **Isolate After `maxRetries`:** Move messages that exceed their delivery budget (`3–5` attempts) out of the hot queue and into an isolated **Dead Letter Queue** so healthy jobs flow uninterrupted.
- **Classify Errors Before Retrying:** Transient faults (`503`, timeouts) use **Exponential Backoff + Jitter**; permanent errors (`400`, invalid schema, corrupt payload) go **straight to the DLQ** without wasting retries.
- **Never Leave a DLQ Silent:** Wire alerts on `DLQ_Depth > 0`, preserve failure metadata (`errorReason`, `stackTrace`, `attemptCount`), fix the root bug, and replay via **throttled, idempotent Re-Drive**.
  :::

---

## 1. How Dead Letter Queues Work & Why Messages Fail

A **Dead Letter Queue (DLQ)** is a dedicated secondary queue (or Kafka topic) reserved strictly for messages that cannot be processed after exhausting retries or hitting non-recoverable constraints.

### The 4 Triggers That Route a Message to a DLQ

1. **Max Retries Exhausted (`maxReceiveCount` / `x-delivery-limit`):** A consumer failed `N` consecutive times (e.g., downstream payment API down for 20 minutes).
2. **Poison Pill / Serialization Failure:** Invalid JSON, missing required fields, or corrupt uploaded media crashes the parser (`NonRetryableError`).
3. **Message TTL Expiration:** A time-sensitive message (such as a 2FA OTP email) expired in the queue before a worker reached it.
4. **Queue Overflow / Explicit Reject:** Main queue hit `x-max-length` capacity, or a worker explicitly rejected the message (`basic.nack(msg, false, false)` in RabbitMQ).

```mermaid
sequenceDiagram
    autonumber
    participant P as Producer (API)
    participant MQ as Main Queue (SQS / RabbitMQ)
    participant W as Worker Pool
    participant DLQ as Dead Letter Queue

    P->>MQ: Publish "Process Video #999" (Corrupt File)
    MQ->>W: Deliver Attempt #1
    W->>W: FFmpeg parse error!
    W-->>MQ: NACK / Retry with backoff

    MQ->>W: Deliver Attempt #2
    W->>W: FFmpeg parse error!
    W-->>MQ: NACK / Retry with backoff

    MQ->>W: Deliver Attempt #3 (maxReceiveCount = 3)
    W->>W: FFmpeg parse error!
    W-->>MQ: Exhausted max retries -> Dead-Letter

    MQ->>DLQ: Move Video #999 + error metadata to DLQ
    Note over DLQ: Alert fires (DLQ_Depth > 0) for engineering triage
    P->>MQ: Publish "Process Video #1000" (Healthy)
    MQ->>W: Processed smoothly in < 200ms!
```

### Interactive Queue & DLQ Visualizer

Try selecting **`PaymentFail (Poison Pill ➔ DLQ)`** in the simulator below and clicking **Produce to Topic** to see how a failing payload partitions by `order_id % 3` and isolates into the DLQ without halting other partitions:

<ClientOnly>
  <MQ />
</ClientOnly>

---

## 2. Production DLQ Architecture: Error Classification, Retry Tiers & Brokers

Naive retry loops push failed messages right back onto the _front_ or _tail_ of the Main Queue immediately, causing tight crash loops and blocking fresh traffic. Production systems separate **Transient Retries** from **Permanent Failures** using **Exponential Backoff + Jitter**:

<MathFormula
  latex="t_{wait} = \min(T_{cap}, T_{base} \cdot 2^{a - 1}) \cdot U(0.5, 1.0)"
  display
  tooltip="Full jitter randomizes exponential backoff wait times between 50% and 100% of the capped delay so failing retries do not synchronize into a thundering herd."
/>

```mermaid
flowchart TD
    IN["Main Queue / Topic<br/>(Hot Path Traffic)"] --> WORK["Worker Consumes Message"]
    WORK --> RES{"Processing<br/>Succeeded?"}

    RES -->|"Yes"| ACK["ACK / Commit Offset<br/>(Done)"]
    RES -->|"No"| ERR{"Error Type?"}

    ERR -->|"Permanent (400 / Invalid Schema)"| DLQ[("Dead Letter Queue<br/>+ Failure Envelope")]
    ERR -->|"Transient (503 / Timeout)"| CNT{"Attempts < Max?"}

    CNT -->|"Yes"| RET["Delayed Retry Queue<br/>(Backoff: 5s -> 30s -> 5m)"]
    RET -->|"Delay Expires"| IN
    CNT -->|"No (Exhausted)"| DLQ

    DLQ --> MON["CloudWatch / PagerDuty Alert"]
```

### How Major Message Brokers Implement DLQs

| Broker           | Native DLQ Mechanism                                                                                                                              | Ordering & Throughput Note                                                                                                                                        |
| :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AWS SQS**      | Built-in `RedrivePolicy` (`deadLetterTargetArn` + `maxReceiveCount`) + one-click **DLQ Redrive** API                                              | Standard queues scale elastically; **FIFO SQS** with DLQ isolates failing `MessageGroupId`s without blocking other groups.                                        |
| **RabbitMQ**     | **Dead Letter Exchange (`DLX`)** triggered by `nack(requeue=false)`, `x-message-ttl`, or `x-max-length`; Quorum queues enforce `x-delivery-limit` | Pair with delayed-message plugins or TTL-per-retry-queue (`retry.5s` -> `retry.30s`) to avoid head-of-line blocking.                                              |
| **Apache Kafka** | **No broker-native DLQ** — applications route failed records to **Retry Topics** (`orders.retry.1m`) and `orders.dlq`                             | Committing the main partition offset after publishing to Retry/DLQ keeps partition consumers moving, but **relaxes strict per-key ordering** for that failed key. |

<TradeOffTable
  left-title="In-Place Blocking Retry"
  left-tagline="Pause partition or requeue immediately"
  right-title="Tiered Retry Topics + DLQ"
  right-tagline="Offload failures to delayed topics & DLQ"
  :rows="[
    { label: 'Queue Throughput', left: 'Stalls partition / burns worker slots during outages', right: 'Hot main queue keeps flowing at full speed', why: 'Moving failed items off the primary queue prevents one slow downstream API or poison pill from blocking healthy users.' },
    { label: 'Strict Message Ordering', left: 'Preserves exact per-partition order while blocked', right: 'Later events for the same entity may arrive ahead of retried event', why: 'Once a failed event moves to orders.retry, subsequent events in orders.main continue processing — requiring version checks or idempotency.' },
    { label: 'Thundering Herd Risk', left: 'Immediate redelivery hammers already struggling dependencies', right: 'Staggered delay tiers (5s -> 30s -> 5m) + jitter let downstream recover', why: 'Instant retries amplify outages; delayed retry queues act as natural backpressure.' },
    { label: 'Operational Complexity', left: 'Zero extra queues to provision', right: 'Requires retry topic topology, DLQ alerting, and a Re-Drive job', why: 'For high-volume systems, separating retry tiers and DLQs is essential despite extra topic setup.' }
  ]"
/>

---

## 3. The Re-Drive Pattern, Observability & Safety Rules

Collecting dead letters without an operational workflow turns your DLQ into a silent data black hole. Production teams manage DLQs with a strict **Inspect → Fix → Re-Drive** lifecycle:

1. **Preserve Rich Failure Metadata:** Never push raw bytes alone to a DLQ. Attach a diagnostic header/envelope (`originalQueue`, `errorClass`, `errorMessage`, `attemptCount`, `failedAt`, `correlationId`).
2. **Alert on `DLQ_Depth > 0` or Age:** Set PagerDuty/Slack alerts when DLQ depth rises or oldest message age exceeds SLOs (e.g., `> 5 minutes`).
3. **Verify Idempotency & State Before Re-Driving:** Suppose `OrderCreated` landed in the DLQ, while `OrderCancelled` succeeded later. Re-driving `OrderCreated` blindly would resurrect a canceled order unless consumers check **entity versions** and **idempotency keys**!
4. **Rate-Limit Re-Drives:** Never dump 200,000 DLQ messages back into your Main Queue at full blast — throttle replay (e.g., `50 msg/sec`) so live user traffic stays unaffected.

```mermaid
flowchart LR
    DLQ[("Dead Letter Queue<br/>(5,000 Failed Messages)")] --> TRIAGE["1. Inspect Error Envelope<br/>(Classify bug vs bad data)"]
    TRIAGE --> FIX["2. Deploy Code / Schema Fix<br/>& Verify Idempotency"]
    FIX --> REDRIVE["3. Throttled Re-Drive Worker<br/>(e.g., 50 msg/sec rate limit)"]
    REDRIVE --> MAIN[("Main Queue<br/>(Safely Reprocessed)")]
```

---

## 4. JavaScript / Node.js Implementations + Live Playground

### A. Production-Style RabbitMQ (`amqplib`) Worker with DLX & Error Classification

Notice how this worker uses RabbitMQ's native **Dead Letter Exchange (`DLX`)**, classifies **permanent** vs. **transient** errors (`NonRetryableError`), and preserves failure diagnostics in headers without infinite loops:

```javascript
// npm install amqplib
import amqp from "amqplib";

class NonRetryableError extends Error {
  constructor(message) {
    super(message);
    this.name = "NonRetryableError";
    this.retryable = false;
  }
}

const MAIN_QUEUE = "video.processing";
const DLX_EXCHANGE = "video.dlx";
const DLQ_QUEUE = "video.processing.dlq";
const MAX_ATTEMPTS = 3;

export async function startResilientWorker(processVideoFn) {
  const conn = await amqp.connect(
    process.env.RABBITMQ_URL || "amqp://localhost"
  );
  const channel = await conn.createChannel();

  // Process 10 messages concurrently per worker without overloading FFmpeg CPU
  await channel.prefetch(10);

  // 1. Provision Dead Letter Exchange & DLQ first
  await channel.assertExchange(DLX_EXCHANGE, "direct", { durable: true });
  await channel.assertQueue(DLQ_QUEUE, { durable: true });
  await channel.bindQueue(DLQ_QUEUE, DLX_EXCHANGE, MAIN_QUEUE);

  // 2. Bind Main Queue to DLX so any nack(..., requeue=false) routes to DLQ natively
  await channel.assertQueue(MAIN_QUEUE, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": DLX_EXCHANGE,
      "x-dead-letter-routing-key": MAIN_QUEUE,
    },
  });

  channel.consume(MAIN_QUEUE, async (msg) => {
    if (!msg) return;

    const headers = msg.properties.headers || {};
    const attempt = Number(headers["x-attempt-count"] || 1);

    let payload;
    try {
      payload = JSON.parse(msg.content.toString());
    } catch {
      // Malformed JSON is permanent -> dead-letter immediately via nack(requeue=false)
      console.error("Permanent JSON parse failure -> routing directly to DLQ");
      channel.nack(msg, false, false);
      return;
    }

    try {
      await processVideoFn(payload);
      channel.ack(msg);
    } catch (err) {
      const isTransient = err.retryable !== false;

      if (isTransient && attempt < MAX_ATTEMPTS) {
        // Republish with incremented attempt count (or send to a delayed retry queue)
        channel.sendToQueue(MAIN_QUEUE, msg.content, {
          persistent: true,
          headers: {
            ...headers,
            "x-attempt-count": attempt + 1,
            "x-last-error": err.message,
          },
        });
        channel.ack(msg);
      } else {
        // Publish diagnostic envelope to DLQ directly or let DLX handle it
        channel.publish(DLX_EXCHANGE, MAIN_QUEUE, msg.content, {
          persistent: true,
          headers: {
            ...headers,
            "x-attempt-count": attempt,
            "x-error-reason": err.message,
            "x-failed-at": new Date().toISOString(),
          },
        });
        channel.ack(msg);
      }
    }
  });

  return { conn, channel };
}
```

### B. Zero-Dependency `ResilientQueueBroker` (Retry + Backoff + DLQ + Re-Drive)

Below is a clean, self-contained ESM implementation you can test locally or adapt for in-process job queues:

```javascript
export class NonRetryableError extends Error {
  constructor(message) {
    super(message);
    this.name = "NonRetryableError";
    this.retryable = false;
  }
}

export class ResilientQueueBroker {
  constructor({ maxRetries = 3, baseDelayMs = 100, capDelayMs = 5000 } = {}) {
    this.maxRetries = maxRetries;
    this.baseDelayMs = baseDelayMs;
    this.capDelayMs = capDelayMs;
    this.mainQueue = [];
    this.dlq = [];
  }

  publish(id, payload, { attempt = 1 } = {}) {
    this.mainQueue.push({
      id,
      payload,
      attempt,
      enqueuedAt: new Date().toISOString(),
    });
  }

  computeBackoffMs(attempt) {
    const exp = Math.min(
      this.capDelayMs,
      this.baseDelayMs * Math.pow(2, attempt - 1)
    );
    return Math.round(exp * (0.5 + Math.random() * 0.5));
  }

  async processAll(handlerFn) {
    const summary = { succeeded: [], retried: 0, deadLettered: [] };

    while (this.mainQueue.length > 0) {
      const msg = this.mainQueue.shift();
      try {
        await handlerFn(msg);
        summary.succeeded.push(msg.id);
      } catch (err) {
        const isRetryable = err.retryable !== false;
        if (isRetryable && msg.attempt < this.maxRetries) {
          summary.retried++;
          this.publish(msg.id, msg.payload, { attempt: msg.attempt + 1 });
        } else {
          const deadLetter = {
            id: msg.id,
            payload: msg.payload,
            attempts: msg.attempt,
            reason: isRetryable ? "MAX_RETRIES" : "NON_RETRYABLE",
            errorMessage: err.message,
            failedAt: new Date().toISOString(),
          };
          this.dlq.push(deadLetter);
          summary.deadLettered.push(msg.id);
        }
      }
    }
    return summary;
  }

  redrive({ maxBatch = 50, filterFn = () => true } = {}) {
    const remaining = [];
    let replayed = 0;

    for (const dead of this.dlq) {
      if (replayed < maxBatch && filterFn(dead)) {
        this.publish(dead.id, dead.payload, { attempt: 1 });
        replayed++;
      } else {
        remaining.push(dead);
      }
    }
    this.dlq = remaining;
    return replayed;
  }
}
```

### C. Try It Live in Your Browser: DLQ, Classifier & Re-Drive Simulator

Click **Run Code** below to watch healthy jobs, a transient timeout (`email-102`), a permanent poison pill (`video-999`), and a buggy schema job (`order-103`) flow through the queue — then watch `order-103` recover after deploying a bugfix and re-driving the DLQ!

<CodePlayground
  title="Dead Letter Queue, Retry Classifier & Re-Drive Simulator"
  description="Run live JavaScript to observe immediate poison-pill DLQ routing, transient retry recovery, and safe Re-Drive replay."
  :code="dlqPlaygroundCode"
  editorHeight="340px"
/>

---

## 5. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="Media & Video Transcoding" icon="🎬" difficulty="intermediate" :tags="['ffmpeg', 'poison-pill', 'sqs']">
Isolate corrupted uploads or unsupported codecs into a DLQ after 3 attempts so one bad file never stalls thousands of creators waiting in the transcoding pipeline.
</ConceptCard>

<ConceptCard title="Payment Webhooks & Billing" icon="💳" difficulty="advanced" :tags="['stripe', 'idempotency', 'redrive']">
Route failed webhook events (expired cards, gateway 502 outages) through delayed retries into a DLQ for billing audit, then replay safely using idempotency keys.
</ConceptCard>

<ConceptCard title="Order SMS & Email Notifications" icon="📩" difficulty="beginner" :tags="['ttl', 'invalid-phone', 'alerts']">
Discard or dead-letter invalid phone numbers (<code>NonRetryableError</code>) and TTL-expired OTPs immediately instead of wasting telecom API quotas on infinite retries.
</ConceptCard>

<ConceptCard title="Kafka Partition Protection" icon="🛡️" difficulty="advanced" :tags="['kafka', 'hol-blocking', 'retry-topic']">
Prevent a single malformed Avro/JSON record from halting an entire Kafka partition by offloading it to <code>retry</code> / <code>dlq</code> topics and advancing the consumer offset.
</ConceptCard>

<ConceptCard title="Third-Party CRM & ERP Sync" icon="🔄" difficulty="intermediate" :tags="['rate-limits', 'backoff', 'schema-drift']">
Handle upstream API schema changes or <code>429</code> quota exhaustion gracefully: absorb brief outages via exponential backoff, and quarantine schema mismatches for engineering fixes.
</ConceptCard>

<ConceptCard title="E-Commerce Fulfillment & Shipping" icon="📦" difficulty="intermediate" :tags="['ordering', 'version-check', 'ops']">
Capture carrier label generation failures in a DLQ with full order context so ops teams can fix bad postal codes and trigger a throttled re-drive without losing orders.
</ConceptCard>

</div>

---

## 6. Pitfalls, Checklist & Knowledge Check

::: warning Production Pitfalls to Guard Against

1. **Unmonitored DLQs (Silent Data Loss):** Moving failed payments or orders to a DLQ with zero alarms is worse than crashing loudly. Always alert on `DLQ_Depth > 0` or `ApproximateAgeOfOldestMessage`.
2. **Retrying Permanent `4xx` / Parse Errors:** Retrying invalid JSON or missing required fields 5 times wastes worker capacity and slows recovery. Classify permanent errors and dead-letter them on Attempt #1.
3. **Re-Driving Without Fixing the Bug or Rate-Limiting:** Clicking "Redrive All" before deploying the fix simply burns CPU and refills the DLQ; re-driving 500k messages unthrottled can overwhelm your primary database.
4. **Ignoring Stale State Ordering on Replay:** Always check entity timestamps or version numbers inside consumers so a late re-driven `Created` event never overwrites a newer `Cancelled` state.
   :::

- [ ] I can explain **Poison Pill** and **Head-of-Line Blocking** and how a DLQ eliminates infinite retry loops.
- [ ] I know how to distinguish **transient errors** (backoff + retry) from **permanent errors** (route straight to DLQ).
- [ ] I understand how **AWS SQS**, **RabbitMQ (DLX)**, and **Apache Kafka (Retry/DLQ topics)** implement dead-lettering.
- [ ] I can execute a safe **Re-Drive** workflow (fix root cause, verify idempotency/ordering, throttle replay rate).

<Quiz quiz-id="05-messaging-kafka-queues" />

---

## 7. 🇧🇩 সহজ বাংলায় DLQ সংক্ষিপ্তসার (Bangla Quick Summary)

**Dead Letter Queue (DLQ)** হলো মেসেজিং সিস্টেমের (যেমন: AWS SQS, RabbitMQ, Kafka) একটি জরুরি সেফটি নেট। সহজ কথায়, বারবার চেষ্টা করার পরও যে মেসেজ প্রসেস করা যায় না ("Poison Pill"), সেগুলোকে মেইন কিউ থেকে সরিয়ে আলাদা একটি **রিজার্ভ কিউতে (DLQ)** রাখা হয় — যাতে মেসেজ হারিয়ে না যায় এবং সুস্থ মেসেজগুলোর কাজে কোনো বাধা সৃষ্টি না হয়।

### মেসেজ কেন DLQ-তে যায়?

1. **Max Retries Exceeded:** ৩–৫ বার রিট্রাই করার পরও কনজিউমার প্রসেস করতে ব্যর্থ হলে।
2. **Invalid Format / Poison Pill:** করাপ্টেড ফাইল বা ভুল JSON ফরম্যাটের কারণে পার্সার ক্র্যাশ করলে।
3. **Message Expiration (TTL):** মেসেজের নির্ধারিত সময়সীমা পার হয়ে গেলে (যেমন: ৫ মিনিটের বেশি পুরনো OTP SMS)।
4. **Queue Full / Explicit Reject:** কিউ পূর্ণ হয়ে গেলে বা কনজিউমার `nack(requeue=false)` করলে।

### বাস্তব উদাহরণ (Food Delivery SMS)

1. ইউজার অর্ডার দিলে **Order Service** একটি মেসেজ পাঠায় **Notification Service**-এ কনফার্মেশন SMS দেওয়ার জন্য।
2. ইউজারের ফোন নম্বর ভুল (যেমন: ১১ ডিজিটের বদলে ১০ ডিজিট) থাকায় টেলিকম API এরর দেয়।
3. **Permanent Error** অথবা ৩ বার রিট্রাই ব্যর্থ হওয়ার পর সিস্টেম মেসেজটিকে **DLQ**-তে পাঠিয়ে দেয়।
4. ফলে **Head-of-line blocking** হয় না — বাকি সব গ্রাহকের SMS সময়মতো ডেলিভারি হতে থাকে, আর ডেভেলপাররা পরে DLQ-এর লগ দেখে বাগ ফিক্স করে **Re-Drive** করতে পারেন।

```mermaid
flowchart TD
    P["Producer<br/>(Order Service)"] -->|"1. Publish Message"| MQ[("Main Message Queue")]
    MQ -->|"2. Consume Message"| C["Consumer<br/>(Notification Service)"]

    C -->|"3a. Success"| DONE(["Processed cleanly"])
    C -->|"3b. Error"| RET{"Retryable &<br/>Attempts < Max?"}

    RET -->|"Yes (Backoff)"| MQ
    RET -->|"No (Poison Pill / Max)"| DLQ[("Dead Letter Queue")]

    DLQ -->|"4. Alert Fires"| DEV["Developer Inspects & Fixes"]
    DEV -.->|"5. Throttled Re-Drive"| MQ
```

<RelatedConcepts
  :related="[
    {
      slug: '05-messaging/README',
      title: 'Messaging & Queues Overview',
      icon: '📨',
      description: 'Kafka vs. RabbitMQ, partitions, consumer groups, and delivery guarantees.'
    },
    {
      slug: '09-design-patterns/exponential-backoff',
      title: 'Exponential Backoff & Jitter',
      icon: '⏳',
      description: 'Spreading out retry storms safely without overwhelming downstream services.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Making retries and DLQ re-drives safe against duplicate side effects.'
    },
    {
      slug: '09-design-patterns/circuit-breakers',
      title: 'Circuit Breakers',
      icon: '🔌',
      description: 'Halting failing downstream calls fast before queues overflow.'
    },
    {
      slug: '03-databases/database-management',
      title: 'Database Management',
      icon: '🗄️',
      description: 'Protecting downstream databases from unthrottled replay spikes.'
    }
  ]"
/>

---

➡️ **Next Module:** [Level 6 — Microservices →](../06-microservices/README.md)
