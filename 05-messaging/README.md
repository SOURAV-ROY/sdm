# 📨 Level 5 — Messaging & Event-Driven Architecture

> Decouple your services and handle scale with async messaging.

---

## 5.1 Why Messaging Queues?

```
WITHOUT QUEUE (Synchronous):
[Order Service] ──► [Email Service]      ← Email service down = order fails!
               ──► [Inventory Service]   ← Inventory slow = order slow!
               ──► [Payment Service]     ← All coupled, all blocking

WITH QUEUE (Asynchronous):
[Order Service] ──► [Message Queue] ──► [Email Service]     (processes when ready)
                                    ──► [Inventory Service] (processes when ready)
                                    ──► [Payment Service]   (processes when ready)
```

**Benefits:**
- Services are decoupled
- Failures don't cascade
- Can absorb traffic spikes (buffering)
- Retry failed messages

---

## 5.2 Message Queue vs Pub/Sub vs Event Streaming

```
MESSAGE QUEUE (Point-to-Point):
Producer ──► [Queue] ──► Consumer
  Message consumed once, by one consumer
  Example: RabbitMQ, SQS, ActiveMQ

PUB/SUB (Broadcast):
Publisher ──► [Topic] ──► [Subscriber 1]
                      ──► [Subscriber 2]
                      ──► [Subscriber 3]
  Each subscriber receives every message
  Example: Google Pub/Sub, Redis Pub/Sub

EVENT STREAMING:
Producer ──► [Log/Stream] ──► Consumer 1 (offset 100)
                          ──► Consumer 2 (offset 85)
                          ──► Consumer 3 (offset 100)
  Messages retained; consumers track their own offset
  Example: Apache Kafka, Kinesis
```

---

## 5.3 Apache Kafka Deep Dive

Kafka is an **event streaming platform** — the backbone of modern data pipelines.

### Kafka Architecture

```
                    KAFKA CLUSTER
┌─────────────────────────────────────────────────────┐
│                                                     │
│  Topic: "user-events"                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐  │
│  │ Partition 0  │  │ Partition 1  │  │ Partition│  │
│  │ [msg1][msg2] │  │ [msg3][msg4] │  │[msg5]... │  │
│  └──────────────┘  └──────────────┘  └──────────┘  │
│                                                     │
└─────────────────────────────────────────────────────┘
         ▲                              │
    Producers                      Consumers
  (App Servers)              (Analytics, Email, etc.)
```

### Kafka Key Concepts

| Concept | Description |
|---|---|
| **Topic** | Category of messages (e.g., "orders", "clicks") |
| **Partition** | Ordered, immutable log within a topic |
| **Offset** | Position of message in a partition |
| **Producer** | Writes messages to topics |
| **Consumer** | Reads messages from topics |
| **Consumer Group** | Group of consumers sharing partitions |
| **Broker** | Kafka server |
| **Zookeeper** | Manages broker metadata (being replaced by KRaft) |

### Consumer Group — Parallel Processing

```
Topic "orders" — 3 Partitions:

Consumer Group "payment-processors":
  [Consumer 1] ◄── [Partition 0]
  [Consumer 2] ◄── [Partition 1]
  [Consumer 3] ◄── [Partition 2]
  
  3 consumers process in parallel!
  Adding consumer > partitions = idle consumers
```

---

## 5.4 Event-Driven Architecture Patterns

### Saga Pattern (Distributed Transactions)

```
Order Saga (Choreography):

[Order Created Event]
       │
       ▼
[Payment Service] → PaymentProcessed Event
                             │
                             ▼
                    [Inventory Service] → InventoryReserved Event
                                                  │
                                                  ▼
                                         [Shipping Service] → OrderFulfilled
                                         
If Payment Fails:
  [Payment Failed Event] ──► [Order Service cancels order]
```

### CQRS — Command Query Responsibility Segregation

```
WRITE SIDE:            READ SIDE:
[Commands]             [Queries]
    │                      │
    ▼                      ▼
[Write DB]  ─── sync ──► [Read DB / View]
(normalized)             (denormalized, optimized for reads)
```

---

## 5.5 Choosing the Right Tool

```
Need simple task queue?          ──► RabbitMQ / SQS
Need at-least-once delivery?     ──► Kafka / SQS
Need exactly-once delivery?      ──► Kafka (transactions) / SQS FIFO
Need real-time event stream?     ──► Kafka / Kinesis
Need broadcast to many services? ──► Kafka / SNS / Google Pub/Sub
Need delayed messages?           ──► RabbitMQ / SQS delay queues
```

---

## ✅ Checklist Before Moving On

- [ ] I can explain why async messaging is better than synchronous calls
- [ ] I understand Kafka partitions and consumer groups
- [ ] I know the Saga pattern for distributed transactions
- [ ] I can choose between queue types for different use cases

---

➡️ **Next:** [Level 6 — Microservices](../06-microservices/README.md)
