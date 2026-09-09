---
title: Dns Lookup
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/CODING-STANDARDS
  - foundations/design-patterns
---

# 🔍 DNS Lookup & Resolution

<DifficultyBadge level="beginner" />

DNS (Domain Name System) is the "Phonebook of the Internet." It translates human-readable domain names (e.g., `google.com`) into machine-readable IP addresses (e.g., `142.250.190.46`).

---

## 1. The DNS Hierarchy

DNS is not a single database; it's a distributed, hierarchical system.

1. Root Servers: The starting point of any DNS query. They don't know the IP, but they know where the **TLD servers** are.
2. TLD (Top-Level Domain) Servers: Manage extensions like `.com`, `.org`, `.net`. They point to the **Authoritative Nameservers**.
3. Authoritative Nameservers: The final source of truth. They hold the actual DNS records (A, AAAA, CNAME, etc.) for a specific domain.

---

## 2. DNS Resolution Flow

When you type a URL, your computer (the **DNS Client**) asks a **Recursive Resolver** (usually provided by your ISP or a provider like Cloudflare/Google) to find the IP.

### 📊 Step-by-Step Sequence

```mermaid
sequenceDiagram
    participant PC as User Device
    participant RR as Recursive Resolver (ISP)
    participant RS as Root Nameserver
    participant TLD as TLD Nameserver (.com)
    participant AUTH as Authoritative Nameserver

    PC->>RR: Where is google.com?
    Note over RR: (Checks Cache)
    RR->>RS: Where is .com?
    RS-->>RR: Go to these TLD IPs
    RR->>TLD: Where is google.com?
    TLD-->>RR: Go to these Authoritative IPs
    RR->>AUTH: What is google.com's IP?
    AUTH-->>RR: It is 142.250.190.46
    RR-->>PC: IP: 142.250.190.46
```

---

## 3. DNS Caching: The Speed Secret

To avoid going through the hierarchy every time, DNS results are cached at multiple levels:

1. Browser Cache: The first place checked.
2. OS Cache: If not in the browser, the OS checks its own cache.
3. Router Cache: Your home router often keeps a small cache.
4. ISP/DNS Provider Cache: The Recursive Resolver handles the most traffic and has the largest cache.

### 📊 Flowchart: Caching Logic

```mermaid
graph TD
    Start((Query)) --> Br[Browser Cache?]
    Br -- No --> OS[OS Host File/Cache?]
    OS -- No --> RR[Recursive Resolver Cache?]
    RR -- No --> Hier[Iterate through Hierarchy]
    Hier --> Done((Got IP))
    Br -- Yes --> Done
    OS -- Yes --> Done
    RR -- Yes --> Done
```

---

## 4. 💻 Code Example: Dynamic Resolution

In a real application, you might need to resolve hostnames programmatically. Here is how you can do it in Node.js/Deno using the `dns` module.

### Simplified DNS Client Logic

```javascript
const dns = require("node:dns/promises");

/**
 * Simulates a high-level DNS resolution process
 */
async function resolveDomain(domain) {
  console.log(`🔍 Resolving domain: ${domain}...`);

  try {
    // Under the hood, this uses the OS resolver
    // which in turn queries your recursive resolver (like 8.8.8.8)
    const { address, family } = await dns.lookup(domain);

    console.log(`✅ Success!`);
    console.log(`📡 IP Address: ${address}`);
    console.log(`🌐 Version: IPv${family}`);

    return address;
  } catch (error) {
    console.error(`❌ Failed to resolve ${domain}: ${error.code}`);
    throw error;
  }
}

// Usage
resolveDomain("google.com");
```

---

## 📈 Architecture Context

In system design, DNS is often the **entry point** for all user traffic.

```mermaid
graph LR
    User[User] -->|Lookup| DNS((DNS))
    DNS -->|Returns IP| User
    User -->|HTTPS Request| LB[Load Balancer]
    LB --> SVR1[Server 1]
    LB --> SVR2[Server 2]
```

### Key Concepts for Interviews

- **TTL (Time to Live)**: How long a DNS record should be cached.
- **Anycast**: Routing a single IP to multiple physical locations (common for DNS providers).
- **DNSSEC**: Security extensions to prevent DNS hijacking.
