---
title: Message Queues
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Message Queues & Pub-Sub — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: Very High** — Decoupling services with async messaging is the backbone of every scalable microservice architecture. Know when and why to reach for a queue.

---

## Why Message Queues?

```mermaid
flowchart LR
    subgraph SYNC["❌ Synchronous — Tightly Coupled"]
        direction TB
        API1["API Service"] -->|"HTTP call\n(waits for response)"| EMAIL["Email Service"]
        API1 -->|"HTTP call\n(waits for response)"| NOTIF["Notification Service"]
        API1 -->|"HTTP call\n(waits for response)"| ANALYTICS["Analytics Service"]
        NOTE1["If Email Service is slow or down\n→ API request fails or hangs\n→ User waits for all 3 to complete"]
    end

    subgraph ASYNC["✅ Asynchronous — Loosely Coupled"]
        direction TB
        API2["API Service"] -->|"Publish event\n(fire & forget)"| MQ["📨 Message Queue"]
        MQ -->|"Consume"| EMAIL2["Email Service"]
        MQ -->|"Consume"| NOTIF2["Notification Service"]
        MQ -->|"Consume"| ANALYTICS2["Analytics Service"]
        NOTE2["API returns immediately ✅\nEach consumer processes at its own pace\nConsumer failure doesn't affect producer"]
    end

    style SYNC fill:#fee2e2,stroke:#ef4444
    style ASYNC fill:#dcfce7,stroke:#22c55e
```

**The 3 core benefits:**

1. **Decoupling** — Producer doesn't know or care about consumers
2. **Async Processing** — Producer returns immediately; work happens in background
3. **Backpressure** — Queue absorbs traffic spikes; consumers process at sustainable rate

---

## Message Queue vs. Pub-Sub: The Key Distinction

```mermaid
flowchart TD
    subgraph QUEUE_MODEL["📬 Message Queue (Point-to-Point)"]
        P1["Producer"] -->|"Send message"| Q["Queue"]
        Q -->|"One consumer\ngets the message"| C1["Consumer 1"]
        Q -.->|"NOT received"| C2["Consumer 2"]
        NOTE_Q["Message consumed once.\nGood for: task distribution,\nwork queues, job processing"]
    end

    subgraph PUBSUB_MODEL["📢 Pub-Sub (Publish-Subscribe)"]
        PUB["Publisher"] -->|"Publish event"| TOPIC["Topic"]
        TOPIC -->|"All subscribers\nget a copy"| SUB1["Subscriber 1"]
        TOPIC -->|"All subscribers\nget a copy"| SUB2["Subscriber 2"]
        TOPIC -->|"All subscribers\nget a copy"| SUB3["Subscriber 3"]
        NOTE_PS["Message fan-out to all.\nGood for: event broadcasting,\nnotifications, event-driven arch"]
    end

    style QUEUE_MODEL fill:#dbeafe,stroke:#3b82f6
    style PUBSUB_MODEL fill:#fce7f3,stroke:#ec4899
```

---

## The Major Systems

### Apache Kafka

Kafka is a **distributed commit log** — a high-throughput, fault-tolerant, durable event streaming platform.

```mermaid
flowchart TD
    subgraph KAFKA["Apache Kafka Architecture"]
        direction TB

        subgraph PRODUCERS["Producers"]
            P_APP["Order Service"]
            P_WEB["Web Tracker"]
        end

        subgraph BROKER["Kafka Cluster (Brokers)"]
            subgraph TOPIC_T["Topic: order-events\n(3 Partitions)"]
                PART0["Partition 0\n[msg0][msg3][msg6]"]
                PART1["Partition 1\n[msg1][msg4][msg7]"]
                PART2["Partition 2\n[msg2][msg5][msg8]"]
            end
        end

        subgraph CG1["Consumer Group A\n(Email Service)"]
            CA0["Consumer 0\n← Partition 0"]
            CA1["Consumer 1\n← Partition 1"]
            CA2["Consumer 2\n← Partition 2"]
        end

        subgraph CG2["Consumer Group B\n(Analytics Service)"]
            CB0["Consumer 0\n← All Partitions"]
        end

        P_APP -->|"Produce"| TOPIC_T
        P_WEB -->|"Produce"| TOPIC_T
        TOPIC_T --> CG1
        TOPIC_T --> CG2
    end
```

<ClientOnly>
  <MQ />
</ClientOnly>

**Key Kafka Concepts:**

| Concept                | Description                                   | Interview Relevance                            |
| ---------------------- | --------------------------------------------- | ---------------------------------------------- |
| **Topic**              | Named stream of events (like a table in a DB) | Always say "topic", not "queue"                |
| **Partition**          | Ordered, immutable log — unit of parallelism  | More partitions = more throughput              |
| **Offset**             | Position of a message in a partition          | Consumers track their own offset               |
| **Consumer Group**     | Group of consumers sharing work on a topic    | Each partition → exactly 1 consumer in a group |
| **Replication Factor** | Copies of each partition across brokers       | RF=3 → survives 2 broker failures              |
| **Retention**          | How long messages are kept (default: 7 days)  | Consumers can replay from any offset           |

**Why Kafka is Special:**

```
✅ Extremely high throughput (millions of msg/sec per broker)
✅ Durable — messages persisted to disk with replication
✅ Replayable — consumers can re-read old messages (replay from offset 0)
✅ Multiple consumer groups — same topic consumed independently by many services
✅ Ordered within a partition (use partition key for ordering guarantees)
❌ Complex to operate (ZooKeeper/KRaft, partition rebalancing)
❌ No per-message routing (unlike RabbitMQ)
❌ At-least-once delivery by default (handle idempotency in consumer)
```

---

### RabbitMQ

RabbitMQ is a **traditional message broker** with rich routing, exchanges, and delivery semantics.

```mermaid
flowchart LR
    subgraph RABBIT["RabbitMQ Architecture"]
        direction TB
        PROD["Producer"]

        subgraph EXCHANGE["Exchange (Routing Logic)"]
            DIRECT["Direct Exchange\n(route by routing key)"]
            FANOUT["Fanout Exchange\n(broadcast to all queues)"]
            TOPIC_EX["Topic Exchange\n(wildcard routing)"]
        end

        subgraph QUEUES["Queues"]
            Q_EMAIL["email.queue"]
            Q_SMS["sms.queue"]
            Q_PUSH["push.queue"]
        end

        CONS1["Email Consumer"]
        CONS2["SMS Consumer"]
        CONS3["Push Consumer"]

        PROD -->|"Publish with routing key"| FANOUT
        FANOUT --> Q_EMAIL & Q_SMS & Q_PUSH
        Q_EMAIL --> CONS1
        Q_SMS --> CONS2
        Q_PUSH --> CONS3
    end
```

**RabbitMQ vs Kafka:**

| Feature               | RabbitMQ                          | Kafka                                        |
| --------------------- | --------------------------------- | -------------------------------------------- |
| **Model**             | Message broker                    | Distributed log / event stream               |
| **Throughput**        | ~50K msg/sec                      | ~1M+ msg/sec per broker                      |
| **Routing**           | ✅ Rich (Exchange types)          | ❌ Topic-only (partition key)                |
| **Message retention** | Deleted on ACK                    | Retained for TTL (replayable)                |
| **Consumer groups**   | Competing consumers per queue     | Multiple groups, independent offsets         |
| **Ordering**          | Per-queue (single consumer)       | Per-partition                                |
| **Use case**          | Task queues, RPC, complex routing | Event streaming, audit logs, high-throughput |
| **At-most-once**      | ✅ Configurable                   | ❌ Default at-least-once                     |

---

### AWS SQS & SNS

Managed cloud-native alternatives — zero infrastructure to maintain.

```mermaid
flowchart TD
    subgraph SNS_SQS["AWS SNS + SQS Fan-out Pattern"]
        EVENT_SRC["🛒 Order Service"]

        SNS_TOPIC["📢 SNS Topic\n(arn:aws:sns:order-placed)"]

        subgraph SQS_QUEUES["SQS Queues (per service)"]
            SQS1["SQS Queue\n(email-service)"]
            SQS2["SQS Queue\n(inventory-service)"]
            SQS3["SQS Queue\n(analytics-service)"]
        end

        EMAIL_SVC["Email Service\n(Lambda / ECS)"]
        INV_SVC["Inventory Service"]
        ANA_SVC["Analytics Service"]

        EVENT_SRC -->|"Publish event"| SNS_TOPIC
        SNS_TOPIC -->|"Fan-out"| SQS1 & SQS2 & SQS3
        SQS1 --> EMAIL_SVC
        SQS2 --> INV_SVC
        SQS3 --> ANA_SVC
    end
```

| Feature       | SQS                              | SNS                                 |
| ------------- | -------------------------------- | ----------------------------------- |
| **Type**      | Message Queue (point-to-point)   | Pub-Sub (fan-out)                   |
| **Consumers** | One consumer group               | Multiple subscribers                |
| **Delivery**  | Pull-based (consumers poll)      | Push-based (to endpoints/SQS)       |
| **Retention** | Up to 14 days                    | No retention (fire-and-forget)      |
| **Ordering**  | Standard (best-effort) or FIFO   | No ordering                         |
| **Use case**  | Decoupling services, work queues | Fan-out, broadcast to many services |
| **Pattern**   | SQS → one processor              | SNS → multiple SQS/Lambda/HTTP      |

---

## Backpressure

Backpressure is the mechanism by which a slow consumer signals upstream to slow down production, preventing queue overflow and OOM crashes.

```mermaid
flowchart TD
    subgraph NO_BP["❌ Without Backpressure"]
        direction LR
        FAST_PROD["Producer\n10,000 msg/sec"] -->|"overflow"| SMALL_Q["Queue\n(fills up → OOM)"]
        SMALL_Q -->|"crashes"| SLOW_CONS["Consumer\n100 msg/sec"]
    end

    subgraph WITH_BP["✅ With Backpressure"]
        direction LR
        PROD2["Producer\n(rate-limited to\n200 msg/sec)"]
        Q2["Queue\n(bounded\nmax 10K messages)"]
        CONS2["Consumer\n200 msg/sec"]

        PROD2 -->|"Produce"| Q2
        Q2 -->|"Consume"| CONS2
        CONS2 -->|"Queue full signal"| PROD2
        NOTE["Queue depth is monitored.\nWhen depth > threshold:\n• Producer slows down (rate limit)\n• OR producer blocks\n• OR producer drops + retries later"]
    end

    style NO_BP fill:#fee2e2,stroke:#ef4444
    style WITH_BP fill:#dcfce7,stroke:#22c55e
```

### Backpressure Strategies

```mermaid
flowchart LR
    Q_DEPTH{"Queue Depth\n> Threshold?"}

    STRAT1["🐌 Slow Down Producer\n(rate limiting / token bucket)\nProducer reduces send rate"]
    STRAT2["🚫 Block Producer\n(synchronous back-pressure)\nProducer.send() blocks until\nqueue drains below limit"]
    STRAT3["🗑️ Drop & Retry\n(with exponential backoff)\nDrop message, retry later\nwith jitter"]
    STRAT4["💾 Spill to Disk\n(buffer overflow)\nOverflow messages written\nto disk instead of dropping"]

    Q_DEPTH -->|"Yes"| STRAT1 & STRAT2 & STRAT3 & STRAT4
```

**In Kafka specifically:**

```
Kafka Producer Backpressure:
  - buffer.memory: total bytes the producer can buffer (default 32MB)
  - max.block.ms: how long producer blocks when buffer is full (default 60s)
  - If buffer fills and max.block.ms exceeded → TimeoutException

Kafka Consumer Lag:
  - Monitor: consumer lag = (latest offset) - (consumer offset)
  - Alert when lag > threshold (e.g., > 100,000 messages)
  - Remedy: add more consumers (up to partition count)
```

---

## Delivery Guarantees

One of the most tested message queue concepts in FAANG interviews.

```mermaid
flowchart TD
    subgraph AMO["At-Most-Once\n(Fire and Forget)"]
        AMO1["Producer sends → doesn't wait for ACK"]
        AMO2["Consumer may or may not process"]
        AMO3["Message can be LOST ❌\nNever duplicated ✅"]
        AMO4["Use: metrics, logs where loss is OK"]
    end

    subgraph ALO["At-Least-Once\n(Default for most systems)"]
        ALO1["Producer retries until ACK received"]
        ALO2["Consumer ACKs only after processing"]
        ALO3["Message never lost ✅\nMay be DUPLICATED ⚠️"]
        ALO4["Use: email sending, payments\n(make consumer idempotent!)"]
    end

    subgraph EO["Exactly-Once\n(Hardest to achieve)"]
        EO1["Kafka: enable idempotent producer\n+ transactional API"]
        EO2["Combination of dedup at broker\n+ atomic consumer commit"]
        EO3["Never lost ✅ Never duplicated ✅"]
        EO4["Use: financial transactions\n(very high cost/complexity)"]
    end

    style AMO fill:#fef9c3,stroke:#eab308
    style ALO fill:#dbeafe,stroke:#3b82f6
    style EO fill:#dcfce7,stroke:#22c55e
```

**Making At-Least-Once safe with Idempotency:**

```
Problem: Consumer processes message → crashes before ACK → broker redelivers → duplicate!

Solution: Idempotent Consumer
  - Add a unique message_id to every event
  - Consumer checks: "Have I processed message_id X before?"
    - YES → skip (already done)
    - NO  → process + record message_id in DB/Redis
  - Redis SETNX message_id EX 86400  ← atomic check-and-set
```

---

## Dead Letter Queue (DLQ)

When a message fails repeatedly, it's moved to a DLQ instead of blocking the main queue.

```mermaid
sequenceDiagram
    participant Q as 📨 Main Queue
    participant C as ⚙️ Consumer
    participant DLQ as ☠️ Dead Letter Queue
    participant ALERT as 🔔 Alert System

    Q->>C: Deliver message (attempt 1)
    C-->>Q: ❌ NACK (processing failed)
    Q->>C: Redeliver (attempt 2)
    C-->>Q: ❌ NACK (still failing)
    Q->>C: Redeliver (attempt 3 — max retries)
    C-->>Q: ❌ NACK

    Q->>DLQ: Move to Dead Letter Queue
    DLQ->>ALERT: Trigger alert (PagerDuty, Slack)
    Note over DLQ: Message stored for manual inspection\nor re-processing after bug fix
```

---

## Worked Example: Order Processing System

```mermaid
flowchart TD
    USER(["👤 User"])
    API["Order API\n(returns 200 immediately)"]

    subgraph KAFKA_ARCH["Kafka — order-events Topic"]
        direction LR
        PART_0["Partition 0\n(order_id % 3 = 0)"]
        PART_1["Partition 1\n(order_id % 3 = 1)"]
        PART_2["Partition 2\n(order_id % 3 = 2)"]
    end

    subgraph CONSUMERS["Consumer Groups (independent)"]
        INV["Inventory Service\n(CG: inventory-group)"]
        EMAIL_C["Email Service\n(CG: email-group)"]
        PAYMENT["Payment Service\n(CG: payment-group)"]
        ANALYTICS_C["Analytics Service\n(CG: analytics-group)"]
    end

    DLQ_K["☠️ DLQ Topic\n(order-events-dlq)"]

    USER -->|"POST /orders"| API
    API -->|"Publish OrderPlaced event\nkey=order_id"| KAFKA_ARCH

    KAFKA_ARCH --> INV & EMAIL_C & PAYMENT & ANALYTICS_C

    PAYMENT -->|"Max retries exceeded"| DLQ_K

    style API fill:#10b981,color:#fff,stroke:none
    style DLQ_K fill:#ef4444,color:#fff,stroke:none
```

**Design decisions explained:**

| Decision               | Choice                               | Reason                                                          |
| ---------------------- | ------------------------------------ | --------------------------------------------------------------- |
| **Partition key**      | `order_id`                           | All events for same order → same partition → ordered processing |
| **Partition count**    | 3 (matches consumer count)           | 1 partition per consumer = max parallelism                      |
| **Delivery guarantee** | At-least-once + idempotent consumers | Payment service deduplicates by `event_id`                      |
| **Replication factor** | 3                                    | Survive 2 broker failures                                       |
| **Retention**          | 7 days                               | Allows replaying events for new services                        |
| **DLQ**                | `order-events-dlq` topic             | Failed payment events don't block other orders                  |

---

## Choosing the Right System

```mermaid
flowchart TD
    START(["🤔 Which system?"])

    Q1{"Need massive\nthroughput\n(1M+ msg/sec)?"}
    Q2{"Need complex\nmessage routing\n(exchange types)?"}
    Q3{"Already on AWS\nand want managed?"}
    Q4{"Need fan-out\nto many services?"}

    KAFKA["✅ Apache Kafka\nEvent streaming\nHigh throughput · Replayable"]
    RABBIT["✅ RabbitMQ\nRich routing\nTask queues · RPC"]
    SNS_SQS["✅ AWS SNS + SQS\nManaged · Zero ops\nCloud-native fan-out"]
    SQS_ONLY["✅ AWS SQS\nSimple decoupling\nManaged queue"]

    START --> Q1
    Q1 -- Yes --> KAFKA
    Q1 -- No --> Q2
    Q2 -- Yes --> RABBIT
    Q2 -- No --> Q3
    Q3 -- Yes --> Q4
    Q4 -- Yes --> SNS_SQS
    Q4 -- No --> SQS_ONLY

    style KAFKA fill:#ef4444,color:#fff,stroke:none
    style RABBIT fill:#f59e0b,color:#fff,stroke:none
    style SNS_SQS fill:#0ea5e9,color:#fff,stroke:none
    style SQS_ONLY fill:#10b981,color:#fff,stroke:none
```

---

## Interview Cheat Sheet

### One-Line Summaries

```
Kafka:       Distributed commit log — high throughput, replayable, event streaming
RabbitMQ:    Message broker — rich routing, task queues, lower throughput
SQS:         Managed AWS queue — point-to-point, pull-based, zero ops
SNS:         Managed AWS pub-sub — fan-out broadcast to many subscribers
Decoupling:  Producer doesn't know consumers exist → independent failure & scaling
Backpressure: Consumer slowing down signals producer to slow down → prevent OOM
At-most-once:  May lose messages (metrics, logs)
At-least-once: May duplicate (use idempotent consumer to fix)
Exactly-once:  Kafka transactions (expensive, for financial systems)
DLQ:         Failed messages parked for inspection — never block the main queue
```

### The Interview Phrase

```
"After the user places an order, the Order API publishes an
 OrderPlaced event to a Kafka topic and returns 200 immediately.
 Three independent consumer groups — Inventory, Email, and Payment —
 each consume the event at their own pace. I partition by order_id
 so all events for an order are ordered within a partition. Each
 consumer is idempotent (deduplicates by event_id) to safely handle
 Kafka's at-least-once delivery. Failed events go to a DLQ topic
 after 3 retries so they can be replayed after a bug fix."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                              | 🟢 Green Flag                                                 |
| ---------------------------------------- | ------------------------------------------------------------- |
| Use Kafka for simple task queues         | Use SQS/RabbitMQ for simple queues; Kafka for event streams   |
| Ignore idempotency with at-least-once    | Always discuss idempotent consumer pattern                    |
| No DLQ mentioned                         | Always add DLQ for failed messages                            |
| Forget about consumer lag / backpressure | Monitor lag; auto-scale consumers when lag grows              |
| Use one partition for ordered processing | Partition by entity key (order_id) for parallelism + ordering |
| Treat SNS and SQS as the same thing      | SNS = fan-out pub-sub; SQS = point-to-point queue             |

> [!IMPORTANT]
> Always mention **idempotency** when discussing at-least-once delivery. Say: _"Since Kafka delivers at-least-once, my consumer deduplicates by checking if `event_id` has been processed before writing to Redis with a 24h TTL."_

> [!TIP]
> Mentioning **consumer lag monitoring** (e.g., via CloudWatch or Kafka's consumer group `lag` metric) and auto-scaling consumers when lag exceeds a threshold is a strong senior signal.
