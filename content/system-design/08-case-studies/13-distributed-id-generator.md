---
id: sd-case-studies-distributed-id-generator
title: Distributed Unique ID Generator (Snowflake)
slug: /system-design/case-studies/distributed-id-generator
track: system-design
prerequisites: []
minutes: 19
tags: []
---

# Distributed Unique ID Generator (Snowflake)

> **Interview Prompt:** "Design a distributed system that generates unique IDs at 100K+ per second across many nodes — IDs should be roughly time-sortable and not require coordination between nodes."

---

## Requirements

### Functional Requirements
- `nextId()` → returns a globally unique 64-bit integer
- IDs must be unique across all generator nodes (no collisions)
- IDs must be roughly time-sortable (later IDs > earlier IDs)
- Must support 100K+ IDs/sec across the cluster

### Non-Functional Requirements
- **Latency:** < 1ms per ID generation (no network calls per ID)
- **Availability:** no single point of failure — each node generates independently
- **Scale:** thousands of generator nodes if needed
- **Durability:** IDs once issued must never be re-issued (even after restart)

### Constraints
- 64-bit integer (fits in a `long`; compatible with most DBs and languages)
- No UUID (random, unsortable, 128 bits — worse for indexes)
- No DB auto-increment (single point of failure, can't shard)

---

## Why Not Existing Approaches?

| Approach | Problem |
|---|---|
| **UUID v4** | Random — not time-sortable, 128 bits (larger indexes), no time extraction |
| **DB auto-increment** | Single-node bottleneck; can't shard across multiple DB instances |
| **Redis `INCR`** | Still a single centralized counter; becomes the bottleneck |
| **Timestamp alone** | Multiple nodes can generate the same millisecond timestamp |
| **Timestamp + random suffix** | No guaranteed uniqueness; random suffix breaks monotonicity |

---

## Scale Estimation

| Metric | Estimate |
|---|---|
| Target throughput | 100K IDs/sec cluster-wide |
| Nodes | 1,024 (10 bits → max 1,024 unique machine IDs) |
| IDs per node | ~100 IDs/sec average (100K / 1,024) |
| Max IDs per millisecond per node | 4,096 (12 bits) |
| Timestamp range | 41 bits → 2^41 ms ≈ 69 years from custom epoch |

At 100K/sec with 1,024 nodes, each node only needs 100/sec — well under the 4,096/ms ceiling. Even during extreme bursts, a single node can produce 4,096,000 IDs/sec.

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    ZK[("<b>ZooKeeper / etcd</b><br/><small>machine_id registry (startup-only coordination)<br/>Ephemeral sequential znodes auto-released on crash<br/>1,024 slots (10-bit): 0–1023 machine_ids<br/>Strong consistency: no two nodes share a machine_id</small>")]
    N1["<b>ID Node 1</b><br/><small>machine_id=0 (assigned once at startup, never changes)<br/>Snowflake layout: 41-bit ts | 10-bit machine | 12-bit seq<br/>4,096 IDs/ms locally — zero network calls per ID<br/>Throws ClockBackwardException if NTP drifts &gt;5ms</small>"]
    N2["<b>ID Node 2</b><br/><small>machine_id=1 — same Snowflake bit layout as all nodes<br/>ID = (epoch_ms &lt;&lt; 22) | (machine_id &lt;&lt; 12) | seq<br/>Seq resets to 0 each new millisecond; overflow → spin-wait<br/>Up to 4,096,000 unique IDs/sec per node</small>"]
    NN["<b>ID Node N</b><br/><small>machine_id=1023 (max 1,024 nodes in cluster)<br/>No cross-node coordination after startup assignment<br/>IDs are globally unique by design: (ts, machine, seq) tuple<br/>Custom epoch (e.g. 2020-01-01) gives 69 years of range</small>"]
    CA["<b>Callers</b><br/><small>Round-robin via SDK or HTTP across all ID nodes<br/>nextId() returns 64-bit BIGINT (fits in DB BIGINT column)<br/>IDs are time-sortable: later ID always &gt; earlier ID<br/>Decodable: extract creation_ts, node_id, seq for debugging</small>"]

    ZK -->|"assign machine_id=0"| N1
    ZK -->|"assign machine_id=1"| N2
    ZK -->|"assign machine_id=1023"| NN
    N1 -->|"nextId() local, no network"| CA
    N2 -->|"nextId() local, no network"| CA
    NN -->|"nextId() local, no network"| CA

    style ZK fill:#27ae60,color:#fff
    style N1 fill:#8e44ad,color:#fff
    style N2 fill:#8e44ad,color:#fff
    style NN fill:#8e44ad,color:#fff
    style CA fill:#3498db,color:#fff
```

**Key property:** Each node generates IDs fully independently. No coordination needed after startup. The machine_id bits ensure no two nodes produce the same ID even at the same millisecond with the same sequence number.

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| ID format | Snowflake: 41-bit timestamp + 10-bit machine + 12-bit sequence | UUID v4 | UUID: 128-bit, random, unsortable; Snowflake: 64-bit, time-sortable, decodable, fits in BIGINT |
| Machine ID assignment | ZooKeeper ephemeral sequential znode (startup-only) | DB-based registry with heartbeat | ZooKeeper: strong consistency, ephemeral node auto-released on crash; DB: simpler but needs heartbeat |
| Sequence overflow | Spin-wait for next millisecond | Return error to caller | Spin-wait: transparent to caller; error: requires retry logic everywhere; overflow is rare |
| Clock backward handling | Refuse (throw exception for >5ms drift) | Silently wait | Silence can freeze node for seconds; throw lets ops investigate NTP/VM migration root cause |
| Coordination model | None after startup (purely local generation) | Per-request coordination | Per-request = network bottleneck at 100K+ IDs/sec; startup-only assignment is negligible overhead |

### Numbers to Remember

- **41 bits** timestamp → **69 years** from custom epoch (e.g., 2020-01-01)
- **10 bits** machine_id → **1,024 unique generator nodes** max
- **12 bits** sequence → **4,096 IDs per millisecond per node** = 4,096,000 max IDs/sec/node
- **100K IDs/sec** cluster target with 1,024 nodes = ~100 IDs/sec/node (well under ceiling)
- **Custom epoch** saves ~50 years of timestamp bits vs Unix 1970 epoch
- **5ms threshold**: spin-wait for small NTP correction; throw ClockBackwardException for larger jump

### Interview Talking Points

1. **"Why not just use UUIDs?"**
   → UUID v4: 128-bit, random (unsortable), can't be decoded. Snowflake IDs: 64-bit (fits in BIGINT), time-sortable (later IDs > earlier IDs), decodable (extract creation time + node). Better for DB indexes and debugging.

2. **"Walk me through the 64-bit layout."**
   → Bits 63–22: 41-bit timestamp (ms since 2020-01-01) | Bits 21–12: 10-bit machine_id (0–1023) | Bits 11–0: 12-bit sequence (auto-increment per ms, resets to 0 each new millisecond).

3. **"What if two nodes generate IDs at the same millisecond with the same sequence?"**
   → Impossible: they have different machine_id bits. The union of (timestamp, machine_id, sequence) is globally unique. Machine_id assigned uniquely at startup — no two nodes share one.

4. **"What if the clock goes backward?"**
   → `nextId()` checks `now < lastTimestamp`. Small drift (<5ms): spin-wait (NTP correction). Large jump: throw ClockBackwardException — investigate NTP config or VM live migration. Never silently generate IDs with wrong timestamps.

5. **"How does each node know its machine_id?"**
   → ZooKeeper: create ephemeral sequential znode `/id-generators/node-{seq}`. Node gets sequence number as machine_id on startup; stores in memory. No ZooKeeper calls per ID after startup. Node dies → ephemeral znode auto-deleted → machine_id released.

### API Design

```
(Primarily embedded as an in-process SDK — no network overhead per ID)

Java SDK:
  SnowflakeGenerator generator = new SnowflakeGenerator(machineId);
  long id = generator.nextId();   // <1ms, no network call
  // Thread-safe: synchronized on lastTimestamp + sequence state

HTTP API (for polyglot services that can't embed the SDK):
  GET /api/v1/ids
    200: { "id": 4193123456789 }

  GET /api/v1/ids/batch?count=100
    200: { "ids": [4193123456789, 4193123456790, ...] }
    Max count: 1000 per request

  GET /api/v1/ids/decode/{id}    (debugging only — ops use case)
    200: {
      "id": 4193123456789,
      "created_at": "2024-01-14T10:00:00.001Z",
      "machine_id": 5,
      "sequence": 3,
      "node_hostname": "id-node-5.internal"
    }

Admin:
  GET /api/v1/nodes
    200: { "nodes": [ { "machine_id": 0, "hostname": "id-node-0", "status": "healthy",
           "ids_generated_today": 8234521 } ] }
```

### Failure Scenarios

```
ID Generator Node DOWN (1 of N nodes)
  → Callers using SDK round-robin: automatically route to remaining healthy nodes
  → ZooKeeper ephemeral znode auto-deleted → machine_id released
  → New node starts → claims same or different machine_id → no collision
    (timestamp is in a later millisecond → IDs don't overlap with previous run)
  → K8s restarts pod in <30s; zero impact to callers (round-robin hides brief window)

ZooKeeper DOWN (machine_id registry)
  → Running nodes: unaffected (machine_id already assigned in memory)
  → New nodes: cannot start until ZooKeeper recovers → alert ops
  → ZooKeeper quorum (3 nodes): single ZK node failure = no impact to ID generation

Clock Jump Forward (NTP re-sync after drift)
  → Short burst of IDs with inflated timestamps generated
  → Sort order preserved (later time = larger ID, still correct)
  → Acceptable: IDs are "slightly ahead in time" but unique and sortable

Clock Jump Backward (NTP correction >5ms, VM live migration)
  → ClockBackwardException thrown; callers receive error; must retry
  → Correct behavior: ops investigate root cause (NTP misconfiguration, hypervisor issue)
  → K8s liveness probe catches repeated exceptions → pod restart → clean state

Sequence Overflow (>4096 IDs/ms on a single node)
  → spin-wait for next millisecond (~1ms delay, transparent to caller)
  → Only happens if single node generates >4,096,000 IDs/sec consistently — extremely rare
  → Solution: add more generator nodes to distribute load
```

### Scaling Strategy

```
PHASE 1: 1K IDs/sec cluster-wide
  → 2 generator nodes (machine_id 0 and 1)
  → SDK embedded in calling services; ZooKeeper 3-node quorum

PHASE 2: 100K IDs/sec (target scale)
  → 10 generator nodes; each produces ~10K IDs/sec (well under 4M/sec ceiling)
  → SDK round-robin with health checks; each node runs single JVM thread (lock-free per-thread)

PHASE 3: 10M IDs/sec
  → 100 generator nodes
  → If >1,024 nodes needed: reallocate bits
    Option A: 5-bit datacenter + 5-bit machine = 32 × 32 = 1,024 slots (same, but datacenter-aware)
    Option B: reduce sequence to 8 bits (256/ms/node), expand machine to 14 bits (16,384 nodes)
    Option C: ULID (128-bit) if decodability not needed and node count exceeds Snowflake limits
```

### Flow Summary

```
STARTUP:
  Node starts → ZooKeeper: create ephemeral sequential znode /id-generators/node-{N}
  → ZooKeeper assigns N → machine_id = N
  → Node stores machine_id in memory; no further ZooKeeper calls

GENERATE (nextId() per call):
  now = currentTimeMillis() - EPOCH
  if now == lastTimestamp: sequence++; if overflow (> 4095), spin-wait for next ms
  if now > lastTimestamp: sequence = 0
  if now < lastTimestamp: wait <5ms; throw if large
  lastTimestamp = now
  return (now << 22) | (machineId << 12) | sequence

DECODE (for debugging/ops):
  timestamp_ms = (id >> 22) + EPOCH   → exact creation time
  machine_id   = (id >> 12) & 0x3FF  → which node
  sequence     = id & 0xFFF           → which ID within that millisecond
```

---

## Deep Dives

### Implementation

```java
public class SnowflakeIDGenerator {
    private static final long EPOCH = 1577836800000L; // Jan 1, 2020 UTC
    
    private static final int SEQUENCE_BITS  = 12;
    private static final int MACHINE_BITS   = 5;
    private static final int DC_BITS        = 5;
    private static final int TIMESTAMP_BITS = 41;
    
    // Bit shifts
    private static final int SEQUENCE_SHIFT  = 0;
    private static final int MACHINE_SHIFT   = SEQUENCE_BITS;                    // 12
    private static final int DC_SHIFT        = SEQUENCE_BITS + MACHINE_BITS;     // 17
    private static final int TIMESTAMP_SHIFT = SEQUENCE_BITS + MACHINE_BITS + DC_BITS; // 22
    
    private static final long MAX_SEQUENCE = (1L << SEQUENCE_BITS) - 1;  // 4095
    private static final long MAX_MACHINE  = (1L << MACHINE_BITS) - 1;   // 31
    private static final long MAX_DC       = (1L << DC_BITS) - 1;        // 31
    
    private final long datacenterId;
    private final long machineId;
    private long lastTimestamp = -1L;
    private long sequence = 0L;
    
    public SnowflakeIDGenerator(long datacenterId, long machineId) {
        if (datacenterId > MAX_DC || datacenterId < 0)
            throw new IllegalArgumentException("Datacenter ID out of range");
        if (machineId > MAX_MACHINE || machineId < 0)
            throw new IllegalArgumentException("Machine ID out of range");
        this.datacenterId = datacenterId;
        this.machineId    = machineId;
    }
    
    public synchronized long nextId() {
        long now = System.currentTimeMillis() - EPOCH;
        
        // Handle clock going backwards (NTP correction, etc.)
        if (now < lastTimestamp) {
            long drift = lastTimestamp - now;
            if (drift <= 5) {
                // Small drift: wait until clock catches up
                try { Thread.sleep(drift * 2); } catch (InterruptedException e) {}
                now = System.currentTimeMillis() - EPOCH;
            } else {
                // Large drift: fail fast — data integrity at risk
                throw new RuntimeException(
                    "Clock moved backwards by " + drift + "ms. Refusing to generate ID."
                );
            }
        }
        
        if (now == lastTimestamp) {
            // Same millisecond: increment sequence counter
            sequence = (sequence + 1) & MAX_SEQUENCE;
            if (sequence == 0) {
                // Sequence overflow: wait for next millisecond
                now = waitNextMillis(lastTimestamp);
            }
        } else {
            // New millisecond: reset sequence
            sequence = 0L;
        }
        
        lastTimestamp = now;
        
        return (now << TIMESTAMP_SHIFT)
             | (datacenterId << DC_SHIFT)
             | (machineId << MACHINE_SHIFT)
             | sequence;
    }
    
    private long waitNextMillis(long last) {
        long now = System.currentTimeMillis() - EPOCH;
        while (now <= last) {
            now = System.currentTimeMillis() - EPOCH;
        }
        return now;
    }
    
    // Decode: extract timestamp from ID
    public static long extractTimestamp(long id) {
        return (id >> TIMESTAMP_SHIFT) + EPOCH;
    }
    
    public static long extractDatacenterId(long id) {
        return (id >> DC_SHIFT) & MAX_DC;
    }
}
```

**Key properties of the generated ID:**
- Bits 63–22: timestamp (ms since epoch) → sortable by time
- Bits 21–17: datacenter ID → extract to know origin
- Bits 16–12: machine ID → extract to know origin
- Bits 11–0: sequence counter → up to 4096 IDs in same millisecond on same node

### Sequence overflow within 1ms
- 4,096 IDs/ms per machine; at 10M writes/sec, need 2,442 machines
- Alternative: wait for next millisecond (adds up to 1ms latency)
- Alternative: widen sequence bits (reduce machine bits from 5→4, sequence 5→13 = 8,192/ms)

### Machine ID registration failure (ZooKeeper down)
- Startup fails → service cannot start until ZooKeeper recovers
- Alternative: use hostname hash mod 1024 as machine ID (risk of collision if two services have same hostname hash — accept for non-critical use cases)


```
  63      22   21    12  11    0
  ┌────────────┬──────────┬────────┐
  │ 41 bits    │ 10 bits  │ 12 bits│
  │ timestamp  │ machine  │sequence│
  │ (ms since  │ ID       │ (per ms│
  │  epoch)    │ (0-1023) │  per   │
  │            │          │  node) │
  └────────────┴──────────┴────────┘
```

| Field | Bits | Range | Meaning |
|---|---|---|---|
| Timestamp | 41 | 2^41 ms ≈ 69 years | Milliseconds since custom epoch (e.g., 2020-01-01) |
| Machine ID | 10 | 0–1023 (1024 nodes) | Unique per generator node; assigned at startup |
| Sequence | 12 | 0–4095 | Auto-increment within same millisecond; resets to 0 each ms |

**Why 41-bit timestamp (not 32 or 64)?**
- 32 bits → only 49 days (Unix timestamp would overflow in 2038)
- 41 bits → 69 years from custom epoch — plenty for most applications
- 64 bits → too many bits left for machine+sequence; not needed

**Custom epoch** (2020-01-01 instead of Unix epoch 1970-01-01):
- Saves ~50 years of timestamp bits
- 50 years × 365.25 × 24 × 3600 × 1000 = ~1.6 trillion — using those bits for machine ID and sequence instead

---

### ID Generation Algorithm

```java
public class SnowflakeGenerator {
    private static final long EPOCH = 1577836800000L; // 2020-01-01 00:00:00 UTC
    private static final long MACHINE_ID_BITS = 10L;
    private static final long SEQUENCE_BITS = 12L;
    private static final long MAX_SEQUENCE = (1L << SEQUENCE_BITS) - 1; // 4095

    private final long machineId;
    private long lastTimestamp = -1L;
    private long sequence = 0L;

    public SnowflakeGenerator(long machineId) {
        this.machineId = machineId;
    }

    public synchronized long nextId() {
        long now = System.currentTimeMillis() - EPOCH;

        if (now == lastTimestamp) {
            sequence = (sequence + 1) & MAX_SEQUENCE;
            if (sequence == 0) {
                now = waitNextMillis(lastTimestamp); // sequence overflow: wait for next ms
            }
        } else {
            sequence = 0; // new millisecond: reset sequence
        }

        lastTimestamp = now;

        return (now << (MACHINE_ID_BITS + SEQUENCE_BITS))
             | (machineId << SEQUENCE_BITS)
             | sequence;
    }

    private long waitNextMillis(long lastTs) {
        long ts = System.currentTimeMillis() - EPOCH;
        while (ts <= lastTs) {
            ts = System.currentTimeMillis() - EPOCH;
        }
        return ts;
    }
}
```

**Step-by-step for `now=1000ms, machineId=5, seq=3`:**
```
timestamp: 1000  → shift left 22 bits  = 1000 << 22  = 4,194,304,000
machineId:    5  → shift left 12 bits  =    5 << 12  =        20,480
sequence:     3  → no shift            =            3 =             3
                                         BITWISE OR  = 4,194,324,483
```

Decode later:
```
timestamp  = id >> 22              → 1000 ms since epoch → exact creation time
machine_id = (id >> 12) & 0x3FF   → 5
sequence   = id & 0xFFF            → 3
```

---

### Machine ID Assignment via ZooKeeper

The only coordination is at startup: each node must get a unique `machine_id`.

```
Node starts up:
  1. Connect to ZooKeeper
  2. Create ephemeral sequential znode: /id-generators/node-0000000005
  3. ZooKeeper assigns sequential number → that's the machine_id
  4. Node stores machine_id in memory, disconnects from ZooKeeper
  5. All future ID generation is local — no ZooKeeper calls

Node restarts:
  - Previous znode is deleted (ephemeral)
  - New znode created → may get same or different machine_id
  - Either way: timestamp component ensures no collision with IDs from previous run
    (new run is in a later millisecond)

ZooKeeper goes down:
  - Running nodes: unaffected (machine_id already assigned)
  - New nodes: cannot start until ZooKeeper recovers (acceptable)
```

**Alternative to ZooKeeper:** Use a DB table as a simple registry:
```sql
CREATE TABLE machine_registry (
    machine_id INT PRIMARY KEY,
    hostname   VARCHAR,
    last_heartbeat TIMESTAMP
);
-- Node claims an unused machine_id on startup
-- Heartbeat updates keep the lease alive
-- Expired leases (no heartbeat for 30s) are reclaimed
```

---

### Clock Skew — The Critical Edge Case

**The problem:** NTP can move the system clock backward. If `System.currentTimeMillis()` returns a value less than `lastTimestamp`, we'd generate an ID with a smaller timestamp — breaking time-sortability and potentially causing duplicate IDs.

```java
long now = System.currentTimeMillis() - EPOCH;

if (now < lastTimestamp) {
    // Clock moved backward — REFUSE to generate
    long drift = lastTimestamp - now;
    if (drift <= 5) {
        // Small drift: wait it out (NTP correction < 5ms)
        Thread.sleep(drift);
        now = System.currentTimeMillis() - EPOCH;
    } else {
        // Large drift: throw — investigate NTP / VM migration
        throw new ClockBackwardException(
            "Clock moved back " + drift + "ms. Last: " + lastTimestamp + ", now: " + now
        );
    }
}
```

**Why this is correct:**
- For tiny NTP corrections (< 5ms): spin-wait is cheap
- For large backward jumps (VM live migration, bad NTP): fail loudly — the operator must investigate
- Never silently generate IDs with wrong timestamps

---

### Decoding an ID — Useful for Debugging

Given an ID, you can extract when it was created and which node created it:

```java
long id = 4_193_123_456_789L; // some Snowflake ID

long EPOCH = 1577836800000L;
long timestamp_ms = (id >> 22) + EPOCH;    // extract timestamp bits
long machine_id   = (id >> 12) & 0x3FF;   // extract machine ID (10 bits)
long sequence     = id & 0xFFF;            // extract sequence (12 bits)

Instant created = Instant.ofEpochMilli(timestamp_ms);
System.out.printf("Created: %s, Node: %d, Seq: %d%n", created, machine_id, sequence);
```

This is enormously useful for ops: given a user complaint about their order ID, you can immediately tell when it was created and which node created it.

---

### Variants and Tradeoffs

**What if you need more nodes (> 1024)?**
- Split machine_id: 5 bits datacenter + 5 bits machine → 32 datacenters × 32 machines = 1024 total
- Or reduce sequence bits (8 bits) and expand machine bits (14 bits) → 16,384 nodes

```
Alternative 64-bit layout (datacenter-aware):
│ 41 bits timestamp │ 5 bits datacenter │ 5 bits machine │ 12 bits sequence │
```

**What if you need 128-bit IDs?**
- Use ULID (Universally Unique Lexicographically Sortable Identifier)
- 48 bits timestamp (ms) + 80 bits random → 128 bits, URL-safe, time-sortable
- Trade: larger storage, no machine-ID extraction

**What if UUID is good enough?**
- UUID v7 (2023 RFC): 48-bit timestamp + random → time-sortable UUID
- Good choice if you don't need sub-millisecond ordering or don't care about node tracking

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| ID bits | 64-bit int | 128-bit UUID | 64-bit fits in DB BIGINT, smaller indexes, faster comparison |
| Timestamp granularity | Millisecond | Microsecond | Millisecond gives 4,096 IDs/ms/node — plenty; microsecond wastes bits |
| Machine ID assignment | ZooKeeper ephemeral znode | DB-based registry | ZooKeeper gives strong guarantees; DB registry is simpler but requires heartbeat logic |
| Sequence overflow | Spin-wait for next ms | Return error | Spin-wait is transparent to caller; error requires retry logic everywhere |
| Clock backward handling | Refuse (throw exception) | Silently wait | Silent waiting can freeze the node for seconds; throwing lets ops investigate |
| Coordination model | None after startup | Per-request coordination | Per-request coordination is a bottleneck; startup-only assignment is negligible |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the target throughput — 100K/sec total, or per-node?
2. Does ID sortability have to be strict (all IDs globally ordered) or approximate (within-node ordered)?
3. 64-bit or can we use 128-bit (UUID-compatible)?
4. Do you need to decode the ID back to metadata (creation time, node)?
5. Any security constraints — should IDs be unpredictable (sequential IDs leak count of objects)?

### Expect from the interviewer (they will probe these)

1. **"Why not just use UUIDs?"** → UUIDs are random (not sortable), 128 bits (larger DB indexes), can't tell when it was created. Snowflake IDs are 64-bit, time-sortable, and decodable.
2. **"Walk me through the 64-bit layout."** → 41-bit timestamp (ms since custom epoch, ~69 years) | 10-bit machine_id (1024 nodes) | 12-bit sequence (4096/ms/node).
3. **"What happens if two nodes generate IDs at the same millisecond with the same sequence?"** → Impossible: they have different `machine_id` bits. The union of (timestamp, machine_id, sequence) is globally unique.
4. **"What if the clock goes backward?"** → Detect in `nextId()`: if `now < lastTimestamp`, either wait (small drift) or throw (large backward jump — NTP issue or VM migration).
5. **"How does each node get its machine_id?"** → ZooKeeper ephemeral sequential znode at startup; node stores it in memory, makes no further ZooKeeper calls per ID. When node dies, znode is auto-deleted (ephemeral).
6. **"What if we need more than 1024 nodes?"** → Split machine_id: 5-bit datacenter + 5-bit node = 1024 total (or reallocate bits from sequence if lower throughput per node is acceptable).
7. **"Is this strictly ordered across nodes?"** → No — if Node 1 and Node 2 both generate at timestamp=1000ms, Node 1's IDs will be smaller (lower machine_id bits). Within a single node: strictly monotonic. Across nodes: approximately ordered (within the same millisecond window).
8. **"What's the max IDs/sec per node?"** → 4,096 sequences × 1,000 ms = 4,096,000 IDs/sec per node. Practically, 100 IDs/sec at 100K total / 1024 nodes.

### Design variants (follow-up directions)

- **"What if we need sortability across nodes within the same millisecond?"** → Can't achieve with pure Snowflake (machine_id breaks tie-breaking). Would need a central sequence counter — defeats the decentralization goal.
- **"How would you make IDs unpredictable for security?"** → XOR the sequence bits with a secret key, or use a Format-Preserving Encryption scheme. Sortability is lost but uniqueness is maintained.
- **"How would you handle a datacenter going down — do machine IDs get reused?"** → ZooKeeper ephemeral nodes ensure failed nodes release their machine_id; new nodes can claim them. Clock advancement means no collision even if same machine_id is reused.

