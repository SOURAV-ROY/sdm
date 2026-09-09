---
title: Realtime Dashboards
related:
  - monitoring/elastic-apm
  - monitoring/error-rate-alerts
  - monitoring/latency-percentiles
  - monitoring/prometheus-grafana
  - monitoring/README
---

# Real-Time Monitoring Dashboards

<DifficultyBadge level="advanced" />

In system design, collecting raw telemetry data (logs, metrics, and traces) is only half the battle. If an outage occurs at 3:00 AM, engineers need a fast, visual way to understand the health of the entire system at a glance. **Real-time Monitoring Dashboards** act as a standard "single pane of glass" to visualize this data, allowing teams to identify trends, pinpoint bottlenecks, and correlate application errors with infrastructure spikes.

## The Role of the Dashboard

Real-time dashboards aggregate thousands of raw metrics into human-readable visual panels. They answer crucial questions:

- Are error rates spiking?
- Is P99 latency increasing?
- Is CPU usage correlating with a drop in our Transaction Success Rate?

Instead of running slow SQL queries during an incident, visual graphs update automatically every few seconds pushing data directly to the operations team.

---

## Architectural Visualization

A standard modern architecture strictly separates the **data collection** layer (Prometheus/DataDog Agent) from the **visualization** layer (Grafana/Kibana).

```mermaid
graph TD
    subgraph Data Sources
        APP["App Servers (Node.js/Go)"]
        DB[(Databases)]
        INFRA[Infrastructure / Kubernetes]
    end

    subgraph Data Storage & Aggregation
        PROM[(Prometheus / VictoriaMetrics)]
    end

    subgraph Visualization
        GRAFANA[Grafana Dashboard]
        ALERTMANAGER[Alertmanager]
    end

    subgraph Operations
        NOC((NOC / Engineers))
    end

    APP -->|1. Expose Metrics| PROM
    DB -->|1. Expose Metrics| PROM
    INFRA -->|1. Expose Metrics| PROM

    PROM -->|2. Feed Time-Series Data| GRAFANA
    PROM -->|3. Trigger Alerts| ALERTMANAGER

    GRAFANA <-->|4. Visual Queries| NOC

    style GRAFANA fill:#dfd,stroke:#333,stroke-width:2px
    style PROM fill:#ff9,stroke:#333,stroke-width:2px
    style APP fill:#ccf,stroke:#333,stroke-width:2px
```

## Dashboard as Code: Architectural Example

Modern system design treats dashboards not as manual drag-and-drop UI configurations, but as code stored in version control (**Dashboard as Code**). This ensures that if the monitoring server dies, you can spin up a perfect replica instantly via CI/CD.

Below is an architectural example of a Grafana panel definition (structured in JSON) that tracks the **P99 API Latency** we discussed in earlier sections.

```json
{
  "title": "API P99 Latency (ms)",
  "type": "timeseries",
  "datasource": "Prometheus",
  "targets": [
    {
      "expr": "histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[5m])) by (le)) * 1000",
      "legendFormat": "P99 Latency"
    }
  ],
  "options": {
    "legend": {
      "displayMode": "table",
      "placement": "right"
    }
  },
  "fieldConfig": {
    "defaults": {
      "color": {
        "mode": "palette-classic"
      },
      "custom": {
        "axisPlacement": "left",
        "axisLabel": "Milliseconds"
      },
      "thresholds": {
        "mode": "absolute",
        "steps": [
          { "color": "green", "value": null },
          { "color": "orange", "value": 500 },
          { "color": "red", "value": 1000 }
        ]
      }
    }
  }
}
```

_In this JSON block, the query dynamically targets the P99 latency metric. The `thresholds` array will automatically paint the graph orange if latency exceeds 500ms, and red if it exceeds 1000ms._

---

## Best Practices for Dashboard Design

Instead of placing random graphs on a screen, engineers use strict methodologies to organize dashboards:

### 1. The RED Method (For Services/APIs)

When monitoring microservices or APIs, every dashboard should prominently display:

- **R**ate: The number of requests per second your service is handling.
- **E**rrors: The percentage of those requests that are failing.
- **D**uration: The latency (specifically percentiles like P50, P95, P99) of those requests.

### 2. The USE Method (For Infrastructure)

When monitoring servers, databases, or hardware, dashboards should display:

- **U**tilization: What percent of the resource is actively being used? (e.g., 85% CPU).
- **S**aturation: Is there a backlog of work waiting because the resource is full? (e.g., Run Queue length).
- **E**rrors: Are hardware or internal system errors occurring? (e.g., Disk read failures).
