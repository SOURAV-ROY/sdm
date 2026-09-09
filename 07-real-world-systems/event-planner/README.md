# Event Management & Expense Tracker — Full Architecture

<DifficultyBadge level="intermediate" />

## Introduction

Planning events like Hindu marriages, birthdays, and other family gatherings requires high coordination, guest engagement, and strict budget management. This system design focuses on a **centralized platform** for both mobile and web users to manage guest lists, send invitations, and track expenses with detailed history and analytics.

The system is built on **MongoDB** to handle the flexible data structures needed for various event types and a **Microservices-based architecture** for scalability and platform independence.

---

## 1. High-Level Architecture

```mermaid
graph TB
    subgraph "Public Layer (Web & Mobile)"
        WEB[Web Dashboard<br/>React / Next.js]
        MOB[Mobile App<br/>Flutter / React Native]
    end

    subgraph "API Gateway Layer"
        GW[API Gateway<br/>Auth · Rate Limit · Routing]
    end

    subgraph "Core Microservices"
        EVS[Event Service<br/>CRUD for Events]
        GUS[Guest & Contact Service<br/>RSVP · Category]
        CMS[Communication Service<br/>Twilio · WhatsApp API]
        EXP[Expense Tracker Service<br/>Transactions · Stats]
        AUTH[Auth Service<br/>Fingerprint · OTP]
    end

    subgraph "Data Storage"
        MONGODB[(MongoDB<br/>Events · Guests · Expenses)]
        REDIS[(Redis Cache<br/>Active Session)]
        STORAGE[S3 / Cloudinary<br/>Digital Cards · Receipts]
    end

    WEB -->|HTTPS / REST| GW
    MOB -->|HTTPS / REST| GW
    GW --> EVS
    GW --> GUS
    GW --> CMS
    GW --> EXP
    GW --> AUTH

    EVS & GUS & CMS & EXP & AUTH --> MONGODB
    AUTH --> REDIS
    GUS --> CMS
    CMS -->|Webhooks| GUS
    EXP --> STORAGE
```

---

## 2. Core Feature Design

### 📋 Guest Management & Relatives Connection

To simplify guest coordination, the system allows importing contacts from a phone or CSV.

- **Categories**: Immediate Family, Close Relatives, Friends, In-laws, etc.
- **Connection Options**:
  - **Phone Call**: Integrated VoIP or deep-link to native dialer with a "Call Log" tracker.
  - **Digital Card**: Custom SVG/Canvas generated invites sent via WhatsApp/SMS.
  - **Physical Card Tracking**: Marks whether a physical card was hand-delivered or mailed.

### 💰 Expense Tracker with Full Statistics

A robust system to track every penny spent during multiple sub-events (e.g., Haldi, Mehndi, Reception).

- **Expense History**: Full timeline of transactions with receipts attached.
- **Multi-user Sync**: Family members can add expenses in real-time.
- **Statistics Engine**:
  - **Budget vs. Actual**: Visual progress bars showing over-expenditure.
  - **Category Breakdown**: Food, Decoration, Venue, Clothing, Logistics.
  - **Settlement Tracking**: Payments to vendors (Advance, Due, Completed).

---

## 3. Database Schema (MongoDB)

Using MongoDB allows for flexible event types (a birthday might not have "Mehndi" sub-event, while a Hindu marriage will).

### Event Collection

```json
{
  "_id": "ObjectId",
  "name": "Arjun & Priya's Wedding",
  "type": "Hindu Marriage",
  "host_id": "ObjectId",
  "sub_events": [
    { "name": "Haldi", "date": "2026-12-10", "venue": "Garden Hall" },
    { "name": "Muhurtham", "date": "2026-12-12", "venue": "Temple Square" }
  ],
  "budget": 50000.0,
  "created_at": "ISODate"
}
```

### Guest Collection

```json
{
  "_id": "ObjectId",
  "event_id": "ObjectId",
  "name": "Vikram Singh",
  "phone": "+91-9876543210",
  "category": "Relative",
  "invitation_status": "sent_digital",
  "rsvp_status": "attending",
  "members": 4,
  "communication_history": [
    { "type": "WhatsApp", "time": "ISODate", "message_id": "wa_123" },
    { "type": "Call", "time": "ISODate", "note": "Confirmed verbally" }
  ]
}
```

### Expense Collection

```json
{
  "_id": "ObjectId",
  "event_id": "ObjectId",
  "title": "Catering Final Payment",
  "amount": 15000.0,
  "category": "Food",
  "sub_event_id": "ObjectId",
  "paid_by": "ObjectId",
  "status": "completed",
  "receipt_url": "https://s3.aws.com/receipts/r1.jpg",
  "metadata": { "payment_method": "UPI", "vendor_id": "v123" }
}
```

---

## 4. Communication Engine — Request Flow

The Communication Service acts as an abstraction over various providers.

```mermaid
sequenceDiagram
    participant App as Mobile App
    participant CS as Communication Service
    participant T as Twilio/WhatsApp API
    participant G as Guest DB

    App->>CS: Send Digital Card(guestId, templateId)
    CS->>G: Fetch Guest Details (Phone, Name)
    CS->>T: POST /v1/messages (JSON payload with media)
    T-->>CS: 202 Accepted (Message SID)
    CS-->>App: Success (Tracking started)
    Note over T,G: Later...
    T->>CS: Webhook (Status: Delivered/Read)
    CS->>G: Update invitation_status for Guest
```

---

## 5. Analytics & Statistics Generation

To provide **real-time statistics**, the system utilizes MongoDB's **Aggregation Pipeline**.

### Key Statistical View: Expense vs. Budget by Category

```javascript
db.expenses.aggregate([
  { $match: { event_id: ObjectId("event123") } },
  {
    $group: {
      _id: "$category",
      totalSpent: { $sum: "$amount" },
    },
  },
  { $sort: { totalSpent: -1 } },
]);
```

---

## 6. Deployment & Tech Stack

| Layer              | Technology                                                       |
| ------------------ | ---------------------------------------------------------------- |
| **Frontend**       | React (Web), Flutter (Mobile)                                    |
| **Backend**        | Node.js / Express (Microservices)                                |
| **Database**       | MongoDB Atlas (Cluster for High Availability)                    |
| **Caching**        | Redis (OTP & Session)                                            |
| **Cloud Services** | AWS S3 (Receipts), Twilio (SMS/Calls), Meta Graph API (WhatsApp) |
| **DevOps**         | Docker, Kubernetes (EKS), GitHub Actions                         |

---

## 7. Scalability & Resilience

1.  **Read Replicas**: Use MongoDB read-replicas for guest list viewing, as it's read-intensive on the event day.
2.  **Delayed Processing**: Expense statistics generation should be asynchronous (using a Message Queue) if the data grows large.
3.  **Offline Support (Mobile)**: Since venues may have poor network, the Mobile App should use **SQLite** (or Hive/Room) for local caching and sync when online.
4.  **Idempotency**: Use Request IDs for communication and payment transactions to prevent duplicate charges or messages.

---

## 8. Summary Checklist for Implementation

- [ ] **Auth**: OTP-based login (no password needed for relatives).
- [ ] **Guest Module**: Import from contacts and group creation.
- [ ] **Comm Module**: Webhook handler to track "Read" status on WhatsApp.
- [ ] **Expense Module**: Receipt scanning using OCR (Optional/Premium).
- [ ] **Stats Module**: Pre-computed dashboards for faster loading.
