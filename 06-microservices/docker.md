---
title: Docker
related:
  - microservices/distributed-systems
  - microservices/grpc
  - microservices/model-context-protocol
  - microservices/README
  - microservices/role-menu-permission
---

# 🐳 Docker — Complete Guide

<DifficultyBadge level="intermediate" />

> A practical, visual, and example-driven guide to mastering Docker from zero to production.

---

## Table of Contents

1. [What is Docker?](#what-is-docker)
2. [Why Use Docker?](#why-use-docker)
3. [Core Concepts](#core-concepts)
4. [Docker Architecture](#docker-architecture)
5. [Installation](#installation)
6. [Essential Commands](#essential-commands)
7. [Dockerfile Deep Dive](#dockerfile-deep-dive)
8. [Docker Compose](#docker-compose)
9. [Real-World Examples](#real-world-examples)
10. [Networking](#networking)
11. [Volumes & Storage](#volumes--storage)
12. [When to Use Docker](#when-to-use-docker)
13. [Best Practices](#best-practices)
14. [Common Pitfalls](#common-pitfalls)
15. [Quick Reference Cheat Sheet](#quick-reference-cheat-sheet)

---

## What is Docker?

Docker is a **containerization platform** that packages your application and all its dependencies into a lightweight, portable unit called a **container**. Unlike Virtual Machines (VMs), containers share the host OS kernel — making them fast and resource-efficient.

```mermaid
graph LR
    subgraph VM["🖥️ Virtual Machine (Heavy)"]
        direction TB
        A1[App A] --> OS1[Guest OS]
        B1[App B] --> OS2[Guest OS]
        OS1 --> HV[Hypervisor]
        OS2 --> HV
        HV --> HOST1[Host OS + Hardware]
    end

    subgraph DC["🐳 Docker (Lightweight)"]
        direction TB
        A2[App A] --> C1[Container Runtime]
        B2[App B] --> C1
        C1 --> HOST2[Host OS + Hardware]
    end
```

| Feature     | Virtual Machine | Docker Container   |
| ----------- | --------------- | ------------------ |
| Boot Time   | Minutes         | Seconds            |
| Size        | GBs             | MBs                |
| OS          | Full Guest OS   | Shared Host Kernel |
| Isolation   | Strong          | Process-level      |
| Portability | Limited         | Excellent          |

---

## Why Use Docker?

### The "It works on my machine" Problem

```mermaid
sequenceDiagram
    participant Dev as 👨‍💻 Developer
    participant Server as 🖥️ Server
    Dev->>Server: Deploy App
    Server-->>Dev: ❌ Error: Wrong Node version
    Dev->>Server: Fix Node version
    Server-->>Dev: ❌ Error: Missing env variable
    Dev->>Server: Fix env
    Server-->>Dev: ❌ Error: Missing dependency
    Note over Dev,Server: This repeats forever without Docker...
```

### With Docker

```mermaid
sequenceDiagram
    participant Dev as 👨‍💻 Developer
    participant Docker as 🐳 Docker Image
    participant Server as 🖥️ Any Server
    Dev->>Docker: docker build
    Docker-->>Dev: ✅ Image ready (everything packaged)
    Dev->>Server: docker run
    Server-->>Dev: ✅ Works perfectly, every time
```

---

## Core Concepts

```mermaid
graph TB
    subgraph Registry["📦 Docker Registry (e.g., Docker Hub)"]
        IMG_HUB[Stored Images]
    end

    subgraph Host["🖥️ Docker Host"]
        direction TB
        DAEMON[Docker Daemon]

        subgraph Images["📄 Images (Read-only Templates)"]
            IMG1[node:18-alpine]
            IMG2[postgres:15]
            IMG3[my-app:1.0]
        end

        subgraph Containers["📦 Containers (Running Instances)"]
            C1[web container]
            C2[db container]
            C3[cache container]
        end

        DAEMON --> Images
        DAEMON --> Containers
        IMG1 --> C1
        IMG2 --> C2
        IMG3 --> C1
    end

    subgraph Client["💻 Docker Client"]
        CLI[docker CLI]
    end

    CLI -->|docker commands| DAEMON
    Registry -->|docker pull| DAEMON
    DAEMON -->|docker push| Registry
```

### Key Terms

| Term           | Description                            | Analogy                       |
| -------------- | -------------------------------------- | ----------------------------- |
| **Image**      | Read-only blueprint                    | Recipe / Class definition     |
| **Container**  | Running instance of an image           | Cooked dish / Object instance |
| **Dockerfile** | Instructions to build an image         | Recipe steps                  |
| **Registry**   | Storage for images (Docker Hub)        | App Store                     |
| **Volume**     | Persistent storage for containers      | External hard drive           |
| **Network**    | Communication layer between containers | LAN network                   |
| **Compose**    | Tool to run multi-container apps       | Orchestrator                  |

---

## Docker Architecture

```mermaid
graph TB
    subgraph CLIENT["Client Layer"]
        CLI[docker CLI]
        COMPOSE[docker compose]
        API_CLIENT[REST API Clients]
    end

    subgraph DAEMON_LAYER["Docker Daemon dockerd"]
        direction TB
        BUILD[Image Builder]
        PULL[Image Puller]
        RUN[Container Runner]
        NET[Network Manager]
        VOL[Volume Manager]
    end

    subgraph RUNTIME["Container Runtime containerd"]
        RUNC[runc]
        SHIM[containerd-shim]
    end

    subgraph OS["Host OS Linux Kernel"]
        NS[Namespaces]
        CG[cgroups]
        UFS[Union Filesystem]
    end

    CLIENT -->|Unix Socket / TCP| DAEMON_LAYER
    DAEMON_LAYER --> RUNTIME
    RUNTIME --> OS

    NS -.->|Process Isolation| RUNC
    CG -.->|Resource Limits| RUNC
    UFS -.->|Layered Filesystem| BUILD
```

### Image Layers

```mermaid
graph BT
    L1["Layer 1: ubuntu:22.04 base 72MB"]
    L2["Layer 2: apt-get install nodejs 45MB"]
    L3["Layer 3: COPY package.json 1KB"]
    L4["Layer 4: npm install 120MB"]
    L5["Layer 5: COPY app source 5MB"]
    L6["Writable Container Layer"]

    L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

> **💡 Tip:** Layers are **cached**. If Layer 3 doesn't change, Docker reuses the cached version for layers 1–3, making builds fast.

---

## Installation

### Windows / macOS

Download [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### Linux (Ubuntu/Debian)

```bash
# 1. Update packages
sudo apt-get update

# 2. Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 3. Add user to docker group (no sudo needed)
sudo usermod -aG docker $USER
newgrp docker

# 4. Verify
docker --version
docker run hello-world
```

---

## Essential Commands

### Image Commands

```bash
# Pull an image from Docker Hub
docker pull node:18-alpine

# List local images
docker images

# Remove an image
docker rmi node:18-alpine

# Build an image from Dockerfile
docker build -t my-app:1.0 .

# Tag an image
docker tag my-app:1.0 myusername/my-app:1.0

# Push to Docker Hub
docker push myusername/my-app:1.0
```

### Container Commands

```bash
# Run a container (creates + starts)
docker run nginx

# Run in background (detached mode)
docker run -d nginx

# Run with port mapping (host:container)
docker run -d -p 8080:80 nginx

# Run with name
docker run -d --name my-nginx -p 8080:80 nginx

# Run with environment variables
docker run -d -e NODE_ENV=production my-app

# Run with volume mount
docker run -d -v /host/path:/container/path nginx

# Run interactively (bash session)
docker run -it ubuntu bash

# Run and auto-remove when stopped
docker run --rm ubuntu echo "Hello!"

# List running containers
docker ps

# List all containers (including stopped)
docker ps -a

# Stop a container
docker stop my-nginx

# Start a stopped container
docker start my-nginx

# Remove a container
docker rm my-nginx

# View logs
docker logs my-nginx
docker logs -f my-nginx      # follow/stream logs

# Execute command in running container
docker exec -it my-nginx bash

# Inspect container details
docker inspect my-nginx

# Resource usage stats
docker stats
```

### Container Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created: docker create
    Created --> Running: docker start
    Running --> Paused: docker pause
    Paused --> Running: docker unpause
    Running --> Stopped: docker stop
    Stopped --> Running: docker start
    Running --> [*]: docker rm -f
    Stopped --> [*]: docker rm
    Created --> [*]: docker rm
```

### Cleanup Commands

```bash
# Remove all stopped containers
docker container prune

# Remove unused images
docker image prune

# Remove unused volumes
docker volume prune

# Nuclear option: remove EVERYTHING unused
docker system prune -a --volumes
```

---

## Dockerfile Deep Dive

A Dockerfile is a text file with instructions to build a Docker image.

### Instruction Reference

```dockerfile
# Base image (always first)
FROM node:18-alpine

# Set maintainer metadata
LABEL maintainer="you@example.com"

# Set working directory (creates it if not exists)
WORKDIR /app

# Set environment variable
ENV NODE_ENV=production
ENV PORT=3000

# Copy files: COPY <src> <dest>
COPY package*.json ./

# Run command during BUILD time
RUN npm install --only=production

# Copy the rest of source code
COPY . .

# Expose port (documentation only, doesn't publish)
EXPOSE 3000

# Volume mount point
VOLUME ["/app/data"]

# Set default user (never run as root in production!)
USER node

# Health check
HEALTHCHECK --interval=30s --timeout=5s \
  CMD wget -qO- http://localhost:3000/health || exit 1

# Command to run when container STARTS
CMD ["node", "server.js"]
```

### COPY vs ADD vs RUN

| Instruction  | When to Use                                      |
| ------------ | ------------------------------------------------ |
| `COPY`       | Simple file copying (preferred)                  |
| `ADD`        | Copying + auto-extract tar files (use sparingly) |
| `RUN`        | Execute commands during build                    |
| `CMD`        | Default command at container start (overridable) |
| `ENTRYPOINT` | Fixed command; `CMD` becomes its arguments       |

### CMD vs ENTRYPOINT

```dockerfile
# CMD only — fully overridable
CMD ["node", "server.js"]
# docker run my-app python script.py   ← overrides CMD

# ENTRYPOINT + CMD — ENTRYPOINT is fixed, CMD are default args
ENTRYPOINT ["node"]
CMD ["server.js"]
# docker run my-app other.js   ← runs: node other.js
```

### Multi-Stage Build (Production Pattern)

```dockerfile
# ============ Stage 1: Builder ============
FROM node:18 AS builder

WORKDIR /app
COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build   # produces /app/dist

# ============ Stage 2: Production ============
FROM node:18-alpine AS production

WORKDIR /app

# Only copy what we need from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package.json .

ENV NODE_ENV=production
USER node

EXPOSE 3000
CMD ["node", "dist/server.js"]
```

```mermaid
graph LR
    subgraph Stage1["Stage 1: builder node:18 ~900MB"]
        S1A[Full Node.js] --> S1B[Install devDependencies]
        S1B --> S1C[Compile TypeScript / Build]
    end

    subgraph Stage2["Stage 2: production node:18-alpine ~50MB"]
        S2A[Alpine Node.js] --> S2B[Copy dist only]
        S2B --> S2C["Final Image ✅"]
    end

    Stage1 -->|"COPY --from=builder"| Stage2
```

> **⚠️ Important:** Multi-stage builds drastically reduce final image size. A typical Node.js app goes from ~900MB → ~80MB.

### Layer Caching Strategy

```mermaid
graph TB
    subgraph WRONG["❌ Wrong Order — Cache busted on every code change"]
        W1["COPY . ."] --> W2["RUN npm install"] --> W3["EXPOSE 3000"]
    end

    subgraph RIGHT["✅ Right Order — Only last COPY invalidates cache"]
        R1["COPY package.json ./"] --> R2["RUN npm install"] --> R3["COPY . ."] --> R4["EXPOSE 3000"]
    end
```

### .dockerignore File

```text
# .dockerignore
node_modules
npm-debug.log
.git
.gitignore
*.md
.env
dist
coverage
.DS_Store
```

---

## Docker Compose

Docker Compose lets you define and run **multi-container applications** using a single YAML file.

### Full-Stack Architecture

```mermaid
graph TB
    subgraph compose["docker-compose.yml"]
        direction TB

        subgraph frontend["Frontend Service"]
            FE["React App — port: 3000"]
        end

        subgraph backend["Backend Service"]
            BE["Node.js API — port: 5000"]
        end

        subgraph db["Database Service"]
            DB[("PostgreSQL — port: 5432")]
        end

        subgraph cache["Cache Service"]
            REDIS["Redis — port: 6379"]
        end

        subgraph storage["Storage"]
            VOL1["📁 postgres_data volume"]
            VOL2["📁 redis_data volume"]
        end
    end

    USER["👤 User"] -->|":3000"| FE
    FE -->|"API calls :5000"| BE
    BE -->|"queries"| DB
    BE -->|"cache"| REDIS
    DB --- VOL1
    REDIS --- VOL2
```

### docker-compose.yml Example

```yaml
version: "3.9"

services:
  # ---- Frontend ----
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - REACT_APP_API_URL=http://localhost:5000
    depends_on:
      - backend
    networks:
      - app-network

  # ---- Backend ----
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=development
      - DB_HOST=db
      - DB_PORT=5432
      - DB_NAME=myapp
      - DB_USER=postgres
      - DB_PASSWORD=${DB_PASSWORD} # from .env file
      - REDIS_URL=redis://cache:6379
    depends_on:
      db:
        condition: service_healthy # wait for DB to be ready
      cache:
        condition: service_started
    volumes:
      - ./backend:/app # bind mount for hot reload
      - /app/node_modules # anonymous volume (don't overwrite)
    networks:
      - app-network

  # ---- Database ----
  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=myapp
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=${DB_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - app-network

  # ---- Cache ----
  cache:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes
    networks:
      - app-network

  # ---- Optional: Database Admin UI ----
  adminer:
    image: adminer
    ports:
      - "8080:8080"
    depends_on:
      - db
    networks:
      - app-network
    profiles:
      - tools # only starts with: docker compose --profile tools up

# Named volumes (persisted by Docker)
volumes:
  postgres_data:
  redis_data:

# Custom network
networks:
  app-network:
    driver: bridge
```

### Compose Commands

```bash
# Start all services (builds if needed)
docker compose up

# Start in background
docker compose up -d

# Build images before starting
docker compose up --build

# Start specific service only
docker compose up backend

# Stop all services
docker compose down

# Stop AND remove volumes (⚠️ deletes data!)
docker compose down -v

# View logs for all services
docker compose logs

# View logs for specific service (follow)
docker compose logs -f backend

# Scale a service
docker compose up -d --scale backend=3

# Run one-off command in a service
docker compose exec backend bash
docker compose run --rm backend npm run migrate

# List running services
docker compose ps
```

---

## Real-World Examples

### Example 1: Node.js REST API

**Project structure:**

```text
my-api/
├── Dockerfile
├── .dockerignore
├── package.json
└── src/
    └── server.js
```

```dockerfile
FROM node:18-alpine

RUN apk add --no-cache dumb-init

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY src/ ./src/

USER node
EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
```

```bash
docker build -t my-api:latest .
docker run -d \
  --name my-api \
  -p 3000:3000 \
  -e NODE_ENV=production \
  --restart unless-stopped \
  my-api:latest
```

---

### Example 2: Python Flask App with Redis

```yaml
# docker-compose.yml
version: "3.9"

services:
  web:
    build: .
    ports:
      - "5000:5000"
    environment:
      - REDIS_HOST=redis
    depends_on:
      - redis

  redis:
    image: redis:7-alpine
```

```dockerfile
# Dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
CMD ["python", "app.py"]
```

```python
# app.py
from flask import Flask
import redis, os

app = Flask(__name__)
cache = redis.Redis(host=os.environ.get('REDIS_HOST', 'localhost'))

@app.route('/')
def hello():
    count = cache.incr('hits')
    return f'Hello! Page views: {count}'

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
```

---

### Example 3: Nginx as Reverse Proxy

```mermaid
graph LR
    USER["👤 User"] -->|":80 / :443"| NGINX["Nginx Container"]
    NGINX -->|":3000"| APP1["App 1 Container"]
    NGINX -->|":4000"| APP2["App 2 Container"]
    NGINX -->|":5000"| APP3["App 3 Container"]
```

```yaml
# docker-compose.yml
version: "3.9"

services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      - app1
      - app2

  app1:
    build: ./app1
    expose:
      - "3000" # internal only, not published to host

  app2:
    build: ./app2
    expose:
      - "4000"
```

```nginx
# nginx.conf
events {}
http {
  server {
    listen 80;

    location /api/v1/ {
      proxy_pass http://app1:3000/;
    }

    location /api/v2/ {
      proxy_pass http://app2:4000/;
    }
  }
}
```

---

## Networking

```mermaid
graph TB
    subgraph host["Host Machine"]
        subgraph net1["bridge network: app-network"]
            A["web container 172.20.0.2"]
            B["db container 172.20.0.3"]
            C["cache container 172.20.0.4"]
            A <-->|"web → db:5432"| B
            A <-->|"web → cache:6379"| C
        end

        subgraph net2["bridge network: monitoring-network"]
            D[prometheus]
            E[grafana]
            D <--> E
        end

        GW[Docker Bridge Gateway]
    end

    INTERNET["🌐 Internet"] -->|"Port 80 → web:80"| A
    net1 --- GW
    net2 --- GW
    GW --- INTERNET
```

### Network Types

| Type      | Description                          | Use Case            |
| --------- | ------------------------------------ | ------------------- |
| `bridge`  | Default. Isolated virtual network    | Most apps           |
| `host`    | Container uses host network directly | High performance    |
| `none`    | No network                           | Completely isolated |
| `overlay` | Multi-host networking                | Docker Swarm        |
| `macvlan` | Container gets its own MAC address   | Legacy apps         |

```bash
# Create a custom network
docker network create my-network

# Containers on same network reach each other by service name
docker run -d --network my-network --name db postgres
docker run -d --network my-network --name web my-app
# web → connects to db at: postgres://db:5432/...

# List and inspect
docker network ls
docker network inspect my-network
```

---

## Volumes & Storage

```mermaid
graph LR
    subgraph BM["Bind Mount"]
        BM1["/host/path ←→ /container/path"]
    end

    subgraph NV["Named Volume"]
        NV1["docker volume ←→ /container/path"]
    end

    subgraph AV["Anonymous Volume"]
        AV1["/container/path auto-managed"]
    end

    subgraph TF["tmpfs Mount"]
        TF1["In-memory only"]
    end

    BM -->|"✅ Dev: hot reload"| DEV[Development]
    NV -->|"✅ Prod: databases"| PROD[Production]
    AV -->|"⚠️ Temp data"| TEMP[Temporary]
    TF -->|"✅ Secrets/tokens"| SEC[Security]
```

```bash
# Named volume (managed by Docker — preferred for databases)
docker run -v postgres_data:/var/lib/postgresql/data postgres

# Bind mount (development — hot reload)
docker run -v ./src:/app/src my-app

# Read-only bind mount (config files)
docker run -v /host/config:/app/config:ro my-app

# tmpfs mount (sensitive data — in memory only)
docker run --tmpfs /app/tmp my-app

# Manage volumes
docker volume ls
docker volume create my-data
docker volume inspect my-data
docker volume rm my-data

# Backup a named volume
docker run --rm \
  -v my-data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/backup.tar.gz /data
```

---

## When to Use Docker

```mermaid
flowchart TD
    START(["🤔 Should I use Docker?"]) --> Q1

    Q1{"Is your app\ndeveloped by a team?"}
    Q1 -->|Yes| USE1["✅ Use Docker\nConsistent dev environments"]
    Q1 -->|No| Q2

    Q2{"Does it run on\nservers or cloud?"}
    Q2 -->|Yes| USE2["✅ Use Docker\nReliable, portable deployments"]
    Q2 -->|No| Q3

    Q3{"Multiple services\nor dependencies?"}
    Q3 -->|Yes| USE3["✅ Use Docker Compose\nOrchestrate services easily"]
    Q3 -->|No| Q4

    Q4{"Simple one-off\nlocal script?"}
    Q4 -->|Yes| SKIP["⚠️ Maybe skip Docker\nOverkill for scripts"]
    Q4 -->|No| USE4["✅ Use Docker\nPortability benefits"]
```

### Ideal Use Cases

| Scenario                 | Why Docker Helps                                 |
| ------------------------ | ------------------------------------------------ |
| 🚀 **Microservices**     | Isolate and deploy each service independently    |
| 🔄 **CI/CD Pipelines**   | Reproducible build & test environments           |
| 🌍 **Multi-environment** | Dev → Staging → Prod with identical containers   |
| 🧪 **Testing**           | Spin up fresh DB instances per test suite        |
| 📦 **Legacy migration**  | Containerize old apps without changing them      |
| 🔧 **Local dev setup**   | `docker compose up` replaces installing 10 tools |
| ☁️ **Cloud deployment**  | Native support in AWS ECS, GKE, Azure ACI        |

### When NOT to Use Docker

| Scenario                | Reason                          |
| ----------------------- | ------------------------------- |
| Desktop GUI apps        | Complex X11 forwarding required |
| Tiny one-person scripts | Overhead not worth it           |
| Embedded / IoT systems  | Resource constrained            |

---

## Best Practices

### Dockerfile Best Practices

```dockerfile
# ✅ Use specific versions (not :latest)
FROM node:18.17.0-alpine3.18

# ✅ Combine RUN commands to reduce layers
RUN apt-get update && \
    apt-get install -y curl git && \
    rm -rf /var/lib/apt/lists/*

# ✅ Copy dependencies FIRST for layer caching
COPY package*.json ./
RUN npm ci

# Then copy source (changes more often)
COPY src/ ./src/

# ✅ Use non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# ✅ Add health check
HEALTHCHECK --interval=30s CMD wget -qO- http://localhost:3000/health || exit 1

# ❌ NEVER store secrets in images
# ENV SECRET_KEY=abc123   ← DO NOT DO THIS
```

### Security Best Practices

```bash
# Scan image for vulnerabilities
docker scout cves my-app:latest

# Run with limited capabilities
docker run --cap-drop=ALL --cap-add=NET_BIND_SERVICE my-app

# Run as read-only filesystem
docker run --read-only my-app

# Limit memory and CPU
docker run \
  --memory="512m" \
  --cpus="1.5" \
  my-app
```

---

## Common Pitfalls

| Pitfall               | Symptom                      | Fix                                     |
| --------------------- | ---------------------------- | --------------------------------------- |
| Using `:latest` tag   | Unpredictable builds         | Pin to specific version: `node:18.17.0` |
| Running as root       | Security risk                | Add `USER node` in Dockerfile           |
| Large image size      | Slow pulls & deploys         | Use Alpine base + multi-stage builds    |
| Hardcoded config      | Can't change without rebuild | Use environment variables               |
| Data loss on `rm`     | DB data disappears           | Mount named volumes for stateful data   |
| Wrong layer order     | Slow rebuilds                | Order: deps first, source last          |
| Secrets in Dockerfile | Credentials in git history   | Use `.env` files + add to `.gitignore`  |
| PID 1 signal problem  | Container won't stop cleanly | Use `dumb-init` or `tini` as entrypoint |

> **⚠️ Warning:** `EXPOSE` does **NOT** publish ports — it's documentation only. Use `-p 8080:80` or `ports:` in compose to actually publish.

> **⚠️ Warning:** Data is lost when a container is removed unless you use volumes. Always use named volumes for databases.

---

## Quick Reference Cheat Sheet

```bash
# ===== IMAGES =====
docker pull <image>                          # Download image
docker build -t <name>:<tag> .               # Build from Dockerfile
docker images                                # List images
docker rmi <image>                           # Remove image
docker push <name>:<tag>                     # Push to registry

# ===== CONTAINERS =====
docker run -d -p <h>:<c> --name <n> <image> # Run detached with port
docker run -it <image> bash                  # Interactive shell
docker ps                                    # List running
docker ps -a                                 # List all
docker stop / start / rm <name>             # Lifecycle
docker logs -f <name>                        # Follow logs
docker exec -it <name> bash                  # Shell into running
docker stats                                 # Resource usage

# ===== COMPOSE =====
docker compose up -d                         # Start all (detached)
docker compose up -d --build                 # Rebuild and start
docker compose down                          # Stop and remove
docker compose down -v                       # Also remove volumes
docker compose logs -f <service>             # Follow service logs
docker compose exec <service> bash           # Shell into service
docker compose ps                            # List services

# ===== CLEANUP =====
docker container prune                       # Remove stopped containers
docker image prune -a                        # Remove unused images
docker volume prune                          # Remove unused volumes
docker system prune -a --volumes             # Remove everything unused
```

---

_Guide covers Docker 24.x / Compose v2.x_
