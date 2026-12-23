---
id: sd-overview
title: System Design
slug: /system-design
track: system-design
prerequisites: []
minutes: 1
tags: []
---

# System Design

## Goal

Design large-scale distributed systems confidently — both for interviews and for real architectural decisions at a senior/staff level.

## Modules

| # | Module | Core Focus |
|---|--------|------------|
| 01 | [Fundamentals](01-fundamentals/README.md) | Scalability, availability, CAP, SLOs |
| 02 | [Storage](02-storage/README.md) | SQL, NoSQL, sharding, replication |
| 03 | [Caching](03-caching/README.md) | Strategies, eviction, CDN, invalidation |
| 04 | [Messaging & Async](04-messaging/README.md) | Kafka, event-driven, outbox pattern |
| 05 | [APIs & Services](05-apis-services/README.md) | REST, GraphQL, gRPC, rate limiting |
| 06 | [Distributed Systems](06-distributed-systems/README.md) | Consistent hashing, transactions, consensus |
| 07 | [Observability](07-observability/README.md) | Metrics, logs, traces, alerting |
| 08 | [Case Studies](08-case-studies/README.md) | End-to-end system designs |

## Approach

For every system design question use this structure:
1. **Clarify requirements** — functional and non-functional (scale, latency, consistency)
2. **Estimate scale** — QPS, storage, bandwidth
3. **High-level design** — boxes and arrows first
4. **Deep dive** — pick 2-3 interesting components and go deep
5. **Identify tradeoffs** — what did you sacrifice and why?

Never jump to solutions. The interviewer is evaluating your thinking process.
