---
title: Network Protocols
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Network Protocols — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: High** — Every system design involves choosing the right protocol. Know _when_ and _why_ to use each one.

Network protocols define the rules for how data travels between clients and servers. In a FAANG interview, you're not expected to implement them — you're expected to **choose the right one for the job and justify why**.

---

## The Protocol Landscape

```mermaid
flowchart TD
    subgraph TRANSPORT["🔌 Transport Layer (OSI Layer 4)"]
        TCP["TCP\nTransmission Control Protocol\n✅ Reliable · Ordered · Connection-based"]
        UDP["UDP\nUser Datagram Protocol\n⚡ Fast · Unreliable · Connectionless"]
    end

    subgraph APPLICATION["🌐 Application Layer (OSI Layer 7)"]
        HTTP["HTTP / HTTPS\nRequest-Response\nStateless · Text-based"]
        WS["WebSockets\nFull-Duplex\nPersistent Connection"]
        GRPC["gRPC\nRPC Framework\nBinary (Protobuf) · HTTP/2"]
    end

    TCP -->|"Built on TCP"| HTTP
    TCP -->|"Built on TCP"| WS
    TCP -->|"Built on TCP"| GRPC
    UDP -->|"DNS, Video Streaming\nOnline Gaming, VoIP"| UDP

    style TCP fill:#0ea5e9,color:#fff,stroke:none
    style UDP fill:#f59e0b,color:#fff,stroke:none
    style HTTP fill:#6366f1,color:#fff,stroke:none
    style WS fill:#10b981,color:#fff,stroke:none
    style GRPC fill:#ef4444,color:#fff,stroke:none
```

---

## Protocol 1 — HTTP / HTTPS

### What It Is

HTTP (HyperText Transfer Protocol) is the foundation of web communication. It follows a **request-response** model: the client sends a request, the server sends back a response, and the connection is (typically) closed.

**HTTPS = HTTP + TLS encryption** (everything encrypted in transit).

### How It Works

```mermaid
sequenceDiagram
    participant C as 🖥️ Client (Browser)
    participant S as 🖧 Server

    Note over C,S: HTTP/1.1 — One request per connection
    C->>S: TCP Handshake (SYN → SYN-ACK → ACK)
    C->>S: GET /api/users HTTP/1.1\nHost: api.example.com
    S-->>C: HTTP/200 OK\nContent-Type: application/json\n[{ "id": 1, "name": "Alice" }]
    Note over C,S: Connection closed (or kept alive briefly)

    Note over C,S: HTTP/2 — Multiplexed streams on one connection
    C->>S: Stream 1: GET /api/users
    C->>S: Stream 3: GET /api/posts (parallel, same TCP conn)
    S-->>C: Stream 1 response
    S-->>C: Stream 3 response (out of order OK)
```

### HTTP vs HTTPS — The TLS Handshake

```mermaid
sequenceDiagram
    participant C as 🖥️ Client
    participant S as 🖧 Server

    Note over C,S: HTTPS = HTTP over TLS
    C->>S: ClientHello (TLS version, cipher suites)
    S-->>C: ServerHello + Certificate (public key)
    C->>C: Verify certificate against CA
    C->>S: Pre-master secret (encrypted with server's public key)
    S->>S: Decrypt pre-master secret → derive session key
    C->>S: Finished (encrypted with session key)
    S-->>C: Finished (encrypted with session key)
    Note over C,S: ✅ Encrypted channel established
    C->>S: GET /api/data (encrypted)
    S-->>C: 200 OK + data (encrypted)
```

### HTTP Versions at a Glance

| Version      | Connection       | Multiplexing     | Header Compression | Use Case         |
| ------------ | ---------------- | ---------------- | ------------------ | ---------------- |
| **HTTP/1.0** | New per request  | ❌ No            | ❌ No              | Legacy only      |
| **HTTP/1.1** | Keep-Alive       | ❌ Sequential    | ❌ No              | Still common     |
| **HTTP/2**   | Single TCP       | ✅ Yes (streams) | ✅ HPACK           | Modern REST APIs |
| **HTTP/3**   | QUIC (UDP-based) | ✅ Yes           | ✅ QPACK           | Low-latency apps |

### When to Use HTTP/HTTPS in System Design

- ✅ Public-facing REST APIs (`GET /products`, `POST /orders`)
- ✅ Browser-to-server communication (always HTTPS)
- ✅ Webhooks and callbacks between services
- ✅ Any stateless request-response interaction
- ❌ Not suitable for real-time bidirectional communication
- ❌ Not optimal for high-frequency small messages (use WebSockets or gRPC)

---

## Protocol 2 — TCP vs UDP

### Core Difference

```mermaid
flowchart LR
    subgraph TCP_FLOW["TCP — Reliable Delivery"]
        direction TB
        T1["Sender:\nSEQ=1 DATA: Hello"]
        T2["Receiver:\nACK=2 (got it, send next)"]
        T3["Sender:\nSEQ=2 DATA: World"]
        T4["Packet lost!"]
        T5["Receiver:\nACK=2 timeout → resend"]
        T6["Sender:\nRetransmit SEQ=2"]
        T1 --> T2 --> T3 --> T4 --> T5 --> T6
    end

    subgraph UDP_FLOW["UDP — Fire and Forget"]
        direction TB
        U1["Sender:\nPacket 1: frame data"]
        U2["Sender:\nPacket 2: frame data"]
        U3["Sender:\nPacket 3: frame data (LOST)"]
        U4["Sender:\nPacket 4: frame data"]
        U5["Receiver:\nGot 1, 2, 4\n(3 was lost — skip it, keep playing)"]
        U1 --> U2 --> U3 --> U4 --> U5
    end

    style TCP_FLOW fill:#dbeafe,stroke:#3b82f6
    style UDP_FLOW fill:#fef9c3,stroke:#eab308
```

### TCP vs UDP Comparison

| Property           | TCP                                   | UDP                               |
| ------------------ | ------------------------------------- | --------------------------------- |
| **Connection**     | Connection-oriented (3-way handshake) | Connectionless                    |
| **Reliability**    | ✅ Guaranteed delivery                | ❌ Best-effort only               |
| **Ordering**       | ✅ Packets delivered in order         | ❌ May arrive out of order        |
| **Error checking** | ✅ Built-in (retransmit on loss)      | ⚠️ Checksum only (no retransmit)  |
| **Speed**          | Slower (overhead for reliability)     | ✅ Faster (no handshake, no ACKs) |
| **Flow control**   | ✅ Yes                                | ❌ No                             |
| **Header size**    | 20 bytes                              | 8 bytes                           |

### Real-World Use Cases

```mermaid
flowchart TD
    subgraph TCP_USE["TCP Use Cases\n(Reliability required)"]
        direction LR
        TC1["🌐 Web Browsing\n(HTTP/HTTPS)"]
        TC2["📧 Email\n(SMTP, IMAP)"]
        TC3["💾 File Transfer\n(FTP, SFTP)"]
        TC4["💬 Chat Messages\n(WhatsApp, Slack)"]
        TC5["🏦 Banking Transactions\n(every byte matters)"]
    end

    subgraph UDP_USE["UDP Use Cases\n(Speed > Reliability)"]
        direction LR
        UC1["🎮 Online Gaming\n(position updates)"]
        UC2["📹 Video Calls\n(Zoom, FaceTime)"]
        UC3["📡 DNS Lookups\n(fast, single packet)"]
        UC4["📺 Live Streaming\n(Netflix live, Twitch)"]
        UC5["📍 IoT Sensors\n(telemetry data)"]
    end

    style TCP_USE fill:#dbeafe,stroke:#3b82f6
    style UDP_USE fill:#fef9c3,stroke:#eab308
```

### Interview Trade-off: TCP vs UDP for Video Streaming

> **Question:** _"Should Netflix use TCP or UDP for video streaming?"_

```
TCP approach:
  + Every packet guaranteed → no corruption
  - If a packet is lost, playback stalls waiting for retransmission
  - Head-of-line blocking: packet 500 holds up packets 501-600
  - Adds ~100-200ms latency on packet loss events

UDP + Application-level Recovery:
  + No stall on packet loss — player interpolates missing frames
  + Player can request only critical missing segments (adaptive)
  + Much lower latency tail (no retransmit wait)
  - Requires custom error correction logic (FEC - Forward Error Correction)

Netflix answer: Adaptive Bitrate (ABR) over HTTP/TCP for VOD
              but UDP (QUIC/WebRTC) for live & interactive use cases
```

---

## Protocol 3 — WebSockets

### What It Is

WebSockets provide a **persistent, full-duplex** communication channel over a single TCP connection. Unlike HTTP where the client must always initiate, with WebSockets **either side can send a message at any time**.

### The Handshake & Upgrade

```mermaid
sequenceDiagram
    participant C as 🖥️ Client
    participant S as 🖧 Server

    Note over C,S: Phase 1 — HTTP Upgrade Handshake
    C->>S: GET /chat HTTP/1.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==

    S-->>C: HTTP/101 Switching Protocols\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=

    Note over C,S: Phase 2 — Persistent Bidirectional Channel
    C->>S: {"type":"message","text":"Hello!"} 📤
    S-->>C: {"type":"message","text":"Hi back!"} 📥
    S-->>C: {"type":"notification","text":"Alice joined"} 📥
    C->>S: {"type":"typing","status":true} 📤
    S-->>C: {"type":"message","text":"How are you?"} 📥

    Note over C,S: Connection stays open until explicitly closed
    C->>S: Close frame (code 1000)
    S-->>C: Close frame (acknowledgement)
```

### HTTP Polling vs WebSockets

```mermaid
flowchart LR
    subgraph POLLING["❌ HTTP Long Polling\n(Before WebSockets)"]
        direction TB
        P1["Client: GET /messages?since=123"]
        P2["Server: Wait... wait... wait..."]
        P3["Server: 200 OK [new messages]"]
        P4["Client: GET /messages?since=456\n(immediately again)"]
        P5["Wasted connections,\nhigh latency, server overhead"]
        P1 --> P2 --> P3 --> P4 --> P5
    end

    subgraph WS["✅ WebSockets\n(Real-time, Efficient)"]
        direction TB
        W1["Client: WS Handshake (once)"]
        W2["Server → Client: push message instantly"]
        W3["Client → Server: send message instantly"]
        W4["Server → Client: push another message"]
        W5["One connection, zero polling overhead"]
        W1 --> W2 --> W3 --> W4 --> W5
    end

    style POLLING fill:#fee2e2,stroke:#ef4444
    style WS fill:#dcfce7,stroke:#22c55e
```

### WebSocket Use Cases

| System                                  | Why WebSockets                                    |
| --------------------------------------- | ------------------------------------------------- |
| **Chat (WhatsApp, Slack)**              | Messages pushed instantly both ways               |
| **Live Sports Scores**                  | Server pushes score updates without client asking |
| **Collaborative Editing (Google Docs)** | Every keystroke synced in real-time               |
| **Trading Dashboards**                  | Price ticks pushed every millisecond              |
| **Online Multiplayer Games**            | Player positions and events synced continuously   |
| **Live Notifications**                  | Server pushes alerts the moment they happen       |

### When NOT to Use WebSockets

- ❌ Standard request-response APIs (use HTTP REST)
- ❌ One-way server push only (use **Server-Sent Events (SSE)** — simpler)
- ❌ Microservice-to-microservice communication (use gRPC or message queues)
- ❌ When connection state is a problem (WebSockets are stateful — hard to load-balance)

---

## Protocol 4 — gRPC

### What It Is

gRPC (Google Remote Procedure Call) is a high-performance RPC framework that:

1. Uses **Protocol Buffers (Protobuf)** as the message format (binary, ~5-10× smaller than JSON)
2. Runs over **HTTP/2** (multiplexed, header compression, bidirectional streaming)
3. Generates **strongly-typed client/server code** from a `.proto` schema file

### gRPC vs REST Comparison

```mermaid
flowchart TD
    subgraph REST["REST over HTTP/JSON"]
        direction TB
        RA["Client sends:\nPOST /users\nContent-Type: application/json\n{\n  #quot;name#quot;: #quot;Alice#quot;,\n  #quot;email#quot;: #quot;alice@example.com#quot;,\n  #quot;age#quot;: 30\n}\n= 72 bytes (text)"]
        RB["Server responds:\n200 OK\n{\n  #quot;id#quot;: 1,\n  #quot;name#quot;: #quot;Alice#quot;,\n  #quot;status#quot;: #quot;created#quot;\n}\n= 48 bytes (text)"]
        RA --> RB
    end

    subgraph GRPC["gRPC over Protobuf"]
        direction TB
        GA["Client sends:\nBinary encoded proto message\n= ~12 bytes (binary)"]
        GB["Server responds:\nBinary encoded proto response\n= ~8 bytes (binary)"]
        GA --> GB
    end

    style REST fill:#fef9c3,stroke:#eab308
    style GRPC fill:#dcfce7,stroke:#22c55e
```

### The Protobuf Schema (`.proto` file)

```protobuf
// user.proto — the contract both client and server share

syntax = "proto3";

service UserService {
  rpc CreateUser (CreateUserRequest) returns (CreateUserResponse);
  rpc GetUser    (GetUserRequest)    returns (User);
  rpc StreamUsers (GetUsersRequest) returns (stream User);  // server streaming
}

message CreateUserRequest {
  string name  = 1;
  string email = 2;
  int32  age   = 3;
}

message CreateUserResponse {
  int64  id     = 1;
  string status = 2;
}

message User {
  int64  id    = 1;
  string name  = 2;
  string email = 3;
}
```

### gRPC Streaming Modes

```mermaid
flowchart LR
    subgraph UNARY["Unary RPC\n(1 request → 1 response)"]
        C1["Client"] -->|"CreateUser(req)"| S1["Server"]
        S1 -->|"CreateUserResponse"| C1
    end

    subgraph SERVER_STREAM["Server Streaming\n(1 request → N responses)"]
        C2["Client"] -->|"StreamUsers(filter)"| S2["Server"]
        S2 -->|"User 1"| C2
        S2 -->|"User 2"| C2
        S2 -->|"User N..."| C2
    end

    subgraph CLIENT_STREAM["Client Streaming\n(N requests → 1 response)"]
        C3["Client"] -->|"Upload chunk 1"| S3["Server"]
        C3 -->|"Upload chunk 2"| S3
        C3 -->|"Upload chunk N"| S3
        S3 -->|"UploadComplete"| C3
    end

    subgraph BIDI["Bidirectional Streaming\n(N requests ↔ N responses)"]
        C4["Client"] -->|"Chat message"| S4["Server"]
        S4 -->|"Chat reply"| C4
        C4 -->|"Another message"| S4
        S4 -->|"Notification"| C4
    end

    style UNARY fill:#dbeafe,stroke:#3b82f6
    style SERVER_STREAM fill:#d1fae5,stroke:#10b981
    style CLIENT_STREAM fill:#fce7f3,stroke:#ec4899
    style BIDI fill:#fef9c3,stroke:#eab308
```

### gRPC vs REST — When to Use Which

| Scenario                   | Use REST                             | Use gRPC                                      |
| -------------------------- | ------------------------------------ | --------------------------------------------- |
| **Public-facing API**      | ✅ (browsers, mobile, third parties) | ❌ (browsers don't support natively)          |
| **Internal microservices** | Acceptable                           | ✅ (faster, typed, streaming)                 |
| **Polyglot services**      | Any language                         | ✅ (auto-generated clients for 10+ languages) |
| **Streaming data**         | ❌ (polling or WebSockets)           | ✅ (built-in streaming)                       |
| **Payload size matters**   | ❌ JSON is verbose                   | ✅ Protobuf is ~5-10× smaller                 |
| **Human readability**      | ✅ (JSON is debuggable)              | ❌ (binary, need tooling)                     |
| **Contract-first design**  | ❌ (OpenAPI optional)                | ✅ (proto files enforce schema)               |

---

## Choosing the Right Protocol — Decision Tree

```mermaid
flowchart TD
    START(["🤔 Which protocol\nshould I use?"])

    Q1{"Is this a\npublic-facing API\n(browser/mobile)?"}
    Q2{"Does the client\nneed real-time\npush from server?"}
    Q3{"Is it internal\nservice-to-service?"}
    Q4{"Is latency &\nbandwidth critical?"}
    Q5{"Is it one-way\nserver push only?"}

    HTTP["✅ HTTP/REST\n(HTTPS for production)\nSimple, cacheable,\nuniversally supported"]
    WS["✅ WebSockets\nBidirectional real-time\n(chat, games, live data)"]
    SSE["✅ Server-Sent Events\nOne-way push\n(notifications, dashboards)"]
    GRPC["✅ gRPC\nHigh-performance\nmicroservice RPC"]
    UDP_ANS["✅ UDP\nLoss-tolerant real-time\n(video calls, gaming)"]

    START --> Q1
    Q1 -- Yes --> Q2
    Q1 -- No --> Q3
    Q2 -- Yes --> Q5
    Q2 -- No --> HTTP
    Q5 -- Yes --> SSE
    Q5 -- No --> WS
    Q3 -- Yes --> Q4
    Q3 -- No --> HTTP
    Q4 -- Yes --> GRPC
    Q4 -- No --> HTTP

    style HTTP fill:#6366f1,color:#fff,stroke:none
    style WS fill:#10b981,color:#fff,stroke:none
    style SSE fill:#14b8a6,color:#fff,stroke:none
    style GRPC fill:#ef4444,color:#fff,stroke:none
    style UDP_ANS fill:#f59e0b,color:#fff,stroke:none
```

---

## Real-World Architecture: Mixed Protocols

Most large systems use **multiple protocols** simultaneously. Here's how they coexist:

```mermaid
flowchart TD
    MOBILE(["📱 Mobile App"])
    BROWSER(["🖥️ Web Browser"])
    PARTNER(["🏢 Partner Service"])

    subgraph EDGE["Edge / API Gateway"]
        GW["API Gateway\n(Kong / AWS API GW)"]
    end

    subgraph SERVICES["Internal Microservices"]
        AUTH["Auth Service"]
        USER["User Service"]
        NOTIF["Notification Service"]
        STREAM["Streaming Service"]
        CHAT["Chat Service"]
    end

    MOBILE -->|"HTTPS REST\n(JSON)"| GW
    BROWSER -->|"HTTPS REST\n(JSON) + WebSocket\n(real-time)"| GW
    PARTNER -->|"HTTPS REST\n(OAuth2)"| GW

    GW -->|"gRPC\n(Protobuf)"| AUTH
    GW -->|"gRPC\n(Protobuf)"| USER
    GW -->|"WebSocket"| CHAT
    GW -->|"gRPC streaming"| STREAM

    AUTH -->|"gRPC"| USER
    USER -->|"gRPC"| NOTIF
    NOTIF -->|"SSE (push to browser)"| BROWSER

    style MOBILE fill:#6366f1,color:#fff,stroke:none
    style BROWSER fill:#6366f1,color:#fff,stroke:none
    style PARTNER fill:#6366f1,color:#fff,stroke:none
    style GW fill:#0ea5e9,color:#fff,stroke:none
```

---

## Interview Cheat Sheet

### Quick Comparison Table

| Protocol      | Transport    | Connection       | Direction       | Format            | Best For                  |
| ------------- | ------------ | ---------------- | --------------- | ----------------- | ------------------------- |
| **HTTP/1.1**  | TCP          | Per-request      | Client → Server | Text (JSON/XML)   | Standard web APIs         |
| **HTTP/2**    | TCP          | Multiplexed      | Client → Server | Text + Binary     | Modern REST, gRPC         |
| **HTTPS**     | TCP + TLS    | Same as HTTP     | Client → Server | Encrypted         | Any production API        |
| **WebSocket** | TCP          | Persistent       | Bidirectional   | Text or Binary    | Real-time chat, games     |
| **gRPC**      | TCP (HTTP/2) | Multiplexed      | Bidirectional   | Binary (Protobuf) | Microservice RPC          |
| **TCP**       | —            | Connection-based | Bidirectional   | Any               | Reliable data transfer    |
| **UDP**       | —            | Connectionless   | Bidirectional   | Any               | Latency-sensitive streams |

### The Three Interview Phrases

```
ON HTTP vs WebSocket:
"For real-time bidirectional communication like a chat system,
 HTTP polling wastes bandwidth and adds latency. I'd use WebSockets
 to maintain a persistent connection so the server can push messages
 instantly without the client polling."

ON REST vs gRPC:
"For internal microservice communication, I'd choose gRPC over REST
 because Protobuf payloads are 5-10x smaller than JSON, HTTP/2
 multiplexing eliminates head-of-line blocking, and auto-generated
 typed clients reduce integration errors between services."

ON TCP vs UDP:
"For a video calling app like Zoom, I'd use UDP. A dropped video
 frame is better than freezing the call waiting for a TCP retransmit.
 The application layer handles jitter and packet loss through
 interpolation — latency matters more than perfect delivery."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                             | 🟢 Green Flag                                                 |
| --------------------------------------- | ------------------------------------------------------------- |
| Use WebSockets for all APIs             | WebSockets only for bidirectional real-time needs             |
| Use REST for all microservices          | gRPC for internal services, REST for public APIs              |
| "HTTP is just TCP"                      | Know the distinction between transport and application layers |
| Forget HTTPS in production              | Always specify TLS for any user-facing endpoint               |
| Ignore HTTP/2 multiplexing              | Know that HTTP/2 solves head-of-line blocking over HTTP/1.1   |
| Say "UDP is unreliable so never use it" | Know exactly which systems benefit from UDP's speed           |

> [!TIP]
> In an interview, always connect the protocol choice to your non-functional requirements. _"We need sub-100ms latency and can tolerate frame drops → UDP. We need reliable delivery for financial transactions → TCP/HTTP."_

> [!IMPORTANT]
> HTTPS is **not optional** in any production system you design. Default to it. If you specify `HTTP` without `HTTPS` in an interview, call it out and say it's for simplicity — not for production.
