---
title: Event Sourcing
related:
  - design-patterns/design-patterns-in-system-design
  - design-patterns/idempotency-keys
  - design-patterns/saga-pattern
  - foundations/system-design-patterns
---

<script setup>
const esCode = `// Interactive Event Sourcing Simulator: Append-Only Ledger + Time-Travel + Snapshots
class BankEventStore {
  constructor() {
    this.events = [];
    this.snapshots = new Map(); // accountId -> { version, balance }
  }

  append(accountId, type, amount) {
    const version = this.events.filter((e) => e.accountId === accountId).length + 1;
    this.events.push({ version, accountId, type, amount });
    return version;
  }

  saveSnapshot(accountId) {
    const state = this.rebuildState(accountId);
    this.snapshots.set(accountId, { version: state.version, balance: state.balance });
    log("  [Snapshot saved @ v" + state.version + ": balance=$" + state.balance + "]");
  }

  // Supports time-travel upToVersion AND fast snapshot delta replay!
  rebuildState(accountId, { upToVersion = Infinity, useSnapshot = false } = {}) {
    let balance = 0;
    let startVersion = 0;
    let replayedEvents = 0;

    if (useSnapshot && this.snapshots.has(accountId)) {
      const snap = this.snapshots.get(accountId);
      if (snap.version <= upToVersion) {
        balance = snap.balance;
        startVersion = snap.version;
      }
    }

    for (const ev of this.events) {
      if (ev.accountId !== accountId) continue;
      if (ev.version <= startVersion || ev.version > upToVersion) continue;
      replayedEvents++;
      if (ev.type === "DEPOSIT") balance += ev.amount;
      if (ev.type === "WITHDRAW") balance -= ev.amount;
    }

    return {
      accountId,
      balance,
      version: Math.min(upToVersion, startVersion + replayedEvents),
      replayedEvents,
    };
  }
}

const store = new BankEventStore();
store.append("acc-1", "ACCOUNT_OPENED", 0);
store.append("acc-1", "DEPOSIT", 500);
store.append("acc-1", "WITHDRAW", 120);
store.saveSnapshot("acc-1");
store.append("acc-1", "DEPOSIT", 250);
store.append("acc-1", "WITHDRAW", 80);

log("=== 1. Full Replay vs. Snapshot Replay ===");
log("Full replay (v1..v5):", JSON.stringify(store.rebuildState("acc-1", { useSnapshot: false })));
log("From snapshot (v4..v5):", JSON.stringify(store.rebuildState("acc-1", { useSnapshot: true })));

log("\\n=== 2. Time-Travel Debugging (What was balance at v2?) ===");
log("Balance at v2:", JSON.stringify(store.rebuildState("acc-1", { upToVersion: 2 })));`;
</script>

# Event Sourcing — Complete Guide

<DifficultyBadge level="advanced" />

In traditional **CRUD (Create, Read, Update, Delete)** databases, updating an entity mutates state **in place**. If a customer deposits \$100, withdraws \$30, and triggers an automated \$15 refund, a CRUD table retains only `balance = $85`. All memory of _why_ the balance became \$85—what happened, in what order, and which workflow initiated each change—vanishes forever.

**Event Sourcing** turns database storage inside out: instead of storing only the _current snapshot_, you persist an **immutable, append-only log of domain facts** (`AccountOpened`, `FundsDeposited`, `FundsWithdrawn`). Current state is simply the deterministic **fold (`reduce`)** over those historical events.

---

## 1. CRUD Overwrite vs. Immutable Event Log + CQRS Projections

```mermaid
flowchart LR
    Cmd["Command<br/>Withdraw $120"] --> Agg["Aggregate Validation<br/>(Rehydrate current balance)"]
    Agg -->|"Valid (expectedVersion=2)"| Store[("Append-Only Event Store<br/>v1..v5 Immutable Facts")]
    Store -->|"Periodic Checkpoint"| Snap[("Snapshot Cache<br/>v3 Balance = $380")]
    Store -->|"Async Projection"| ReadDB[("Optimized Read Model<br/>SQL / Elasticsearch Views")]

    style Store fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    style Snap fill:#dcfce7,stroke:#16a34a,color:#14532d
    style ReadDB fill:#f3e8ff,stroke:#9333ea,color:#3b0764
```

<TradeOffTable
  left-title="Traditional CRUD Storage"
  left-tagline="Store latest snapshot in place"
  right-title="Event Sourcing"
  right-tagline="Store every immutable state transition"
  :rows="[
    {
      label: 'Write operation',
      left: 'UPDATE accounts SET balance = 550 (destructive overwrite)',
      right: 'INSERT INTO events (...) (append-only, sequential I/O)',
      why: 'Sequential appends eliminate hot-row locks caused by mutating historical records.'
    },
    {
      label: 'Audit & compliance',
      left: 'Requires fragile manual audit triggers or separate log tables that can drift',
      right: '100% lossless audit trail built natively as the single source of truth',
      why: 'Because current state IS derived from events, the log can never lie or lag behind state.'
    },
    {
      label: 'Point-in-time queries',
      left: 'Impossible unless backups are restored',
      right: 'Reconstruct exact state on any past date/version in milliseconds',
      why: 'Stop replaying at version k (or timestamp T) to inspect yesterday state.'
    },
    {
      label: 'Operational complexity',
      left: 'Low — standard SQL SELECT * FROM accounts',
      right: 'High — requires CQRS read projections, snapshots, and schema upcasting',
      why: 'Querying aggregates like accounts with balance > 1000 requires a separate materialized projection.'
    }
  ]"
/>

### Bounding Replay Cost with Snapshots

If an active checking account accumulates 500,000 events over ten years, replaying from `version = 1` on every withdrawal becomes too slow. Checkpointing a **Snapshot** at every $K$ events bounds worst-case replay time strictly to $O(n - k)$:

<MathFormula
  latex="\text{State}_n = \text{Fold}\Big(\text{Snapshot}_k,\; [e_{k+1},\; e_{k+2},\; \dots,\; e_n]\Big)"
  tooltip="Hydrate state quickly by loading the latest snapshot at version k and folding only newer events"
  display
/>

---

## 2. Interactive Simulator: Ledger Replay, Snapshots & Time-Travel

Click **Run** below to watch full replay (`replayedEvents: 5`) compared against snapshot delta replay (`replayedEvents: 2`), plus exact **time-travel debugging** back to `version = 2`:

<CodePlayground
  title="Interactive Lab: Bank Event Store + Snapshots + Time-Travel"
  description="Modify append calls or upToVersion to explore deterministic replay and snapshot checkpoints."
  :code="esCode"
  editorHeight="450px"
/>

---

## 3. Production JavaScript Implementation: Optimistic Concurrency & Projections

A real production Event Store needs two critical safety guarantees:

1. **Optimistic Concurrency Control (`expectedVersion`):** If two withdrawal requests load version `2` simultaneously and race to commit version `3`, the store must accept the first write (`version: 3`) and reject the second with a `ConcurrencyConflictError` so the account cannot overdraft.
2. **Decoupled Projections (CQRS):** New analytics views can be built retroactively months later simply by replaying historical events through a new projection listener!

```javascript
// event-store.mjs — Optimistic concurrency + Aggregate rehydration + Read Projections
export class ConcurrencyConflictError extends Error {
  constructor(aggregateId, expected, actual) {
    super(
      `Conflict on ${aggregateId}: expected v${expected}, found v${actual}`
    );
    this.name = "ConcurrencyConflictError";
    this.statusCode = 409;
  }
}

export class EventStore {
  constructor() {
    this.streams = new Map(); // aggregateId -> Array<Event>
    this.subscribers = [];
  }

  subscribe(projectionFn) {
    this.subscribers.push(projectionFn);
  }

  getStream(aggregateId) {
    return this.streams.get(aggregateId) ?? [];
  }

  append(aggregateId, expectedVersion, newEvents) {
    const stream = this.getStream(aggregateId);
    const currentVersion = stream.length;

    // Enforce strict linear history per entity via expectedVersion CAS check
    if (currentVersion !== expectedVersion) {
      throw new ConcurrencyConflictError(
        aggregateId,
        expectedVersion,
        currentVersion
      );
    }

    const persisted = newEvents.map((ev, idx) => ({
      ...ev,
      aggregateId,
      version: currentVersion + idx + 1,
      occurredAt: new Date().toISOString(),
    }));

    this.streams.set(aggregateId, [...stream, ...persisted]);
    for (const ev of persisted) {
      for (const listener of this.subscribers) listener(ev);
    }
    return persisted;
  }
}

// Pure domain state rehydration (Domain Aggregate)
export function rehydrateAccount(events) {
  return events.reduce(
    (state, ev) => {
      switch (ev.type) {
        case "ACCOUNT_OPENED":
          return { ...state, exists: true, version: ev.version };
        case "DEPOSIT":
          return {
            ...state,
            balance: state.balance + ev.amount,
            version: ev.version,
          };
        case "WITHDRAW":
          return {
            ...state,
            balance: state.balance - ev.amount,
            version: ev.version,
          };
        default:
          return { ...state, version: ev.version };
      }
    },
    { exists: false, balance: 0, version: 0 }
  );
}

// Command Handler enforcing domain rules + optimistic locking
export function executeWithdraw(store, accountId, amount) {
  const state = rehydrateAccount(store.getStream(accountId));
  if (!state.exists) throw new Error("Account not found");
  if (amount <= 0 || state.balance < amount)
    throw new Error("Insufficient funds");

  return store.append(accountId, state.version, [{ type: "WITHDRAW", amount }]);
}
```

---

## 4. Production Pitfalls & How Teams Solve Them

| Challenge                 | Why It Happens                                                    | Production Solution                                                                                                      |
| :------------------------ | :---------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| **Schema Evolution**      | Events from 2022 lack fields required in 2026 (`currency: "USD"`) | **Upcasters:** Small pure functions run on read to upgrade legacy `v1` events into `v2` shapes on the fly                |
| **GDPR Right to Erasure** | Regulations demand deleting PII, yet event streams are immutable  | **Crypto-Shredding:** Encrypt PII inside events using a per-user key; erasing the user deletes only their encryption key |
| **Stale Read Views**      | Async projections lag 50ms behind the write store                 | **Read-Your-Writes Tokens:** Return the committed event `version` to the client and wait until the read model catches up |

---

## 5. Real-World Use Cases

- **FinTech & Banking Double-Entry Ledgers:** Regulatory audits demand immutable provenance for every penny moved, refunded, or disputed—retroactive SQL `UPDATE` statements are legally unacceptable.
- **Version Control (Git):** Git literally _is_ an Event Sourcing system—commits store immutable diffs/trees, `HEAD` is a projection pointer, and `git checkout <sha>` is pure time-travel reconstruction.
- **Healthcare Electronic Health Records (EHR):** Doctors record diagnoses, corrections, and amended prescriptions as appended clinical events so past diagnostic context is never erased.

---

## 6. Check Your Understanding

<Quiz
quiz-id="09-design-patterns-event-sourcing"
title="Event Sourcing Mastery Quiz"
description="Check your understanding of immutable logs, snapshots, optimistic concurrency, and CQRS projections."
:questions="[
{
question: 'Why does an Event Store verify expectedVersion before appending a new domain event?',
options: [
'To compress JSON payloads automatically',
'To prevent lost updates and overdrafts when two commands concurrently read stale state and race to append',
'To keep GDPR encryption keys synchronized across regions',
'Because SQLite forbids more than 100 events per table'
],
correctIndex: 1,
explanation: 'Optimistic concurrency checks ensure the entity stream has not moved forward between when your command validated business rules and when it persisted the new event.'
},
{
question: 'What problem do Snapshots solve in Event Sourcing?',
options: [
'They eliminate the need to store immutable events altogether',
'They reduce aggregate rehydration latency by checkpointing accumulated state so only newer events need replaying',
'They convert NoSQL databases into ACID relational tables',
'They replace message brokers for external webhooks'
],
correctIndex: 1,
explanation: 'Replaying 500,000 events per request is slow. Loading Snapshot #499,900 and folding the last 100 events restores exact state in sub-millisecond time.'
},
{
question: 'How do Event-Sourced systems comply with GDPR Right to be Forgotten without mutating immutable logs?',
options: [
'By storing PII in plain text inside SQLite memory',
'Via Crypto-Shredding: encrypting sensitive user fields with a per-user key and deleting that key upon erasure request',
'By disabling event replay completely',
'By dropping the entire database once per week'
],
correctIndex: 1,
explanation: 'Once the per-user key is permanently shredded, encrypted PII fields inside immutable historical logs become unreadable cryptographic noise while preserving ledger integrity.'
}
]"
/>

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern',
      icon: '🔄',
      description: 'Coordinate long-lived transactions using persisted domain events.'
    },
    {
      slug: '09-design-patterns/design-patterns-in-system-design',
      title: 'Complete Pattern Reference',
      icon: '🗺️',
      description: 'Explore CQRS and the Transactional Outbox alongside Event Sourcing.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Stop retried commands from appending duplicate domain events.'
    }
  ]"
/>
