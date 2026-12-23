---
id: sd-sql-vs-nosql
title: SQL vs NoSQL — Decision Guide
slug: /system-design/sql-vs-nosql
track: system-design
prerequisites: []
minutes: 4
tags: []
---

# SQL vs NoSQL — Decision Guide

## Quick Comparison

| Dimension | SQL | NoSQL |
|---|---|---|
| Schema | Fixed (DDL) | Flexible (schema-on-read) |
| Joins & Transactions | Yes — full ACID | Limited — usually single-entity ACID |
| Scaling | Vertical (mostly), read replicas | Horizontal — partition natively |
| Query flexibility | High — arbitrary SQL | Low — optimized for specific access patterns |
| Consistency | Strong by default | Eventual by default (tunable in some) |
| Best for | Relational data, complex queries, reporting | High-scale, flexible schema, predictable access patterns |

---

## NoSQL Families

### Key-Value Store
- **What:** Simple map of key → opaque value. No schema inside the value.
- **Strengths:** Sub-millisecond reads/writes, trivially horizontal, TTL support.
- **Weaknesses:** No query by value contents; no relationships.
- **Use cases:** Sessions, caches, feature flags, rate-limit counters.
- **Examples:** Redis, DynamoDB (KV mode), Memcached.

### Document Store
- **What:** Key → JSON/BSON document. Queryable on fields inside the document.
- **Strengths:** Flexible schema; natural fit for hierarchical/nested data; good secondary indexes.
- **Weaknesses:** Multi-document transactions are hard; no joins; risk of denormalization drift.
- **Use cases:** Product catalogs, user profiles, CMS content, event logs.
- **Examples:** MongoDB, DynamoDB (document mode), Firestore.

### Wide-Column Store
- **What:** Rows with dynamic columns; partitioned by a row key; sorted by clustering key.
- **Strengths:** Excellent write throughput (LSM tree); handles time-series and append-heavy workloads; great for queries by partition key + range.
- **Weaknesses:** Schema is query-driven — you model for queries, not data; no ad hoc queries; operations-heavy.
- **Use cases:** Time-series metrics, IoT data, activity feeds, messaging history.
- **Examples:** Cassandra, HBase, Bigtable.

### Graph Database
- **What:** Nodes + edges as first-class citizens. Traversal is O(1) per hop (not O(n log n) like JOIN).
- **Strengths:** Natural fit for relationship-heavy queries (friends-of-friends, shortest path, recommendations).
- **Weaknesses:** Niche; most queries need an operational graph DB (not just a graph schema); hard to scale horizontally.
- **Use cases:** Social graphs, fraud detection, recommendation engines, knowledge graphs.
- **Examples:** Neo4j, Amazon Neptune, TigerGraph.

---

## Decision Framework

```mermaid
flowchart TD
    Q1{"Multi-row ACID<br/>transactions needed?"}:::question
    SQL["SQL<br/>PostgreSQL / MySQL"]:::sql
    Q2{"Need horizontal write scale<br/>or flexible schema?"}:::question
    SQL2["SQL<br/>still fine"]:::sql
    Q3{"Primary access pattern?"}:::question
    KV["Key-Value<br/>Redis / DynamoDB"]:::nosql
    DOC["Document<br/>MongoDB / Firestore"]:::nosql
    WC["Wide-Column<br/>Cassandra / HBase"]:::nosql
    GRAPH["Graph<br/>Neo4j / Neptune"]:::nosql
    POLY["Polyglot<br/>SQL + NoSQL per use case"]:::nosql

    Q1 -->|YES| SQL
    Q1 -->|NO| Q2
    Q2 -->|NO| SQL2
    Q2 -->|YES| Q3
    Q3 -->|"key lookup + range"| KV
    Q3 -->|"nested / hierarchical"| DOC
    Q3 -->|"append-heavy, time-series"| WC
    Q3 -->|"relationship traversal"| GRAPH
    Q3 -->|"mixed patterns"| POLY

    classDef question fill:#fef9c3,stroke:#eab308
    classDef sql fill:#dcfce7,stroke:#22c55e
    classDef nosql fill:#f3e8ff,stroke:#9333ea
```

---

## When SQL Wins

- Financial data, payments, ledger — ACID non-negotiable
- Complex reporting with arbitrary GROUP BY / JOIN
- Schema is relatively stable and well-understood
- Team is small and doesn't want distributed system complexity
- Data volume fits a single well-spec'd node or a simple primary + read replicas setup

## When NoSQL Wins

- Writes per second will outgrow a single node (> ~10K–50K writes/s sustained)
- Schema will evolve frequently (catalog with heterogeneous products, A/B test configs)
- Access patterns are well-known and narrow (always fetch by userId, always range on timestamp)
- Global distribution with multi-region writes required (Cassandra, DynamoDB global tables)
- Data is inherently non-relational (time series, graphs, caches)

---

## Common Mistakes

| Mistake | Why It Hurts |
|---|---|
| Picking NoSQL because "it scales" | NoSQL requires rigid access pattern design upfront; ad hoc queries become painful |
| Picking SQL for everything at scale | Writes will bottleneck on a single primary; read replicas don't solve write-heavy workloads |
| Ignoring the team's operational capability | Cassandra cluster management is a full-time job; DynamoDB zero-ops is a real advantage |
| Denormalizing too aggressively in NoSQL | Multiple write paths to keep denormalized copies in sync introduces bugs at scale |
| Using a document store as a relational DB | Faking joins in application code is slower and harder to maintain than a real SQL join |

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: A startup building a social network needs to query 'friends-of-friends' efficiently at scale. Which database type fits best?
options:
  - PostgreSQL — ACID + flexible SQL handles graph traversal with self-JOIN
  - Graph DB (Neo4j/Neptune) — relationship traversal is O(1) per hop, purpose-built
  - DynamoDB — serverless auto-scaling handles social network volume
  - Cassandra — LSM tree write throughput supports high-volume social data
answer: 1
explain: Graph databases traverse relationships in O(1) per hop — no expensive JOINs. A SQL 'friends of friends' query requires multiple self-JOINs that become O(n²) or worse at scale. DynamoDB and Cassandra excel at other social workloads (feeds, messages) but are poor fits for relationship traversal.
```

```quiz
q: A payment system must deduct money from account A and credit account B atomically. Which database is the strongest fit?
options:
  - Cassandra — high write throughput handles millions of transactions/day
  - DynamoDB Global Tables — multi-region payment processing
  - PostgreSQL — full ACID transactions across multiple rows are non-negotiable for payments
  - MongoDB — flexible document schema adapts to evolving payment data
answer: 2
explain: Payments require multi-row ACID transactions — debiting A and crediting B must be atomic or you risk money appearing/disappearing. PostgreSQL and MySQL provide full serializable transactions. Cassandra's lightweight transactions are limited and slow (Paxos-based). DynamoDB's TransactWriteItems has a 25-item limit and eventual consistency is its default.
```

```quiz
q: An IoT platform ingests 10M sensor readings per minute from 50K devices. Queries always filter by device ID and fetch a time range. Which database fits best?
options:
  - PostgreSQL — partitioning by device and date handles time-series efficiently
  - Elasticsearch — fast time-range queries with aggregations
  - Cassandra — partition key on (deviceId, day), clustering key on timestamp — purpose-built for this
  - DynamoDB — auto-scales to absorb any write volume serverlessly
answer: 2
explain: "Cassandra's data model is designed for this exact pattern: partition by (deviceId, dateBucket) puts all readings for one device on one node; clustering key (timestamp DESC) makes range reads O(log n) with no full scans. The LSM-tree write path sustains 10M writes/min without random I/O. PostgreSQL would need extreme sharding for this write volume."
```

```quiz
q: A chat app stores message history for 1B chat rooms. Queries always read by roomId and return the last N messages sorted by timestamp. Which fits best?
options:
  - PostgreSQL — a messages table with index on (roomId, timestamp)
  - MongoDB — document per room with an array of messages
  - Cassandra — partition by roomId, cluster by msgId DESC — append-only, range reads
  - Redis — sorted sets (ZADD by timestamp) for fast retrieval
answer: 2
explain: Cassandra is designed for exactly this access pattern. Partitioning by roomId collocates all messages for a room on the same node; clustering by msgId (monotonically decreasing) makes 'last N messages' a sequential read of the first N entries. PostgreSQL would struggle at 1B rooms with write-heavy append traffic.
```

```quiz
q: A SaaS e-commerce platform has a product catalog where different product types (electronics, clothing, furniture) have completely different attributes. The schema evolves frequently. Best fit?
options:
  - PostgreSQL with JSONB column — relational for core fields, JSONB for flexible attributes
  - Document database (MongoDB) — schema-free documents, one per product, natural for heterogeneous attributes
  - Cassandra — wide-column allows different columns per row
  - DynamoDB — attribute-level flexibility without schema definition
answer: 1
explain: Document databases (MongoDB, Firestore) are the natural fit for heterogeneous schemas — each product is a JSON document that can have entirely different fields. This is their primary use case. PostgreSQL with JSONB is a valid second choice if you need SQL queries, but indexing arbitrary JSONB paths is less efficient.
```

```quiz
q: "You need to store user session data: session_id, user_id, and a small JSON blob. Sessions must expire automatically after 30 minutes of inactivity. Best fit?"
options:
  - PostgreSQL — a sessions table with a cron job to delete expired rows
  - DynamoDB — TTL attribute automatically deletes expired items
  - Redis — in-memory KV store with native TTL/EXPIRE per key, purpose-built for this
  - MongoDB — document per session with a TTL index on lastActivity
answer: 2
explain: "Redis is purpose-built for session storage: O(1) key lookup by session_id, native EXPIRE/TTL per key (auto-deletes without a background job), sub-millisecond reads, and tiny memory footprint for session blobs. DynamoDB TTL also works but has an eventual deletion delay (up to 48 hours). PostgreSQL requires a cleanup job and adds unnecessary complexity."
```

```quiz
q: "You need full-text search across a product catalog: users type queries like 'red running shoes size 10' and you must rank results by relevance across 50M products. Best fit?"
options:
  - PostgreSQL full-text search — tsvector + GIN index + ts_rank handles this natively
  - Elasticsearch — inverted index, BM25 ranking, purpose-built for full-text search
  - DynamoDB + application-level search — scan and filter in application code
  - Cassandra — ALLOW FILTERING on text columns enables text search
answer: 1
explain: "Elasticsearch (and OpenSearch) are built specifically for full-text search: inverted indexes enable sub-100ms search over billions of documents, BM25 scoring handles relevance ranking, and analyzers handle synonyms/stemming/fuzzy matching. ALLOW FILTERING in Cassandra does full table scans — catastrophic at 50M rows."
```

```quiz
q: A supply chain system spans 5 global regions. Warehouse teams in each region write inventory updates independently and must work even during network outages. Best fit?
options:
  - PostgreSQL with logical replication — standard replication handles multi-region
  - DynamoDB Global Tables — multi-active replication with last-writer-wins
  - Cassandra multi-DC — LOCAL_QUORUM writes per region, tunable conflict resolution
  - MySQL Group Replication — built-in conflict detection across nodes
answer: 2
explain: "Cassandra's multi-datacenter replication is native and battle-tested: LOCAL_QUORUM allows each region to operate independently during a partition, and writes replicate asynchronously across DCs. DynamoDB Global Tables also supports multi-active but uses last-writer-wins only and is AWS-only. PostgreSQL logical replication is single-primary — regional writes require complex application-level conflict resolution."
```

```quiz
q: An analytics dashboard runs complex GROUP BY and window function queries over 2 years of sales data (500 GB). It runs every morning and must return in under 30 seconds. Best fit?
options:
  - PostgreSQL — a well-indexed table with BRIN indexes on date handles analytical queries
  - Cassandra + Spark — partition by date bucket, run OLAP queries offline
  - ClickHouse or Redshift — columnar storage, MPP, purpose-built for OLAP
  - MongoDB — aggregation pipeline can run GROUP BY across collections
answer: 2
explain: "ClickHouse, Redshift, and BigQuery are columnar OLAP databases designed for exactly this: scanning 500 GB with complex aggregations in seconds. Columnar storage means only the queried columns are read from disk (10–100× less I/O than row storage). MPP distributes the scan across nodes. PostgreSQL can handle this but will struggle at 500 GB with complex window functions — it's an OLTP database primarily."
```

```quiz
q: A microservice stores 10M user preference records. Access is always 'get all preferences for userId X'. You need zero database ops overhead, global scale, and sub-10ms reads. Best fit?
options:
  - PostgreSQL — a simple table with primary key on userId, deployed on RDS
  - DynamoDB — partition key on userId, fully managed, single-digit ms guaranteed SLA
  - MongoDB — document per user, userId as _id, managed Atlas cluster
  - Redis Cluster — hash the userId across shards for sub-ms reads
answer: 1
explain: "DynamoDB is ideal when: access pattern is narrow (always by primary key), you need auto-scaling with zero ops, and latency must be single-digit ms globally. The partition key on userId puts all preferences for a user on one shard, GetItem is O(1), and AWS guarantees <10ms p99. Redis Cluster also gives sub-ms reads but is in-memory — storing 10M users' preferences persistently in Redis is expensive."
```
