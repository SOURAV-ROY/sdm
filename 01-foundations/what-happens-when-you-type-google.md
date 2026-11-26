---
title: What Happens When You Type Google.com
prev: false
next: false
related:
  - foundations/dns-lookup
  - foundations/networking
  - foundations/high-level-architecture
  - foundations/load-balancing-algorithms
  - foundations/clustering-fundamentals
---

# 🔍 What Happens When You Type `google.com`?

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** Pressing **Enter** triggers a 5-stage relay across your browser, global DNS servers, encrypted network sockets, edge load balancers, and your GPU — all completing in **~100 milliseconds**.

Think of opening a website like ordering a custom printed book from a global courier:

1. **URL Check & HSTS** — Check the address and auto-upgrade to encrypted `https://`.
2. **DNS Lookup** — Look up the street address (`IP`) in local sticky notes before calling directory assistance.
3. **TCP + TLS Handshake** — Knock on the door (`SYN/ACK`) and seal a tamper-proof encrypted envelope (`TLS`).
4. **HTTP & Server Work** — Send `GET /`, hit the Load Balancer & backend, and stream back HTML/CSS/JS.
5. **Browser Rendering** — Parse HTML into a **DOM**, CSS into a **CSSOM**, build the **Render Tree**, lay out boxes, and paint pixels to your screen.

---

## The Big Picture (End-to-End Pipeline)

```mermaid
flowchart LR
    Enter["⌨️ Type google.com"] --> DNS["1. 🌐 DNS Lookup<br/>Name → IP"]
    DNS --> Handshake["2. 🔒 TCP + TLS<br/>Connect & Encrypt"]
    Handshake --> HTTP["3. ⚡ Edge LB & Server<br/>HTTP GET / → HTML"]
    HTTP --> Render["4. 🎨 Render Path<br/>DOM + CSSOM → Pixels"]
```

<div class="concept-grid">

<ConceptCard title="1. HSTS & DNS" icon="🌐" difficulty="beginner" :tags="['cache', 'ip']">
Upgrades HTTP to HTTPS locally via HSTS, then checks Browser → OS → Router → ISP caches to turn <code>google.com</code> into an IP.
</ConceptCard>

<ConceptCard title="2. TCP & TLS 1.3" icon="🔒" difficulty="beginner" :tags="['handshake', 'https']">
Opens a reliable socket (<code>SYN / SYN-ACK / ACK</code>) and exchanges encryption keys so traffic cannot be read or altered.
</ConceptCard>

<ConceptCard title="3. Edge LB & Origin" icon="⚖️" difficulty="beginner" :tags="['cdn', 'ttfb']">
Routes <code>GET /</code> to the nearest healthy data center, checks caches, and streams back the HTML document.
</ConceptCard>

<ConceptCard title="4. Critical Render Path" icon="🎨" difficulty="beginner" :tags="['dom', 'paint']">
Turns HTML into <strong>DOM</strong>, CSS into <strong>CSSOM</strong>, merges them into a <strong>Render Tree</strong>, computes layout, and paints pixels.
</ConceptCard>

</div>

---

## 1. URL Parsing, HSTS & DNS Resolution

First, the browser checks if `google.com` is on its **HSTS preload list** — if yes, it switches `http://` to `https://` _before sending a single packet_. Then it hunts for the server's IP address through four cache layers:

```mermaid
sequenceDiagram
    participant B as 💻 Browser
    participant OS as 🖥️ OS Cache
    participant R as 📡 Router
    participant ISP as 🏃 ISP Resolver
    participant DNS as 🌍 Root / TLD / Auth NS

    B->>B: 1. Check Browser DNS Cache
    alt Cache Miss
        B->>OS: 2. Check OS Cache & hosts file
        alt Cache Miss
            OS->>R: 3. Check Router Cache
            alt Cache Miss
                R->>ISP: 4. Ask Recursive Resolver
                alt Cache Miss
                    ISP->>DNS: 5. Walk Root → .com TLD → google.com NS
                    DNS-->>ISP: IP: 142.250.190.46 (TTL)
                end
                ISP-->>R: Return IP
            end
            R-->>OS: Return IP
        end
        OS-->>B: Return IP
    end
```

---

## 2. TCP Handshake, TLS Encryption & HTTP Request

Once the browser has `142.250.190.46`, it connects on port `443` (**HTTPS**), negotiates encryption keys, and requests the homepage:

```mermaid
sequenceDiagram
    participant C as 💻 Browser
    participant S as ⚖️ Google Edge LB / Server

    Note over C,S: 1. TCP 3-Way Handshake
    C->>S: SYN
    S-->>C: SYN-ACK
    C->>S: ACK

    Note over C,S: 2. TLS 1.3 Encryption
    C->>S: ClientHello + KeyShare
    S-->>C: ServerHello + Certificate + Finished

    Note over C,S: 3. HTTP Request & Response
    C->>S: GET / HTTP/2 (Host: www.google.com)
    S-->>C: 200 OK + HTML Stream
```

---

## 3. Critical Rendering Path (Bytes → Pixels)

Receiving HTML is not the end! Your browser builds two trees in parallel, combines them, and paints the screen:

```mermaid
flowchart TD
    HTML["📄 HTML Bytes"] --> DOM["🌳 DOM Tree"]
    CSS["🎨 CSS Styles"] --> CSSOM["🧩 CSSOM Tree"]
    JS["⚙️ JavaScript"] -.->|"Blocks DOM unless defer/async"| DOM
    JS -.->|"Can mutate styles"| CSSOM
    DOM --> Render["🌲 Render Tree<br/>(Visible Nodes Only)"]
    CSSOM --> Render
    Render --> Layout["📐 Layout<br/>(Exact x, y, width, height)"]
    Layout --> Paint["🖌️ Paint & Composite Pixels"]
```

> [!TIP]
> **Why `<script defer>` speeds up pages:** A plain `<script>` tag pauses HTML parsing while the browser downloads and executes JS. Adding `defer` lets HTML parsing finish smoothly and runs scripts in order right before `DOMContentLoaded`.

### Cold Visit vs. Warm Visit Latency

<MathFormula
  latex="T_{\text{load}} = T_{\text{DNS}} + T_{\text{TCP}} + T_{\text{TLS}} + T_{\text{TTFB}} + T_{\text{render}}"
  tooltip="Total page load time sums DNS lookup, TCP handshake, TLS negotiation, server Time-To-First-Byte, and browser parsing/painting."
  display
/>

<TradeOffTable
  left-title="Cold First Visit"
  left-tagline="Empty caches everywhere"
  right-title="Warm Repeat Visit"
  right-tagline="Cached DNS, TLS & assets"
  :rows="[
    {
      label: 'DNS Lookup',
      left: '20–80 ms (ISP resolver walks hierarchy)',
      right: '< 1 ms (Browser / OS cache hit)',
      why: 'Local TTL caches skip network lookups completely until the record expires.'
    },
    {
      label: 'TCP + TLS',
      left: '2–3 round trips (full handshake)',
      right: '0–1 round trip (Keep-Alive or TLS 0-RTT)',
      why: 'Warm HTTP/2 connections reuse open sockets without re-handshaking.'
    },
    {
      label: 'CSS / JS / Images',
      left: 'Fetched over network from CDN edge',
      right: 'Served from Browser Cache or Service Worker',
      why: 'Cache-Control headers keep static assets locally on your device.'
    }
  ]"
/>

---

## 4. JavaScript Code Examples & Live Simulator

### 4.1 Interactive Sandbox: Browser Navigation Timeline Simulator

Click **Run Code** to compare every millisecond of a **Cold Visit** versus a **Warm Cached Visit**:

<CodePlayground
  title="Browser Navigation Timing Simulator"
  description="Simulates Cold vs Warm visits across DNS, TCP, TLS, TTFB, and Critical Rendering Path."
  editor-height="360px"
  :code="[
    'function simulateVisit(label, { dnsCached, keepAlive, assetsCached }) {',
    '  const steps = [',
    '    { stage: \'URL + HSTS Check\', ms: 1 },',
    '    { stage: \'DNS Lookup\', ms: dnsCached ? 0.5 : 42 },',
    '    { stage: \'TCP 3-Way Handshake\', ms: keepAlive ? 0 : 18 },',
    '    { stage: \'TLS 1.3 Negotiation\', ms: keepAlive ? 0 : 18 },',
    '    { stage: \'HTTP GET / (Server TTFB)\', ms: 28 },',
    '    { stage: \'Download CSS/JS\', ms: assetsCached ? 2 : 35 },',
    '    { stage: \'DOM + CSSOM + Layout + Paint\', ms: 14 }',
    '  ];',
    '  let total = 0;',
    '  log(\'=== \' + label + \' ===\');',
    '  for (const s of steps) {',
    '    total += s.ms;',
    '    log(\'  • \' + s.stage + \': \' + s.ms + \' ms\');',
    '  }',
    '  log(\'  ✅ Pixels on screen in \' + total + \' ms\');',
    '}',
    '',
    'simulateVisit(\'Cold First Visit\', { dnsCached: false, keepAlive: false, assetsCached: false });',
    'log(\'\');',
    'simulateVisit(\'Warm Repeat Visit\', { dnsCached: true, keepAlive: true, assetsCached: true });'
  ].join('\n')"
/>

### 4.2 Real Browser Inspection: Performance Navigation Timing API

Run this snippet in your browser's DevTools Console on any webpage to inspect the **actual** DNS, TCP, TLS, TTFB, and DOM render timings:

```javascript
// measure-navigation.js — Inspect real browser timings via Performance API
function inspectPageLoadTimings() {
  const [nav] = performance.getEntriesByType("navigation");
  if (!nav) return console.warn("Navigation Timing API unavailable.");

  const timings = {
    dnsLookupMs: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
    tcpConnectMs: Math.round(nav.connectEnd - nav.connectStart),
    tlsHandshakeMs:
      nav.secureConnectionStart > 0
        ? Math.round(nav.connectEnd - nav.secureConnectionStart)
        : 0,
    ttfbMs: Math.round(nav.responseStart - nav.requestStart),
    domParseMs: Math.round(nav.domInteractive - nav.responseEnd),
    totalLoadMs: Math.round(nav.loadEventEnd - nav.startTime),
  };

  console.table(timings);
  return timings;
}

inspectPageLoadTimings();
```

---

## 5. Knowledge Check & Next Steps

<Quiz
  quiz-id="01-foundations-google-url"
  title="Browser Journey Knowledge Check"
  :questions="[
    {
      id: 'gg-1',
      question: 'In what order does your device check DNS caches before querying the internet?',
      options: [
        'Root Server -> OS -> Browser',
        'Browser -> OS -> Router -> ISP Recursive Resolver',
        'Authoritative Server -> Browser -> Router',
        'CDN -> CSSOM -> DNS'
      ],
      answer: 1,
      explanation: 'Lookups always check the closest, fastest caches first (Browser -> OS -> Router -> ISP) before querying Root, TLD, and Authoritative servers.'
    },
    {
      id: 'gg-2',
      question: 'What does HSTS do before the browser sends an HTTP request to google.com?',
      options: [
        'Compresses HTML images',
        'Automatically upgrades http:// to encrypted https:// locally',
        'Skips the TCP handshake completely',
        'Parses CSS into the CSSOM'
      ],
      answer: 1,
      explanation: 'HSTS forces browsers to use HTTPS immediately, preventing insecure plaintext HTTP redirects.'
    },
    {
      id: 'gg-3',
      question: 'Which two trees does the browser combine to build the Render Tree?',
      options: [
        'DNS Tree + TCP Tree',
        'DOM Tree + CSSOM Tree',
        'Heap Tree + Stack Tree',
        'TLS Tree + CDN Tree'
      ],
      answer: 1,
      explanation: 'The browser merges HTML structure (DOM) and CSS styles (CSSOM) into the Render Tree before running Layout and Paint.'
    },
    {
      id: 'gg-4',
      question: 'Why can a plain synchronous script tag in the HTML head slow down first paint?',
      options: [
        'It deletes browser DNS caches',
        'It blocks HTML parsing while the script downloads and executes',
        'It resets the TCP connection',
        'It turns UDP into TCP'
      ],
      answer: 1,
      explanation: 'Synchronous script tags pause DOM construction until executed; async or defer prevents blocking.'
    },
    {
      id: 'gg-5',
      question: 'Opening a new TCP + TLS connection takes extra round trips before the browser can send HTTP GET /.',
      type: 'boolean',
      answer: true,
      explanation: 'True — TCP 3-way handshake and TLS negotiation add round-trip latency on cold connections.'
    }
  ]"
/>

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/dns-lookup',
      title: 'DNS Lookup & Resolution',
      icon: '🔍',
      description: 'Deep dive into Root, TLD, Authoritative NS, and TTL caching.'
    },
    {
      slug: '01-foundations/networking',
      title: 'Networking in System Design',
      icon: '🌐',
      description: 'TCP vs UDP, TLS handshakes, HTTP/2, HTTP/3, and latency math.'
    },
    {
      slug: '01-foundations/high-level-architecture',
      title: 'High-Level System Architecture',
      icon: '🏗️',
      description: 'What happens inside the backend after the request reaches the Load Balancer.'
    },
    {
      slug: '01-foundations/load-balancing-algorithms',
      title: 'Load Balancing Algorithms',
      icon: '⚖️',
      description: 'How Google edge load balancers pick a healthy server.'
    }
  ]"
/>

<!-- This page opts out of prev/next, which hides VitePress' doc footer. Place the edit link explicitly. -->
<SuggestEdit />
