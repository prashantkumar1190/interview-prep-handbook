---
id: sd-caching
title: Caching
slug: /system-design/caching
track: system-design
prerequisites: []
minutes: 5
tags: []
---

# Caching

## Why Cache

Reduce latency, reduce load on origin (DB, service), increase throughput.

**Always a trade-off:** speed vs consistency. A cache is a copy of data — it can go stale.

---

## Cache Hit Ratio

```
Hit ratio = cache hits / (cache hits + cache misses)
```

A hit ratio of 95% means 5% of requests hit the origin. Aim for 90%+ for most caches.

**Why it compounds:** 1M requests/day × 5% miss = 50K requests to your DB. Without cache: 1M DB queries.

---

## Caching Strategies

### Cache-Aside (Lazy Loading)

Application manages the cache manually:

```java
User getUser(String userId) {
    User user = cache.get("user:" + userId);
    if (user == null) {
        user = db.query("SELECT * FROM users WHERE id = ?", userId);
        cache.set("user:" + userId, user, 3600);
    }
    return user;
}
```

**Pros:** only caches what's actually requested; cache failure doesn't break reads
**Cons:** cache miss = 3 operations (read cache, read DB, write cache); initial cold start

### Write-Through

Write to cache and DB simultaneously:

```java
void updateUser(String userId, UserData data) {
    db.update("users", userId, data);
    cache.set("user:" + userId, data, 3600);   // write to cache too
}
```

**Pros:** cache always fresh for recently written data
**Cons:** writes are slower (double write); cache fills with data never re-read

### Write-Behind (Write-Back)

Write to cache immediately, write to DB asynchronously:

```java
void updateUser(String userId, UserData data) {
    cache.set("user:" + userId, data, 3600);
    queue.push(new WriteTask("write_user", userId, data));   // async
}
```

**Pros:** very fast writes; absorbs write bursts
**Cons:** data loss if cache crashes before async write; complexity

### Read-Through

Cache sits in front of DB; cache handles miss automatically (not application code).

**Pros:** application code simpler
**Cons:** cold start; all misses add cache-write latency

---

## Cache Invalidation

The hardest problem in caching: "when is my cached data stale?"

| Strategy | How | Trade-off |
|----------|-----|-----------|
| **TTL (time-to-live)** | Expire after N seconds | Simple; data can be stale for up to TTL |
| **Event-based invalidation** | Publish event on write, delete cache key | Fresh; more complex wiring |
| **Versioned keys** | `user:123:v3` — change key on update | Simple; leaves stale keys unless you sweep |
| **Cache-aside with short TTL** | 60-second TTL, accept brief staleness | Pragmatic for most cases |

---

## Eviction Policies

When cache is full, what gets evicted?

| Policy | Rule | Use when |
|--------|------|----------|
| **LRU** (Least Recently Used) | Evict least recently accessed | General purpose |
| **LFU** (Least Frequently Used) | Evict least frequently accessed | Popular items stay; new items vulnerable |
| **FIFO** | Evict oldest | Streaming/time-window caches |
| **Random** | Evict random | Simple, surprisingly effective |

Redis default: **LRU** (approximation with `maxmemory-policy allkeys-lru`).

---

## Redis Architecture

```
Redis single node: in-memory, single-threaded, ~100K QPS

Redis Sentinel: auto-failover for single leader
Redis Cluster:  horizontal sharding (16384 hash slots across N masters)
```

**Data structures:** String, List, Hash, Set, Sorted Set, Bitmap, HyperLogLog

```java
// Sorted set for leaderboard
jedis.zadd("leaderboard", Map.of("user:123", 1500.0, "user:456", 2300.0));
jedis.zrevrangeWithScores("leaderboard", 0, 9);   // top 10

// Atomic increment (no race condition)
jedis.incr("page_views:homepage");

// Expire
jedis.setex("session:abc", 3600, userId);   // auto-delete after 1 hour
```

---

## CDN (Content Delivery Network)

Edge-cached static assets distributed globally.

```
User (Tokyo) → CDN edge (Tokyo) → Cache hit: serve directly
                                 → Cache miss: origin (US-West) → cache + serve
```

**What to CDN:**
- Static: images, JS, CSS, fonts
- API responses with long TTL (product catalog, pricing)
- Streaming video (HLS segments)

**What NOT to CDN:**
- Personalized responses
- Real-time data
- APIs with authentication

**Cache-Control headers:**
```
Cache-Control: public, max-age=86400     # CDN + browser cache 1 day
Cache-Control: private, max-age=0        # don't cache (user-specific)
Cache-Control: s-maxage=3600, max-age=0  # CDN caches 1hr, browser doesn't
```

---

## Common Cache Problems

### Cache Stampede (Thundering Herd)

A popular key expires → many requests hit origin simultaneously.

**Solutions:**
- **Lock:** first request locks key, others wait for it to populate
- **Probabilistic early expiry:** refresh before expiry with probability proportional to remaining TTL
- **Background refresh:** async refresh before TTL expires

### Cache Penetration

Requests for keys that don't exist in cache OR DB (e.g., attacker querying IDs that don't exist). Every miss hits DB.

**Solutions:**
- **Cache null results:** `cache.set("user:99999", "NULL", ttl=60)`
- **Bloom filter:** fast probabilistic check "does this key definitely not exist?"

### Cache Hotspot

One key gets disproportionate traffic (celebrity user, trending item).

**Solutions:**
- Replicate hot key across N cache nodes: `hot_key:0` through `hot_key:N-1`, read randomly
- Local in-process cache (L1 cache) in each service instance

---

## When to Cache What

| Data | Strategy | TTL |
|------|----------|-----|
| User profile | Cache-aside | 1-5 minutes |
| Product catalog | Write-through | 1 hour+ |
| Session token | Write-through | Session duration |
| DB query results | Cache-aside | Varies |
| Rate limit counter | Redis INCR | Per window (60s) |
| Leaderboard | Sorted set, background refresh | 1 minute |
