<template>
  <div ref="sceneRef" class="hero-architecture">
    <svg
      viewBox="0 0 520 340"
      role="img"
      aria-labelledby="hero-architecture-title hero-architecture-description"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title id="hero-architecture-title">
        System architecture request flow
      </title>
      <desc id="hero-architecture-description">
        Requests travel from clients through an API gateway to application
        services and a data layer. Services also publish background work to a
        queue and worker.
      </desc>

      <defs>
        <linearGradient id="architecture-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--vp-c-bg-elv)" />
          <stop offset="100%" stop-color="var(--vp-c-bg-alt)" />
        </linearGradient>
        <linearGradient id="architecture-flow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#10b981" />
          <stop offset="100%" stop-color="#38bdf8" />
        </linearGradient>
        <filter
          id="architecture-glow"
          x="-100%"
          y="-100%"
          width="300%"
          height="300%"
        >
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g class="architecture-caption">
        <rect x="22" y="24" width="154" height="28" rx="14" />
        <circle cx="39" cy="38" r="4" />
        <text x="52" y="42">LIVE REQUEST FLOW</text>
      </g>

      <g class="architecture-connectors">
        <path d="M104 145H146" />
        <path d="M238 145H280" />
        <path d="M372 145H414" />
        <path d="M326 178V242" />
        <path d="M372 269H414" />
        <path d="M104 145H146" class="architecture-flow-line" />
        <path d="M238 145H280" class="architecture-flow-line" />
        <path d="M372 145H414" class="architecture-flow-line" />
        <path d="M326 178V242" class="architecture-flow-line" />
        <path d="M372 269H414" class="architecture-flow-line" />
      </g>

      <g class="architecture-node" transform="translate(12 111)">
        <rect width="92" height="68" rx="14" />
        <circle class="architecture-node-icon" cx="20" cy="23" r="6" />
        <text class="architecture-node-title" x="14" y="46">Clients</text>
        <text class="architecture-node-detail" x="14" y="59">Web + mobile</text>
      </g>
      <g class="architecture-node" transform="translate(146 111)">
        <rect width="92" height="68" rx="14" />
        <path class="architecture-node-icon" d="M20 15 28 23 20 31 12 23Z" />
        <text class="architecture-node-title" x="14" y="46">API Gateway</text>
        <text class="architecture-node-detail" x="14" y="59">
          Route + protect
        </text>
      </g>
      <g class="architecture-node" transform="translate(280 111)">
        <rect width="92" height="68" rx="14" />
        <rect
          class="architecture-node-icon"
          x="13"
          y="16"
          width="14"
          height="14"
          rx="4"
        />
        <text class="architecture-node-title" x="14" y="46">Services</text>
        <text class="architecture-node-detail" x="14" y="59">
          Business logic
        </text>
      </g>
      <g class="architecture-node" transform="translate(414 111)">
        <rect width="92" height="68" rx="14" />
        <ellipse class="architecture-node-icon" cx="20" cy="18" rx="8" ry="3" />
        <path
          class="architecture-node-icon"
          d="M12 18v10c0 4 16 4 16 0V18M12 23c0 4 16 4 16 0"
        />
        <text class="architecture-node-title" x="14" y="46">Data Layer</text>
        <text class="architecture-node-detail" x="14" y="59">
          Cache + storage
        </text>
      </g>

      <g
        class="architecture-node architecture-node-secondary"
        transform="translate(280 242)"
      >
        <rect width="92" height="54" rx="13" />
        <path
          class="architecture-node-icon"
          d="M14 16h12v12H14zM17 19h6M17 22h6M17 25h4"
        />
        <text class="architecture-node-title" x="34" y="24">Queue</text>
        <text class="architecture-node-detail" x="14" y="43">Async events</text>
      </g>
      <g
        class="architecture-node architecture-node-secondary"
        transform="translate(414 242)"
      >
        <rect width="92" height="54" rx="13" />
        <path class="architecture-node-icon" d="M13 18h14M13 23h10M13 28h7" />
        <text class="architecture-node-title" x="34" y="24">Worker</text>
        <text class="architecture-node-detail" x="14" y="43">
          Background jobs
        </text>
      </g>

      <g class="architecture-packets" filter="url(#architecture-glow)">
        <circle
          class="architecture-packet"
          cx="104"
          cy="145"
          r="4"
          data-dx="42"
          data-dy="0"
        />
        <circle
          class="architecture-packet"
          cx="238"
          cy="145"
          r="4"
          data-dx="42"
          data-dy="0"
        />
        <circle
          class="architecture-packet"
          cx="372"
          cy="145"
          r="4"
          data-dx="42"
          data-dy="0"
        />
        <circle
          class="architecture-packet"
          cx="326"
          cy="178"
          r="4"
          data-dx="0"
          data-dy="64"
        />
        <circle
          class="architecture-packet"
          cx="372"
          cy="269"
          r="4"
          data-dx="42"
          data-dy="0"
        />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { JSAnimation } from "animejs";
import { useReducedMotion } from "./composables/useReducedMotion";

const sceneRef = ref<HTMLDivElement | null>(null);
const { isReduced } = useReducedMotion();

let mounted = false;
let requestId = 0;
let animations: JSAnimation[] = [];

async function startAnimation() {
  if (!mounted || isReduced.value || animations.length) return;

  const currentRequest = ++requestId;
  await new Promise<void>((resolve) => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => resolve(), { timeout: 1200 });
    } else {
      window.setTimeout(resolve, 600);
    }
  });
  if (!mounted || isReduced.value || currentRequest !== requestId) return;

  const { animate } = await import("animejs");
  if (!mounted || isReduced.value || currentRequest !== requestId) return;

  const packets =
    sceneRef.value?.querySelectorAll<SVGCircleElement>(
      ".architecture-packet"
    ) ?? [];

  animations = Array.from(packets, (packet, index) =>
    animate(packet, {
      translateX: Number(packet.dataset.dx),
      translateY: Number(packet.dataset.dy),
      duration: 1800,
      delay: index * 260,
      ease: "inOutSine",
      alternate: true,
      loop: true,
    })
  );
}

function stopAnimation() {
  requestId += 1;
  animations.forEach((animation) => animation.revert());
  animations = [];
}

watch(isReduced, (reduced) => {
  if (reduced) stopAnimation();
  else void startAnimation();
});

onMounted(() => {
  mounted = true;
  if (!isReduced.value) void startAnimation();
});

onBeforeUnmount(() => {
  mounted = false;
  stopAnimation();
});
</script>

<style scoped>
.hero-architecture {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  color: var(--vp-c-text-1);
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.architecture-caption rect {
  fill: color-mix(in srgb, var(--vp-c-brand-1) 10%, var(--vp-c-bg));
  stroke: color-mix(in srgb, var(--vp-c-brand-1) 28%, transparent);
}

.architecture-caption circle,
.architecture-packet {
  fill: #10b981;
}

.architecture-caption text {
  fill: var(--vp-c-text-2);
  font:
    700 10px/1 Inter,
    sans-serif;
  letter-spacing: 1.1px;
}

.architecture-connectors path {
  fill: none;
  stroke: color-mix(in srgb, var(--vp-c-brand-1) 25%, var(--vp-c-divider));
  stroke-linecap: round;
  stroke-width: 2;
}

.architecture-connectors .architecture-flow-line {
  stroke: url("#architecture-flow");
  stroke-width: 1;
  opacity: 0.52;
}

.architecture-node > rect {
  fill: url("#architecture-card");
  stroke: color-mix(in srgb, var(--vp-c-brand-1) 24%, var(--vp-c-divider));
  stroke-width: 1.25;
}

.architecture-node-secondary > rect {
  fill: color-mix(in srgb, var(--vp-c-brand-1) 5%, var(--vp-c-bg));
}

.architecture-node-icon {
  fill: color-mix(in srgb, var(--vp-c-brand-1) 18%, var(--vp-c-bg));
  stroke: var(--vp-c-brand-1);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.architecture-node-title {
  fill: var(--vp-c-text-1);
  font:
    700 12px/1.2 Inter,
    sans-serif;
}

.architecture-node-detail {
  fill: var(--vp-c-text-2);
  font:
    500 9px/1.2 Inter,
    sans-serif;
}

.architecture-packet {
  stroke: var(--vp-c-bg);
  stroke-width: 1;
}

@media (max-width: 639px) {
  .hero-architecture {
    max-width: 340px;
  }
}
</style>
