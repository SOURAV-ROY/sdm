---
title: High Level Architecture
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/CODING-STANDARDS
  - foundations/design-patterns
---

# High-Level System Architecture

<DifficultyBadge level="beginner" />

When designing a modern, scalable backend system (like Twitter, Instagram, or a large e-commerce site), traffic flows through several strict layers. Separating the system into these distinct layers allows us to scale each part independently.

Here is the explanation of the classic High-Level Design flow you provided.

---

## The Architecture Diagram

```mermaid
graph TD
    %% Define Nodes
    Client["Client (Web / Mobile)"]
    LB["Load Balancer (Nginx / AWS ALB)"]

    subgraph "API Servers (Stateless Microservices)"
        TweetSvc["Tweet Service"]
        TimelineSvc["Timeline Service"]
        UserSvc["User Service"]
    end

    subgraph "Data & Storage Layer"
        Cache[("Redis (Cache)")]
        DB[("PostgreSQL / Cassandra (Database)")]
        S3[("Amazon S3 (Object Storage)")]
    end

    %% Define Connections
    Client -->|HTTPS Request| LB

    LB -->|Routes to| TweetSvc
    LB -->|Routes to| TimelineSvc
    LB -->|Routes to| UserSvc

    TweetSvc -->|Save Image/Video| S3
    TweetSvc -->|Save Text/Metadata| DB
    TweetSvc -->|Invalidate/Update| Cache

    TimelineSvc -->|Read instantly| Cache
    TimelineSvc -.->|Cache Miss? Read from| DB
```

---

## Component Breakdown

1. **Client (Web/Mobile)**: The front-end application making REST or GraphQL API calls to the server.
2. **Load Balancer**: The traffic cop. It sits in front of your API servers, accepts incoming requests, and evenly distributes them across all available API servers. If an API server crashes, the Load Balancer stops sending traffic to it.
3. **API Servers (Microservices)**: The "brain" of your system. Instead of one giant monolith, the logic is split into separate independent services (e.g., one server just handles posting tweets, another just handles building timelines). They process business logic and validate data.
4. **Cache (Redis)**: An extremely fast, in-memory datastore. It holds frequently accessed data (like a user's timeline or trending topics) so the API doesn't have to constantly query the slower main database.
5. **Database (PostgreSQL / Cassandra)**: The source of truth limit. Structured data goes here. You might use PostgreSQL for relational data (users, billing) and Cassandra for high-volume data (the actual millions of tweets).
6. **Object Storage (S3)**: You should **never** save images or videos directly inside a database. Instead, you save the heavy media files here in scalable Object Storage, and you just save the raw HTTP URL link in your database.

---

## Architectural Code Example

Here is an easy-to-understand Node.js (Express) code snippet. This perfectly demonstrates how the **API Server (Tweet Service)** orchestrates the flow between the **Client**, **Object Storage (S3)**, the **Database**, and the **Cache (Redis)**.

```javascript
const express = require("express");
const AWS = require("aws-sdk"); // Setup to talk to Object Storage
const redis = require("redis"); // Setup to talk to Cache
const db = require("./database"); // Setup to talk to Postgres

const app = express();
const s3 = new AWS.S3();
const cache = redis.createClient({ url: "redis://my-redis" });

// Client hits the Load Balancer, which routes to this exact API Endpoint
app.post("/api/tweets/create", async (req, res) => {
  try {
    const { userId, text, imageFile } = req.body;

    // 1. OBJECT STORAGE: Upload the heavy image to S3 first
    let imageUrl = null;
    if (imageFile) {
      const s3Upload = await s3
        .upload({
          Bucket: "my-media-bucket",
          Key: `tweets/${userId}-${Date.now()}.jpg`,
          Body: imageFile,
        })
        .promise();

      imageUrl = s3Upload.Location; // Get the raw string URL back (e.g. https://s3...)
    }

    // 2. DATABASE: Save the text and the S3 image URL to the database
    // We do NOT save the actual image binary in PostgreSQL!
    const newTweet = await db.query(
      `INSERT INTO tweets (user_id, content, image_url, created_at) 
             VALUES (?, ?, ?, NOW()) RETURNING id`,
      [userId, text, imageUrl]
    );

    // 3. CACHE: Update the user's cached timeline in Redis so next time they open the app, it's instant
    // Add the new tweet ID to their cached feed list
    await cache.lPush(`user_timeline:${userId}`, newTweet.id);

    // 4. CLIENT: Send success response back to Web/Mobile
    res.status(201).json({
      success: true,
      message: "Tweet posted successfully!",
      data: newTweet,
    });
  } catch (error) {
    // Log error and return failure to the client
    console.error("System Error", error);
    res.status(500).send("Internal Server Error");
  }
});

app.listen(8080, () => console.log("Tweet Service API running..."));
```

### Why this architecture is incredibly scalable:

- **Storage Isolation**: If users upload millions of 4K videos, your main database won't crash because the videos are safely put away in virtually unlimited S3 block storage.
- **Speed via Caching**: When a user opens their phone, the Timeline API service just grabs `user_timeline` straight from Redis. It doesn't even talk to the heavy Postgres database. This makes loading times lightning fast.
- **Microservice Resilience**: If the Tweet API server gets overloaded during a globally televised event, you can just tell the Load Balancer to spin up 50 more Tweet API servers specifically to handle the surge, without affecting the Timeline or User APIs at all.
