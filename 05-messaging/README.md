# 📨 Level 5 — Messaging & Event-Driven Architecture

<DifficultyBadge level="intermediate" />

> Decouple your services and handle scale with async messaging.

---

## 5.1 Why Messaging Queues?

Messaging queues allow services to communicate asynchronously, improving reliability and performance.

### Visualizing Asynchronous Decoupling

```mermaid
graph LR
    subgraph Sync [Synchronous - High Coupling]
    O1[Order Svc] -->|Direct Call| E1[Email Svc]
    O1 -->|Direct Call| I1[Inventory Svc]
    end

    subgraph Async [Asynchronous - Low Coupling]
    O2[Order Svc] --> Q[Message Queue]
    Q --> E2[Email Svc]
    Q --> I2[Inventory Svc]
    end
```

---

## 5.2 MQ vs Pub/Sub vs Streaming

| Pattern             | Description                           | Example Tools |
| ------------------- | ------------------------------------- | ------------- |
| **Message Queue**   | One-to-one; message consumed once     | RabbitMQ, SQS |
| **Pub/Sub**         | One-to-many; broadcast to subscribers | Redis, SNS    |
| **Event Streaming** | Retained logs; high throughput        | Apache Kafka  |

### 💻 JS Example: Simplified Pub/Sub Pattern

Using the native Node.js `EventEmitter` to demonstrate subscriber logic.

```javascript
const EventEmitter = require("events");
const orderTracker = new EventEmitter();

// Subscriber 1: Email Notification
orderTracker.on("order_created", (data) => {
  console.log(`Sending email for order ${data.id}...`);
});

// Subscriber 2: Inventory Sync
orderTracker.on("order_created", (data) => {
  console.log(`Syncing inventory for items ${data.items.join(", ")}...`);
});

// Publisher
orderTracker.emit("order_created", { id: 123, items: ["Laptop", "Mouse"] });
```

---

## 5.3 Apache Kafka Deep Dive

Kafka is the backbone of high-performance event streaming.

### Kafka Architecture: Topics & Partitions

```mermaid
graph TD
    subgraph Topic ["Topic: User-Actions"]
    P0[Partition 0]
    P1[Partition 1]
    P2[Partition 2]
    end

    Prod[Producer] --> Topic
    Topic --> CG[Consumer Group]
    CG --> C1[Consumer 1]
    CG --> C2[Consumer 2]
```

---

## 5.4 Event-Driven Patterns

### The Saga Pattern (Choreography)

Used to handle distributed transactions across multiple microservices.

```mermaid
sequenceDiagram
    participant Order
    participant Payment
    participant Inventory

    Order->>Payment: Handle Payment
    alt Success
        Payment-->>Order: Payment Success
        Order->>Inventory: Reserve Items
        Inventory-->>Order: Success (Finish)
    else Failure
        Payment-->>Order: Payment Failed
        Order->>Order: Mark Failed & Alert
    end
```

### 💻 JS Example: Conceptual Worker (Producer)

```javascript
// Generic producer logic (e.g., amqplib / RabbitMQ)
async function publishOrder(orderData) {
  const connection = await amqp.connect("amqp://localhost");
  const channel = await connection.createChannel();
  const queue = "orders";

  await channel.assertQueue(queue);
  channel.sendToQueue(queue, Buffer.from(JSON.stringify(orderData)));

  console.log(" [x] Sent order to queue");
}
```

---

## 5.5 🔥 Kafka vs RabbitMQ — Full System Design Comparison

> **The most common interview & architecture decision: which message broker should you use?**
> This section gives you a complete, honest comparison with real-world guidance.

---

### 🏛️ Architectural Philosophy

The two tools were built with fundamentally different goals in mind:

| Dimension             | Apache Kafka                                 | RabbitMQ                                          |
| --------------------- | -------------------------------------------- | ------------------------------------------------- |
| **Core Model**        | Distributed **Event Log** (append-only)      | Traditional **Message Broker** (push / route)     |
| **Message Retention** | Retained on disk for a configurable period   | Deleted after successful acknowledgement          |
| **Who Pulls?**        | **Consumers pull** at their own pace         | **Broker pushes** messages to consumers           |
| **Primary Use Case**  | Event streaming, audit log, data pipeline    | Task queues, RPC, workflow routing                |
| **Born From**         | LinkedIn (2011) — built for high-volume logs | Pivotal / VMware — built for enterprise messaging |

---

### 🗺️ Architecture Diagrams

#### Kafka Architecture

```mermaid
graph TD
    subgraph Producers
        P1[Service A]
        P2[Service B]
    end

    subgraph Kafka Cluster
        direction TB
        B1[Broker 1\nLeader P0]
        B2[Broker 2\nLeader P1]
        B3[Broker 3\nLeader P2]
        ZK[ZooKeeper / KRaft\nCluster Coordinator]
    end

    subgraph Topic ["Topic: orders  (3 partitions, RF=2)"]
        P0["Partition 0\noffset 0→N"]
        P1T["Partition 1\noffset 0→N"]
        P2T["Partition 2\noffset 0→N"]
    end

    subgraph "Consumer Group A (Analytics)"
        CA1[Consumer 1\nreads P0]
        CA2[Consumer 2\nreads P1]
        CA3[Consumer 3\nreads P2]
    end

    subgraph "Consumer Group B (Notifications)"
        CB1[Consumer 1\nreads ALL]
    end

    Producers --> B1 & B2 & B3
    B1 & B2 & B3 --> Topic
    Topic --> CA1 & CA2 & CA3
    Topic --> CB1
```

> **Key insight:** Multiple independent consumer groups can **replay the same events** at different speeds. Kafka is like a TV broadcast — you can rewind.

---

#### RabbitMQ Architecture

```mermaid
graph TD
    subgraph Producers
        PA[Service A]
        PB[Service B]
    end

    subgraph "RabbitMQ Broker"
        direction TB
        EX_D["Direct Exchange\nrouting_key = 'email'"]
        EX_T["Topic Exchange\nrouting_key = 'order.*'"]
        EX_F["Fanout Exchange\n(broadcasts to all)"]
        Q1["Queue: email-queue\n💾 durable"]
        Q2["Queue: sms-queue\n💾 durable"]
        Q3["Queue: audit-queue\n💾 durable"]
        DLQ["Dead Letter Queue\n(failed messages)"]
    end

    subgraph Consumers
        C1["Email Worker\n(ack/nack)"]
        C2["SMS Worker\n(ack/nack)"]
        C3["Audit Worker"]
    end

    PA -->|publish| EX_D
    PB -->|publish| EX_T
    EX_D -->|binding key: email| Q1
    EX_T -->|pattern: order.*| Q2
    EX_F --> Q3
    Q1 -->|push| C1
    Q2 -->|push| C2
    Q3 -->|push| C3
    Q1 -.->|on failure| DLQ
    Q2 -.->|on failure| DLQ
```

> **Key insight:** RabbitMQ has rich routing via **exchanges**. Messages are **gone** once consumed. It's like a postal service — once delivered, it's delivered.

---

### ⚙️ Deep Feature Comparison

| Feature                    | Apache Kafka                                         | RabbitMQ                                           |
| -------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| **Message Ordering**       | Guaranteed **per partition**                         | Guaranteed **per queue** (strict FIFO)             |
| **Throughput**             | 🚀 Millions of msg/sec (sequential disk I/O)         | ⚡ Tens of thousands of msg/sec                    |
| **Latency**                | Low (ms range), optimised for batch                  | Very low (sub-ms possible), optimised for single   |
| **Delivery Semantics**     | At-least-once (default) / exactly-once (Kafka Tx)    | At-least-once (with ack) / at-most-once            |
| **Message TTL / Priority** | No native priority; TTL via retention policy         | ✅ Native message priority & per-message TTL       |
| **Dead Letter Handling**   | Manual (separate topic)                              | ✅ Native Dead Letter Exchange (DLX)               |
| **Message Replay**         | ✅ Yes — rewind offset, replay entire history        | ❌ No — consumed = gone                            |
| **Consumer Model**         | Pull (consumer controls offset/pace)                 | Push (broker delivers to ready consumer)           |
| **Routing Flexibility**    | Topic-based only (key → partition)                   | ✅ Direct, Topic, Fanout, Headers exchanges        |
| **Protocol**               | Custom binary (Kafka protocol)                       | AMQP 0-9-1, STOMP, MQTT                            |
| **Horizontal Scaling**     | ✅ Partitions = natural parallelism unit             | Cluster + Shovel plugin required                   |
| **Persistence**            | Always persistent (append log)                       | Optional per-queue (durable queues)                |
| **Built-in Stream SQL**    | ✅ Kafka Streams, ksqlDB                             | ❌ Not built-in                                    |
| **Ecosystem**              | Kafka Connect, Schema Registry, Confluent Cloud      | Management UI, Federation, Shovel                  |
| **Ops Complexity**         | High (ZooKeeper/KRaft, partitions, replication)      | Medium (straightforward for small-medium clusters) |
| **Best For**               | Event sourcing, CDC, analytics pipelines, audit logs | Task queues, RPC, complex routing, job scheduling  |

---

### 🔄 Message Flow Internals

#### How Kafka Stores & Delivers Messages

```mermaid
sequenceDiagram
    participant Producer
    participant Kafka Broker
    participant Disk [Segment Log]
    participant ConsumerGroupA
    participant ConsumerGroupB

    Producer->>Kafka Broker: write(event, key)
    Kafka Broker->>Disk [Segment Log]: append to partition offset N
    Note over Disk [Segment Log]: Retained for 7 days (default)

    ConsumerGroupA->>Kafka Broker: fetch(offset=42)
    Kafka Broker-->>ConsumerGroupA: batch of events from offset 42

    ConsumerGroupB->>Kafka Broker: fetch(offset=0)
    Note over ConsumerGroupB: Replaying from beginning!
    Kafka Broker-->>ConsumerGroupB: ALL events from offset 0
```

#### How RabbitMQ Routes & Delivers Messages

```mermaid
sequenceDiagram
    participant Publisher
    participant Exchange
    participant Queue
    participant Consumer

    Publisher->>Exchange: publish(msg, routing_key="order.paid")
    Exchange->>Queue: route via binding pattern "order.*"
    Note over Queue: Message sits in queue (durable)

    Consumer->>Queue: basic.consume (ready)
    Queue-->>Consumer: push message
    Consumer->>Queue: basic.ack (success)
    Note over Queue: Message deleted ✅

    alt Consumer crashes before ack
        Queue->>Queue: redeliver after timeout
        Queue-->>Consumer: push again (at-least-once)
    end
```

---

### 💻 JS Code Examples: Side by Side

#### RabbitMQ — Producer & Consumer (`amqplib`)

```javascript
// === PRODUCER ===
const amqp = require("amqplib");

async function sendOrder(order) {
  const conn = await amqp.connect("amqp://localhost");
  const ch = await conn.createChannel();

  // Exchange: topic type — supports wildcard routing
  await ch.assertExchange("orders_exchange", "topic", { durable: true });

  const routingKey = `order.${order.status}`; // e.g. "order.paid"
  ch.publish(
    "orders_exchange",
    routingKey,
    Buffer.from(JSON.stringify(order)),
    { persistent: true, priority: order.priority ?? 0 }
  );

  console.log(`[RabbitMQ] Published order ${order.id} → key: ${routingKey}`);
  await ch.close();
  await conn.close();
}

// === CONSUMER ===
async function startWorker() {
  const conn = await amqp.connect("amqp://localhost");
  const ch = await conn.createChannel();

  await ch.assertQueue("payment_queue", {
    durable: true,
    deadLetterExchange: "dlx_exchange", // Failed messages go here
  });
  await ch.bindQueue("payment_queue", "orders_exchange", "order.paid");

  ch.prefetch(1); // Process one message at a time

  ch.consume("payment_queue", async (msg) => {
    if (!msg) return;
    const order = JSON.parse(msg.content.toString());
    try {
      await processPayment(order);
      ch.ack(msg); // 👍 Success: remove from queue
    } catch (err) {
      console.error("Payment failed:", err.message);
      ch.nack(msg, false, false); // 👎 Send to Dead Letter Queue
    }
  });
}
```

---

#### Kafka — Producer & Consumer (`kafkajs`)

```javascript
const { Kafka } = require("kafkajs");

const kafka = new Kafka({
  clientId: "order-service",
  brokers: ["kafka1:9092", "kafka2:9092"],
});

// === PRODUCER ===
async function publishOrderEvent(order) {
  const producer = kafka.producer();
  await producer.connect();

  await producer.send({
    topic: "orders",
    messages: [
      {
        key: String(order.userId), // Same key → same partition (ordering!)
        value: JSON.stringify(order),
        headers: { source: "order-service", version: "v2" },
      },
    ],
  });

  console.log(`[Kafka] Produced event for order ${order.id}`);
  await producer.disconnect();
}

// === CONSUMER (Consumer Group) ===
async function startConsumer() {
  const consumer = kafka.consumer({ groupId: "analytics-group" });
  await consumer.connect();
  await consumer.subscribe({ topic: "orders", fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const order = JSON.parse(message.value.toString());
      const offset = message.offset;

      console.log(
        `[Kafka] Partition ${partition} | Offset ${offset} | Order: ${order.id}`
      );

      // Offset is committed automatically after this function resolves
      await recordAnalytics(order);
    },
  });
}

// === REPLAY EXAMPLE: rewind to beginning ===
async function replayAllOrders() {
  const consumer = kafka.consumer({ groupId: "replay-group" });
  await consumer.connect();
  await consumer.subscribe({ topic: "orders", fromBeginning: true }); // 🔁 Replay!

  await consumer.run({
    eachMessage: async ({ message }) => {
      const order = JSON.parse(message.value.toString());
      await rebuildOrderReadModel(order);
    },
  });
}
```

---

### 🧭 When to Choose Which — Decision Tree

```mermaid
flowchart TD
    Start([New messaging requirement]) --> Q1{Do you need\nmessage replay\nor event history?}

    Q1 -->|Yes| KAFKA[✅ Use Kafka]
    Q1 -->|No| Q2{Is throughput\ncritical? > 100k msg/s}

    Q2 -->|Yes| KAFKA
    Q2 -->|No| Q3{Complex routing?\nDirect / Fanout /\nTopic / RPC?}

    Q3 -->|Yes| RABBIT[✅ Use RabbitMQ]
    Q3 -->|No| Q4{Need per-message\npriority or TTL?}

    Q4 -->|Yes| RABBIT
    Q4 -->|No| Q5{Event sourcing\nor CDC / audit log?}

    Q5 -->|Yes| KAFKA
    Q5 -->|No| Q6{Simple job queue\nor task worker?}

    Q6 -->|Yes| RABBIT
    Q6 -->|No| BOTH[🤔 Consider both:\nKafka for events\nRabbitMQ for tasks]
```

---

### 🏗️ Real-World System Design Scenarios

#### Scenario 1: E-Commerce Order System

```mermaid
graph TD
    User -->|POST /order| API[API Gateway]
    API -->|publish event| KT["Kafka Topic: orders"]

    KT -->|Consumer Group: fulfillment| FC[Fulfillment Service]
    KT -->|Consumer Group: analytics| AC[Analytics Service]
    KT -->|Consumer Group: fraud| FR[Fraud Detection]

    FC -->|task: send email| RQ["RabbitMQ: email-queue"]
    FC -->|task: send SMS| RS["RabbitMQ: sms-queue"]

    RQ --> EW[Email Worker]
    RS --> SW[SMS Worker]
```

> **Pattern:** Use **Kafka** for high-volume event streaming across multiple independent consumers. Use **RabbitMQ** for targeted task dispatch (e.g., send _one_ email to _one_ worker).

---

#### Scenario 2: Real-Time Event Streaming Pipeline

```mermaid
graph LR
    subgraph Sources
        APP[Mobile App]
        WEB[Web App]
        IOT[IoT Sensors]
    end

    subgraph Kafka Pipeline
        K1["Topic: raw-events"]
        KS[Kafka Streams\nFilter + Enrich]
        K2["Topic: processed-events"]
    end

    subgraph Sinks
        ES[Elasticsearch\nSearch & Logs]
        DW[Data Warehouse\nRedshift / BigQuery]
        RT[Real-Time Dashboard\nWebSocket]
    end

    APP & WEB & IOT --> K1
    K1 --> KS --> K2
    K2 --> ES & DW & RT
```

> **Pattern:** Kafka is the backbone here — sensors produce millions of events, and multiple downstream systems consume at their own pace without coupling.

---

#### Scenario 3: Microservice Task Queue with RabbitMQ

```mermaid
graph TD
    subgraph API Layer
        A1[Order API]
        A2[Report API]
    end

    subgraph RabbitMQ
        EX[Topic Exchange]
        Q_EMAIL[email-queue\npriority=10]
        Q_PDF[pdf-queue]
        Q_SLOW[slow-queue]
        DLX[Dead Letter Exchange]
        DLQ[Dead Letter Queue]
    end

    subgraph Workers
        W1[Email Worker x3]
        W2[PDF Worker x2]
        W3[Bulk Worker x1]
        ALERT[Alert Service]
    end

    A1 -->|routing_key: email.welcome| EX
    A2 -->|routing_key: report.pdf| EX
    EX --> Q_EMAIL & Q_PDF & Q_SLOW
    Q_EMAIL --> W1
    Q_PDF --> W2
    Q_SLOW --> W3
    Q_EMAIL -.->|failed 3x| DLX --> DLQ --> ALERT
```

> **Pattern:** RabbitMQ's exchange model lets you route the same producer output to completely different queues based on routing keys — ideal for tasks with varying priority and retry behavior.

---

### 📊 Performance Benchmarks (Approximate)

| Metric                      | Kafka                        | RabbitMQ                    |
| --------------------------- | ---------------------------- | --------------------------- |
| **Max Throughput**          | 1–2 million msg/sec / broker | 20k–100k msg/sec / node     |
| **Typical Latency (p99)**   | 5–15 ms                      | 1–5 ms                      |
| **Horizontal Scalability**  | Near-linear (add brokers)    | Moderate (clustering helps) |
| **Message Size Sweet Spot** | Small to medium (< 1 MB)     | Small (< 128 KB optimal)    |
| **Storage**                 | High (logs retained on disk) | Low (ephemeral by default)  |

---

### 🔒 Reliability & Fault Tolerance

#### Kafka Guarantees

- **Replication Factor (RF):** Each partition is replicated across `N` brokers. If a leader fails, a follower is automatically elected.
- **`acks=all`:** Producer waits for ALL in-sync replicas to confirm before returning success — **zero data loss**.
- **Idempotent Producer:** Prevents duplicate messages even on retries (`enable.idempotence=true`).
- **Exactly-once semantics (EOS):** Available with Kafka Transactions for end-to-end guarantees.

#### RabbitMQ Guarantees

- **Durable queues + persistent messages:** Survive broker restarts.
- **Publisher confirms:** Producer gets an ack from the broker when the message is safely persisted.
- **Consumer acknowledgments (ack/nack):** Message stays in queue until explicitly acknowledged. On crash, redelivered automatically.
- **Dead Letter Exchange (DLX):** Failed/expired messages are automatically routed to a DLQ for inspection and retry.
- **Quorum Queues (v3.8+):** Raft-based consensus for high-availability queues — replaces classic mirrored queues.

---

### 🛠️ Operational Considerations

| Concern               | Kafka                                                  | RabbitMQ                                        |
| --------------------- | ------------------------------------------------------ | ----------------------------------------------- |
| **Setup Complexity**  | High — ZooKeeper (or KRaft), partition tuning          | Low–Medium — single binary, great management UI |
| **Monitoring**        | Kafka UI, Confluent Control Center, Prometheus/Grafana | Built-in Management Plugin, Prometheus exporter |
| **Schema Management** | Confluent Schema Registry (Avro/Protobuf)              | Manual / no built-in schema registry            |
| **Managed Cloud**     | Confluent Cloud, AWS MSK, Azure Event Hubs             | AWS AmazonMQ, CloudAMQP, Azure Service Bus      |
| **Learning Curve**    | Steep — offsets, consumer groups, partitions           | Moderate — AMQP concepts are well-documented    |

---

### 🏆 Summary: Quick Reference Card

```
┌────────────────────────────────────────────────────────────┐
│  Choose KAFKA when you need:                               │
│  ✅ Massive throughput (>100k msg/s)                       │
│  ✅ Message replay / event history / audit log             │
│  ✅ Multiple independent consumer groups                   │
│  ✅ Event sourcing / Change Data Capture (CDC)             │
│  ✅ Real-time stream processing (Kafka Streams / ksqlDB)   │
│  ✅ Data pipeline between microservices / data warehouse   │
├────────────────────────────────────────────────────────────┤
│  Choose RABBITMQ when you need:                            │
│  ✅ Simple, reliable task queues                           │
│  ✅ Complex routing (topic, direct, fanout, headers)       │
│  ✅ Per-message TTL or priority                            │
│  ✅ Native Dead Letter Queue support                       │
│  ✅ RPC-style request/reply pattern                        │
│  ✅ Low-latency delivery for individual tasks              │
│  ✅ Simpler ops with a familiar UI                         │
├────────────────────────────────────────────────────────────┤
│  Use BOTH together when:                                   │
│  🔀 Kafka handles event streams between services           │
│  🔀 RabbitMQ handles targeted task dispatch within a svc   │
└────────────────────────────────────────────────────────────┘
```

---

## 5.6 Deep Dives in This Module

| Page                                                   | What it covers                                                                                            |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **[SMPP v3.4 Protocol Reference](./smpp-protocol.md)** | The wire protocol behind every A2P SMS gateway — binds, PDUs, DLRs, encoding, UDH, windowing, error codes |
| **[Dead Letter Queues](./dead-letter-queues.md)**      | Retry classification, poison pills, re-drive, and DLQ alerting                                            |

> 🎯 **Interviewing for a messaging or CPaaS role?** Read the [SMPP reference](./smpp-protocol.md) first, then drill the [Telecom Messaging Interview Prep](../12-interview-prep/telecom-messaging-interview-prep.md).

---

## 5.7 ✅ Checklist Before Moving On

- [ ] I can explain why async messaging is better than synchronous calls
- [ ] I understand Kafka partitions and consumer groups
- [ ] I know the Saga pattern for distributed transactions
- [ ] I can choose between queue types for different use cases
- [ ] I can articulate the key architectural difference between Kafka and RabbitMQ
- [ ] I can draw the internal message flow for both Kafka and RabbitMQ
- [ ] I know when to use Kafka vs RabbitMQ in a real system design interview
- [ ] I understand delivery semantics: at-most-once, at-least-once, exactly-once

---

## 🧠 Knowledge Check

<Quiz quiz-id="05-messaging-kafka-queues" />

---

➡️ **Next:** [Level 6 — Microservices](../06-microservices/README.md)
