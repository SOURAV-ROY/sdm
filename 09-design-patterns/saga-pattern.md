---
title: Saga Pattern
related:
  - design-patterns/circuit-breakers
  - design-patterns/event-sourcing
  - design-patterns/idempotency-keys
  - messaging/dead-letter-queues
---

<script setup>
const sagaCode = `// Interactive Order Saga Simulator (Happy Path + Reverse Compensation)
function runOrderSaga({ orderId, amount, inStock }) {
  const steps = [
    {
      name: "OrderService.createPending",
      do: () => "Order#" + orderId + " [PENDING]",
      undo: () => "Order#" + orderId + " [CANCELLED]",
    },
    {
      name: "PaymentService.charge",
      do: () => "Captured $" + amount + " (tx_" + orderId + ")",
      undo: () => "Refunded $" + amount + " (tx_" + orderId + ")",
    },
    {
      name: "InventoryService.reserve",
      do: () => {
        if (!inStock) throw new Error("Out of stock!");
        return "Reserved 1 unit";
      },
      undo: () => "Released 1 unit",
    },
  ];

  const completed = [];
  const trace = [];
  for (const step of steps) {
    try {
      const res = step.do();
      completed.push(step);
      trace.push("  DO   [" + step.name + "] -> " + res);
    } catch (err) {
      trace.push("  FAIL [" + step.name + "] -> " + err.message);
      for (const prev of [...completed].reverse()) {
        trace.push("  UNDO [" + prev.name + "] -> " + prev.undo());
      }
      return { status: "ROLLED_BACK", trace };
    }
  }
  return { status: "APPROVED", trace };
}

log("=== 1. Happy Path Saga ===");
const ok = runOrderSaga({ orderId: 123, amount: 50, inStock: true });
ok.trace.forEach((l) => log(l));
log("Final Status:", ok.status);

log("\\n=== 2. Failure Path + Reverse Compensation ===");
const fail = runOrderSaga({ orderId: 124, amount: 50, inStock: false });
fail.trace.forEach((l) => log(l));
log("Final Status:", fail.status);`;
</script>

# Saga Pattern — Complete Guide

<DifficultyBadge level="advanced" />

In a traditional monolith backed by one PostgreSQL database, executing a multi-step checkout workflow is effortless: open a `BEGIN ... COMMIT` ACID transaction, update Orders, deduct Inventory, insert Payment, and let Postgres roll back everything automatically if any line throws an error.

In **microservices**, however, each service owns its own isolated database (`Orders DB`, `Payments DB`, `Inventory DB`). Classic distributed locking protocols like **Two-Phase Commit (2PC)** force every participating database to freeze row locks across the network until a coordinator gives the green light—killing throughput and grinding the whole system to a halt whenever one node restarts.

The **Saga Pattern** solves distributed data consistency without global locks by breaking one business transaction into a sequence of **local ACID transactions**. If step $k$ fails, the Saga executes semantic **Compensating Transactions** ($C_{k-1}, \dots, C_1$) in reverse order to undo earlier side effects.

---

## 1. Two-Phase Commit (2PC) vs. Saga Pattern

<TradeOffTable
  left-title="Two-Phase Commit (2PC / XA)"
  left-tagline="Strong consistency via blocking locks"
  right-title="Saga Pattern"
  right-tagline="Eventual consistency via local commits + undo"
  :rows="[
    {
      label: 'Locking & availability',
      left: 'Holds cross-service row locks across network RTTs; coordinator outage leaves participants blocked',
      right: 'Zero distributed locks; each service commits immediately and releases connections',
      why: 'Under CAP theorem pressure, holding DB locks over HTTP/TCP caps system throughput severely.'
    },
    {
      label: 'Isolation guarantees',
      left: 'Full ACID Isolation (no intermediate dirty reads)',
      right: 'ACD only (lacks Isolation) — other requests can observe transient PENDING states',
      why: 'Sagas use semantic locks (status = PENDING_RESERVATION) rather than database row locks.'
    },
    {
      label: 'Rollback mechanism',
      left: 'Automatic DB transaction log abort',
      right: 'Explicit semantic compensation (e.g., Issue Refund, Release Stock, Send Apology Email)',
      why: 'Once an external payment or SMS commits, it cannot be un-committed—it must be counteracted.'
    }
  ]"
/>

---

## 2. Choreography vs. Orchestration Architectures

There are two ways to coordinate the steps of a Saga:

### Approach A: Choreography (Event-Driven, Decentralized)

Every service listens to a shared event bus (Kafka / RabbitMQ), reacts to domain events (`OrderCreated` -> Payment charges card -> emits `PaymentCaptured` -> Inventory reserves stock), and emits failure events (`InventoryRejected`) that upstream services subscribe to for rollback.

```mermaid
flowchart LR
    Order["Order Service"] -->|"OrderCreated"| Bus(["Message Broker<br/>(Kafka / RabbitMQ)"])
    Bus -->|"OrderCreated"| Pay["Payment Service"]
    Pay -->|"PaymentCaptured"| Bus
    Bus -->|"PaymentCaptured"| Inv["Inventory Service"]
    Inv -->|"OutOfStock -> Compensate"| Bus
    Bus -->|"Refund + Cancel"| Order

    style Bus fill:#fef3c7,stroke:#d97706,color:#78350f
```

### Approach B: Orchestration (Central State Machine)

A dedicated **Saga Orchestrator** (`OrderSaga`) holds the explicit workflow graph, commands each service sequentially, persists progress in a state log, and drives reverse compensating steps deterministically on failure.

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Saga Orchestrator
    participant OS as Order Service
    participant PS as Payment Service
    participant IS as Inventory Service

    C->>O: POST /checkout (idemKey)
    O->>OS: 1. Create Order [PENDING]
    OS-->>O: OK (order_124)
    O->>PS: 2. Charge $50
    PS-->>O: OK (tx_991)
    O->>IS: 3. Reserve 1x Keyboard
    IS-->>O: ERROR (Out of Stock!)

    Note over O: Failure! Execute Reverse Compensation
    O->>PS: Undo 2: Refund tx_991 ($50)
    PS-->>O: OK (refund_991)
    O->>OS: Undo 1: Cancel Order [CANCELLED]
    OS-->>O: OK
    O-->>C: 409 Conflict (Rolled Back Cleanly)
```

### Interactive Visualizer: Asynchronous Saga Event Bus

Both Choreography and Orchestrated async sagas rely on durable message queues to ensure commands and compensations survive process restarts. Explore how topics, partitions, and consumer groups buffer events reliably:

<ClientOnly><MQ /></ClientOnly>

<TradeOffTable
  left-title="Choreography Saga"
  left-tagline="Best for simple 2–3 service workflows"
  right-title="Orchestration Saga"
  right-tagline="Best for complex 4+ step workflows & teams"
  :rows="[
    {
      label: 'Coupling & visibility',
      left: 'No central orchestrator, but flow logic hides across 5+ codebases',
      right: 'Single source of truth for step ordering, retries, timeouts, and observability',
      why: 'Debugging why order #55 stalled in Choreography requires tracing scattered event handlers.'
    },
    {
      label: 'Circular dependency risk',
      left: 'High — Service A emits event consumed by B which triggers event back to A',
      right: 'Low — Orchestrator depends on services; services stay pure and dumb',
      why: 'Orchestrators act as directed acyclic workflow coordinators (e.g., Temporal, AWS Step Functions).'
    },
    {
      label: 'Best fit',
      left: 'User signup -> Welcome email + Search index sync',
      right: 'Checkout -> Fraud -> Ledger -> Warehouse Split -> Courier Dispatch',
      why: 'More than 3 steps almost always pays off with an explicit Orchestrator.'
    }
  ]"
/>

---

## 3. Interactive Simulator: Forward Flow & Reverse Compensation

Click **Run** to execute both paths in browser memory: the **Happy Path** completes `Order -> Payment -> Inventory` cleanly, while the **Failure Path** hits `Out of stock!` on step 3 and cleanly executes reverse compensations (`Refunded $50`, `Order Cancelled`).

<CodePlayground
  title="Interactive Lab: Order Saga Orchestrator"
  description="Change inStock or add a new step (e.g. ShippingLabel) with a compensating undo() function to watch reverse rollback ordering."
  :code="sagaCode"
  editorHeight="440px"
/>

---

## 4. Classifying Saga Steps & Production Resilience

In **Database Internals & Microservices** architecture, every Saga action falls into one of three categories—you **must** order steps carefully around the **Pivot Transaction**:

1. **Compensable Transactions** _(before the pivot)_: Actions that can be cleanly undone semantically (`Create PENDING Order`, `Pre-authorize Card`, `Reserve Inventory`).
2. **Pivot Transaction** _(point of no return)_: The decisive step determining success or failure (e.g., `Capture Non-Refundable Airline Ticket` or `Confirm Charge`). Once this succeeds, the Saga **drives forward to completion**.
3. **Retriable Transactions** _(after the pivot)_: Actions guaranteed to succeed eventually via persistent retries (`Update Order = CONFIRMED`, `Send Receipt Email`).

### Production JavaScript Implementation (Idempotent Orchestrator + DLQ)

Compensating steps **must be idempotent** (`refund(txId)`) and backed by a **persistent queue / Dead-Letter Queue (DLQ)**—never crash silently if a rollback network call fails!

```javascript
// saga-orchestrator.mjs — Production-grade Orchestrator with idempotent keys & durable compensation fallback
export class OrderSagaOrchestrator {
  constructor({
    orderClient,
    paymentClient,
    inventoryClient,
    compensationDLQ,
  }) {
    this.orderClient = orderClient;
    this.paymentClient = paymentClient;
    this.inventoryClient = inventoryClient;
    this.compensationDLQ = compensationDLQ;
  }

  async executeCheckout({ sagaId, userId, items, totalAmount }) {
    const completedSteps = [];

    const steps = [
      {
        name: "createPendingOrder",
        execute: () =>
          this.orderClient.createPending({
            idempotencyKey: `${sagaId}:order`,
            userId,
            items,
          }),
        compensate: (order) =>
          this.orderClient.cancel({
            idempotencyKey: `${sagaId}:cancel`,
            orderId: order.orderId,
          }),
      },
      {
        name: "reserveInventory",
        execute: () =>
          this.inventoryClient.reserve({
            idempotencyKey: `${sagaId}:reserve`,
            items,
          }),
        compensate: () =>
          this.inventoryClient.release({
            idempotencyKey: `${sagaId}:release`,
            items,
          }),
      },
      {
        // Pivot step: only capture money AFTER stock reservation succeeded
        name: "capturePayment",
        execute: () =>
          this.paymentClient.charge({
            idempotencyKey: `${sagaId}:charge`,
            userId,
            totalAmount,
          }),
        compensate: (payment) =>
          this.paymentClient.refund({
            idempotencyKey: `${sagaId}:refund`,
            txId: payment.txId,
          }),
      },
    ];

    const outputs = {};
    for (const step of steps) {
      try {
        const output = await step.execute();
        outputs[step.name] = output;
        completedSteps.push({ step, output });
      } catch (err) {
        await this.#compensateAll(sagaId, completedSteps);
        return {
          status: "ROLLED_BACK",
          failedStep: step.name,
          reason: err.message,
        };
      }
    }

    // Confirm order after pivot succeeds (retriable step)
    await this.orderClient.markConfirmed({
      orderId: outputs.createPendingOrder.orderId,
    });
    return {
      status: "COMPLETED",
      sagaId,
      orderId: outputs.createPendingOrder.orderId,
    };
  }

  async #compensateAll(sagaId, completedSteps) {
    for (const { step, output } of [...completedSteps].reverse()) {
      try {
        await step.compensate(output);
      } catch (compErr) {
        // Critical rule: NEVER abandon a failed compensation—push to durable DLQ for background recovery
        await this.compensationDLQ.enqueue({
          sagaId,
          step: step.name,
          payload: output,
          error: compErr.message,
        });
      }
    }
  }
}
```

---

## 5. Handling Saga Anomalies (Without DB Locks)

Because Sagas sacrifice **Isolation (the "I" in ACID)**, concurrent transactions can glimpse mid-flight changes. Mitigate anomalies with **semantic counter-measures**:

- **Semantic Locks:** While a Saga runs, set `order.status = 'APPROVAL_PENDING'` or `seat.state = 'HELD_BY_USER_99'`. Other callers inspect that flag and reject conflicting edits immediately instead of corrupting stock.
- **Commutative Operations:** Prefer relative delta math (`creditBalance(-$50)`) over absolute overwrites (`setBalance($150)`) so interleaved events resolve accurately regardless of order.
- **Step Ordering (Save Painful Steps for Last):** Reserve inventory _before_ capturing money when possible—cancelling a DB reservation is free and instantaneous, whereas Stripe refunds take days and incur interchange fees!

---

## 6. Real-World Use Cases

| Industry                              | Forward Saga Steps                                                  | Compensating Actions                                                           |
| :------------------------------------ | :------------------------------------------------------------------ | :----------------------------------------------------------------------------- |
| **Travel Booking (Expedia / Airbnb)** | 1. Hold Hotel Room → 2. Book Flight → 3. Reserve Rental Car         | Release Rental Hold → Void Airline Ticket → Cancel Hotel Hold                  |
| **Ride-Hailing (Uber / Lyft)**        | 1. Pre-Auth Rider Wallet → 2. Assign Driver → 3. Capture Final Fare | Unassign Driver → Release Pre-Auth Hold                                        |
| **Food Delivery (DoorDash)**          | 1. Place Restaurant Ticket → 2. Charge Card → 3. Dispatch Courier   | Refund Card → Cancel Restaurant Ticket (if prep not started) or Credit Account |

---

## 7. Check Your Understanding

<Quiz
  quiz-id="09-design-patterns-saga"
  title="Saga Pattern Mastery Quiz"
  description="Test your knowledge of compensating rollbacks, orchestration vs. choreography, and anomaly prevention."
  :questions="[
    {
      question: 'Why do high-scale microservices prefer the Saga Pattern over Two-Phase Commit (2PC)?',
      options: [
        '2PC does not support JSON payloads',
        '2PC holds blocking row locks across network round trips, destroying throughput and halting all nodes if the coordinator stalls',
        'Sagas guarantee strict serializable ACID isolation across every database',
        'Sagas eliminate the need to handle network failures altogether'
      ],
      correctIndex: 1,
      explanation: '2PC freezes database resources across multiple services until all participants acknowledge Phase 1 and Phase 2. Sagas commit locally immediately so databases stay responsive.'
    },
    {
      question: 'What MUST happen if a compensating step (e.g., Refund Payment) fails transiently because the Payment Gateway is temporarily unreachable?',
      options: [
        'Log to stdout and silently ignore it so the API returns quickly',
        'Retry forever inside the user HTTP thread until the TCP connection resets',
        'Persist the compensation task to a durable retry queue / Dead-Letter Queue (DLQ) with an Idempotency Key until it succeeds',
        'Automatically restart the database server'
      ],
      correctIndex: 2,
      explanation: 'Unlike forward steps where you can give up and roll back, backward compensations MUST eventually succeed—so durable background queues with idempotent retries are mandatory.'
    },
    {
      question: 'Why does placing Inventory Reservation BEFORE Payment Capture improve real-world checkout sagas?',
      options: [
        'Database row reservations are instant and cost-free to release if stock is exhausted, whereas credit card refunds are slow and costly',
        'Credit card networks forbid charging users before inventory APIs respond',
        'Choreography diagrams require Alphabetical step naming',
        'It eliminates the need for semantic locking'
      ],
      correctIndex: 0,
      explanation: 'Making the harder-to-undo step (Payment Capture) the late pivot transaction avoids unnecessary payment processing fees and multi-day customer refunds when stock runs out.'
    }
  ]"
/>

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/event-sourcing',
      title: 'Event Sourcing',
      icon: '📜',
      description: 'Store saga state transitions cleanly inside an immutable event ledger.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Ensure both forward saga steps and compensating undos retry safely.'
    },
    {
      slug: '05-messaging/dead-letter-queues',
      title: 'Dead-Letter Queues',
      icon: '📮',
      description: 'Capture failed compensation steps safely for automated or manual recovery.'
    }
  ]"
/>
