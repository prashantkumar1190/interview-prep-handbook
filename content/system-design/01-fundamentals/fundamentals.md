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

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: A fintech startup CTO says 'we should use microservices from day 1 to be ready to scale.' You have 3 engineers and no live customers. What's your recommendation?
options:
  - Agree — microservices allow each service to be developed independently and scale separately
  - Recommend a modular monolith — simpler to develop, debug, and deploy with a small team; refactor to microservices when scale demands it
  - Recommend serverless functions — zero infrastructure management, pay per request
  - Recommend a 3-service split (API, background jobs, DB) — minimal microservices without full complexity
answer: 1
explain: "'Start with a monolith, extract microservices when you have specific scaling bottlenecks' is the consensus advice from engineering leaders at Shopify, Stack Overflow, and others who survived premature microservices. The cost of microservices with 3 engineers: distributed tracing, service discovery, network serialization, independent deployments, authentication between services, testing complexity. A modular monolith (clear internal module boundaries) gives fast iteration now and can be split later when you know which parts need independent scaling. Martin Fowler calls premature microservices an 'antipattern.'"
```

```quiz
q: A checkout service must call an external payment processor (PSP). The PSP takes 2–8 seconds to respond. Should the checkout service call the PSP synchronously or asynchronously?
options:
  - Synchronously — the user expects to know immediately if their payment succeeded
  - Asynchronously — publish to a queue, return HTTP 202 Accepted immediately; notify the user when payment completes
  - Synchronously with a 10-second timeout — if PSP doesn't respond, return an error
  - Asynchronously only for payments above $1,000; synchronously below $1,000
answer: 1
explain: "Async is the right pattern for 2–8 second external calls: return 202 Accepted immediately with an order ID, enqueue the payment processing job, then notify the user via webhook/email/push when done. This prevents: (1) holding HTTP connections open for 8 seconds × many concurrent checkouts, (2) cascading timeouts if the PSP is slow. Modern checkout flows (Amazon, Shopify) use this pattern. Synchronous (option A) ties up server threads for 2–8 seconds and fails badly under load."
```

```quiz
q: "A news feed reads 100 posts from 500 people a user follows. 1% of accounts have 10M+ followers. Fan-out on write (pre-compute) vs fan-out on read (compute at read time): which approach suits this system?"
options:
  - Fan-out on write exclusively — pre-computed feeds are always O(1) to read
  - Fan-out on read exclusively — avoids the write amplification of writing to 10M feeds
  - Hybrid — fan-out on write for regular users (<10K followers), fan-out on read for celebrity accounts
  - Fan-out on write with debouncing — batch writes for high-follower accounts into 1-minute windows
answer: 2
explain: "Instagram, Twitter, and Facebook use a hybrid approach: pre-compute (fan-out on write) for regular users (fast reads, manageable write amplification), but for celebrities (10M+ followers), writing to 10M user feeds on each post is too expensive. Celebrity posts are fetched on read (fan-out on read) and merged with the pre-computed feed of non-celebrity follows. Pure fan-out on write for a 10M-follower account = 10M writes per post — unacceptable write amplification."
```

```quiz
q: A database primary replicates to 5 read replicas. Synchronous replication waits for all 5 replicas to confirm before acking. Asynchronous replication acks immediately and replicates in the background. Which should a financial ledger use?
options:
  - Synchronous to all 5 — a committed write must be durable on all replicas; losing data is unacceptable
  - Asynchronous — the write latency improvement (eliminating 5 round trips) outweighs the risk
  - Semi-synchronous — wait for 1 replica to confirm, then async for the other 4 (MySQL semi-sync replication)
  - Synchronous for writes over $10,000; asynchronous for smaller transactions
answer: 2
explain: "Semi-synchronous (option C) is the production answer for financial ledgers: wait for at least 1 replica to confirm (data exists in 2 places even if primary crashes), then replicate asynchronously to the other 4. Pure synchronous to 5 replicas means every write waits for the slowest replica — terrible latency and availability (if any replica is slow, all writes slow down). Pure async risks losing the primary's last N uncommitted writes if it crashes. MySQL semi-sync and PostgreSQL's synchronous_standby_names = '1' implement this."
```

```quiz
q: An e-commerce platform stores user addresses in a Users table. An order confirmation email should show the shipping address at the time of ordering, not the user's current address. How do you handle this?
options:
  - Look up the address from Users table at email-send time — always use latest data
  - Normalize the data — orders should reference Users and show current address
  - Denormalize — copy the address into the Orders table at order creation time; it's immutable per order
  - Use event sourcing — reconstruct the address from the event log at the time the order was placed
answer: 2
explain: "Denormalization is correct here: an order's shipping address is an immutable fact at the time of purchase — it shouldn't change if the user later moves. Copy the full address (street, city, zip, country) into the Orders table at creation. This is not a 'bug' — it's intentional domain modeling: orders have their own shipping address entity, not a reference to the current user address. This is the standard approach used by every e-commerce platform."
```
