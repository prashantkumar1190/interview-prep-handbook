---
id: sd-fundamentals
title: System Design Fundamentals
slug: /system-design/fundamentals
track: system-design
prerequisites: []
minutes: 4
tags: []
---

# System Design Fundamentals

## Scalability

**Vertical scaling (scale up):** larger machine — CPU, RAM, faster disk
- Simple to implement, no code changes
- Has a ceiling (biggest machine available)
- Single point of failure

**Horizontal scaling (scale out):** more machines of the same type
- Theoretically unlimited
- Requires coordination (load balancer, shared state handling)
- Stateless services scale easily; stateful services are hard

**Stateless vs stateful:**
- Stateless: any instance handles any request → trivially horizontal
- Stateful: requests must go to the right instance → need sticky sessions or shared state store (Redis)
- **Design principle:** push state to a data store, make services stateless

---

## CAP Theorem

In a distributed system, during a **network partition** you must choose:

| Choice | Behavior | Examples |
|--------|----------|---------|
| **CP** (consistent + partition tolerant) | Return error rather than stale data | Banks, inventory systems, HBase |
| **AP** (available + partition tolerant) | Return possibly stale data | DNS, social feeds, Cassandra, DynamoDB |

**CA (consistent + available):** only possible if you assume no partitions — doesn't exist in real distributed systems.

**Practical takeaway:** partitions always happen. The real question is: "is stale data acceptable?"

---

## Consistency Models

From strongest to weakest:

| Model | Guarantee | Cost |
|-------|-----------|------|
| **Linearizable** | Every op appears instantaneous, globally ordered | Highest latency |
| **Sequential** | All ops appear in some global sequential order | High |
| **Causal** | Causally related ops in order; concurrent ops may differ | Medium |
| **Eventual** | All replicas converge eventually | Lowest latency |

Most databases offer something between sequential and eventual.

---

## Availability Math

| Availability | Downtime/Year | Downtime/Month |
|-------------|--------------|----------------|
| 99% | 87.6 hours | 7.3 hours |
| 99.9% (3 nines) | 8.7 hours | 43.8 minutes |
| 99.99% (4 nines) | 52.6 minutes | 4.4 minutes |
| 99.999% (5 nines) | 5.3 minutes | 26 seconds |

**Components in series:** `overall = A1 × A2 × A3` (gets worse)
**Components in parallel:** `overall = 1 - (1-A1)(1-A2)` (gets better)

**Error budget:** 99.9% SLO → 8.7 hours/year budget. Spend it on deployments, experiments, controlled risk.

---

## SLOs, SLAs, SLIs

- **SLI (indicator):** measured metric — "p99 latency is 230ms this week"
- **SLO (objective):** internal target — "p99 latency must stay < 300ms"
- **SLA (agreement):** external contract — "we guarantee p99 < 500ms, or we credit your bill"

Design principle: SLO should be tighter than SLA to leave a buffer.

---

## Reliability Principles

- **MTTR > MTBF:** fast recovery matters more than preventing all failures
- **Graceful degradation:** serve partial functionality rather than full failure
- **Bulkhead pattern:** isolate components so one failure doesn't cascade
- **Circuit breaker:** stop calling a failing downstream service temporarily

---

## Back-of-Envelope Estimation

**Latency numbers:**
| Operation | Latency |
|-----------|---------|
| L1 cache reference | ~1 ns |
| Main memory reference | ~100 ns |
| Read 1 MB from SSD | ~1 ms |
| Read 1 MB from disk | ~20 ms |
| Network round trip (same DC) | ~1 ms |
| Network round trip (cross-continent) | ~150 ms |

**Throughput rules of thumb:**
- 1M requests/day ≈ **12 requests/second**
- 10M requests/day ≈ 120 req/s
- Single DB node: ~1,000-10,000 QPS depending on query type

**Storage estimation:**
- 1 KB × 1 billion = 1 TB
- Average photo: ~300 KB
- Average tweet: ~300 bytes

---

## Five Questions to Answer in Every Design

1. **Where does data live?** (storage choice — SQL, NoSQL, blob)
2. **How does it scale?** (what's the bottleneck, how to remove it)
3. **What breaks and how do we recover?** (failure modes, retry logic)
4. **How consistent does it need to be?** (strong vs eventual)
5. **How do we know it's working?** (metrics, tracing, alerting)

---

## Load Balancing Algorithms

| Algorithm | When to use |
|-----------|-------------|
| Round robin | Equal-capacity backends, simple |
| Weighted round robin | Different-capacity backends |
| Least connections | Long-lived connections (WebSocket, gRPC) |
| IP hash | Need session affinity |
| Random | Simple, works well at scale |

Layer 4 (transport) vs Layer 7 (application):
- L4: faster, can't inspect content
- L7: can route by URL/header, SSL termination, smarter routing
