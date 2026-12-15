---
title: Idempotency Keys
related:
  - design-patterns/circuit-breakers
  - design-patterns/exponential-backoff
  - design-patterns/saga-pattern
  - design-patterns/event-sourcing
---

<script setup>
const idempotencyCode = `// Simulated Redis-backed Idempotency Store with In-Flight Locking & Payload Hash
function fingerprint(body) {
  return JSON.stringify(Object.keys(body).sort().map((k) => [k, body[k]]));
}

class IdempotentPaymentAPI {
  constructor() {
    this.idempotencyStore = new Map(); // key -> { state, hash, response, expiresAt }
    this.gatewayLedger = [];
    this.now = 1000;
  }

  postCharge({ key, body, simulateInFlightCrash = false }) {
    if (!key) return { status: 400, body: { error: "Missing Idempotency-Key header" } };

    const hash = fingerprint(body);
    const existing = this.idempotencyStore.get(key);

    if (existing && existing.expiresAt > this.now) {
      if (existing.state === "IN_PROGRESS") {
        return { status: 409, body: { error: "Conflict: Request already in flight" } };
      }
      if (existing.hash !== hash) {
        return { status: 422, body: { error: "Idempotency-Key reused with different payload" } };
      }
      return { status: existing.response.status, body: { ...existing.response.body, replayed: true } };
    }

    // Atomic SET NX lock
    this.idempotencyStore.set(key, { state: "IN_PROGRESS", hash, expiresAt: this.now + 86400_000 });
    if (simulateInFlightCrash) {
      return { status: 202, body: { info: "Lock held mid-flight for concurrent test" } };
    }

    const txId = "ch_" + (this.gatewayLedger.length + 1);
    this.gatewayLedger.push({ txId, userId: body.userId, amount: body.amount, key });
    const response = { status: 201, body: { txId, charged: body.amount, replayed: false } };

    this.idempotencyStore.set(key, { state: "COMPLETED", hash, response, expiresAt: this.now + 86400_000 });
    return response;
  }
}

const api = new IdempotentPaymentAPI();
log("1. Initial request :", JSON.stringify(api.postCharge({ key: "k-101", body: { userId: "u1", amount: 50 } })));
log("2. Timeout retry   :", JSON.stringify(api.postCharge({ key: "k-101", body: { amount: 50, userId: "u1" } })));
log("3. Payload tamper  :", JSON.stringify(api.postCharge({ key: "k-101", body: { userId: "u1", amount: 99 } })));
log("4. Start in-flight :", JSON.stringify(api.postCharge({ key: "k-202", body: { userId: "u2", amount: 25 }, simulateInFlightCrash: true })));
log("5. Concurrent race :", JSON.stringify(api.postCharge({ key: "k-202", body: { userId: "u2", amount: 25 } })));

api.now += 86400_001; // advance clock past 24h TTL
log("6. Post-TTL retry  :", JSON.stringify(api.postCharge({ key: "k-101", body: { userId: "u1", amount: 50 } })));
log("Total actual gateway charges recorded:", api.gatewayLedger.length);`;
</script>

# Idempotency Keys — Complete Guide

<DifficultyBadge level="advanced" />

In distributed networks, you cannot reliably distinguish between _"my request never reached the server"_ and _"the server succeeded and charged the credit card, then the response packet dropped inside a flaky Wi-Fi tunnel."_ Because modern clients automatically retry failed network calls (**at-least-once delivery**), naive `POST` endpoints create duplicate orders, duplicate emails, and worst of all—**double-charged customers**.

Mathematically, an operation $f$ is **idempotent** if running it multiple times produces the exact same side effects as running it once:

<MathFormula
  latex="f\big(f(x)\big) = f(x)"
  tooltip="HTTP GET, PUT, and DELETE are idempotent by definition; arbitrary POST mutations must attach an Idempotency-Key to behave idempotently"
  display
/>

Because `POST /payments/charge` inherently creates _new_ ledger entries every time it runs, **Idempotency Keys** attach a client-generated unique token (usually a UUIDv4 in an HTTP header like `Idempotency-Key`) so servers remember previous executions and safely replay identical receipts on retry.

---

## 1. The Ambiguous Timeout & Duplicate Replay Lifecycle

```mermaid
sequenceDiagram
    participant App as Mobile App
    participant API as Payment API
    participant Redis as Redis Idempotency Store
    participant Bank as Bank Gateway

    Note over App: User taps "Pay $50" -> Generates Key: uuid-123
    App->>API: POST /charge (Idempotency-Key: uuid-123)
    API->>Redis: SET idem:uuid-123 {state:"IN_PROGRESS"} NX PX 30000
    Redis-->>API: OK (Lock acquired)
    API->>Bank: Charge Card $50
    Bank-->>API: 201 Created (tx_99)
    API->>Redis: SET idem:uuid-123 {state:"COMPLETED", response:{tx_99}} EX 86400
    API--xApp: TCP Dropped in Subway Tunnel! (Client never hears 201)

    Note over App: Client sees Timeout -> Retries with SAME uuid-123
    App->>API: POST /charge (Idempotency-Key: uuid-123)
    API->>Redis: GET idem:uuid-123
    Redis-->>API: COMPLETED {tx_99} + Matching Hash
    Note right of API: Zero calls to Bank! Instant cached replay
    API-->>App: 201 Created (tx_99, replayed: true)
```

### State Machine for Safe Key Processing (Protecting Double-Clicks!)

What happens if a user double-taps **Pay** 50 milliseconds apart—before request #1 has finished calling the bank? You need an explicit `IN_PROGRESS` lock state!

```mermaid
stateDiagram-v2
    [*] --> Missing
    Missing --> IN_PROGRESS : Redis SET NX (Lock acquired)
    IN_PROGRESS --> IN_PROGRESS : Concurrent retry arrives -> Return 409 Conflict
    IN_PROGRESS --> COMPLETED : Charge succeeded -> Cache HTTP status + body (TTL 24h)
    IN_PROGRESS --> Missing : Transient crash before charge -> Delete lock so client can retry
    COMPLETED --> COMPLETED : Subsequent retry -> Check SHA-256 hash; replay cached reply
    COMPLETED --> [*] : 24h TTL expires
```

---

## 2. Interactive Code Lab: Deduplication, Races & Payload Guards

Click **Run** below to exercise all five real-world edge cases at once: initial execution, timeout replay (`replayed: true`), key-reuse tampering detection (`422`), concurrent double-click race protection (`409`), and TTL expiration:

<CodePlayground
  title="Interactive Lab: Idempotent Payment API Store"
  description="Test payload changes, concurrent in-flight collisions, and 24-hour TTL expiration behavior directly."
  :code="idempotencyCode"
  editorHeight="450px"
/>

---

## 3. Production JavaScript Implementation (Node.js ESM + Redis + SHA-256)

Three production rules separate fragile demos from Stripe-grade idempotency middleware:

1. **Scope Keys Per User/Tenant (`idem:${userId}:${key}`):** Never allow `Tenant B` to read `Tenant A`'s cached invoice just by guessing a weak key!
2. **Validate Request Payload Fingerprint (`SHA-256`):** If a buggy client accidentally reuses `key = "order-42"` for a `$99` charge after previously charging `$50`, returning the stale `$50` response would corrupt billing! Reject mismatched payloads with **`422 Unprocessable Entity`**.
3. **Atomic Lock (`SET ... NX`) + Cleanup on Pre-Gateway Failure:** Only cache `COMPLETED` responses for external retries; delete the lock if local validation fails or a transient crash hits before external side effects occurred.

```javascript
// idempotency-middleware.mjs — Production Express-compatible ESM middleware using Redis SET NX + SHA-256
import crypto from "node:crypto";

function hashRequestBody(body) {
  // Canonicalize key order so { a: 1, b: 2 } and { b: 2, a: 1 } produce identical hashes
  const canonical = JSON.stringify(body ?? {}, Object.keys(body ?? {}).sort());
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function createIdempotencyMiddleware(
  redis,
  { ttlSeconds = 86_400, lockMs = 30_000 } = {}
) {
  return async function idempotencyMiddleware(req, res, next) {
    const rawKey = req.get("Idempotency-Key");
    if (!rawKey) {
      return res
        .status(400)
        .json({ error: "Idempotency-Key header is required" });
    }

    // Scope key by authenticated caller to prevent cross-tenant replay leaks
    const callerId = req.user?.id ?? "anonymous";
    const cacheKey = `idem:${callerId}:${rawKey}`;
    const payloadHash = hashRequestBody(req.body);

    // 1. Check whether an execution record already exists
    const existingRaw = await redis.get(cacheKey);
    if (existingRaw) {
      const record = JSON.parse(existingRaw);
      if (record.state === "IN_PROGRESS") {
        return res
          .status(409)
          .json({ error: "Request with this key is currently in progress" });
      }
      if (record.payloadHash !== payloadHash) {
        return res.status(422).json({
          error: "Idempotency-Key already used with different parameters",
        });
      }
      res.set("Idempotency-Replayed", "true");
      return res.status(record.statusCode).json(record.body);
    }

    // 2. Atomically acquire in-flight lock to neutralize rapid double-click races
    const acquired = await redis.set(
      cacheKey,
      JSON.stringify({ state: "IN_PROGRESS", payloadHash }),
      { NX: true, PX: lockMs }
    );
    if (!acquired) {
      return res
        .status(409)
        .json({ error: "Concurrent duplicate request in progress" });
    }

    // 3. Intercept res.json() cleanly so completed 2xx/4xx responses are atomically persisted
    const originalJson = res.json.bind(res);
    res.json = (responseBody) => {
      const record = JSON.stringify({
        state: "COMPLETED",
        payloadHash,
        statusCode: res.statusCode,
        body: responseBody,
      });
      // Do not permanently cache 5xx transient server failures so retries can still recover
      if (res.statusCode < 500) {
        void redis.set(cacheKey, record, { EX: ttlSeconds });
      } else {
        void redis.del(cacheKey);
      }
      return originalJson(responseBody);
    };

    return next();
  };
}
```

---

## 4. Architectural Trade-Offs

<TradeOffTable
  left-title="Client-Generated UUIDv4 Keys"
  left-tagline="Standard Stripe / AWS / PayPal pattern"
  right-title="Server-Derived Content Keys"
  right-tagline="Hash(userId + itemId + timeBucket)"
  :rows="[
    {
      label: 'Intent differentiation',
      left: 'User buying two identical $10 coffees intentionally sends 2 distinct UUIDs and gets 2 coffees',
      right: 'Identical orders inside the same time window get accidentally collapsed into 1 order!',
      why: 'Only the client (or checkout form instance) knows whether a second tap is a network retry or a brand-new purchase.'
    },
    {
      label: 'Where generated',
      left: 'Generated ONCE when the user enters the checkout screen or taps Pay (kept across retries)',
      right: 'Computed at the API edge without client header changes',
      why: 'Never generate a fresh UUID inside the low-level HTTP retry interceptor—if it changes on retry, deduplication fails!'
    }
  ]"
/>

<TradeOffTable
  left-title="Redis In-Memory Store (SET NX)"
  left-tagline="Sub-millisecond hot path lookups"
  right-title="Relational DB Unique Index"
  right-tagline="Single-transaction ACID commit"
  :rows="[
    {
      label: 'Transactional guarantee',
      left: 'Can drift from DB state if server crashes between SQL COMMIT and Redis SET',
      right: '100% atomic! Write Ledger row + Idempotency row in one PostgreSQL transaction',
      why: 'Financial ledgers often commit idempotency rows in the exact same SQL transaction as the debit.'
    },
    {
      label: 'Cleanup & scaling',
      left: 'Automatic O(1) expiration via native Redis TTL (EX 86400)',
      right: 'Requires periodic cron cleanup of expired rows older than 24h',
      why: 'Hybrid designs use Redis for fast in-flight locks and SQL unique constraints as the final safety net.'
    }
  ]"
/>

---

## 5. Real-World Production Use Cases

- **Stripe PaymentIntents API (`Idempotency-Key`):** Retains `v1` POST responses for 24 hours, verifies JSON parameters match via request comparison, and rejects concurrent races with `409 Conflict` / `idempotency_error`.
- **AWS EC2 `RunInstances` (`ClientToken`):** Prevents spinning up 20 duplicate GPU instances when a DevOps Terraform script drops its TCP session mid-deployment.
- **Database Migration / Kafka Sink Consumers:** Record `(topic, partition, offset)` or `event_id` in an `idempotency_processed` column with a `UNIQUE` constraint so **at-least-once** message delivery yields **effectively-once** database effects.

---

## 6. Check Your Understanding

<Quiz
  quiz-id="09-design-patterns-idempotency"
  title="Idempotency Keys Mastery Quiz"
  description="Test your knowledge of race locks, key generation placement, and payload fingerprinting."
  :questions="[
    {
      question: 'Where MUST the client generate a new UUID Idempotency-Key?',
      options: [
        'Inside the low-level HTTP retry wrapper right before each retry attempt',
        'Once per user intent (e.g., when checkout begins), then reuse that exact same key across all retries of that operation',
        'On the server after the database commits the payment',
        'Inside an ephemeral browser cookie deleted after every packet'
      ],
      correctIndex: 1,
      explanation: 'Generating a new UUID on every retry defeats deduplication completely—every retry would look like a brand-new purchase!'
    },
    {
      question: 'Why does production idempotency middleware hash and store the incoming JSON request body alongside the Idempotency-Key?',
      options: [
        'To encrypt credit card numbers inside Redis',
        'To detect buggy client reuse (422 Unprocessable Entity) if the same key is accidentally sent with a completely different amount or destination',
        'Because Redis cannot store raw JSON without SHA-256',
        'To calculate exponential backoff wait times'
      ],
      correctIndex: 1,
      explanation: 'If a client accidentally reuses an old key for a $500 transfer instead of the original $50 charge, silently replaying the cached $50 receipt would hide a catastrophic bug.'
    },
    {
      question: 'What is the purpose of saving an IN_PROGRESS lock via Redis SET NX before contacting the downstream bank?',
      options: [
        'To guard against rapid concurrent duplicate requests (e.g., user double-clicks Pay before request #1 completes) by returning 409 Conflict',
        'To extend TTL from 24 hours to 30 days',
        'To bypass CORS preflight checks in browsers',
        'To convert POST requests into GET requests'
      ],
      correctIndex: 0,
      explanation: 'Caching only after completion leaves a multi-hundred-millisecond race window where two concurrent clicks would both miss the cache and both charge the card.'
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
      description: 'Safe retries need both backoff spacing AND idempotency keys.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern',
      icon: '🔄',
      description: 'Every saga forward and compensating step must be idempotent.'
    },
    {
      slug: '09-design-patterns/event-sourcing',
      title: 'Event Sourcing',
      icon: '📜',
      description: 'Deduplicate retried commands before appending duplicate facts.'
    }
  ]"
/>
