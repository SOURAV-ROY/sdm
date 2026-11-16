---
title: Load Balancing Algorithms
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/CODING-STANDARDS
  - foundations/design-patterns
---

# ⚖️ Load Balancing Algorithms

<DifficultyBadge level="beginner" />

Load balancing is the process of distributing network traffic across multiple servers. This ensures no single server bears too much load, which improves responsiveness and availability.

<ClientOnly>
  <LoadBalancer />
</ClientOnly>

---

## 1. Round Robin

**Concept:** The simplest algorithm. It passes each new request to the next server in a fixed, rotating list.

### 🔄 How it Works

1. Request 1 → Server A
2. Request 2 → Server B
3. Request 3 → Server C
4. Request 4 → Server A (Repeat)

### 📊 Diagram: Round Robin Flow

```mermaid
sequenceDiagram
    participant Client
    participant LB as Load Balancer
    participant S1 as Server 1
    participant S2 as Server 2
    participant S3 as Server 3

    Client->>LB: Request 1
    LB->>S1: Forward to S1
    Client->>LB: Request 2
    LB->>S2: Forward to S2
    Client->>LB: Request 3
    LB->>S3: Forward to S3
    Client->>LB: Request 4
    LB->>S1: Forward to S1 (loop)
```

### 💻 Code Example: Round Robin

```javascript
class RoundRobinLB {
  constructor(servers) {
    this.servers = servers;
    this.index = 0;
  }

  getNextServer() {
    const server = this.servers[this.index];
    this.index = (this.index + 1) % this.servers.length;
    return server;
  }
}

const lb = new RoundRobinLB(["App-Server-1", "App-Server-2", "App-Server-3"]);
console.log(lb.getNextServer()); // App-Server-1
console.log(lb.getNextServer()); // App-Server-2
```

---

## 2. Least Connections

**Concept:** Directs traffic to the server with the fewest active connections. This is superior when requests take varying amounts of time to process.

### 📉 Why Use Least Connections?

If Server A is handling a heavy database query (long-lived connection) and Server B just finished a quick request, Round Robin would still send the next request to A. Least Connections intelligently sends it to B.

### 📊 Diagram: Least Connections Logic

```mermaid
graph TD
    U[User Request] --> LB{Load Balancer}
    LB -->|Has 10 connections| S1[Server 1]
    LB -->|Has 2 connections| S2[Server 2]
    LB -->|Has 5 connections| S3[Server 3]

    style S2 fill:#4CAF50,stroke:#333,stroke-width:4px
    linkStyle 1 stroke:#4CAF50,stroke-width:4px
```

### 💻 Code Example: Least Connections

```javascript
class LeastConnectionsLB {
  constructor(servers) {
    // Array of objects tracking active connections
    this.servers = servers.map((name) => ({ name, activeConnections: 0 }));
  }

  getNextServer() {
    // Find server with minimal connections
    const bestServer = this.servers.reduce((prev, curr) =>
      prev.activeConnections < curr.activeConnections ? prev : curr
    );

    bestServer.activeConnections++; // Simulate connection start
    return bestServer;
  }

  releaseServer(serverName) {
    const server = this.servers.find((s) => s.name === serverName);
    if (server && server.activeConnections > 0) {
      server.activeConnections--;
    }
  }
}

const lb = new LeastConnectionsLB(["Svr-1", "Svr-2"]);
const s = lb.getNextServer(); // Returns Svr-1
console.log(`Routing to ${s.name} (Active: ${s.activeConnections})`);
```

---

## 3. IP Hashing

**Concept:** Uses a hash function to map a client's IP address to a specific server. This ensures that a particular user always hits the same server (_Session Affinity_).

### 🔐 Use Case: Sticky Sessions

Useful when you store session data locally on a server (though modern designs prefer external caches like Redis).

### 📊 Diagram: IP Mapping

```mermaid
graph LR
    IP1[User IP: 192.168.1.1] -->|Hash % 3| LB
    IP2[User IP: 205.12.4.99] -->|Hash % 3| LB
    IP3[User IP: 8.8.8.8] -->|Hash % 3| LB

    LB --> S1[Server 1]
    LB --> S2[Server 2]
    LB --> S3[Server 3]

    subgraph Logic
    LB -.-> |Maps to| S1
    end
```

### 💻 Code Example: IP Hashing

```javascript
class IPHashLB {
  constructor(servers) {
    this.servers = servers;
  }

  // Simple numeric hash for demonstration
  hash(ip) {
    return ip.split(".").reduce((acc, part) => acc + parseInt(part), 0);
  }

  getNextServer(clientIP) {
    const hashValue = this.hash(clientIP);
    const index = hashValue % this.servers.length;
    return this.servers[index];
  }
}

const lb = new IPHashLB(["Primary", "Secondary", "Tertiary"]);
console.log(lb.getNextServer("192.168.1.1")); // Consistent mapping
console.log(lb.getNextServer("192.168.1.1")); // Always same server
```

---

## 📈 Architecture Overview

A load balancer is often the entry point (Reverse Proxy) for your infrastructure.

```mermaid
graph TD
    Users((Users)) -->|Public Internet| LB[Load Balancer]
    subgraph Private Network
        LB --> W1[Web Server 1]
        LB --> W2[Web Server 2]
        LB --> W3[Web Server 3]
        W1 --> DB[(Shared Database)]
        W2 --> DB
        W3 --> DB
    end
```

---

## ⚖️ Comparison Table

| Algorithm       | Complexity | Best For                        | Downsides                       |
| :-------------- | :--------- | :------------------------------ | :------------------------------ |
| **Round Robin** | Very Low   | Equal server specs, short tasks | Ignores server load             |
| **Least Conn**  | Medium     | Long-lived connections          | Overhead of tracking state      |
| **IP Hashing**  | Low        | Session persistence             | Can lead to uneven distribution |
