---
title: DNS Lookup
related:
  - foundations/networking
  - foundations/what-happens-when-you-type-google
  - foundations/protocols-communication
  - foundations/load-balancing-algorithms
  - scalability/load-balancing
---

# 🔍 DNS Lookup & Resolution

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** **DNS (Domain Name System)** is the internet's distributed phonebook — it translates human-friendly names like `api.example.com` into machine-routable IP addresses like `93.184.216.34` in milliseconds before any webpage or API request can be sent.

Computers do not understand English domain names; network routers only forward packets to numerical **IP addresses** (`142.250.190.46` for IPv4 or `2607:f8b0:4005:80b::200e` for IPv6). Trying to memorize IP addresses for every website would be impossible — and if a company moved servers to a new IP, every user's bookmark would break.

Instead, imagine asking for an office on a **giant university campus**:

- You ask the **Campus Receptionist** (**Recursive Resolver**) where Professor Example's office is.
- If the receptionist doesn't remember, they ask the **Main Gate Directory** (**Root Server**), which points to the **Computer Science Building** (**TLD `.com` Server**).
- The Computer Science Building points to **Professor Example's Department Desk** (**Authoritative Nameserver**), which gives the exact room number (**IP Address**).
- The receptionist writes the room number on a sticky note (**Cache with an expiration timer / TTL**) so the next student gets an instant answer without walking across campus again.

---

## Quick Navigation

- [1. Anatomy of a Domain Name](#1-anatomy-of-a-domain-name)
- [2. The 4 Players in Every DNS Lookup](#2-the-4-players-in-every-dns-lookup)
- [3. Step-by-Step DNS Resolution Flow](#3-step-by-step-dns-resolution-flow)
- [4. Essential DNS Record Types](#4-essential-dns-record-types)
- [5. DNS Caching, TTL & "Propagation"](#5-dns-caching-ttl--propagation)
- [6. JavaScript Code Examples & Live Simulator](#6-javascript-code-examples--live-simulator)
- [7. DNS in Production System Design](#7-dns-in-production-system-design)
- [8. Common Pitfalls & Knowledge Check](#8-common-pitfalls--knowledge-check)

---

## 1. Anatomy of a Domain Name

One of the biggest "aha!" moments in networking is realizing that **DNS resolves domain names from right to left** — starting with an invisible trailing dot (`.`) at the very end!

```mermaid
flowchart LR
    Sub["🏷️ Subdomain<br/>api.shop"] --> SLD["🏠 Second-Level Domain<br/>example"]
    SLD --> TLD["🏢 Top-Level Domain (TLD)<br/>.com"]
    TLD --> Root["🌍 Root Zone<br/>. (hidden trailing dot)"]
```

For `api.shop.example.com.`:

1. **`.` (Root Zone):** The top of the entire global DNS tree.
2. **`.com` (Top-Level Domain / TLD):** Managed by a registry (like Verisign for `.com`, or country codes like `.uk`, `.jp`, `.dev`).
3. **`example.com` (Registered Domain / SLD):** The name owned by an organization or developer.
4. **`api.shop` (Subdomains):** Optional prefixes controlled by the domain owner to route traffic to specific services (`www`, `api`, `mail`, `cdn`).

---

## 2. The 4 Players in Every DNS Lookup

DNS is **not** a single giant database — if one central server stored every domain on Earth, it would collapse under trillions of daily queries. Instead, DNS splits responsibility across four specialized layers:

<div class="concept-grid">

<ConceptCard title="1. Stub Resolver (Client)" icon="💻" difficulty="beginner" :tags="['browser', 'os']">
Lives inside your browser and operating system. It checks local caches first
and, on a miss, asks a Recursive Resolver to do the heavy lifting.
</ConceptCard>

<ConceptCard title="2. Recursive Resolver" icon="🏃" difficulty="beginner" :tags="['isp', '1.1.1.1', '8.8.8.8']">
Your errand runner (operated by your ISP, Cloudflare <code>1.1.1.1</code>, or
Google <code>8.8.8.8</code>). It walks the DNS hierarchy on your behalf and
caches answers for future users.
</ConceptCard>

<ConceptCard title="3. Root & TLD Nameservers" icon="🧭" difficulty="beginner" :tags="['hierarchy', 'referrals']">
The internet's traffic signposts. The <strong>13 logical Root clusters</strong>
direct queries to the right <strong>TLD server</strong> (<code>.com</code>,
<code>.org</code>), which points to the domain's authoritative servers.
</ConceptCard>

<ConceptCard title="4. Authoritative Nameserver" icon="🏛️" difficulty="beginner" :tags="['source-of-truth', 'records']">
The final source of truth (such as AWS Route 53 or Cloudflare DNS). It holds
the actual DNS records (<code>A</code>, <code>AAAA</code>, <code>CNAME</code>,
<code>MX</code>) for a domain.
</ConceptCard>

</div>

---

## 3. Step-by-Step DNS Resolution Flow

When there is a cache miss everywhere, a lookup travels through **8 distinct steps** before your browser can open a TCP connection to the website.

```mermaid
sequenceDiagram
    participant C as 💻 Browser / OS (Stub)
    participant RR as 🏃 Recursive Resolver (ISP / 1.1.1.1)
    participant RS as 🌍 Root Nameserver (.)
    participant TLD as 🏢 TLD Nameserver (.com)
    participant AUTH as 🏛️ Authoritative NS (google.com)
    participant WEB as 🌐 Web Server (142.250.190.46)

    C->>RR: 1. Recursive query: What is google.com?
    Note over RR: Cache miss! Start at Root
    RR->>RS: 2. Iterative query: Where is google.com?
    RS-->>RR: 3. Referral: Ask .com TLD servers
    RR->>TLD: 4. Iterative query: Where is google.com?
    TLD-->>RR: 5. Referral: Ask ns1.google.com
    RR->>AUTH: 6. Iterative query: What is IP of google.com?
    AUTH-->>RR: 7. Answer: 142.250.190.46 (TTL = 300s)
    Note over RR: Cache answer for 300s
    RR-->>C: 8. Final IP: 142.250.190.46
    C->>WEB: Connect via TCP/TLS + HTTP GET /
```

### Recursive vs. Iterative Queries

Notice the two different styles of questions happening in that diagram:

<TradeOffTable
  left-title="Recursive Query"
  left-tagline="Client → Recursive Resolver"
  right-title="Iterative Query"
  right-tagline="Recursive Resolver → Root / TLD / Auth"
  :rows="[
    {
      label: 'Who does the work?',
      left: 'The server (Resolver) chases down the final answer for you',
      right: 'The client (Resolver) follows each referral step by step',
      why: 'Your phone or laptop wants one clean IP answer, while Root and TLD servers stay fast by only returning referrals instead of chasing sub-queries for billions of clients.'
    },
    {
      label: 'Typical response',
      left: 'Final IP address (or NXDOMAIN error if domain does not exist)',
      right: 'Either the final answer OR a referral to the next nameserver down the tree',
      why: 'Root servers do not know google.com IP addresses — they only know which TLD servers handle .com.'
    },
    {
      label: 'Network hops from user',
      left: '1 round trip between your device and the nearby resolver',
      right: 'Multiple hops across Root, TLD, and Authoritative tiers (only on cache miss)',
      why: 'Because the Recursive Resolver caches TLD and domain answers for millions of users, most queries skip Root and TLD completely.'
    }
  ]"
/>

---

## 4. Essential DNS Record Types

Authoritative nameservers store domain mappings inside **zone files** using typed **Resource Records**. Here are the records every developer encounters:

| Record      | Meaning           | Example Value                        | What It Does                                                             |
| :---------- | :---------------- | :----------------------------------- | :----------------------------------------------------------------------- |
| **`A`**     | IPv4 Address      | `example.com → 93.184.216.34`        | Maps a hostname directly to a 32-bit IPv4 address.                       |
| **`AAAA`**  | IPv6 Address      | `example.com → 2606:2800:220:1::...` | Maps a hostname to a 128-bit IPv6 address.                               |
| **`CNAME`** | Canonical Name    | `www.example.com → cdn.provider.net` | Aliases one domain name to another domain name (chainable).              |
| **`NS`**    | Nameserver        | `example.com → ns1.cloudflare.com`   | Delegates authority for a domain to specific nameservers.                |
| **`MX`**    | Mail Exchange     | `example.com → 10 mail.google.com`   | Routes incoming emails to mail servers (lower number = higher priority). |
| **`TXT`**   | Text Record       | `"v=spf1 include:_spf.google.com"`   | Stores verification tokens, SPF/DKIM anti-spam rules, and metadata.      |
| **`PTR`**   | Pointer (Reverse) | `34.216.184.93.in-addr.arpa → host`  | Reverse DNS: resolves an IP address back to a hostname.                  |

### How `CNAME` Chaining Works

When you point `blog.example.com` to a hosting provider or CDN using a `CNAME`, the resolver automatically follows the alias until it reaches a concrete `A` or `AAAA` IP address:

```mermaid
flowchart LR
    Q["🔍 Query: blog.example.com"] --> CNAME["📄 CNAME Record<br/>blog.example.com → edge.cdn.net"]
    CNAME --> A["📡 A Record<br/>edge.cdn.net → 203.0.113.42"]
    A --> IP["✅ Connect to 203.0.113.42"]
```

> [!WARNING]
> **The Root Domain (`@`) CNAME Rule:** Standard DNS forbids placing a `CNAME` on the bare apex domain (like `example.com`) alongside `NS` or `MX` records. Use an `A`/`AAAA` record — or a provider-specific **`ALIAS` / `ANAME` / CNAME flattening** feature (offered by Cloudflare and Route 53) at the root domain.

---

## 5. DNS Caching, TTL & "Propagation"

Walking Root → TLD → Authoritative on every page click would add **50–150 ms** to every link and overload global DNS servers. DNS solves this with **4 nested layers of caching**.

```mermaid
flowchart TD
    Start(("🔍 Lookup: api.app.com")) --> Browser{"1. Browser Cache?"}
    Browser -- Hit --> Done(("✅ Instant IP (< 1 ms)"))
    Browser -- Miss --> OS{"2. OS Cache / hosts file?"}
    OS -- Hit --> Done
    OS -- Miss --> Router{"3. Home / Office Router Cache?"}
    Router -- Hit --> Done
    Router -- Miss --> Resolver{"4. Recursive Resolver Cache?"}
    Resolver -- Hit --> Done
    Resolver -- Miss --> Hier["🌍 Query Root → TLD → Authoritative NS"]
    Hier --> Store["💾 Cache result using TTL timer"]
    Store --> Done
```

### What Is TTL (Time to Live)?

Every DNS answer includes a **TTL** measured in seconds — the maximum time any cache is allowed to keep that record before discarding it and asking again.

<MathFormula
  latex="T_{\text{stale, max}} = \text{TTL}_{\text{old}}"
  tooltip="After you update a DNS record, resolvers and browsers that already cached the previous IP will keep using it until their remaining TTL timer reaches zero."
  display
/>

> [!TIP]
> **Myth busted — "DNS Propagation":** When people say _"wait 24–48 hours for DNS to propagate,"_ servers are **not** slowly copying files around the world. Authoritative updates usually go live in seconds! The delay simply happens because caches worldwide are waiting for their old `TTL` countdown to expire.
>
> **Pro move:** Lower your `TTL` from `3600` (1 hour) to `60` (1 minute) **at least one day before** migrating servers, then switch the IP, and raise the `TTL` back up afterward!

<TradeOffTable
  left-title="Short TTL (e.g., 30s – 60s)"
  left-tagline="Fast updates & failover"
  right-title="Long TTL (e.g., 3600s – 86400s)"
  right-tagline="Maximum speed & low DNS cost"
  :rows="[
    {
      label: 'Migration & Failover Speed',
      left: 'Traffic shifts to a new IP within ~1 minute',
      right: 'Clients may hit the old IP for hours after a change',
      why: 'Once a client caches an answer for 24 hours, you cannot remotely force that browser or ISP cache to flush early.'
    },
    {
      label: 'Lookup Latency',
      left: 'More frequent cache misses add occasional 20–100 ms lookups',
      right: 'Almost every lookup hits local or ISP cache in < 5 ms',
      why: 'Longer TTLs maximize cache hit ratios across ISP resolvers and client browsers.'
    },
    {
      label: 'Authoritative Query Volume',
      left: 'Higher query volume (and higher managed DNS bills)',
      right: 'Much lower traffic hitting your authoritative nameservers',
      why: 'Managed DNS providers like Route 53 often charge per million queries answered by authoritative servers.'
    }
  ]"
/>

---

## 6. JavaScript Code Examples & Live Simulator

Let's see how DNS resolution actually works in JavaScript — first with an **interactive browser simulator** you can run and edit right here, then with **real Node.js (`node:dns/promises`)** and **DNS-over-HTTPS (`fetch`)**!

### 6.1 Interactive Sandbox: Recursive DNS Resolver + TTL Cache Simulator

Click **Run Code** below to trace a complete recursive lookup across **Root → `.com` TLD → Authoritative NS**, watch `CNAME` resolution, observe an instant **cache hit**, and see what happens when the **TTL expires**!

<CodePlayground
  title="Recursive DNS Resolver & TTL Cache Simulator"
  description="Simulates Root -> TLD -> Authoritative iterative lookups, CNAME chaining, TTL caching, and cache expiration."
  editor-height="380px"
  :code="[
    '// Simulated global DNS hierarchy + Recursive Resolver with TTL caching',
    'class MockDNSNetwork {',
    '  constructor() {',
    '    this.nowSeconds = 0;',
    '    // Authoritative records: domain -> { type, value, ttl }',
    '    this.authoritative = {',
    '      \'api.shop.com\': { type: \'A\', value: \'93.184.216.34\', ttl: 60 },',
    '      \'blog.shop.com\': { type: \'CNAME\', value: \'edge.cdn.net\', ttl: 120 },',
    '      \'edge.cdn.net\': { type: \'A\', value: \'203.0.113.42\', ttl: 300 }',
    '    };',
    '  }',
    '',
    '  queryRoot(domain) {',
    '    const tld = domain.split(\'.\').pop();',
    '    log(\'  [Root .] Referral -> ask .\' + tld + \' TLD server\');',
    '    return tld;',
    '  }',
    '',
    '  queryTLD(tld, domain) {',
    '    log(\'  [TLD .\' + tld + \'] Referral -> ask authoritative NS for \' + domain);',
    '    return \'auth-ns-\' + domain;',
    '  }',
    '',
    '  queryAuthoritative(domain) {',
    '    const record = this.authoritative[domain];',
    '    if (!record) return null;',
    '    log(\'  [Auth NS] Answer -> \' + record.type + \' \' + record.value + \' (TTL=\' + record.ttl + \'s)\');',
    '    return record;',
    '  }',
    '}',
    '',
    'class RecursiveResolver {',
    '  constructor(network) {',
    '    this.network = network;',
    '    this.cache = new Map();',
    '  }',
    '',
    '  resolve(domain, depth = 0) {',
    '    if (depth > 5) throw new Error(\'CNAME loop detected!\');',
    '    log(\'🔍 Resolving: \' + domain + \' (t=\' + this.network.nowSeconds + \'s)\');',
    '',
    '    // 1. Check Resolver Cache first',
    '    const cached = this.cache.get(domain);',
    '    if (cached && this.network.nowSeconds < cached.expiresAt) {',
    '      const remaining = cached.expiresAt - this.network.nowSeconds;',
    '      log(\'  ⚡ CACHE HIT! \' + cached.type + \' -> \' + cached.value + \' (\' + remaining + \'s left)\');',
    '      if (cached.type === \'CNAME\') return this.resolve(cached.value, depth + 1);',
    '      return cached.value;',
    '    }',
    '',
    '    if (cached) log(\'  ⌛ Cache entry expired — refreshing from hierarchy...\');',
    '    else log(\'  ❄️ Cache miss — walking Root -> TLD -> Authoritative...\');',
    '',
    '    // 2. Iterative steps: Root -> TLD -> Authoritative',
    '    const tld = this.network.queryRoot(domain);',
    '    this.network.queryTLD(tld, domain);',
    '    const record = this.network.queryAuthoritative(domain);',
    '',
    '    if (!record) {',
    '      log(\'  ❌ NXDOMAIN: \' + domain + \' does not exist\');',
    '      return null;',
    '    }',
    '',
    '    // 3. Store in cache with expiration timestamp',
    '    this.cache.set(domain, {',
    '      ...record,',
    '      expiresAt: this.network.nowSeconds + record.ttl',
    '    });',
    '',
    '    // 4. Follow CNAME alias recursively until we reach an IP',
    '    if (record.type === \'CNAME\') {',
    '      log(\'  ↪ Following CNAME alias to \' + record.value + \'...\');',
    '      return this.resolve(record.value, depth + 1);',
    '    }',
    '',
    '    return record.value;',
    '  }',
    '}',
    '',
    'const net = new MockDNSNetwork();',
    'const resolver = new RecursiveResolver(net);',
    '',
    'log(\'=== 1. First lookup for blog.shop.com (follows CNAME) ===\');',
    'log(\'Final IP:\', resolver.resolve(\'blog.shop.com\'));',
    '',
    'log(\'\');',
    'log(\'=== 2. Repeat lookup 20s later (Cache Hit!) ===\');',
    'net.nowSeconds = 20;',
    'log(\'Final IP:\', resolver.resolve(\'blog.shop.com\'));',
    '',
    'log(\'\');',
    'log(\'=== 3. Server IP changes + TTL expires (t=400s) ===\');',
    'net.authoritative[\'api.shop.com\'] = { type: \'A\', value: \'93.184.216.99\', ttl: 60 };',
    'log(\'First api.shop.com lookup:\', resolver.resolve(\'api.shop.com\'));',
    'net.nowSeconds = 500;',
    'log(\'After TTL expires:\', resolver.resolve(\'api.shop.com\'));'
  ].join('\n')"
/>

---

### 6.2 Real Node.js DNS Lookup (`node:dns/promises`)

In Node.js, the built-in `node:dns/promises` module gives you **two fundamentally different ways** to resolve domains — and understanding the difference avoids subtle production bugs:

| Method                        | How It Resolves                                      | Checks `/etc/hosts`? | Returns TTL?             |
| :---------------------------- | :--------------------------------------------------- | :------------------- | :----------------------- |
| `dns.lookup("example.com")`   | Calls OS `getaddrinfo()` on the **libuv threadpool** | ✅ Yes               | ❌ No                    |
| `dns.resolve4("example.com")` | Sends a **direct network DNS packet** (async I/O)    | ❌ No                | ✅ Yes (`{ ttl: true }`) |

```javascript
// dns-demo.mjs — Inspecting DNS records in Node.js (ESM)
import dns from "node:dns/promises";

async function inspectDomain(domain) {
  console.log(`\n🔍 Inspecting DNS for: ${domain}`);

  try {
    // 1. Standard OS lookup (same path used by fetch / http.request)
    const osResult = await dns.lookup(domain);
    console.log(
      `💻 OS dns.lookup() -> ${osResult.address} (IPv${osResult.family})`
    );

    // 2. Direct DNS A records with TTL metadata
    const aRecords = await dns.resolve4(domain, { ttl: true });
    console.log("📡 A Records (IPv4 + TTL):", aRecords);

    // 3. Direct DNS MX records (mail servers) — optional if domain has mail
    const mxRecords = await dns.resolveMx(domain).catch(() => []);
    if (mxRecords.length > 0) {
      console.log("📧 MX Records:", mxRecords);
    }

    // 4. Direct DNS TXT records (domain verification / SPF)
    const txtRecords = await dns.resolveTxt(domain).catch(() => []);
    if (txtRecords.length > 0) {
      console.log("📝 TXT Records:", txtRecords.slice(0, 2));
    }
  } catch (error) {
    console.error(`❌ DNS lookup failed for ${domain}: ${error.code}`);
  }
}

await inspectDomain("example.com");
```

> [!IMPORTANT]
> **Node.js Performance Tip:** Because `dns.lookup()` runs synchronously inside C++ on Node's `libuv` threadpool (default size: `4` threads), thousands of concurrent `dns.lookup()` calls can stall file I/O and crypto work! High-throughput crawlers and proxies either cache DNS results or use `dns.resolve4()` with an in-memory TTL cache.

---

### 6.3 Modern Web & Edge Apps: DNS-over-HTTPS (DoH) with `fetch()`

Browsers do not expose raw UDP port `53` sockets to frontend JavaScript, **but** you can query live DNS records directly from any browser or edge worker using standard **DNS-over-HTTPS (DoH)** JSON APIs (supported by Cloudflare `1.1.1.1` and Google `8.8.8.8`):

```javascript
// doh-lookup.js — Query live DNS records via DNS-over-HTTPS (works in browser & Node 18+)
async function queryDoH(domain, recordType = "A") {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(recordType)}`;

  const response = await fetch(url, {
    headers: { Accept: "application/dns-json" },
  });

  if (!response.ok) {
    throw new Error(`DoH request failed with status ${response.status}`);
  }

  const data = await response.json();

  // Status 0 = NOERROR, Status 3 = NXDOMAIN (domain not found)
  if (data.Status !== 0 || !data.Answer) {
    return [];
  }

  return data.Answer.map((entry) => ({
    name: entry.name,
    ttlSeconds: entry.TTL,
    value: entry.data,
  }));
}

// Example usage:
const records = await queryDoH("example.com", "A");
console.log("Live DoH Answer:", records);
```

---

## 7. DNS in Production System Design

In large-scale architectures, DNS does much more than return a single static IP address — it acts as the **global traffic router** before a request even touches your Load Balancers.

```mermaid
flowchart LR
    EU["🇩🇪 User in Berlin"] --> GeoDNS["🌐 GeoDNS / Anycast DNS<br/>(Route 53 / Cloudflare)"]
    US["🇺🇸 User in New York"] --> GeoDNS
    AP["🇯🇵 User in Tokyo"] --> GeoDNS

    GeoDNS -->|"EU IP (15 ms)"| LB_EU["⚖️ EU Load Balancer"]
    GeoDNS -->|"US IP (12 ms)"| LB_US["⚖️ US Load Balancer"]
    GeoDNS -->|"AP IP (18 ms)"| LB_AP["⚖️ AP Load Balancer"]
```

### Four Production DNS Superpowers

1. **GeoDNS & Latency-Based Routing:** Authoritative DNS checks where the resolver is located and returns the IP of the **closest healthy data center** (Berlin → Frankfurt, Tokyo → Singapore/Tokyo).
2. **DNS Health Checks & Multi-Region Failover:** Services like AWS Route 53 or Cloudflare monitor each region's `/healthz` endpoint. If US-East goes down, DNS stops returning the US-East IP (taking effect as soon as the short `TTL` expires).
3. **Anycast Routing (`1.1.1.1`, `8.8.8.8`):** Hundreds of DNS servers across the globe advertise the **exact same IP address** via BGP. Internet routers automatically send your DNS packet to the physically closest healthy server!
4. **UDP vs. TCP + Encryption (DoH / DoT) & DNSSEC:**
   - Standard DNS runs over **UDP port `53`** for speed (no 3-way handshake; single packet in, single packet out) and switches to **TCP port `53`** when responses exceed packet limits or during zone transfers.
   - **DoH (HTTPS, port 443)** and **DoT (TLS, port 853)** encrypt queries so ISPs or public Wi-Fi hotspots cannot snoop on or tamper with domains you visit.
   - **DNSSEC** adds cryptographic signatures (`RRSIG`) to DNS answers so attackers cannot forge fake IPs (**DNS cache poisoning**).

---

## 8. Common Pitfalls & Knowledge Check

### 4 Common DNS Mistakes to Avoid

| Mistake                                          | What Breaks                                                                           | Fix                                                                               |
| :----------------------------------------------- | :------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------- |
| **1. Migrating servers with a 24h TTL**          | Half your users keep hitting the shut-down old server for a full day.                 | Lower `TTL` to `60s` 24–48h **before** migration, then switch IPs.                |
| **2. Putting a `CNAME` on the root domain `@`**  | Breaks `MX` email delivery or violates DNS RFC rules on apex domains.                 | Use an `A`/`AAAA` record or provider **CNAME Flattening / ALIAS**.                |
| **3. Ignoring stale JVM / app-level caches**     | Backends keep sending traffic to replaced database/LB IPs even after DNS updates.     | Configure reasonable DNS cache TTLs in your runtime/HTTP client connection pools. |
| **4. Blocking Node's `libuv` pool via `lookup`** | High-concurrency services hit slow timeouts due to default 4-thread OS `getaddrinfo`. | Tune `UV_THREADPOOL_SIZE` or use `dns.resolve4()` with an async TTL cache.        |

### Test Your Understanding

<Quiz
  quiz-id="01-foundations-dns"
  title="DNS Lookup & Resolution Knowledge Check"
  description="Test your understanding of DNS hierarchy, recursive vs iterative queries, record types, TTL caching, and Node.js DNS APIs."
  :questions="[
    {
      id: 'dns-1',
      question: 'In a normal DNS lookup from your laptop, which server actually walks the Root -> TLD -> Authoritative tree when there is a cache miss?',
      options: [
        'Your web browser stub resolver',
        'The Recursive Resolver (such as your ISP, 1.1.1.1, or 8.8.8.8)',
        'The Root Nameserver',
        'The target web server hosting the website'
      ],
      answer: 1,
      hint: 'Your computer sends a recursive query to one nearby server that runs all the iterative errands.',
      explanation: 'Your device sends one recursive request to the Recursive Resolver. That resolver performs the iterative queries to Root, TLD, and Authoritative nameservers, caches the result, and returns the final IP.'
    },
    {
      id: 'dns-2',
      question: 'Which DNS record type maps an alias hostname (like www.example.com) to another domain name (like edge.cdn.net)?',
      options: ['A Record', 'AAAA Record', 'CNAME Record', 'MX Record'],
      answer: 2,
      hint: 'Think Canonical Name.',
      explanation: 'A CNAME (Canonical Name) record points one domain name to another domain name, which the resolver then follows until it obtains an A or AAAA IP address.'
    },
    {
      id: 'dns-3',
      question: 'Why does changing a DNS record sometimes appear to take hours for all users worldwide?',
      options: [
        'DNS uses slow satellite links to copy zone files across countries',
        'Existing recursive resolvers and browsers keep returning cached answers until the old TTL expires',
        'ISPs manually approve every domain edit once per day',
        'IPv4 addresses must be re-compiled into BGP every 24 hours'
      ],
      answer: 1,
      hint: 'Remember the sticky note expiration timer.',
      explanation: 'Authoritative servers update quickly, but caches around the world continue serving the previous answer until the old record Time to Live (TTL) counts down to zero.'
    },
    {
      id: 'dns-4',
      question: 'What is a key difference between dns.lookup() and dns.resolve4() in Node.js?',
      options: [
        'dns.lookup() uses the OS resolver (/etc/hosts + libuv threadpool), while dns.resolve4() sends direct network DNS queries and can return TTLs',
        'dns.resolve4() only works for IPv6 addresses',
        'dns.lookup() bypasses the operating system entirely',
        'dns.resolve4() reads /etc/hosts before querying the network'
      ],
      answer: 0,
      hint: 'Think about how Node talks to the OS vs sending raw DNS queries over the network.',
      explanation: 'dns.lookup() calls OS getaddrinfo() (honoring /etc/hosts and running on the libuv threadpool), whereas dns.resolve4() queries DNS servers directly over the network and supports { ttl: true }.'
    },
    {
      id: 'dns-5',
      question: 'Anycast DNS lets multiple geographically distributed servers share the exact same IP address so routers send queries to the nearest healthy node.',
      type: 'boolean',
      answer: true,
      hint: 'Think about how 1.1.1.1 and 8.8.8.8 feel fast everywhere on Earth.',
      explanation: 'True! Using BGP Anycast, dozens or hundreds of PoPs advertise the same IP address, and network routing automatically delivers each user query to the topologically closest node.'
    }
  ]"
/>

### Mastery Checklist

- [ ] I can trace a domain right-to-left (`api.example.com.`) across **Root → TLD → Authoritative** servers.
- [ ] I know the difference between a **Recursive** query and an **Iterative** query.
- [ ] I can choose between **`A`**, **`AAAA`**, **`CNAME`**, **`NS`**, **`MX`**, and **`TXT`** records.
- [ ] I understand how **4-layer caching + TTL** speeds up lookups and causes "propagation delay."
- [ ] I know when to use **`dns.lookup()`** vs. **`dns.resolve4()`** in Node.js and how **DoH** works with `fetch()`.

---

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/what-happens-when-you-type-google',
      title: 'What Happens When You Type Google.com',
      icon: '🌐',
      description: 'Follow the full journey after DNS: TCP handshake, TLS, HTTP, and rendering.'
    },
    {
      slug: '01-foundations/networking',
      title: 'Networking Fundamentals',
      icon: '📡',
      description: 'OSI layers, TCP vs UDP, TLS handshakes, HTTP/2, HTTP/3, and latency math.'
    },
    {
      slug: '01-foundations/load-balancing-algorithms',
      title: 'Load Balancing Algorithms',
      icon: '⚖️',
      description: 'See how traffic gets routed across servers after DNS returns an IP.'
    },
    {
      slug: '02-scalability/load-balancing',
      title: 'Load Balancing (Level 2)',
      icon: '🚦',
      description: 'L4 vs L7 balancing, health checks, and consistent hash rings.'
    },
    {
      slug: '04-caching/cdn-optimization',
      title: 'CDN Optimization',
      icon: '⚡',
      description: 'How Anycast DNS and edge PoPs slash global latency for users.'
    }
  ]"
/>

## Next Steps

- 🌐 **See What Happens Next:** [What Happens When You Type Google.com](./what-happens-when-you-type-google.md) — Follow the request from DNS lookup into TCP, TLS, and HTTP.
- 📡 **Master the Wire Layer:** [Networking Fundamentals](./networking.md) — Learn why DNS prefers UDP over TCP and how QUIC/HTTP3 builds on it.
- ⚖️ **After DNS Returns an IP:** [Load Balancing Algorithms](./load-balancing-algorithms.md) — Learn how the target cluster distributes incoming traffic.
