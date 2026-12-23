---
id: sd-messaging
title: Messaging & Async Patterns
slug: /system-design/messaging
track: system-design
prerequisites: []
minutes: 4
tags: []
---

# Messaging & Async Patterns

## Why Async

- **Decouple producer and consumer** — they don't need to be available simultaneously
- **Absorb traffic spikes** — queue acts as a buffer
- **Retry on failure** — message stays in queue until consumed
- **Fan-out** — one message → multiple consumers
- **Ordering guarantees** — process events in sequence

---

## Message Queue vs Event Stream

| | Message Queue | Event Stream |
|-|--------------|--------------|
| Examples | RabbitMQ, SQS | Kafka, Kinesis |
| Model | Work distribution — message consumed once | Log replay — consumers maintain offset |
| Retention | Deleted after consumption | Retained for N days (configurable) |
| Consumer groups | Competing consumers (one gets message) | Each group reads independently |
| Order | FIFO per queue | Ordered per partition |
| Use when | Tasks (send email, process payment) | Events (audit log, analytics, CDC) |

---

## Kafka Architecture

```
Producer → Topics (partitioned) → Consumer Groups

Topic: "orders"
  Partition 0: [msg1, msg3, msg5, ...]
  Partition 1: [msg2, msg4, msg6, ...]

Consumer Group A: service-a reads partition 0 + 1
Consumer Group B: analytics reads partition 0 + 1 (independently)
```

**Key concepts:**
- **Partition:** unit of parallelism. More partitions → more consumers in a group
- **Offset:** consumer's position in a partition. Committed after processing
- **Consumer group:** N consumers sharing partitions — each partition to one consumer at a time
- **Log compaction:** keep only the latest message per key (useful for state snapshots)

**Delivery semantics:**
| Semantic | How | Use when |
|----------|-----|----------|
| At-most-once | Commit before processing | Logging, low-value events |
| At-least-once | Commit after processing | Most cases; consumer must be idempotent |
| Exactly-once | Transactions + idempotent producer | Payments, deduplication required |

---

## Idempotency

Consumers should handle duplicate messages safely:

```java
void processPayment(Map<String, Object> event) {
    String paymentId = (String) event.get("payment_id");

    // Check if already processed
    if (db.exists("processed_payments", paymentId)) {
        return;   // duplicate, skip
    }

    // Process
    db.charge((String) event.get("user_id"), (BigDecimal) event.get("amount"));
    db.insert("processed_payments", paymentId);
}
```

Use a unique `event_id` / `idempotency_key` for all messages.

---

## Outbox Pattern

Problem: "write to DB and publish to Kafka atomically" — you can't. If Kafka publish fails after DB write, you've lost the event.

```
1. Write to DB + write event to "outbox" table in same transaction
2. Outbox poller reads unpublished events, publishes to Kafka
3. Mark events as published

Write(DB) → Write(outbox) ]  one transaction — atomic
Poller reads outbox → Publish to Kafka → Mark published
```

This guarantees at-least-once delivery of DB changes to Kafka.

---

## Change Data Capture (CDC)

Capture DB changes at the WAL (write-ahead log) level and publish as events:

```
PostgreSQL WAL → Debezium → Kafka topic "db.orders"
                             → Downstream services consume change events
```

**Use cases:**
- Sync data to Elasticsearch (for search)
- Invalidate caches on write
- Feed analytics pipelines
- Audit logs

---

## Common Messaging Patterns

### Fan-Out / Fan-In

```
Publisher → Topic → Consumer A
                  → Consumer B    (fan-out: one message, N consumers)
                  → Consumer C

Consumers A, B, C → Aggregator   (fan-in: N results, one aggregation)
```

### Dead Letter Queue (DLQ)

Messages that fail after N retries go to a DLQ for inspection:

```
Queue → Consumer fails → Retry up to 3x → DLQ
```

Alert on DLQ depth. DLQ messages = bugs or bad data.

### Saga Pattern (Distributed Transactions)

Replace distributed ACID transactions with a sequence of local transactions + compensating actions:

```
Order Saga:
1. Create order (local) → publish "order.created"
2. Reserve inventory (local) → publish "inventory.reserved"
3. Charge payment (local) → publish "payment.charged"

If step 3 fails:
  Compensate: "payment.failed" → release inventory → cancel order
```

**Choreography:** each service listens and reacts (decoupled, harder to debug)
**Orchestration:** a central saga coordinator commands each step (easier to follow, coordinator is SPOF)

---

## Rate Limiting with Queue

Queue can enforce rate limits on downstream systems:

```
API Gateway → Rate limit: 100 req/s per tenant → SQS queue → Workers (10 at a time)
```

This smooths spikes and protects downstream services.

---

## Practice Questions

- Design a notification system that handles 1M sends/day (email, push, SMS)
- How would you ensure exactly-once processing of payments?
- Design a system to sync DB changes to a search index with < 1 second lag
- How do you handle message ordering when you need horizontal scale?
