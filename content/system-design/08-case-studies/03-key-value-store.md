---
id: sd-case-studies-key-value-store
title: Key-Value Store
slug: /system-design/case-studies/key-value-store
track: system-design
prerequisites: []
minutes: 15
tags: []
---

# Key-Value Store

> **Interview Prompt:** "Design a distributed key-value store like DynamoDB, Cassandra, or Redis."

---

## Requirements

### Functional Requirements
- `put(key, value)` — write a key-value pair
- `get(key)` → value — read by key
- `delete(key)` — remove a key
- Keys and values are arbitrary byte arrays (up to 10 KB each)
- Support TTL (optional expiration per key)
- Strong consistency for reads-after-writes (or define consistency level)

### Non-Functional Requirements
- **Scale:** store 100 TB of data; 1M writes/sec, 10M reads/sec
- **Latency:** reads < 1ms (p99), writes < 10ms (p99)
- **Availability:** 99.99% — always writable even during node failures (AP system)
- **Durability:** no data loss; replicated across 3 nodes minimum
- **Partitioning:** horizontally scalable; no single node handles full dataset

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Data size | 100 TB | 100 TB |
| Avg key-value size | 1 KB | |
| Total entries | 100 TB / 1 KB | 100 billion entries |
| Writes/sec | 1M | 1M |
| Reads/sec | 10M | 10M |
| Nodes needed (1 TB/node) | 100 TB / 1 TB | 100 nodes |
| Replication factor 3 | 100 × 3 | 300 nodes total |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    C(["<b>Client</b><br/><small>get(key), put(key, val), delete(key)<br/>Specifies consistency level per request<br/>(ONE / QUORUM / ALL)</small>"]) --> LB["<b>Load Balancer</b><br/><small>Routes to any Coordinator node<br/>No affinity required (stateless)<br/>Health checks every 5s</small>"]
    LB --> CO["<b>Coordinator Node</b><br/><small>Hashes key → 64-bit ring position<br/>Finds N=3 replica nodes (clockwise)<br/>Runs read repair on quorum divergence<br/>Hinted handoff when replica is down</small>"]
    CO --> HR{"<b>Consistent Hash Ring</b><br/><small>2^64 position space<br/>150 vNodes per physical node<br/>Node add/remove: only 1/N keys move<br/>vNodes balance heterogeneous hardware</small>"}
    HR -->|N=3 replicas| NA[("<b>Node A</b><br/><small>Owns key range A<br/>1 TB capacity per node<br/>Leaderless: all nodes accept writes</small>")]
    HR -->|N=3 replicas| NB[("<b>Node B</b><br/><small>Owns key range B<br/>Replica of overlapping ring segments<br/>W=2 quorum write required</small>")]
    HR -->|N=3 replicas| NC[("<b>Node C</b><br/><small>Owns key range C<br/>R=2 quorum read required<br/>W+R &gt; N guarantees overlap</small>")]
    HR --> ND[("<b>Node D</b>")]
    HR --> NE[("<b>Node E</b>")]
    HR --> NF[("<b>Node F</b>")]
    NA --> MT["<b>MemTable</b><br/><small>In-memory sorted map (Red-Black tree)<br/>Accepts all writes (~microseconds)<br/>Flushes to SSTable at ~64 MB threshold<br/>Lost on crash → WAL replays it</small>"]
    MT -->|WAL first for durability| WAL["<b>Write-Ahead Log (WAL)</b><br/><small>Sequential disk append (fast!)<br/>Written BEFORE MemTable update<br/>Replayed on crash recovery<br/>Rotated after each SSTable flush</small>"]
    MT -->|flush ~64MB| SST["<b>SSTables</b><br/><small>Sorted String Tables on disk<br/>Immutable after write (append-only)<br/>Binary search O(log N) per file<br/>Each file has its own Bloom filter</small>"]
    SST -->|background compaction| MERGED["<b>Merged SSTables (LSM Tree)</b><br/><small>Tiered or leveled compaction strategy<br/>Merges overlapping SSTables<br/>Removes tombstones (deleted keys)<br/>Reclaims disk space over time</small>"]
    SST -.->|Bloom Filter\nskip 99% disk reads| BF["<b>Bloom Filter</b><br/><small>~10 bits/key → 1% false positive rate<br/>100B keys × 10 bits = ~125 GB cluster-wide<br/>NO means definitely not in SSTable<br/>YES means probably yes → check disk</small>"]
    style C fill:#dbeafe,stroke:#3b82f6
    style LB fill:#e0e7ff,stroke:#6366f1
    style CO fill:#e0e7ff,stroke:#6366f1
    style HR fill:#f3e8ff,stroke:#9333ea
    style NA fill:#dcfce7,stroke:#22c55e
    style NB fill:#dcfce7,stroke:#22c55e
    style NC fill:#dcfce7,stroke:#22c55e
    style ND fill:#dcfce7,stroke:#22c55e
    style NE fill:#dcfce7,stroke:#22c55e
    style NF fill:#dcfce7,stroke:#22c55e
    style MT fill:#fef9c3,stroke:#eab308
    style WAL fill:#fee2e2,stroke:#ef4444
    style SST fill:#f3e8ff,stroke:#9333ea
    style MERGED fill:#f3e8ff,stroke:#9333ea
    style BF fill:#fef9c3,stroke:#eab308
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Partitioning | Consistent hashing (150 virtual nodes/physical) | Range partitioning | Hash distributes load evenly; vNodes balance load without full reshuffling on node change |
| Storage engine | LSM Tree (MemTable → WAL → SSTable) | B-Tree | LSM: sequential writes, great for write-heavy; B-Tree better for read-heavy workloads |
| Replication | Leaderless Dynamo-style (any node accepts writes) | Leader-based (single primary) | Leaderless: always writable during partial failures; leader: simpler consistency |
| Conflict resolution | LWW (last write wins by timestamp) | Vector clocks | LWW: simple; vector clocks: causally correct but require complex client handling |
| Consistency level | Quorum (W=2, R=2 out of N=3) | Strong (W=N, R=N) | Quorum: available during single-node failure; strong: blocks if any replica is down |

### Numbers to Remember

- **100 nodes** minimum for 100 TB at 1 TB/node; **×3 replication factor** = 300 physical nodes
- **N=3, W=2, R=2** — W+R>N guarantees reading at least one node with the latest write
- **150 virtual nodes** per physical node — balances load, reduces data movement on failure
- **~10 bits/key** Bloom filter memory for 1% false positive rate; 100B keys = ~125 GB across cluster
- **Gossip propagates in O(log N) rounds** — 100-node cluster informed in ~7 rounds
- **~64 MB MemTable threshold** before flush to SSTable

### Interview Talking Points

1. **"How do you partition data across nodes?"**
   → Consistent hashing with 150 virtual nodes per physical node. When a node is added/removed, only 1/N of keys move — no full reshuffle. Each key hashes to a 2^64 ring; assigned to the nearest node clockwise.

2. **"What's your storage engine and why?"**
   → LSM Tree: writes go WAL (durability) → MemTable (in-memory sorted map) → SSTable (disk, immutable sorted file). Sequential writes are fast. Background compaction merges SSTables and removes tombstones. For read-heavy workloads, B-Tree is a better choice.

3. **"How do you handle a node failure?"**
   → Hinted handoff: if a replica is down, a neighboring node stores the data with a "hint" to deliver when it recovers. Read repair: on quorum read, the coordinator reconciles divergent replicas — the stale one gets updated.

4. **"How does the Bloom filter help?"**
   → Each SSTable has a Bloom filter. Before a disk read, ask "is key K in this SSTable?" — 99% of negative answers caught in memory, avoiding expensive disk I/O entirely.

5. **"Strong vs eventual consistency — which do you pick?"**
   → Configurable per request: W=1,R=1 (fastest, may read stale), W=N/2+1,R=N/2+1 (quorum, balanced), W=N,R=N (strong, may block). Default quorum. Caller chooses via consistency level parameter.

### API Design

```
Client-facing API (binary protocol over TCP — not HTTP; sub-ms latency requirement):

put(key: bytes, value: bytes, ttl?: int) → OK | ERROR
  → WAL append → MemTable write → replicate to W nodes → return OK when W ACK

get(key: bytes) → value: bytes | NOT_FOUND | ERROR
  → Check MemTable → Bloom filter → SSTable
  → Reads from R replicas; LWW reconcile (highest timestamp wins)

delete(key: bytes) → OK | ERROR
  → Write a tombstone (key + delete marker) to WAL + MemTable
  → Actual data removed at compaction time

get_with_meta(key: bytes) → { value, version, ttl_remaining, replica_lag_ms }
  → Useful for debugging staleness across replicas

Admin HTTP API:
  GET  /v1/cluster/nodes         → membership, ring positions, health status
  GET  /v1/node/{id}/stats       → MemTable size, SSTable count, compaction lag
  POST /v1/node/{id}/compact     → trigger manual compaction on demand
  GET  /v1/node/{id}/bloomstats  → false positive rate, bits per key
```

### Failure Scenarios

```
Node DOWN (1 of 100 nodes)
  → Writes: hinted handoff (neighboring node stores data with delivery hint for downed node)
  → Reads: quorum reads from remaining replicas still succeed (R=2, N=3 intact)
  → Recovery: failed node replays received hints; anti-entropy syncs diverged data
  → Client: transparent — no error returned (quorum still met)

Network Partition (20 of 100 nodes isolated)
  → AP system: isolated partition continues accepting reads/writes (sacrifice consistency)
  → When partition heals: gossip detects divergence → anti-entropy Merkle tree sync → LWW resolves conflicts
  → Users may read stale data during partition; this is the documented tradeoff

Hot Key (10% of traffic hits 1 key)
  → Symptoms: one coordinator node at 100% CPU while others idle
  → Solution A: local read cache on coordinator (LRU, 1-sec TTL)
  → Solution B: scatter-gather — replicate hot key to 10 nodes; round-robin reads
  → Detect: access counter per key; alert if single key > 10% of total traffic

Compaction Flood (all SSTables need compaction simultaneously)
  → Read latency spikes (more SSTables to scan per read)
  → Solution: rate-limit compaction I/O; stagger compaction across nodes via config
  → Bloom filters help — most SSTables skipped before disk I/O
```

### Scaling Strategy

```
PHASE 1: 10 TB data, 10K reads/sec, 1K writes/sec
  → 10 nodes, RF=3
  → Single-region deployment

PHASE 2: 100 TB, 10M reads/sec, 1M writes/sec (target scale)
  → 100 nodes, 300 total (RF=3)
  → Tiered compaction for read-heavy keys; leveled for write-heavy
  → Bloom filter: tune false positive rate per tier (hot keys: 0.01%, cold: 1%)

PHASE 3: 1 PB, Global multi-DC
  → Multi-DC deployment; Cassandra-style local quorum per DC (avoid cross-DC latency on writes)
  → Cross-DC replication: async (eventual); single-DC quorum for latency SLO
  → Regional coordinator nodes route to nearest DC; global consistency only for critical paths
```

### Flow Summary

```mermaid
flowchart LR
    subgraph WRITE["WRITE path (W=2 out of N=3)"]
        C1([Client]) --> CO1["Coordinator"]
        CO1 -->|parallel N=3| R1[("Replica 1")]
        CO1 -->|parallel N=3| R2[("Replica 2")]
        CO1 -->|parallel N=3| R3[("Replica 3")]
        R1 --> WAL1["WAL append
durable on crash"]
        WAL1 --> MEM1["MemTable write
fast in-memory"]
        CO1 -->|W=2 ACKs received| OK1(["OK to Client"])
    end
    subgraph READ["READ path (R=2 out of N=3)"]
        C2([Client]) --> CO2["Coordinator"]
        CO2 -->|parallel R=2| RA[("Replica A")]
        CO2 -->|parallel R=2| RB[("Replica B")]
        RA --> LWW{"LWW Reconcile
highest timestamp wins"}
        RB --> LWW
        LWW -.->|read repair stale replica| RB
        LWW --> RET(["Return value to Client"])
    end
    style C1 fill:#dbeafe,stroke:#3b82f6
    style C2 fill:#dbeafe,stroke:#3b82f6
    style CO1 fill:#e0e7ff,stroke:#6366f1
    style CO2 fill:#e0e7ff,stroke:#6366f1
    style R1 fill:#dcfce7,stroke:#22c55e
    style R2 fill:#dcfce7,stroke:#22c55e
    style R3 fill:#dcfce7,stroke:#22c55e
    style RA fill:#dcfce7,stroke:#22c55e
    style RB fill:#dcfce7,stroke:#22c55e
    style WAL1 fill:#fee2e2,stroke:#ef4444
    style MEM1 fill:#fef9c3,stroke:#eab308
    style LWW fill:#f3e8ff,stroke:#9333ea
```

---

## Deep Dives

The challenge: distribute 100 billion keys across 100+ nodes without full reshuffling when nodes are added/removed.

**Consistent Hash Ring:**
```
Ring of values: 0 to 2^64

Nodes are placed at multiple positions (virtual nodes):
  Node A: positions 0, 25, 50, 75 (% 100)
  Node B: positions 10, 35, 60, 85
  Node C: positions 20, 45, 70, 90

Key assignment: hash(key) → find nearest node clockwise
  hash("user:123") = 42 → Node B (position 45)
  hash("order:456") = 72 → Node C (position 75)... wait, 73 → Node A (position 75)

Replication: key is replicated to next N-1 nodes clockwise
  N=3: "user:123" → Node B (45), Node C (70), Node A (75)
```

**Virtual nodes:** Each physical node occupies 150 virtual positions on the ring. This:
- Balances load more evenly (without vNodes, uneven spacing causes hotspots)
- Reduces data movement when a node fails (only neighbors take over)
- Allows heterogeneous hardware (larger nodes get more vNodes)

**Adding a node:** Only keys between the new node's position and its predecessor move. No full reshuffle.

---

### 2. Storage Engine — LSM Tree

LSM (Log-Structured Merge) is designed for write-heavy workloads. Used by Cassandra, RocksDB, LevelDB.

```
Write path:
  1. Append to WAL (write-ahead log) → durability on crash
  2. Write to MemTable (in-memory sorted map)
  3. When MemTable reaches threshold (~64 MB), flush to SSTable (disk)
  4. Background compaction merges SSTables to remove tombstones, deduplicate

Read path:
  1. Check MemTable (most recent writes)
  2. Check Bloom filter (probabilistic: "is key in this SSTable?")
  3. Binary search in SSTable files (sorted, so O(log n) per file)
  4. Return most recent version across all SSTables
```

**SSTable format:**
```
[data blocks sorted by key] [index block] [bloom filter] [footer]
```

**Compaction strategies:**
- **Size-tiered:** compact when N SSTables of similar size exist → good for write-heavy
- **Leveled:** compact into N levels with size limits → good for read-heavy (fewer SSTables to check)

**Bloom filter advantage:** 1% false positive rate lets us skip 99% of SSTable lookups for missing keys. Each SSTable has its own Bloom filter. Memory cost: ~10 bits per key → 100B keys × 10 bits = ~125 GB (spread across all nodes).

---

### 3. Replication & Consistency

**Leaderless replication (Dynamo-style):**
- Any node can accept reads and writes (no designated leader)
- Write to N=3 replicas; return success when W=2 acknowledge (quorum write)
- Read from R=2 replicas; return most recent version (quorum read)
- `W + R > N` guarantees reading at least one node with the latest write

**Consistency levels:**
| Level | W | R | Tradeoff |
|---|---|---|---|
| Strong | N | N | Latency spike; blocks if any node down |
| Quorum | N/2+1 | N/2+1 | Good balance (default) |
| One | 1 | 1 | Fastest; can read stale data |
| Zero | 0 | - | Fire-and-forget write; no durability guarantee |

**Conflict resolution — Last Write Wins (LWW):**
- Each write carries a timestamp (from Snowflake ID or vector clock)
- On read-repair: node with the highest timestamp wins
- Downside: concurrent writes lose data — acceptable for many KV use cases; use vector clocks for correctness

**Hinted handoff:**
- If Node C (a replica) is down when write arrives, Node D temporarily stores the data with a "hint" to deliver to C when it recovers
- Prevents write failures during node downtime

---

### 4. Replication — Gossip Protocol

Nodes discover each other's state via gossip:
- Each node randomly selects 3 peers every second and exchanges state
- State = node health, ring position, schema version
- O(log N) rounds to propagate information to all N nodes
- Used by Cassandra for cluster membership without a central coordinator

---

### 5. TTL and Expiration

```
Write with TTL:
  put("session:xyz", value, ttl=3600)  → stored with expire_at = now + 3600

Read:
  if entry.expire_at < now: return NOT_FOUND, delete tombstone

Cleanup strategies:
  - Lazy: check TTL on every read (simple, no background work)
  - Active: background thread scans for expired entries in batches
  - Compaction-time: LSM compaction drops expired entries naturally
```

---

## Data Model

```
SSTable entry format:
  key_len  (4 bytes)
  key      (variable)
  seq_num  (8 bytes, monotonic for ordering)
  ttl      (8 bytes, 0 = no expiry)
  flags    (1 byte: 0=value, 1=tombstone)
  val_len  (4 bytes, 0 if tombstone)
  value    (variable)
  checksum (4 bytes, CRC32)

WAL entry format:
  LSN      (8 bytes, log sequence number)
  op_type  (1 byte: PUT/DELETE)
  key_len  (4 bytes)
  key      (variable)
  val_len  (4 bytes)
  value    (variable)
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Partitioning | Consistent hashing | Range partitioning | Hash distributes load evenly; range enables range scans |
| Storage engine | LSM tree | B-tree | LSM is better for write-heavy; B-tree better for read-heavy |
| Replication | Leaderless | Leader-based | Leaderless: any node writable (higher availability); leader: simpler consistency |
| Conflict resolution | LWW | Vector clocks | LWW: simple; vector clocks: correct but more complex |
| Consistency | Quorum | Strong | Quorum: available during partial failures; strong: may block |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What consistency level is required — strong consistency or eventual consistency?
2. What's the read/write ratio? Read-heavy suggests different optimizations than write-heavy.
3. What's the max key size and value size?
4. Do we need range queries (get all keys from "a" to "z")? This changes partitioning.
5. Do we need transactions (atomic multi-key operations)?
6. What failure modes should we tolerate — single node, full rack, full data center?

### Expect from the interviewer (they will probe these)

1. **"How do you partition data across nodes?"** → Consistent hashing with virtual nodes; explain that adding a node only moves 1/N of the data
2. **"What's your storage engine and why?"** → LSM tree for write-heavy; explain MemTable → WAL → SSTable → compaction pipeline
3. **"How do you handle a node failure?"** → Replication to N=3 nodes; hinted handoff for temporary failures; read repair reconciles replicas
4. **"Strong vs eventual consistency — which?"** → Configurable via W/R quorum; explain W+R>N guarantees reading latest write
5. **"How do concurrent writes to the same key work?"** → LWW (last write wins by timestamp); vector clocks give stronger guarantees but more complex; CRDTs for conflict-free merging
6. **"How does Bloom filter help?"** → Avoids disk I/O for 99% of missing-key lookups; explain false positive rate trade-off with memory
7. **"How do you handle hot keys?"** → Detect hot keys via access counters; replicate hot keys to more nodes; local read cache on coordinator; "scatter and gather" reads
8. **"How do you detect when a node is down?"** → Gossip protocol; phi accrual failure detector (adaptive timeout based on historical heartbeat variance)
9. **"What happens during compaction?"** → LSM background compaction merges SSTables, removes tombstones, writes new sorted file; reads continue on old SSTables during compaction
10. **"How do you support TTL?"** → Store `expire_at` per key; check on read (lazy); background sweeper for active cleanup; compaction drops expired entries

### Design variants

- **"Make it strongly consistent"** → Switch to Raft/Paxos-based consensus; single leader per partition; writes only succeed when majority acknowledges
- **"Support transactions"** → 2-phase commit across keys; MVCC for snapshot isolation; Percolator-style distributed transactions (BigTable/Spanner approach)
- **"Make reads faster"** → Add an in-process LRU cache (like Redis in front of the KV store); cache top 20% hot keys; use Bloom filters aggressively; prefer B-tree storage for read-heavy workloads

