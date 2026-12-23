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

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: A PostgreSQL database handles 10K reads/sec and 200 writes/sec. CPU on the primary is at 85%. Adding more read replicas would help, but only temporarily. What's the root cause and long-term fix?
options:
  - The primary is overwhelmed by both reads and writes — add read replicas to offload reads
  - Likely CPU-bound on complex queries — analyze slow query log, add indexes, optimize queries before scaling hardware
  - The write volume is too high for a single-primary setup — shard the database
  - The database needs more memory — increase RAM to allow a larger buffer pool
answer: 1
explain: "Before adding hardware, always analyze: 10K reads/sec + 200 writes/sec with 85% CPU suggests queries are inefficient (missing indexes, N+1 queries, or cartesian joins). Read replicas help offload reads but won't fix slow queries — they'll be just as slow on replicas. The right sequence: (1) run EXPLAIN ANALYZE on slow queries, (2) add missing indexes, (3) fix query patterns, (4) if still CPU-bound after optimization, then add read replicas."
```

```quiz
q: An API service has a database bottleneck. Write QPS is 20,000/sec — far too high for a single primary to handle. What's the right scaling approach?
options:
  - Add read replicas — replicas can share the write load
  - Vertical scaling — upgrade to a bigger database server with more cores
  - Horizontal sharding — partition data across multiple database primaries by a shard key
  - Add a caching layer — reduce reads to the database, reducing write contention
answer: 2
explain: "At 20K writes/sec, the write path is the bottleneck — read replicas only offload reads and don't help with writes (all writes still go to the primary). Vertical scaling buys headroom but has a ceiling (single-node limits). Caching reduces reads but doesn't help write throughput. Horizontal sharding splits write load across multiple primaries: each primary handles a fraction of the total write QPS. This is the standard solution once writes outgrow a single node."
```

```quiz
q: A stateless API service runs on 10 servers behind a load balancer. During peak hours, all 10 CPUs hit 95%. How should you approach this?
options:
  - Add more servers behind the load balancer — stateless services scale horizontally trivially
  - Optimize the code to reduce CPU usage per request before adding servers
  - Add a caching layer to reduce the number of requests hitting the service
  - Cache first, then optimize, then scale horizontally if still needed
answer: 3
explain: "In practice, the right answer depends on cost and urgency. For an emergency, add servers (option A) is fastest — stateless services scale horizontally trivially. For long-term efficiency: first add caching to reduce request volume (option C), then profile and optimize hot paths (option B), then if still needed, add servers. Option D captures the full sequence correctly. In a system design interview, acknowledge that horizontal scaling is straightforward for stateless services, but always check if caching or optimization can reduce the problem first."
```

```quiz
q: You chose userId as your shard key for a social network. After deploying, 70% of all traffic goes to one shard — the shard containing an influencer with 100M followers. How do you fix this?
options:
  - The shard key has low cardinality — switch to a UUID-based shard key with higher cardinality
  - Celebrity/hot shard problem — celebrities need special treatment (dedicated shard, fan-out on read)
  - The consistent hashing ring is misconfigured — rebalance the token ring
  - userId is a poor shard key — use a hash of userId to distribute evenly
answer: 1
explain: "UserId is actually a fine shard key (high cardinality, stable), but it can't help when one user's data is 10,000× more active than others. The issue is 'data hotness' not 'key distribution.' Fix: treat celebrities differently at the application layer — shard their fan data separately, use fan-out on read (don't precompute their feed for 100M followers), replicate their popular content across all shards. Hashing userIds (option D) distributes users evenly but doesn't solve the fact that celebrity A generates 1,000× more queries than a typical user."
```

```quiz
q: A news site experiences a 100× traffic spike every morning at 9am from the daily newsletter. 23 hours a day, 10 servers are enough. During the spike, 500 would be needed. Most cost-efficient solution?
options:
  - Always provision 500 servers — availability is non-negotiable
  - Use auto-scaling with pre-scheduled scale-out triggered at 8:50am, scale-in at 9:30am
  - Add a caching layer to absorb the newsletter traffic without adding servers
  - Stagger the newsletter to send to 10% of users every 6 minutes to smooth the load
answer: 1
explain: Pre-scheduled auto-scaling is ideal for predictable, known traffic patterns. Configure the auto-scaling group to scale out to 500 servers at 8:50am (10 min before the spike) and scale back to 10 at 9:30am. This costs ~40 minutes of 500-server capacity instead of 24 hours × 500 servers. Option C (caching) is a great complementary measure — if newsletter-linked articles are cached, you need far fewer servers even at peak.
```

```quiz
q: A REST endpoint GET /users/{id}/activity-feed runs 15 database queries internally (800ms). Users refresh this feed every 30 seconds. How should this be optimized?
options:
  - Add database indexes to speed up the 15 queries
  - Pre-compute the activity feed asynchronously and cache the result; serve from cache with 30s TTL
  - Rewrite the 15 queries as a single complex JOIN to reduce round trips
  - Scale out the database with more read replicas to handle the query load
answer: 1
explain: Pre-computation + caching is the right answer for fan-out read endpoints. The activity feed is refreshed every 30s but the content changes infrequently — compute it once on write (when new activity is added), cache the serialized result, and serve it in <10ms without touching the DB. This decouples read latency from query complexity entirely. Adding indexes helps but won't get 15 queries under 100ms reliably. Read replicas add capacity but don't address the per-request 15-query overhead.
```

```quiz
q: A system writes time-series logs at 500K events/sec. Data is never updated, only appended. After 90 days, it's never queried. Best storage architecture?
options:
  - PostgreSQL with table partitioning by day — BRIN index for time range queries, drop old partitions
  - Cassandra with TTL column — append-only LSM tree writes, automatic expiry after 90 days
  - S3 with time-partitioned prefixes + Athena for queries — object storage at $0.023/GB
  - Elasticsearch with ILM — auto-rollover and delete old indexes
answer: 1
explain: "Cassandra is designed for exactly this: LSM-tree write path sustains 500K appends/sec across a cluster, TTL auto-expires data after 90 days (no manual cleanup), and partition-key-based reads are fast for time-range queries. S3+Athena (option C) is cheapest for cold data but has higher query latency (minutes). PostgreSQL can work but sustaining 500K writes/sec requires significant sharding. Cassandra is the standard answer for high-volume append-only time-series with TTL."
```

```quiz
q: "A UUID shard key distributes a user database evenly across 10 shards. You need a report: 'List all users who signed up between Jan 1 and Jan 31.' How is this query affected?"
options:
  - Runs efficiently — the UUID includes a time component so DB can route to the right shard
  - Requires a scatter-gather — it must fan out to all 10 shards and merge results
  - The query fails — sharded databases don't support range queries across shard keys
  - Runs on the shard primary — shards replicate all data to a master that handles cross-shard queries
answer: 1
explain: "Scatter-gather: when a query's filter column is not the shard key, the query must run on all shards in parallel and merge results in the application or query coordinator. Users who signed up Jan 1–31 are distributed randomly across all 10 shards (UUID shard key has no time component). This is an inherent trade-off of sharding: queries by shard key are fast (single shard); cross-shard queries are slow and expensive. Mitigate by maintaining a secondary index in an analytics DB (Redshift, BigQuery) for reporting queries."
```
