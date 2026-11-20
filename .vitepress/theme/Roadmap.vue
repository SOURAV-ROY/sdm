<template>
  <div class="roadmap-page">
    <div class="grid-bg"></div>
    <div class="glow glow-1"></div>
    <div class="glow glow-2"></div>

    <header>
      <div class="badge">// System Design Mastery</div>
      <h1>Zero to Master</h1>
      <p class="subtitle">The complete roadmap for software engineers</p>

      <div class="stats-bar">
        <div class="stat">
          <div class="stat-num">8</div>
          <div class="stat-label">Levels</div>
        </div>
        <div class="stat">
          <div class="stat-num">15+</div>
          <div class="stat-label">Real Systems</div>
        </div>
        <div class="stat">
          <div class="stat-num">∞</div>
          <div class="stat-label">Scale</div>
        </div>
      </div>
    </header>

    <div class="roadmap">
      <div
        v-for="lvl in levels"
        :key="lvl.num"
        class="level"
        :class="`l${lvl.num}`"
      >
        <a :href="lvl.href" class="level-link">
          <div class="level-num">{{ lvl.label }}</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">{{ lvl.title }}</div>
              <span class="difficulty" :class="lvl.difficulty">{{
                lvl.difficulty
              }}</span>
            </div>
            <div class="card-desc">{{ lvl.desc }}</div>
            <div class="topics">
              <span v-for="t in lvl.topics" :key="t" class="topic">{{
                t
              }}</span>
            </div>
          </div>
        </a>
      </div>
    </div>

    <div class="section-header">
      <h2>🏗️ Real Systems to Master</h2>
      <p class="section-sub">Select any system to explore the full design</p>
    </div>

    <div class="systems-grid">
      <a
        v-for="sys in systems"
        :key="sys.name"
        :href="sys.href"
        class="system-card"
      >
        <div class="system-icon">{{ sys.icon }}</div>
        <div class="system-name">{{ sys.name }}</div>
        <div class="system-desc">{{ sys.desc }}</div>
        <div class="system-tags">
          <span v-for="tag in sys.tags" :key="tag" class="tag">{{ tag }}</span>
        </div>
      </a>
    </div>

    <footer>
      <p>system-design-mastery · MIT License · Star ⭐ on GitHub</p>
      <p style="margin-top: 8px; opacity: 0.5">
        Built for engineers who want to design at scale
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
/**
 * Roadmap — interactive learning path for System Design Mastery.
 *
 * Theme handling:
 *   VitePress already toggles a `.dark` class on the document <html>
 *   element when the user clicks its built-in theme switcher and
 *   persists the choice in localStorage. We don't recreate that
 *   system; we simply react to it via CSS variables defined in the
 *   non-scoped <style> block below.
 *
 *   No reactive theme state is needed inside this component — the
 *   CSS cascade does all the work — so we keep imports minimal and
 *   avoid pulling in @vueuse/core as a direct dependency.
 */
import { computed } from "vue";

// ─── Data ───────────────────────────────────────────────────────
type Difficulty = "beginner" | "intermediate" | "advanced";

interface Level {
  num: number;
  label: string; // 2-digit display string, e.g. "01"
  title: string;
  difficulty: Difficulty;
  desc: string;
  topics: string[];
  href: string;
}

interface System {
  name: string;
  icon: string;
  desc: string;
  tags: string[];
  href: string;
}

const levels = computed<Level[]>(() => [
  {
    num: 1,
    label: "01",
    title: "Foundations",
    difficulty: "beginner",
    desc: "How the internet works — DNS, HTTP, proxies, CDN, load balancing.",
    topics: [
      "DNS Resolution",
      "HTTP/HTTPS",
      "CDN",
      "Load Balancer",
      "Forward Proxy",
      "Reverse Proxy",
    ],
    href: "/01-foundations/README",
  },
  {
    num: 2,
    label: "02",
    title: "Scalability",
    difficulty: "beginner",
    desc: "From 100 users to 100M — scaling strategies and distributed systems theory.",
    topics: [
      "Vertical vs Horizontal",
      "CAP Theorem",
      "Consistency Models",
      "Rate Limiting",
      "Back-of-envelope",
    ],
    href: "/02-scalability/README",
  },
  {
    num: 3,
    label: "03",
    title: "Databases",
    difficulty: "intermediate",
    desc: "SQL vs NoSQL, replication, sharding, and picking the right storage layer.",
    topics: [
      "SQL vs NoSQL",
      "Replication",
      "Sharding",
      "Consistent Hashing",
      "Indexing",
      "ACID vs BASE",
    ],
    href: "/03-databases/README",
  },
  {
    num: 4,
    label: "04",
    title: "Caching",
    difficulty: "intermediate",
    desc: "The fastest code is no code — cache everything possible at every layer.",
    topics: [
      "Cache-Aside",
      "Write-Through",
      "Write-Back",
      "LRU / LFU",
      "Redis",
      "Cache Stampede",
    ],
    href: "/04-caching/README",
  },
  {
    num: 5,
    label: "05",
    title: "Messaging & Events",
    difficulty: "intermediate",
    desc: "Decouple services with async messaging, queues, and event streaming.",
    topics: [
      "Message Queues",
      "Apache Kafka",
      "Pub/Sub",
      "Saga Pattern",
      "CQRS",
      "Event Sourcing",
    ],
    href: "/05-messaging/README",
  },
  {
    num: 6,
    label: "06",
    title: "Microservices",
    difficulty: "advanced",
    desc: "Break the monolith into services — and handle the distributed systems complexity that follows.",
    topics: [
      "API Gateway",
      "Service Discovery",
      "Circuit Breaker",
      "Service Mesh",
      "gRPC",
      "Sidecar Pattern",
    ],
    href: "/06-microservices/README",
  },
  {
    num: 7,
    label: "07",
    title: "Real-World Systems",
    difficulty: "advanced",
    desc: "Design Twitter, Uber, WhatsApp, Netflix from scratch using everything above.",
    topics: [
      "URL Shortener",
      "Twitter Feed",
      "Uber Matching",
      "WhatsApp Chat",
      "Netflix Streaming",
      "Dropbox",
    ],
    href: "/07-real-world-systems/README",
  },
  {
    num: 8,
    label: "08",
    title: "Interview Mastery",
    difficulty: "advanced",
    desc: "Structured interview approach, templates, common mistakes, and trade-off language.",
    topics: [
      "8-Step Framework",
      "API Design",
      "Trade-off Language",
      "Common Mistakes",
      "Mock Interviews",
    ],
    href: "/08-case-studies/README",
  },
]);

const systems = computed<System[]>(() => [
  {
    name: "URL Shortener",
    icon: "🔗",
    desc: "Start here. Base62 encoding, redirects, click analytics.",
    tags: ["Beginner", "Hashing", "Redis"],
    href: "/07-real-world-systems/url-shortener/README",
  },
  {
    name: "Twitter / Feed",
    icon: "🐦",
    desc: "Fan-out problem, timelines, celebrity hybrid model.",
    tags: ["Intermediate", "Kafka", "Cassandra"],
    href: "/07-real-world-systems/twitter-clone/README",
  },
  {
    name: "WhatsApp",
    icon: "💬",
    desc: "WebSockets, delivery receipts, group fan-out, E2E encryption.",
    tags: ["Advanced", "WebSocket", "Signal"],
    href: "/07-real-world-systems/whatsapp/README",
  },
  {
    name: "Uber",
    icon: "🚗",
    desc: "Geospatial matching, surge pricing, real-time location.",
    tags: ["Advanced", "GeoHash", "Redis GEO"],
    href: "/07-real-world-systems/uber/README",
  },
  {
    name: "Netflix",
    icon: "🎬",
    desc: "Video encoding, CDN, recommendation engine, A/B testing.",
    tags: ["Advanced", "CDN", "HLS"],
    href: "/07-real-world-systems/netflix/README",
  },
  {
    name: "Dropbox",
    icon: "📁",
    desc: "File chunking, sync conflict resolution, block storage.",
    tags: ["Intermediate", "S3", "Delta sync"],
    href: "/07-real-world-systems/dropbox/README",
  },
]);
</script>

<!--
  ─────────────────────────────────────────────────────────────
  THEME TOKENS (NOT scoped)
  ─────────────────────────────────────────────────────────────
  VitePress places a `.dark` class on <html> when the user
  switches to dark mode. We define two complete palettes and
  let the cascade pick the right one. This block is intentionally
  NOT <style scoped> because the selector targets `:root` /
  `:root.dark`, which live outside the component subtree.
-->
<style>
/* LIGHT theme (default — VitePress default) */
:root {
  --rdm-bg: #f7f8fc;
  --rdm-surface: #ffffff;
  --rdm-surface-2: #f1f3f9;
  --rdm-border: #e4e6ef;
  --rdm-text: #1a1a2e;
  /* Task 3.3.3: raised from #6a6a85 to keep muted labels >= 4.5:1. */
  --rdm-muted: #5a5a75;

  /* Accents — slightly darker / more saturated for white BG */
  --rdm-accent: #5b4ce6;
  --rdm-accent-soft: rgba(91, 76, 230, 0.1);
  --rdm-accent-border: rgba(91, 76, 230, 0.3);
  /* Task 3.3.3: darkened for >=4.5:1 on the light surface. */
  --rdm-accent2: #0b7257;
  --rdm-accent2-soft: rgba(15, 163, 124, 0.12);
  --rdm-accent2-border: rgba(15, 163, 124, 0.3);
  --rdm-accent3: #a83220;
  --rdm-accent3-soft: rgba(217, 85, 63, 0.1);
  --rdm-accent3-border: rgba(217, 85, 63, 0.3);
  --rdm-warn: #8a5510;
  --rdm-warn-soft: rgba(184, 119, 26, 0.12);
  --rdm-warn-border: rgba(184, 119, 26, 0.3);

  /* Per-level ring colors — AA (>=4.5:1) on white */
  --rdm-l1: #0b7257;
  --rdm-l2: #5b4ce6;
  --rdm-l3: #8a5510;
  --rdm-l4: #a83220;
  --rdm-l5: #0f6b52;
  --rdm-l6: #8a3ed8;
  --rdm-l7: #c8326b;
  --rdm-l8: #8a6410;

  /* Surfaces / chips / gradient stops */
  --rdm-grid-line: rgba(91, 76, 230, 0.06);
  --rdm-chip-bg: rgba(0, 0, 0, 0.04);
  --rdm-chip-border: rgba(0, 0, 0, 0.08);
  --rdm-chip-color: #4a4a66;
  --rdm-heading-grad-start: #1a1a2e;
  --rdm-card-shadow: 0 12px 28px rgba(20, 20, 60, 0.08);
  --rdm-card-shadow-strong: 0 16px 36px rgba(20, 20, 60, 0.12);
  --rdm-glow-opacity: 0.1;
}

/* DARK theme — activated when VitePress adds .dark to <html> */
:root.dark {
  --rdm-bg: #0a0a0f;
  --rdm-surface: #111118;
  --rdm-surface-2: #161622;
  --rdm-border: #1e1e2e;
  --rdm-text: #e2e2f0;
  /* Task 3.3.3: #6b6b8a was 3.85:1 on the dark surface. */
  --rdm-muted: #a6a6c0;

  /* #7c6af7 was 4.29:1 as text; #8f80ff is 5.48:1. */
  --rdm-accent: #8f80ff;
  --rdm-accent-soft: rgba(124, 106, 247, 0.15);
  --rdm-accent-border: rgba(124, 106, 247, 0.3);
  --rdm-accent2: #2ef8c0;
  --rdm-accent2-soft: rgba(46, 248, 192, 0.1);
  --rdm-accent2-border: rgba(46, 248, 192, 0.3);
  --rdm-accent3: #f87c6a;
  --rdm-accent3-soft: rgba(248, 124, 106, 0.1);
  --rdm-accent3-border: rgba(248, 124, 106, 0.3);
  --rdm-warn: #f8bc6a;
  --rdm-warn-soft: rgba(248, 188, 106, 0.1);
  --rdm-warn-border: rgba(248, 188, 106, 0.3);

  /* Neon palette — pops on dark background */
  --rdm-l1: #2ef8c0;
  --rdm-l2: #7c6af7;
  --rdm-l3: #f8bc6a;
  --rdm-l4: #f87c6a;
  --rdm-l5: #6af8d4;
  --rdm-l6: #c06af8;
  --rdm-l7: #f86a8e;
  --rdm-l8: #f8d86a;

  --rdm-grid-line: rgba(124, 106, 247, 0.04);
  --rdm-chip-bg: rgba(255, 255, 255, 0.04);
  --rdm-chip-border: rgba(255, 255, 255, 0.08);
  --rdm-chip-color: #9090b0;
  --rdm-heading-grad-start: #ffffff;
  --rdm-card-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
  --rdm-card-shadow-strong: 0 24px 48px rgba(0, 0, 0, 0.55);
  --rdm-glow-opacity: 0.06;
}

/* Smooth transitions when the theme flips */
:root,
:root.dark {
  transition: color-scheme 0.3s ease;
}
</style>

<!--
  ─────────────────────────────────────────────────────────────
  COMPONENT STYLES (scoped)
  ─────────────────────────────────────────────────────────────
  All component-specific styles. Every color comes from a
  --rdm-* variable, so swapping themes just works.
-->
<style scoped>
@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Roboto:wght@400;700;800&display=swap");

.roadmap-page {
  background: var(--rdm-bg);
  color: var(--rdm-text);
  font-family: "Roboto", sans-serif;
  min-height: 100vh;
  overflow-x: hidden;
  position: relative;
  transition:
    background-color 0.3s ease,
    color 0.3s ease;
}

.grid-bg {
  position: fixed;
  inset: 0;
  background-image:
    linear-gradient(var(--rdm-grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--rdm-grid-line) 1px, transparent 1px);
  background-size: 40px 40px;
  pointer-events: none;
  z-index: 0;
  transition: background-image 0.3s ease;
}

header {
  text-align: center;
  padding: 60px 20px 40px;
  position: relative;
  z-index: 1;
}

.badge {
  display: inline-block;
  background: var(--rdm-accent-soft);
  border: 1px solid var(--rdm-accent-border);
  color: var(--rdm-accent);
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  padding: 4px 14px;
  border-radius: 20px;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin-bottom: 20px;
  transition:
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s;
}

h1 {
  font-size: clamp(2.5rem, 6vw, 5rem);
  font-weight: 800;
  letter-spacing: -2px;
  line-height: 1;
  background: linear-gradient(
    135deg,
    var(--rdm-heading-grad-start) 30%,
    var(--rdm-accent) 70%,
    var(--rdm-accent2)
  );
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 16px;
}

.subtitle {
  color: var(--rdm-muted);
  font-size: 1.1rem;
  font-family: "JetBrains Mono", monospace;
  transition: color 0.3s ease;
}

.stats-bar {
  display: flex;
  justify-content: center;
  gap: 40px;
  padding: 24px;
  margin: 20px auto;
  max-width: 600px;
}

.stat {
  text-align: center;
}

.stat-num {
  font-size: 2rem;
  font-weight: 800;
  color: var(--rdm-accent2);
  font-family: "JetBrains Mono", monospace;
  transition: color 0.3s ease;
}

.stat-label {
  font-size: 0.75rem;
  color: var(--rdm-muted);
  text-transform: uppercase;
  letter-spacing: 1px;
  transition: color 0.3s ease;
}

.roadmap {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
  position: relative;
  z-index: 1;
}

.roadmap::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(
    to bottom,
    var(--rdm-accent),
    var(--rdm-accent2),
    var(--rdm-accent3)
  );
  transform: translateX(-50%);
  opacity: 0.3;
}

.level {
  display: flex;
  gap: 30px;
  margin-bottom: 30px;
  align-items: flex-start;
  position: relative;
  cursor: pointer;
  animation: fadeUp 0.5s ease both;
}

.level:nth-child(1) {
  animation-delay: 0.1s;
}
.level:nth-child(2) {
  animation-delay: 0.2s;
}
.level:nth-child(3) {
  animation-delay: 0.3s;
}
.level:nth-child(4) {
  animation-delay: 0.4s;
}
.level:nth-child(5) {
  animation-delay: 0.5s;
}
.level:nth-child(6) {
  animation-delay: 0.6s;
}
.level:nth-child(7) {
  animation-delay: 0.7s;
}
.level:nth-child(8) {
  animation-delay: 0.8s;
}

@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.level-link {
  text-decoration: none;
  color: inherit;
  display: flex;
  gap: 30px;
  width: 100%;
}

.level-num {
  min-width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.1rem;
  font-family: "JetBrains Mono", monospace;
  border: 2px solid;
  flex-shrink: 0;
  margin-top: 4px;
  transition: all 0.3s ease;
  position: relative;
  z-index: 1;
  background: var(--rdm-bg);
}

/* Per-level ring colors — driven entirely by CSS vars */
.l1 .level-num {
  color: var(--rdm-l1);
  border-color: var(--rdm-l1);
}
.l2 .level-num {
  color: var(--rdm-l2);
  border-color: var(--rdm-l2);
}
.l3 .level-num {
  color: var(--rdm-l3);
  border-color: var(--rdm-l3);
}
.l4 .level-num {
  color: var(--rdm-l4);
  border-color: var(--rdm-l4);
}
.l5 .level-num {
  color: var(--rdm-l5);
  border-color: var(--rdm-l5);
}
.l6 .level-num {
  color: var(--rdm-l6);
  border-color: var(--rdm-l6);
}
.l7 .level-num {
  color: var(--rdm-l7);
  border-color: var(--rdm-l7);
}
.l8 .level-num {
  color: var(--rdm-l8);
  border-color: var(--rdm-l8);
}

.card {
  flex: 1;
  background: var(--rdm-surface);
  border: 1px solid var(--rdm-border);
  border-radius: 16px;
  padding: 24px;
  transition: all 0.3s ease;
  overflow: hidden;
  position: relative;
}

.level:hover .card {
  border-color: var(--rdm-accent-border);
  transform: translateX(8px);
  box-shadow: var(--rdm-card-shadow);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-title {
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: var(--rdm-text);
  transition: color 0.3s ease;
}

.difficulty {
  font-size: 0.7rem;
  font-family: "JetBrains Mono", monospace;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
  letter-spacing: 1px;
  transition:
    background-color 0.3s,
    color 0.3s,
    border-color 0.3s;
}

.difficulty.beginner {
  background: var(--rdm-accent2-soft);
  color: var(--rdm-accent2);
  border: 1px solid var(--rdm-accent2-border);
}
.difficulty.intermediate {
  background: var(--rdm-warn-soft);
  color: var(--rdm-warn);
  border: 1px solid var(--rdm-warn-border);
}
.difficulty.advanced {
  background: var(--rdm-accent3-soft);
  color: var(--rdm-accent3);
  border: 1px solid var(--rdm-accent3-border);
}

.card-desc {
  color: var(--rdm-muted);
  font-size: 0.9rem;
  line-height: 1.6;
  margin-bottom: 16px;
  font-family: "JetBrains Mono", monospace;
  transition: color 0.3s ease;
}

.topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.topic {
  background: var(--rdm-chip-bg);
  border: 1px solid var(--rdm-chip-border);
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 0.78rem;
  color: var(--rdm-chip-color);
  font-family: "JetBrains Mono", monospace;
  transition:
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s;
}

.topic:hover {
  background: var(--rdm-accent-soft);
  border-color: var(--rdm-accent-border);
  color: var(--rdm-accent);
}

.section-header {
  text-align: center;
  margin: 50px 0 30px;
  position: relative;
  z-index: 1;
}

.section-header h2 {
  font-size: 1.8rem;
  font-weight: 800;
  letter-spacing: -1px;
  margin-bottom: 8px;
  color: var(--rdm-text);
  transition: color 0.3s ease;
}

.section-sub {
  color: var(--rdm-muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.85rem;
  transition: color 0.3s ease;
}

.systems-grid {
  max-width: 900px;
  margin: 0 auto;
  padding: 0 20px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  position: relative;
  z-index: 1;
}

.system-card {
  background: var(--rdm-surface);
  border: 1px solid var(--rdm-border);
  border-radius: 16px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  display: block;
}

.system-card:hover {
  border-color: var(--rdm-accent-border);
  transform: translateY(-4px);
  box-shadow: var(--rdm-card-shadow-strong);
}

.system-icon {
  font-size: 2rem;
  margin-bottom: 12px;
}

.system-name {
  font-size: 1.1rem;
  font-weight: 800;
  margin-bottom: 6px;
  color: var(--rdm-text);
  transition: color 0.3s ease;
}

.system-desc {
  font-size: 0.8rem;
  color: var(--rdm-muted);
  font-family: "JetBrains Mono", monospace;
  line-height: 1.5;
  transition: color 0.3s ease;
}

.system-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.tag {
  font-size: 0.68rem;
  padding: 2px 8px;
  border-radius: 4px;
  font-family: "JetBrains Mono", monospace;
  background: var(--rdm-accent-soft);
  color: var(--rdm-accent);
  border: 1px solid var(--rdm-accent-border);
  transition:
    background-color 0.3s,
    color 0.3s,
    border-color 0.3s;
}

.glow {
  position: fixed;
  width: 400px;
  height: 400px;
  border-radius: 50%;
  filter: blur(100px);
  opacity: var(--rdm-glow-opacity);
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.3s ease;
}

.glow-1 {
  background: var(--rdm-accent);
  top: -100px;
  right: -100px;
}

.glow-2 {
  background: var(--rdm-accent2);
  bottom: 0;
  left: -100px;
}

footer {
  text-align: center;
  padding: 60px 20px;
  color: var(--rdm-muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.8rem;
  position: relative;
  z-index: 1;
  transition: color 0.3s ease;
}

/* Task 3.3.2: reduced-motion fallback — skip the fadeUp reveal and all
   hover/theme transitions while keeping every level fully visible. */
@media (prefers-reduced-motion: reduce) {
  .roadmap-page,
  .roadmap-page *,
  .roadmap-page *::before,
  .roadmap-page *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }

  .roadmap-page .level {
    opacity: 1 !important;
    transform: none !important;
  }
}
</style>
