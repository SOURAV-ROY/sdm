---
title: System Design Connection
related:
  - design-patterns/circuit-breakers
  - design-patterns/design-patterns-in-system-design
  - design-patterns/event-sourcing
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
---

# Connecting System Design with Design Patterns

<DifficultyBadge level="advanced" />

There is often a gap between writing clean code (using design patterns) and building scalable infrastructure (system design). However, these two disciplines are deeply connected. Design patterns often serve as the "micro-architecture" that eventually inspires "macro-architecture" at the system level.

## The Conceptual Bridge

System design is often about managing **entities over a network**, while design patterns are about managing **objects in memory**.

| Concept             | Design Pattern (Local) | System Design (Distributed)    |
| :------------------ | :--------------------- | :----------------------------- |
| **Communication**   | Method calls, Events   | API Calls, RPC, Message Queues |
| **State**           | Instance variables     | Databases, Caches              |
| **Identity**        | Object References      | UUIDs, URIs                    |
| **Fault Tolerance** | Try-catch, Proxies     | Retries, Circuit Breakers      |

---

## Deep Dive: Observer Pattern vs. Pub/Sub

One of the best examples of this evolution is the **Observer Pattern** scaling into a **Distributed Pub/Sub system**.

### 1. The Design Pattern: Observer (Local)

In the Observer pattern, an object (the **Subject**) maintains a list of its dependents (**Observers**) and notifies them automatically of any state changes.

#### Low-Level Diagram

```mermaid
graph TD
    Subject[Subject/NotificationService]
    Subject -->|notify| ObserverA[UserObserver]
    Subject -->|notify| ObserverB[LoggingObserver]
    Subject -->|notify| ObserverC[EmailObserver]

    style Subject fill:#f9f,stroke:#333,stroke-width:4px
    style ObserverA fill:#bbf,stroke:#333,stroke-width:2px
    style ObserverB fill:#bbf,stroke:#333,stroke-width:2px
    style ObserverC fill:#bbf,stroke:#333,stroke-width:2px
```

#### JavaScript Implementation

```javascript
class Subject {
  constructor() {
    this.observers = [];
  }

  subscribe(observer) {
    this.observers.push(observer);
  }

  notify(data) {
    this.observers.forEach((observer) => observer.update(data));
  }
}

class UserObserver {
  update(data) {
    console.log(`[User] User stats updated: ${data}`);
  }
}

class EmailObserver {
  update(data) {
    console.log(`[Email] Sending alert: ${data}`);
  }
}

// Usage
const newsFeed = new Subject();
newsFeed.subscribe(new UserObserver());
newsFeed.subscribe(new EmailObserver());

newsFeed.notify("New System Design Post Available!");
```

---

### 2. The System Design: Pub/Sub (Distributed)

When your application outgrows a single process, you can't just pass object references. You need a **Message Broker** (e.g., Redis, RabbitMQ, Kafka).

#### High-Level System Architecture

```mermaid
graph LR
    P[Publisher Service] -->|Push Message| Broker((Message Broker))
    Broker -->|Topic: 'notifications'| S1[Email Service]
    Broker -->|Topic: 'notifications'| S2[SMS Service]
    Broker -->|Topic: 'logs'| S3[Analytics Service]

    style P fill:#4CAF50,color:white
    style Broker fill:#FFC107,stroke-width:2px
    style S1 fill:#2196F3,color:white
    style S2 fill:#2196F3,color:white
    style S3 fill:#9C27B0,color:white
```

#### Mock Distributed Implementation

```javascript
// A simple mock of a message broker using an external registry
const MockMessageBroker = {
  topics: {},
  publish(topic, message) {
    console.log(`[BROKER] Published to ${topic}: ${JSON.stringify(message)}`);
    if (this.topics[topic]) {
      this.topics[topic].forEach((callback) => callback(message));
    }
  },
  subscribe(topic, callback) {
    if (!this.topics[topic]) this.topics[topic] = [];
    this.topics[topic].push(callback);
  },
};

// Subscriber Services
const EmailService = (msg) =>
  console.log(`[Email Service] Sending: ${msg.body}`);
const AnalyticsService = (msg) =>
  console.log(`[Analytics] Logging event: ${msg.id}`);

MockMessageBroker.subscribe("updates", EmailService);
MockMessageBroker.subscribe("updates", AnalyticsService);

// Publisher
MockMessageBroker.publish("updates", {
  id: 101,
  body: "System Design Patterns released",
});
```

---

## Why This Connection Matters

1. **Mental Models**: If you understand the Observer pattern, you already understand the fundamentals of Event-Driven Architecture.
2. **Implementation vs. Abstraction**: Design patterns provide the "logic," while System Design provides the "infrastructure."
3. **Growth Path**: Every great system designer started by understanding how to organize code at the project level.

## Summary

- **Observer Pattern** = In-process communication.
- **Pub/Sub System** = Inter-process/Inter-service communication.
- Same goal: **Decoupling** the producer of data from the consumers.
