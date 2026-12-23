---
id: sd-db-deep-dive
title: DB Deep Dive — PostgreSQL vs DynamoDB vs Cassandra
slug: /system-design/db-deep-dive
track: system-design
prerequisites: []
minutes: 6
tags: []
---

# DB Deep Dive — PostgreSQL vs DynamoDB vs Cassandra

## At a Glance

| Dimension | PostgreSQL | DynamoDB | Cassandra |
|---|---|---|---|
| **Data model** | Relational (tables, rows, columns) | Key-Value / Document | Wide-column (partition key + clustering columns) |
| **Query flexibility** | High — arbitrary SQL, JOINs, window functions | Low — partition key + sort key; secondary indexes (GSI/LSI) limited | Low — queries must use partition key; range on clustering key only |
| **Consistency** | Strong — serializable ACID | Tunable — eventual (default) or strongly consistent reads (double cost) | Tunable — ONE / QUORUM / ALL |
| **Write scaling** | Vertical — single primary bottleneck; logical replication for read replicas | Auto-scaling — serverless capacity, no limit stated | Horizontal — add nodes, ring expands linearly |
| **Multi-region writes** | Complex — logical replication, Citus, or manual sharding | Native — DynamoDB Global Tables (multi-active, last-writer-wins) | Native — multiple datacenters, LOCAL_QUORUM per DC |
| **Read latency** | 1–10 ms (single node, with index) | Single-digit ms guaranteed (SSD-backed, managed) | 1–5 ms with LOCAL_QUORUM |
| **Operations burden** | Self-managed or RDS/Cloud SQL (managed) | Zero — fully managed by AWS | Heavy — node provisioning, compaction tuning, repair jobs |
| **Cost shape** | Fixed instance cost; pay for provisioned compute | Per-request (on-demand) or provisioned throughput units | Fixed cluster cost; pay for EC2 nodes regardless of load |
| **Transactions** | Full multi-row ACID | Single-item atomic; TransactWriteItems for multi-item (limited) | Lightweight transactions (LWT) — slow, avoid at scale |
| **Schema evolution** | ALTER TABLE — can be slow on large tables | Schema-free — add attributes anytime | Add columns online; removing is a tombstone hazard |

---

## PostgreSQL — When to Choose

**Default choice.** Start here unless you have a specific reason to deviate.

### Strengths
- Full SQL: JOINs, subqueries, CTEs, window functions, full-text search, JSONB, arrays
- ACID transactions across multiple tables — payments, inventory, bookings
- Mature ecosystem: PgBouncer, pgvector (vectors for RAG), PostGIS (geo), TimescaleDB extension
- Rich indexing: B-tree, GIN (full-text/JSONB), GiST, BRIN (time-ordered data)
- Logical replication for read replicas; logical decoding for CDC (Change Data Capture)

### Weaknesses
- Single-node write bottleneck — primary can saturate at high write volume
- Horizontal sharding requires Citus or application-level sharding — complex
- Schema migrations (ALTER TABLE ADD COLUMN on 100M-row table) can be painful without tooling
- Multi-region active-active is hard (Patroni handles failover, but not multi-primary)

### Use Cases
- Payments, ledger, financial reconciliation
- User accounts, authentication, authorization
- E-commerce transactions (orders, inventory, cart)
- Content management with structured metadata
- Any workload where the team needs ad hoc queries for debugging or reporting

---

## DynamoDB — When to Choose

**When you need auto-scaling with zero ops and your access patterns are known and narrow.**

### Strengths
- Truly serverless — no capacity planning, auto-scales to 0 or millions of RPS
- Consistent single-digit millisecond reads/writes at any scale
- Global tables: multi-region, multi-active replication built-in
- Streams: DynamoDB Streams for CDC → Lambda, Kinesis
- TTL: native item expiry — perfect for sessions, caches, ephemeral data

### Weaknesses
- Access pattern design is mandatory upfront — you cannot add a query without a GSI
- GSIs (Global Secondary Indexes) duplicate data — extra storage + write amplification
- No JOINs, no aggregations (SUM/COUNT) — do it in application code or offload to Redshift/Athena
- Strongly consistent reads cost 2× read capacity units
- TransactWriteItems limited to 25 items — not suitable for complex multi-entity transactions
- Vendor lock-in — DynamoDB API is AWS-only (though DynamoDB Local exists for dev)

### Use Cases
- Sessions, auth tokens, feature flags (key lookup by userId)
- Shopping cart, user preferences (single-entity reads/writes)
- IoT data, game state (high-frequency single-item updates)
- Event sourcing with DynamoDB Streams → Lambda pipeline
- Any microservice that needs to auto-scale to zero without ops

### Key Design Pattern
```
Table design is query design. For every query, define:
  - Partition key (hash key) — determines which shard
  - Sort key (range key) — allows range queries within a partition
  - GSI — project a subset of attributes with a different partition key for a different access pattern
```

---

## Cassandra — When to Choose

**When write volume is so high that it defines the architecture, and your queries fit partition-key + range patterns.**

### Strengths
- Write throughput scales linearly — add nodes, throughput increases proportionally
- LSM tree write path: writes go to memtable → SSTables; no random I/O on write
- Multi-datacenter native — LOCAL_QUORUM reads from local DC, writes replicated async
- Excellent for time-series: partition by (sensorId, day), cluster by timestamp DESC
- No single point of failure — ring topology, no master

### Weaknesses
- **Heavy ops burden**: compaction strategies, tombstone management, repair jobs (nodetool repair), node decommissioning
- Schema is query-driven — you create a table per query pattern; data is duplicated
- No ad hoc queries — Spark for analytics, not CQL
- Lightweight transactions (IF NOT EXISTS, IF condition) use Paxos — slow (100ms+), avoid at scale
- Tombstones accumulate on deletes — can cause read latency ("tombstone avalanche")
- Counter columns have known limitations and must be used carefully

### Use Cases
- Messaging history (partition by roomId, cluster by msgId DESC)
- Time-series metrics and IoT (partition by device + time bucket)
- Activity feeds and event logs (append-only, range reads)
- Large-scale write workloads where DynamoDB per-request cost would be prohibitive

---

## Decision Guide

```mermaid
flowchart TD
    START(["Start: What do you need?"]):::start
    PG["PostgreSQL<br/>Full SQL, ACID,<br/>complex queries"]:::pg
    DYN["DynamoDB / Firestore<br/>Auto-scale, zero ops,<br/>narrow access patterns"]:::dyn
    CAS["Cassandra<br/>Extreme write throughput,<br/>multi-DC, time-series"]:::cas
    POLY["Polyglot Stack<br/>PostgreSQL + DynamoDB/Redis<br/>+ Cassandra per use case"]:::poly

    START -->|"Correctness, ACID,<br/>complex queries"| PG
    START -->|"Auto-scale,<br/>zero ops, AWS/GCP"| DYN
    START -->|"Extreme writes,<br/>multi-DC, IoT/metrics"| CAS
    START -->|"Mixed — multiple<br/>data types"| POLY

    classDef start fill:#fef9c3,stroke:#eab308
    classDef pg fill:#dbeafe,stroke:#3b82f6
    classDef dyn fill:#dcfce7,stroke:#22c55e
    classDef cas fill:#fee2e2,stroke:#ef4444
    classDef poly fill:#f3e8ff,stroke:#9333ea
```

---

## Scaling Each DB

### PostgreSQL Scaling Ladder
1. Tune queries and add indexes (free)
2. PgBouncer connection pooling
3. Read replicas for read-heavy workloads
4. Table partitioning (by date, by customer) for large tables
5. Citus or Neon for distributed PostgreSQL (last resort — ops complexity)

### DynamoDB Scaling
- Just set on-demand mode — AWS handles it. Cost goes up linearly.
- For cost optimization at scale: provision capacity + auto-scaling with target utilization

### Cassandra Scaling
- Add nodes to the ring; run `nodetool cleanup` on existing nodes to redistribute tokens
- Use vnodes (virtual nodes) so new nodes receive proportional data automatically

