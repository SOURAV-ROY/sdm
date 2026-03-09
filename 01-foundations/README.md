# 📡 Level 1 — Foundations

> Everything starts here. Master these concepts before moving forward.

---

## 1.1 How the Web Works

When you type `https://google.com` in your browser, here's what happens:

```
[User Browser]
     │
     ▼ DNS Lookup
[DNS Resolver] ──► [Root DNS] ──► [TLD DNS] ──► [Authoritative DNS]
     │
     ▼ Returns IP Address (142.250.80.46)
[TCP Handshake + TLS]
     │
     ▼
[Load Balancer]
     │
     ├──► [Web Server 1]
     ├──► [Web Server 2]
     └──► [Web Server 3]
```

### Flow Diagram: HTTP Request-Response Cycle

```
Client                  Server
  │                       │
  │── HTTP GET /page ───►│
  │                       │── Query DB
  │                       │◄─ DB Response
  │◄── HTTP 200 + HTML ──│
  │                       │
```

---

## 1.2 Load Balancing

A Load Balancer distributes incoming traffic across multiple servers.

### Types of Load Balancing

| Type | Description | Use Case |
|------|-------------|----------|
| Round Robin | Each server gets requests in turn | Equal server capacity |
| Least Connections | Sends to least busy server | Varying request lengths |
| IP Hash | Same client → same server | Session persistence |
| Weighted | Powerful servers get more traffic | Mixed hardware |

### Flow Diagram: Load Balancer

```
                    ┌─────────────────┐
  Requests ──────►  │  Load Balancer  │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │ Server 1 │  │ Server 2 │  │ Server 3 │
        └──────────┘  └──────────┘  └──────────┘
```

---

## 1.3 DNS — Domain Name System

DNS translates human-readable domain names to IP addresses.

### DNS Resolution Flow

```
User types: www.example.com
       │
       ▼
[Browser Cache] ──── Found? Return IP ──────────────────────► Done
       │ Not Found
       ▼
[OS Cache / hosts file] ── Found? ──────────────────────────► Done
       │ Not Found
       ▼
[Recursive Resolver (ISP)]
       │
       ▼
[Root Nameserver]  ──► Returns .com TLD server address
       │
       ▼
[.com TLD Nameserver] ──► Returns example.com nameserver
       │
       ▼
[Authoritative Nameserver for example.com] ──► Returns 93.184.216.34
       │
       ▼
IP returned to browser ──► Connection established
```

---

## 1.4 CDN — Content Delivery Network

CDNs cache static content (images, CSS, JS) at servers close to users globally.

### CDN Flow Diagram

```
WITHOUT CDN:
User (Tokyo) ─────────────────────────────► Origin (New York) 🐢 ~200ms

WITH CDN:
User (Tokyo) ──► CDN Edge (Tokyo) ────────► Cache Hit! 🚀 ~5ms
                      │ Cache Miss?
                      └──────────────────► Origin (New York)
                                           └──► Caches result for next user
```

---

## 1.5 Proxies: Forward vs Reverse

```
FORWARD PROXY (client-side):
[Client] ──► [Forward Proxy] ──► [Internet] ──► [Server]
  Use cases: VPN, anonymity, content filtering

REVERSE PROXY (server-side):
[Client] ──► [Internet] ──► [Reverse Proxy] ──► [Server]
  Use cases: Load balancing, SSL termination, caching
```

---

## 🧪 Practice Exercise

**Design the networking layer for a simple blog:**
- 1 million monthly readers
- Static images + dynamic posts
- Global audience

**Hint:** Think about DNS → CDN → Load Balancer → Web Servers → Database

---

## ✅ Checklist Before Moving On

- [ ] I understand how DNS resolves a domain name
- [ ] I can explain what a load balancer does
- [ ] I know the difference between forward and reverse proxy
- [ ] I understand what a CDN is used for

---

➡️ **Next:** [Level 2 — Scalability](../02-scalability/README.md)
