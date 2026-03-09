# 💬 System Design: WhatsApp / Chat Application

> Real-time messaging at 2 billion user scale.

---

## Step 1: Requirements

### Functional
- 1:1 messaging
- Group chats (up to 256 members)
- Message delivery receipts (sent ✓, delivered ✓✓, read 🔵✓✓)
- Media sharing (images, video, voice)
- Last seen / online status
- End-to-end encryption

### Non-Functional
- 2 billion users, 100B messages/day
- Delivery latency < 100ms
- High availability 99.99%
- No message loss

---

## Step 2: Core Protocol — WebSocket

```
Why WebSocket over HTTP polling?

HTTP Polling (bad):
  Client asks every 5 seconds: "Any new messages?"
  2B users × 1 req/5sec = 400M req/sec wasted!

WebSocket (good):
  Persistent TCP connection
  Server pushes messages instantly
  2B users × 1 connection = maintained open connections
```

---

## Step 3: High-Level Architecture

```
                          ┌────────────────────────────────┐
Phones ──WebSocket───────►│      Chat Server Pool          │
                          │  (stateful, millions of        │
                          │   connections per server)      │
                          └────────────────┬───────────────┘
                                           │
                      ┌────────────────────┼────────────────────┐
                      │                    │                    │
                      ▼                    ▼                    ▼
             ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
             │  Message     │    │  Presence    │    │  Group       │
             │  Service     │    │  Service     │    │  Service     │
             └──────┬───────┘    └──────┬───────┘    └──────┬───────┘
                    │                   │                    │
                    ▼                   ▼                    ▼
             ┌─────────────────────────────────────────────────┐
             │                  Apache Kafka                   │
             └──────────────────────┬──────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
             ┌──────────┐   ┌──────────┐   ┌──────────────┐
             │ Cassandra │   │  Redis   │   │  Push        │
             │(messages) │   │(presence)│   │  Notification│
             └──────────┘   └──────────┘   │  (APNS/FCM)  │
                                           └──────────────┘
```

---

## Step 4: Message Delivery Flow

```
Alice sends message to Bob:

1. Alice ──WebSocket──► Chat Server A
2. Chat Server A generates message_id (Snowflake ID)
3. Save to Cassandra (persistent storage)
4. Publish to Kafka: "message to Bob"

5a. Bob is ONLINE (WebSocket open to Chat Server B):
    Kafka ──► Chat Server B ──► Bob's WebSocket ──► Delivered!
    Bob's app sends receipt ──► Alice sees ✓✓

5b. Bob is OFFLINE:
    Kafka ──► Push Service ──► APNs/FCM ──► Bob's phone notification
    When Bob comes online: Chat Server fetches unread messages from Cassandra
    Bob's app sends receipts for all received messages
```

---

## Step 5: Message Delivery Receipts

```
Message States:
  ┌─────────┐   ┌─────────┐   ┌──────────┐   ┌──────┐
  │  SENT   │──►│DELIVERED│──►│  READ    │   │FAILED│
  │  (✓)    │   │  (✓✓)   │   │ (🔵✓✓)  │   │      │
  └─────────┘   └─────────┘   └──────────┘   └──────┘

Receipt flow:
  Alice sends ──► Server stores message with status=SENT ──► Alice sees ✓
  Bob receives ──► Bob's app ACKs ──► Server updates to DELIVERED ──► Alice sees ✓✓
  Bob opens chat ──► Bob's app sends READ receipt ──► Alice sees 🔵✓✓
```

---

## Step 6: Group Messages

```
Group has 256 members:
  Alice sends group message
       │
       ▼
  Message Service
       │
  1. Store ONE message in Cassandra
  2. Create receipt records for each of 256 members
  3. Fan-out to 256 members via Kafka
       │
       ├──► Member 1 (online: WebSocket)
       ├──► Member 2 (offline: Push notification)
       ├──► ...
       └──► Member 256

Group delivered ✓✓ = when all 256 have received
Group read 🔵✓✓ = when all 256 have read
```

---

## Step 7: Database Schema

```sql
-- Messages (Cassandra — append-only, high write)
CREATE TABLE messages (
  chat_id     UUID,
  message_id  TIMEUUID,  -- sortable by time
  sender_id   BIGINT,
  content     TEXT,
  media_url   TEXT,
  status      TINYINT,  -- 1=sent, 2=delivered, 3=read
  created_at  TIMESTAMP,
  PRIMARY KEY (chat_id, message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);

-- User presence (Redis — fast TTL-based)
SET presence:{user_id} "online" EX 30  -- Expires in 30s if no heartbeat

-- Push tokens (MySQL)
CREATE TABLE push_tokens (
  user_id   BIGINT,
  token     VARCHAR(255),
  platform  ENUM('ios', 'android'),
  PRIMARY KEY (user_id)
);
```

---

## Step 8: End-to-End Encryption

```
WhatsApp uses Signal Protocol:

Key Exchange:
  Alice and Bob exchange public keys via server
  Server NEVER sees private keys

Encryption:
  Alice encrypts message with Bob's public key
  Only Bob's private key can decrypt

Double Ratchet Algorithm:
  New encryption key generated for each message
  Even if one key is compromised, past/future messages safe
  
Result: Server stores ENCRYPTED blobs — cannot read messages
```

---

## 📊 Summary

| Component | Technology |
|---|---|
| Client-Server | WebSocket (persistent) |
| Message Storage | Cassandra (chat_id as partition key) |
| Message Queue | Kafka |
| Presence | Redis (TTL-based) |
| Push Notifications | APNS (iOS), FCM (Android) |
| Media Storage | S3 + CDN |
| Encryption | Signal Protocol (E2E) |

**Key insight:** The hardest parts are maintaining billions of WebSocket connections and the group message fan-out. WhatsApp famously handled 1 million concurrent connections on a single Erlang-based server.
