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
      <div class="level l1">
        <a href="/01-foundations/README" class="level-link">
          <div class="level-num">01</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Foundations</div>
              <span class="difficulty beginner">Beginner</span>
            </div>
            <div class="card-desc">
              How the internet works — DNS, HTTP, proxies, CDN, load balancing.
            </div>
            <div class="topics">
              <span class="topic">DNS Resolution</span>
              <span class="topic">HTTP/HTTPS</span>
              <span class="topic">CDN</span>
              <span class="topic">Load Balancer</span>
              <span class="topic">Forward Proxy</span>
              <span class="topic">Reverse Proxy</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l2">
        <a href="/02-scalability/README" class="level-link">
          <div class="level-num">02</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Scalability</div>
              <span class="difficulty beginner">Beginner</span>
            </div>
            <div class="card-desc">
              From 100 users to 100M — scaling strategies and distributed
              systems theory.
            </div>
            <div class="topics">
              <span class="topic">Vertical vs Horizontal</span>
              <span class="topic">CAP Theorem</span>
              <span class="topic">Consistency Models</span>
              <span class="topic">Rate Limiting</span>
              <span class="topic">Back-of-envelope</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l3">
        <a href="/03-databases/README" class="level-link">
          <div class="level-num">03</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Databases</div>
              <span class="difficulty intermediate">Intermediate</span>
            </div>
            <div class="card-desc">
              SQL vs NoSQL, replication, sharding, and picking the right storage
              layer.
            </div>
            <div class="topics">
              <span class="topic">SQL vs NoSQL</span>
              <span class="topic">Replication</span>
              <span class="topic">Sharding</span>
              <span class="topic">Consistent Hashing</span>
              <span class="topic">Indexing</span>
              <span class="topic">ACID vs BASE</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l4">
        <a href="/04-caching/README" class="level-link">
          <div class="level-num">04</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Caching</div>
              <span class="difficulty intermediate">Intermediate</span>
            </div>
            <div class="card-desc">
              The fastest code is no code — cache everything possible at every
              layer.
            </div>
            <div class="topics">
              <span class="topic">Cache-Aside</span>
              <span class="topic">Write-Through</span>
              <span class="topic">Write-Back</span>
              <span class="topic">LRU / LFU</span>
              <span class="topic">Redis</span>
              <span class="topic">Cache Stampede</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l5">
        <a href="/05-messaging/README" class="level-link">
          <div class="level-num">05</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Messaging &amp; Events</div>
              <span class="difficulty intermediate">Intermediate</span>
            </div>
            <div class="card-desc">
              Decouple services with async messaging, queues, and event
              streaming.
            </div>
            <div class="topics">
              <span class="topic">Message Queues</span>
              <span class="topic">Apache Kafka</span>
              <span class="topic">Pub/Sub</span>
              <span class="topic">Saga Pattern</span>
              <span class="topic">CQRS</span>
              <span class="topic">Event Sourcing</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l6">
        <a href="/06-microservices/README" class="level-link">
          <div class="level-num">06</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Microservices</div>
              <span class="difficulty advanced">Advanced</span>
            </div>
            <div class="card-desc">
              Break the monolith into services — and handle the distributed
              systems complexity that follows.
            </div>
            <div class="topics">
              <span class="topic">API Gateway</span>
              <span class="topic">Service Discovery</span>
              <span class="topic">Circuit Breaker</span>
              <span class="topic">Service Mesh</span>
              <span class="topic">gRPC</span>
              <span class="topic">Sidecar Pattern</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l7">
        <a href="/07-real-world-systems/README" class="level-link">
          <div class="level-num">07</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Real-World Systems</div>
              <span class="difficulty advanced">Advanced</span>
            </div>
            <div class="card-desc">
              Design Twitter, Uber, WhatsApp, Netflix from scratch using
              everything above.
            </div>
            <div class="topics">
              <span class="topic">URL Shortener</span>
              <span class="topic">Twitter Feed</span>
              <span class="topic">Uber Matching</span>
              <span class="topic">WhatsApp Chat</span>
              <span class="topic">Netflix Streaming</span>
              <span class="topic">Dropbox</span>
            </div>
          </div>
        </a>
      </div>

      <div class="level l8">
        <a href="/08-case-studies/README" class="level-link">
          <div class="level-num">08</div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Interview Mastery</div>
              <span class="difficulty advanced">Advanced</span>
            </div>
            <div class="card-desc">
              Structured interview approach, templates, common mistakes, and
              trade-off language.
            </div>
            <div class="topics">
              <span class="topic">8-Step Framework</span>
              <span class="topic">API Design</span>
              <span class="topic">Trade-off Language</span>
              <span class="topic">Common Mistakes</span>
              <span class="topic">Mock Interviews</span>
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
      <a href="/07-real-world-systems/url-shortener/README" class="system-card">
        <div class="system-icon">🔗</div>
        <div class="system-name">URL Shortener</div>
        <div class="system-desc">
          Start here. Base62 encoding, redirects, click analytics.
        </div>
        <div class="system-tags">
          <span class="tag">Beginner</span><span class="tag">Hashing</span
          ><span class="tag">Redis</span>
        </div>
      </a>
      <a href="/07-real-world-systems/twitter-clone/README" class="system-card">
        <div class="system-icon">🐦</div>
        <div class="system-name">Twitter / Feed</div>
        <div class="system-desc">
          Fan-out problem, timelines, celebrity hybrid model.
        </div>
        <div class="system-tags">
          <span class="tag">Intermediate</span><span class="tag">Kafka</span
          ><span class="tag">Cassandra</span>
        </div>
      </a>
      <a href="/07-real-world-systems/whatsapp/README" class="system-card">
        <div class="system-icon">💬</div>
        <div class="system-name">WhatsApp</div>
        <div class="system-desc">
          WebSockets, delivery receipts, group fan-out, E2E encryption.
        </div>
        <div class="system-tags">
          <span class="tag">Advanced</span><span class="tag">WebSocket</span
          ><span class="tag">Signal</span>
        </div>
      </a>
      <a href="/07-real-world-systems/uber/README" class="system-card">
        <div class="system-icon">🚗</div>
        <div class="system-name">Uber</div>
        <div class="system-desc">
          Geospatial matching, surge pricing, real-time location.
        </div>
        <div class="system-tags">
          <span class="tag">Advanced</span><span class="tag">GeoHash</span
          ><span class="tag">Redis GEO</span>
        </div>
      </a>
      <a href="/07-real-world-systems/netflix/README" class="system-card">
        <div class="system-icon">🎬</div>
        <div class="system-name">Netflix</div>
        <div class="system-desc">
          Video encoding, CDN, recommendation engine, A/B testing.
        </div>
        <div class="system-tags">
          <span class="tag">Advanced</span><span class="tag">CDN</span
          ><span class="tag">HLS</span>
        </div>
      </a>
      <a href="/07-real-world-systems/dropbox/README" class="system-card">
        <div class="system-icon">📁</div>
        <div class="system-name">Dropbox</div>
        <div class="system-desc">
          File chunking, sync conflict resolution, block storage.
        </div>
        <div class="system-tags">
          <span class="tag">Intermediate</span><span class="tag">S3</span
          ><span class="tag">Delta sync</span>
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
// No script needed — pure presentation component
</script>

<style scoped>
@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Roboto:wght@400;700;800&display=swap");

.roadmap-page {
  --bg: #0a0a0f;
  --surface: #111118;
  --border: #1e1e2e;
  --accent: #7c6af7;
  --accent2: #2ef8c0;
  --accent3: #f87c6a;
  --text: #e2e2f0;
  --muted: #6b6b8a;

  background: var(--bg);
  color: var(--text);
  font-family: "Roboto", sans-serif;
  min-height: 100vh;
  overflow-x: hidden;
  position: relative;
}

.grid-bg {
  position: fixed;
  inset: 0;
  background-image:
    linear-gradient(rgba(124, 106, 247, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(124, 106, 247, 0.04) 1px, transparent 1px);
  background-size: 40px 40px;
  pointer-events: none;
  z-index: 0;
}

header {
  text-align: center;
  padding: 60px 20px 40px;
  position: relative;
  z-index: 1;
}

.badge {
  display: inline-block;
  background: rgba(124, 106, 247, 0.15);
  border: 1px solid rgba(124, 106, 247, 0.3);
  color: var(--accent);
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  padding: 4px 14px;
  border-radius: 20px;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin-bottom: 20px;
}

h1 {
  font-size: clamp(2.5rem, 6vw, 5rem);
  font-weight: 800;
  letter-spacing: -2px;
  line-height: 1;
  background: linear-gradient(
    135deg,
    #fff 30%,
    var(--accent) 70%,
    var(--accent2)
  );
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 16px;
}

.subtitle {
  color: var(--muted);
  font-size: 1.1rem;
  font-family: "JetBrains Mono", monospace;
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
  color: var(--accent2);
  font-family: "JetBrains Mono", monospace;
}

.stat-label {
  font-size: 0.75rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 1px;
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
    var(--accent),
    var(--accent2),
    var(--accent3)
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
  background: var(--bg);
}

.card {
  flex: 1;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px;
  transition: all 0.3s ease;
  overflow: hidden;
  position: relative;
}

.card::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 16px;
  opacity: 0;
  transition: opacity 0.3s;
}

.level-link {
  text-decoration: none;
  color: inherit;
  display: flex;
  gap: 30px;
  width: 100%;
}

.level:hover .card {
  border-color: rgba(124, 106, 247, 0.4);
  transform: translateX(8px);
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
}

.difficulty {
  font-size: 0.7rem;
  font-family: "JetBrains Mono", monospace;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.difficulty.beginner {
  background: rgba(46, 248, 192, 0.1);
  color: var(--accent2);
  border: 1px solid rgba(46, 248, 192, 0.3);
}
.difficulty.intermediate {
  background: rgba(248, 188, 106, 0.1);
  color: #f8bc6a;
  border: 1px solid rgba(248, 188, 106, 0.3);
}
.difficulty.advanced {
  background: rgba(248, 124, 106, 0.1);
  color: var(--accent3);
  border: 1px solid rgba(248, 124, 106, 0.3);
}

.card-desc {
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.6;
  margin-bottom: 16px;
  font-family: "JetBrains Mono", monospace;
}

.topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.topic {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 0.78rem;
  color: #9090b0;
  font-family: "JetBrains Mono", monospace;
  transition: all 0.2s;
}

.topic:hover {
  background: rgba(124, 106, 247, 0.1);
  border-color: rgba(124, 106, 247, 0.3);
  color: var(--accent);
}

.l1 .level-num {
  color: #2ef8c0;
  border-color: #2ef8c0;
}
.l2 .level-num {
  color: #7c6af7;
  border-color: #7c6af7;
}
.l3 .level-num {
  color: #f8bc6a;
  border-color: #f8bc6a;
}
.l4 .level-num {
  color: #f87c6a;
  border-color: #f87c6a;
}
.l5 .level-num {
  color: #6af8d4;
  border-color: #6af8d4;
}
.l6 .level-num {
  color: #c06af8;
  border-color: #c06af8;
}
.l7 .level-num {
  color: #f86a8e;
  border-color: #f86a8e;
}
.l8 .level-num {
  color: #f8d86a;
  border-color: #f8d86a;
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
  color: var(--text);
}

.section-sub {
  color: var(--muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.85rem;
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
  background: var(--surface);
  border: 1px solid var(--border);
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
  border-color: rgba(124, 106, 247, 0.5);
  transform: translateY(-4px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
}

.system-icon {
  font-size: 2rem;
  margin-bottom: 12px;
}

.system-name {
  font-size: 1.1rem;
  font-weight: 800;
  margin-bottom: 6px;
  color: var(--text);
}

.system-desc {
  font-size: 0.8rem;
  color: var(--muted);
  font-family: "JetBrains Mono", monospace;
  line-height: 1.5;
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
  background: rgba(124, 106, 247, 0.1);
  color: var(--accent);
  border: 1px solid rgba(124, 106, 247, 0.2);
}

.glow {
  position: fixed;
  width: 400px;
  height: 400px;
  border-radius: 50%;
  filter: blur(100px);
  opacity: 0.06;
  pointer-events: none;
  z-index: 0;
}

.glow-1 {
  background: var(--accent);
  top: -100px;
  right: -100px;
}
.glow-2 {
  background: var(--accent2);
  bottom: 0;
  left: -100px;
}

footer {
  text-align: center;
  padding: 60px 20px;
  color: var(--muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.8rem;
  position: relative;
  z-index: 1;
}
</style>
