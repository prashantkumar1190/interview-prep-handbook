---
id: sd-caching-overview
title: Module 03 — Caching
slug: /system-design/caching/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 03 — Caching

## Why Cache

Reduce latency, reduce load on origin (DB, service), improve throughput. Cache is always a trade-off: speed vs consistency.

## Cache Strategies

**Cache-aside (lazy loading):**
- App checks cache first, on miss reads from DB and populates cache
- Pros: only caches what's needed, resilient to cache failure
- Cons: cold start penalty, potential stale data

**Write-through:**
- Write to cache and DB simultaneously
- Pros: cache always fresh
- Cons: write latency, caches data that may never be read

**Write-behind (write-back):**
- Write to cache immediately, async flush to DB
- Pros: fast writes
- Cons: data loss risk if cache fails before flush

**Read-through:**
- Cache sits in front of DB and handles DB reads itself
- App only talks to cache

## Eviction Policies

| Policy | Evicts | Use When |
|--------|--------|----------|
| LRU (Least Recently Used) | least recently accessed | General purpose |
| LFU (Least Frequently Used) | least accessed overall | Long-lived caches |
| FIFO | oldest entry | Simple, ordered data |
| TTL-based | expired entries | Time-sensitive data |

## Cache Invalidation

"There are only two hard things in CS: cache invalidation and naming things."

**TTL:** expire after fixed time — simple, but stale window  
**Event-driven invalidation:** on write, delete or update cache — complex, need consistency  
**Version keys:** embed version in cache key — no invalidation needed, but storage grows

## Cache Stampede (Thundering Herd)

When a popular cache key expires and thousands of requests hit the DB simultaneously.

**Solutions:**
- Probabilistic early expiration (refresh before TTL expires)
- Mutex: only one request rebuilds the cache, others wait
- Stale-while-revalidate: serve stale while async refresh happens

## CDN

Caches static assets (and sometimes dynamic) at edge nodes near users.  
**Push CDN:** you upload content to CDN proactively  
**Pull CDN:** CDN fetches from origin on first request, caches it

**Cache-Control headers** control CDN and browser caching behavior.

## Redis Specifics

- In-memory, persistent (RDB snapshots + AOF logs)
- Supports strings, lists, sets, sorted sets, hashes, streams
- Sorted sets: O(log n) operations — great for leaderboards, rate limiting with sliding window
- Redis Cluster: auto-sharding across nodes
