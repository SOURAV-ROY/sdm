---
title: Docker
related:
  - microservices/README
  - microservices/distributed-systems
  - microservices/grpc
  - case-studies/04-ecommerce-microservices
  - monitoring/prometheus-grafana
---

<script setup>
const dockerPlaygroundCode = `// Interactive Docker Engine & Container Runtime Simulator
// Demonstrates: 1) OverlayFS Layer Cache Hits vs. Invalidations + Multi-Stage Reduction
//               2) User-Defined Bridge DNS (127.0.0.11) & Network Isolation
//               3) cgroups v2 CPU Quota Throttling & OOM (Exit 137) Restart Backoff
// Click "Run Code" to inspect how Docker builds, networks, and limits containers!

// === 1. Layer Cache & Multi-Stage Build Simulator ===
function hashLayer(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function buildDockerfile(name, instructions, fileHashes, cacheStore) {
  let parentDigest = "root";
  let totalBuildMs = 0;
  let hits = 0;
  const trace = [];

  for (const step of instructions) {
    const depHash = step.watch.map((k) => k + "=" + fileHashes[k]).join("|");
    const layerDigest = hashLayer(parentDigest + "|" + step.cmd + "|" + depHash);
    const hit = cacheStore.has(layerDigest);
    if (hit) hits++;
    const stepMs = hit ? 15 : step.costMs;
    totalBuildMs += stepMs;
    cacheStore.add(layerDigest);
    parentDigest = layerDigest;
    trace.push({
      step: step.cmd,
      digest: layerDigest,
      status: hit ? "CACHED" : "REBUILT",
      ms: stepMs,
    });
  }
  return { name, totalBuildMs, hits, totalSteps: instructions.length, trace };
}

const naiveSteps = [
  { cmd: "FROM node:20-alpine", watch: ["base"], costMs: 4000 },
  { cmd: "COPY . .", watch: ["pkg", "src"], costMs: 250 },
  { cmd: "RUN npm ci", watch: [], costMs: 32000 },
];

const optimizedSteps = [
  { cmd: "FROM node:20-alpine", watch: ["base"], costMs: 4000 },
  { cmd: "COPY package*.json ./", watch: ["pkg"], costMs: 120 },
  { cmd: "RUN npm ci --omit=dev", watch: [], costMs: 32000 },
  { cmd: "COPY src/ ./src/", watch: ["src"], costMs: 180 },
];

const naiveCache = new Set();
const optCache = new Set();
const commit1 = { base: "node20", pkg: "lock_v1", src: "srv_v1" };
const commit2 = { base: "node20", pkg: "lock_v1", src: "srv_v2" }; // only src changed!

buildDockerfile("Naive Cold", naiveSteps, commit1, naiveCache);
buildDockerfile("Optimized Cold", optimizedSteps, commit1, optCache);

log("=== 1. Layer Cache Simulation After Editing src/server.js ===");
const naiveWarm = buildDockerfile("Naive Rebuild", naiveSteps, commit2, naiveCache);
const optWarm = buildDockerfile("Optimized Rebuild", optimizedSteps, commit2, optCache);
log("Naive Build:    ", naiveWarm.totalBuildMs + " ms (" + naiveWarm.hits + "/" + naiveWarm.totalSteps + " cached — npm ci busted!)");
log("Optimized Build:", optWarm.totalBuildMs + " ms (" + optWarm.hits + "/" + optWarm.totalSteps + " cached — npm ci skipped!)");

const builderMb = 910;
const alpineProdMb = 78;
const reductionPct = (((builderMb - alpineProdMb) / builderMb) * 100).toFixed(1);
log("Multi-Stage Size: " + builderMb + " MB builder -> " + alpineProdMb + " MB alpine (" + reductionPct + "% smaller)");

// === 2. User-Defined Bridge Network DNS & Segmentation ===
class BridgeNetwork {
  constructor(name, subnetPrefix) {
    this.name = name;
    this.subnetPrefix = subnetPrefix;
    this.nextHost = 2;
    this.dns = new Map();
  }

  attach(serviceName, port) {
    const ip = this.subnetPrefix + "." + this.nextHost++;
    this.dns.set(serviceName, { ip, port });
    return ip;
  }

  resolve(fromService, targetService) {
    if (!this.dns.has(fromService)) {
      return { ok: false, error: "Source " + fromService + " not attached to " + this.name };
    }
    const target = this.dns.get(targetService);
    if (!target) {
      return { ok: false, error: "ENOTFOUND " + targetService + " on " + this.name };
    }
    return { ok: true, endpoint: target.ip + ":" + target.port, network: this.name };
  }
}

const frontendNet = new BridgeNetwork("frontend-net", "172.21.0");
const backendNet = new BridgeNetwork("backend-net", "172.22.0");

frontendNet.attach("nginx", 80);
frontendNet.attach("api", 3000); // API spans both networks
backendNet.attach("api", 3000);
backendNet.attach("postgres", 5432);
backendNet.attach("redis", 6379);

log("\\n=== 2. User-Defined Bridge DNS & Least-Privilege Isolation ===");
log("nginx -> api (frontend-net):     ", frontendNet.resolve("nginx", "api"));
log("api -> postgres (backend-net):   ", backendNet.resolve("api", "postgres"));
log("nginx -> postgres (frontend-net):", frontendNet.resolve("nginx", "postgres"));

// === 3. cgroups v2 CPU Quota & OOM Guard ===
function evaluateContainerLimits({ cpus, memLimitMb, cpuBurstMs, heapUsedMb }) {
  const periodUs = 100000;
  const quotaUs = Math.round(cpus * periodUs);
  const periodsRequired = Math.ceil((cpuBurstMs * 1000) / quotaUs);
  const oomKilled = heapUsedMb > memLimitMb;

  return {
    cpuQuota: quotaUs + "us / " + periodUs + "us (" + cpus + " vCPU)",
    burstWallTimeMs: periodsRequired * 100,
    oomKilled,
    exitCode: oomKilled ? 137 : 0,
    restartBackoffMs: oomKilled ? [100, 200, 400, 800] : [],
  };
}

log("\\n=== 3. cgroups v2 Resource Quotas (--cpus=1.5 --memory=256m) ===");
log("Healthy 180ms burst @ 140MB RAM:", evaluateContainerLimits({ cpus: 1.5, memLimitMb: 256, cpuBurstMs: 180, heapUsedMb: 140 }));
log("Memory leak @ 290MB RAM:        ", evaluateContainerLimits({ cpus: 1.5, memLimitMb: 256, cpuBurstMs: 50, heapUsedMb: 290 }));`;

const vmVsDockerRows = [
  {
    label: "Isolation Boundary",
    left: "Hardware virtualization via Hypervisor (KVM / ESXi / Hyper-V)",
    right: "OS-level Linux Namespaces, cgroups v2, Seccomp & AppArmor",
    why: "Each VM virtualizes a complete hardware stack and boots a full Guest OS kernel. Containers share the host Linux kernel while isolating process trees, mounts, and network interfaces."
  },
  {
    label: "Boot & Cold Start Time",
    left: "15s to 2+ minutes (BIOS/UEFI, kernel boot, systemd)",
    right: "100ms to 2 seconds (fork namespace + exec entrypoint)",
    why: "Because the host kernel is already running, containerd invokes runc to create namespaces and start your binary immediately, enabling rapid autoscaling and fast CI test suites."
  },
  {
    label: "Disk & Memory Overhead",
    left: "2 GB – 20 GB images; fixed Guest OS kernel & RAM reservation",
    right: "20 MB – 150 MB images; shared read-only OverlayFS base layers",
    why: "If 20 containers share node:20-alpine, Docker stores the base filesystem once on disk and shares clean pages in the host page cache."
  },
  {
    label: "OS & Kernel Portability",
    left: "Run Windows VM on Linux host, or custom kernel modules",
    right: "Linux containers require a Linux kernel (WSL2/VM on Mac/Win)",
    why: "Containers invoke syscalls directly against the host kernel. On macOS and Windows, Docker Desktop transparently runs an optimized Linux utility VM."
  },
  {
    label: "Multi-Tenant Security",
    left: "Strongest boundary against untrusted arbitrary code",
    right: "Lower overhead; harden with non-root USER, --cap-drop=ALL, or gVisor/Firecracker",
    why: "A kernel exploit inside an unhardened container threatens the shared host. Hardening capabilities, read-only rootfs, and non-root UIDs mitigates this for trusted apps; microVMs isolate untrusted code."
  }
];

const dockerQuizQuestions = [
  {
    id: "dk-1",
    question:
      "Why should COPY package*.json ./ and RUN npm ci appear BEFORE COPY . . in a Node.js Dockerfile?",
    type: "single",
    options: [
      "Docker throws a build error if source files already exist before npm ci executes",
      "Docker invalidates all subsequent layer caches whenever an earlier COPY layer detects changed files",
      "package.json must reside inside an OverlayFS upperdir writable layer",
      "Multi-stage COPY --from=builder fails unless package.json is copied twice"
    ],
    answer: 1,
    explanation:
      "Source code changes on almost every commit while dependencies change infrequently. Putting dependency manifests and npm ci first keeps expensive install steps cached across code edits."
  },
  {
    id: "dk-2",
    question:
      "Which Linux kernel primitives isolate containers and enforce resource limits without a hypervisor? (Select all that apply)",
    type: "multiple",
    options: [
      "Namespaces (PID, NET, MNT, UTS, IPC isolation)",
      "cgroups v2 (Control Groups enforcing cpu.max and memory.max)",
      "OverlayFS (copy-on-write stacked image layers)",
      "Hardware Type-1 Hypervisor virtual BIOS emulation"
    ],
    answer: [0, 1, 2],
    explanation:
      "Containers combine Namespaces (what you can see), cgroups v2 (what CPU/RAM/I/O you can consume), and OverlayFS (layered filesystem storage) directly on the host Linux kernel."
  },
  {
    id: "dk-3",
    question:
      "A container crashes and docker inspect reports ExitCode: 137. What almost always caused it?",
    type: "single",
    options: [
      "Invalid YAML indentation in compose.yaml",
      "The process received SIGKILL (128 + 9), typically from the OOM Killer exceeding --memory or failing to exit before SIGTERM grace timeout",
      "Two containers shared the same internal container port on different bridge networks",
      "The base image lacked a HEALTHCHECK directive"
    ],
    answer: 1,
    explanation:
      "Exit code 137 equals 128 + 9 (SIGKILL). Linux triggers SIGKILL when memory exceeds cgroups memory.max (OOMKilled) or when Docker force-kills an app that ignored SIGTERM."
  },
  {
    id: "dk-4",
    question:
      "Why does adding EXPOSE 3000 in a Dockerfile fail to make localhost:3000 reachable from your host browser?",
    type: "single",
    options: [
      "EXPOSE only binds UDP sockets unless /tcp is appended",
      "EXPOSE is documentation metadata only; host traffic requires publishing ports via -p 3000:3000 or Compose ports",
      "Port 3000 is reserved for the Docker daemon Unix socket",
      "Containers require --network host for any HTTP server above port 1024"
    ],
    answer: 1,
    explanation:
      "EXPOSE tells readers and tooling which internal port the process listens on; -p hostPort:containerPort configures the host NAT forwarding rules."
  },
  {
    id: "dk-5",
    question:
      "Using shell form CMD instead of exec JSON array form can break graceful shutdown because /bin/sh -c becomes PID 1 and may swallow SIGTERM signals.",
    type: "boolean",
    answer: true,
    explanation:
      "True. Shell form spawns /bin/sh -c as PID 1, which often ignores SIGTERM until Docker kills the container after 10 seconds. Use exec form plus init: true / tini and explicit SIGTERM handlers."
  }
];
</script>

# 🐳 Docker — Complete Guide

<DifficultyBadge level="intermediate" />

> Package any service with its exact runtime, libraries, and OS dependencies into an immutable image that runs identically from your laptop to production clusters.

::: info Prerequisites & Related Deep Dives
Containerization underpins modern service deployment and elasticity. Pair this guide with **[Microservices Overview →](./README.md)** and **[Distributed Systems →](./distributed-systems.md)**.
:::

Before containers, deploying software meant shipping code onto shared hosts where conflicting runtime versions, missing OS libraries, and manual environment tweaks caused classic **"it works on my machine"** outages. **Docker** solves this by packaging applications into lightweight **OCI (Open Container Initiative) images** executed as isolated Linux processes on a shared kernel.

---

## 1. What is Docker? (Containers vs. Virtual Machines)

A **Virtual Machine (VM)** emulates physical hardware and boots an entire **Guest OS kernel** per workload. A **Docker Container** isolates only the application process and its user-space filesystem (`libc`, Node/Python runtime, binaries) while **sharing the host OS kernel**—yielding millisecond-to-second startups and 5×–10× higher server density.

```mermaid
flowchart LR
    subgraph VM["Virtual Machine Stack (Heavyweight)"]
        direction TB
        A1["App A (50 MB)"] --> LIB1["Bins / Libs"] --> OS1["Full Guest OS Kernel (2+ GB)"] --> HV["Hypervisor (KVM / ESXi)"] --> HOST1["Host Hardware"]
        A2["App B (50 MB)"] --> LIB2["Bins / Libs"] --> OS2["Full Guest OS Kernel (2+ GB)"] --> HV
    end

    subgraph DC["Docker Container Stack (Lightweight)"]
        direction TB
        C1["App A (50 MB) + Libs"] --> RT["containerd / runc Runtime"]
        C2["App B (50 MB) + Libs"] --> RT
        RT --> KERNEL["Shared Host Linux Kernel"] --> HOST2["Host OS + Hardware"]
    end
```

<TradeOffTable
  left-title="Virtual Machine (Hypervisor)"
  right-title="Docker Container (Shared Kernel)"
  left-tagline="Hardware-level virtualization"
  right-tagline="OS namespace & cgroups isolation"
  :rows="vmVsDockerRows"
/>

### Solving "It Works on My Machine"

```mermaid
sequenceDiagram
    autonumber
    participant Dev as Developer Laptop
    participant Reg as Container Registry (GHCR / ECR)
    participant Prod as Production Node

    Note over Dev,Prod: Without Containers (Configuration Drift)
    Dev->>Prod: Deploy source tarball
    Prod-->>Dev: Fail — Host runs Node 16, app requires Node 20 + libssl3

    Note over Dev,Prod: With Docker (Immutable Artifact Promotion)
    Dev->>Dev: docker buildx build -t api:sha-a9f2c .
    Dev->>Reg: docker push api@sha256:81b4...
    Reg->>Prod: docker pull api@sha256:81b4...
    Prod-->>Dev: Running identical image digest in 800ms
```

---

## 2. Under the Hood: Docker Architecture & Kernel Primitives

Docker uses a modular client-server architecture adhering to OCI standards. When you run `docker run`, the CLI sends a REST request over `/var/run/docker.sock` to `dockerd`, which delegates lifecycle management to `containerd` and low-level namespace setup to `runc`.

```mermaid
flowchart TB
    subgraph CLIENT["Client Layer"]
        CLI["docker CLI / Compose v2"]
        SDK["REST Clients (/var/run/docker.sock)"]
    end

    subgraph DAEMON["Docker Engine (dockerd)"]
        BUILD["BuildKit Image Builder"]
        NET["Bridge / Overlay Network Manager"]
        VOL["Volume & Storage Driver"]
    end

    subgraph RUNTIME["OCI Runtime Layer"]
        CTRD["containerd Daemon"]
        SHIM["containerd-shim (Detached Parent)"]
        RUNC["runc (Spawns Container & Exits)"]
    end

    subgraph KERNEL["Host Linux Kernel Primitives"]
        NS["Namespaces (PID, NET, MNT, IPC, UTS)"]
        CG["cgroups v2 (cpu.max, memory.max)"]
        OV["OverlayFS (Union Copy-on-Write)"]
    end

    CLI -->|"Unix Socket / TLS TCP"| DAEMON
    SDK -->|"HTTP over Socket"| DAEMON
    DAEMON --> CTRD --> SHIM --> RUNC --> KERNEL
```

### Linux Kernel Building Blocks

| Kernel Primitive                                   | What It Controls                                                                                                              | Production Significance                                                                                        |
| :------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Namespaces (`pid`, `net`, `mnt`, `ipc`, `uts`)** | **Visibility**: gives each container its own `PID 1` process tree, virtual network card (`eth0`), mount table, and hostname   | A container cannot inspect or `kill` host processes, and two apps can both bind `:3000` safely                 |
| **`cgroups v2` (Control Groups)**                  | **Consumption**: enforces hard caps on RAM (`--memory`), CPU quota (`--cpus`), PID count (`--pids-limit`), and disk IOPS      | Prevents a runaway memory leak from starving neighboring containers on the same host (triggers OOM `Exit 137`) |
| **OverlayFS (Union Filesystem)**                   | **Storage**: stacks immutable read-only `lowerdir` image layers beneath one writable `upperdir` copy-on-write container layer | Running 10 instances of an image only duplicates bytes modified at runtime; immutable base layers stay shared  |
| **Seccomp + Capabilities**                         | **Syscalls**: drops root Linux capabilities (`--cap-drop=ALL`) and blocks ~44 dangerous kernel syscalls by default            | Limits blast radius even if an attacker exploits RCE inside a containerized web framework                      |

#### `cgroups v2` CPU Throttling Math

When you pass `--cpus="1.5"`, the Linux CFS scheduler translates your fractional CPU limit into microseconds of CPU quota per `100,000 µs` (`100 ms`) window in `/sys/fs/cgroup/cpu.max`:

<MathFormula
  latex="C_{vCPU} = \frac{Q}{P}"
  display
  tooltip="With --cpus=1.5, Linux CFS allocates Q = 150,000 microseconds of CPU time per P = 100,000 microsecond scheduling period across available cores."
/>

Once the container consumes `150 ms` of total CPU time inside a `100 ms` period, Linux throttles its threads until the next window begins—even if other host cores are idle.

### Image Layers & Copy-on-Write (OverlayFS)

```mermaid
flowchart BT
    L1["Layer 1: alpine:3.20 Base OS (7.8 MB, Read-Only)"]
    L2["Layer 2: Node.js 20 Runtime Binaries (48 MB, Read-Only)"]
    L3["Layer 3: COPY package*.json + npm ci (21 MB, Read-Only)"]
    L4["Layer 4: COPY dist/ Build Artifacts (2 MB, Read-Only)"]
    L5["Container Writable Layer — upperdir (Copy-on-Write / Lost on docker rm)"]

    L1 --> L2 --> L3 --> L4 --> L5
```

Because layers `L1`–`L4` are **content-addressable (`sha256`) and immutable**, editing a file inside a running container triggers **Copy-on-Write (CoW)**: OverlayFS copies the file up into `L5` (`upperdir`) and leaves the underlying image untouched.

---

## 3. Core Concepts, Container Lifecycle & Essential CLI

| Concept        | Definition                                                                | Engineering Role                                                   |
| :------------- | :------------------------------------------------------------------------ | :----------------------------------------------------------------- |
| **Image**      | Immutable, layered read-only template (`node:20-alpine@sha256:...`)       | Build artifact promoted across Dev -> Staging -> Prod              |
| **Container**  | Live running process + writable OverlayFS top layer + namespaces          | Ephemeral compute instance; replace rather than patch in-place     |
| **Dockerfile** | Declarative recipe (`FROM`, `COPY`, `RUN`, `USER`, `CMD`)                 | Reproducible infrastructure-as-code for image builds               |
| **Registry**   | HTTP API v2 image store (Docker Hub, AWS ECR, GHCR, Harbor)               | Versioned distribution and vulnerability scanning (`docker scout`) |
| **Volume**     | Host-managed persistent mount outside the container CoW layer             | Survives container upgrades/restarts (`postgres_data`)             |
| **Compose**    | YAML orchestration of multi-container networks, healthchecks, and volumes | Local parity and single-host production stacks                     |

### Container Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Created: "docker create"
    Created --> Running: "docker start"
    [*] --> Running: "docker run -d"
    Running --> Paused: "docker pause (SIGSTOP)"
    Paused --> Running: "docker unpause (SIGCONT)"
    Running --> Stopped: "docker stop (SIGTERM -> 10s -> SIGKILL)"
    Running --> OOMKilled: "Exit 137 (exceeded --memory limit)"
    OOMKilled --> Running: "Restart policy (--restart unless-stopped)"
    Stopped --> Running: "docker start"
    OOMKilled --> [*]: "docker rm"
    Stopped --> [*]: "docker rm"
    Running --> [*]: "docker rm -f"
```

### High-Value CLI Commands

```bash
# ===== BUILD & INSPECT IMAGES =====
docker build -t my-api:1.4.0 .                         # Build tagged image
docker buildx build --platform linux/amd64,linux/arm64 -t org/api:1.4.0 --push .
docker history my-api:1.4.0                            # Audit per-layer byte sizes
docker inspect --format='{{json .State}}' my-api       # Check ExitCode, OOMKilled, Health

# ===== RUN HARDENED CONTAINERS =====
docker run -d \
  --name my-api \
  --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  --memory="512m" --cpus="1.5" --pids-limit=256 \
  --cap-drop=ALL --read-only --tmpfs /tmp:rw,noexec,nosuid \
  -e NODE_ENV=production \
  my-api:1.4.0

# ===== DEBUG & RESOURCE USAGE =====
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
docker logs -f --tail 100 my-api
docker exec -it my-api sh                              # Use sh on Alpine (no bash installed)
docker stats --no-stream                               # Live CPU, Mem%, Net I/O, Block I/O

# ===== SAFE DISK CLEANUP =====
docker system df                                       # Inspect wasted build cache & dangling layers
docker builder prune --keep-storage=5gb                # Prune old BuildKit cache safely
docker system prune -f                                 # Never pass -a --volumes blindly on prod hosts!
```

---

## 4. Dockerfile Engineering: Caching, Multi-Stage & Hardening

Ordering instructions from **least frequently changed** to **most frequently changed** prevents invalidating expensive dependency installs on every code edit.

```mermaid
flowchart LR
    subgraph WRONG["Anti-Pattern — Code edit busts npm ci cache every time"]
        direction TB
        W1["COPY . . (changes on every commit)"] --> W2["RUN npm ci (re-downloads 150MB!)"] --> W3["Slow 45s rebuilds"]
    end

    subgraph RIGHT["Best Practice — Cache dependencies + BuildKit mount"]
        direction TB
        R1["COPY package.json package-lock.json ./"] --> R2["RUN --mount=type=cache,target=/root/.npm npm ci"] --> R3["COPY src/ ./src/ (only layer rebuilt!)"] --> R4["Fast 2s incremental build"]
    end
```

### Multi-Stage Image Size Reduction

TypeScript compilers, build headers (`python3`, `gcc`, `make`), and `devDependencies` belong in a temporary `builder` stage—never in your final runtime image:

<MathFormula
  latex="R = \frac{B - F}{B} \times 100"
  display
  tooltip="Percentage footprint reduction from builder image size B to final runtime image size F. Multi-stage Node/Go builds routinely drop size by 85 to 95 percent."
/>

```mermaid
flowchart LR
    subgraph S1["Stage 1: builder (node:20-bookworm-slim ~910 MB)"]
        direction TB
        B1["Full Build Tools + devDeps"] --> B2["npm ci + tsc build -> /app/dist"]
    end

    subgraph S2["Stage 2: production (node:20-alpine ~78 MB)"]
        direction TB
        P1["Clean Alpine + dumb-init"] --> P2["Prod deps only + non-root USER node"] --> P3["Final Image (91.4% smaller!)"]
    end

    S1 -->|"COPY --from=builder"| S2
```

### Production Multi-Stage `Dockerfile` + `.dockerignore`

```dockerfile
# syntax=docker/dockerfile:1.7

# ============ Stage 1: Dependencies & Build ============
FROM node:20.18-alpine3.20 AS builder
WORKDIR /app

# 1. Dependency manifest first -> preserves BuildKit cache across source edits
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# 2. Copy only build inputs, compile, then prune devDependencies
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build && npm prune --omit=dev

# ============ Stage 2: Minimal Runtime ============
FROM node:20.18-alpine3.20 AS production

# dumb-init acts as PID 1, forwards SIGTERM cleanly, and reaps zombie processes
RUN apk add --no-cache dumb-init

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Copy compiled artifacts and production-only node_modules owned by non-root user
COPY --chown=node:node --from=builder /app/package.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist

USER node
EXPOSE 3000

# Exec form (JSON array) ensures signals reach dumb-init without /bin/sh wrapper
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
```

Always pair your Dockerfile with a strict `.dockerignore` so `.git`, host `node_modules`, and `.env` secrets never enter the build context:

```text
# .dockerignore
node_modules
dist
coverage
.git
.env
.env.*
*.log
*.md
```

### Key Dockerfile Distinctions

| Instruction Pair                | Critical Difference                                                                                            | Production Rule                                                                                             |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| `COPY` vs `ADD`                 | `COPY` transfers local files transparently; `ADD` auto-extracts local `.tar` archives and supports remote URLs | Always use `COPY`; use `RUN curl` + checksum verify if fetching remote artifacts                            |
| `RUN` vs `CMD`                  | `RUN` executes at **build time** and commits a new image layer; `CMD` executes at **runtime**                  | Never run DB migrations in `RUN`; run them in CI/CD or pre-start jobs                                       |
| **Exec Form** vs **Shell Form** | `CMD ["node", "server.js"]` runs Node directly; `CMD node server.js` wraps it in `/bin/sh -c`                  | Always use JSON **exec form** so `SIGTERM` reaches your app during `docker stop`                            |
| `ARG` vs `ENV`                  | `ARG` exists only during `docker build` (still visible in `docker history`); `ENV` persists at runtime         | **Never put API keys or passwords in `ARG` or `ENV`** — inject via runtime secrets or `--mount=type=secret` |

---

## 5. Multi-Container Compose, Networking & Persistent Storage

Docker Compose v2 (`docker compose`) turns multi-service topologies—with health-gated startup order, isolated bridge networks, and persistent storage—into a single declarative `compose.yaml` (note: modern Compose v2 omits the deprecated `version:` key).

```mermaid
flowchart TB
    USER["External Client"] -->|":8080 -> :80"| NGINX

    subgraph FE_NET["frontend-net (172.21.0.0/24) — Public Tier"]
        NGINX["nginx:1.27-alpine Reverse Proxy"]
        API_FE["api service (Dual-Homed)"]
        NGINX -->|"http://api:3000 (Docker DNS)"| API_FE
    end

    subgraph BE_NET["backend-net (172.22.0.0/24, internal: true) — Private Tier"]
        API_BE["api service (Shared Instance)"]
        PG[("postgres:16-alpine :5432")]
        REDIS[("redis:7-alpine :6379")]
        API_BE -->|"pg_isready healthy"| PG
        API_BE -->|"redis://redis:6379"| REDIS
    end

    API_FE -.->|"Dual-Homed Process"| API_BE
    VOL_PG["Named Volume: postgres_data"] --- PG
    VOL_RD["Named Volume: redis_data"] --- REDIS
```

```yaml
# compose.yaml (Docker Compose v2)
services:
  nginx:
    image: nginx:1.27-alpine
    ports:
      - "8080:80"
    volumes:
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      api:
        condition: service_healthy
    networks:
      - frontend-net

  api:
    build:
      context: .
      target: production
    init: true
    environment:
      NODE_ENV: production
      DATABASE_URL: postgres://app:${DB_PASSWORD}@postgres:5432/orders
      REDIS_URL: redis://redis:6379
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
    networks:
      - frontend-net
      - backend-net

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: orders
      POSTGRES_USER: app
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d orders"]
      interval: 5s
      timeout: 3s
      retries: 10
    networks:
      - backend-net

  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    networks:
      - backend-net

volumes:
  postgres_data:
  redis_data:

networks:
  frontend-net:
    driver: bridge
  backend-net:
    driver: bridge
    internal: true # Blocks outbound internet access from DB & cache containers!
```

### Networking & Storage Quick Comparison

- **Always prefer User-Defined Bridge Networks** over the legacy default `bridge` network: custom bridges include Docker's **embedded DNS resolver (`127.0.0.11`)**, letting `api` resolve `postgres` and `redis` by service name automatically while keeping `nginx` blocked from touching `postgres` directly on `internal: true` networks.

| Network Driver              | Behavior                                                           | When to Use                                                     |
| :-------------------------- | :----------------------------------------------------------------- | :-------------------------------------------------------------- |
| **`bridge` (User-Defined)** | Isolated L2/L3 software bridge with automatic service DNS          | 95% of single-host apps and Compose stacks                      |
| **`host`**                  | Shares host network stack directly (zero NAT overhead, Linux only) | High-PPS proxies or telemetry collectors needing lowest latency |
| **`none`**                  | Disables all networking (`lo` only)                                | Untrusted batch parsers, offline crypto signing workers         |
| **`overlay`**               | VXLAN encrypted tunnel spanning multiple Docker Swarm hosts        | Multi-host Swarm clusters (Kubernetes uses CNI plugins instead) |

| Storage Type                                    | Lifetime & Owner                                                    | Best Use Case                                                 |
| :---------------------------------------------- | :------------------------------------------------------------------ | :------------------------------------------------------------ |
| **Named Volume (`postgres_data:/var/lib/...`)** | Managed by Docker; survives `docker rm` and `docker compose down`   | Stateful databases, Redis AOF logs, persistent upload buckets |
| **Bind Mount (`./src:/app/src`)**               | Direct host path mapped into container                              | Local development hot-reload, `:ro` mounted `nginx.conf`      |
| **`tmpfs` Mount (`--tmpfs /run/secrets`)**      | Stored strictly in host RAM; vanishes immediately on container stop | Ephemeral TLS keys, scratch caches, high-speed CI test DBs    |

---

## 6. Production JavaScript / Node.js Examples + Live Playground

### A. Container-Ready Node.js Service (`src/server.mjs`)

Inside Docker, `docker stop` sends `SIGTERM` and waits **10 seconds** before firing `SIGKILL` (`Exit 137`). A production Node.js container must expose `/healthz` (process alive) and `/readyz` (accepting traffic), drain in-flight HTTP requests on `SIGTERM`, and log structured JSON to `stdout`.

```javascript
// src/server.mjs — Graceful-shutdown HTTP service built for Docker PID 1 + Healthchecks
import http from "node:http";

export function createContainerServer({
  shutdownTimeoutMs = 8000,
  port = 3000,
  logger = console.log,
} = {}) {
  let isShuttingDown = false;
  let inFlightRequests = 0;

  const logEvent = (level, msg, meta = {}) => {
    logger(
      JSON.stringify({ ts: new Date().toISOString(), level, msg, ...meta })
    );
  };

  const server = http.createServer(async (req, res) => {
    if (req.url === "/healthz") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({ ok: true, uptimeSec: Math.round(process.uptime()) })
      );
      return;
    }

    if (req.url === "/readyz") {
      // Returning 503 immediately signals load balancers / proxies to drain connections
      const status = isShuttingDown ? 503 : 200;
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ ready: !isShuttingDown, inFlightRequests }));
      return;
    }

    if (isShuttingDown) {
      res.writeHead(503, {
        Connection: "close",
        "content-type": "application/json",
      });
      res.end(
        JSON.stringify({ error: "Server draining for container shutdown" })
      );
      return;
    }

    inFlightRequests++;
    try {
      // Simulate request work (e.g. Postgres / Redis query)
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ service: "orders-api", status: "ok" }));
    } finally {
      inFlightRequests--;
    }
  });

  async function shutdown(signal) {
    if (isShuttingDown) return 0;
    isShuttingDown = true;
    logEvent("info", "Received shutdown signal; draining connections", {
      signal,
      inFlightRequests,
    });

    const forceTimer = setTimeout(() => {
      logEvent("error", "Drain deadline exceeded; closing remaining sockets", {
        inFlightRequests,
      });
      server.closeAllConnections?.();
    }, shutdownTimeoutMs);
    forceTimer.unref();

    await new Promise((resolve) => {
      server.close(() => {
        clearTimeout(forceTimer);
        logEvent("info", "All HTTP connections drained cleanly");
        resolve();
      });
      server.closeIdleConnections?.();
    });

    return 0;
  }

  return {
    server,
    shutdown,
    listen: () => new Promise((r) => server.listen(port, "0.0.0.0", r)),
  };
}
```

### B. Programmatic Docker Engine Client over `/var/run/docker.sock` (`docker-engine-client.mjs`)

Every `docker` CLI subcommand calls Docker Engine's REST API directly over a local Unix domain socket (`/var/run/docker.sock`). Here is a zero-dependency Node.js client you can use for custom deployment tooling, health auditors, or CI test runners (mirroring Testcontainers internals):

```javascript
// docker-engine-client.mjs — Zero-dependency Docker Engine REST API client
import http from "node:http";

export class DockerSocketClient {
  constructor({ socketPath = "/var/run/docker.sock", timeoutMs = 5000 } = {}) {
    this.socketPath = socketPath;
    this.timeoutMs = timeoutMs;
  }

  request(method, path, body = null) {
    return new Promise((resolve, reject) => {
      const payload = body ? JSON.stringify(body) : null;
      const req = http.request(
        {
          socketPath: this.socketPath,
          path,
          method,
          headers: payload
            ? {
                "content-type": "application/json",
                "content-length": Buffer.byteLength(payload),
              }
            : {},
          timeout: this.timeoutMs,
        },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            const data = raw ? JSON.parse(raw) : null;
            if (res.statusCode >= 400) {
              return reject(
                new Error(
                  `Docker Engine ${res.statusCode}: ${data?.message || raw}`
                )
              );
            }
            resolve(data);
          });
        }
      );

      req.on("timeout", () =>
        req.destroy(new Error(`Docker socket timeout (${path})`))
      );
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  listContainers({ all = false } = {}) {
    return this.request("GET", `/v1.45/containers/json?all=${all}`);
  }

  inspectContainer(id) {
    return this.request(
      "GET",
      `/v1.45/containers/${encodeURIComponent(id)}/json`
    );
  }

  getOneShotStats(id) {
    return this.request(
      "GET",
      `/v1.45/containers/${encodeURIComponent(id)}/stats?stream=false`
    );
  }
}
```

### C. Try It Live in Your Browser: Docker Runtime & Cache Simulator

Experiment directly with Dockerfile layer invalidation (`COPY . .` vs `COPY package*.json`), Bridge DNS segmentation, and Linux `cgroups v2` CPU/OOM limits right here—edit the inputs (`commit2`, `--cpus`, `heapUsedMb`) and click **Run Code**:

<CodePlayground
  title="Docker Runtime, Layer Cache & cgroups Simulator"
  description="Simulates OverlayFS content-addressable layer caching, user-defined bridge DNS isolation, and cgroups v2 CPU/OOM Exit 137 detection."
  :code="dockerPlaygroundCode"
  editorHeight="340px"
/>

---

## 7. Real-World Use Cases

<div class="concept-grid">

<ConceptCard title="Polyglot Microservice Isolation" icon="🧩" difficulty="intermediate" :tags="['microservices', 'node', 'python']">
Package Node.js gateways, Python ML workers, and Go gRPC services into independent images pinned by digest so teams upgrade language runtimes without host library conflicts.
</ConceptCard>

<ConceptCard title="Zero-Setup Local Dev & Ephemeral DBs" icon="💻" difficulty="beginner" :tags="['compose', 'postgres', 'dx']">
Replace multi-page onboarding docs with a single <code>docker compose up</code> stack featuring seeded PostgreSQL, Redis, and Mailpit plus <code>service_healthy</code> readiness gates.
</ConceptCard>

<ConceptCard title="Reproducible CI/CD Testcontainers" icon="🧪" difficulty="intermediate" :tags="['ci-cd', 'testing', 'tmpfs']">
Spin up real ephemeral PostgreSQL, Kafka, and MinIO containers via <code>/var/run/docker.sock</code> mounted on <code>tmpfs</code> in CI so integration tests run in seconds with zero shared state.
</ConceptCard>

<ConceptCard title="Edge Reverse Proxy & API Gateway" icon="🛡️" difficulty="intermediate" :tags="['nginx', 'networking', 'tls']">
Terminate TLS in an Nginx container on a public <code>frontend-net</code> bridge while keeping internal microservices and databases reachable only over private <code>internal: true</code> Compose bridges.
</ConceptCard>

<ConceptCard title="Security-Hardened FinTech Workloads" icon="🔐" difficulty="advanced" :tags="['non-root', 'seccomp', 'distroless']">
Deploy multi-stage <code>alpine</code> or Distroless images running as non-root <code>USER</code> with <code>--cap-drop=ALL</code>, read-only root filesystems, and <code>docker scout</code> CVE gates.
</ConceptCard>

<ConceptCard title="Elastic Autoscaling Workers" icon="⚡" difficulty="intermediate" :tags="['sigterm', 'healthcheck', 'workers']">
Ship stateless queue consumers configured with <code>dumb-init</code>, <code>SIGTERM</code> connection draining, and explicit <code>--memory</code> / <code>--cpus</code> bounds for predictable pod scheduling.
</ConceptCard>

</div>

---

## 8. Decision Flowchart, Production Pitfalls & Knowledge Check

```mermaid
flowchart TD
    START{"Should you containerize<br/>this workload?"}

    START -->|"Local CLI script<br/>no dependencies"| SKIP["Skip Docker<br/>Run native binary directly"]
    START -->|"Server app, API,<br/>DB, or CI pipeline"| CHOOSE{"Choose Base Image Strategy"}

    CHOOSE -->|"Maximum security & smallest size<br/>(Go / Rust / compiled JS)"| DISTRO["Distroless / Scratch<br/>(2 MB – 45 MB, zero shell)"]
    CHOOSE -->|"Need sh / apk debugging tools<br/>& small footprint"| ALPINE["Pinned Alpine<br/>(node:20.18-alpine3.20 ~78 MB)"]
    CHOOSE -->|"C extensions / glibc required<br/>(Python ML, sharp, canvas)"| SLIM["Debian Slim<br/>(node:20-bookworm-slim / python:3.12-slim)"]
```

::: warning Production Pitfalls to Guard Against

1. **Swallowed `SIGTERM` at `PID 1`:** Using shell form (`CMD node server.js`) launches `/bin/sh -c` as `PID 1`, delaying container shutdowns by 10 full seconds before `SIGKILL` corrupts in-flight writes. Always use exec array form paired with `init: true` or `dumb-init`.
2. **Baking Secrets Into Image Layers:** Deleting an `.env` file in a later `RUN rm .env` instruction does **not** remove it—the bytes remain readable in earlier immutable OverlayFS layers via `docker history` or `docker save`. Exclude secrets in `.dockerignore` and inject them only at runtime.
3. **Node.js Ignoring Container Memory Caps Without Tuning:** Older workloads unaware of `cgroups` limits or holding unbounded in-memory caches hit `Exit 137` (`OOMKilled`). Always set `--memory` + `NODE_OPTIONS=--max-old-space-size=...` and monitor `docker inspect`.
4. **Assuming `EXPOSE` Publishes Host Ports:** `EXPOSE 3000` is purely documentation metadata. You must explicitly map `-p 127.0.0.1:3000:3000` (or Compose `ports:`) to expose ports, and bind `127.0.0.1` for local DBs so Docker does not bypass your host firewall.
5. **Forgetting Named Volumes on Databases:** Without `-v postgres_data:/var/lib/postgresql/data`, running `docker compose down` or `docker rm` permanently destroys all data stored inside the writable OverlayFS layer.
   :::

### Mastery Checklist

- [ ] I can explain **Namespaces**, **`cgroups v2`**, and **OverlayFS** and why containers differ from VMs.
- [ ] I structure **Dockerfiles** with manifests (`package*.json`) before source code and use **multi-stage builds**.
- [ ] I run containers as a **non-root `USER`**, drop Linux capabilities (`--cap-drop=ALL`), and keep secrets out of build layers.
- [ ] I design **Compose v2** stacks with isolated bridge networks (`internal: true`), `service_healthy` checks, and **named volumes**.
- [ ] I implement **`SIGTERM` graceful shutdown** handlers and debug `Exit 137` / `HEALTHCHECK` failures systematically.

<Quiz
  quiz-id="06-microservices-docker"
  title="Docker & Containerization Knowledge Check"
  description="Test your mastery of Linux kernel primitives, Dockerfile layer caching, multi-stage builds, networking, and production container safety."
  :questions="dockerQuizQuestions"
/>

<RelatedConcepts
  :related="[
    {
      slug: '06-microservices/README',
      title: 'Microservices Overview',
      icon: '🔧',
      description: 'Monolith vs. microservices, API gateways, service discovery, and deployment units.'
    },
    {
      slug: '06-microservices/distributed-systems',
      title: 'Distributed Systems',
      icon: '🌐',
      description: 'CAP/PACELC, Raft consensus, circuit breakers, consistent hashing, and Saga rollbacks.'
    },
    {
      slug: '06-microservices/grpc',
      title: 'gRPC & Protocol Buffers',
      icon: '⚡',
      description: 'High-performance binary RPC between containerized backend microservices.'
    },
    {
      slug: '08-case-studies/04-ecommerce-microservices',
      title: 'Case Study: E-Commerce Services',
      icon: '🛒',
      description: 'End-to-end multi-service container architecture with Postgres, Redis, and async queues.'
    },
    {
      slug: '10-monitoring/prometheus-grafana',
      title: 'Prometheus & Grafana',
      icon: '📊',
      description: 'Scrape cAdvisor container metrics, cgroup CPU throttling, and /healthz uptime.'
    }
  ]"
/>

---

➡️ **Next:** [gRPC & Protocol Buffers →](./grpc.md) — or return to [Microservices Overview →](./README.md)
