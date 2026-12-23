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

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: "After an order is placed, 5 downstream services need to react: inventory, shipping, billing, notifications, and analytics. Each service must process every order exactly once. Best architectural choice?"
options:
  - Kafka topic — each downstream service has its own consumer group, reads independently
  - SQS queue per service — 5 separate queues, order service fans out to all 5
  - Synchronous REST calls — order service calls all 5 services on each order
  - Redis pub/sub — fast in-memory fanout to all subscribers
answer: 0
explain: "Kafka's consumer group model is perfect for this: publish one order event to one Kafka topic; each of the 5 services has its own consumer group and reads the topic independently. Each service gets every message exactly once per group. If a service goes down, it resumes from its offset when it comes back — no message loss. Redis pub/sub doesn't persist messages — if a subscriber is down when the event fires, it misses it."
```

```quiz
q: A background job processor distributes video transcode tasks across 50 worker nodes. Workers crash occasionally; unfinished tasks must be retried automatically. Best fit?
options:
  - Kafka — assign partitions to workers; each partition processes one task at a time
  - SQS — task queue with visibility timeout; workers poll, process, delete; unfinished tasks become visible after timeout
  - Redis pub/sub — fast fanout ensures all workers see every task
  - Direct HTTP call from coordinator — round-robin to workers, retry on timeout
answer: 1
explain: "SQS (and similar message queues: RabbitMQ, GCP Pub/Sub) is purpose-built for this: a worker polls, receives a task with a visibility timeout (task is invisible to other workers during processing), processes it, then deletes it. If the worker crashes, the visibility timeout expires and the task becomes visible again for another worker — automatic retry. Kafka can also work but is optimized for event streams, not task queues. Redis pub/sub has no persistence or retry."
```

```quiz
q: A mobile app sends 10M push notifications per day to APNs (iOS) and FCM (Android). What component sits between your backend and APNs/FCM?
options:
  - Synchronous REST call to APNs/FCM directly from the notification trigger handler
  - A message queue (SQS/Kafka) → notification worker pool that calls APNs/FCM asynchronously
  - A WebSocket connection from each device to your backend for direct server-push
  - A CDN edge node that pre-caches notifications and delivers on next app open
answer: 1
explain: The notification trigger should write to a queue immediately (fast, decoupled), and a pool of workers consumes from the queue and makes the actual APNs/FCM API calls. This decouples throughput spikes from your trigger handler, allows retry on APNs/FCM rate limits, and buffers bursts. Direct synchronous calls (option A) block the trigger handler thread and don't handle APNs/FCM failures well. CDNs don't deliver push notifications.
```

```quiz
q: 80% of your e-commerce users are in Asia. All static assets are stored in S3 in us-east-1. Asian users report 3–5 second load times for images. Quickest fix?
options:
  - Upgrade the S3 bucket to a higher storage tier for faster transfers
  - Put a CDN (CloudFront, Cloudflare) in front of S3 — edge PoPs near Asia serve cached assets
  - Replicate the S3 bucket to ap-southeast-1 and route Asian users via DNS geolocation
  - Compress all images to WebP and serve via HTTP/2 to reduce payload size
answer: 1
explain: "CDN is the right fix: a CDN like CloudFront has edge PoPs in Asia (Tokyo, Singapore, Seoul) that cache the S3 assets. After the first user request warms the edge cache, all subsequent Asian users get assets from a nearby PoP — typically <50ms instead of ~200ms cross-Pacific. Manual S3 replication (option C) requires application-level routing and cache invalidation complexity. Compression (option D) helps but doesn't solve round-trip latency for many small requests."
```

```quiz
q: An API gateway must enforce rate limits consistently across 100 application servers. When a user hits 1,000 req/min, any app server should reject the 1,001st request. What makes this possible?
options:
  - Each server independently tracks request counts — no cross-server coordination needed
  - A shared Redis cluster stores per-user counters; all servers check/increment the same key
  - The load balancer tracks per-user request counts and throttles at the LB layer
  - Each server uses a local token bucket; occasional inconsistency is acceptable
answer: 1
explain: Rate limiting across a distributed cluster requires shared state. A Redis cluster stores per-user counters (or token bucket state) atomically via Lua scripts. All 100 servers increment the same Redis key on each request — if the counter exceeds the limit, any server will see it and reject. Per-server counting (options A, D) means users can send up to 1,000 req/min × 100 servers = 100,000 req/min before being throttled — useless.
```

```quiz
q: A user's browser needs real-time updates as other users edit a shared Google Docs-style document. Updates come in every 100–500ms per active editor. Best transport mechanism?
options:
  - HTTP long polling — client holds request open until server has an update
  - WebSockets — bidirectional full-duplex connection, low overhead per message
  - Server-Sent Events (SSE) — server pushes a one-way stream over HTTP
  - HTTP polling every 100ms — simple REST GET requests at high frequency
answer: 1
explain: WebSockets are designed for high-frequency bidirectional real-time communication. After the initial handshake, messages are framed with 2–10 bytes overhead each (vs. full HTTP headers ~300–1000 bytes per request). For 100–500ms update frequency with both server-to-client (others' edits) and client-to-server (your edits) traffic, WebSocket is ideal. SSE (option C) is one-way (server → client only). HTTP polling at 100ms generates 10 req/sec with full HTTP overhead each time.
```

```quiz
q: An API server reads the full file into memory, processes it, then writes to S3. Files can be up to 5 GB. At 100 concurrent uploads, the servers run out of memory. Best fix?
options:
  - Increase server memory from 8 GB to 64 GB to handle more concurrent uploads
  - Issue presigned S3 URLs — client uploads directly to S3, bypassing the API server
  - Stream the upload to S3 using multipart upload — API server never holds the full file in memory
  - Use a CDN to cache the upload endpoint and distribute the memory load
answer: 1
explain: "Presigned S3 URLs are the standard solution: the API server generates a time-limited presigned URL for the client, then the client uploads directly to S3. The API server is completely bypassed during the upload — zero memory impact regardless of file size or concurrency. This also offloads bandwidth from the API server to S3's infrastructure. Streaming/multipart upload (option C) is better than loading everything into memory but the API server still handles the full bandwidth."
```

```quiz
q: Two microservices need to communicate. Service A calls Service B to validate an order. If Service B is down, Service A must immediately fail the order (not queue it for later). Which pattern fits?
options:
  - Asynchronous messaging (Kafka) — Service A publishes, Service B consumes independently
  - Synchronous REST or gRPC call with a circuit breaker — Service A blocks waiting for Service B
  - Request-reply via a message queue — Service A sends message, waits for reply message
  - Event sourcing — Service B processes events from a shared event log
answer: 1
explain: When Service A requires a synchronous response from Service B before it can proceed — and must fail immediately if B is down — this is a synchronous dependency. Use a direct HTTP/REST or gRPC call with a circuit breaker. If Service B doesn't respond, the circuit breaker opens and Service A returns an error immediately. Async messaging (option A) is for fire-and-forget or workflows where A doesn't need an immediate answer.
```
