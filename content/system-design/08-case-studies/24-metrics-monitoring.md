---
id: sd-case-studies-metrics-monitoring
title: Metrics & Monitoring System (Prometheus / Datadog)
slug: /system-design/case-studies/metrics-monitoring
track: system-design
prerequisites: []
minutes: 9
tags: []
---

# Metrics & Monitoring System (Prometheus / Datadog)

## Requirements

**Functional:**
- Collect metrics from thousands of services (CPU, memory, latency, errors)
- Store time-series data with high ingestion throughput
- Query and visualize metrics (dashboards, graphs)
- Alert when metrics cross thresholds (PagerDuty, Slack)
- Support labels/tags for multi-dimensional filtering

**Non-functional:**
- 1M metrics/sec ingestion
- Query latency < 1s for typical dashboard range (last 1 hour)
- 90-day retention at full resolution; 2-year retention downsampled
- Alert evaluation latency < 1 minute

## Scale Estimation

| Metric | Value |
|---|---|
| Monitored services | 100K |
| Metrics per service | 100 avg |
| Total time series | 10M active |
| Ingestion rate | 1M data points/sec |
| Data point size | ~20 bytes (timestamp + value) |
| Write bandwidth | 20 MB/sec |
| Storage (90 days full) | ~150 TB |
| Query QPS | 10K/sec (dashboard loads) |

## Architecture Diagram

```mermaid
flowchart TD
    MS["Monitored Services — 100K\n- Push: StatsD / Telegraf agent\n- Pull: Prometheus scrape every 15s"]
    IS["Ingestion Service\nvalidate, label normalization, routing"]
    KF["Kafka Buffer\nabsorb ingestion spikes\nreplay on crash"]
    TS["Time-Series DB\nPrometheus / Thanos / VictoriaMetrics\n- WAL + chunk files\n- Object storage tier"]
    DS["Downsampler\nSpark or Flink\n→ 5-min, 1-hr rollups"]
    QE["Query Engine + Alert Evaluator\n- PromQL / MetricsQL\n- Alert rules evaluated every 1 min"]
    AN["Alertmanager + Notification Router\nPagerDuty, Slack, OpsGenie"]

    MS --> IS
    IS --> KF
    KF --> TS
    KF --> DS
    TS --> QE
    DS --> QE
    QE --> AN

    style MS fill:#4A90D9,color:#fff
    style IS fill:#9B59B6,color:#fff
    style KF fill:#E74C3C,color:#fff
    style TS fill:#27AE60,color:#fff
    style DS fill:#9B59B6,color:#fff
    style QE fill:#9B59B6,color:#fff
    style AN fill:#E74C3C,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Collection model | Pull (Prometheus scrape) + Push (Telegraf agent) | Pull-only | Pull: easy to discover what's being scraped; Push: needed for short-lived jobs (batch runs complete before scrape interval) |
| Storage format | Custom columnar (chunks of 120 data points, compressed per-series) | General-purpose DB (PostgreSQL, Cassandra) | Time-series data is append-only + queried by time range → custom format achieves 10-30× compression vs row store |
| Compression | Gorilla encoding: XOR delta-of-delta for timestamps, XOR for values | Generic gzip | Gorilla: exploits that adjacent data points have tiny diffs → 1.37 bytes/sample vs 16 bytes raw |
| Long-term storage | Object storage (S3/GCS) for old blocks | Dedicated SSD servers | S3: unlimited scale, cheap (~$0.023/GB/mo); TSDB blocks written, sealed, and uploaded to S3 (Thanos/Cortex) |
| Alert evaluation | Pull-based query engine (PromQL every 1 min) | Push-based stream (Flink) | PromQL: flexible, correlates multiple metrics; Flink: better for ML-based anomaly; PromQL sufficient for threshold alerts |

### Numbers to Remember

- **10M active time series** (metric name × label set)
- **Cardinality explosion**: adding a `request_id` label to a metric creates 10M+ unique series from 1M → catastrophic
- **Gorilla compression**: ~1.37 bytes/sample → 10M series × 1 sample/15s × 90 days = ~700 GB (vs 10 TB raw)
- **Scrape interval**: 15 seconds default (Prometheus); 10 seconds for SLO-critical metrics
- **Alert delay**: evaluation every 1 min + alert condition must hold for `for: 5m` → 6-min alert delivery
- **Retention**: full resolution 15 days on SSD; 90 days on HDD; 2 years on S3 (5-min downsampled)

### Interview Talking Points

1. **"What is the cardinality problem in metrics?"**
   → Each unique combination of label values creates a new time series. `http_requests{method="GET", path="/api/users", status="200"}` = 1 series. Add `user_id` label → millions of series. High cardinality crashes TSDB (index explodes). Rule: never use unbounded values (user_id, request_id) as labels.

2. **"How does Prometheus store data efficiently?"**
   → Chunks of 120 samples per time series. Each chunk compressed with Gorilla encoding: timestamps use delta-of-delta (differences of differences → often 0, encodes to 1 bit); values use XOR between consecutive floats (small changes → few non-zero bits). Result: ~1.37 bytes/sample vs 16 bytes for raw (timestamp=8B, value=8B).

3. **"How does alerting work from query to PagerDuty?"**
   → Alert rule: `rate(http_errors[5m]) / rate(http_requests[5m]) > 0.05` evaluated every 1 min. Condition must hold for `for: 5m` to filter transient spikes. Alertmanager receives firing alert → routes to PagerDuty by severity (page on-call) or Slack (warning). Deduplication: same alert fires again → Alertmanager silences duplicate within same incident.

4. **"How do you scale Prometheus beyond a single server?"**
   → Single Prometheus scales to ~10M series (memory limit: 2GB for head block). Beyond that: Thanos/Cortex. Thanos: sidecar uploads Prometheus blocks to S3; query layer federates across multiple Prometheus instances. Cortex: distributed Prometheus with consistent hash ring for sharding series across nodes.

5. **"How do you detect anomalies rather than just threshold alerts?"**
   → Moving average baseline: `avg_over_time(metric[1d])`. Alert when `current > baseline × 3`. Or: ML-based (Datadog): train SARIMA/Prophet model on historical time series → detect deviations. Harder: requires feature engineering on seasonal patterns (day-of-week, hour-of-day effects).

### API Design

```
Ingest (Push):
  POST /api/v1/ingest/metrics
    Content-Type: application/x-protobuf  (Prometheus remote_write protocol)
    Body: { "timeseries": [
           { "labels": [
               {"name": "__name__", "value": "http_requests_total"},
               {"name": "method", "value": "GET"},
               {"name": "status", "value": "200"},
               {"name": "service", "value": "api-gateway"}
             ],
             "samples": [
               {"timestamp": 1705228800000, "value": 42.0}
             ]
           }
         ] }
    204: OK

(Pull is handled by Prometheus scraping /metrics endpoint on target services)

Query:
  GET /api/v1/query
    ?query=rate(http_requests_total[5m])
    &time=2024-01-14T10:00:00Z
    200: { "status": "success",
           "data": { "resultType": "vector",
                     "result": [ { "metric": {"service": "api-gateway"},
                                   "value": [1705228800, "1234.5"] } ] } }

  GET /api/v1/query_range
    ?query=rate(http_requests_total[5m])
    &start=2024-01-14T00:00:00Z&end=2024-01-14T23:59:59Z&step=60
    200: { "data": { "resultType": "matrix",
                     "result": [ { "metric": {...},
                                   "values": [[1705228800, "1234.5"], ...] } ] } }

Alert rules:
  POST /api/v1/alert_rules
    Body: { "name": "HighErrorRate",
            "expr": "rate(http_errors[5m]) / rate(http_requests[5m]) > 0.05",
            "for": "5m",
            "severity": "critical",
            "labels": { "team": "platform" },
            "annotations": {
              "summary": "High error rate on {{ $labels.service }}",
              "runbook": "https://wiki/runbook/high-error-rate"
            } }

  GET /api/v1/alerts                 (list currently firing alerts)
  DELETE /api/v1/alert_rules/{id}
  POST /api/v1/silences              (suppress alert for maintenance window)

Dashboard:
  POST /api/v1/dashboards            (create dashboard with panel definitions)
  GET  /api/v1/dashboards/{id}
```

### Failure Scenarios

```
Ingestion Service DOWN
  → Kafka buffer absorbs events (up to retention limit)
  → Scraping services buffer locally; push on reconnect
  → Alert: metrics gap > 2 scrape intervals (30s) = staleness

TSDB Node DOWN (1 of N)
  → Thanos/Cortex: query layer routes to replica or S3-backed block
  → Data already uploaded to S3: no loss
  → Recent data (<2hr in-memory head block): up to 2hr of recent data at risk
  → Mitigation: WAL (Write-Ahead Log) on local disk; replay on restart

Alert Evaluator DOWN
  → Alerts not evaluated during downtime (potential missed alert)
  → Recovery: catch-up evaluation on restart (Prometheus replays from head block)
  → SLA: allow up to 5 min gap in alert evaluation (< 1 alert evaluation cycle)

High Cardinality Attack (bug creates unique labels)
  → Cardinality limiter: reject series when unique combinations > 1M for a single metric name
  → Alert: "cardinality_explosion" on metric-level series count spike
  → Drop high-cardinality labels at ingestion layer before writing to TSDB
```

### Scaling Strategy

```
PHASE 1: 1K services, 100K time series
  → Single Prometheus server (8GB RAM), Alertmanager
  → 15-day local retention; manual backup to S3

PHASE 2: 10K services, 10M time series
  → Thanos: Prometheus sidecar uploads blocks to S3; Thanos Querier federates 3 Prometheus instances
  → S3 for 90-day full + 2-year downsampled retention
  → Grafana for dashboards; Redis query result cache (1-min TTL for dashboard panels)

PHASE 3: Datadog scale (100K+ customers, 100B+ time series)
  → Cortex: distributed Prometheus with consistent hash ring (shards series by label fingerprint)
  → 100+ ingestion nodes; 100+ storage nodes
  → Global query layer with query result caching (Memcached)
  → ML anomaly detection: online training on per-series historical patterns
  → Kafka as ingestion buffer (1M events/sec absorbed even during storage node rolling deploys)
```

### Flow Summary

```
INGEST (Pull):
  Prometheus → scrape target:9090/metrics every 15s
  → Parse Prometheus exposition format (text)
  → Write to local head block (in-memory WAL)
  → Every 2 hours: flush head block to sealed chunk files on disk
  → Thanos sidecar: upload sealed blocks to S3

INGEST (Push):
  Telegraf agent → POST /ingest/metrics (protobuf)
  → Ingestion Service → Kafka buffer
  → Consumer → write to TSDB (remote_write protocol)

QUERY:
  Grafana dashboard panel loads → PromQL query via HTTP
  → Check Redis cache (1-min TTL for identical queries)
  → Query Engine: parse PromQL → fetch relevant series from TSDB + S3 (for old data)
  → Evaluate PromQL expression → return matrix/vector

ALERT:
  Evaluator: every 1 minute → evaluate all alert rule expressions against recent data
  → Rule matches → state = "pending"
  → `for: 5m` holds → state = "firing" → send to Alertmanager
  → Alertmanager: deduplicate, route by labels (team/severity) → PagerDuty API call
```

---

## Deep Dives

### 1. Gorilla Compression (Time-Series Specific)

```
Timestamp delta-of-delta encoding:
  t0 = 1705228800000
  t1 = 1705228815000  → Δ = 15000ms (scrape interval)
  t2 = 1705228830000  → Δ = 15000ms → ΔΔ = 0 → encodes as 1 bit!
  t3 = 1705228845001  → Δ = 15001ms → ΔΔ = 1 → small varint

Value XOR encoding:
  v0 = 1234.567  (IEEE 754: 0x40934449BA5E353F)
  v1 = 1234.891  (XOR with v0 = small non-zero bits)
  v2 = 1234.891  (same as v1 → XOR = 0 → encodes as 1 bit!)

Result: metrics that change slowly (CPU = ~50% ± few %) compress to near-zero bits per sample.
Average: 1.37 bytes/sample vs 16 bytes raw = 11.7× compression.
```

### 2. PromQL — Key Expressions for Interviews

```promql
# Error rate (last 5 min)
rate(http_errors_total[5m]) / rate(http_requests_total[5m])

# P99 latency (histogram)
histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))

# Alert: service down (no scrapes in 2 intervals)
up{job="api-gateway"} == 0

# Aggregate across replicas
sum by (service) (rate(http_requests_total[5m]))

# CPU usage (% of limit)
container_cpu_usage_seconds_total / container_spec_cpu_quota * 100
```
