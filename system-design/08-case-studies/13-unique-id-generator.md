# Distributed Unique ID Generator (Snowflake)

> **Interview Prompt:** "Design a service that generates globally unique IDs at high throughput without a central bottleneck."

---

## Requirements

### Functional Requirements
- Generate globally unique IDs
- IDs are numeric (64-bit integer) and sortable by generation time
- IDs can be decoded to reveal approximate generation time
- No coordination required between generator nodes at generation time
- Throughput: 1M+ IDs/sec across the system

### Non-Functional Requirements
- **Latency:** ID generation < 1ms per call
- **Availability:** 99.999% — distributed systems often need IDs in the hot path
- **Uniqueness:** guaranteed, never a collision
- **No single point of failure:** any node failure should not affect other nodes
- **Clock dependency:** handle clock drift and backward clock jumps safely

---

## Why Not Existing Options?

| Option | Problem |
|---|---|
| `UUID v4` | 128 bits (storage overhead), random (not sortable), no time info |
| `Auto-increment DB` | Single machine = bottleneck; can't scale horizontally |
| `UUID v1` | Sortable, but 128 bits; MAC address in ID (privacy) |
| `Random token` | Not sortable; collision risk at scale |

**What we want:** 64-bit integer, sortable, distributed, decodable.

---

## Snowflake ID Structure

Twitter's Snowflake algorithm (open-sourced 2010):

```
+----------+----------+----------+---+---+-----------+
| sign (1) | time (41)| dc (5)   | machine (5) | seq (12) |
+----------+----------+----------+---+---+-----------+
   unused    ms since   datacenter   machine     per-ms
             epoch      id (0–31)    id (0–31)   counter
```

```
Total: 1 + 41 + 5 + 5 + 12 = 64 bits

Time range:   2^41 ms = 69 years from custom epoch
Datacenter:   2^5  = 32 datacenters
Machines:     2^5  = 32 machines per datacenter
Per-machine:  2^12 = 4,096 IDs per millisecond per machine
Total:        32 DCs × 32 machines × 4,096/ms = ~4.2M IDs/ms globally
```

**Custom epoch:** Instead of Unix epoch (1970), use a recent date (e.g., Jan 1, 2020) to extend the 69-year range further into the future. Jan 1 2020 + 69 years = ~2089.

---

## Implementation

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

---

## Deployment Architecture

```
Client library (embeds SnowflakeIDGenerator):
  - Each service instance has its own generator
  - Machine ID assigned at startup from ZooKeeper / etcd
  - No network call per ID generation → pure in-memory computation

Machine ID assignment (ZooKeeper):
  On startup:
    1. Connect to ZooKeeper
    2. Attempt to claim /snowflake/dc1/machines/5 (ephemeral node)
    3. If taken, try /snowflake/dc1/machines/6, 7...
    4. Hold the node for the lifetime of the process
    5. On crash: ZooKeeper session expires → ephemeral node deleted → ID reclaimed
  
  Max 32 machine IDs per datacenter → 1,024 generator nodes total (32 DC × 32 machines)
  For more: widen machine bits from 5→8 (256 machines per DC, reduce sequence to 9 bits)
```

**Why ZooKeeper?** Machine IDs must be unique within a datacenter. ZooKeeper's ephemeral nodes ensure IDs are automatically reclaimed when a process crashes — no human intervention, no ID reuse while another process might still reference old IDs.

---

## Tradeoffs and Variants

### Variant A: Sonyflake (1 machine bit segment, longer time)
```
| 39 bits time (10ms resolution) | 8 bits sequence | 16 bits machine ID |
  174 years range                  256/10ms          65,535 machines
```
Trades timestamp resolution (10ms vs 1ms) for more machines and longer time range.

### Variant B: UUID v7 (2024 standard)
```
| 48 bits Unix ms timestamp | 12 bits random | 62 bits random |
```
Still 128 bits but time-sortable. Good for systems that already use UUID (PostgreSQL primary keys). Downside: 128 bits → larger indexes.

### Variant C: Centralized Counter (simple but limited)
```
Redis: INCR id_counter → returns 1, 2, 3...
```
Simple but: Redis becomes SPOF; single-machine throughput (~100K INCR/sec); no time info.

### Decision matrix

| Need | Best choice |
|---|---|
| 64-bit int, time-sortable, distributed | Snowflake |
| UUID-compatible, time-sortable | UUID v7 |
| Simple, low throughput, single region | Redis INCR |
| Maximum throughput, don't need time-sortability | UUID v4 |

---

## Edge Cases and Solutions

### Clock skew / NTP adjustment
- **Small backward jump (< 5ms):** sleep and wait for clock to catch up
- **Large backward jump (> 5ms):** throw exception; alert; operator decides
- **Clock moves forward:** no problem — new timestamp > old timestamp, sequence resets

### Sequence overflow within 1ms
- 4,096 IDs/ms per machine; at 10M writes/sec, need 2,442 machines
- Alternative: wait for next millisecond (adds up to 1ms latency)
- Alternative: widen sequence bits (reduce machine bits from 5→4, sequence 5→13 = 8,192/ms)

### Machine ID registration failure (ZooKeeper down)
- Startup fails → service cannot start until ZooKeeper recovers
- Alternative: use hostname hash mod 1024 as machine ID (risk of collision if two services have same hostname hash — accept for non-critical use cases)

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What format — 64-bit integer, string, UUID?
2. Must IDs be time-sortable?
3. What throughput — per machine, per datacenter, globally?
4. Can IDs be guessable? (security-sensitive use cases may need randomness)
5. Multi-region? How many datacenters?
6. What if a node crashes and comes back up — can it reuse its machine ID?

### Expect from the interviewer (they will probe these)

1. **"Why not auto-increment?"** → Single DB = bottleneck + SPOF; can't scale horizontally; sharded DBs need coordination; Snowflake generates locally with no network calls
2. **"Walk me through the 64-bit layout."** → 41 bits timestamp (69 years), 10 bits machine ID (1024 nodes), 12 bits sequence (4096/ms per node); shift and OR to combine
3. **"What if the clock goes backwards?"** → Small drift (< 5ms): sleep and wait; large drift: throw exception; this is the most dangerous edge case
4. **"How do you assign machine IDs?"** → ZooKeeper ephemeral nodes; each node claims a unique ID on startup; on crash, ZooKeeper reclaims the ID
5. **"What's the max throughput?"** → 4096 IDs/ms/node × 1024 nodes = 4.2M IDs/ms globally; more than enough
6. **"How do you decode an ID?"** → Right-shift by TIMESTAMP_SHIFT and add EPOCH for timestamp; mask with MAX_DC for datacenter; mask with MAX_MACHINE for machine
7. **"What if two machines get the same machine ID?"** → Race condition in assignment → ZooKeeper atomic `create()` prevents this; first wins, second gets next available
8. **"Are Snowflake IDs secure (unpredictable)?"** → No — sequential IDs are guessable; don't use as security token; use UUID v4 or encrypted token for security-sensitive IDs (e.g., password reset links)
9. **"What's the difference from UUID?"** → UUID: 128 bits, random, not sortable, no time info; Snowflake: 64 bits, sortable by time, decodable, no coordination
10. **"Could you use this as a database primary key?"** → Yes — 64-bit int is more space-efficient than UUID (8 bytes vs 16 bytes); sequential enough to avoid B-tree fragmentation (unlike random UUID)

### Design variants

- **"Make it work without ZooKeeper"** → Each node gets machine ID from hostname hash % 1024; accept rare hash collision; monitor for duplicates; or use Redis SETNX for simpler coordination than ZooKeeper
- **"Make IDs unpredictable (for public URLs)"** → Apply AES encryption to Snowflake ID before returning to client; decrypt on ingest to recover sortable internal ID; external IDs are opaque, internal routing uses sortable IDs
- **"Support 10K machines per datacenter"** → Extend machine bits from 5→13 (8192 machines); reduce sequence from 12→9 bits (512 IDs/ms per machine); trade per-node throughput for more nodes

