---
id: sd-storage
title: Storage Deep Dive
slug: /system-design/storage
track: system-design
prerequisites: []
minutes: 5
tags: []
---

# Storage Deep Dive

## SQL

### When to Use SQL
- Structured data with well-defined schema
- Complex queries with joins
- Transactions across multiple tables (ACID)
- Strong consistency requirements (financial, inventory)

### Indexing

```sql
-- B-tree index (default): good for range queries and equality
CREATE INDEX idx_created ON orders (created_at);

-- Composite index: order matters
-- (user_id, created_at) helps: WHERE user_id = X, WHERE user_id = X AND created_at > Y
-- Does NOT help: WHERE created_at > Y (no leading column)
CREATE INDEX idx_user_time ON orders (user_id, created_at);

-- Covering index: includes all columns query needs → no table lookup
CREATE INDEX idx_user_cover ON orders (user_id) INCLUDE (status, amount);
```

**Composite index rule:** a composite index on `(a, b, c)` can accelerate queries filtering on `a`, `(a, b)`, or `(a, b, c)` — but not `b` alone or `c` alone.

### ACID

| Property | What it means |
|----------|--------------|
| **Atomicity** | Transaction is all-or-nothing |
| **Consistency** | DB constraints always satisfied (FK, unique, checks) |
| **Isolation** | Concurrent transactions don't see each other's partial work |
| **Durability** | Committed data survives crashes (WAL/journal) |

### Common SQL Scaling Patterns

1. **Read replicas:** write to primary, read from replicas (async replication → stale reads)
2. **Vertical scaling:** bigger machine — works to a point
3. **Indexing:** low-hanging fruit, cheap
4. **Query optimization:** avoid N+1, avoid SELECT *, use EXPLAIN
5. **Connection pooling:** PgBouncer, ProxySQL — DB connections are expensive
6. **Sharding (last resort):** split data across multiple DBs — complexity multiplies

---

## NoSQL

| Type | Examples | Access Pattern | Avoid When |
|------|----------|---------------|------------|
| Document | MongoDB, Firestore | Fetch a whole entity by ID | Need cross-entity joins |
| Key-Value | Redis, DynamoDB | Simple get/set by key | Range queries or secondary indexes |
| Wide-Column | Cassandra, HBase | Range scans by partition key | Random single-row lookups |
| Graph | Neo4j | Traverse relationships | Data isn't fundamentally graph-shaped |

### Cassandra (Wide-Column)

- Designed for high write throughput and linear horizontal scale
- Data model: partition key → rows sorted by clustering key
- **Design data model around access patterns, not entities** — no JOINs
- Eventual consistency by default; tunable with quorum reads

```
Partition key determines which node stores data
Clustering key determines sort order within partition

Good: user_id as partition key, timestamp as clustering key
      → "get all events for user X ordered by time" is one scan
Bad:  timestamp as partition key → hotspot on the most recent partition
```

---

## Replication

### Leader-Follower (Most Common)

```
Writes → Leader → (async) → Followers ← Reads
```

- **Async replication:** fast writes, followers may lag → stale reads acceptable
- **Sync replication:** consistent reads, write blocked until replica confirms → slower

**Failure scenarios:**
- Leader dies: promote a follower (downtime if no automatic failover)
- Follower lag: reads from follower may return stale data

### Multi-Leader (Multi-Master)

- Multiple leaders each accept writes
- Conflict resolution required (last-write-wins, CRDTs, manual)
- Use when: active-active multi-DC, offline-first (mobile sync)

### Leaderless (Dynamo-style)

```
Any node accepts read/write
Quorum: W + R > N for consistency
        W = 1, R = N for fast writes
        W = N, R = 1 for fast reads
```

---

## Sharding

Distributes data across multiple database nodes.

| Strategy | Distribution | Tradeoffs |
|----------|-------------|-----------|
| **Range** | Key range per shard | Simple; hotspot risk (new users shard) |
| **Hash** | Hash(key) % N | Even distribution; no range queries |
| **Directory** | Lookup table per key | Flexible; lookup service is SPOF |
| **Consistent hashing** | Virtual nodes on hash ring | Low rebalancing cost on add/remove |

**Hotspot problem:** a single key (celebrity user, trending topic) overloads one shard.
- Solution: add random suffix to the key → distribute across N shards → merge results on read

**Cross-shard queries:** `JOIN` across shards requires application-level aggregation. This is why NoSQL schema design co-locates data you read together.

---

## Blob Storage (Object Storage)

For large unstructured files: S3, GCS, Azure Blob.

```
Client → Pre-signed URL ← Your API
       ↓
     S3/GCS  (direct upload, bypasses your servers)
```

- Cheap, massively scalable
- Eventual consistency (reads may not see just-uploaded file immediately in older APIs)
- Pre-signed URLs: generate upload URL server-side, client uploads directly — no proxying through your service

---

## Decision Framework

```
Relational data + ACID + complex queries?
  → PostgreSQL or MySQL

Flexible schema + document access + scale?
  → MongoDB or Firestore

Simple key lookup + extreme throughput?
  → Redis (in-memory) or DynamoDB

Time-series or high-write event streams?
  → Cassandra or ClickHouse

Large binary files?
  → S3 / GCS

Need full-text search?
  → Elasticsearch alongside primary DB
```
