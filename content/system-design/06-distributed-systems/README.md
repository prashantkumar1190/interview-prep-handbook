---
id: sd-distributed-systems-overview
title: Module 06 — Distributed Systems
slug: /system-design/distributed-systems/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 06 — Distributed Systems

## Consistent Hashing

**Problem:** when you add/remove nodes from a hash ring, only K/N keys remapped (not all)  
**How it works:** nodes and keys both mapped to a ring; key routes to nearest clockwise node  
**Virtual nodes:** each physical node gets multiple positions → more even distribution

**Use cases:** distributed caches (Memcached), load balancers, Cassandra's data distribution

## Distributed Transactions

**Two-Phase Commit (2PC):**
1. Coordinator asks all participants to prepare (vote)
2. If all vote yes → commit. If any no → abort.

Cons: blocking (coordinator crash leaves participants stuck), not performant

**Saga Pattern:**
- Break transaction into local transactions with compensating actions
- Choreography: services emit events and react to others' events
- Orchestration: central saga orchestrator tells each service what to do

Use saga for long-running business transactions across microservices.

## Consensus (Raft)

Why it matters: distributed systems need agreement — which node is leader? is this write committed?

**Raft basics:**
- Leader election: nodes vote for a candidate, majority wins
- Log replication: leader replicates entries to followers, commits when majority acknowledge
- Term numbers prevent split-brain

You don't implement Raft — but you need to know what problem it solves and why it's needed.

**Used in:** etcd (Kubernetes), CockroachDB, Consul

## Exactly-Once Semantics

Hard to achieve. Common approaches:
- **Idempotency keys:** client includes a unique ID; server deduplicates on retry
- **At-least-once + idempotent processing:** safe to process the same message twice
- **Transactional outbox:** atomic DB write + event publish

## Distributed Locking

**When needed:** mutual exclusion across multiple service instances  
**Redis SETNX:** simple, works for most cases — but lock expiry must be handled carefully  
**Redlock:** Redis multi-node distributed lock — controversial, use ZooKeeper or etcd for correctness guarantees

## Time in Distributed Systems

**Lamport clocks:** logical clocks that capture happens-before relationship  
**Vector clocks:** track causality per node — detect concurrent writes  
**Hybrid Logical Clocks:** combines physical + logical time (used in CockroachDB)

Rule: never use system time to order events across distributed nodes.
