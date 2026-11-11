<template>
  <div class="home-extra">
    <!-- ═══════════════════════════════════════════
         STATS BAR
    ═══════════════════════════════════════════ -->
    <section class="stats-bar" ref="statsBarRef">
      <div class="stats-inner">
        <div class="stat-item" v-for="(s, i) in stats" :key="s.label">
          <span class="stat-num">{{ displayValues[i] }}</span>
          <span class="stat-label">{{ s.label }}</span>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════
         HOW TO START
    ═══════════════════════════════════════════ -->
    <section class="section how-to-start">
      <div class="section-inner">
        <div class="section-badge">🚀 Getting Started</div>
        <h2 class="section-title">
          How to <span class="gradient-text">Start</span>
        </h2>
        <p class="section-sub">
          Follow this proven path from beginner to system design expert in
          structured phases.
        </p>

        <div class="start-steps">
          <div class="start-step" v-for="(step, i) in startSteps" :key="i">
            <div class="step-connector" v-if="i < startSteps.length - 1"></div>
            <div class="step-icon-wrap" :style="{ '--clr': step.color }">
              <span class="step-icon">{{ step.icon }}</span>
              <span class="step-num">{{ i + 1 }}</span>
            </div>
            <div class="step-body">
              <h3 class="step-title">{{ step.title }}</h3>
              <p class="step-desc">{{ step.desc }}</p>
              <div class="step-tags">
                <span class="tag" v-for="t in step.tags" :key="t">{{ t }}</span>
              </div>
              <a :href="step.link" class="step-cta">Explore →</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════
         8-STEP SYSTEM DESIGN FRAMEWORK
    ═══════════════════════════════════════════ -->
    <section class="section sd-framework">
      <div class="section-inner">
        <div class="section-badge">🧠 Interview Framework</div>
        <h2 class="section-title">
          The <span class="gradient-text">8-Step</span> System Design Framework
        </h2>
        <p class="section-sub">
          A battle-tested, structured approach to tackle any system design
          problem — in interviews or at work.
        </p>

        <div class="framework-grid">
          <div
            class="framework-card"
            v-for="(step, i) in frameworkSteps"
            :key="i"
            :style="{ '--accent': step.color }"
          >
            <div class="fc-number">{{ String(i + 1).padStart(2, "0") }}</div>
            <div class="fc-icon">{{ step.icon }}</div>
            <h3 class="fc-title">{{ step.title }}</h3>
            <p class="fc-desc">{{ step.desc }}</p>
            <ul class="fc-checklist">
              <li v-for="c in step.checks" :key="c">{{ c }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════
         LEARNING PATHS
    ═══════════════════════════════════════════ -->
    <section class="section learning-paths">
      <div class="section-inner">
        <div class="section-badge">🎯 Career Tracks</div>
        <h2 class="section-title">
          Choose Your <span class="gradient-text">Learning Path</span>
        </h2>
        <p class="section-sub">
          Role-based learning tracks designed to match your career stage and
          goals.
        </p>

        <div class="paths-grid">
          <div
            class="path-card"
            v-for="path in paths"
            :key="path.role"
            :style="{ '--path-clr': path.color }"
          >
            <div class="path-header">
              <span class="path-icon">{{ path.icon }}</span>
              <div>
                <div class="path-role">{{ path.role }}</div>
                <div class="path-duration">{{ path.duration }}</div>
              </div>
            </div>
            <p class="path-desc">{{ path.desc }}</p>
            <ul class="path-topics">
              <li v-for="t in path.topics" :key="t">✓ {{ t }}</li>
            </ul>
            <a :href="path.link" class="path-btn">Start Track →</a>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════════════════════════
         CTA BANNER
    ═══════════════════════════════════════════ -->
    <section class="cta-banner">
      <div class="cta-inner">
        <h2>Ready to Master System Design?</h2>
        <p>
          Join thousands of engineers levelling up with structured, real-world
          architecture knowledge.
        </p>
        <div class="cta-actions">
          <a href="/01-foundations/README" class="btn-primary"
            >Start Learning Free →</a
          >
          <a
            href="https://github.com/SOURAV-ROY/sdm"
            class="btn-ghost"
            target="_blank"
            >⭐ Star on GitHub</a
          >
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import {
  animateCounter,
  parseStatNumber,
} from "./composables/useScrollAnimation";
import { isReducedMotion } from "./composables/useReducedMotion";

const stats = [
  { value: "12+", label: "Modules" },
  { value: "50+", label: "Case Studies" },
  { value: "200+", label: "Architecture Patterns" },
  { value: "1000+", label: "Engineers Learning" },
];

const statsBarRef = ref(null);
const displayValues = ref(stats.map((s) => s.value));
let cancelFns = [];
let observer = null;

onMounted(() => {
  if (isReducedMotion() || typeof IntersectionObserver === "undefined") {
    return;
  }

  const parsed = stats.map((s) => parseStatNumber(s.value));
  displayValues.value = parsed.map((p) => `${p.prefix}0${p.suffix}`);

  if (statsBarRef.value) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            observer?.unobserve(entry.target);
            cancelFns = parsed.map((p, i) =>
              animateCounter({
                from: 0,
                to: p.target,
                duration: 1200,
                onUpdate: (val) => {
                  displayValues.value[i] = `${p.prefix}${val}${p.suffix}`;
                },
              })
            );
          }
        });
      },
      { threshold: 0.2 }
    );
    observer.observe(statsBarRef.value);
  } else {
    cancelFns = parsed.map((p, i) =>
      animateCounter({
        from: 0,
        to: p.target,
        duration: 1200,
        onUpdate: (val) => {
          displayValues.value[i] = `${p.prefix}${val}${p.suffix}`;
        },
      })
    );
  }
});

onBeforeUnmount(() => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  cancelFns.forEach((fn) => fn());
  cancelFns = [];
});

const startSteps = [
  {
    icon: "📐",
    title: "Grasp the Foundations",
    desc: "Before designing any system, solidify your understanding of distributed systems concepts, CAP theorem, and core architecture principles.",
    tags: ["CAP Theorem", "Consistency", "Availability", "Latency"],
    link: "/01-foundations/README",
    color: "#10b981",
  },
  {
    icon: "📈",
    title: "Learn to Scale",
    desc: "Understand horizontal vs. vertical scaling, load balancing strategies, and how to design systems that handle millions of requests.",
    tags: ["Load Balancing", "Sharding", "Replication", "CDN"],
    link: "/02-scalability/README",
    color: "#3b82f6",
  },
  {
    icon: "🗄️",
    title: "Master Databases",
    desc: "Choose the right database for the job. Learn SQL, NoSQL, NewSQL, indexing strategies, and database partitioning patterns.",
    tags: ["SQL", "NoSQL", "Indexing", "Partitioning"],
    link: "/03-databases/README",
    color: "#8b5cf6",
  },
  {
    icon: "⚡",
    title: "Caching & Messaging",
    desc: "Speed up systems with caching layers (Redis, Memcached) and decouple services with message queues (Kafka, RabbitMQ).",
    tags: ["Redis", "Kafka", "CDN Cache", "Event Driven"],
    link: "/04-caching/README",
    color: "#f59e0b",
  },
  {
    icon: "🏗️",
    title: "Real-World Systems",
    desc: "Reverse-engineer production systems like Netflix, Uber, and WhatsApp. Understand their architectural decisions and trade-offs.",
    tags: ["Netflix", "Uber", "WhatsApp", "Twitter"],
    link: "/07-real-world-systems/netflix/README",
    color: "#ef4444",
  },
  {
    icon: "🎯",
    title: "Interview Preparation",
    desc: "Practice structured system design interviews using the 8-step framework. Tackle mock problems with expert-level solutions.",
    tags: ["Mock Interviews", "FAANG", "Trade-offs", "Scale"],
    link: "/12-interview-prep/README",
    color: "#ec4899",
  },
];

const frameworkSteps = [
  {
    icon: "📋",
    title: "Requirements Clarification",
    desc: "Define functional and non-functional requirements. Never assume — always ask.",
    checks: [
      "Functional requirements",
      "Non-functional requirements",
      "Scale constraints",
      "SLAs & SLOs",
    ],
    color: "#10b981",
  },
  {
    icon: "🧮",
    title: "Capacity Estimation",
    desc: "Back-of-the-envelope calculations for storage, bandwidth, and compute needs.",
    checks: [
      "DAU/MAU estimates",
      "Read/write ratios",
      "Storage requirements",
      "Bandwidth needs",
    ],
    color: "#3b82f6",
  },
  {
    icon: "🔌",
    title: "API Design",
    desc: "Define clean REST or gRPC API contracts before diving into implementation.",
    checks: [
      "REST endpoints",
      "Request/response schemas",
      "Versioning strategy",
      "Rate limiting",
    ],
    color: "#8b5cf6",
  },
  {
    icon: "📦",
    title: "Database Design",
    desc: "Choose SQL vs. NoSQL and design schemas optimized for your access patterns.",
    checks: [
      "Schema design",
      "SQL vs NoSQL choice",
      "Indexing strategy",
      "Normalization",
    ],
    color: "#f59e0b",
  },
  {
    icon: "🏛️",
    title: "High-Level Architecture",
    desc: "Draw the big picture — services, data flows, clients, and external dependencies.",
    checks: [
      "Component diagram",
      "Data flow arrows",
      "Client interaction",
      "External APIs",
    ],
    color: "#ef4444",
  },
  {
    icon: "🔬",
    title: "Deep Dive Design",
    desc: "Go deep on the 2–3 most critical or complex components of your system.",
    checks: [
      "Core algorithm",
      "Critical path",
      "Data pipelines",
      "Service internals",
    ],
    color: "#ec4899",
  },
  {
    icon: "⚖️",
    title: "Trade-offs & Bottlenecks",
    desc: "Identify failure points, discuss trade-offs, and propose mitigation strategies.",
    checks: [
      "Single points of failure",
      "CAP trade-offs",
      "Consistency models",
      "Fallback strategies",
    ],
    color: "#06b6d4",
  },
  {
    icon: "📊",
    title: "Monitoring & Observability",
    desc: "Define how you will observe, alert, and debug your system in production.",
    checks: [
      "Metrics (RED/USE)",
      "Distributed tracing",
      "Log aggregation",
      "Alerting strategy",
    ],
    color: "#84cc16",
  },
];

const paths = [
  {
    icon: "🌱",
    role: "Junior Engineer",
    duration: "4–6 weeks",
    desc: "Build a rock-solid foundation in distributed systems and core design principles.",
    topics: [
      "Foundations & CAP Theorem",
      "Databases (SQL + NoSQL)",
      "Basic Scalability",
      "Caching Fundamentals",
    ],
    link: "/01-foundations/README",
    color: "#10b981",
  },
  {
    icon: "🔥",
    role: "Mid-Level Engineer",
    duration: "6–8 weeks",
    desc: "Level up with real-world system analysis and messaging architecture patterns.",
    topics: [
      "Microservices Architecture",
      "Message Queues & Kafka",
      "Real-World Systems",
      "Design Patterns",
    ],
    link: "/06-microservices/README",
    color: "#3b82f6",
  },
  {
    icon: "👑",
    role: "Senior / Staff Engineer",
    duration: "8–12 weeks",
    desc: "Master advanced architectures, case studies, and interview-ready system design.",
    topics: [
      "Case Studies (Netflix, Uber)",
      "Academic Research",
      "Interview Framework",
      "Trade-off Analysis",
    ],
    link: "/12-interview-prep/README",
    color: "#8b5cf6",
  },
];
</script>
