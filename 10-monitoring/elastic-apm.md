---
title: Elastic Apm
related:
  - monitoring/error-rate-alerts
  - monitoring/latency-percentiles
  - monitoring/prometheus-grafana
  - monitoring/README
  - monitoring/realtime-dashboards
---

# Application Performance Monitoring (APM): Elastic APM

<DifficultyBadge level="advanced" />

Modern distributed systems are composed of dozens of microservices, queues, and databases. When a user reports slowness, pinpointing the root cause across that complexity requires **Application Performance Monitoring (APM)**. Elastic APM is an open-source APM solution that plugs natively into the **ELK Stack** (Elasticsearch, Logstash, Kibana), giving engineering teams end-to-end transaction tracing, service dependency mapping, and anomaly detection — all in one platform.

---

## What is APM?

APM is the practice of **automatically instrumenting your application** to capture telemetry data at the code level, not just the infrastructure level. This includes:

| Signal           | What it captures                                            | Example                                   |
| ---------------- | ----------------------------------------------------------- | ----------------------------------------- |
| **Traces**       | Full lifecycle of a single request across all services      | User → API → Auth → DB → Cache → Response |
| **Spans**        | Individual units of work within a trace                     | A single SQL query taking 45 ms           |
| **Transactions** | Top-level operations (HTTP request, message consumer job)   | `GET /api/orders/{id}`                    |
| **Errors**       | Captured exceptions with full stack trace                   | `NullPointerException` in `OrderService`  |
| **Metrics**      | JVM heap, CPU, GC pauses, HTTP request rates at agent level | `system.cpu.total.norm.pct = 0.82`        |

> **Key insight:** Infrastructure monitoring (Prometheus/Grafana) tells you _that_ a server is at 95% CPU. APM tells you _which specific line of code_ caused it.

---

## The ELK Stack + APM: A Unified Observability Platform

Before diving into architecture, it's important to understand how Elastic APM extends the classic ELK stack:

```mermaid
graph TB
    subgraph ELK["Classic ELK Stack"]
        direction LR
        L["Logstash\n(Log Ingestion)"]
        E["Elasticsearch\n(Storage & Search)"]
        K["Kibana\n(Visualization)"]
        L --> E --> K
    end

    subgraph APM["APM Layer (Extension)"]
        direction LR
        AG["APM Agents\n(Java, Node, Python…)"]
        AS["APM Server\n(Intake API)"]
        AG --> AS
    end

    AS -->|"Writes to Elasticsearch\n(.apm-* indices)"| E
    K -->|"APM UI / Service Maps"| K

    style ELK fill:#f0f4ff,stroke:#4a6cf7,stroke-width:2px
    style APM fill:#fff4e6,stroke:#f97316,stroke-width:2px
```

The APM Server acts as a **protocol translator**: it receives compact binary payloads from language agents and converts them into structured Elasticsearch documents, keeping agents lightweight and Elasticsearch as the single source of truth.

---

## Full System Architecture

The following diagram shows the complete end-to-end production architecture of Elastic APM deployed in a Kubernetes environment:

```mermaid
graph TD
    subgraph CLIENT["Client Layer"]
        BR["Browser / Mobile\n(RUM Agent)"]
    end

    subgraph SERVICES["Microservices Layer (Kubernetes)"]
        SVC_A["Order Service\n[Java APM Agent]"]
        SVC_B["Payment Service\n[Node.js APM Agent]"]
        SVC_C["Inventory Service\n[Python APM Agent]"]
        SVC_D["Notification Service\n[Go APM Agent]"]
    end

    subgraph INFRA["Infrastructure Layer"]
        MQ["Message Queue\n(Kafka)"]
        DB_PG[("PostgreSQL")]
        DB_RD[("Redis")]
        EXT["External API\n(Stripe, SendGrid)"]
    end

    subgraph ELASTIC["Elastic Stack (APM Pipeline)"]
        direction TB
        APM_SVR["APM Server\n(Intake & Processor)"]
        ES[("Elasticsearch Cluster\n(.ds-traces-apm-*\n.ds-metrics-apm-*\n.ds-logs-apm-*)")]
        KB["Kibana\n(APM UI / Dashboards)"]
        ALERT["Alerting Engine\n(Kibana Alerts)"]
    end

    subgraph OPS["Operations"]
        ENG["Engineering Team"]
        SLACK["Slack / PagerDuty"]
    end

    %% Data flow
    BR -->|"RUM Traces (HTTP/S)"| APM_SVR
    SVC_A -->|"Traces + Metrics (HTTP/S)"| APM_SVR
    SVC_B -->|"Traces + Metrics (HTTP/S)"| APM_SVR
    SVC_C -->|"Traces + Metrics (HTTP/S)"| APM_SVR
    SVC_D -->|"Traces + Metrics (HTTP/S)"| APM_SVR

    SVC_A --> DB_PG
    SVC_B --> EXT
    SVC_A --> MQ
    MQ --> SVC_D
    SVC_C --> DB_RD

    APM_SVR -->|"Index Documents"| ES
    ES -->|"Query & Aggregate"| KB
    KB -->|"Threshold / Anomaly Rule"| ALERT
    ALERT -->|"Notify"| SLACK
    KB -->|"Service Map / Trace View"| ENG

    style ELASTIC fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    style SERVICES fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    style CLIENT fill:#fce4ec,stroke:#c62828,stroke-width:2px
```

---

## Core Components Deep Dive

### 1. APM Agents

APM Agents are **language-native libraries** that auto-instrument your application code. They use techniques like bytecode manipulation (Java), monkey-patching (Python/Node.js), and middleware hooks (Go) to transparently capture traces without requiring you to change your business logic.

```mermaid
sequenceDiagram
    participant Code as Your Application Code
    participant Agent as APM Agent (In-Process)
    participant Buffer as Agent Buffer
    participant Server as APM Server

    Code->>Agent: HTTP request arrives (auto-intercepted)
    Agent->>Code: Assigns Trace-ID & Span context
    Code->>Agent: DB query executes (auto-intercepted)
    Agent->>Buffer: Records span: {sql, duration: 32ms}
    Code->>Agent: External HTTP call (auto-intercepted)
    Agent->>Buffer: Records span: {url, status: 200, duration: 120ms}
    Code->>Agent: Request completes
    Agent->>Buffer: Records transaction: {name, duration: 187ms, result: 200}
    Buffer->>Server: Batch flush every 10s (non-blocking)
```

**Key design decisions in agents:**

| Decision                 | Rationale                                                                 |
| ------------------------ | ------------------------------------------------------------------------- |
| **Async batch flushing** | Agents never block the application's request thread                       |
| **Head-based sampling**  | Sampling decision made at trace start to ensure consistent trace capture  |
| **W3C TraceContext**     | Standard HTTP header (`traceparent`) enables cross-service correlation    |
| **Circuit breaker**      | Agent self-disables if APM Server is unreachable (zero production impact) |

---

### 2. APM Server

The APM Server is a stateless Go binary that sits between agents and Elasticsearch. Its responsibilities:

```mermaid
graph LR
    subgraph INTAKE["Intake API"]
        V2["/intake/v2/events\n(Agents)"]
        RUM["/intake/v2/rum/events\n(Browser)"]
    end

    subgraph PROCESSING["Processing Pipeline"]
        AUTH["Authentication\n(API Key / Secret)"]
        VALID["Schema Validation\n& Decompression"]
        SAMPLE["Tail-based Sampling\n(optional)"]
        ENRICH["Geo-IP & UA Enrichment"]
    end

    subgraph OUTPUT["Output"]
        ES_OUT["Elasticsearch\nData Streams"]
        LS_OUT["Logstash\n(optional)"]
    end

    V2 --> AUTH --> VALID --> SAMPLE --> ENRICH --> ES_OUT
    RUM --> AUTH
    ENRICH --> LS_OUT

    style INTAKE fill:#fff9c4,stroke:#f9a825
    style PROCESSING fill:#f3e5f5,stroke:#6a1b9a
    style OUTPUT fill:#e8f5e9,stroke:#2e7d32
```

**Tail-based sampling** is a critical APM Server feature: instead of deciding at the start of a trace whether to record it (head-based), the server can **wait until the full trace is complete**, then keep it if it contains an error or exceeds a latency threshold. This maximizes the value of every stored trace.

---

### 3. Elasticsearch Data Streams

Elastic APM uses **Elasticsearch Data Streams** — a time-series optimized index management strategy. Each signal type gets its own stream:

| Data Stream Pattern              | Content                                |
| -------------------------------- | -------------------------------------- |
| `.ds-traces-apm-{service}-*`     | Distributed trace spans & transactions |
| `.ds-metrics-apm-{service}-*`    | Agent-collected CPU, heap, GC metrics  |
| `.ds-logs-error-apm-{service}-*` | Captured exceptions with stack traces  |
| `.ds-metrics-apm-internal-*`     | APM Server's own health metrics        |

**ILM (Index Lifecycle Management)** automatically rolls over and deletes old indices, ensuring storage costs stay predictable:

```
Hot (SSD, 7 days) → Warm (HDD, 30 days) → Cold (Snapshot, 90 days) → Delete
```

---

### 4. Kibana APM UI

Kibana is the operational frontend. Its APM UI surfaces the data in four key views:

```mermaid
graph TD
    KIB["Kibana APM UI"]

    KIB --> SM["🗺️ Service Map\n(Auto-generated dependency graph\nwith live health indicators)"]
    KIB --> SVC["📊 Service Overview\n(Throughput, Latency,\nError Rate per service)"]
    KIB --> TRX["🔍 Transaction Detail\n(Waterfall view of all spans\nin a single trace)"]
    KIB --> ERR["🚨 Error Tracking\n(Grouped exceptions,\noccurrence counts, stack traces)"]

    style SM fill:#e3f2fd,stroke:#1565c0
    style SVC fill:#f3e5f5,stroke:#6a1b9a
    style TRX fill:#fff9c4,stroke:#f9a825
    style ERR fill:#fce4ec,stroke:#c62828
```

---

## Distributed Tracing: End-to-End Example

This is the heart of APM. Consider a user placing an order. Let's trace the entire journey:

### Scenario: `POST /orders` with a slow payment provider

```mermaid
gantt
    title Distributed Trace — POST /orders (Total: 843ms)
    dateFormat SSS
    axisFormat %Lms

    section Order Service
    Receive HTTP Request        :active, t1, 000, 5ms
    Validate Request Body       :t2, after t1, 8ms
    Fetch User from DB (PG)     :crit, t3, after t2, 95ms
    Publish to Kafka            :t4, after t3, 12ms

    section Payment Service
    Consume Kafka Message       :t5, 120, 10ms
    Call Stripe API             :crit, t6, after t5, 540ms
    Write Payment Record (PG)   :t7, after t6, 45ms

    section Notification Svc
    Consume Kafka Message       :t8, 725, 15ms
    Send Email via SendGrid     :t9, after t8, 103ms
```

The waterfall immediately reveals the bottleneck: **the Stripe API call takes 540ms**, which is 64% of the total user-perceived latency. Without distributed tracing, an engineer would see "the orders endpoint is slow" but have no idea which downstream dependency is responsible.

### Trace Propagation via W3C `traceparent` Header

When Order Service calls Payment Service, it injects a `traceparent` header:

```http
POST /payments HTTP/1.1
Host: payment-service.internal
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ^^  ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^  ^^^^^^^^^^^^^^^^  ^^
             ver  trace-id (same across ALL hops)  parent-span-id    flags
Content-Type: application/json

{ "orderId": "ord_9a2b", "amount": 99.99 }
```

Every service reads this header and creates child spans under the same `trace-id`, which is how Kibana stitches together the full waterfall from data written independently by four different services.

---

## Real User Monitoring (RUM)

Elastic APM includes a JavaScript RUM agent for **browser-side performance monitoring**. It captures:

- **Page load performance** (using Navigation Timing API)
- **Long tasks** (JS that blocks the main thread > 50ms)
- **User interactions** (clicks, route changes in SPAs)
- **AJAX/Fetch calls** (correlating browser XHR back to backend traces)

```mermaid
sequenceDiagram
    participant User as Browser (RUM Agent)
    participant CDN as CDN / Load Balancer
    participant API as Order Service
    participant APM as APM Server

    User->>CDN: GET /app (page load)
    User->>APM: RUM Transaction: "Page Load" (Navigation Timing)

    User->>API: POST /orders [traceparent injected by RUM agent]
    API->>APM: Backend Transaction: "POST /orders" [linked trace-id]
    API->>User: 201 Created

    User->>APM: RUM Transaction: "Click Place Order" → links to backend trace
    Note over APM: Full end-to-end trace:\nBrowser click → CDN → API → DB
```

---

## Service Map: Auto-Generated Dependency Graph

One of Elastic APM's most powerful features is the **Service Map** — automatically constructed from trace data, no manual configuration required.

```mermaid
graph TD
    subgraph FRONTEND["Frontend"]
        BR["🌐 Browser\n(RUM)"]
    end

    subgraph BACKEND["Backend Services"]
        OS["Order Service\n✅ P99: 187ms | Err: 0.1%"]
        PS["Payment Service\n⚠️ P99: 643ms | Err: 0.8%"]
        IS["Inventory Service\n✅ P99: 42ms | Err: 0.0%"]
        NS["Notification Svc\n✅ P99: 118ms | Err: 0.2%"]
    end

    subgraph EXTERNAL["External / Infra"]
        PG[("PostgreSQL")]
        RD[("Redis")]
        KF["Kafka"]
        STRIPE["Stripe API\n🔴 P99: 540ms"]
        SG["SendGrid API"]
    end

    BR -->|"HTTP"| OS
    OS -->|"HTTP"| PS
    OS -->|"SQL"| PG
    OS -->|"Produce"| KF
    PS -->|"HTTPS"| STRIPE
    PS -->|"SQL"| PG
    IS -->|"GET"| RD
    KF -->|"Consume"| NS
    NS -->|"HTTPS"| SG

    style PS fill:#fff3cd,stroke:#f97316,stroke-width:2px
    style STRIPE fill:#fce4ec,stroke:#c62828,stroke-width:2px
    style OS fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
```

The service map is a **living, real-time topology** of your system. Latency degradation in `Payment Service` is immediately visually surfaced — no runbook required.

---

## Alerting Architecture

Elastic APM integrates with Kibana's alerting engine to trigger alerts based on APM-specific rules:

```mermaid
flowchart TD
    ES_DATA[("Elasticsearch\nAPM Data Streams")]

    subgraph RULES["Kibana Alerting Rules (evaluated every 1 min)"]
        R1["Rule: Transaction Error Rate\n> 5% for service=payment"]
        R2["Rule: Transaction Latency\nP99 > 500ms (anomaly detection)"]
        R3["Rule: Error Count\n> 100 errors in 5 min"]
    end

    subgraph ACTIONS["Connectors / Actions"]
        SL["Slack Connector\n#incidents channel"]
        PD["PagerDuty Connector\n(Sev-1 on-call)"]
        WH["Webhook Connector\n(JIRA ticket creation)"]
    end

    ES_DATA --> R1 & R2 & R3
    R1 -->|"Triggered"| PD
    R2 -->|"Triggered"| SL
    R3 -->|"Triggered"| WH & SL

    style RULES fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
    style ACTIONS fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
```

### Alert Rule Example: Transaction Error Rate

```yaml
# Kibana Alerting Rule (conceptual YAML representation)
rule:
  name: "Payment Service Error Rate > 5%"
  type: "apm.transaction_error_rate"
  schedule: "every 1 minute"
  params:
    windowSize: 5
    windowUnit: "minutes"
    threshold: 5 # 5% error rate
    serviceName: "payment-service"
    transactionType: "request"
  actions:
    - connector: "pagerduty"
      params:
        severity: "critical"
        summary: "Payment service error rate exceeded 5% threshold"
    - connector: "slack"
      params:
        channel: "#incidents"
        message: "🚨 payment-service error rate: {{context.errorRate}}%"
```

---

## Production Deployment: Kubernetes Helm Architecture

In production, all Elastic Stack components are deployed via the **Elastic Cloud on Kubernetes (ECK)** operator:

```mermaid
graph TD
    subgraph K8S["Kubernetes Cluster"]
        subgraph ECK["ECK Operator Managed"]
            ES_PODS["Elasticsearch\n3x Master + 3x Data + 2x Coordinating\n(StatefulSet)"]
            KB_PODS["Kibana\n(Deployment, 2 replicas)"]
            APM_PODS["APM Server\n(Deployment, 3 replicas behind LB)"]
            FLEET["Fleet Server\n(Agent management)"]
        end

        subgraph APP_NS["Application Namespace"]
            SVC_PODS["Microservice Pods\n(APM Agent as sidecar or in-process)"]
        end

        subgraph INFRA["Infrastructure"]
            PVC[("Persistent Volume Claims\n(SSD StorageClass)")]
            LB["LoadBalancer Service\n(APM Server :8200)"]
            ING["Ingress\n(Kibana :443 + TLS)"]
        end
    end

    subgraph CLOUD["Cloud / External"]
        SNAPSHOTS["S3 / GCS\n(Snapshot Repository)"]
        CERT_MGR["cert-manager\n(TLS Certs)"]
    end

    SVC_PODS -->|"APM data :8200"| LB --> APM_PODS
    APM_PODS --> ES_PODS
    KB_PODS --> ES_PODS
    ES_PODS --> PVC
    ES_PODS -->|"Daily snapshots"| SNAPSHOTS
    CERT_MGR --> ING --> KB_PODS

    style ECK fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    style APP_NS fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
```

### ECK Elasticsearch Custom Resource

```yaml
apiVersion: elasticsearch.k8s.elastic.co/v1
kind: Elasticsearch
metadata:
  name: production-apm
  namespace: elastic-system
spec:
  version: 8.13.0
  nodeSets:
    - name: masters
      count: 3
      config:
        node.roles: ["master"]
      podTemplate:
        spec:
          containers:
            - name: elasticsearch
              resources:
                requests: { memory: "4Gi", cpu: "1" }
                limits: { memory: "4Gi", cpu: "2" }
    - name: data-hot
      count: 3
      config:
        node.roles: ["data_hot", "data_content", "ingest"]
      podTemplate:
        spec:
          containers:
            - name: elasticsearch
              resources:
                requests: { memory: "16Gi", cpu: "4" }
                limits: { memory: "16Gi", cpu: "8" }
      volumeClaimTemplates:
        - metadata: { name: elasticsearch-data }
          spec:
            storageClassName: "premium-ssd"
            resources:
              requests: { storage: "500Gi" }
```

---

## Agent Integration: Code Examples

### Java (Spring Boot)

The Elastic Java agent requires **zero code changes** — attach it as a JVM argument:

```bash
# In your Kubernetes Deployment's container args:
java \
  -javaagent:/opt/elastic-apm/elastic-apm-agent-1.49.0.jar \
  -Delastic.apm.service_name=order-service \
  -Delastic.apm.server_url=http://apm-server:8200 \
  -Delastic.apm.secret_token=${APM_SECRET_TOKEN} \
  -Delastic.apm.environment=production \
  -Delastic.apm.transaction_sample_rate=0.1 \
  -jar app.jar
```

To create **custom spans** inside a method:

```java
import co.elastic.apm.api.ElasticApm;
import co.elastic.apm.api.Span;

@Service
public class OrderService {

    public Order processOrder(OrderRequest req) {
        // Custom span wraps a critical business operation
        Span span = ElasticApm.currentTransaction()
            .startSpan("db", "postgresql", "query");
        span.setName("fetch-user-credit-limit");

        try (span) {
            return userRepository.findCreditLimit(req.getUserId());
        } catch (Exception e) {
            span.captureException(e);
            throw e;
        }
    }
}
```

---

### Node.js (Express)

```javascript
// MUST be the very first import — before express, http, pg, etc.
require("elastic-apm-node").start({
  serviceName: "payment-service",
  serverUrl: "http://apm-server:8200",
  secretToken: process.env.APM_SECRET_TOKEN,
  environment: process.env.NODE_ENV,
  transactionSampleRate: 0.2,
});

const express = require("express");
const app = express();

app.post("/payments", async (req, res) => {
  // The APM agent auto-instruments this HTTP handler as a Transaction.
  // All DB queries and outgoing HTTP calls inside become child Spans.
  const result = await chargeCard(req.body.token, req.body.amount);
  res.json(result);
});
```

---

### Python (FastAPI)

```python
import elasticapm
from elasticapm.contrib.starlette import make_apm_client, ElasticAPM
from fastapi import FastAPI

apm = make_apm_client({
    'SERVICE_NAME': 'inventory-service',
    'SERVER_URL':   'http://apm-server:8200',
    'SECRET_TOKEN': os.environ['APM_SECRET_TOKEN'],
    'ENVIRONMENT':  'production',
})

app = FastAPI()
app.add_middleware(ElasticAPM, client=apm)  # Auto-instruments all routes

@app.get("/inventory/{product_id}")
async def get_inventory(product_id: str):
    # Manually capture a custom span for Redis lookup
    with elasticapm.capture_span('redis.get', span_type='cache'):
        stock = await redis.get(f"stock:{product_id}")
    return {"product_id": product_id, "stock": stock}
```

---

## Sampling Strategy

Capturing 100% of traces at high traffic volumes is prohibitively expensive. Elastic APM provides two complementary strategies:

```mermaid
graph TD
    REQ["Incoming Request\n(1000 req/s)"]

    subgraph HEAD["Head-Based Sampling\n(at Agent)"]
        direction TB
        H_PROB["Probabilistic:\nSample 10% → 100 traces/s"]
        H_RULE["Rule-Based:\nAlways sample errors,\nalways sample /health=NO"]
    end

    subgraph TAIL["Tail-Based Sampling\n(at APM Server)"]
        direction TB
        T_ERR["Keep if trace contains\nan error span"]
        T_LAT["Keep if trace duration\n> 2× moving average"]
        T_DROP["Drop normal traces\n(configurable %)"]
    end

    subgraph STORAGE["Elasticsearch\n(Stored Traces)"]
        KEPT["~5-10% of traces\n(high-value: slow + errored)"]
    end

    REQ --> HEAD
    HEAD --> TAIL
    TAIL --> STORAGE

    style HEAD fill:#fff9c4,stroke:#f9a825
    style TAIL fill:#f3e5f5,stroke:#6a1b9a
    style STORAGE fill:#e8f5e9,stroke:#2e7d32
```

| Strategy                   | Pros                                      | Cons                                               |
| -------------------------- | ----------------------------------------- | -------------------------------------------------- |
| **Head-based (agent)**     | Zero server overhead, low network traffic | May miss rare slow traces if sampled out early     |
| **Tail-based (server)**    | Always captures errors and slow traces    | APM Server must buffer full traces in memory first |
| **Combined (recommended)** | Low volume + high-value traces guaranteed | Slightly more complex configuration                |

---

## Key Metrics & Golden Signals (APM Perspective)

Elastic APM surfaces all four **Golden Signals** (Google SRE Book) natively:

```mermaid
graph LR
    subgraph GOLDEN["Four Golden Signals"]
        LAT["⏱️ Latency\nTransaction duration\nP50 / P95 / P99"]
        TRAF["📈 Traffic\nTransactions per minute\n(TPM) per service"]
        ERR["🚨 Errors\nError rate %\n+ grouped stack traces"]
        SAT["🔧 Saturation\nJVM heap %, GC pause,\nthread pool queue depth"]
    end

    APM["Elastic APM"] --> LAT & TRAF & ERR & SAT
```

---

## Elastic APM vs Competitors

| Feature                      |    Elastic APM     |    Datadog APM    |   New Relic APM   | Jaeger (OSS) |
| ---------------------------- | :----------------: | :---------------: | :---------------: | :----------: |
| **Open source**              |       ✅ Yes       |       ❌ No       |       ❌ No       |    ✅ Yes    |
| **Self-hosted option**       |       ✅ Yes       |       ❌ No       |       ❌ No       |    ✅ Yes    |
| **ELK integration**          |     ✅ Native      | ⚠️ Connector only | ⚠️ Connector only |    ❌ No     |
| **Service Map**              | ✅ Auto-generated  | ✅ Auto-generated | ✅ Auto-generated |  ⚠️ Limited  |
| **Machine learning anomaly** |   ✅ Built-in ML   |    ✅ Built-in    |    ✅ Built-in    |    ❌ No     |
| **RUM (Browser tracing)**    |       ✅ Yes       |      ✅ Yes       |      ✅ Yes       |    ❌ No     |
| **Tail-based sampling**      |       ✅ Yes       |      ✅ Yes       |      ✅ Yes       |    ✅ Yes    |
| **Pricing**                  | Free (self-hosted) |    Per-host/GB    |     Per-host      |     Free     |
| **Log correlation**          |  ✅ Native (ECS)   |      ✅ Yes       |      ✅ Yes       |    ❌ No     |

---

## Log Correlation: The Killer Feature of ELK + APM

Because Elastic APM and Elasticsearch share the same data platform, a single click in a trace waterfall can **jump directly to the correlated application logs** for that exact transaction:

```mermaid
sequenceDiagram
    participant Dev as Engineer (Kibana)
    participant APM_UI as APM Trace View
    participant DISC as Discover (Log View)
    participant ES as Elasticsearch

    Dev->>APM_UI: Open slow trace (trace.id=abc123)
    APM_UI->>ES: GET trace spans WHERE trace.id=abc123
    ES-->>APM_UI: Returns waterfall (Order→Payment→DB)
    Dev->>APM_UI: Click "Logs" tab on Payment span
    APM_UI->>DISC: Filter logs WHERE trace.id=abc123 AND span.id=span456
    DISC->>ES: Query .ds-logs-* indices
    ES-->>DISC: Returns: "WARN: Stripe retry attempt 3/3" + stacktrace
    DISC-->>Dev: Full log context for that exact span
```

**Log correlation requires your application logs to include** `trace.id` and `span.id`. The Elastic Common Schema (ECS) logging libraries (e.g., `ecs-logging-java`, `ecs-logging-nodejs`) inject these automatically.

---

## Summary: Elastic APM Architecture at a Glance

```mermaid
graph TD
    subgraph SRC["Instrumented Sources"]
        A1["Browser\n(RUM Agent)"]
        A2["Java Service\n(JVM Agent)"]
        A3["Node.js Service\n(npm Agent)"]
        A4["Python Service\n(pip Agent)"]
    end

    subgraph PIPELINE["APM Pipeline"]
        AS["APM Server\n• Auth\n• Validation\n• Tail Sampling\n• Enrichment"]
    end

    subgraph STORAGE["Elastic Platform"]
        ES[("Elasticsearch\n• traces-apm-*\n• metrics-apm-*\n• logs-*")]
        KB["Kibana\n• Service Map\n• Trace Waterfall\n• Error Tracking\n• Dashboards\n• Alerting"]
    end

    subgraph OUTPUTS["Outputs"]
        DASH["Engineering\nDashboards"]
        ALERTS["PagerDuty /\nSlack Alerts"]
        LOGS["Correlated\nLog Context"]
    end

    A1 & A2 & A3 & A4 -->|"HTTPS :8200"| AS
    AS -->|"Index"| ES
    ES <-->|"Query"| KB
    KB --> DASH & ALERTS & LOGS

    style PIPELINE fill:#fff9c4,stroke:#f9a825,stroke-width:2px
    style STORAGE fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    style SRC fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
```

### Decision Checklist: When to Use Elastic APM

- ✅ You already run or plan to run the ELK stack
- ✅ You need self-hosted, open-source APM (data sovereignty, cost control)
- ✅ You want automatic log-trace-metric correlation in one platform
- ✅ You operate a polyglot microservices architecture (Java + Node + Python + Go)
- ✅ You need browser-side Real User Monitoring correlated with backend traces
- ⚠️ For managed cloud APM with minimal ops overhead → consider Elastic Cloud (paid)
- ⚠️ For pure tracing without the ELK stack → consider Jaeger + Prometheus

---

_Next: [Latency Percentiles (P50, P95, P99)](./latency-percentiles.md) | [Error Rate Alerts](./error-rate-alerts.md) | [Real-time Dashboards](./realtime-dashboards.md)_
