---
id: sd-messaging-overview
title: Module 04 — Messaging & Async
slug: /system-design/messaging/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 04 — Messaging & Async

## Why Async

- Decouple producer from consumer — they don't need to be available simultaneously
- Handle traffic spikes — queue absorbs bursts, consumers process at their own rate
- Enable fan-out — one event → many consumers
- Improve resilience — if downstream fails, messages wait in queue

## Queue vs Stream

| | Queue (e.g. RabbitMQ, SQS) | Stream (e.g. Kafka) |
|--|---------------------------|---------------------|
| Message consumed by | One consumer | Multiple consumer groups |
| After consumption | Deleted | Retained (configurable) |
| Replay | No | Yes |
| Ordering | Per queue | Per partition |
| Use when | Task distribution, job queues | Event sourcing, audit logs, fan-out |

## Kafka Internals

**Topics → Partitions → Offsets**
- Topic: logical channel
- Partition: ordered, append-only log — unit of parallelism
- Offset: position of a message in a partition — consumers track their own offset

**Consumer groups:**
- Each partition consumed by exactly one consumer in a group
- Multiple groups can read the same topic independently
- Scaling: add more partitions + consumers (consumers ≤ partitions per group)

**Retention:** Kafka keeps messages for a configured duration, not until consumed. Consumers can replay.

**At-least-once delivery:** messages may be delivered more than once (consumer crashes after processing but before committing offset). Make consumers idempotent.

## Delivery Guarantees

| Guarantee | Meaning | Risk |
|-----------|---------|------|
| At-most-once | Never duplicated | May lose messages |
| At-least-once | Never lost | May duplicate |
| Exactly-once | Neither | Complex, expensive |

In practice: at-least-once + idempotent consumers = effectively exactly-once

## Event-Driven Architecture Patterns

**Event sourcing:** store events as the source of truth, derive state by replaying  
**CQRS:** separate read and write models — optimize each independently  
**Saga pattern:** distributed transactions via choreography (events) or orchestration (central coordinator)

## Outbox Pattern

Problem: "write to DB and publish event" — if the publish fails after DB write, event is lost.

Solution:
1. Write to DB and an `outbox` table in the same transaction
2. A separate process reads the outbox and publishes to Kafka
3. Mark as published

Guarantees the DB write and event publication are atomic.
