---
title: Monitoring Observability
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Monitoring & Observability — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: High** — "How do you know if your system is healthy?" is asked in every deep-dive round. Know the three pillars and how they work together.

---

## Observability vs. Monitoring

```mermaid
flowchart LR
    subgraph MON["📊 Monitoring\n'Is something wrong?'"]
        direction TB
        M1["Pre-defined dashboards\nand alerts"]
        M2["You know what to measure\nin advance"]
        M3["Answers: Yes/No\n'CPU is over 90%'"]
    end

    subgraph OBS["🔬 Observability\n'Why is something wrong?'"]
        direction TB
        O1["Explore unknown failure modes\nwithout deploying new code"]
        O2["Ask arbitrary questions\nabout system state"]
        O3["Answers: Root cause\n'Request X is slow because\nDB query Y on shard Z\nholds a lock'"]
    end

    MON -->|"Alerts you\nto a problem"| OBS
    OBS -->|"Helps you\nunderstand & fix it"| MON

    style MON fill:#0ea5e9,color:#fff,stroke:none
    style OBS fill:#8b5cf6,color:#fff,stroke:none
```

> **The key insight:** Monitoring tells you _that_ something is broken. Observability tells you _why_. You need both.

---

## The Three Pillars

```mermaid
flowchart TD
    subgraph THREE["The Three Pillars of Observability"]
        direction LR

        METRICS["📈 Metrics\n(What is happening?)\n\nNumerical time-series\nAggregated, low-cost\nPrometheus, Datadog,\nCloudWatch"]

        LOGS["📋 Logs\n(What happened exactly?)\n\nStructured event records\nHigh detail, higher cost\nElasticsearch, Splunk,\nCloudWatch Logs"]

        TRACES["🔗 Traces\n(Where did time go?)\n\nEnd-to-end request journey\nacross services\nJaeger, Zipkin,\nAWS X-Ray"]
    end

    subgraph USE["When to use each"]
        direction LR
        U1["Alert fires:\nCPU > 90%\n→ Metrics"]
        U2["Investigate:\nWhich requests failed?\n→ Logs"]
        U3["Root cause:\nWhich service is slow?\n→ Traces"]
    end

    THREE --> USE

    style METRICS fill:#10b981,color:#fff,stroke:none
    style LOGS fill:#f59e0b,color:#fff,stroke:none
    style TRACES fill:#ef4444,color:#fff,stroke:none
```

---

## Pillar 1 — Metrics

Metrics are **numerical measurements over time** — counts, gauges, histograms.

### The Four Golden Signals (Google SRE)

```mermaid
flowchart LR
    subgraph GOLDEN["The Four Golden Signals"]
        direction TB

        LAT["⏱️ Latency\n'How long do requests take?'\n\nMeasure P50, P95, P99\n(not just average!)\n\nAlert: P99 > 500ms"]

        TRAFFIC["📊 Traffic\n'How much load is the system under?'\n\nHTTP req/sec, queries/sec,\nKafka messages/sec\n\nAlert: Traffic spike > 3× baseline"]

        ERRORS["❌ Errors\n'What fraction of requests fail?'\n\nHTTP 5xx rate, exception count,\nfailed DB queries\n\nAlert: Error rate > 1%"]

        SAT["💾 Saturation\n'How full is the system?'\n\nCPU %, memory %, disk I/O,\nconnection pool usage\n\nAlert: CPU > 80% sustained"]
    end

    style LAT fill:#6366f1,color:#fff,stroke:none
    style TRAFFIC fill:#0ea5e9,color:#fff,stroke:none
    style ERRORS fill:#ef4444,color:#fff,stroke:none
    style SAT fill:#f59e0b,color:#fff,stroke:none
```

### Why P99 > Average

```
Scenario: 100 requests/second

Average latency = 50ms  ← looks great!

But:
  P50 (median):  10ms  ← 50% of users
  P95:          120ms  ← 5% of users = 5 users/sec
  P99:          800ms  ← 1% of users = 1 user/sec is very slow
  P99.9:       5000ms  ← 0.1% = 1 user every 10 seconds gets 5s response

If you have 1M users/day:
  P99 = 10,000 users/day experiencing 800ms latency
  → You would never see this in averages!

Always alert on percentiles, never on averages alone.
```

### Metric Types

| Type          | Description                         | Example                                 |
| ------------- | ----------------------------------- | --------------------------------------- |
| **Counter**   | Always increases — reset on restart | Total HTTP requests, errors             |
| **Gauge**     | Goes up and down                    | Current CPU %, active connections       |
| **Histogram** | Bucket counts for distributions     | Request duration (P50/P99)              |
| **Summary**   | Pre-calculated quantiles            | Like histogram but computed client-side |

### Prometheus Architecture

```mermaid
flowchart LR
    subgraph APPS["Applications"]
        APP1["API Server\n/metrics endpoint"]
        APP2["Worker Service\n/metrics endpoint"]
        APP3["DB Exporter\n/metrics endpoint"]
    end

    PROM["📊 Prometheus\n(pull-based scraper)\nScrapes /metrics every 15s\nStores as time-series TSDB"]

    ALERT["🔔 Alertmanager\nRoutes alerts to:\nPagerDuty, Slack, Email"]

    GRAFANA["📈 Grafana\nDashboards &\nVisualization"]

    APPS -->|"Prometheus scrapes\nHTTP GET /metrics"| PROM
    PROM -->|"Evaluate alert rules"| ALERT
    PROM -->|"PromQL queries"| GRAFANA
```

---

## Pillar 2 — Logs

Logs are **immutable, timestamped records** of discrete events — what happened, when, and to whom.

### Structured vs. Unstructured Logs

```mermaid
flowchart LR
    subgraph UNSTR["❌ Unstructured (Plain Text)"]
        direction TB
        U1["2024-01-15 12:34:56 ERROR User 42 failed to pay for order 789 - card declined"]
        U2["Hard to query:
grep 'order 789' ← brittle regex
Can't aggregate 'how many card declines today?'"]
    end

    subgraph STR["✅ Structured (JSON)"]
        direction TB
        S1["{
  'timestamp': '2024-01-15T12:34:56Z',
  'level': 'ERROR',
  'service': 'payment-service',
  'user_id': 42,
  'order_id': 789,
  'error': 'card_declined',
  'amount_cents': 9999,
  'trace_id': 'abc123'
}"]
        S2["Queryable:
FILTER error='card_declined'
GROUP BY date
COUNT(*) ← instant answer"]
    end

    style UNSTR fill:#fee2e2,stroke:#ef4444
    style STR fill:#dcfce7,stroke:#22c55e

```

### The Log Aggregation Pipeline

```mermaid
flowchart LR
    subgraph SOURCES["Log Sources"]
        SVC_A["API Service\n(stdout)"]
        SVC_B["Worker Service\n(stdout)"]
        SVC_C["Nginx\n(access logs)"]
    end

    subgraph COLLECT["Collection Layer"]
        AGENT["Fluentd / Filebeat\n(log shipping agent)\nRuns as sidecar/DaemonSet"]
    end

    subgraph BUFFER["Buffer"]
        KAFKA_LOG["Kafka\n(absorbs log bursts\nbefore indexing)"]
    end

    subgraph STORE["Storage & Search"]
        ES["Elasticsearch\n(index + search)\nor CloudWatch Logs\nor Loki (Grafana)"]
    end

    subgraph VIZ["Visualization"]
        KIBANA["Kibana / Grafana\n(dashboards, search)"]
    end

    SOURCES --> AGENT --> KAFKA_LOG --> ES --> KIBANA
```

### Log Levels — What to Log

```
TRACE:   Extremely detailed (DB queries, function entry/exit) — dev only
DEBUG:   Debugging info — dev/staging only
INFO:    Normal operations (request received, order created) — production ✅
WARN:    Unexpected but handled (retry succeeded, cache miss) — production ✅
ERROR:   Something failed (payment declined, DB timeout) — production ✅ ALERT
FATAL:   Service cannot continue — production ✅ PAGE ON-CALL
```

---

## Pillar 3 — Distributed Tracing

Tracing tracks a **single request as it flows across multiple services**, showing exactly where time was spent.

### The Problem Without Tracing

```mermaid
flowchart LR
    subgraph NO_TRACE["❌ Without Tracing\n(which log entry is for which request?)"]
        direction TB
        GW_LOG["Gateway log:\n[12:00:01] POST /orders → 350ms (slow!)"]
        OR_LOG["Order Service log:\n[12:00:01] CreateOrder → 10ms\n[12:00:01] CreateOrder → 8ms"]
        PAY_LOG["Payment Service log:\n[12:00:01] ProcessPayment → 330ms\n[12:00:01] ProcessPayment → 5ms"]
        Q["Which slow gateway request\ncorresponds to which payment log?\nImpossible to tell without a shared ID!"]
    end

    style NO_TRACE fill:#fee2e2,stroke:#ef4444
```

### Trace + Span Model

```mermaid
flowchart TD
    subgraph TRACE["Trace ID: abc-123 — Total: 350ms"]
        direction LR

        subgraph ROOT["Root Span: API Gateway\nDuration: 350ms"]
            subgraph S1["Span: Order Service\nDuration: 40ms"]
                subgraph S1A["Span: DB Write\nDuration: 30ms"]
                end
            end

            subgraph S2["Span: Payment Service\nDuration: 290ms ← BOTTLENECK"]
                subgraph S2A["Span: Stripe API Call\nDuration: 285ms ← ROOT CAUSE"]
                end
            end

            subgraph S3["Span: Notification Service\nDuration: 5ms"]
            end
        end
    end

    style S2 fill:#fee2e2,stroke:#ef4444
    style S2A fill:#ef4444,color:#fff,stroke:none
```

### How Tracing Works (Context Propagation)

```mermaid
sequenceDiagram
    participant C as Client
    participant GW as Gateway
    participant OS as Order Service
    participant PS as Payment Service

    C->>GW: POST /orders

    Note over GW: Generate Trace ID: "abc-123"\nSpan ID: "span-001"
    GW->>OS: CreateOrder\nX-Trace-ID: abc-123\nX-Span-ID: span-001

    Note over OS: Continue trace, new span
    OS->>PS: ProcessPayment\nX-Trace-ID: abc-123\nX-Span-ID: span-002

    PS-->>OS: Payment response
    OS-->>GW: Order response
    GW-->>C: 200 OK

    Note over GW,PS: All spans report to\ncentralized trace collector
    GW--)JAEGER: Span: gateway, abc-123, 350ms
    OS--)JAEGER: Span: order-svc, abc-123, 40ms
    PS--)JAEGER: Span: payment-svc, abc-123, 290ms
```

**Tracing tools:**

| Tool              | Type        | Notes                                            |
| ----------------- | ----------- | ------------------------------------------------ |
| **Jaeger**        | Open source | CNCF project, Uber-originated                    |
| **Zipkin**        | Open source | Twitter-originated, simple                       |
| **AWS X-Ray**     | Managed     | Native AWS integration                           |
| **Datadog APM**   | Commercial  | Full-stack observability                         |
| **OpenTelemetry** | Standard    | Vendor-neutral SDK (collect once, send anywhere) |

---

## Alerting Strategy

### The SLO / SLA / SLI Framework

```mermaid
flowchart LR
    subgraph FRAMEWORK["SLI → SLO → SLA"]
        direction TB
        SLI["📏 SLI — Service Level Indicator\n(The metric you measure)\n\nExample: '95th percentile\nrequest latency = 120ms'"]

        SLO["🎯 SLO — Service Level Objective\n(Internal target you commit to)\n\nExample: 'P95 latency < 200ms\nfor 99.9% of requests\nover a 30-day window'"]

        SLA["📜 SLA — Service Level Agreement\n(External contract with penalty)\n\nExample: 'If uptime < 99.9%,\ncustomer gets 10% bill credit'"]

        SLI --> SLO --> SLA
    end
```

### Error Budget

```
SLO: 99.9% availability over 30 days
Total minutes in 30 days: 43,200

Error budget = (1 - 0.999) × 43,200 = 43.2 minutes of downtime allowed

If you've used 40 of 43.2 minutes:
  → Freeze new deployments (protect remaining budget)
  → Focus on reliability work

If you've used only 10 of 43.2 minutes:
  → You can afford to take risks (deploy new features)
  → Error budget = permission to innovate
```

### Effective Alert Design

```mermaid
flowchart TD
    subgraph BAD_ALERT["❌ Bad Alert Design"]
        B1["Alert: CPU > 50%\n(fires 100× a day — alert fatigue)"]
        B2["Alert: Any 5xx error\n(fires on every blip)"]
        B3["Symptom-free alert:\n'Queue depth > 1000'\n(is this actually a problem?)"]
    end

    subgraph GOOD_ALERT["✅ Good Alert Design"]
        G1["Alert: P99 latency > 500ms\nfor 5 consecutive minutes\n(symptom-based, sustained)"]
        G2["Alert: Error rate > 1%\nover 5-minute window\n(rate, not count)"]
        G3["Alert: Error budget burn rate\n> 2× normal for 1 hour\n(SLO-based alerting)"]
    end

    style BAD_ALERT fill:#fee2e2,stroke:#ef4444
    style GOOD_ALERT fill:#dcfce7,stroke:#22c55e
```

**Alert design principles:**

- Alert on **symptoms** (user experience), not causes (CPU%)
- Use **sustained conditions** (5-min window), not instantaneous spikes
- Aim for **< 5 actionable pages/week** per on-call engineer
- Every alert must have a **runbook** (what to do when it fires)

---

## Worked Example: Observability for the URL Shortener

```mermaid
flowchart TD
    subgraph METRICS_EX["📈 Key Metrics to Track"]
        M1["redirect_latency_p99\n(alert if > 100ms)"]
        M2["shorten_requests_per_sec\n(traffic baseline)"]
        M3["cache_hit_rate\n(alert if < 90%)"]
        M4["db_query_duration_p95\n(alert if > 50ms)"]
        M5["error_rate_5xx\n(alert if > 0.1%)"]
    end

    subgraph LOGS_EX["📋 Key Log Events"]
        L1["INFO: URL shortened\n{ user_id, short_code, trace_id }"]
        L2["INFO: Redirect\n{ short_code, destination, latency, trace_id }"]
        L3["ERROR: DB timeout\n{ query, duration, trace_id }"]
        L4["WARN: Cache miss\n{ short_code, trace_id }"]
    end

    subgraph TRACE_EX["🔗 Trace Breakdown (P99 slow redirect)"]
        T1["Span: API Gateway: 2ms"]
        T2["Span: App Server: 3ms"]
        T3["Span: Redis GET: 0.5ms"]
        T4["Span: Cassandra READ: 95ms ← HOT SPOT"]
        T5["→ Reveals: hot shard on Cassandra\n→ Action: add Redis replica for that key range"]
    end

    style T4 fill:#ef4444,color:#fff,stroke:none
```

**Dashboard structure:**

| Dashboard             | Key Panels                          | Alert Threshold            |
| --------------------- | ----------------------------------- | -------------------------- |
| **Service Health**    | RPS, Error Rate, P99 latency        | Error rate > 0.1% for 5min |
| **Cache Performance** | Hit rate, evictions, memory %       | Hit rate < 90%             |
| **Database**          | Query duration P95, connection pool | P95 > 50ms                 |
| **Infrastructure**    | CPU, memory, disk I/O per node      | CPU > 80% sustained        |
| **SLO Dashboard**     | Error budget remaining (30-day)     | Burn rate > 2× for 1hr     |

---

## Interview Cheat Sheet

### One-Line Summaries

```
Metrics:          Numerical time-series — cheap, aggregated (Prometheus/Datadog)
Logs:             Structured event records — detailed, queryable (ELK/CloudWatch)
Traces:           Request journey across services — reveals bottlenecks (Jaeger/X-Ray)
Four Golden Signals: Latency, Traffic, Errors, Saturation (Google SRE)
P99 vs Average:   Average hides tail latency — always alert on percentiles
SLI:              The metric (e.g., P95 latency)
SLO:              Internal target (e.g., P95 < 200ms for 99.9% of requests)
SLA:              External contract with financial penalty
Error Budget:     (1 - SLO) × time period — permission to take risk
OpenTelemetry:    Vendor-neutral SDK — instrument once, export anywhere
```

### The Interview Phrase

```
"I'd instrument the system with the four golden signals: latency
 (P50/P95/P99), traffic (req/sec), error rate (5xx %), and saturation
 (CPU/memory/connection pool). Metrics go to Prometheus + Grafana.
 All services emit structured JSON logs with a trace_id field,
 shipped via Fluentd to Elasticsearch. Distributed traces use
 OpenTelemetry — context propagated via HTTP headers — collected by
 Jaeger so I can see the end-to-end request waterfall across services.
 Alerts fire on SLO burn rate — if we're burning the error budget
 2× faster than normal for an hour, the on-call is paged with a
 runbook link."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                     | 🟢 Green Flag                                        |
| ------------------------------- | ---------------------------------------------------- |
| "Just add logging"              | Describe the three pillars: metrics + logs + traces  |
| Alert on average latency        | Alert on P99 — averages hide tail latency            |
| Unstructured plain-text logs    | Structured JSON with trace_id, user_id, service name |
| No tracing between services     | OpenTelemetry + Jaeger for cross-service visibility  |
| Alert on every error            | Alert on error _rate_ over a time window             |
| No mention of SLOs              | Define SLI → SLO → error budget                      |
| Alert fatigue (too many alerts) | < 5 actionable alerts/week; symptom-based alerting   |

> [!IMPORTANT]
> Always include a **trace_id** in every log line and every API response header (`X-Trace-ID`). This single field connects metrics, logs, and traces together and makes debugging a slow request possible in seconds.

> [!TIP]
> Mentioning **OpenTelemetry** as the instrumentation standard (vendor-neutral, collects once, exports to any backend) is a strong senior signal. It shows you've thought about avoiding vendor lock-in in your observability stack.
