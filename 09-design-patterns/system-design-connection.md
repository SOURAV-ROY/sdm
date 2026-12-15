---
title: System Design Connection
related:
  - design-patterns/design-patterns-in-system-design
  - design-patterns/circuit-breakers
  - design-patterns/saga-pattern
  - foundations/design-patterns
---

<script setup>
const connectionCode = `// Local GoF Observer (Synchronous, Single Process) vs Distributed Pub/Sub (Async, Decoupled)
log("=== Part 1: Local GoF Observer (Single Memory Space) ===");
class LocalOrderSubject {
  constructor() {
    this.observers = [];
  }
  subscribe(fn) {
    this.observers.push(fn);
  }
  placeOrder(order) {
    log("[Monolith] Order " + order.id + " saved in RAM");
    for (const notify of this.observers) {
      try {
        notify(order);
      } catch (err) {
        log("[Monolith] Sync observer failure caught mid-request: " + err.message);
      }
    }
  }
}

const subject = new LocalOrderSubject();
subject.subscribe((o) => log("  -> InventoryObserver reserved " + o.item));
subject.subscribe(() => { throw new Error("Email SMTP timeout!"); });
subject.placeOrder({ id: "ORD-1", item: "Keyboard" });

log("\\n=== Part 2: Distributed Pub/Sub (Broker Partition + Fault Isolation) ===");
class DistributedBroker {
  constructor() {
    this.topics = new Map();
    this.consumerGroups = new Map();
  }
  publish(topic, event) {
    if (!this.topics.has(topic)) this.topics.set(topic, []);
    const logEntry = { offset: this.topics.get(topic).length, event };
    this.topics.get(topic).push(logEntry);
    log("[Broker] Appended to '" + topic + "' offset=" + logEntry.offset + "; producer returns in 2ms!");
  }
  registerGroup(group, topic, handler) {
    this.consumerGroups.set(group, { topic, offset: 0, handler });
  }
  pollAll() {
    for (const [group, sub] of this.consumerGroups.entries()) {
      const partition = this.topics.get(sub.topic) || [];
      while (sub.offset < partition.length) {
        const msg = partition[sub.offset];
        try {
          sub.handler(msg.event);
          sub.offset++; // commit offset only on success!
        } catch (err) {
          log("  [Consumer:" + group + "] Failed offset=" + msg.offset + " (" + err.message + ") -> offset NOT committed; will retry without blocking Order API!");
          break;
        }
      }
    }
  }
}

const broker = new DistributedBroker();
let emailHealthy = false;
broker.registerGroup("inventory-workers", "orders", (e) => log("  [Inventory] Deducted " + e.item));
broker.registerGroup("email-workers", "orders", (e) => {
  if (!emailHealthy) throw new Error("SMTP 503");
  log("  [Email] Sent receipt for " + e.id);
});

broker.publish("orders", { id: "ORD-2", item: "Monitor" });
log("--- Consumer poll #1 (Email service is down) ---");
broker.pollAll();
emailHealthy = true;
log("--- Consumer poll #2 (Email recovers; replays uncommitted offset) ---");
broker.pollAll();`;
</script>

# Bridging OOP Design Patterns to System Design — Complete Guide

<DifficultyBadge level="advanced" />

Many engineers feel a jarring disconnect between **low-level object-oriented design patterns** (_Singleton, Strategy, Observer, Proxy, Decorator_) studied for coding interviews and **high-level distributed systems architecture** (_Message Queues, API Gateways, Service Meshes, Sharded Stores, Sagas_).

In reality, they are the **exact same architectural principles** operating at two different altitudes. The difference comes down to **what sits on the arrows**: inside one process, a method call takes ~5 nanoseconds and never drops packets mid-flight; across a microservice boundary, that arrow is an asynchronous TCP network hop where packets drop, machines crash, and clocks drift.

---

## 1. The Physics Shift: Shared Memory vs. Unreliable Network

```mermaid
flowchart TB
    subgraph Mono["In-Memory GoF Pattern (1 Process, Shared RAM)"]
        direction LR
        S["OrderSubject"] -->|"Nanosecond pointer call"| O1["InventoryObserver"]
        S -->|"Synchronous"| O2["EmailObserver (Blocks caller!)"]
    end

    subgraph Dist["Distributed System Design (Across Network Hops)"]
        direction LR
        OS["Order Service"] -->|"TCP + Durable Persist"| K(["Kafka / RabbitMQ Broker"])
        K -->|"Async Consumer Group 1"| IS["Inventory Service"]
        K -->|"Async Consumer Group 2"| ES["Email Service (Fault Isolated!)"]
    end

    Mono -->|"Scale across teams & servers"| Dist

    style K fill:#fef3c7,stroke:#d97706,color:#78350f
```

<TradeOffTable
  left-title="In-Memory OOP (GoF)"
  left-tagline="Communication via shared CPU heap"
  right-title="Distributed System Design"
  right-tagline="Communication via network I/O"
  :rows="[
    {
      label: 'Invocation latency',
      left: 'Nanoseconds (in-process function call)',
      right: 'Milliseconds to seconds (TCP/TLS, DNS, serialization, routing)',
      why: 'What can run synchronously 1,000 times inside a RAM loop must be batched or async across networks.'
    },
    {
      label: 'Partial failure mode',
      left: 'Either the whole process crashes or the call completes deterministically',
      right: 'Caller succeeds while Observer B hangs, crashes, or drops half its packets',
      why: 'Requires Idempotency Keys, Circuit Breakers, and durable message queues.'
    },
    {
      label: 'State & memory sharing',
      left: 'Direct pointer references to shared Singleton/Cache objects',
      right: 'No shared RAM — state moves explicitly via JSON/Protobuf payloads or replicated stores',
      why: 'A local Singleton becomes a single-point-of-failure unless replaced by Redis/etcd.'
    }
  ]"
/>

---

## 2. How Five Core GoF Patterns Evolve into Distributed Infrastructure

| Classic OOP Pattern | Core Architectural Intent                                                 | Distributed System Equivalent       | Production Example                              |
| :------------------ | :------------------------------------------------------------------------ | :---------------------------------- | :---------------------------------------------- |
| **Observer**        | Notify N dependents when state mutates without tight imports              | **Event-Driven Pub/Sub Broker**     | Apache Kafka, AWS SNS/SQS, EventBridge          |
| **Proxy**           | Intercept caller access for caching, auth, or protection                  | **Reverse Proxy / API Gateway**     | NGINX, Cloudflare, Kong, AWS API Gateway        |
| **Decorator**       | Wrap objects with cross-cutting metrics, logging, or security dynamically | **Service Mesh Sidecar**            | Envoy / Istio adding mTLS + distributed tracing |
| **Strategy**        | Swap algorithms seamlessly behind a stable interface                      | **Dynamic Routing & Feature Flags** | Weighted Canary load balancers, LaunchDarkly    |
| **State**           | Model deterministic legal transitions (`PENDING -> PAID -> SHIPPED`)      | **Workflow Orchestrator / Saga**    | Temporal.io, AWS Step Functions                 |

---

## 3. Case Study Walkthrough: Observer → Pub/Sub

Why does moving from GoF `Observer` to Kafka `Pub/Sub` unlock scale?

- In a **monolith**, `OrderSubject.notify()` executes `EmailObserver.send()` **synchronously on the user's checkout thread**. If your SMTP mail provider stalls for 15 seconds, customers see checkout spinners and time out!
- In a **distributed Pub/Sub architecture**, `OrderService` writes one small `OrderPlaced` event to the broker in 2 milliseconds and immediately returns `201 Created`. `EmailService` pulls at its own pace; if it goes down for maintenance, uncommitted partition offsets wait safely inside the broker until Email recovers—zero dropped receipts, zero user latency impact!

---

## 4. Interactive Code Lab: Monolith Observer vs. Fault-Isolated Broker

Click **Run** to see what happens when Email fails in both architectures: in Part 1 (`LocalOrderSubject`), the caller has to catch an exception directly on the checkout stack; in Part 2 (`DistributedBroker`), Order returns in 2ms while the uncommitted partition offset cleanly retries on Email recovery:

<CodePlayground
  title="Interactive Lab: Local Observer vs. Distributed Broker"
  description="Inspect synchronous coupling vs asynchronous partition offset commits and automatic failure replay."
  :code="connectionCode"
  editorHeight="450px"
/>

---

## 5. Clean ESM JavaScript Comparison Side-by-Side

Notice how almost identical event contracts look in modern ESM JavaScript—only the transport durability and delivery guarantee change:

```javascript
// oop-vs-distributed.mjs — Identical domain intent across both altitudes

// 1. IN-MEMORY GoF OBSERVER (Fast, tightly coupled to process lifetime)
export class InMemoryEventEmitter {
  #listeners = new Map();

  on(eventName, handler) {
    const list = this.#listeners.get(eventName) ?? [];
    list.push(handler);
    this.#listeners.set(eventName, list);
  }

  emit(eventName, payload) {
    for (const handler of this.#listeners.get(eventName) ?? []) {
      handler(payload); // Runs synchronously in the caller's thread & RAM
    }
  }
}

// 2. DISTRIBUTED PUB/SUB PRODUCER ADAPTER (Durable, decoupled across processes)
export class OutboxBrokerProducer {
  constructor({ db, brokerClient }) {
    this.db = db;
    this.brokerClient = brokerClient;
  }

  async commitOrderAndQueueEvent(order) {
    // Save domain data + outbox record atomically so events are never lost on crash
    await this.db.transaction(async (tx) => {
      await tx.insert("orders", order);
      await tx.insert("outbox_events", {
        topic: "orders.placed",
        partitionKey: order.userId,
        payload: order,
      });
    });
  }

  async flushPendingToBroker() {
    const pending = await this.db.query(
      "SELECT * FROM outbox_events WHERE published = false"
    );
    for (const row of pending) {
      await this.brokerClient.publish(row.topic, row.partitionKey, row.payload);
      await this.db.markOutboxPublished(row.id);
    }
  }
}
```

---

## 6. Real-World Production Use Cases

- **Monolith-to-Microservices Extraction (Strangler Fig + Proxy + Pub/Sub):** Teams keep internal modules modular using GoF `Observer` and `Strategy` first, then effortlessly replace the in-memory `EventEmitter` adapter with a Kafka producer when billing traffic demands independent scaling.
- **Zero-Touch Security Across Polyglot Fleets (Decorator → Envoy Sidecar):** Rather than forcing Go, Node.js, and Python teams to each maintain identical TLS/rate-limit middleware decorators, an Envoy sidecar wraps every container identically at the network layer.

---

## 7. Check Your Understanding

<Quiz
  quiz-id="09-design-patterns-connection"
  title="Micro-to-Macro Architecture Quiz"
  description="Test how local OOP patterns transform when scaling across distributed boundaries."
  :questions="[
    {
      question: 'Which classic GoF pattern directly mirrors an Envoy / Istio Service Mesh Sidecar adding mTLS, telemetry, and retries without touching business code?',
      options: [
        'Singleton',
        'Decorator (dynamically wrapping a service with cross-cutting behavior)',
        'Builder',
        'Flyweight'
      ],
      correctIndex: 1,
      explanation: 'Just as a Decorator wraps a core function/object to add logging or retries transparently, a Sidecar wraps the application network port to add observability, mTLS, and retries without modifying app code.'
    },
    {
      question: 'What is the biggest operational advantage of replacing an in-memory GoF Observer with a persistent Pub/Sub Message Broker like Kafka?',
      options: [
        'Kafka calls execute in under 5 nanoseconds inside RAM',
        'Fault isolation and temporal decoupling: slow or crashed consumers do not fail or stall the Order producer, and missed messages replay safely via offsets',
        'JSON serialization becomes completely unnecessary',
        'Consumers no longer need idempotency'
      ],
      correctIndex: 1,
      explanation: 'A durable broker absorbs spikes and decouples availability—if Email Service goes offline for 10 minutes, Order Checkout keeps answering in milliseconds and Email replays from its last committed offset later.'
    },
    {
      question: 'What happens if you try to scale an in-memory Singleton configuration cache naively across 20 Kubernetes pods?',
      options: [
        'Kubernetes automatically merges all 20 heaps into one global singleton',
        'Each pod holds its own isolated memory copy, causing split-state drift unless externalized to a distributed store like Redis or etcd',
        'JavaScript refuses to boot unless wrapped in a Factory',
        'Singleton guarantees strong distributed consensus automatically'
      ],
      correctIndex: 1,
      explanation: 'Singletons live per-process only! Cross-node shared state requires external distributed coordination stores (Redis, Consul, etcd) with explicit TTL or consensus.'
    }
  ]"
/>

---

<RelatedConcepts
  :related="[
    {
      slug: '09-design-patterns/design-patterns-in-system-design',
      title: 'Complete Pattern Reference',
      icon: '🗺️',
      description: 'Explore every GoF and Distributed pattern side by side with examples.'
    },
    {
      slug: '01-foundations/design-patterns',
      title: 'OOP Design Patterns',
      icon: '🧩',
      description: 'Review single-process GoF fundamentals in depth.'
    },
    {
      slug: '09-design-patterns/saga-pattern',
      title: 'Saga Pattern',
      icon: '🔄',
      description: 'See how State machines scale into multi-database distributed workflows.'
    }
  ]"
/>
