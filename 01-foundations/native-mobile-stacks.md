---
title: Native Mobile Stacks — React Native vs. Flutter vs. Kotlin
related:
  - foundations/high-level-architecture
  - foundations/networking
  - foundations/authentication-authorization
  - foundations/design-patterns
  - foundations/system-design-patterns
---

<script setup>
const mobileStackPlaygroundCode = `// Interactive Mobile Stack Recommender & Offline-First Sync Simulator
// Click "Run Code" to score mobile stacks for 4 real scenarios
// and trace an Offline-First Outbox syncing over a flaky cellular connection!

// === 1. Mobile Stack Decision Engine ===
function evaluateMobileStack({
  platforms = "both",        // "android-only" | "both"
  reactTsTeam = false,
  customPixelUi = false,
  dayOneOsHardware = false,
  shareLogicNativeUi = false,
}) {
  if (platforms === "android-only") {
    return { stack: "Kotlin (Jetpack Compose)", reason: "Official native Android stack with zero cross-platform overhead." };
  }
  if (shareLogicNativeUi) {
    return { stack: "Kotlin Multiplatform (KMP) + SwiftUI/Compose", reason: "Shares networking/domain logic while keeping 100% native platform UIs." };
  }
  if (dayOneOsHardware) {
    return { stack: "Native Per-Platform (Kotlin + Swift)", reason: "Direct access to Camera/AR/Metal/SDKs without bridge or engine overhead." };
  }
  if (reactTsTeam && !customPixelUi) {
    return { stack: "React Native (TypeScript)", reason: "Maximizes React/TS code sharing, hiring velocity, and fast OTA JS fixes." };
  }
  if (customPixelUi) {
    return { stack: "Flutter (Dart)", reason: "Impeller/Skia renders identical custom brand UI at 60/120 FPS on iOS & Android." };
  }
  return { stack: "React Native or Flutter", reason: "Both cover iOS + Android cleanly; pick based on TS vs. Dart preference." };
}

log("=== 1. Mobile Stack Architecture Evaluator ===");
log("Case A (SaaS web React team):", evaluateMobileStack({ platforms: "both", reactTsTeam: true }));
log("Case B (Custom-UI FinTech):", evaluateMobileStack({ platforms: "both", customPixelUi: true }));
log("Case C (AR Camera Editor):  ", evaluateMobileStack({ platforms: "both", dayOneOsHardware: true }));
log("Case D (Bank KMP Hybrid):   ", evaluateMobileStack({ platforms: "both", shareLogicNativeUi: true }));

// === 2. Offline-First Outbox Sync Simulator (Cellular Flakiness) ===
class OfflineOutboxClient {
  constructor() {
    this.localFeed = [{ id: "post-1", likes: 10, likedByMe: false }];
    this.outbox = [];
    this.online = false;
    this.serverSeenKeys = new Set(); // Idempotency deduplication on backend
  }

  setOnline(status) {
    this.online = status;
    log("  Network state ->", status ? "ONLINE (5G)" : "OFFLINE (Subway Tunnel)");
  }

  // Optimistic UI update + durable local Outbox entry
  toggleLikeOfflineFirst(postId) {
    const post = this.localFeed.find((p) => p.id === postId);
    post.likedByMe = true;
    post.likes++;
    const mutation = {
      idempotencyKey: "mut-" + postId + "-" + (this.outbox.length + 1),
      action: "LIKE_POST",
      postId,
    };
    this.outbox.push(mutation);
    log("  Optimistic UI updated immediately (likes=" + post.likes + ") | Queued:", mutation.idempotencyKey);
  }

  flushOutbox() {
    if (!this.online) return log("  Still offline — keeping", this.outbox.length, "item(s) safely in SQLite outbox.");
    while (this.outbox.length > 0) {
      const job = this.outbox[0];
      if (!this.serverSeenKeys.has(job.idempotencyKey)) {
        this.serverSeenKeys.add(job.idempotencyKey);
        log("  Synced to API:", job.action, "| Key:", job.idempotencyKey);
      } else {
        log("  Deduplicated duplicate retry:", job.idempotencyKey);
      }
      this.outbox.shift();
    }
    log("  Outbox empty! All mobile mutations safely synced.");
  }
}

log("\\n=== 2. Mobile Offline-First Outbox Sync ===");
const mobile = new OfflineOutboxClient();
mobile.setOnline(false);
mobile.toggleLikeOfflineFirst("post-1");
mobile.flushOutbox();
mobile.setOnline(true);
mobile.flushOutbox();`;
</script>

# 📱 Native Mobile Apps: React Native vs. Flutter (Dart) vs. Kotlin — Complete Guide

<DifficultyBadge level="beginner" />

> **The core idea in one sentence:** There is no single "best" mobile framework — **React Native** lets web React/TypeScript teams drive native OS widgets, **Flutter (Dart)** renders pixel-identical custom UI with its own GPU engine, and **Kotlin (+ Swift / KMP)** delivers zero-abstraction native fidelity and Day-1 OS API access.

Think of building iOS and Android apps like expanding a restaurant brand:

- **React Native** shares one TypeScript/React recipe book that hires local native chefs (`UIKit` on iOS, `Android View` on Android) to plate platform-native dishes.
- **Flutter (Dart)** ships a self-contained portable kitchen (**Impeller / Skia** engine) so every button, shadow, and animation looks **100% identical** on both iOS and Android.
- **Native Kotlin (+ Swift)** opens two specialized flagship kitchens — **Kotlin + Jetpack Compose** on Android and **Swift + SwiftUI** on iOS — or uses **Kotlin Multiplatform (KMP)** to share the backend prep logic while keeping both dining rooms 100% native.

::: tip TL;DR — Choosing the Right Stack in 10 Seconds

- **React / TypeScript web company shipping iOS + Android fast:** Choose **React Native**.
- **Design-heavy product needing pixel-identical custom UI & smooth 60/120 FPS animations:** Choose **Flutter (Dart)**.
- **Android-only app or heavy Camera / AR / Bluetooth / OS-first experience:** Choose **Kotlin (Jetpack Compose)** — paired with **SwiftUI** for iOS.
- **Large multi-team org wanting shared networking/auth logic + native UIs:** Choose **Kotlin Multiplatform (KMP)**.
  :::

---

## Quick Navigation

- [1. Under the Hood: Runtime & Rendering Architecture](#1-under-the-hood-runtime-rendering-architecture)
- [2. Trade-Off Comparisons: RN vs. Flutter vs. Native Kotlin](#2-trade-off-comparisons-rn-vs-flutter-vs-native-kotlin)
- [3. Mobile System Design: Flaky Networks, Offline Outbox & BFFs](#3-mobile-system-design-flaky-networks-offline-outbox-bffs)
- [4. Interactive Sandbox & JavaScript Code Examples](#4-interactive-sandbox-javascript-code-examples)
- [5. Decision Guide & Real-World Use Cases](#5-decision-guide-real-world-use-cases)
- [6. Common Pitfalls & Knowledge Check](#6-common-pitfalls-knowledge-check)

---

## 1. Under the Hood: Runtime & Rendering Architecture

The biggest technical difference between **React Native**, **Flutter**, and **Native Kotlin/Swift** is **who draws pixels on screen** and **how app code talks to the operating system**:

```mermaid
flowchart TB
    subgraph RN["⚛️ React Native (New Architecture: JSI + Fabric)"]
        RN_JS["JS / TypeScript Bundle"] -->|"Synchronous C++ JSI"| RN_Fab["Fabric Renderer & TurboModules"]
        RN_Fab -->|"Creates Real OS Widgets"| RN_OS["Native UIKit (iOS) / View (Android)"]
    end

    subgraph FL["🐦 Flutter (Dart AOT + Impeller/Skia)"]
        FL_Dart["Dart AOT Compiled Native Code"] --> FL_W["Flutter Widget Tree"]
        FL_W -->|"Custom GPU Canvas"| FL_Eng["Impeller / Skia Engine -> Pixels"]
        FL_Dart -.->|"Platform Channels (Camera/GPS)"| FL_OS["iOS / Android OS APIs"]
    end

    subgraph NAT["🤖 Native / KMP (Zero Bridge)"]
        KMP["Optional Shared KMP Module<br/>(Networking · SQLite · Models)"] --> K_UI["Kotlin + Jetpack Compose -> Android"]
        KMP --> S_UI["Swift + SwiftUI -> iOS"]
    end
```

<div class="concept-grid">

<ConceptCard title="React Native (JS / TS)" icon="⚛️" difficulty="beginner" :tags="['jsi', 'fabric', 'ota']">
Drives real iOS/Android platform components from TypeScript. With the New Architecture (<strong>JSI + Fabric</strong>), synchronous C++ bindings eliminate legacy JSON bridge bottlenecks.
</ConceptCard>

<ConceptCard title="Flutter (Dart)" icon="🐦" difficulty="beginner" :tags="['dart', 'impeller', 'custom-ui']">
Compiles Dart Ahead-of-Time (AOT) and draws every pixel itself using <strong>Impeller / Skia</strong>, guaranteeing consistent look, typography, and 60–120 FPS custom animations everywhere.
</ConceptCard>

<ConceptCard title="Native Kotlin (+ Swift)" icon="🤖" difficulty="beginner" :tags="['compose', 'swiftui', 'day-1-apis']">
Google's official Android language (paired with Apple's Swift on iOS). Zero embedded engine or plugin delay — instant access to new OS SDKs, AR, and hardware pipelines.
</ConceptCard>

<ConceptCard title="Kotlin Multiplatform (KMP)" icon="🧩" difficulty="intermediate" :tags="['shared-domain', 'hybrid']">
Shares networking, auth, caching, and business models in Kotlin across Android and iOS while keeping <strong>100% native UIs</strong> (Compose + SwiftUI).
</ConceptCard>

</div>

> **Important Clarification:** Developers often say "Dart" when they mean **Flutter**. Dart without Flutter is rare on mobile, so treat **Flutter + Dart** as a single unified ecosystem choice.

---

## 2. Trade-Off Comparisons: RN vs. Flutter vs. Native Kotlin

### 2.1 React Native vs. Flutter (Cross-Platform Contenders)

<TradeOffTable
  left-title="React Native (TypeScript)"
  left-tagline="Native platform widgets + JS/TS ecosystem"
  right-title="Flutter (Dart)"
  right-tagline="Self-rendered Impeller/Skia UI engine"
  :rows="[
    {
      label: 'Team & Hiring Fit',
      left: 'Instant productivity for React / TypeScript web teams',
      right: 'Requires learning Dart and Flutter widget tree patterns',
      why: 'Sharing domain types, GraphQL/REST hooks, and validation logic with an existing TypeScript web repo cuts engineering ramp-up sharply.'
    },
    {
      label: 'UI Consistency vs. OS Look',
      left: 'Inherits authentic iOS/Android controls, accessibility, and OS feel',
      right: 'Pixel-identical across every Android OEM and iOS version',
      why: 'Flutter owns its own rendering canvas so a Samsung budget phone and an iPhone 16 render the exact same brand pixels.'
    },
    {
      label: 'OTA (Over-the-Air) Updates',
      left: 'Supports JS bundle hotfixes (e.g., Expo EAS Update / CodePush) within policy',
      right: 'Compiled Dart AOT binaries normally go through App Store / Play review',
      why: 'Fixing an urgent UI typo or routing bug in JS without a 48-hour store review cycle can be a massive operational advantage.'
    },
    {
      label: 'Binary Size Overhead',
      left: 'Adds Hermes JS runtime (~4–8 MB base overhead)',
      right: 'Bundles Impeller/Skia graphics engine (~7–12 MB base overhead)',
      why: 'In emerging markets on 3G or low-storage devices, extra megabytes directly affect install conversion rates.'
    }
  ]"
/>

### 2.2 Cross-Platform (RN / Flutter) vs. Native (Kotlin + Swift / KMP)

<TradeOffTable
  left-title="Cross-Platform (RN / Flutter)"
  left-tagline="Single codebase, maximum feature velocity"
  right-title="Native (Kotlin + Swift / KMP)"
  right-tagline="Zero abstraction, maximum platform fidelity"
  :rows="[
    {
      label: 'Feature Velocity & Cost',
      left: '1 shared UI codebase ships iOS + Android features in lockstep',
      right: '2 UI teams (or KMP shared logic + 2 native UIs)',
      why: 'Small startups rarely afford parallel Android + iOS teams duplicating every screen and bug fix.'
    },
    {
      label: 'Day-1 OS & Hardware APIs',
      left: 'Often waits for community plugins or requires writing custom native bridges',
      right: 'Immediate Day-1 access to new Android/iOS SDKs, widgets, and sensors',
      why: 'CameraX pipelines, Spatial Audio, CarPlay/Android Auto, and low-level Bluetooth/NFC work cleanly without wrapper friction.'
    },
    {
      label: 'Release Pipeline Reality',
      left: '1 codebase, yet you still test & sign 2 store binaries (Xcode + Gradle)',
      right: '2 separate build tracks (Gradle -> Play, Xcode -> App Store)',
      why: 'Cross-platform eliminates duplicate UI coding, not Apple/Google store signing, crash triage, or OS permission quirks.'
    }
  ]"
/>

---

## 3. Mobile System Design: Flaky Networks, Offline Outbox & BFFs

In system design interviews, designing for mobile clients is **not** identical to designing for desktop browsers:

1. **Unreliable Cellular Transitions:** Users walk into elevators, switch between Wi-Fi and 5G (changing IP addresses!), and throttle on 3G. Every mutation needs an **Offline Outbox** persisted in local storage (`SQLite` / `MMKV`) paired with an **`Idempotency-Key`** so retries never duplicate likes or payments.
2. **Optimistic UI Updates:** Update the local screen immediately when a user taps "Like" or "Send", then synchronize asynchronously in the background.
3. **Backend for Frontend (`BFF`) & Lean Payloads:** Desktop web pages can download megabytes of JSON; mobile apps drain battery and fail on slow links. Use a **BFF** (or GraphQL) to return only exact mobile card fields and serve resized `WebP`/`AVIF` thumbnails.

<MathFormula
  latex="T_{\text{mobile}} = \text{RTT}_{\text{cellular}} + \frac{\text{Payload Bytes}}{\text{Bandwidth}}"
  tooltip="On high-RTT cellular links (60–150 ms per round trip), cutting 50 KB of unused JSON fields and bundling queries into a single BFF endpoint saves hundreds of milliseconds and battery life."
  display
/>

```mermaid
sequenceDiagram
    autonumber
    participant U as "📱 Mobile UI (RN / Flutter / Kotlin)"
    participant DB as "💾 Local SQLite / MMKV"
    participant BFF as "🛡️ Mobile BFF / API Gateway"
    participant Svc as "⚙️ Backend Service"

    Note over U,DB: User is OFFLINE in subway tunnel
    U->>U: 1. Optimistic UI (Show Like immediately ❤️)
    U->>DB: 2. Persist mutation in Outbox + Idempotency-Key

    Note over U,Svc: User exits tunnel -> 5G Restored
    DB->>BFF: 3. POST /likes (Idempotency-Key: mut-42)
    BFF->>Svc: 4. Deduplicate key & commit once
    Svc-->>BFF: 200 OK
    BFF-->>DB: 5. Delete completed mutation from Outbox ✅
```

### Delivery Process Comparison (`Build → Test → Ship`)

- **React Native & Flutter:** Fast refresh during dev → CI typecheck/tests → **Gradle** builds `.aab` for Google Play + **Xcode** builds `.ipa` for App Store.
- **Native Kotlin:** **Gradle → Play Store** natively. Adding iOS means maintaining a parallel **Xcode → App Store** workflow (unless sharing the core data layer via **KMP**).

---

## 4. Interactive Sandbox & JavaScript Code Examples

### 4.1 Interactive Sandbox: Stack Recommender & Offline-First Outbox Simulator

Click **Run Code** to evaluate 4 real-world company profiles across **React Native**, **Flutter**, **Native Kotlin + Swift**, and **KMP**, then trace an **Offline-First Outbox** surviving a subway drop and syncing safely with `Idempotency-Key` deduplication:

<CodePlayground
  title="Mobile Architecture Recommender & Offline Outbox Lab"
  description="Run live JavaScript scoring mobile stacks and simulating Optimistic UI + SQLite Outbox synchronization."
  :code="mobileStackPlaygroundCode"
  editorHeight="380px"
/>

### 4.2 JavaScript Example: Resilient Mobile Offline Outbox (`mobile-sync-client.mjs`)

Used directly in **React Native** (backed by `MMKV` or `SQLite`) to preserve user actions across app restarts and cellular drops:

```javascript
// mobile-sync-client.mjs — Durable offline outbox with Idempotency-Key retries
export class MobileSyncQueue {
  constructor(storage) {
    this.storage = storage; // e.g., MMKV / SQLite / AsyncStorage
    this.outboxKey = "pending_mutations";
  }

  async enqueueMutation(endpoint, payload, idempotencyKey) {
    const current = JSON.parse(
      (await this.storage.getItem(this.outboxKey)) || "[]"
    );
    current.push({ endpoint, payload, idempotencyKey, createdAt: Date.now() });
    await this.storage.setItem(this.outboxKey, JSON.stringify(current));
  }

  async syncPending(transportFn) {
    const queue = JSON.parse(
      (await this.storage.getItem(this.outboxKey)) || "[]"
    );
    const remaining = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        await transportFn(item.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": item.idempotencyKey,
          },
          body: JSON.stringify(item.payload),
        });
      } catch (err) {
        // Preserve failed item + unattempted tail in order for next reconnect
        remaining.push(...queue.slice(i));
        break;
      }
    }

    await this.storage.setItem(this.outboxKey, JSON.stringify(remaining));
    return {
      synced: queue.length - remaining.length,
      pending: remaining.length,
    };
  }
}
```

### 4.3 JavaScript Example: Mobile Backend-for-Frontend (`mobile-bff-adapter.mjs`)

A lightweight BFF adapter trims heavy desktop payloads down to small, mobile-friendly cards with right-sized thumbnail URLs:

```javascript
// mobile-bff-adapter.mjs — Shape lean payloads tailored for cellular clients
export function buildMobileFeedCard(rawUser, rawPost, rawMetrics) {
  return {
    id: rawPost.id,
    author: rawUser.displayName,
    avatarUrl: `${rawUser.avatarBaseUrl}?w=96&fmt=webp`,
    snippet: rawPost.body.slice(0, 140),
    likes: rawMetrics.likeCount,
    liked: Boolean(rawMetrics.viewerHasLiked),
  };
}
```

---

## 5. Decision Guide & Real-World Use Cases

```mermaid
flowchart TD
    A{"Need both iOS & Android?"} -->|"No, Android only"| B["🤖 Kotlin + Jetpack Compose"]
    A -->|"Yes"| C{"Share core logic, keep 100% native UIs?"}
    C -->|"Yes"| D["🧩 Kotlin Multiplatform (KMP) + Compose / SwiftUI"]
    C -->|"No"| E{"Need Day-1 OS APIs or heavy Camera/AR/Metal?"}
    E -->|"Yes"| F["⚡ Native Per-Platform (Kotlin + Swift)"]
    E -->|"No"| G{"Team already strong in React & TypeScript?"}
    G -->|"Yes"| H["⚛️ React Native (TS)"]
    G -->|"No"| I{"Need pixel-identical custom brand UI & animations?"}
    I -->|"Yes"| J["🐦 Flutter (Dart)"]
    I -->|"No"| H
```

### Real-World Mobile Architecture Use Cases

<div class="concept-grid">

<ConceptCard title="1. SaaS & E-Commerce Companion" icon="🛒" difficulty="beginner" :tags="['react-native', 'typescript', 'ota']">
<strong>Examples:</strong> Shopify Mobile, Discord, Coinbase.<br/>
<strong>Why RN Wins:</strong> Shares TypeScript validation, GraphQL clients, and React engineers across web and mobile while shipping urgent bug fixes via OTA JS updates.
</ConceptCard>

<ConceptCard title="2. Brand-First FinTech & Auto" icon="💳" difficulty="beginner" :tags="['flutter', 'dart', 'impeller']">
<strong>Examples:</strong> Nubank, Google Pay, BMW App.<br/>
<strong>Why Flutter Wins:</strong> Custom charts, smooth micro-interactions, and identical brand UI across thousands of fragmented Android devices and iPhones.
</ConceptCard>

<ConceptCard title="3. Heavy Camera, AR & Media" icon="🎬" difficulty="intermediate" :tags="['kotlin', 'swift', 'zero-bridge']">
<strong>Examples:</strong> Pro video editors, AR filters, fitness wearables.<br/>
<strong>Why Native Wins:</strong> Zero wrapper lag calling CameraX, Metal/Vulkan shaders, CoreML, and low-latency audio/Bluetooth SDKs directly.
</ConceptCard>

<ConceptCard title="4. Multi-Team Enterprise Platform" icon="🏦" difficulty="intermediate" :tags="['kmp', 'compose', 'swiftui']">
<strong>Examples:</strong> McDonald's, Netflix Studio tools, Banking apps.<br/>
<strong>Why KMP Wins:</strong> Writes authentication, offline SQLite sync, and analytics once in Kotlin while letting iOS and Android UI engineers craft native experiences.
</ConceptCard>

</div>

| Product Profile                                 | Top Stack Fit                          | Key Architectural Focus                                                   |
| :---------------------------------------------- | :------------------------------------- | :------------------------------------------------------------------------ |
| **Web-first startup launching mobile fast**     | **React Native**                       | Share TS types + BFF APIs; cache feeds locally with `MMKV`/SQLite         |
| **Design-centric consumer app**                 | **Flutter (Dart)**                     | Custom widget design system; monitor binary size & native plugin maturity |
| **Hardware / AR / System-deep Android app**     | **Kotlin (Compose)** (+ Swift for iOS) | Direct OS media/sensor pipelines; native profiling                        |
| **Large org with existing Android & iOS teams** | **Kotlin Multiplatform (KMP)**         | Shared offline sync + networking module feeding Compose & SwiftUI         |

---

## 6. Common Pitfalls & Knowledge Check

### Four Classic Mobile Architecture Mistakes

1. **Choosing by Framework Hype Instead of Team Skills:** Rewriting a 20-person TypeScript team into Dart (or forcing pure native when you only have 2 developers) slows delivery far more than minor framework overhead.
2. **Assuming Always-On Wi-Fi:** Mobile clients drop offline constantly. Never fire unqueued mutations without an **Offline Outbox** and **`Idempotency-Key`**.
3. **Sending Desktop Payloads to Cellular Clients:** Returning 150 KB nested JSON blobs and uncompressed 4K avatars kills battery life and 3G/4G scrolling performance. Use a **BFF** + WebP/AVIF thumbnails.
4. **Assuming "Write Once" Means Zero Platform Testing:** Even with React Native or Flutter, you still validate push notifications, deep links, background limits, and store guidelines separately on iOS and Android.

### Knowledge Check

<Quiz
  quiz-id="01-foundations-mobile-stacks"
  title="Native Mobile Stacks Knowledge Check"
  description="Test your understanding of React Native, Flutter, Kotlin, KMP, and mobile system design resilience."
  :questions="[
    {
      id: 'nms-1',
      question: 'How does Flutter render UI differently from React Native by default?',
      options: [
        'Flutter converts Dart directly into HTML/CSS inside a WebView',
        'Flutter draws its own pixel-identical widgets using the Impeller/Skia engine instead of wrapping stock OEM widgets',
        'Flutter compiles Dart into Kotlin Jetpack Compose XML',
        'Flutter requires a Node.js server running inside the phone'
      ],
      answer: 1,
      hint: 'Compare custom GPU canvas rendering vs. bridging to UIKit/Android Views.',
      explanation: 'Flutter ships its own rendering engine (Impeller/Skia) to paint every pixel consistently across iOS and Android, whereas React Native drives real native OS UI widgets.'
    },
    {
      id: 'nms-2',
      question: 'A strong React/TypeScript web startup wants to ship both iOS and Android quickly with one team and push rapid JS bug fixes. Which stack fits best?',
      options: [
        'Two separate Kotlin + Swift codebases from Day 1',
        'React Native (TypeScript)',
        'Pure C++ assembly',
        'Android-only Kotlin'
      ],
      answer: 1,
      hint: 'Match the framework to existing TypeScript/React expertise and dual-platform goals.',
      explanation: 'React Native maximizes team velocity for React/TS organizations, shares domain types with web, and supports OTA JS bundle updates within store rules.'
    },
    {
      id: 'nms-3',
      question: 'What is the primary goal of Kotlin Multiplatform (KMP) in mobile architecture?',
      options: [
        'To share business logic, networking, and local storage while keeping 100% native Jetpack Compose and SwiftUI screens',
        'To run Dart apps inside iOS Safari',
        'To replace Apple Xcode completely',
        'To eliminate the need for REST or GraphQL APIs'
      ],
      answer: 0,
      hint: 'KMP shares the non-UI core while letting each platform own its native UI.',
      explanation: 'KMP lets teams write networking, caching, and business models once in Kotlin while preserving native iOS (SwiftUI) and Android (Jetpack Compose) UI layers.'
    },
    {
      id: 'nms-4',
      question: 'Which architectural practices make mobile apps resilient on flaky cellular networks? (Select all that apply)',
      type: 'multiple',
      options: [
        'Persisting offline mutations in a local SQLite/MMKV Outbox and syncing with Idempotency-Key headers',
        'Updating the UI optimistically while syncing in the background',
        'Using a mobile BFF to trim unused fields and serve compact WebP/AVIF images',
        'Disabling request timeouts so cellular drops hang forever'
      ],
      answer: [0, 1, 2],
      hint: 'Think about offline queues, responsive UI, and lean cellular payloads.',
      explanation: 'Offline outboxes with idempotency keys, optimistic UI updates, and lean BFF payloads keep mobile apps responsive and safe across Wi-Fi/5G handoffs.'
    },
    {
      id: 'nms-5',
      question: 'Using React Native or Flutter completely eliminates the need to build, sign, and test separate iOS (App Store) and Android (Google Play) release artifacts.',
      type: 'boolean',
      answer: false,
      hint: 'Code sharing happens in your repo, but how do Apple and Google distribute apps?',
      explanation: 'False! Cross-platform frameworks unify most application code, yet teams still build, sign, test, and submit separate Xcode (.ipa) and Gradle (.aab) binaries to each store.'
    }
  ]"
/>

### Mastery Checklist

- [ ] I can compare how **React Native (`JSI/Fabric`)**, **Flutter (`Impeller/Skia`)**, **Native Kotlin/Swift**, and **KMP** render UI and talk to OS APIs.
- [ ] I can justify a stack choice based on **team skills**, **UI fidelity**, **hardware access**, **OTA needs**, and **binary size**.
- [ ] I know how **Offline Outboxes**, **Optimistic UI**, **Idempotency Keys**, and **Mobile BFFs** handle flaky cellular networks.

<RelatedConcepts
  :related="[
    {
      slug: '01-foundations/high-level-architecture',
      title: 'High-Level System Architecture',
      icon: '🏗️',
      description: 'How mobile clients connect through CDN, Load Balancers, APIs, and Databases.'
    },
    {
      slug: '01-foundations/networking',
      title: 'Networking in System Design',
      icon: '🌐',
      description: 'HTTP/3 (QUIC), TLS 1.3, Keep-Alive, and handling mobile packet loss.'
    },
    {
      slug: '01-foundations/authentication-authorization',
      title: 'Authentication & Authorization',
      icon: '🔐',
      description: 'JWTs, OAuth 2.0 PKCE for native mobile apps, and token refresh flows.'
    },
    {
      slug: '01-foundations/system-design-patterns',
      title: 'System Design Interview Patterns',
      icon: '🏛️',
      description: 'Retries with backoff jitter, circuit breakers, and CQRS.'
    },
    {
      slug: '09-design-patterns/idempotency-keys',
      title: 'Idempotency Keys',
      icon: '🔑',
      description: 'Preventing duplicate mobile retries from creating double mutations.'
    }
  ]"
/>
