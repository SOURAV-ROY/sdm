<template>
  <div
    v-if="shouldRender"
    ref="containerRef"
    class="system-particles-container"
  >
    <canvas ref="canvasRef"></canvas>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from "vue";
import { useData } from "vitepress";

const { frontmatter } = useData();

// Only render on homepage
const shouldRender = computed(() => frontmatter.value.layout === "home");

const containerRef = ref(null);
const canvasRef = ref(null);

let ctx = null;
let animationFrameId = null;
let width = 0;
let height = 0;
let dpr = 1;
let isDark = true;
let observer = null;
let isVisible = true;

// Interactive State
const mouse = { x: -1000, y: -1000, active: false, radius: 140 };
const pulses = []; // Request packets flowing down lines
const ripples = []; // Ripple waves expanding from clicks

// Define nodes representing a logical system architecture blueprint
// baseX, baseY are in percentage coordinates (0 to 100)
const originalNodes = [
  // Col 0: Clients (x = 8%)
  { name: "Mobile App", type: "Client", xPct: 8, yPct: 35, icon: "📱" },
  { name: "Web Browser", type: "Client", xPct: 8, yPct: 65, icon: "💻" },

  // Col 1: DNS & Edge (x = 22%)
  { name: "Route53 DNS", type: "DNS", xPct: 22, yPct: 25, icon: "🌐" },
  { name: "Cloudflare CDN", type: "CDN", xPct: 22, yPct: 75, icon: "⚡" },

  // Col 2: Load Balancer (x = 36%)
  { name: "Nginx LB", type: "LB", xPct: 36, yPct: 50, icon: "⚖️" },

  // Col 3: Gateway & Services (x = 52%)
  { name: "Kong Gateway", type: "Gateway", xPct: 52, yPct: 50, icon: "🔌" },
  { name: "Auth Service", type: "Service", xPct: 52, yPct: 20, icon: "🔒" },
  { name: "User Service", type: "Service", xPct: 52, yPct: 42, icon: "👤" },
  { name: "Order Service", type: "Service", xPct: 52, yPct: 80, icon: "🛒" },

  // Col 4: Data Layer & Queue (x = 72%)
  { name: "Redis Cache", type: "Cache", xPct: 72, yPct: 20, icon: "🔥" },
  { name: "Postgres DB", type: "Database", xPct: 72, yPct: 42, icon: "🗄️" },
  { name: "MongoDB", type: "Database", xPct: 72, yPct: 70, icon: "📦" },
  { name: "Kafka Queue", type: "Queue", xPct: 72, yPct: 90, icon: "📟" },

  // Col 5: Workers & Storage (x = 88%)
  { name: "Email Worker", type: "Worker", xPct: 88, yPct: 90, icon: "🤖" },
  { name: "Payment Worker", type: "Worker", xPct: 88, yPct: 70, icon: "💳" },
  { name: "S3 Storage", type: "Storage", xPct: 88, yPct: 40, icon: "☁️" },
];

// Predefined architecture connections (indices in originalNodes)
const connections = [
  { from: 0, to: 2 }, // Mobile App -> DNS
  { from: 0, to: 3 }, // Mobile App -> CDN
  { from: 1, to: 2 }, // Web Browser -> DNS
  { from: 1, to: 3 }, // Web Browser -> CDN
  { from: 3, to: 4 }, // CDN -> LB (cache miss)
  { from: 2, to: 4 }, // DNS -> LB
  { from: 4, to: 5 }, // LB -> Gateway
  { from: 5, to: 6 }, // Gateway -> Auth
  { from: 5, to: 7 }, // Gateway -> User
  { from: 5, to: 8 }, // Gateway -> Order
  { from: 7, to: 9 }, // User -> Cache
  { from: 7, to: 10 }, // User -> Postgres
  { from: 8, to: 11 }, // Order -> MongoDB
  { from: 8, to: 12 }, // Order -> Kafka
  { from: 12, to: 13 }, // Kafka -> Email Worker
  { from: 12, to: 14 }, // Kafka -> Payment Worker
  { from: 14, to: 11 }, // Payment Worker -> MongoDB
  { from: 13, to: 15 }, // Email Worker -> S3
];

// State nodes built dynamically on mount/resize
let nodes = [];

// Initialize nodes with position, drift, speed, and size details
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
      // Slow organic drift offset bounds
      offsetX: 0,
      offsetY: 0,
      angleX: Math.random() * Math.PI * 2,
      angleY: Math.random() * Math.PI * 2,
      speedX: 0.005 + Math.random() * 0.01,
      speedY: 0.005 + Math.random() * 0.01,
      amplitude: 15 + Math.random() * 15,
      // Render attributes
      radius: 6,
      pulseRadius: 0,
      pulseDir: 1,
      hoverScale: 0, // Transition progress (0 to 1) for hover
      activePulse: false,
    };
  });
};

// Adjust positions on resize
const updateNodePositions = () => {
  nodes.forEach((n) => {
    const targetX = (n.xPct / 100) * width;
    const targetY = (n.yPct / 100) * height;
    n.baseX = targetX;
    n.baseY = targetY;
  });
};

// Spawn a pulse packet along network connections
const spawnPulse = (fromIndex, toIndex, hopCount = 0) => {
  if (pulses.length > 80) return; // Performance protection cap

  pulses.push({
    from: fromIndex,
    to: toIndex,
    progress: 0,
    speed: 0.015 + Math.random() * 0.015,
    hopCount,
  });
};

// Trigger standard API request flow: Client -> DNS -> LB -> Gateway -> Service -> Cache/DB
const triggerSystemRequest = (startNodeIndex) => {
  // Add highlight/ping animation to start node
  if (nodes[startNodeIndex]) {
    nodes[startNodeIndex].pulseRadius = 30;
  }

  // Find immediate connections
  const outbound = connections.filter((c) => c.from === startNodeIndex);
  outbound.forEach((conn) => {
    spawnPulse(conn.from, conn.to, 0);
  });
};

// Ripple expanding from click
const triggerClickRipple = (clientX, clientY) => {
  ripples.push({
    x: clientX,
    y: clientY,
    radius: 0,
    maxRadius: 280,
    speed: 4,
    opacity: 0.4,
  });

  // Find if a node was clicked directly
  let clickedNode = null;
  let minDist = 35;

  nodes.forEach((n) => {
    const dist = Math.hypot(n.x - clientX, n.y - clientY);
    if (dist < minDist) {
      minDist = dist;
      clickedNode = n;
    }
  });

  if (clickedNode) {
    triggerSystemRequest(clickedNode.index);
  } else {
    // If clicked empty space, spawn standard requests from random client nodes
    const clientIndices = [0, 1];
    const randomClient =
      clientIndices[Math.floor(Math.random() * clientIndices.length)];
    triggerSystemRequest(randomClient);
  }
};

// Handle canvas resizing
const handleResize = () => {
  if (!canvasRef.value || !containerRef.value) return;

  const rect = containerRef.value.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  dpr = window.devicePixelRatio || 1;

  canvasRef.value.width = width * dpr;
  canvasRef.value.height = height * dpr;
  canvasRef.value.style.width = `${width}px`;
  canvasRef.value.style.height = `${height}px`;

  if (ctx) {
    ctx.scale(dpr, dpr);
  }

  if (nodes.length === 0) {
    initNodes();
  } else {
    updateNodePositions();
  }
};

// Track mouse events globally to avoid blocking pointer events
const handleMouseMove = (e) => {
  if (!containerRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
  mouse.active = true;
};

const handleMouseLeave = () => {
  mouse.x = -1000;
  mouse.y = -1000;
  mouse.active = false;
};

const handleCanvasClick = (e) => {
  if (!containerRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const clickY = e.clientY - rect.top;
  triggerClickRipple(clickX, clickY);
};

// Render the grid blueprint background
const drawGrid = () => {
  const gridSize = 60;
  ctx.strokeStyle = isDark
    ? "rgba(52, 211, 153, 0.015)"
    : "rgba(4, 120, 87, 0.02)";
  ctx.lineWidth = 1;

  // Draw vertical grid lines
  for (let x = 0; x < width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Draw horizontal grid lines
  for (let y = 0; y < height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw blueprint crosshairs / grid dots
  ctx.fillStyle = isDark
    ? "rgba(52, 211, 153, 0.04)"
    : "rgba(4, 120, 87, 0.05)";
  for (let x = 0; x < width; x += gridSize * 2) {
    for (let y = 0; y < height; y += gridSize * 2) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

// Primary draw frame
const draw = () => {
  if (!ctx || !isVisible) return;

  // Check theme dynamically
  isDark = document.documentElement.classList.contains("dark");

  // Clear with a faint fade-out tail for animations
  ctx.clearRect(0, 0, width, height);

  // Draw Grid Blueprint
  drawGrid();

  // Update drift and hover values of nodes
  nodes.forEach((n) => {
    // Slow periodic drift around base position
    n.angleX += n.speedX;
    n.angleY += n.speedY;
    n.offsetX = Math.sin(n.angleX) * n.amplitude;
    n.offsetY = Math.cos(n.angleY) * n.amplitude;

    n.x = n.baseX + n.offsetX;
    n.y = n.baseY + n.offsetY;

    // Smooth hover animation scaling
    const distToMouse = Math.hypot(n.x - mouse.x, n.y - mouse.y);
    const isHovered = distToMouse < mouse.radius && mouse.active;

    if (isHovered) {
      n.hoverScale = Math.min(1, n.hoverScale + 0.08);
    } else {
      n.hoverScale = Math.max(0, n.hoverScale - 0.05);
    }

    // Node ping pulse (clicks)
    if (n.pulseRadius > 0) {
      n.pulseRadius += 0.8;
      if (n.pulseRadius > 35) n.pulseRadius = 0;
    }
  });

  // Update & Draw Click Ripples
  ripples.forEach((rip, rIdx) => {
    rip.radius += rip.speed;
    rip.opacity -= 0.008;

    if (rip.opacity <= 0 || rip.radius >= rip.maxRadius) {
      ripples.splice(rIdx, 1);
      return;
    }

    ctx.strokeStyle = isDark
      ? `rgba(52, 211, 153, ${rip.opacity})`
      : `rgba(4, 120, 87, ${rip.opacity * 0.7})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Trigger packets on nodes that the ripple passes over
    nodes.forEach((n) => {
      const dist = Math.hypot(n.x - rip.x, n.y - rip.y);
      // If ripple boundary intersects node
      if (Math.abs(dist - rip.radius) < 3 && n.pulseRadius === 0) {
        triggerSystemRequest(n.index);
      }
    });
  });

  // Update & Draw Pulses (Packets traversing connections)
  pulses.forEach((p, pIdx) => {
    p.progress += p.speed;

    if (p.progress >= 1) {
      // Packet reached destination!
      const destNode = nodes[p.to];
      if (destNode) {
        destNode.pulseRadius = 15; // Trigger node pulse ping

        // Propagation chain: client -> LB -> API -> database/cache with decremented hop counts
        if (p.hopCount < 3) {
          // Find connections that start from the destination node
          const nextConns = connections.filter((c) => c.from === p.to);
          nextConns.forEach((nc) => {
            // Cascade with slight delay or directly
            spawnPulse(nc.from, nc.to, p.hopCount + 1);
          });
        }
      }

      pulses.splice(pIdx, 1);
      return;
    }

    const fromNode = nodes[p.from];
    const toNode = nodes[p.to];
    if (!fromNode || !toNode) return;

    // Calculate current coordinate of the pulse along the Bezier / line
    const px = fromNode.x + (toNode.x - fromNode.x) * p.progress;
    const py = fromNode.y + (toNode.y - fromNode.y) * p.progress;

    // Draw flowing packet
    const pulseColor = isDark
      ? `rgba(52, 211, 153, ${0.7 + (1 - p.progress) * 0.3})`
      : `rgba(16, 185, 129, ${0.8 + (1 - p.progress) * 0.2})`;

    ctx.fillStyle = pulseColor;
    ctx.beginPath();
    // Small glowing packet dot
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();

    // Add packet glow/halo
    ctx.shadowBlur = 10;
    ctx.shadowColor = isDark ? "#34d399" : "#10b981";
    ctx.fillStyle = isDark
      ? "rgba(52, 211, 153, 0.4)"
      : "rgba(16, 185, 129, 0.3)";
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow blur immediately
    ctx.shadowBlur = 0;
  });

  // Draw Static & Hovered Network Connection Lines
  connections.forEach((conn) => {
    const fromNode = nodes[conn.from];
    const toNode = nodes[conn.to];
    if (!fromNode || !toNode) return;

    // Determine connection glow based on node hover state
    const maxHover = Math.max(fromNode.hoverScale, toNode.hoverScale);

    let strokeColor = "";
    let lineWidth = 1;

    if (maxHover > 0) {
      // Dynamic blended color on hover
      const opacity = 0.12 + maxHover * 0.25;
      strokeColor = isDark
        ? `rgba(52, 211, 153, ${opacity})`
        : `rgba(4, 120, 87, ${opacity})`;
      lineWidth = 1 + maxHover * 1.2;
    } else {
      strokeColor = isDark
        ? "rgba(255, 255, 255, 0.05)"
        : "rgba(0, 0, 0, 0.04)";
      lineWidth = 1;
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;

    ctx.beginPath();
    ctx.moveTo(fromNode.x, fromNode.y);
    ctx.lineTo(toNode.x, toNode.y);
    ctx.stroke();
  });

  // Draw Nodes
  nodes.forEach((n) => {
    // Hover interpolation
    const radius = n.radius + n.hoverScale * 4;

    // 1. Draw the outer glowing ring on click-ping or mouse-hover
    if (n.pulseRadius > 0) {
      ctx.strokeStyle = isDark
        ? `rgba(52, 211, 153, ${1 - n.pulseRadius / 35})`
        : `rgba(4, 120, 87, ${(1 - n.pulseRadius / 35) * 0.7})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.pulseRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Draw subtle orbiting dashes if hovered
    if (n.hoverScale > 0) {
      ctx.strokeStyle = isDark
        ? "rgba(52, 211, 153, 0.35)"
        : "rgba(4, 120, 87, 0.3)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(
        n.x,
        n.y,
        radius + 8,
        (Date.now() / 1000) * n.pulseDir,
        (Date.now() / 1000) * n.pulseDir + Math.PI * 2
      );
      ctx.stroke();
      ctx.setLineDash([]); // Reset
    }

    // 3. Draw core node body
    let nodeBg = "";
    let nodeBorder = "";

    if (isDark) {
      nodeBg =
        n.hoverScale > 0
          ? `rgba(52, 211, 153, ${0.15 + n.hoverScale * 0.15})`
          : "rgba(255, 255, 255, 0.03)";
      nodeBorder =
        n.hoverScale > 0
          ? `rgba(52, 211, 153, ${0.45 + n.hoverScale * 0.45})`
          : "rgba(255, 255, 255, 0.12)";
    } else {
      nodeBg =
        n.hoverScale > 0
          ? `rgba(16, 185, 129, ${0.08 + n.hoverScale * 0.1})`
          : "rgba(0, 0, 0, 0.02)";
      nodeBorder =
        n.hoverScale > 0
          ? `rgba(4, 120, 87, ${0.3 + n.hoverScale * 0.5})`
          : "rgba(0, 0, 0, 0.1)";
    }

    ctx.fillStyle = nodeBg;
    ctx.strokeStyle = nodeBorder;
    ctx.lineWidth = n.hoverScale > 0 ? 2 : 1.5;

    ctx.beginPath();
    ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Draw mini dot inside
    ctx.fillStyle = isDark
      ? n.hoverScale > 0
        ? "#34d399"
        : "rgba(255, 255, 255, 0.3)"
      : n.hoverScale > 0
        ? "#047857"
        : "rgba(0, 0, 0, 0.25)";
    ctx.beginPath();
    ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 5. Draw the system icon above or beside on hover
    if (n.hoverScale > 0) {
      ctx.font = "13px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";

      // Floating icon bubble
      const bubbleY = n.y - radius - 20;
      ctx.fillStyle = isDark
        ? "rgba(15, 23, 42, 0.85)"
        : "rgba(255, 255, 255, 0.95)";
      ctx.strokeStyle = isDark
        ? "rgba(52, 211, 153, 0.3)"
        : "rgba(4, 120, 87, 0.2)";
      ctx.lineWidth = 1;

      // Rounded rect for icon bubble
      ctx.beginPath();
      ctx.roundRect(n.x - 14, bubbleY - 14, 28, 28, 6);
      ctx.fill();
      ctx.stroke();

      // Render Emoji Icon
      ctx.fillText(n.icon, n.x, bubbleY);
    }

    // 6. Draw clean minimalist text labels (fade-in on hover)
    const textOpacity = 0.2 + n.hoverScale * 0.8;
    ctx.font =
      n.hoverScale > 0
        ? "500 11px Courier, monospace"
        : "400 10px Courier, monospace";
    ctx.textAlign = "center";

    ctx.fillStyle = isDark
      ? `rgba(255, 255, 255, ${textOpacity * 0.85})`
      : `rgba(15, 23, 42, ${textOpacity * 0.75})`;

    // Label placement
    const textY = n.y + radius + 15;
    ctx.fillText(n.hoverScale > 0 ? `[${n.name}]` : n.type, n.x, textY);
  });

  // Queue next frame
  animationFrameId = requestAnimationFrame(draw);
};

// Active observer to toggle off-screen rendering
onMounted(() => {
  // Global event registration
  window.addEventListener("resize", handleResize);
  window.addEventListener("mousemove", handleMouseMove);
  window.addEventListener("mouseleave", handleMouseLeave);
  window.addEventListener("click", handleCanvasClick);

  handleResize();

  // Initialize CTX
  if (canvasRef.value) {
    ctx = canvasRef.value.getContext("2d");
    handleResize();

    // Intersection Observer to stop rendering when not visible
    if ("IntersectionObserver" in window && containerRef.value) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isVisible = entry.isIntersecting;
            if (isVisible) {
              // Resume
              if (!animationFrameId) {
                draw();
              }
            } else {
              // Cancel to save CPU
              if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
                animationFrameId = null;
              }
            }
          });
        },
        { threshold: 0.05 }
      );
      observer.observe(containerRef.value);
    } else {
      draw();
    }
  }

  // Set initial client state for mouse
  isDark = document.documentElement.classList.contains("dark");
});

onUnmounted(() => {
  window.removeEventListener("resize", handleResize);
  window.removeEventListener("mousemove", handleMouseMove);
  window.removeEventListener("mouseleave", handleMouseLeave);
  window.removeEventListener("click", handleCanvasClick);

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }
  if (observer && containerRef.value) {
    observer.unobserve(containerRef.value);
  }
});

// Watch layout frontmatter changes to properly re-initialize when jumping pages
watch(
  () => frontmatter.value.layout,
  (newLayout) => {
    if (newLayout === "home") {
      setTimeout(() => {
        handleResize();
      }, 100);
    }
  }
);
</script>

<style scoped>
.system-particles-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  opacity: 0.65;
  transition: opacity 0.5s ease;
}

.dark .system-particles-container {
  opacity: 0.85;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
