---
id: sd-fundamentals-overview
title: Module 01 — Fundamentals
slug: /system-design/fundamentals/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 01 — Fundamentals

## Scalability

**Vertical scaling:** bigger machine — simple, has a ceiling, single point of failure  
**Horizontal scaling:** more machines — complex, theoretically unlimited, needs coordination

**Stateless vs stateful services:**
- Stateless: any instance handles any request → easy to scale horizontally
- Stateful: requests must route to the right instance → hard to scale, avoid where possible

## Availability vs Consistency

**Availability:** system responds to every request (maybe with stale data)  
**Consistency:** every read gets the most recent write

**CAP Theorem:** in a distributed system, during a network partition you must choose between consistency and availability. CA systems (no partition tolerance) only exist in theory.

- CP systems (banks, inventory): consistency over availability — better to return an error than stale data
- AP systems (social feeds, DNS): availability over consistency — stale data is acceptable

## Reliability

**MTTR** (Mean Time To Recovery) is often more important than MTBF (Mean Time Between Failures)  
Build for fast recovery, not just prevention.

## SLOs, SLAs, SLIs

- **SLI** (Service Level Indicator): actual measured metric (e.g. p99 latency = 230ms)
- **SLO** (Service Level Objective): internal target (e.g. p99 latency < 300ms)
- **SLA** (Service Level Agreement): external contract with penalty if violated

**Error budgets:** if SLO is 99.9% uptime, you have 8.7 hours/year of allowed downtime. Spend it on deployments, experiments, risk.

## Back-of-Envelope Estimation

Memorize these:
- 1 million requests/day ≈ 12 requests/second
- 1 KB * 1 billion = 1 TB
- Read from memory: ~100 ns | SSD: ~100 µs | Disk: ~10 ms | Network round trip: ~150 ms
- Average HTTP request: 1-10 KB

## Key Design Decisions to Always Address

1. Where does data live? (storage choice)
2. How does it scale? (horizontal/vertical, what's the bottleneck)
3. What breaks and how do we recover? (failure modes)
4. How consistent does it need to be? (strong vs eventual)
5. How do we know it's working? (observability)
