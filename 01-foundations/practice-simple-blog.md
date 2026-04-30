# 🛠️ Practice: Simple Blog Networking Layer

> **Goal:** Design the networking layer for a simple blog serving 1 million monthly readers globally, handling both static images and dynamic posts.

---

## 1. System Requirements & Estimations

Before designing the architecture, let's break down the requirements:

- **Traffic:** 1 million monthly readers ≈ 33,000 daily active users. Assuming 3 pages per user, that's ~100,000 page views per day (roughly 1.15 requests/second average, maybe 10-20 req/sec at peak).
- **Content:** Static assets (images, CSS, JS) and Dynamic content (blog post text, comments).
- **Audience:** Global distribution (latency matters).

---

## 2. High-Level Architecture

Here is the flow of a user requesting a blog post:

```mermaid
graph TD
    User((Global User)) -->|1. Request domain.com| DNS[DNS Resolver]
    DNS -.->|Returns IP| User

    User -->|2. HTTP/HTTPS| CDN[CDN Edge Server]

    CDN -->|3a. Cache Hit: Serve Images/Static| User
    CDN -->|3b. Cache Miss: Dynamic Post| LB[Load Balancer / Reverse Proxy]

    LB -->|4. Route Request| WS1[Web Server 1]
    LB -->|4. Route Request| WS2[Web Server 2]

    WS1 <-->|5. Read/Write Data| DB[(Primary Database)]
    WS2 <-->|5. Read/Write Data| DB

    classDef static fill:#f9f5,stroke:#333,stroke-width:2px;
    classDef dynamic fill:#fbf5,stroke:#333,stroke-width:2px;
    class CDN static;
    class WS1,WS2,DB dynamic;
```

---

## 3. Component Breakdown

Let's explore each layer in the hints provided: **DNS → CDN → Load Balancer → Web Servers → Database**.

### 1️⃣ DNS (Domain Name System)

- **Role:** Translates your human-readable blog name (e.g., `myblog.com`) into an IP address.
- **Setup:** You would use a DNS provider like Amazon Route 53 or Cloudflare DNS.
- **Flow:** When a global user types your URL, the DNS provider returns the IP address of the nearest CDN Edge Server using geolocation routing.

### 2️⃣ CDN (Content Delivery Network)

- **Role:** Caches static content (images, stylesheets, JavaScript) at "Edge Locations" all around the world.
- **Why it's crucial:** Since you have a **Global Audience**, fetching a heavy header image from a server in New York will be very slow for a reader in Tokyo. A CDN (like Cloudflare or AWS CloudFront) serves the image from a server right in Tokyo.
- **Optimization:** We can even configure the CDN to cache fully rendered HTML blog posts for short durations (e.g., 5 minutes) since blog posts don't change every second.

### 3️⃣ Load Balancer (Reverse Proxy)

- **Role:** Distributes incoming traffic that passes through the CDN across multiple backend web servers.
- **Why it's crucial:** 1 million monthly readers is manageable, but traffic spikes (e.g., a viral post) can overwhelm a single server. A Load Balancer (like NGINX, HAProxy, or AWS ALB) ensures no single server gets too much traffic and acts as a single point of entry.

### 4️⃣ Web Servers

- **Role:** Handles the business logic. It receives the request, talks to the database to get the blog post text and comments, and returns the constructed HTML or JSON.
- **Setup:** A cluster of 2-3 small servers running Node.js, Python, or Go.
- **Statelessness:** These servers should hold no local user state, allowing the Load Balancer to freely send traffic to any available server.

### 5️⃣ Database

- **Role:** Stores the dynamic content (posts, users, comments).
- **Setup:** A relational database like **PostgreSQL** or **MySQL** is perfect for structured blog data.
- **Scaling:** Blogs are extremely **read-heavy**. If database reads become a bottleneck, you can add a **Read Replica** (a copy of the DB that handles only read queries) or an in-memory cache like **Redis** for the most popular articles.

---

## 🎯 Summary

By combining a **CDN** for global asset delivery and a **Load Balancer** with multiple **Web Servers** for redundancy, this architecture easily handles 1 million monthly readers while remaining fast for users across the globe.
