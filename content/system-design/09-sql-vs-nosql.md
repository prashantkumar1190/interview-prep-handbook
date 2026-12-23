---
id: sd-sql-vs-nosql
title: SQL vs NoSQL — Decision Guide
slug: /system-design/sql-vs-nosql
track: system-design
prerequisites: []
minutes: 4
tags: []
---

# SQL vs NoSQL — Decision Guide

## Quick Comparison

| Dimension | SQL | NoSQL |
|---|---|---|
| Schema | Fixed (DDL) | Flexible (schema-on-read) |
| Joins & Transactions | Yes — full ACID | Limited — usually single-entity ACID |
| Scaling | Vertical (mostly), read replicas | Horizontal — partition natively |
| Query flexibility | High — arbitrary SQL | Low — optimized for specific access patterns |
| Consistency | Strong by default | Eventual by default (tunable in some) |
| Best for | Relational data, complex queries, reporting | High-scale, flexible schema, predictable access patterns |

---

## NoSQL Families

### Key-Value Store
- **What:** Simple map of key → opaque value. No schema inside the value.
- **Strengths:** Sub-millisecond reads/writes, trivially horizontal, TTL support.
- **Weaknesses:** No query by value contents; no relationships.
- **Use cases:** Sessions, caches, feature flags, rate-limit counters.
- **Examples:** Redis, DynamoDB (KV mode), Memcached.

### Document Store
- **What:** Key → JSON/BSON document. Queryable on fields inside the document.
- **Strengths:** Flexible schema; natural fit for hierarchical/nested data; good secondary indexes.
- **Weaknesses:** Multi-document transactions are hard; no joins; risk of denormalization drift.
- **Use cases:** Product catalogs, user profiles, CMS content, event logs.
- **Examples:** MongoDB, DynamoDB (document mode), Firestore.

### Wide-Column Store
- **What:** Rows with dynamic columns; partitioned by a row key; sorted by clustering key.
- **Strengths:** Excellent write throughput (LSM tree); handles time-series and append-heavy workloads; great for queries by partition key + range.
- **Weaknesses:** Schema is query-driven — you model for queries, not data; no ad hoc queries; operations-heavy.
- **Use cases:** Time-series metrics, IoT data, activity feeds, messaging history.
- **Examples:** Cassandra, HBase, Bigtable.

### Graph Database
- **What:** Nodes + edges as first-class citizens. Traversal is O(1) per hop (not O(n log n) like JOIN).
- **Strengths:** Natural fit for relationship-heavy queries (friends-of-friends, shortest path, recommendations).
- **Weaknesses:** Niche; most queries need an operational graph DB (not just a graph schema); hard to scale horizontally.
- **Use cases:** Social graphs, fraud detection, recommendation engines, knowledge graphs.
- **Examples:** Neo4j, Amazon Neptune, TigerGraph.

---

## Decision Framework

```mermaid
flowchart TD
    Q1{"Multi-row ACID<br/>transactions needed?"}:::question
    SQL["SQL<br/>PostgreSQL / MySQL"]:::sql
    Q2{"Need horizontal write scale<br/>or flexible schema?"}:::question
    SQL2["SQL<br/>still fine"]:::sql
    Q3{"Primary access pattern?"}:::question
    KV["Key-Value<br/>Redis / DynamoDB"]:::nosql
    DOC["Document<br/>MongoDB / Firestore"]:::nosql
    WC["Wide-Column<br/>Cassandra / HBase"]:::nosql
    GRAPH["Graph<br/>Neo4j / Neptune"]:::nosql
    POLY["Polyglot<br/>SQL + NoSQL per use case"]:::nosql

    Q1 -->|YES| SQL
    Q1 -->|NO| Q2
    Q2 -->|NO| SQL2
    Q2 -->|YES| Q3
    Q3 -->|"key lookup + range"| KV
    Q3 -->|"nested / hierarchical"| DOC
    Q3 -->|"append-heavy, time-series"| WC
    Q3 -->|"relationship traversal"| GRAPH
    Q3 -->|"mixed patterns"| POLY

    classDef question fill:#fef9c3,stroke:#eab308
    classDef sql fill:#dcfce7,stroke:#22c55e
    classDef nosql fill:#f3e8ff,stroke:#9333ea
```

---

## When SQL Wins

- Financial data, payments, ledger — ACID non-negotiable
- Complex reporting with arbitrary GROUP BY / JOIN
- Schema is relatively stable and well-understood
- Team is small and doesn't want distributed system complexity
- Data volume fits a single well-spec'd node or a simple primary + read replicas setup

## When NoSQL Wins

- Writes per second will outgrow a single node (> ~10K–50K writes/s sustained)
- Schema will evolve frequently (catalog with heterogeneous products, A/B test configs)
- Access patterns are well-known and narrow (always fetch by userId, always range on timestamp)
- Global distribution with multi-region writes required (Cassandra, DynamoDB global tables)
- Data is inherently non-relational (time series, graphs, caches)

---

## Common Mistakes

| Mistake | Why It Hurts |
|---|---|
| Picking NoSQL because "it scales" | NoSQL requires rigid access pattern design upfront; ad hoc queries become painful |
| Picking SQL for everything at scale | Writes will bottleneck on a single primary; read replicas don't solve write-heavy workloads |
| Ignoring the team's operational capability | Cassandra cluster management is a full-time job; DynamoDB zero-ops is a real advantage |
| Denormalizing too aggressively in NoSQL | Multiple write paths to keep denormalized copies in sync introduces bugs at scale |
| Using a document store as a relational DB | Faking joins in application code is slower and harder to maintain than a real SQL join |

