---
id: sd-storage-overview
title: Module 02 — Storage
slug: /system-design/storage/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 02 — Storage

## SQL

**When to use:** structured data, complex queries, transactions (ACID), relationships  
**Tradeoffs:** harder to scale horizontally, schema changes are painful at scale

**Indexing:**
- B-tree index: fast range queries, default for most DBs
- Hash index: fast exact lookups, no range queries
- Composite index: order matters — (a, b, c) index helps queries on a, (a,b), (a,b,c) but not (b) alone
- Covering index: index includes all columns the query needs — avoids table lookup

**ACID:**
- Atomicity: all or nothing
- Consistency: DB constraints are always satisfied
- Isolation: concurrent transactions don't interfere
- Durability: committed data survives crashes

## NoSQL

| Type | Examples | Use When |
|------|----------|----------|
| Document | MongoDB, Firestore | Flexible schema, nested data, per-document access |
| Key-Value | Redis, DynamoDB | Simple lookups, caching, session storage |
| Wide-Column | Cassandra, HBase | High write throughput, time-series, event logs |
| Graph | Neo4j | Relationship traversal, social networks, recommendations |

## Replication

**Leader-Follower (Primary-Replica):**
- Writes go to leader, reads from replicas
- Async replication → replicas may lag → stale reads
- Sync replication → consistent but slower writes

**Multi-Leader:** multiple nodes accept writes — conflict resolution is hard  
**Leaderless (Dynamo-style):** quorum reads/writes (R + W > N for consistency)

## Sharding (Horizontal Partitioning)

**Range sharding:** shard by value range — simple, but hotspots if data isn't uniform  
**Hash sharding:** hash key determines shard — even distribution, loses range queries  
**Directory sharding:** lookup service maps key to shard — flexible, single point of failure

**Hotspot problem:** one user/key gets disproportionate traffic. Solutions: add suffix to key, use compound key.

## SQL vs NoSQL Decision Framework

Use SQL when: data is relational, queries are complex, consistency is critical  
Use NoSQL when: schema is flexible or evolving, write throughput is very high, horizontal scale needed from day 1
