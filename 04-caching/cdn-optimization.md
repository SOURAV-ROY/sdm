---
title: Scaling & Optimizing CDNs for Media
related:
  - caching/README
  - caching/caching
  - foundations/dns-lookup
  - scalability/load-balancing
  - case-studies/03-netflix-video-streaming
---

<script setup>
const cdnPlaygroundCode = `// Interactive Media CDN Optimizer Simulator
// Demonstrates: 1) Cache Key Normalization (Width Snapping + Format Buckets)
//               2) Origin Shield Egress Savings
//               3) Signed URL Expiry Bucketing & Tamper Detection
// Click "Run Code" to observe hit-rate and origin bandwidth savings!

const WIDTH_BUCKETS = [320, 640, 1024, 1600];

function snapWidth(rawWidth) {
  const w = Math.max(100, Number(rawWidth) || 800);
  return WIDTH_BUCKETS.find((b) => b >= w) || WIDTH_BUCKETS[WIDTH_BUCKETS.length - 1];
}

function negotiateFormat(acceptHeader = "") {
  if (acceptHeader.includes("image/avif")) return "avif";
  if (acceptHeader.includes("image/webp")) return "webp";
  return "jpeg";
}

function formatSizeKb(fmt, width) {
  const basePixels = (width / 1000) * 180; // baseline JPEG KB
  const ratio = fmt === "avif" ? 0.32 : fmt === "webp" ? 0.48 : 1.0;
  return Math.round(basePixels * ratio);
}

// Simulate 8 real shopper requests with slightly different devices & query params
const incomingRequests = [
  { path: "/shoes/hero.jpg", w: 375, accept: "image/avif,image/webp,*/*", utm: "fb" },
  { path: "/shoes/hero.jpg", w: 390, accept: "image/avif,image/webp,*/*", utm: "ig" },
  { path: "/shoes/hero.jpg", w: 412, accept: "image/avif,image/webp,*/*", utm: "x" },
  { path: "/shoes/hero.jpg", w: 360, accept: "image/webp,*/*", utm: "email" },
  { path: "/shoes/hero.jpg", w: 620, accept: "image/webp,*/*", utm: "" },
  { path: "/shoes/hero.jpg", w: 1280, accept: "image/avif,image/webp,*/*", utm: "" },
  { path: "/shoes/hero.jpg", w: 1440, accept: "image/avif,image/webp,*/*", utm: "ref" },
  { path: "/shoes/hero.jpg", w: 1440, accept: "image/avif,image/webp,*/*", utm: "ads" },
];

function runSimulation(normalized) {
  const edgeCache = new Set();
  let hits = 0, misses = 0, edgeBytesKb = 0, originFetchBytesKb = 0;

  for (const req of incomingRequests) {
    const fmt = negotiateFormat(req.accept);
    const width = normalized ? snapWidth(req.w) : req.w;
    // Unnormalized CDNs often leak utm params or raw width into the cache key
    const cacheKey = normalized
      ? req.path + "?w=" + width + "&fmt=" + fmt
      : req.path + "?w=" + req.w + "&fmt=" + fmt + "&utm=" + req.utm;

    const payloadKb = formatSizeKb(fmt, width);
    edgeBytesKb += payloadKb;

    if (edgeCache.has(cacheKey)) {
      hits++;
    } else {
      misses++;
      edgeCache.add(cacheKey);
      originFetchBytesKb += 4800; // Unoptimized 4.8MB original from S3 on every cache miss!
    }
  }
  return {
    uniqueCachedKeys: edgeCache.size,
    hits,
    misses,
    hitRate: ((hits / incomingRequests.length) * 100).toFixed(1) + "%",
    originEgressMb: (originFetchBytesKb / 1024).toFixed(1) + " MB",
    edgeServedKb: edgeBytesKb + " KB",
  };
}

log("=== 1. Cache Key Normalization (8 Mobile/Desktop Requests) ===");
log("Naive Key (raw width + utm):", runSimulation(false));
log("Normalized (snapped + clean):", runSimulation(true));

// 2. Origin Shield Simulation across 6 Global POPs on a viral 10MB asset
function simulateGlobalBurst(assetMb, numPops, useOriginShield) {
  const originReads = useOriginShield ? 1 : numPops;
  return {
    popsMissingSimultaneously: numPops,
    originRequests: originReads,
    totalS3EgressMb: assetMb * originReads,
  };
}

log("\\n=== 2. Origin Shield Effect (6 Global POPs Miss Simultaneously on 10MB Video Chunk) ===");
log("Without Origin Shield:", simulateGlobalBurst(10, 6, false));
log("With Origin Shield:   ", simulateGlobalBurst(10, 6, true));

// 3. Bucketed Signed URL Expiry (allows Edge caching while expiring access)
function bucketExpiry(nowSec, ttlSec = 3600, windowSec = 300) {
  return Math.ceil((nowSec + ttlSec) / windowSec) * windowSec;
}
log("\\n=== 3. Signed URL Expiry Bucketing (5-min Cache Window) ===");
log("User A at t=1001s -> exp=" + bucketExpiry(1001));
log("User B at t=1142s -> exp=" + bucketExpiry(1142) + " (same signature -> Edge Cache HIT!)");`;
</script>

# ☁️ Scaling & Optimizing CDNs for Media

<DifficultyBadge level="intermediate" />

> Delivering high-resolution images and 4K video worldwide in milliseconds — while protecting origin storage and slashing egress bills by 90%+.

::: info Prerequisites
This guide builds on **[Caching Overview →](./README.md)** and **[Caching Patterns & Internals →](./caching.md)**.
:::

A **Content Delivery Network (CDN)** places hundreds of **Edge Points of Presence (POPs)** close to end users via **Anycast BGP routing**. Serving small HTML or JSON is straightforward — serving **heavy media** (10MB smartphone photos, 4K video streams, software binaries) at global scale introduces three massive engineering bottlenecks: **tail latency across oceans**, **cloud egress bandwidth cost**, and **cache fragmentation across thousands of device viewports**.

::: tip TL;DR — The Media CDN Optimization Playbook

- **Transform & Compress at the Edge:** Store a single master image in S3; use Edge Workers to resize dynamically and serve **`AVIF`** (`~68%` smaller) or **`WebP`** (`~52%` smaller) based on the browser's `Accept` header.
- **Normalize Cache Keys:** Snap arbitrary pixel widths to discrete breakpoints (`320, 640, 1024, 1600`) and strip tracking query parameters (`?utm_*`) so Edge Cache Hit Rates stay above `95%`.
- **Add an Origin Shield (Tiered Caching):** Place a regional mid-tier cache in front of S3 so 200 global Edge POPs collapsing on a viral launch fetch the master file from Origin **once**, not 200 times.
- **Stream Video via ABR Chunks (HLS / DASH):** Split videos into immutable `2s–6s` `.m4s` segments (`max-age=31536000, immutable`) paired with short-TTL `.m3u8` manifests.
  :::

---

## 1. Global Edge Topology, Anycast & Origin Shielding

When a user in Tokyo requests an image hosted in `us-east-1` (Virginia), physics alone imposes ~180–250ms of speed-of-light RTT plus TCP/TLS handshakes if the request crosses the ocean. A CDN terminates TLS at the **nearest Edge POP** (`~5–15ms`), returning cached bytes immediately.

### Origin Offload Ratio

CDN effectiveness is measured by **Origin Offload** — the percentage of edge-delivered bytes (`B_e`) served without fetching from your origin bucket (`B_o`):

<MathFormula
  latex="Offload = 1 - \frac{B_o}{B_e}"
  display
  tooltip="Origin Offload measures the fraction of total edge-delivered traffic (B_e) absorbed by CDN caches rather than fetched from origin (B_o)."
/>

If users download `100 TB/month` from Edge POPs and only `2 TB/month` triggers misses back to S3, your Origin Offload is **`98%`**.

### Why You Need an Origin Shield (Mid-Tier Cache)

Without tiered caching, when a breaking news hero image or product launch goes live, **200+ Edge POPs worldwide** miss at the exact same moment and slam your S3 origin independently. Adding an **Origin Shield** (a high-capacity regional tier near S3) collapses all 200 POP misses into **1 origin fetch** (and leverages **Request Collapsing** if requests arrive simultaneously).

Explore how **Anycast routing** chooses the nearest POP and compares **Cache HIT**, **Cache MISS**, and **Direct Origin** latency across cities below:

<ClientOnly>
  <CDN />
</ClientOnly>

```mermaid
flowchart LR
    U1["Mobile User (Tokyo)"] -->|"5ms Anycast"| P1["Tokyo Edge POP"]
    U2["Desktop User (London)"] -->|"6ms Anycast"| P2["London Edge POP"]

    P1 -->|"Edge MISS -> Fetch Once"| SH["Origin Shield<br/>(Mid-Tier Regional Cache)"]
    P2 -->|"Edge MISS -> Collapses Here"| SH

    SH -->|"Single Origin Fetch (1x)"| S3[("Master Origin<br/>S3 Bucket (10MB Masters)")]
```

---

## 2. Edge Image Optimization & Cache Key Normalization

Uploading pre-resized thumbnails for every possible phone, tablet, and Retina screen (`1x`, `2x`, `3x`) bloats storage pipelines. Modern teams store **one master image** in S3 and run **Edge Compute Workers** (Cloudflare Workers, CloudFront Functions + Lambda@Edge, Fastly Compute) to transform images on first request and cache the tiny result.

### The 3 Edge Image Levers

1. **Content Negotiation (`AVIF` / `WebP` / `JPEG`):** Inspect the `Accept` header. Serving **AVIF** or **WebP** instead of legacy JPEG/PNG cuts payload weight by **50%–85%** at equal perceptual quality.
2. **Width Snapping (Preventing Cache Explosion):** Never resize to arbitrary `?w=373` vs `?w=375` pixel requests — an infinite set of URLs kills cache hit ratios! Snap widths up to canonical buckets (`[320, 640, 1024, 1600]`).
3. **Clean Cache Keys (Avoid `Vary: User-Agent`):** Using `Vary: User-Agent` creates tens of thousands of redundant cache entries per browser version. Instead, strip `utm_*` marketing parameters and normalize the cache key to `(pathname, snapped_width, negotiated_format)`.

```mermaid
flowchart TD
    REQ["Request: GET /hero.jpg?w=375&utm=fb<br/>Accept: image/avif,image/webp,*/*"] --> NORM["Edge Normalizer Worker<br/>1. Strip utm_* params<br/>2. Snap w=375 -> 640<br/>3. Bucket format -> avif"]
    NORM --> KEY["Canonical Cache Key:<br/>/hero.jpg?w=640&fmt=avif"]
    KEY --> HIT{"Edge Cache<br/>Hit?"}
    HIT -->|"Yes (~8ms)"| RET["Serve 24KB AVIF<br/>(Cache-Control: immutable)"]
    HIT -->|"No (~120ms first time)"| WORK["Transform from Origin Master<br/>-> Store in Edge + Shield"]
    WORK --> RET
```

---

## 3. Adaptive Bitrate Video Streaming (HLS & MPEG-DASH)

Serving a 2GB `.mp4` file over HTTP wastes gigabytes when users watch 20 seconds and close the tab, and stalls completely whenever mobile signal drops from 5G to 3G.

Video platforms (**Netflix, YouTube, Twitch**) use **Adaptive Bitrate Streaming (ABR)** via **HLS (`.m3u8`)** or **MPEG-DASH (`.mpd`)**:

1. **Chunking:** The transcoder splits video into **`2s–6s` immutable segments** (`.m4s` / `.ts`) across multiple quality tiers (`360p`, `720p`, `1080p`, `4K`).
2. **Master & Media Playlists:** Lightweight manifest files list segment URLs and bitrates.
3. **Client-Side Adaptation:** The player measures download speed per chunk and automatically upgrades or steps down quality on the _next_ 4-second segment with zero rebuffering.
4. **Split CDN TTL Policy:**
   - **Segments (`.m4s`):** Never change once encoded → `Cache-Control: public, max-age=31536000, immutable` (`99%+` hit rate, supports HTTP `Range` requests for instant seeking).
   - **Live Manifest (`.m3u8`):** Appends new segments every few seconds → short `max-age=1` or `2` seconds!

```mermaid
sequenceDiagram
    autonumber
    participant Player as Video Player (Client)
    participant Edge as CDN Edge POP
    participant Origin as Packaging Origin

    Player->>Edge: GET /stream/live.m3u8
    Edge->>Origin: Fetch latest manifest (TTL = 2s)
    Origin-->>Edge: Playlist [seg_101, seg_102]
    Edge-->>Player: Return manifest

    Note over Player,Edge: Fast Wi-Fi -> Fetch 1080p immutable chunk
    Player->>Edge: GET /1080p/seg_101.m4s
    Edge-->>Player: 200 OK (Cached forever, immutable)

    Note over Player,Edge: Bandwidth drops to 3G -> Step down seamlessly
    Player->>Edge: GET /480p/seg_102.m4s
    Edge-->>Player: 200 OK (Zero buffering stall!)
```

---

## 4. `Cache-Control` Headers, Invalidations & Edge Security

### Production `Cache-Control` Recipes

| Media Asset Type                                             | Recommended `Cache-Control` Header                               | Why                                                                              |
| :----------------------------------------------------------- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| **Fingerprinted Assets & HLS Segments** (`/app.8f2a9c.avif`) | `public, max-age=31536000, immutable`                            | Filename changes when content changes; zero revalidation needed for 1 year.      |
| **Mutable Public Media** (`/avatars/team-logo.webp`)         | `public, max-age=300, stale-while-revalidate=86400`              | Serves cached asset immediately while silently refreshing in the background.     |
| **Private / Paid User Media** (`/invoices/123.pdf`)          | `private, no-store` (or Signed CDN URL + `private, max-age=300`) | Prevents shared proxy/CDN caches from leaking confidential files to other users. |

### Cache Purging Strategies: Versioning vs. Surrogate-Key Purge

<TradeOffTable
  left-title="Content-Hashed URLs (Immutable)"
  left-tagline="Bake file hash into URL (/hero.9a3f1c.avif)"
  right-title="Surrogate-Key Edge Purge"
  right-tagline="Keep static URL + tag responses (product:42)"
  :rows="[
    { label: 'Cache Invalidation Effort', left: 'Zero — new version gets a brand-new URL', right: 'Requires calling CDN Purge API on updates', why: 'Immutable URLs avoid distributed purge propagation races across 300+ global POPs completely.' },
    { label: 'Update Propagation Speed', left: 'Instant on HTML/API rollout; old URLs stay valid for in-flight pages', right: 'Fast (~150ms–2s global purge) once tag invalidation finishes', why: 'During rolling deploys, users holding an older HTML page still load the matching hashed assets cleanly.' },
    { label: 'URL Stability (SEO / External Links)', left: 'URL changes whenever bytes change', right: 'Preserves clean permanent URLs (/catalog/shoe.jpg)', why: 'Public product links or email embeds shared externally often require a stable canonical URL.' },
    { label: 'Multi-Variant Cleanup', left: 'Each new hash caches cleanly on demand', right: 'One Surrogate-Key purge wipes all 320/640/1024 AVIF & WebP variants at once', why: 'Tagging every transformed size with product:42 lets you invalidate an entire product gallery in one API call.' }
  ]"
/>

```mermaid
flowchart LR
    UP["Image Updated for Product #42"] --> CHOICE{"Invalidation Pattern?"}
    CHOICE -->|"Immutable Hash URL"| V1["Publish /p42.9f2a1.avif<br/>(Zero purge, 1yr max-age)"]
    CHOICE -->|"Surrogate-Key Tag"| V2["POST /cdn/purge tag='product:42'<br/>(Clears 320/640/1024 AVIF & WebP)"]
```

---

## 5. JavaScript / Node.js Examples + Live Browser Playground

### A. Edge Worker: Width Snapping, `AVIF`/`WebP` Negotiation & Cache Normalization

This Cloudflare Worker pattern protects your Edge cache from parameter fragmentation while transforming raw S3 masters into compact modern formats:

```javascript
// Runs directly on CDN Edge Nodes (Cloudflare Workers / V8 Isolate)
const WIDTH_BUCKETS = [320, 640, 1024, 1600];

function snapWidth(rawParam) {
  const parsed = Number.parseInt(rawParam ?? "800", 10);
  const clamped = Number.isFinite(parsed)
    ? Math.min(2000, Math.max(100, parsed))
    : 800;
  return (
    WIDTH_BUCKETS.find((bucket) => bucket >= clamped) ??
    WIDTH_BUCKETS[WIDTH_BUCKETS.length - 1]
  );
}

function pickFormat(acceptHeader = "") {
  if (acceptHeader.includes("image/avif")) return "avif";
  if (acceptHeader.includes("image/webp")) return "webp";
  return "jpeg";
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const width = snapWidth(url.searchParams.get("w"));
    const format = pickFormat(request.headers.get("Accept") || "");

    // Strip marketing params (?utm_*) and build one canonical Edge cache key
    const canonicalKey = `https://media-cache.internal${url.pathname}?w=${width}&fmt=${format}`;
    const originUrl = `https://my-s3-origin-bucket.example.com${url.pathname}`;

    const response = await fetch(originUrl, {
      cf: {
        cacheEverything: true,
        cacheKey: canonicalKey,
        cacheTtlByStatus: { "200-299": 31536000, 404: 60, "500-599": 0 },
        image: { width, format, quality: 82 },
      },
    });

    const headers = new Headers(response.headers);
    if (response.ok) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      headers.set("Vary", "Accept");
    }
    return new Response(response.body, { status: response.status, headers });
  },
};
```

### B. Node.js HMAC Signed Media URLs (With Cache-Friendly Expiry Bucketing)

Generating per-second `exp` timestamps destroys Edge caching because every user gets a different URL and signature! Rounding `exp` up to **5-minute (`300s`) buckets** lets thousands of authorized viewers share the same CDN cache entry while still expiring links securely:

```javascript
import crypto from "node:crypto";

const CDN_SIGNING_SECRET =
  process.env.CDN_SIGNING_SECRET || "replace-in-production";

/**
 * Create a tamper-proof signed CDN URL whose expiration snaps to 5-minute buckets
 * so authorized users still hit the shared Edge cache.
 */
export function signMediaUrl(
  pathName,
  { width = 800, ttlSec = 3600, bucketSec = 300 } = {}
) {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = Math.ceil((nowSec + ttlSec) / bucketSec) * bucketSec;
  const payload = `${pathName}|w=${width}|exp=${exp}`;
  const sig = crypto
    .createHmac("sha256", CDN_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");

  return `https://cdn.example.com${pathName}?w=${width}&exp=${exp}&sig=${sig}`;
}

/**
 * Verify signature in constant time (prevents timing side-channel leaks).
 */
export function verifyMediaUrl(rawUrl) {
  const url = new URL(rawUrl);
  const exp = Number(url.searchParams.get("exp"));
  const width = Number(url.searchParams.get("w"));
  const sig = url.searchParams.get("sig") || "";

  if (!Number.isFinite(exp) || Date.now() / 1000 > exp) {
    return { valid: false, reason: "EXPIRED" };
  }

  const payload = `${url.pathname}|w=${width}|exp=${exp}`;
  const expectedSig = crypto
    .createHmac("sha256", CDN_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  return { valid: true, width, exp };
}
```

### C. Try It Live in Your Browser: Media CDN Optimizer Simulator

Click **Run Code** below to compare **Naive Cache Keys** (raw viewport pixels + `?utm_*` parameters) against **Normalized Cache Keys** (`AVIF`/`WebP` buckets + snapped widths), inspect **Origin Shield** bandwidth savings across 6 POPs, and verify **Signed URL Expiry Bucketing**.

<CodePlayground
  title="Media CDN Key Normalization & Origin Shield Simulator"
  description="Simulate device width snapping, tracking-param stripping, Origin Shield collapse, and bucketed signed URLs."
  :code="cdnPlaygroundCode"
  editorHeight="340px"
/>

---

## 6. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="Global E-Commerce Product Galleries" icon="🛍️" difficulty="intermediate" :tags="['avif', 'width-snapping', 'surrogate-keys']">
Store one high-res product photo in S3, snap device widths into 4 Edge buckets, negotiate <strong>AVIF/WebP</strong> on the fly, and purge all variants globally in &lt;150ms via <code>Surrogate-Key</code> when inventory photos change.
</ConceptCard>

<ConceptCard title="Live Sports & OTT Video Streaming" icon="📺" difficulty="advanced" :tags="['hls', 'abr', 'origin-shield']">
Stream millions of concurrent viewers using <strong>HLS/DASH</strong> <code>4s</code> immutable video segments cached at the Edge behind an <strong>Origin Shield</strong>, while keeping live <code>.m3u8</code> playlists on a 1–2 second TTL.
</ConceptCard>

<ConceptCard title="Social UGC & Profile Avatars" icon="📱" difficulty="intermediate" :tags="['edge-resize', 'immutable', 'ugc']">
Generate thumbnails, feed cards, and Retina avatars dynamically at the Edge from user-uploaded originals, attaching content-hashed filenames so mobile feeds hit <code>max-age=1y, immutable</code>.
</ConceptCard>

<ConceptCard title="News & Viral Launch Hero Media" icon="📰" difficulty="intermediate" :tags="['swr', 'request-collapsing', 'burst']">
Pair <code>stale-while-revalidate</code> with Edge <strong>Request Collapsing</strong> and Origin Shielding so sudden traffic spikes during breaking news never trigger thundering herds against origin servers.
</ConceptCard>

<ConceptCard title="Private SaaS Docs & Paid Media" icon="🔐" difficulty="advanced" :tags="['hmac', 'signed-urls', 'hotlink-guard']">
Issue HMAC-signed URLs with 5-minute bucketed expiration windows at Edge POPs to enforce paywalls and tenant access without sacrificing CDN hit rates or origin offload.
</ConceptCard>

<ConceptCard title="Game Patches & Large Binary Mirrors" icon="🎮" difficulty="intermediate" :tags="['byte-range', 'egress-offload', 'tcp']">
Enable HTTP <code>Accept-Ranges</code> byte-range caching at Edge POPs so resumable multi-gigabyte patch downloads serve from regional caches instead of paying costly S3 cross-region egress.
</ConceptCard>

</div>

---

## 7. Production Pitfalls, Checklist & Knowledge Check

::: warning Production Pitfalls to Guard Against

1. **Fragmenting Cache with `Vary: User-Agent` or Raw Widths:** Never vary edge cache keys on full `User-Agent` strings or unbucketed `?w=` parameters — you will plummet from `98%` hit rate to `<10%` and hammer S3.
2. **Query-String Cache Busting (`?utm_source=...`, `?fbclid=...`):** Configure your CDN to ignore marketing/analytics parameters when computing cache keys, otherwise every ad click creates a duplicate origin fetch.
3. **Per-Second Signed URLs:** Computing `exp = now + 3600` per request creates unique URLs per second per user. Always quantize `exp` to fixed time windows (`5–15 min` buckets) if edge caching is desired.
4. **Skipping Origin Shield on Global Launches:** Without a mid-tier shield, 200+ POPs warming a cold 4K segment simultaneously multiply your S3 egress bill by 200×.
   :::

- [ ] I understand how **Anycast POPs** and **Origin Shielding** reduce both latency and S3 egress cost.
- [ ] I know how **width snapping**, **`AVIF/WebP` negotiation**, and **query-string stripping** protect Edge hit ratios.
- [ ] I can explain **HLS/DASH Adaptive Bitrate Streaming** and why manifests and `.m4s` segments use opposite TTLs.
- [ ] I can implement **cache-friendly HMAC signed URLs** and choose between **content-hashed URLs** and **Surrogate-Key purges**.

<Quiz
  quiz-id="04-caching-cdn-optimization"
  title="Media CDN Optimization Knowledge Check"
  :questions="[
    {
      id: 'cdn-1',
      question: 'Why should an image optimization Edge Worker snap ?w=375 and ?w=390 to a shared bucket like w=640 instead of caching every exact pixel width?',
      options: [
        'Browsers refuse to render images whose width is not a multiple of 64',
        'Arbitrary pixel widths fragment the CDN cache key across thousands of variants, tanking the Edge hit rate and hitting origin repeatedly',
        'S3 rejects query strings unless widths are sorted',
        'AVIF only compresses widths divisible by 320'
      ],
      answer: 1,
      explanation: 'Snapping viewport widths into a few canonical buckets (e.g. 320, 640, 1024, 1600) maximizes Edge cache reuse across different phone screens.'
    },
    {
      id: 'cdn-2',
      question: 'What problem does adding an Origin Shield (tiered mid-tier cache) solve for global media delivery?',
      options: [
        'It replaces TLS encryption between the browser and Edge POP',
        'It collapses simultaneous cache misses from 200+ Edge POPs into a single origin fetch instead of hammering S3 200 times',
        'It converts MP4 videos into PNG sprite sheets automatically',
        'It disables Cache-Control headers on static files'
      ],
      answer: 1,
      explanation: 'An Origin Shield sits between distributed Edge POPs and your origin bucket so cold global misses coalesce regionally before reaching origin.'
    },
    {
      id: 'cdn-3',
      question: 'In live HLS video streaming, why do .m4s media segments use immutable 1-year caching while the .m3u8 playlist uses a 1-2 second TTL?',
      options: [
        'Because players only cache playlists in localStorage',
        'Because encoded chunks never change once written, whereas live playlists update continuously as new chunks are appended',
        'Because CDNs cannot cache files ending in .m3u8 for more than 2 seconds',
        'Because .m4s segments contain user passwords'
      ],
      answer: 1,
      explanation: 'Splitting TTLs lets CDNs cache 99%+ of heavy video bytes forever while keeping live playlist updates fresh.'
    },
    {
      id: 'cdn-4',
      question: 'Why does generating a fresh per-second expiration timestamp (exp = now + 3600) on signed CDN URLs hurt cache hit ratios?',
      options: [
        'SHA-256 signatures fail whenever exp is odd',
        'Every second produces a distinct URL and signature, preventing different users from sharing the same Edge cache entry',
        'Browsers reject signed URLs shorter than 24 hours',
        'Origin servers ignore query parameters on signed URLs'
      ],
      answer: 1,
      explanation: 'Bucketing expiry timestamps into 5-15 minute windows gives nearby requests identical URLs and HMAC signatures so they share the Edge cache.'
    },
    {
      id: 'cdn-5',
      question: 'Adding Vary: User-Agent on CDN image responses is a best practice for maximizing Edge Cache Hit Ratio.',
      type: 'boolean',
      answer: false,
      explanation: 'False — User-Agent has thousands of subtle version permutations that shatter CDN hit rates. Use normalized Accept buckets (avif/webp/jpeg) instead.'
    }
  ]"
/>

<RelatedConcepts
  :related="[
    {
      slug: '04-caching/README',
      title: 'Caching Overview',
      icon: '⚡',
      description: 'Multi-tier caching hierarchy, Cache-Aside vs Write-Through, and stampede defense.'
    },
    {
      slug: '04-caching/caching',
      title: 'Caching Patterns & Internals',
      icon: '🧠',
      description: 'Consistent hashing, XFetch early expiry, Redis Cluster, and LRU/LFU internals.'
    },
    {
      slug: '01-foundations/dns-lookup',
      title: 'DNS Resolution & Anycast',
      icon: '🌐',
      description: 'How DNS and Anycast BGP steer users to the nearest CDN Edge POP.'
    },
    {
      slug: '02-scalability/load-balancing',
      title: 'Load Balancing',
      icon: '⚖️',
      description: 'Distributing origin and reverse-proxy traffic behind the CDN.'
    },
    {
      slug: '08-case-studies/03-netflix-video-streaming',
      title: 'Case Study: Video Streaming',
      icon: '🎬',
      description: 'End-to-end architecture for ABR encoding, Open Connect CDNs, and global playback.'
    }
  ]"
/>

---

➡️ **Next:** [Level 5 — Messaging & Queues →](../05-messaging/README.md)
