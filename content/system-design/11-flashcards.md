---
id: sd-flashcards
title: System Design Flashcards
slug: /system-design/flashcards
track: system-design
prerequisites: []
minutes: 17
tags: []
---

# System Design Flashcards

> Flash through these before an interview. Each card has a question and a crisp answer. For deep dives, see the referenced topic files.

---

## Scale & Performance

**Q: How do you handle 10× traffic growth?**
A: Add read replicas → add caching layer → horizontally scale stateless services → shard the database. Each step buys you an order of magnitude. Measure before scaling — most bottlenecks are in one layer.

**Q: What is the difference between latency and throughput?**
A: Latency = time for a single request to complete (ms). Throughput = requests per second the system can sustain. You can have high throughput with high latency (batch processing) or low latency with low throughput (single-threaded serial). Optimize for the one your SLA demands.

**Q: What is a hot partition / hot key problem?**
A: When a disproportionate amount of traffic hits one shard or cache key. Causes: celebrity user, viral content, top-of-the-hour cron job. Fixes: add a random suffix to distribute (key → key_0..key_N), replicate the hot key across multiple shards, use write-around caching for the hot item.

**Q: What is back pressure?**
A: A mechanism where a downstream service signals it's overloaded to the upstream, which then slows its send rate. Used in Kafka consumers, gRPC streams, and TCP. Prevents unbounded memory growth in queues.

---

## Availability & Reliability

**Q: What is the difference between availability and reliability?**
A: Availability = % of time the system is operational (uptime). Reliability = probability that a request succeeds without error when the system is up. A system can be available but unreliable (returns wrong data). Both matter; track them separately.

**Q: What is an SLA vs SLO vs SLI?**
A: SLI = the metric (e.g., request latency p99). SLO = the target for that metric (e.g., p99 < 200ms). SLA = the contractual commitment to customers with consequences for missing it. SLOs are internal; SLAs are external. Set SLOs tighter than SLAs so you catch problems before customers do.

**Q: What is a circuit breaker?**
A: A pattern that stops calls to a failing dependency after a threshold of failures, returning a fallback immediately. States: Closed (normal), Open (failing — block calls), Half-Open (test one request to check recovery). Prevents cascading failures and allows the dependency time to recover.

**Q: What is the difference between failover and fallback?**
A: Failover = automatically switching to a redundant system (standby DB, secondary region) when the primary fails. Fallback = returning a degraded but acceptable response when a dependency is unavailable (cached result, empty list, default value). Failover restores full service; fallback gracefully degrades it.

---

## CAP Theorem & Consistency

**Q: Explain CAP theorem in one sentence.**
A: A distributed system can guarantee at most 2 of 3: Consistency (every read sees the latest write), Availability (every request gets a response), Partition Tolerance (system works despite network splits). Since network partitions are unavoidable, real systems choose between CP and AP during a partition.

**Q: When would you choose CP over AP?**
A: When correctness is non-negotiable: payments (can't double-charge), inventory (can't oversell), authentication (can't serve stale tokens). Accept that the system may return errors during a partition rather than stale data.

**Q: When would you choose AP over CP?**
A: When availability matters more than perfect consistency: social feeds (stale posts are OK), DNS lookups (cached entries are fine), shopping carts (a briefly stale total is acceptable). The system stays up and returns possibly stale data during a partition.

**Q: What is eventual consistency?**
A: A model where replicas may diverge temporarily but will converge to the same state given enough time and no new writes. The "eventual" can be milliseconds (async replication) or minutes (geo-replication). Used in DynamoDB default reads, Cassandra, DNS, S3 object metadata.

**Q: What is linearizability?**
A: The strongest consistency model — every operation appears to execute atomically at a single point in time. Once a write completes, all subsequent reads anywhere return that value. Expensive: requires coordination (Paxos/Raft). Used in Zookeeper, etcd, Spanner.

---

## Load Balancing & Proxies

**Q: What is the difference between L4 and L7 load balancing?**
A: L4 (transport layer) balances based on IP/port — fast, protocol-agnostic, can't inspect content. L7 (application layer) balances based on HTTP headers, paths, cookies — enables content-based routing, sticky sessions, A/B testing, SSL termination. Use L7 for HTTP APIs; L4 for raw TCP/UDP.

**Q: What load balancing algorithms exist?**
A: Round robin (simple, default), Least connections (route to server with fewest active connections, good for variable-length requests), IP hash (sticky sessions — same client always to same server), Weighted (some servers get more), Random. Least connections is best for most API scenarios.

**Q: What is a reverse proxy vs a forward proxy?**
A: Forward proxy: sits in front of clients, hides client identity from servers (used for filtering outbound traffic). Reverse proxy: sits in front of servers, hides server identity from clients (Nginx, HAProxy). Reverse proxies provide SSL termination, caching, rate limiting, and load balancing.

---

## Caching

**Q: What are the caching strategies?**
A: **Cache-aside** (lazy load): app checks cache, miss → load from DB, populate cache. Most common. **Write-through**: write to cache + DB simultaneously. **Write-behind** (write-back): write to cache, async flush to DB. **Read-through**: cache fetches from DB on miss automatically. Cache-aside gives most control.

**Q: How do you handle cache invalidation?**
A: TTL-based expiry (simple, stale data possible), event-driven invalidation (write to DB → publish event → cache subscriber deletes key), versioned keys (append a version to the key — old entries naturally expire). Cache invalidation is hard — prefer TTL + stale-while-revalidate for most cases.

**Q: What is a cache stampede (thundering herd)?**
A: When a popular cache key expires and many concurrent requests all miss and hit the DB simultaneously. Fix: mutex lock (only one request rebuilds, others wait), probabilistic early expiry (randomly expire early to rebuild before the stampede), background refresh.

**Q: What is cache penetration?**
A: When requests for non-existent keys bypass the cache (every miss → DB hit). Fix: cache negative results (store null with short TTL), Bloom filter at the cache layer to reject clearly invalid keys.

---

## CDN

**Q: What is a CDN and when do you use one?**
A: A Content Delivery Network caches static content (images, JS, CSS, video segments) at edge PoPs (Points of Presence) close to users. Use when: serving static assets globally, distributing large files (video), reducing origin load, improving latency for geographically distributed users.

**Q: What is the difference between push CDN and pull CDN?**
A: Push CDN: you proactively upload content to the CDN (need to manage uploads and invalidation). Pull CDN: CDN fetches from origin on first miss and caches it (simpler, some cache-miss latency). Pull CDN for general web content; push CDN for large scheduled uploads (video, software releases).

---

## Databases

**Q: What is an index and what are the tradeoffs?**
A: An index is a data structure (B-tree, hash, etc.) that speeds up reads at the cost of slower writes and additional storage. Every index you add makes INSERTs/UPDATEs slower (must maintain the index). Rule: index columns used in WHERE, JOIN, ORDER BY. Don't index low-cardinality columns (e.g., boolean).

**Q: What is the difference between a primary key and a foreign key?**
A: Primary key: unique identifier for a row in a table. Foreign key: a column in one table that references the primary key of another, enforcing referential integrity. FK constraints prevent orphan rows but add write overhead — sometimes dropped in high-write systems and enforced at the application layer.

**Q: What is ACID?**
A: **Atomicity**: all operations in a transaction succeed or all roll back. **Consistency**: a transaction brings the DB from one valid state to another. **Isolation**: concurrent transactions don't interfere (read phenomena: dirty read, non-repeatable read, phantom read). **Durability**: committed transactions survive crashes (WAL / fsync).

**Q: What is BASE?**
A: **B**asically **A**vailable, **S**oft-state, **E**ventually consistent. The alternative to ACID for NoSQL systems. Prioritizes availability and partition tolerance; accepts temporary inconsistency. The system will converge to a consistent state eventually.

---

## Replication & Quorum

**Q: What is leader-follower replication?**
A: One primary node accepts writes; followers replicate from the primary and serve reads. Synchronous replication (follower confirms before primary acks) = no data loss, higher latency. Asynchronous = lower latency, risk of data loss if primary crashes before follower syncs.

**Q: What is a quorum in distributed systems?**
A: A quorum is the minimum number of nodes that must agree for an operation to succeed. For N replicas: write quorum W + read quorum R > N guarantees you read the latest write. Example: N=3, W=2, R=2 — a quorum write to 2 nodes, quorum read from 2 nodes → at least 1 overlaps.

**Q: What is Raft consensus?**
A: A consensus algorithm used in distributed systems (etcd, CockroachDB). One leader elected; all writes go through the leader. Leader replicates log entries to followers; a majority acknowledgment commits the entry. If leader fails, a new election selects a new leader. Simpler than Paxos to understand and implement.

---

## Sharding

**Q: What is horizontal vs vertical sharding?**
A: Vertical sharding = splitting a table by columns (move some columns to a separate DB). Horizontal sharding (partitioning) = splitting rows across multiple DBs by a shard key. Horizontal is what most people mean by "sharding" and is what solves write-scale problems.

**Q: What are the shard key selection criteria?**
A: High cardinality (many possible values), even distribution (avoid hot shards), aligned with query patterns (most queries use the shard key), stable over time (changing shard keys = resharding pain). Poor choices: timestamp (creates hot shard for recent writes), status/enum (low cardinality).

**Q: What is consistent hashing?**
A: A technique to distribute keys across nodes using a hash ring. Nodes occupy positions on the ring; a key is assigned to the nearest node clockwise. When a node is added/removed, only its neighbors are affected — minimizes data movement vs modular hashing (which would rebalance everything).

---

## Messaging & Event Streaming

**Q: When do you use a message queue vs an event log?**
A: Message queue (SQS, RabbitMQ): messages are consumed once and deleted. Use for task distribution, work queues, async job processing. Event log (Kafka): messages are retained and can be replayed; multiple consumer groups each read independently. Use for event sourcing, CDC, fan-out to multiple downstream systems.

**Q: What is Kafka's design that makes it fast?**
A: Sequential disk writes (append-only log — faster than random I/O), zero-copy sends (sendfile syscall bypasses user space), batching (producer + consumer batching reduces overhead), partitioned for parallelism. Kafka sustains millions of writes/sec by leaning into sequential I/O.

**Q: What is at-least-once vs exactly-once delivery?**
A: At-least-once: message will be delivered ≥1 times; consumer may receive duplicates (ACK lost and retried). Exactly-once: message delivered exactly once — requires idempotency at the consumer (safe to process twice) or distributed transaction (expensive). In practice, build idempotent consumers and use at-least-once.

---

## Distributed Transactions

**Q: What is the two-phase commit (2PC) protocol?**
A: Phase 1 (Prepare): coordinator asks all participants if they can commit. Phase 2 (Commit/Abort): if all say yes, coordinator sends commit; any no → abort. Participants hold locks during 2PC. Problem: blocking — if coordinator crashes after Phase 1, participants are stuck holding locks indefinitely.

**Q: What is the Saga pattern?**
A: A sequence of local transactions, each publishing an event that triggers the next. If a step fails, compensating transactions undo prior steps. Two variants: choreography (services react to events) and orchestration (a saga orchestrator drives the sequence). Used in microservices where 2PC is impractical.

**Q: What is an idempotency key?**
A: A client-generated UUID included in a request header. The server checks if the key has been seen before; if yes, returns the cached result without re-executing. Enables safe retries — the client can retry after a network failure without fear of double-charging or double-creating.

---

## APIs

**Q: What is the difference between REST, GraphQL, and gRPC?**
A: **REST**: resource-centric, HTTP verbs, easy to cache, stateless, ubiquitous. **GraphQL**: query language for APIs — client specifies exactly what data it needs, reducing over/under-fetching; single endpoint. **gRPC**: binary protocol (Protobuf), bidirectional streaming, strongly typed contract, 2-10× more efficient than REST; great for internal service-to-service.

**Q: What is API versioning and why does it matter?**
A: Changing an API can break clients. Versioning strategies: URL path (/v1/, /v2/), header (Accept: application/vnd.api+json;version=2), query param (?version=2). URL versioning is most explicit and easiest to route at the LB. Always maintain backward compatibility within a version; breaking changes get a new version.

**Q: What is an idempotent HTTP method?**
A: A method where calling it N times has the same effect as calling it once. GET, PUT, DELETE, HEAD, OPTIONS are idempotent. POST is not (calling POST /orders twice creates two orders). Use PUT for full resource replacement, PATCH for partial update. Build POST handlers with idempotency keys for safe retries.

---

## Real-Time Delivery

**Q: What is the difference between WebSocket, SSE, and long polling?**
A: **Long polling**: client holds request open until server has data, then client immediately re-polls. Simple but high overhead. **SSE** (Server-Sent Events): server pushes one-way stream over HTTP. Easy, works through proxies, no reconnect needed. **WebSocket**: full-duplex over a single TCP connection — both sides can push. Use WebSocket for chat/gaming; SSE for notifications/feeds; long polling as fallback.

**Q: How do you scale WebSocket connections?**
A: WebSocket servers are stateful (each server holds connection objects). Horizontal scaling: use sticky sessions (same client → same server via LB hash) + a pub/sub backplane (Redis Pub/Sub, Kafka) so servers can relay messages to connections on other servers.

---

## Rate Limiting

**Q: What is the token bucket algorithm?**
A: Tokens accumulate at a fixed rate up to a max bucket size. Each request consumes a token. If bucket is empty, request is rejected. Burst-tolerant: allows short bursts up to bucket size. Implemented with a Redis hash storing {tokens, lastRefill}, updated atomically via Lua script.

**Q: What is the sliding window counter algorithm?**
A: A hybrid of two fixed-window counters: current window count + (remaining ratio of previous window × previous window count). More accurate than fixed window (no boundary burst problem) with less memory than sliding window log. Best all-around choice for distributed rate limiting.

---

## Coordination Services

**Q: What is Zookeeper / etcd used for?**
A: Distributed coordination: leader election (who is the primary DB?), service discovery (register/discover service instances), distributed locks, configuration management. They are strongly consistent CP systems. Zookeeper uses ZAB protocol; etcd uses Raft. Use etcd for new systems (simpler, Kubernetes-native).

**Q: What is a distributed lock and when is it dangerous?**
A: A lock held by one node at a time across a distributed system, implemented via a CP store (etcd) or Redis (Redlock). Dangerous when: lock holder pauses (GC pause, network partition) while still holding the lock — another holder acquires it. Use fencing tokens (monotonically increasing number) to detect and reject stale lock holders.

---

## Durability

**Q: What is a Write-Ahead Log (WAL)?**
A: A log where every change is written before it's applied to the data files. On crash, the DB replays the WAL to recover. Guarantees durability (D in ACID) — a committed transaction is on disk even if the process crashes immediately after. Used in PostgreSQL, SQLite, RocksDB.

**Q: What is the difference between fsync and fdatasync?**
A: `fsync` flushes data + metadata to disk. `fdatasync` flushes data only (skips metadata like access times) — faster. DBs use `fdatasync` on the WAL file for performance. Disabling fsync entirely (some configs) is dangerous — data can be lost on power failure.

---

## Landmark Systems

**Q: How does Google Spanner achieve global ACID transactions?**
A: TrueTime API (GPS + atomic clocks) assigns globally ordered timestamps with bounded uncertainty. Transactions wait out the uncertainty interval before committing, ensuring no two transactions are assigned the same timestamp. Paxos-based replication per shard. External consistency: if T1 commits before T2 starts (in wall-clock time), T2 sees T1's writes.

**Q: How does Kafka guarantee ordering?**
A: Ordering is guaranteed within a partition, not across partitions. Messages with the same key are always routed to the same partition (consistent hashing on key). For strict global ordering, use a single partition (sacrifices parallelism). Most systems order per entity (partition by userId, orderId).

**Q: How does Redis achieve high throughput despite being single-threaded?**
A: Single-threaded event loop eliminates lock contention. All operations are in-memory (sub-microsecond). I/O is multiplexed via epoll (many client connections, one thread). Redis 6+ added I/O threading for network, keeping command execution single-threaded. Result: 100K+ ops/sec on a single core.

---

## Design Problem Shapes

**Q: "Design a system that handles millions of events per second."**
A: Kafka for ingest → stateless stream processors (Flink/Spark Streaming) → aggregated results to a data store (Cassandra, ClickHouse) → serve aggregates from a cache.

**Q: "Design a system with a global leaderboard."**
A: Redis Sorted Sets (ZADD score member, ZREVRANK for rank) — O(log N) for all operations. For global multi-region: shard by game/tournament, merge scores async, tolerate eventual consistency for ranking.

**Q: "Design a system that needs strong consistency across services."**
A: Avoid if possible (huge complexity). If unavoidable: Saga with compensating transactions, or 2PC with a coordinator, or use a single DB with serializable transactions and don't split across services.

**Q: "Design a notification system."**
A: Producer writes to Kafka. Fan-out consumer reads per user's notification preferences. Push adapter handles APNs (iOS), FCM (Android), email (SendGrid), SMS (Twilio). Store notifications in DB for in-app display. User preferences DB determines channels. Idempotency key prevents duplicate sends.

---

## Numbers Worth Memorizing

| Metric | Value |
|---|---|
| L1 cache | ~1 ns |
| Main memory | ~100 ns |
| SSD random read | ~100 µs |
| HDD seek | ~10 ms |
| Cross-continental RTT | ~150 ms |
| PostgreSQL single query | 1–10 ms |
| Redis GET/SET | < 1 ms |
| Kafka write p99 | ~5 ms |
| 1 day in seconds | ~86,400 (use 10^5) |
| 1 year in seconds | ~30 million |
| 100M req/day | ≈ 1,000 req/s |
| 1 GB in bytes | 10^9 |

---

## The Interview Itself

**Q: What should I do in the first 5 minutes of a system design interview?**
A: Clarify requirements. Ask: scale (users, QPS, data volume), read/write ratio, consistency requirements, latency SLA, global vs single-region, out-of-scope items. State your assumptions out loud. Don't start drawing until you know what you're building.

**Q: What's the most common system design mistake?**
A: Starting with a solution before understanding the problem. Second: going too deep on one part while ignoring others. Use the 7-step framework to stay balanced across all dimensions.

**Q: How do you handle "I don't know" in a system design interview?**
A: Acknowledge the gap honestly, reason from first principles ("I haven't used X, but based on what I know about Y, I'd expect it to..."), and ask if they'd like you to continue anyway or switch approaches. Interviewers care more about structured thinking than memorized trivia.

**Q: What does a strong system design answer look like?**
A: Explicit requirements clarification → back-of-the-envelope math → clean API → data model → high-level diagram → 2–3 deep dives on the hardest parts → trade-off summary with justifications. Talks about trade-offs, not just "here's the solution."
