---
title: Security
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Security — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: High** — Security is a cross-cutting concern in every system. Know the full request lifecycle: from HTTPS at the wire to JWT validation at the service.

---

## The Security Layers

```mermaid
flowchart TD
    USER(["👤 User"])

    subgraph L1["Layer 1 — Transport Security"]
        HTTPS["🔒 HTTPS / TLS\nEncrypt data in transit\nPrevent MITM attacks"]
    end

    subgraph L2["Layer 2 — Edge Protection"]
        WAF["🛡️ WAF\n(Web Application Firewall)\nBlock SQLi, XSS, OWASP Top 10"]
        DDOS["🚫 DDoS Protection\n(Cloudflare, AWS Shield)"]
    end

    subgraph L3["Layer 3 — API Gateway"]
        RL["⏱️ Rate Limiting\nPrevent abuse"]
        AUTHN["🔑 Authentication\n(Who are you? — JWT/OAuth)"]
        AUTHZ["🔐 Authorization\n(What can you do? — RBAC/ABAC)"]
    end

    subgraph L4["Layer 4 — Service / Data"]
        ENC["🔒 Encryption at Rest\n(AES-256 for DB, S3)"]
        AUDIT["📋 Audit Logging\n(who did what, when)"]
        SECRETS["🗝️ Secret Management\n(AWS Secrets Manager, Vault)"]
    end

    USER --> L1 --> L2 --> L3 --> L4

    style L1 fill:#ef4444,color:#fff,stroke:none
    style L2 fill:#f59e0b,color:#fff,stroke:none
    style L3 fill:#0ea5e9,color:#fff,stroke:none
    style L4 fill:#10b981,color:#fff,stroke:none
```

---

## HTTPS & TLS

### Why HTTPS?

```mermaid
flowchart LR
    subgraph HTTP_FLOW["❌ Plain HTTP — Visible to Anyone"]
        C1["Client"] -->|"GET /login\npassword=secret123\n(plaintext on the wire)"| S1["Server"]
        MAN["😈 Attacker (MITM)\nCan READ and MODIFY\nthe traffic!"]
        C1 -.-> MAN -.-> S1
    end

    subgraph HTTPS_FLOW["✅ HTTPS — Encrypted End-to-End"]
        C2["Client"] -->|"TLS encrypted blob\n(unreadable to attacker)"| S2["Server"]
        MAN2["😈 Attacker\nSees gibberish:\nÎ¿Ã¦Î¿Â²Ã‹Î¿..."]
        C2 -.-> MAN2
    end

    style HTTP_FLOW fill:#fee2e2,stroke:#ef4444
    style HTTPS_FLOW fill:#dcfce7,stroke:#22c55e
```

### TLS Handshake (Simplified)

```mermaid
sequenceDiagram
    participant C as 🖥️ Client
    participant S as 🖧 Server
    participant CA as 🏛️ Certificate Authority

    Note over C,CA: Before connection — Server gets a certificate
    S->>CA: CSR (domain name + public key)
    CA-->>S: Signed certificate (proves "I am api.example.com")

    Note over C,S: TLS 1.3 Handshake (1 round-trip)
    C->>S: ClientHello\n(supported cipher suites, key share)
    S-->>C: ServerHello + Certificate\n(server's public key, CA signature)
    C->>C: Verify cert against trusted CA list ✅
    C->>S: Client key share (encrypted)
    Note over C,S: Both derive same session key
    C->>S: Finished (encrypted) ✅
    S-->>C: Finished (encrypted) ✅
    Note over C,S: All subsequent traffic encrypted with session key
```

**Key certificate concepts for interviews:**

| Concept                        | Meaning                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------ |
| **CA (Certificate Authority)** | Trusted third party that signs certificates (Let's Encrypt, DigiCert)          |
| **Certificate**                | Binds a domain name to a public key, signed by CA                              |
| **TLS 1.3**                    | Latest version — 1 round-trip handshake (vs 2 in TLS 1.2)                      |
| **mTLS (Mutual TLS)**          | Both client AND server present certificates — used for service-to-service auth |
| **Certificate pinning**        | Mobile apps reject certs not matching an expected fingerprint                  |
| **HSTS**                       | HTTP header forcing HTTPS-only for all future visits                           |

---

## Authentication vs. Authorization

```mermaid
flowchart LR
    subgraph AUTHN["🔑 Authentication (AuthN)\n'Who are you?'"]
        A1["Prove your identity\nwith credentials"]
        A2["Methods:\n• Username + Password\n• OAuth (Google, GitHub)\n• API Key\n• Certificate (mTLS)"]
        A3["Result: 'You are User ID 42'"]
    end

    subgraph AUTHZ["🔐 Authorization (AuthZ)\n'What can you do?'"]
        B1["Given your identity,\ncheck your permissions"]
        B2["Models:\n• RBAC (Role-Based)\n• ABAC (Attribute-Based)\n• ACL (Access Control List)"]
        B3["Result: 'You can READ orders\nbut not DELETE them'"]
    end

    AUTHN -->|"Identity established"| AUTHZ

    style AUTHN fill:#6366f1,color:#fff,stroke:none
    style AUTHZ fill:#10b981,color:#fff,stroke:none
```

---

## JWT (JSON Web Token)

JWT is a self-contained token that carries identity claims. The server doesn't need to look up a session store.

### JWT Structure

```mermaid
flowchart LR
    subgraph JWT_STRUCT["JWT = Header.Payload.Signature"]
        direction TB
        H["Header (Base64)\n{\n  alg: 'RS256',\n  typ: 'JWT'\n}"]
        P["Payload (Base64)\n{\n  sub: '42',\n  name: 'Alice',\n  role: 'admin',\n  exp: 1701388800\n}"]
        S["Signature\nRS256(base64(header) + '.' + base64(payload),\n      privateKey)\n→ Tamper-proof ✅"]
    end
```

### JWT Auth Flow

```mermaid
sequenceDiagram
    participant C as 📱 Client
    participant GW as 🌐 API Gateway
    participant AUTH as 🔑 Auth Service
    participant SVC as ⚙️ Order Service

    Note over C,AUTH: Step 1 — Login
    C->>AUTH: POST /login { email, password }
    AUTH->>AUTH: Verify credentials against DB
    AUTH->>AUTH: Sign JWT with private key
    AUTH-->>C: { access_token: "eyJ...", expires_in: 3600 }

    Note over C,SVC: Step 2 — Authenticated Request
    C->>GW: GET /orders\nAuthorization: Bearer eyJ...

    Note over GW: Step 3 — Gateway validates JWT
    GW->>GW: Decode header.payload (Base64)
    GW->>GW: Verify signature with public key ✅
    GW->>GW: Check exp (not expired) ✅
    GW->>SVC: Forward + user context { user_id:42, role:"admin" }
    SVC-->>GW: Order data
    GW-->>C: 200 OK { orders: [...] }
```

### JWT Security Properties

```
✅ Stateless — no session store lookup needed (scales easily)
✅ Self-contained — payload carries all needed claims
✅ Tamper-proof — signature verifiable with public key only
✅ Works across services — any service can verify with public key

❌ Cannot be revoked before expiry (use short TTL + refresh tokens)
❌ Payload is Base64 encoded — NOT encrypted (don't put secrets in it)
❌ If private key is compromised — all tokens are compromised
```

**JWT best practices:**

```
• Access token TTL: 15 minutes (short — limits damage if stolen)
• Refresh token TTL: 7–30 days (long-lived, stored in HttpOnly cookie)
• Use RS256 (asymmetric) not HS256 (shared secret) for microservices
• Store in memory or HttpOnly cookie — never localStorage (XSS risk)
• Revocation: maintain a token blocklist in Redis (for logout/compromise)
```

---

## OAuth 2.0

OAuth is an **authorization framework** that lets users grant third-party apps access to their data **without sharing their password**.

### The Authorization Code Flow (Most Secure)

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant APP as 📱 Your App
    participant GG as 🌐 Google (Auth Server)
    participant API as 🔧 Google API

    Note over U,APP: User clicks "Login with Google"
    APP->>U: Redirect to Google\n/oauth/authorize?client_id=123\n&redirect_uri=https://app.com/callback\n&scope=email+profile\n&state=random_csrf_token

    U->>GG: Login to Google (consent screen)
    GG-->>U: "Allow app.com to read your email?"
    U->>GG: ✅ Allow

    GG-->>APP: Redirect to https://app.com/callback\n?code=AUTH_CODE_XYZ&state=random_csrf_token

    Note over APP,GG: Exchange code for tokens (server-to-server)
    APP->>GG: POST /oauth/token\n{ code: AUTH_CODE_XYZ,\n  client_id: 123,\n  client_secret: SECRET }
    GG-->>APP: { access_token: "...", id_token: "...", refresh_token: "..." }

    APP->>API: GET /userinfo\nAuthorization: Bearer access_token
    API-->>APP: { email: "alice@gmail.com", name: "Alice" }

    APP->>APP: Create/find user in DB\nIssue own JWT to client
```

### OAuth Roles

| Role                     | Description                      | Example             |
| ------------------------ | -------------------------------- | ------------------- |
| **Resource Owner**       | The user who owns the data       | Alice               |
| **Client**               | The app requesting access        | your-app.com        |
| **Authorization Server** | Issues tokens after user consent | Google, Auth0, Okta |
| **Resource Server**      | The API that has the user's data | Google APIs         |

### OAuth Scopes

```
scope=email           → Read user's email address
scope=profile         → Read name, picture
scope=repo            → GitHub: read/write repos
scope=read:orders     → Your app: read orders only
scope=write:orders    → Your app: create/update orders

Principle of Least Privilege: Request only the scopes you need.
```

---

## Authorization Models

### RBAC — Role-Based Access Control

```mermaid
flowchart LR
    subgraph RBAC["Role-Based Access Control"]
        direction TB
        U1["👤 Alice"] --> ROLE_A["Role: Admin"]
        U2["👤 Bob"] --> ROLE_U["Role: User"]
        U3["👤 Charlie"] --> ROLE_U

        ROLE_A --> P1["✅ Read orders"]
        ROLE_A --> P2["✅ Delete orders"]
        ROLE_A --> P3["✅ Manage users"]

        ROLE_U --> P4["✅ Read own orders"]
        ROLE_U --> P5["❌ Delete orders"]
        ROLE_U --> P6["❌ Manage users"]
    end
```

```
✅ Simple to understand and manage
✅ Good for well-defined roles (admin, editor, viewer)
❌ Role explosion: 100 roles for complex permission sets
❌ Not fine-grained enough for resource-level permissions
```

### ABAC — Attribute-Based Access Control

```mermaid
flowchart TD
    subgraph ABAC["Attribute-Based Access Control"]
        REQ["Access Request:\nUser: { dept: 'Engineering', level: 5 }\nResource: { type: 'document', classification: 'internal' }\nAction: READ\nEnvironment: { time: '09:00', ip: 'corporate-vpn' }"]

        POLICY["Policy Engine evaluates:\nIF user.dept == 'Engineering'\nAND resource.classification IN ['public', 'internal']\nAND environment.ip == 'corporate-vpn'\nTHEN ALLOW"]

        RESULT_OK["✅ ALLOW"]
        RESULT_DENY["❌ DENY (if any condition fails)"]

        REQ --> POLICY --> RESULT_OK
        POLICY --> RESULT_DENY
    end
```

```
✅ Very fine-grained — any attribute combination
✅ Dynamic — adapts to context (time, location, device)
✅ Used by AWS IAM policies, Google Cloud IAM
❌ Complex to write and debug policies
❌ Performance overhead (policy evaluation per request)
```

---

## WAF — Web Application Firewall

A WAF sits in front of your application and filters HTTP traffic based on rules targeting known attack patterns.

```mermaid
flowchart TD
    INTERNET(["🌐 Internet Traffic"])

    subgraph WAF_LAYER["🛡️ WAF (Cloudflare, AWS WAF, ModSecurity)"]
        RULES["Rule Engine\n\n• OWASP Top 10 rules\n• IP reputation blocklist\n• Geo-blocking rules\n• Custom rate limit rules\n• Bot signature detection"]

        subgraph BLOCKED["❌ Blocked Requests"]
            B1["SQL Injection:\nGET /users?id=1 OR 1=1--"]
            B2["XSS:\nPOST /comments { body: '<script>alert(1)</script>' }"]
            B3["Command Injection:\nGET /ping?host=; rm -rf /"]
            B4["Path Traversal:\nGET /files?name=../../etc/passwd"]
            B5["Malicious IP:\nKnown DDoS source"]
        end
    end

    subgraph ORIGIN["✅ Origin — Clean Traffic Only"]
        APP["🖧 Application Server"]
    end

    INTERNET --> WAF_LAYER
    WAF_LAYER -->|"Legitimate traffic"| ORIGIN
    WAF_LAYER -->|"Block 403/429"| BLOCKED

    style WAF_LAYER fill:#0ea5e9,color:#fff,stroke:none
    style BLOCKED fill:#fee2e2,stroke:#ef4444
    style ORIGIN fill:#dcfce7,stroke:#22c55e
```

### OWASP Top 10 (What WAF Protects Against)

| Rank    | Vulnerability               | Example Attack                               | WAF Defense            |
| ------- | --------------------------- | -------------------------------------------- | ---------------------- |
| **A01** | Broken Access Control       | Accessing `/admin` without auth              | Auth enforcement rules |
| **A02** | Cryptographic Failures      | Storing passwords in plaintext               | Policy enforcement     |
| **A03** | SQL Injection               | `' OR '1'='1` in query params                | SQLi pattern matching  |
| **A07** | XSS (Cross-Site Scripting)  | `<script>` in form input                     | XSS signature rules    |
| **A10** | Server-Side Request Forgery | `url=http://169.254.169.254/` (AWS metadata) | SSRF blocklist rules   |

---

## Encryption at Rest

```mermaid
flowchart LR
    subgraph STORAGE["Database / S3 / Disk"]
        RAW["❌ Without encryption:\nSSN: 123-45-6789\nCC: 4111111111111111\n(plaintext on disk!)"]

        ENC_DATA["✅ With AES-256 encryption:\nSSN: Ã±Â¿ÃŸÂ¬Ã¦Ã¿Ã©Ã¨...\n(unreadable without key)"]
    end

    subgraph KMS["Key Management Service\n(AWS KMS / HashiCorp Vault)"]
        DEK["Data Encryption Key (DEK)\n(encrypts your data)"]
        KEK["Key Encryption Key (KEK)\n(encrypts the DEK)\nHardware-protected (HSM)"]
    end

    ENC_DATA <-->|"Decrypt with DEK\n(at query time)"| DEK
    DEK <-->|"Protected by KEK"| KEK
```

**Encryption levels:**

| Level               | What                               | Tool                           |
| ------------------- | ---------------------------------- | ------------------------------ |
| **Disk encryption** | Full disk encrypted (OS level)     | AWS EBS encryption, Linux LUKS |
| **DB-level**        | DB files on disk encrypted         | MySQL TDE, PostgreSQL pgcrypto |
| **Column-level**    | Only sensitive columns encrypted   | Application-level AES-256      |
| **Field-level**     | Individual values encrypted in app | AWS KMS + envelope encryption  |

---

## Worked Example: Secure URL Shortener

```mermaid
flowchart TD
    USER2(["👤 User"])

    subgraph CF["Cloudflare"]
        CF_WAF["🛡️ WAF\n(SQLi, XSS, SSRF rules)\n+ DDoS protection\n+ Bot management"]
    end

    subgraph GW2["API Gateway"]
        GW_TLS["🔒 TLS 1.3 termination"]
        GW_RL2["⏱️ Rate limiting\n(Token Bucket · Redis)"]
        GW_JWT["🔑 JWT validation\n(RS256 · public key)"]
        GW_SCOPE["🔐 Scope check\n(shorten:write, shorten:read)"]
    end

    subgraph SERVICES2["Services"]
        AUTH2["Auth Service\n(issues JWT, RS256 signed)"]
        API2["URL Service\n(RBAC: free vs paid tier)"]
    end

    subgraph DATA2["Data Layer"]
        DB2[("PostgreSQL\nAES-256 at rest\nColumn encryption\nfor user emails")]
        VAULT["HashiCorp Vault\n(DB credentials\nAPI secrets\nrotated daily)"]
    end

    USER2 --> CF_WAF --> GW_TLS --> GW_RL2 --> GW_JWT --> GW_SCOPE
    GW_SCOPE --> AUTH2 & API2
    API2 --> DB2
    VAULT -->|"Dynamic credentials"| API2

    style CF fill:#f59e0b,color:#fff,stroke:none
    style GW2 fill:#0ea5e9,color:#fff,stroke:none
```

**Security decisions table:**

| Concern          | Solution                                   | Reason                                |
| ---------------- | ------------------------------------------ | ------------------------------------- |
| **Transport**    | TLS 1.3 + HSTS                             | Encrypt in transit, prevent downgrade |
| **DDoS**         | Cloudflare WAF + rate limiting             | Block before reaching origin          |
| **AuthN**        | JWT RS256 (15min TTL) + refresh tokens     | Stateless, short-lived                |
| **AuthZ**        | RBAC (free/paid tiers) + scope check       | Principle of least privilege          |
| **Secrets**      | HashiCorp Vault (dynamic DB creds)         | No hardcoded secrets, auto-rotated    |
| **Data at rest** | AES-256 TDE + column encryption for PII    | Defense in depth                      |
| **Audit**        | Structured logs (who shortened what, when) | Compliance + breach investigation     |

---

## Interview Cheat Sheet

### One-Line Summaries

```
HTTPS/TLS:     Encrypts data in transit — prevents eavesdropping and MITM
mTLS:          Both sides present certs — used for service-to-service auth
JWT:           Self-contained signed token — stateless, tamper-proof, short-lived
OAuth 2.0:     Authorization framework — delegate access without sharing passwords
RBAC:          Role-based permissions — simple, good for well-defined roles
ABAC:          Attribute-based — fine-grained, dynamic (AWS IAM style)
WAF:           Filters malicious HTTP — blocks SQLi, XSS, OWASP Top 10
Encryption at rest: AES-256 on disk/DB — protects from physical/storage compromise
Secret Manager: Vault/KMS — no hardcoded credentials, auto-rotation
```

### The Interview Phrase

```
"For security, I'd apply defense in depth across every layer:
 TLS 1.3 encrypts all traffic in transit. Cloudflare WAF sits at
 the edge blocking OWASP Top 10 attacks and DDoS. The API Gateway
 terminates TLS, enforces rate limits, and validates RS256-signed
 JWTs with a 15-minute TTL. Internal service-to-service calls use
 mTLS for mutual authentication. All secrets — DB credentials, API
 keys — are stored in HashiCorp Vault with daily rotation. PII data
 in the database is AES-256 encrypted at the column level, and all
 access is audit-logged for compliance."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                     | 🟢 Green Flag                                     |
| ------------------------------- | ------------------------------------------------- |
| Store JWT in localStorage       | HttpOnly cookie — prevents XSS token theft        |
| Long-lived access tokens (days) | 15-min access token + 7-day refresh token         |
| Hardcode DB passwords in code   | HashiCorp Vault or AWS Secrets Manager            |
| No WAF mentioned                | WAF at edge (Cloudflare) for OWASP protection     |
| Use HS256 in microservices      | RS256 — only auth service has private key         |
| Skip mTLS for internal services | mTLS for zero-trust service-to-service auth       |
| Confuse AuthN and AuthZ         | State explicitly: JWT = AuthN; RBAC/scope = AuthZ |

> [!IMPORTANT]
> **Always mention defense in depth.** A single security control is never enough. Say: _"Security is applied at every layer — WAF at the edge, TLS in transit, JWT at the gateway, RBAC at the service, and AES-256 encryption at rest."_

> [!TIP]
> Mentioning **mTLS for service-to-service communication** and **secret rotation via Vault/KMS** signals senior-level security awareness that most candidates skip.
