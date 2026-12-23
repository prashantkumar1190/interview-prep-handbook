---
id: sd-distributed-systems
title: Distributed Systems
slug: /system-design/distributed-systems
track: system-design
prerequisites: []
minutes: 13
tags: []
---

# Distributed Systems

## Bloom Filters

A **space-efficient probabilistic data structure** that answers: *"Is this element in the set?"*

**Answer is:**
- **"Definitely NOT in set"** — 100% accurate
- **"Probably in set"** — could be a false positive (never a false negative)

```
Insert "cat":                    Test "cat":          Test "dog":
  hash1("cat") → bit 2  →  1      hash1("cat") → 2 ✓   hash1("dog") → 5 ✓
  hash2("cat") → bit 7  →  1      hash2("cat") → 7 ✓   hash2("dog") → 7 ✓
  hash3("cat") → bit 12 →  1      hash3("cat") → 12 ✓  hash3("dog") → 12 ✓
                                   → "Probably YES"      → "Probably YES" ← FALSE POSITIVE!

Bit array: 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0
                 ↑           ↑           ↑
                 2           7           12
```

**Key properties:**
- **No false negatives** — if element was inserted, Bloom filter always returns "possibly present"
- **False positive rate** — tunable via bit array size `m` and number of hash functions `k`
- **Cannot delete** (standard) — once a bit is set, you can't unset it safely (use Counting Bloom Filter for deletions)
- **Space:** ~10 bits/element for 1% FPR — massive saving vs hash set (~50-200 bits/element)

**False positive rate formula:**
```
FPR ≈ (1 - e^(-kn/m))^k

n = number of elements inserted
m = number of bits
k = number of hash functions

For n=1M elements, FPR=1%:  m ≈ 9.6M bits (~1.2 MB) vs hash set (~50 MB)
```

**Optimal k (hash functions):**
```
k = (m/n) × ln(2) ≈ 0.693 × (m/n)
```

**Where it's used:**

| System | Use Case | Why |
|---|---|---|
| Web Crawler | Has this URL been crawled? | Avoid re-crawling 50B URLs; small FPR just means rare re-fetch |
| Cassandra | Does this key exist in this SSTable? | Avoid expensive disk reads for missing keys |
| Chrome browser | Is this URL malicious? | Local check before sending to Google Safe Browsing API |
| Redis | Is this cache key worth looking up? | Avoid DB round-trip for guaranteed misses |
| Blockchain | Has this transaction been seen? | O(1) duplicate detection for new txns |
| CDN | Is this object in this PoP's cache? | Decide whether to forward to origin |

**When to use:**
- You need "definitely not present" checks (write once, read many)
- The dataset is massive (billions of items)
- You can tolerate a small false-positive rate (1–5%)
- Memory is constrained

**When NOT to use:**
- You need exact membership (use hash set)
- You need deletions (use Counting Bloom Filter or Cuckoo Filter)
- Dataset is small (hash set is fine)

---

## Circuit Breaker

**Problem:** A service calls a downstream dependency that is slow or failing. Without a circuit breaker, every caller thread blocks waiting for the timeout, exhausting the thread pool → cascading failure takes down the caller too.

**Solution:** Wrap the call in a state machine. When failures exceed a threshold, stop calling the downstream service immediately (fail fast) and give it time to recover.

### States

```mermaid
flowchart LR
    CL(["CLOSED<br/>All requests pass<br/>Track failure rate"]):::closed
    OP(["OPEN<br/>Reject all — fail fast<br/>No requests through"]):::open
    HO(["HALF-OPEN<br/>1 probe request<br/>allowed through"]):::halfopen

    CL -->|"failures ≥ threshold"| OP
    OP -->|"after timeout 30s"| HO
    HO -->|"probe succeeds"| CL
    HO -->|"probe fails"| OP

    classDef closed fill:#dcfce7,stroke:#22c55e
    classDef open fill:#fee2e2,stroke:#ef4444
    classDef halfopen fill:#fef9c3,stroke:#eab308
```

| State | Behavior | Transition |
|---|---|---|
| **CLOSED** | All requests pass through; track failure rate | → OPEN when failure rate > threshold (e.g. 50% over 10s window) |
| **OPEN** | Reject all requests immediately with `CircuitOpenException` | → HALF-OPEN after recovery timeout (e.g. 30s) |
| **HALF-OPEN** | Let one probe request through | → CLOSED if probe succeeds; → OPEN if probe fails |

### Key Configuration Numbers

| Parameter | Typical Value | Why |
|---|---|---|
| Failure threshold | 50% failure rate | Too low = spurious trips; too high = too slow to protect |
| Minimum request volume | 20 requests / window | Don't trip on 1 failure out of 1 request |
| Window size | 10 seconds (sliding) | Short enough to react; long enough to avoid noise |
| Recovery timeout | 30 seconds | Give downstream time to restart/heal |
| Half-open probe count | 1–3 requests | Small to avoid overwhelming a just-recovered service |

### Interview Talking Points

1. **"Why not just rely on timeouts?"**
   → Timeouts block the caller thread for the full timeout duration (e.g. 5s). With 100 concurrent requests all timing out: 100 threads × 5s = all threads blocked. Circuit breaker **fails fast** (microseconds) once OPEN → caller thread is freed immediately → upstream service stays healthy.

2. **"What's the difference between OPEN and HALF-OPEN?"**
   → OPEN: 100% reject. HALF-OPEN: controlled probe — let exactly 1 (or a small batch) through to test if the downstream recovered. This prevents hammering a recovering service with full traffic on the first success signal.

3. **"How do you track failure rate? Fixed window vs sliding window?"**
   → Sliding window (time-based or count-based) is better: fixed window can miss a burst that straddles two windows. Count-based sliding window: track last N requests in a circular buffer; compute failure% over that buffer. Hystrix uses both: `requestVolumeThreshold` (min 20 requests) + `errorThresholdPercentage` (50%).

4. **"What error types should trip the circuit?"**
   → Trip on: timeouts, connection errors, 5xx responses. Do NOT trip on: 4xx (client errors — not the downstream's fault), business-logic exceptions. Configure an `isFailure(exception)` predicate.

5. **"How does Circuit Breaker interact with retries?"**
   → Always apply circuit breaker **after** retry exhaustion in the same call stack: retry handles transient blips; circuit breaker trips after sustained failures across multiple requests. If circuit is OPEN, don't retry — the breaker's purpose is to avoid calling at all.

6. **"Where do you place the circuit breaker?"**
   → Client-side: each service instance wraps its outbound calls. This means every pod has its own breaker state — that's fine; each pod independently protects itself. Shared state (e.g. Redis-backed breaker) is possible but adds complexity; local breakers are simpler and sufficient for most cases.

### Implementation (Java)

```java
import java.util.concurrent.atomic.*;
import java.util.function.Supplier;

class CircuitBreaker {
    enum State { CLOSED, OPEN, HALF_OPEN }

    private volatile State state = State.CLOSED;
    private final AtomicInteger failures = new AtomicInteger(0);
    private final AtomicInteger successes = new AtomicInteger(0);
    private final AtomicInteger total = new AtomicInteger(0);
    private volatile long lastFailureTime = 0;

    private final int failureThreshold;   // e.g. 50 (percent)
    private final int minVolume;           // e.g. 20 (requests before tripping)
    private final long timeoutMs;          // e.g. 30_000 (recovery window)

    CircuitBreaker(int failureThresholdPct, int minVolume, int timeoutSeconds) {
        this.failureThreshold = failureThresholdPct;
        this.minVolume = minVolume;
        this.timeoutMs = timeoutSeconds * 1000L;
    }

    <T> T call(Supplier<T> fn) throws Exception {
        if (state == State.OPEN) {
            if (System.currentTimeMillis() - lastFailureTime > timeoutMs) {
                state = State.HALF_OPEN;   // allow probe
            } else {
                throw new RuntimeException("CircuitOpen: fail fast");
            }
        }
        try {
            T result = fn.get();
            onSuccess();
            return result;
        } catch (Exception e) {
            onFailure();
            throw e;
        }
    }

    private void onSuccess() {
        if (state == State.HALF_OPEN) {
            reset();  // probe succeeded → close circuit
        }
        total.incrementAndGet();
    }

    private void onFailure() {
        failures.incrementAndGet();
        total.incrementAndGet();
        lastFailureTime = System.currentTimeMillis();
        if (total.get() >= minVolume) {
            int failurePct = (failures.get() * 100) / total.get();
            if (failurePct >= failureThreshold) {
                state = State.OPEN;
            }
        }
    }

    private void reset() {
        state = State.CLOSED;
        failures.set(0);
        total.set(0);
    }
}
```

### Where Circuit Breaker is Used

| Caller | Downstream | Failure mode without CB |
|---|---|---|
| API Gateway | Auth service | Gateway thread pool exhausted → all requests fail |
| Order service | Inventory service | Orders can't complete; threads pile up |
| Payment service | PSP (Stripe/PayPal) | Checkout hangs; user sees spinner forever |
| Notification service | Email/SMS provider | Worker threads blocked; queue backs up |
| Any service | Slow database | DB timeout propagates → cascading failure |

### Failure Scenarios

```
Downstream goes DOWN:
  → Requests time out → failures increment → threshold hit → OPEN
  → All callers fail fast (< 1ms) instead of blocking for 5s timeout
  → After 30s recovery timeout → HALF-OPEN → probe sent
  → If service recovered: CLOSED, normal traffic resumes
  → If still down: probe fails → OPEN again for another 30s

False trip (downstream has brief spike):
  → Circuit OPENS, recovers after 30s HALF-OPEN probe
  → Cost: 30s of elevated error rate for callers
  → Mitigation: tune minVolume (20+ requests) to avoid tripping on 1 outlier

Cascading failure without Circuit Breaker:
  Service A → Service B (slow) → Service C (down)
  C is down → B threads block on C → B thread pool full → A threads block on B
  → A is now also dead
  With CB: B detects C is OPEN immediately → B fails fast → A sees fast error → 
  A's thread pool unaffected → A remains healthy
```

---

## Consistent Hashing

**Problem:** when you add/remove a node in a hash-based sharding scheme, `hash(key) % N` remaps almost all keys — massive rebalancing.

**Solution:** arrange nodes on a virtual ring; each key maps to nearest node clockwise.

```mermaid
flowchart LR
    subgraph ring["Consistent Hash Ring  0 → 2^32"]
        A["Node A<br/>pos: 100"]:::node
        B["Node B<br/>pos: 200"]:::node
        C["Node C<br/>pos: 250"]:::node
        D["Node D<br/>pos: 300"]:::node
    end
    FOO["key 'foo'<br/>position: 90<br/>next CW → Node A"]:::key

    A -->|"CW"| B
    B -->|"CW"| C
    C -->|"CW"| D
    D -->|"CW wraps"| A
    FOO -->|"routes to"| A

    classDef node fill:#f3e8ff,stroke:#9333ea
    classDef key fill:#dbeafe,stroke:#3b82f6
```

**Adding a node:** only keys between new node and predecessor move.
**Removing a node:** only that node's keys move to its successor.
**Virtual nodes:** each physical node gets K virtual positions → more even distribution.

```java
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.TreeMap;
import java.util.Map;

class ConsistentHashRing {
    private final TreeMap<Long, String> ring = new TreeMap<>();
    private final int virtualNodes;

    ConsistentHashRing(int virtualNodes) {
        this.virtualNodes = virtualNodes;
    }

    void addNode(String node) {
        for (int i = 0; i < virtualNodes; i++) {
            ring.put(md5Hash(node + "-" + i), node);
        }
    }

    void removeNode(String node) {
        for (int i = 0; i < virtualNodes; i++) {
            ring.remove(md5Hash(node + "-" + i));
        }
    }

    String getNode(String key) {
        if (ring.isEmpty()) return null;
        long hash = md5Hash(key);
        Map.Entry<Long, String> entry = ring.ceilingEntry(hash);
        return (entry != null ? entry : ring.firstEntry()).getValue();
    }

    private long md5Hash(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] bytes = md.digest(input.getBytes(StandardCharsets.UTF_8));
            long hash = 0;
            for (int i = 0; i < 8; i++) hash = (hash << 8) | (bytes[i] & 0xFF);
            return hash;
        } catch (Exception e) { throw new RuntimeException(e); }
    }
}
```

---

## Consensus Algorithms

**Problem:** how do N nodes agree on a single value when some nodes can crash?

### Raft (simpler to understand than Paxos)

**Three roles:**
- **Leader:** handles all client writes, replicates to followers
- **Follower:** receives replication from leader
- **Candidate:** trying to become leader

**Leader election:**
1. Follower doesn't hear from leader → becomes Candidate, increments term
2. Candidate sends RequestVote RPCs to all nodes
3. Each node votes for first Candidate in this term (can only vote once)
4. Candidate with majority votes becomes Leader

**Log replication:**
1. Client writes to Leader
2. Leader appends to its log, sends AppendEntries to Followers
3. Majority acknowledges → Leader commits, responds to client
4. Next heartbeat tells Followers to commit

**Safety invariant:** a node only wins election if it has the most up-to-date log. Prevents electing stale leaders.

**Used by:** etcd (Kubernetes), CockroachDB, TiKV, Consul

---

## Distributed Locks

### Redis SETNX (Simple)

```java
boolean acquireLock(Jedis jedis, String key, int ttlSeconds) {
    // SET key value NX EX ttl  — atomic
    String result = jedis.set(key, "1", SetParams.setParams().nx().ex(ttlSeconds));
    return result != null;
}

void releaseLock(Jedis jedis, String key) {
    jedis.del(key);
}
```

**Problem:** lock holder crashes after SETNX but before DELETE → lock expires after TTL (OK).
**Problem:** release might delete someone else's lock → use unique value + Lua script:

```lua
-- Atomic check-and-delete
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
```

### Redlock (Multi-node)

Acquire lock on majority (N/2 + 1) of N Redis nodes:

1. Get current time T1
2. Try to acquire on all N nodes with short timeout
3. If acquired on majority and total elapsed < TTL → lock acquired
4. Release on all nodes if failed

---

## Distributed Transactions

### Two-Phase Commit (2PC)

```mermaid
sequenceDiagram
    participant CO as Coordinator
    participant P1 as Participant 1
    participant P2 as Participant 2

    rect rgba(219, 234, 254, 0.5)
        Note over CO,P2: Phase 1 — Prepare
        CO->>P1: PREPARE
        CO->>P2: PREPARE
        P1-->>CO: READY
        P2-->>CO: READY
    end

    rect rgba(220, 252, 231, 0.5)
        Note over CO,P2: Phase 2 — Commit
        CO->>P1: COMMIT
        CO->>P2: COMMIT
        P1-->>CO: ACK
        P2-->>CO: ACK
    end
```

**Problems:** coordinator is SPOF; participants are blocked waiting for Phase 2 decision.

### Saga (Alternative)

Break distributed transaction into local transactions with compensating actions (see messaging.md).

---

## Clock Synchronization

Distributed systems don't share a clock. Two problems:

**Clock skew:** clocks drift apart — NTP keeps them within ~1ms on same LAN.
**Clock drift:** clocks don't advance at the same rate.

### Lamport Timestamps

Logical clock for event ordering:
```
Rule 1: increment clock before each event
Rule 2: on message receive, clock = max(local, received) + 1
```

Guarantees: if A happened before B, then timestamp(A) < timestamp(B).
Limitation: if timestamp(A) < timestamp(B), A might not have caused B.

### Vector Clocks

Each node maintains a vector `[n1_clock, n2_clock, n3_clock]`:
- Increment own component on event
- Merge (take max per component) on message receive

Allows detecting causal relationships and concurrent events.

---

## Failure Patterns

### Failover Strategies

| Strategy | Description | Downtime |
|----------|-------------|---------|
| Active-Passive | Standby takes over on failure | Seconds to minutes |
| Active-Active | Both serve traffic; redirect on failure | Near-zero |
| Hot standby | Replica ready instantly | Seconds |

### Retry with Backoff

```java
<T> T retryWithBackoff(Supplier<T> fn, int maxRetries, double baseDelay) throws Exception {
    Random random = new Random();
    for (int attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return fn.get();
        } catch (TransientException e) {
            if (attempt == maxRetries - 1) throw e;
            // Exponential backoff + jitter
            double delay = baseDelay * Math.pow(2, attempt) + random.nextDouble();
            Thread.sleep((long)(delay * 1000));
        }
    }
    throw new RuntimeException("unreachable");
}
```

**Jitter** prevents thundering herd when N clients all retry simultaneously.

### Circuit Breaker

See [## Circuit Breaker](#circuit-breaker) above for the full section (states, config numbers, implementation, interview talking points).

**TL;DR:** `CLOSED → OPEN (fail fast) → HALF-OPEN (probe) → CLOSED`. Prevents cascading failures when a downstream service is slow or down.

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: Your bank's transfer service detects a network partition between two data centers. The service cannot verify consistent account balances. What should it do?
options:
  - Return 503 Service Unavailable — refuse to process transfers during the partition (CP)
  - Process the transfer on the available DC and sync when the partition heals (AP)
  - Process the transfer but mark it 'tentative' and require manual confirmation afterward
  - Route all traffic to the primary DC and use eventual consistency for balance reads
answer: 0
explain: "For payments, choose CP: refuse to serve rather than risk double-spend or incorrect balances. The cost of incorrect money movement far exceeds the cost of a temporary service outage. This is why payment systems (Stripe, Visa) return errors during infrastructure issues. AP (option B) risks both DCs processing the same transfer independently, destroying balance integrity."
```

```quiz
q: Instagram's 'Like' counter shows 10,042 likes. Due to a network partition, some users see 10,042 and others see 10,038 for 2 minutes. What's the right design choice?
options:
  - CP — return an error rather than show inconsistent like counts during the partition
  - AP — show possibly stale counts; a 4-like discrepancy for 2 minutes is acceptable
  - Block writes to like counters globally until the partition resolves
  - Use strong consistency for reads while allowing eventual consistency for writes
answer: 1
explain: "Like counts are a classic AP use case: a 4-like difference for 2 minutes has zero business impact. The alternative — refusing to show photos or like counts during a DC partition — is a terrible user experience. Social metrics (likes, view counts, follower counts) are always eventually consistent in real systems (Instagram, Twitter, YouTube). The business cost of a brief inconsistency is negligible vs. a service outage."
```

```quiz
q: An e-commerce site has 1 unit left of a limited-edition product. During a network partition, two users simultaneously try to purchase. What's the right design choice?
options:
  - AP — allow both purchases optimistically; handle the oversell in customer service after the fact
  - CP — use a distributed lock or serializable transaction; refuse the second purchase if consistency can't be guaranteed
  - Use eventual consistency with a compensation saga — issue a refund if oversell is detected
  - Implement client-side retry to ensure at-least-once purchase delivery
answer: 1
explain: "Inventory is a CP scenario: overselling a last-unit product is worse than refusing one sale. Implement this with a database-level serializable transaction (SELECT FOR UPDATE on the inventory row) or an optimistic lock (version column; second update fails if version changed). During a network partition, fail the transaction with an error rather than risk both purchases going through."
```

```quiz
q: A user updates their profile picture. For the next 60 seconds, some API servers still return the old picture while others return the new one. What is this and is it acceptable?
options:
  - Linearizability violation — unacceptable, must be fixed with synchronous replication
  - Eventual consistency — typically acceptable for profile data; fix with monotonic read sessions if needed
  - Read-your-writes violation — unacceptable, the user themselves will see stale data
  - Causality violation — the system must implement vector clocks to detect this
answer: 1
explain: Different users seeing slightly different profile pictures for 60 seconds is eventual consistency — acceptable for social profile data. Eventual consistency is the default model for read replicas (async replication from primary). Read-your-writes (option C) is a stronger guarantee that matters for the person who just updated their own profile — route their requests to the primary or sticky session. But other users seeing a briefly stale picture is a non-issue.
```

```quiz
q: A distributed cron job scheduler must ensure that a job fires exactly once across a 10-node cluster. During a network partition, node A and node B both believe they should fire the job. What prevents this?
options:
  - Use Zookeeper/etcd for leader election — only the elected leader fires jobs
  - Use a database with optimistic locking — first update wins, second fails
  - Use AP replication and deduplicate job executions idempotently
  - Set a random jitter on each node so they don't fire at the same time
answer: 0
explain: Zookeeper and etcd are strongly consistent CP systems built for exactly this — distributed coordination and leader election. Only one leader can hold the lock at a time; during a partition, the minority partition cannot acquire the lock (quorum is on the other side). Optimistic locking in a CP database (option B) also works. AP replication with idempotency (option C) only works if the job execution is truly idempotent — many jobs aren't (e.g., sending an email, charging a customer).
```

```quiz
q: "A patient's allergy record is requested by a doctor during a network outage. The system can either: (a) show the last known allergy list (possibly 2 days old), or (b) refuse to show anything until connectivity restores. Which is safer?"
options:
  - Always refuse (b) — a doctor acting on a 2-day-old allergy list could cause patient harm
  - Always show cached (a) — a doctor with potentially stale data is safer than a doctor with no data
  - Show cached with a prominent warning that data may be stale — best of both
  - Block writes but always allow reads from any available replica
answer: 2
explain: "Medical systems typically choose option C: show stale data prominently labeled 'last updated 2 days ago — may not reflect recent changes.' A doctor with partial information can at least see known allergies and is better prepared than having no information. The warning allows them to exercise extra caution. Pure option A is dangerous without a warning (doctor assumes data is current). Pure option B creates dangerous information blackouts where doctors proceed blind."
```

```quiz
q: "Two replicas process writes independently during a partition. When it heals, replica A has {score: 10} and replica B has {score: 15} for the same user. How should the conflict be resolved?"
options:
  - Last-writer-wins (LWW) — take the value with the latest timestamp
  - First-writer-wins — keep the value that was written first
  - Multi-value — keep both values and show a conflict to the user to resolve
  - The answer depends on the semantic meaning — LWW for some fields, merge for others
answer: 3
explain: Conflict resolution is semantic — there's no universal answer. If the score incremented independently on both replicas (each user clicked 'like'), the right resolution is to merge (10 + 5 net increment = 15 total). For a 'last address you entered,' LWW is correct. For a shopping cart (Dynamo paper), merging both carts makes sense. CRDTs encode the semantics into the data structure to allow automatic conflict-free merging. Knowing the right answer requires understanding what the data represents.
```

```quiz
q: You need a consistent snapshot of data across 3 database shards for a financial report. All 3 shards must reflect data as of exactly the same point in time. Which approach achieves this?
options:
  - Read from all 3 shards simultaneously — data written in the same second is consistent enough
  - Implement a distributed snapshot using a global logical timestamp (MVCC across shards)
  - Use strong consistency reads (quorum reads) on each shard independently
  - Drain writes for 5 seconds before the report runs — no new writes = consistent snapshot
answer: 1
explain: Cross-shard consistent snapshots require a global logical timestamp / MVCC. Google Spanner uses TrueTime (GPS clocks) to assign globally ordered timestamps; reads at a specific timestamp return a consistent cross-shard view. CockroachDB and YugabyteDB implement similar global MVCC. Reading shards simultaneously (option A) doesn't work — a write could land on shard 1 after you read it but before you read shard 3, creating an inconsistent snapshot.
```
