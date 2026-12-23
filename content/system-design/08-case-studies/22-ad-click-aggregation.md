---
id: sd-case-studies-ad-click-aggregation
title: Ad Click Aggregation System (Facebook Ads / Google Ads)
slug: /system-design/case-studies/ad-click-aggregation
track: system-design
prerequisites: []
minutes: 8
tags: []
---

# Ad Click Aggregation System (Facebook Ads / Google Ads)

## Requirements

**Functional:**
- Track ad clicks in real-time
- Aggregate click counts by (ad_id, time_window) for billing and analytics
- Support queries: "How many clicks did ad_X get in the last hour?"
- Detect click fraud (suspicious spike patterns)
- Support time windows: 1-min, 1-hour, 1-day aggregates

**Non-functional:**
- Ingest 1M click events/sec
- Aggregation results available within 1 minute (near-real-time)
- Exactly-once counting (missed or duplicated clicks = billing errors)
- Historical data queryable back to 1 year
- Fault tolerant: no data loss on node failures

## Scale Estimation

| Metric | Value |
|---|---|
| Click events/sec | 1M/sec |
| Avg event size | 100 bytes |
| Write bandwidth | 100 MB/sec |
| Distinct ads | 10M |
| Aggregation windows | 1-min, 1-hr, 1-day |
| Storage (1 year) | ~3 PB raw; ~300 GB aggregated |
| Query QPS | 10K/sec (dashboard reads) |

## Architecture Diagram

```mermaid
flowchart TD
    CE["Click Events — 1M/sec\nAd servers, CDN pixel tracking"]
    KF["Kafka (Click Events)\npartitioned by ad_id — ordering per ad"]
    FA["Flink Real-time\nAggregation\n1-min tumbling windows"]
    RS["Raw Event Store\nS3 / HDFS\nreplay + reprocess"]
    TS["Time-Series DB\nClickHouse / Druid\nad_id × time_bucket"]
    SB["Spark Batch\nhourly/daily aggregation\nreconcile Flink results"]
    QS["Query Service + API\ndashboard, billing, fraud detection"]

    CE --> KF
    KF --> FA
    KF --> RS
    FA --> TS
    RS --> SB
    TS --> QS
    SB --> QS

    style CE fill:#4A90D9,color:#fff
    style KF fill:#E74C3C,color:#fff
    style FA fill:#9B59B6,color:#fff
    style RS fill:#27AE60,color:#fff
    style TS fill:#27AE60,color:#fff
    style SB fill:#9B59B6,color:#fff
    style QS fill:#4A90D9,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Ingestion | Kafka (partitioned by ad_id) | Direct DB write | Kafka: buffer absorbs spikes; ordering per ad enables dedup; raw log for replay |
| Real-time agg | Flink tumbling/sliding windows | Redis INCR per click | Flink: watermarks handle late events; Redis INCR: fast but no watermark logic, can't reprocess |
| Storage | ClickHouse (column-store, vectorized agg) | Cassandra COUNTER | ClickHouse: 100× faster for aggregation queries; Cassandra COUNTER: good writes but slow aggregation scans |
| Exactly-once | Kafka partition offset + Flink checkpoint + idempotent upsert | At-least-once + dedup | Flink checkpointed state + idempotent UPSERT in ClickHouse handles duplicates from restarts |
| Lambda vs Kappa | Lambda (batch + stream) | Kappa (stream only) | Lambda: batch layer gives accurate reconciliation (Flink can have late-event gaps); batch corrects drift |

### Numbers to Remember

- **1M events/sec** → Kafka partitions per topic ≥ 100 (10K events/sec/partition)
- **1-minute aggregation** granularity for billing (not per-second — reduces storage 60×)
- **Late events:** allow up to **5-minute** watermark delay (slow tracking pixels)
- **ClickHouse:** ~1 GB/sec ingestion per node; query 10B rows in <1s via vectorized execution
- **Dedup window:** 24 hours (same user clicking same ad within 24hrs = 1 click for billing)
- **Fraud threshold:** >100 clicks/min from same IP × ad_id → flag for review

### Interview Talking Points

1. **"How do you count exactly once when Flink might process an event twice on restart?"**
   → Flink checkpoints state to S3 every 1 minute. On restart: replay Kafka from last checkpoint offset. Idempotent upsert to ClickHouse: `INSERT ... ON CONFLICT DO UPDATE` keyed on (ad_id, minute_bucket, event_id). Same event processed twice → same row, same value → no double-count.

2. **"How do you handle late-arriving events (tracking pixel fires 3 min late)?"**
   → Flink event-time watermark with 5-minute allowed lateness. Events arriving within 5 min of their event_time are included in the correct window. After 5 min: late events trigger a window update (not dropped) or go to a side-output for separate handling.

3. **"Why use Lambda architecture (batch + stream)?"**
   → Stream (Flink): fast, but can have small gaps due to restarts or late events. Batch (Spark): reprocesses all raw events from S3 nightly → produces 100% accurate daily totals. Batch corrects any drift from streaming layer. Billing uses batch numbers; real-time dashboards use stream numbers.

4. **"How do you detect click fraud?"**
   → Flink: sliding 5-minute window → if same IP × ad_id > 100 clicks → emit fraud alert to separate Kafka topic. ML model (online): feature vector (click rate, IP reputation, user agent, geo mismatch) → real-time scoring. Flagged clicks: set `fraud=true` in ClickHouse; excluded from billing aggregation.

5. **"Why ClickHouse instead of Cassandra for storage?"**
   → Cassandra COUNTER is fast to write but slow to read aggregations (must scan all rows). ClickHouse: columnar storage + vectorized execution → SUM(clicks) over 10B rows in <100ms. For analytical queries (dashboards, billing), ClickHouse is 100-1000× faster than row-store Cassandra.

### API Design

```
Ingest (high-throughput internal):
  POST /internal/v1/events/click    (called by ad server on each click)
    Headers: { "X-Idempotency-Key": "event-uuid-abc" }
    Body: { "ad_id": "ad_xyz", "user_id": "u_abc", "campaign_id": "camp_1",
            "ip": "1.2.3.4", "user_agent": "...", "page_url": "...",
            "timestamp": "2024-01-14T10:00:00.123Z" }
    202: (async; Kafka consumer processes)

Query aggregations:
  GET /api/v1/ads/{id}/clicks
    ?start=2024-01-14T00:00:00Z
    &end=2024-01-14T23:59:59Z
    &granularity=1h              (1m | 1h | 1d)
    200: { "ad_id": "ad_xyz",
           "total_clicks": 15234,
           "time_series": [
             { "bucket": "2024-01-14T00:00:00Z", "clicks": 234 },
             { "bucket": "2024-01-14T01:00:00Z", "clicks": 189 }
           ] }

Campaign summary:
  GET /api/v1/campaigns/{id}/summary
    ?date=2024-01-14
    200: { "campaign_id": "camp_1",
           "total_clicks": 450123,
           "total_impressions": 10234567,
           "ctr": 0.044,
           "unique_users": 234891,
           "fraud_clicks": 1234 }

Fraud report:
  GET /api/v1/ads/{id}/fraud-events?limit=100
    200: { "events": [ { "timestamp": "...", "ip": "1.2.3.4",
           "click_count_5min": 342, "reason": "IP_BURST" } ] }
```

### Failure Scenarios

```
Flink Job Crashes
  → Restarts from last checkpoint (max 1-min data gap)
  → Replays Kafka from checkpoint offset; idempotent ClickHouse upserts handle duplicates
  → Alert: job down > 5 min → escalate to streaming SRE

Kafka Partition Leader Crashes
  → Follower election <30s; producer retries reconnect
  → Max 30s of event buffering at producer (acks=all, retries=10)
  → RF=3: no data loss with ISR maintained

ClickHouse Node DOWN
  → ClickHouse cluster (shard × replica): follower serves reads
  → Write buffered in Flink state; replays when node recovers
  → Dashboard queries: fail gracefully (empty time buckets shown)

Ad Server Sends Duplicate Events (retry on timeout)
  → Idempotency key (event-uuid) on ingestion endpoint
  → Kafka: same message key on retry → same partition → Flink dedup within session
  → ClickHouse: idempotent INSERT ON DUPLICATE KEY (event_id = primary key)

Late Reconciliation (Batch Finds Discrepancy)
  → Spark daily job finds stream aggregate differs from raw log count
  → If diff > 0.1%: alert analytics team; update ClickHouse with correct batch values
  → Billing uses batch values (always accurate, settled T+1)
```

### Scaling Strategy

```
PHASE 1: 10K clicks/sec, 1M distinct ads
  → 3 Kafka brokers, single Flink job, single ClickHouse node
  → Redis for real-time dashboards; daily Spark for billing

PHASE 2: 100K clicks/sec, 10M ads (target scale)
  → Kafka: 100 partitions per topic (1K events/sec/partition)
  → Flink: 50 task managers (parallelism = num_partitions)
  → ClickHouse: 5 shards × 2 replicas; shard by ad_id hash
  → Spark: hourly reconciliation job on S3 raw events

PHASE 3: Google/Facebook scale (1M+ clicks/sec)
  → 1000+ Kafka partitions; dedicated topics per click type (display, search, video)
  → Flink: hundreds of task managers across multiple datacenters
  → ClickHouse: multi-datacenter with async replication
  → Real-time fraud ML: online model updated via feature store (100ms inference)
  → Tiered storage: ClickHouse (90-day hot) + S3 Parquet (1-year cold)
```

### Flow Summary

```
INGEST:
  Ad server click event → POST /internal/events/click
  → API Gateway validates + Kafka produce (partition = hash(ad_id))
  → S3: raw event archived for replay
  → Flink consumer: event-time windowing (1-min tumbling)

AGGREGATE (Flink real-time):
  For each ad_id × 1-min bucket:
    COUNT(clicks) + COUNT(unique_users) + fraud_flag
  → Flink checkpoint to S3 every 1 min
  → Flush to ClickHouse: UPSERT INTO clicks_1min (ad_id, minute_bucket, clicks, ...)

QUERY (dashboard):
  GET /ads/{id}/clicks?granularity=1h
  → ClickHouse: SELECT SUM(clicks) ... GROUP BY toStartOfHour(minute_bucket)
  → Vectorized scan: 10B rows in <500ms
  → Return time-series to dashboard

RECONCILE (Spark daily):
  Read all raw events from S3 (yesterday)
  → Spark: exact count per ad_id per minute
  → Compare with Flink-produced ClickHouse values
  → If mismatch > 0.1%: overwrite ClickHouse with batch-correct values
```

---

## Deep Dives

### 1. Flink Windowing — Handling Late Events

```java
DataStream<ClickEvent> clicks = env
    .addSource(new FlinkKafkaConsumer<>("clicks", ...))
    .assignTimestampsAndWatermarks(
        WatermarkStrategy.<ClickEvent>forBoundedOutOfOrderness(Duration.ofMinutes(5))
            .withTimestampAssigner((event, ts) -> event.getTimestampMs())
    );

DataStream<ClickAggregate> aggregated = clicks
    .keyBy(ClickEvent::getAdId)
    .window(TumblingEventTimeWindows.of(Time.minutes(1)))
    .allowedLateness(Time.minutes(5))
    .sideOutputLateData(lateOutputTag)
    .aggregate(new ClickCountAggregator());

// Late events (> 5 min past window close) → side output for separate handling
aggregated.getSideOutput(lateOutputTag)
    .addSink(new LateEventSink());   // separate ClickHouse table for audit
```

### 2. ClickHouse Idempotent Upsert

```sql
CREATE TABLE clicks_1min (
  ad_id       String,
  minute_bucket DateTime,
  clicks      UInt64,
  unique_users UInt64,
  fraud_clicks UInt64,
  _updated_at DateTime DEFAULT now()
) ENGINE = ReplacingMergeTree(_updated_at)
  PARTITION BY toYYYYMM(minute_bucket)
  ORDER BY (ad_id, minute_bucket);

-- Flink sink: INSERT (idempotent; ReplacingMergeTree deduplicates on merge)
INSERT INTO clicks_1min VALUES ('ad_xyz', '2024-01-14 10:00:00', 234, 189, 2, now());
-- Duplicate insert: ReplacingMergeTree keeps row with latest _updated_at
```
