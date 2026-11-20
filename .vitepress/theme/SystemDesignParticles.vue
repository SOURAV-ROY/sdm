<template>
  <div
    ref="containerRef"
    class="system-particles-container"
    :class="{ 'particles-active': isActive }"
  >
    <p :id="diagramDescriptionId" class="sdm-sr-only">
      Animated system-design topology: clients connect through DNS and a CDN to
      a load balancer, which fans requests out to gateway services, caches,
      databases, queues and background workers. The graphic is illustrative; the
      documentation describes each component in text.
    </p>
    <canvas
      ref="canvasRef"
      role="img"
      aria-label="Illustrative system architecture topology"
      :aria-describedby="diagramDescriptionId"
    ></canvas>
  </div>
</template>

<script setup>
import {
  ref,
  onMounted,
  onUnmounted,
  watch,
  computed,
  nextTick,
  useId,
} from "vue";
import { useData } from "vitepress";
import { useReducedMotion } from "./composables/useReducedMotion";

const { frontmatter } = useData();

// Task 3.3.2: the canvas RAF loop is skipped entirely for reduced-motion
// users — they get a single static topology render instead of drifting nodes.
const { isReduced } = useReducedMotion();

// Computed: are we on the home page?
const shouldRender = computed(() => frontmatter.value.layout === "home");

// isActive drives CSS visibility and RAF loop gating
const isActive = computed(() => shouldRender.value);

const containerRef = ref(null);
const canvasRef = ref(null);
// Task 3.3.4 — stable id for the hidden canvas description.
const diagramDescriptionId = `sdm-particles-${useId()}`;

// ─── mutable module-level state (reset-safe) ───────────────────────────────
let ctx = null;
let animationFrameId = null;
let width = 0;
let height = 0;
let dpr = 1;
let isDark = false;

// Interactive State
const mouse = { x: -9999, y: -9999, active: false, radius: 140 };
const pulses = [];
const ripples = [];

// ─── Node topology ─────────────────────────────────────────────────────────
const originalNodes = [
  // Col 0 – Clients
  { name: "Mobile App", type: "Client", xPct: 8, yPct: 35, icon: "📱" },
  { name: "Web Browser", type: "Client", xPct: 8, yPct: 65, icon: "💻" },
  // Col 1 – Edge
  { name: "Route53 DNS", type: "DNS", xPct: 22, yPct: 25, icon: "🌐" },
  { name: "Cloudflare CDN", type: "CDN", xPct: 22, yPct: 75, icon: "⚡" },
  // Col 2 – LB
  { name: "Nginx LB", type: "LB", xPct: 36, yPct: 50, icon: "⚖️" },
  // Col 3 – Gateway & Services
  { name: "Kong Gateway", type: "Gateway", xPct: 52, yPct: 50, icon: "🔌" },
  { name: "Auth Service", type: "Service", xPct: 52, yPct: 20, icon: "🔒" },
  { name: "User Service", type: "Service", xPct: 52, yPct: 42, icon: "👤" },
  { name: "Order Service", type: "Service", xPct: 52, yPct: 80, icon: "🛒" },
  // Col 4 – Data
  { name: "Redis Cache", type: "Cache", xPct: 72, yPct: 20, icon: "🔥" },
  { name: "Postgres DB", type: "Database", xPct: 72, yPct: 42, icon: "🗄️" },
  { name: "MongoDB", type: "Database", xPct: 72, yPct: 70, icon: "📦" },
  { name: "Kafka Queue", type: "Queue", xPct: 72, yPct: 90, icon: "📟" },
  // Col 5 – Workers
  { name: "Email Worker", type: "Worker", xPct: 88, yPct: 90, icon: "🤖" },
  { name: "Payment Worker", type: "Worker", xPct: 88, yPct: 70, icon: "💳" },
  { name: "S3 Storage", type: "Storage", xPct: 88, yPct: 40, icon: "☁️" },
];

const connections = [
  { from: 0, to: 2 },
  { from: 0, to: 3 },
  { from: 1, to: 2 },
  { from: 1, to: 3 },
  { from: 3, to: 4 },
  { from: 2, to: 4 },
  { from: 4, to: 5 },
  { from: 5, to: 6 },
  { from: 5, to: 7 },
  { from: 5, to: 8 },
  { from: 7, to: 9 },
  { from: 7, to: 10 },
  { from: 8, to: 11 },
  { from: 8, to: 12 },
  { from: 12, to: 13 },
  { from: 12, to: 14 },
  { from: 14, to: 11 },
  { from: 13, to: 15 },
];

let nodes = [];

// ─── Helpers ───────────────────────────────────────────────────────────────
const initNodes = () => {
  nodes = originalNodes.map((n, index) => {
    const targetX = (n.xPct / 100) * width;
    const targetY = (n.yPct / 100) * height;
    return {
      ...n,
      index,
      x: targetX,
      y: targetY,
      baseX: targetX,
      baseY: targetY,
      offsetX: 0,
      offsetY: 0,
      angleX: Math.random() * Math.PI * 2,
      angleY: Math.random() * Math.PI * 2,
      speedX: 0.005 + Math.random() * 0.01,
      speedY: 0.005 + Math.random() * 0.01,
      amplitude: 15 + Math.random() * 15,
      radius: 6,
      pulseRadius: 0,
      pulseDir: Math.random() > 0.5 ? 1 : -1,
      hoverScale: 0,
    };
  });
};

const updateNodePositions = () => {
  nodes.forEach((n) => {
    n.baseX = (n.xPct / 100) * width;
    n.baseY = (n.yPct / 100) * height;
  });
};

// Cap pulse count — reduce on low-end devices (< 4 logical cores)
const MAX_PULSES =
  typeof navigator !== "undefined" && navigator.hardwareConcurrency < 4
    ? 30
    : 60;

const spawnPulse = (fromIndex, toIndex, hopCount = 0) => {
  if (pulses.length > MAX_PULSES) return;
  pulses.push({
    from: fromIndex,
    to: toIndex,
    progress: 0,
    speed: 0.015 + Math.random() * 0.015,
    hopCount,
  });
};

const triggerSystemRequest = (startNodeIndex) => {
  if (nodes[startNodeIndex]) nodes[startNodeIndex].pulseRadius = 30;
  connections
    .filter((c) => c.from === startNodeIndex)
    .forEach((conn) => spawnPulse(conn.from, conn.to, 0));
};

// ─── Canvas setup ──────────────────────────────────────────────────────────
const setupCanvas = () => {
  if (!canvasRef.value || !containerRef.value) return false;

  const rect = containerRef.value.getBoundingClientRect();
  // Guard: element not yet painted
  if (rect.width === 0 || rect.height === 0) return false;

  width = rect.width;
  height = rect.height;
  dpr = window.devicePixelRatio || 1;

  const canvas = canvasRef.value;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  // Always get a fresh context so scale never accumulates
  ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  return true;
};

const handleResize = () => {
  if (!isActive.value) return;
  if (!setupCanvas()) return;

  if (nodes.length === 0) {
    initNodes();
  } else {
    updateNodePositions();
  }

  // The RAF loop is off for reduced motion, so repaint the static frame here.
  if (isReduced.value) draw();
};

// ─── Events ────────────────────────────────────────────────────────────────
const handleMouseMove = (e) => {
  if (!containerRef.value || !isActive.value || isReduced.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
  mouse.active = true;
};

const handleMouseLeave = () => {
  mouse.x = -9999;
  mouse.y = -9999;
  mouse.active = false;
};

const handleCanvasClick = (e) => {
  if (!containerRef.value || !isActive.value || isReduced.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const clickY = e.clientY - rect.top;

  ripples.push({
    x: clickX,
    y: clickY,
    radius: 0,
    maxRadius: 280,
    speed: 4,
    opacity: 0.4,
  });

  let clickedNode = null;
  let minDist = 35;
  nodes.forEach((n) => {
    const d = Math.hypot(n.x - clickX, n.y - clickY);
    if (d < minDist) {
      minDist = d;
      clickedNode = n;
    }
  });

  if (clickedNode) {
    triggerSystemRequest(clickedNode.index);
  } else {
    triggerSystemRequest([0, 1][Math.floor(Math.random() * 2)]);
  }
};

// ─── Draw ──────────────────────────────────────────────────────────────────
const drawGrid = () => {
  const gs = 60;
  ctx.strokeStyle = isDark ? "rgba(52,211,153,0.015)" : "rgba(4,120,87,0.02)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += gs) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += gs) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.fillStyle = isDark ? "rgba(52,211,153,0.04)" : "rgba(4,120,87,0.05)";
  for (let x = 0; x < width; x += gs * 2)
    for (let y = 0; y < height; y += gs * 2) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
};

const draw = () => {
  // Stop loop if navigated away or canvas not readies
  if (!isActive.value || !ctx || width === 0 || height === 0) {
    animationFrameId = null;
    return;
  }

  isDark = document.documentElement.classList.contains("dark");
  ctx.clearRect(0, 0, width, height);
  drawGrid();

  const reduced = isReduced.value;
  if (reduced) {
    // No transient motion state is kept for reduced-motion users.
    ripples.length = 0;
    pulses.length = 0;
  }

  // Update nodes — freeze at their base positions for reduced-motion users.
  nodes.forEach((n) => {
    if (reduced) {
      n.x = n.baseX;
      n.y = n.baseY;
      n.hoverScale = 0;
      n.pulseRadius = 0;
      return;
    }

    n.angleX += n.speedX;
    n.angleY += n.speedY;
    n.x = n.baseX + Math.sin(n.angleX) * n.amplitude;
    n.y = n.baseY + Math.cos(n.angleY) * n.amplitude;

    const d = Math.hypot(n.x - mouse.x, n.y - mouse.y);
    const hovered = d < mouse.radius && mouse.active;
    n.hoverScale = hovered
      ? Math.min(1, n.hoverScale + 0.08)
      : Math.max(0, n.hoverScale - 0.05);

    if (n.pulseRadius > 0) {
      n.pulseRadius += 0.8;
      if (n.pulseRadius > 35) n.pulseRadius = 0;
    }
  });

  // Ripples (arrays are empty for reduced-motion users)
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rip = ripples[i];
    rip.radius += rip.speed;
    rip.opacity -= 0.008;
    if (rip.opacity <= 0 || rip.radius >= rip.maxRadius) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = isDark
      ? `rgba(52,211,153,${rip.opacity})`
      : `rgba(4,120,87,${rip.opacity * 0.7})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
    ctx.stroke();

    nodes.forEach((n) => {
      if (
        Math.abs(Math.hypot(n.x - rip.x, n.y - rip.y) - rip.radius) < 3 &&
        n.pulseRadius === 0
      )
        triggerSystemRequest(n.index);
    });
  }

  // Pulses
  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    p.progress += p.speed;
    if (p.progress >= 1) {
      const dest = nodes[p.to];
      if (dest) {
        dest.pulseRadius = 15;
        if (p.hopCount < 3)
          connections
            .filter((c) => c.from === p.to)
            .forEach((nc) => spawnPulse(nc.from, nc.to, p.hopCount + 1));
      }
      pulses.splice(i, 1);
      continue;
    }
    const fn = nodes[p.from],
      tn = nodes[p.to];
    if (!fn || !tn) continue;
    const px = fn.x + (tn.x - fn.x) * p.progress;
    const py = fn.y + (tn.y - fn.y) * p.progress;
    ctx.fillStyle = isDark
      ? `rgba(52,211,153,${0.7 + (1 - p.progress) * 0.3})`
      : `rgba(16,185,129,${0.8 + (1 - p.progress) * 0.2})`;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 10;
    ctx.shadowColor = isDark ? "#34d399" : "#10b981";
    ctx.fillStyle = isDark ? "rgba(52,211,153,0.4)" : "rgba(16,185,129,0.3)";
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Connection lines
  connections.forEach((conn) => {
    const fn = nodes[conn.from],
      tn = nodes[conn.to];
    if (!fn || !tn) return;
    const maxHover = Math.max(fn.hoverScale, tn.hoverScale);
    if (maxHover > 0) {
      ctx.strokeStyle = isDark
        ? `rgba(52,211,153,${0.12 + maxHover * 0.25})`
        : `rgba(4,120,87,${0.12 + maxHover * 0.25})`;
      ctx.lineWidth = 1 + maxHover * 1.2;
    } else {
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)";
      ctx.lineWidth = 1;
    }
    ctx.beginPath();
    ctx.moveTo(fn.x, fn.y);
    ctx.lineTo(tn.x, tn.y);
    ctx.stroke();
  });

  // Nodes
  nodes.forEach((n) => {
    const radius = n.radius + n.hoverScale * 4;

    if (n.pulseRadius > 0) {
      ctx.strokeStyle = isDark
        ? `rgba(52,211,153,${1 - n.pulseRadius / 35})`
        : `rgba(4,120,87,${(1 - n.pulseRadius / 35) * 0.7})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.pulseRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (n.hoverScale > 0) {
      ctx.strokeStyle = isDark ? "rgba(52,211,153,0.35)" : "rgba(4,120,87,0.3)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      const angle = (Date.now() / 1200) * n.pulseDir;
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius + 8, angle, angle + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = isDark
      ? n.hoverScale > 0
        ? `rgba(52,211,153,${0.15 + n.hoverScale * 0.15})`
        : "rgba(255,255,255,0.03)"
      : n.hoverScale > 0
        ? `rgba(16,185,129,${0.08 + n.hoverScale * 0.1})`
        : "rgba(0,0,0,0.02)";
    ctx.strokeStyle = isDark
      ? n.hoverScale > 0
        ? `rgba(52,211,153,${0.45 + n.hoverScale * 0.45})`
        : "rgba(255,255,255,0.12)"
      : n.hoverScale > 0
        ? `rgba(4,120,87,${0.3 + n.hoverScale * 0.5})`
        : "rgba(0,0,0,0.1)";
    ctx.lineWidth = n.hoverScale > 0 ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark
      ? n.hoverScale > 0
        ? "#34d399"
        : "rgba(255,255,255,0.3)"
      : n.hoverScale > 0
        ? "#047857"
        : "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (n.hoverScale > 0) {
      const bubbleY = n.y - radius - 20;
      ctx.fillStyle = isDark ? "rgba(15,23,42,0.85)" : "rgba(255,255,255,0.95)";
      ctx.strokeStyle = isDark ? "rgba(52,211,153,0.3)" : "rgba(4,120,87,0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(n.x - 14, bubbleY - 14, 28, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = "13px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isDark ? "#e2e8f0" : "#1e293b";
      ctx.fillText(n.icon, n.x, bubbleY);
    }

    const textOpacity = 0.2 + n.hoverScale * 0.8;
    ctx.font =
      n.hoverScale > 0
        ? "500 11px Courier,monospace"
        : "400 10px Courier,monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = isDark
      ? `rgba(255,255,255,${textOpacity * 0.85})`
      : `rgba(15,23,42,${textOpacity * 0.75})`;
    ctx.fillText(
      n.hoverScale > 0 ? `[${n.name}]` : n.type,
      n.x,
      n.y + radius + 15
    );
  });

  // Task 3.3.2: render exactly one static frame for reduced-motion users.
  animationFrameId = reduced ? null : requestAnimationFrame(draw);
};

// ─── Start / Stop helpers ──────────────────────────────────────────────────

// Detect requestIdleCallback support (not available in Safari < 16)
const scheduleIdle = (cb) => {
  if (typeof requestIdleCallback !== "undefined") {
    requestIdleCallback(cb, { timeout: 1500 });
  } else {
    // Fallback: defer 200ms after current tasks
    setTimeout(cb, 200);
  }
};

const startAnimation = () => {
  // Reset transient state, so returning home feels fresh
  pulses.length = 0;
  ripples.length = 0;
  mouse.x = -9999;
  mouse.y = -9999;
  mouse.active = false;

  // ── KEY OPTIMIZATION ──────────────────────────────────────────────────
  // Defer canvas init to idle time so it never blocks FCP / LCP.
  // The browser will call this only after critical rendering is complete.
  nextTick().then(() => {
    scheduleIdle(() => {
      requestAnimationFrame(() => {
        const ok = setupCanvas();
        if (!ok) {
          // Retry once more if element wasn't painted yet
          requestAnimationFrame(() => {
            setupCanvas();
            nodes = [];
            initNodes();
            if (!animationFrameId) draw();
          });
          return;
        }
        nodes = [];
        initNodes();
        if (!animationFrameId) draw();
      });
    });
  });
};

const stopAnimation = () => {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
};

// ─── Lifecycle ─────────────────────────────────────────────────────────────
onMounted(() => {
  window.addEventListener("resize", handleResize);
  window.addEventListener("mousemove", handleMouseMove);
  window.addEventListener("mouseleave", handleMouseLeave);
  window.addEventListener("click", handleCanvasClick);

  isDark = document.documentElement.classList.contains("dark");

  // Only start if we land on home page directly
  if (isActive.value) startAnimation();
});

onUnmounted(() => {
  window.removeEventListener("resize", handleResize);
  window.removeEventListener("mousemove", handleMouseMove);
  window.removeEventListener("mouseleave", handleMouseLeave);
  window.removeEventListener("click", handleCanvasClick);
  stopAnimation();
});

// ─── KEY FIX: Watch navigation between home ↔ docs ─────────────────────────
// Component stays mounted always (no v-if). We just start/stop the RAF loop.
watch(isActive, (active) => {
  if (active) {
    startAnimation();
  } else {
    stopAnimation();
  }
});

// Task 3.3.2: react to a live OS preference change without a reload.
watch(isReduced, (reduced) => {
  if (!isActive.value) return;
  if (reduced) {
    stopAnimation();
    draw(); // one final static frame
  } else if (!animationFrameId) {
    startAnimation();
  }
});
</script>

<style scoped>
/*
 * Base layout styles live here; paint/contain rules are in custom.css
 * so the browser can apply CSS containment from the first stylesheet parse.
 */

.system-particles-container.particles-active {
  opacity: 0.65;
  /* Promote to its own compositor layer only while animating */
  will-change: opacity;
}

.dark .system-particles-container.particles-active {
  opacity: 0.85;
}

/* Remove will-change once idle to free compositor memory */
.system-particles-container:not(.particles-active) {
  will-change: auto;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* Task 3.3.2: the static canvas frame needs no compositor promotion. */
@media (prefers-reduced-motion: reduce) {
  .system-particles-container.particles-active {
    will-change: auto;
  }
}
</style>
