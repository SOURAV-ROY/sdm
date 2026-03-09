# 📨 Level 5 — Messaging & Event-Driven Architecture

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

## ✅ Checklist Before Moving On

- [ ] I can explain why async messaging is better than synchronous calls
- [ ] I understand Kafka partitions and consumer groups
- [ ] I know the Saga pattern for distributed transactions
- [ ] I can choose between queue types for different use cases

---

➡️ **Next:** [Level 6 — Microservices](../06-microservices/README.md)
