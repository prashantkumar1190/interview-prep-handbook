---
id: sd-case-studies-distributed-message-queue
title: Distributed Message Queue (Design Kafka / RabbitMQ)
slug: /system-design/case-studies/distributed-message-queue
track: system-design
prerequisites: []
minutes: 8
tags: []
---

# Distributed Message Queue (Design Kafka / RabbitMQ)

## Requirements

**Functional:**
- Producers publish messages to named topics
- Consumers subscribe to topics and receive messages
- Support multiple independent consumer groups (each group gets all messages)
- At-least-once delivery guarantee
- Messages retained for configurable duration (default 7 days)
- Support message ordering within a partition

**Non-functional:**
- 1M messages/sec write throughput
- P99 write latency < 10ms
- Horizontal scalability (add brokers without downtime)
- Fault tolerance: no data loss with RF=3
- Consumer lag visibility (know if consumers are behind)

## Scale Estimation

| Metric | Value |
|---|---|
| Write throughput | 1M msg/sec |
| Avg message size | 1 KB |
| Total write bandwidth | 1 GB/sec |
| Retention | 7 days |
| Total storage | 7 days × 1 GB/sec = ~600 TB |
| Partitions/topic (avg) | 32 |
| Read throughput | 10× writes (multiple consumer groups) |

## Architecture Diagram

```mermaid
flowchart TD
    P["Producers\nbatch, async, partition-key routing"]

    subgraph BC ["Broker Cluster"]
        B1["Broker 1\ntopic-A partition 0 leader\ntopic-A partition 1 follower"]
        B2["Broker 2\ntopic-A partition 1 leader\ntopic-A partition 0 follower"]
        B3["Broker 3\ntopic-A partition 2 leader\ntopic-A partition 1 follower"]
    end

    ZK["ZooKeeper / KRaft\nbroker metadata, leader election\nconsumer group offsets"]

    subgraph CG ["Consumer Groups"]
        GA["Group A — 3 consumers\neach owns one partition"]
        GB["Group B — 2 consumers\nreceives all messages independently"]
    end

    P --> BC
    BC --> ZK
    ZK --> CG

    style P fill:#4A90D9,color:#fff
    style ZK fill:#9B59B6,color:#fff
    style B1 fill:#27AE60,color:#fff
    style B2 fill:#27AE60,color:#fff
    style B3 fill:#27AE60,color:#fff
    style GA fill:#F39C12,color:#fff
    style GB fill:#F39C12,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Storage | Append-only segment files on disk (sequential I/O) | In-memory queue (RabbitMQ style) | Sequential disk write ≈ sequential memory write (OS page cache); disk enables replay + 7-day retention |
| Ordering | Ordered within partition; unordered across partitions | Global ordering | Global ordering = single partition = no scale; partition-level ordering sufficient for most use cases |
| Consumer model | Pull (consumers poll brokers) | Push (broker pushes to consumers) | Pull: consumer controls pace (backpressure); push: broker must track consumer state = complex at scale |
| Offset management | Consumer commits offsets to broker after processing | Broker auto-acks on delivery | Consumer commit: at-least-once (consumer can re-process on crash); auto-ack: at-most-once (message lost on crash) |
| Replication | Leader-follower per partition (RF=3); leader handles all reads+writes | Multi-leader | Leader-follower: simple consistency; follower=hot standby; leader election on failure (< 30s) |

### Numbers to Remember

- **1M msg/sec** write throughput across 32 partitions = **31K msg/sec/partition**
- **Segment files:** 1 GB each; older segments deleted when retention exceeded (7 days / 600 TB)
- **Page cache:** Kafka relies on OS page cache; keep broker RAM = hot data size (~32 GB)
- **Consumer group:** each partition assigned to exactly 1 consumer in the group; max parallelism = partition count
- **At-least-once:** consumer must commit offset AFTER processing (not before)
- **ISR (In-Sync Replicas):** `acks=all` → producer waits until all ISR replicas have the message

### Interview Talking Points

1. **"How does Kafka achieve 1M msg/sec throughput?"**
   → Four techniques: (1) Append-only sequential writes (sequential disk I/O ≈ 500 MB/s vs random I/O ≈ 50 MB/s). (2) OS page cache (write to memory, kernel flushes to disk). (3) Zero-copy: `sendfile()` syscall skips user-space → directly disk-to-socket. (4) Batching: producer batches 1000 messages into one network request.

2. **"What is a partition and why does it matter?"**
   → Partition = ordered, immutable log. Each partition has exactly one leader broker. Parallelism = number of partitions (you can't have more consumers than partitions in a group). Partition key (e.g., user_id) ensures related messages go to same partition → preserve order for a user.

3. **"What's the difference between at-least-once and exactly-once?"**
   → At-least-once: consumer crashes after processing but before committing offset → replays message → processed twice. Exactly-once: requires idempotent producer (sequence numbers dedup) + transactional API (atomic write + offset commit in one transaction). Kafka supports exactly-once since 0.11 — but adds ~10% latency overhead.

4. **"What if a consumer falls behind?"**
   → Consumer lag = max_offset - committed_offset per partition. Monitored via `kafka-consumer-groups.sh` or Kafka metrics (JMX). Alert on lag > N messages. Solution: add more consumers (up to partition count) or increase consumer throughput. Kafka retains messages regardless — consumer can catch up.

5. **"How does Kafka differ from RabbitMQ?"**
   → Kafka: log-based, consumers pull at their own pace, messages retained (replayable), partition ordering, horizontal scale to TB/day. RabbitMQ: queue-based, broker pushes, messages deleted after ack, flexible routing (exchanges/bindings), better for task queues with routing logic. Kafka = event streaming; RabbitMQ = task queue.

### API Design

```
(Kafka uses a binary TCP protocol — not HTTP. This describes the logical operations.)

Producer API:
  ProducerRecord {
    topic: "user-events",
    key: "user_id_123",        (determines partition; same key → same partition → ordered)
    value: bytes,              (your message payload)
    headers: {...},            (optional metadata)
    timestamp: long
  }

  producer.send(record, callback)
    - acks=0: fire-and-forget (fastest, can lose messages)
    - acks=1: leader ack (default; loses messages if leader crashes before replication)
    - acks=all: all ISR replicas ack (safest; use for important events)

Consumer API:
  consumer = KafkaConsumer(
    topics=["user-events"],
    group_id="analytics-service",
    auto_offset_reset="earliest",    (or "latest")
    enable_auto_commit=False         (manual commit for at-least-once)
  )

  while True:
    records = consumer.poll(timeout_ms=100)
    for record in records:
      process(record.value)
      consumer.commit()              (commit AFTER processing)

Admin API:
  GET  /topics                       (list all topics)
  POST /topics/{name}?partitions=32&replication_factor=3
  GET  /consumer-groups/{group}/lag  (per-partition offset lag)
  GET  /topics/{name}/offsets        (earliest, latest, by-timestamp)
  DELETE /topics/{name}              (dangerous: irreversible)
```

### Failure Scenarios

```
Broker (Leader) Crashes
  → ZooKeeper/KRaft detects heartbeat timeout (~30s)
  → Leader election: one of the ISR followers becomes new leader
  → Producers: retry with backoff; re-connect to new leader (from ZK metadata)
  → Consumers: re-fetch partition metadata; reconnect to new leader
  → Messages in ISR are safe (RF=3 means 2 more replicas have all committed messages)
  → Messages in-flight but not replicated to ISR: may be lost (depends on acks setting)

ZooKeeper (Cluster Coordinator) DOWN
  → Running brokers continue serving existing topics (no new leader elections)
  → New topic creation / partition rebalancing fails
  → KRaft (Kafka Raft, since Kafka 3.3) eliminates ZooKeeper dependency entirely
  → Mitigation: ZooKeeper 3-node quorum (1 node failure = no impact)

Consumer Crash Mid-Processing
  → Uncommitted offset: broker re-delivers messages from last committed offset
  → Consequence: at-least-once; messages processed twice → consumer must be idempotent
  → Idempotency: use message key as dedup key; skip if already in DB

Disk Full on Broker
  → Oldest segments deleted to free space (retention policy triggers early)
  → Alert: when disk > 80% full
  → Mitigation: S3 Tiered Storage (Kafka 3.6+) — move old segments to S3, keep hot data on disk
```

### Scaling Strategy

```
PHASE 1: 10K msg/sec, 10 GB/day retention
  → 3 brokers, 1 partition per topic
  → Single ZooKeeper node

PHASE 2: 1M msg/sec, 600 TB/7-day retention
  → 32+ brokers, 32 partitions per topic
  → ZooKeeper 3-node quorum (or switch to KRaft)
  → OS page cache tuned: 32 GB RAM per broker for hot partition data
  → Producer batching: linger.ms=5, batch.size=64KB (reduce network round-trips)
  → Consumer parallelism: num_consumers = num_partitions

PHASE 3: Multi-datacenter (LinkedIn / Uber scale)
  → MirrorMaker 2.0: async replication between DCs (active-active or active-passive)
  → Tiered storage (S3): keep 7 days hot on disk, 1 year cold on S3
  → Cruise Control: auto-rebalance partitions across brokers for even disk/CPU distribution
```

### Flow Summary

```
WRITE (Producer):
  Producer: serialize message → compute partition = hash(key) % num_partitions
  → Accumulate in batch buffer (linger.ms window)
  → Send batch to partition leader broker
  → Leader appends to segment file (sequential write, O(1))
  → Replicates to ISR followers (async or sync depending on acks)
  → Returns offset to producer on ack

READ (Consumer):
  Consumer: fetch partition metadata from ZK/broker
  → Connect to partition leader
  → FETCH request: topic=X, partition=0, offset=last_committed
  → Leader reads from segment file (zero-copy: sendfile() to socket)
  → Consumer processes records
  → Consumer commits offset back to broker (__consumer_offsets topic)

REBALANCE (Consumer Group):
  New consumer joins group → Group Coordinator triggers rebalance
  → All consumers in group: pause consuming, revoke partitions
  → Group Coordinator assigns partitions (range or round-robin)
  → Consumers resume from committed offsets on newly assigned partitions
```

---

## Deep Dives

### 1. Log Segment File Structure

```
Topic: user-events, Partition: 0, Broker: 1

/data/kafka/user-events-0/
  00000000000000000000.log       (segment: offsets 0 → 999,999)
  00000000000000000000.index     (sparse index: offset → byte position)
  00000000000000000000.timeindex (sparse index: timestamp → offset)
  00000000001000000000.log       (segment: offsets 1M → 1,999,999)
  ...

Binary format per message:
  [offset: 8 bytes][message_size: 4 bytes][CRC: 4 bytes]
  [magic: 1 byte][attributes: 1 byte][timestamp: 8 bytes]
  [key_length: 4 bytes][key: variable][value_length: 4 bytes][value: variable]
```

### 2. Zero-Copy Read Path

```
Normal read (3 copies):
  Disk → Kernel buffer → User buffer (read()) → Socket buffer (write())

Zero-copy via sendfile():
  Disk → Kernel buffer → Socket buffer  (DMA transfer, no CPU copy)
  → 2× throughput for sequential reads
```
