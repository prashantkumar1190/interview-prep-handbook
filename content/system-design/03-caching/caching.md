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

## Pretest

Guess before you read: trying first, even wrongly, makes the answers stick.

**Q:** A read-heavy service puts a cache in front of its database. Which reads get faster, and which don't?

A: Repeated reads of the same hot keys get faster, because they are served from memory. The first read of a key (a miss) gets slightly slower: it checks the cache, then goes to the database anyway. A cache only pays off when data is read again before it expires or is evicted.

**Q:** Two writers update the database and then the cache, in that order, at the same time. What can go wrong?

A: The steps can interleave so the database ends with the newer value while the cache holds the older one. That stale entry stays wrong until it expires. Many systems delete (invalidate) the cache entry on write instead of updating it, and keep a TTL as a safety net.

**Q:** Your cache holds only 10% of your keys. Why might it still serve 90% of reads?

A: Access is usually skewed: a small set of hot keys gets most of the traffic. Keeping those in the cache covers most reads, and the long tail of rarely read keys goes to the database.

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

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: Your team wants the cache to always reflect the latest database value — when a record is updated in the DB, the cache must be updated simultaneously. Which caching strategy fits?
options:
  - Cache-aside — application updates cache after updating DB
  - Write-through — write to cache and DB simultaneously on every write
  - Write-behind (write-back) — write to cache only, flush to DB asynchronously
  - Read-through — cache reads from DB on miss automatically
answer: 1
explain: "Write-through writes to both cache and DB on every write, so they are always in sync. The tradeoff: every write has double latency (cache + DB), and you cache data you may never read (write amplification). Cache-aside (lazy load) is the most common, but there's a window between DB update and cache invalidation where stale data can be read. Write-behind risks data loss if the cache crashes before flushing."
```

```quiz
q: A popular caching key expires at exactly midnight and 10,000 requests hit simultaneously within 1 second, all missing the cache and hammering the database. This is called what, and what's the best fix?
options:
  - Cache penetration — fix with Bloom filter to reject known non-existent keys
  - "Cache stampede (thundering herd) — fix with mutex lock: only one request rebuilds, others wait"
  - Cache avalanche — fix with jittered TTL so expirations are spread out
  - Hot key problem — fix with key replication across multiple cache nodes
answer: 1
explain: "Cache stampede (thundering herd): a popular key expires, all concurrent waiters miss and hit the DB simultaneously. Fix: mutex lock — when a miss occurs, one thread acquires a lock to rebuild the cache; others wait and get the rebuilt value. Cache avalanche is different — many different keys expire at the same time (fix: jittered TTLs). Cache penetration is requests for non-existent keys (fix: Bloom filter or cache null)."
```

```quiz
q: An attacker floods your API with millions of requests for user IDs that don't exist (e.g., user_id=99999999). Every request misses the cache and hits the database. Best mitigation?
options:
  - Increase cache TTL to reduce the miss window
  - Cache negative results — store a null/404 marker with a short TTL (e.g., 60s)
  - Use write-through caching to pre-populate all possible user IDs
  - Switch to a distributed cache to handle higher miss throughput
answer: 1
explain: "This is cache penetration — requests for keys that never exist in the DB, so they always miss the cache and hit the DB. Fix: cache negative results with a short TTL. The attacker's repeated requests hit the cache (fast) instead of the DB (slow). A Bloom filter is a more memory-efficient alternative: store all existing user IDs; if the filter says the ID doesn't exist, return 404 immediately without hitting the DB."
```

```quiz
q: A news website serves 1M articles. After a full server restart, the cache is empty and the database is overwhelmed. The top 1,000 articles get 90% of all traffic. What problem is this and how do you prevent it?
options:
  - Cache stampede — use mutex locks on restart to prevent simultaneous rebuilds
  - Cache avalanche — pre-warm the cache with the top N articles before routing traffic
  - Cache penetration — cache null values for articles not found in DB
  - Hot key problem — shard the cache and replicate the hot keys across all shards
answer: 1
explain: "Cache avalanche: a large portion of the cache becomes invalid at once (empty after restart, or many keys expiring simultaneously), overwhelming the DB. Prevention: pre-warm the cache before the instance goes live (seed top N items from a cache-warmer process), jitter TTLs (add random ±10% to TTL so keys don't all expire together), and use circuit breakers to protect the DB during warm-up."
```

```quiz
q: A CDN serves static JS/CSS assets for a web app. You just deployed a critical bug fix and need old cached versions to be immediately replaced. Which approach is most reliable?
options:
  - "Set Cache-Control: max-age=0 on the fixed files and wait for CDN to expire"
  - File versioning / content hashing in filenames — app.abc123.js — deploy with new hash
  - Issue a cache purge API call to the CDN to invalidate all /assets/* paths
  - "Use Cache-Control: no-store on all static assets to prevent caching entirely"
answer: 1
explain: "Content-hashed filenames (app.{contenthash}.js) are the gold standard: each deploy produces a new filename, so old cached files and new files coexist in the CDN harmlessly. No purge needed; old HTML references old JS and new HTML references new JS. CDN purge APIs work but have propagation delay, partial rollouts, and cost per invalidation. no-store defeats the purpose of a CDN entirely for static assets."
```

```quiz
q: A Redis cluster has 20 nodes. One key ('leaderboard:global') receives 50,000 reads/second while all others average 500/second. This key is becoming a bottleneck on one node. Best fix?
options:
  - Increase the TTL on the hot key to reduce rebuild frequency
  - Move the hot key to a dedicated Redis node with more memory and CPU
  - Add a random suffix — leaderboard:global:0 through :9 — and read from a random shard
  - Use a write-behind strategy so the key is updated asynchronously
answer: 2
explain: "Hot key problem: one key overwhelms a single shard. Solution: add a random suffix to distribute reads across multiple shards — leaderboard:global:{random 0-9} spreads 50K req/s across 10 keys on potentially 10 different nodes → 5K req/s each. Write to all 10 replicas on update (or fan-out); reads pick a random one. Moving to a dedicated node helps temporarily but doesn't scale horizontally."
```

```quiz
q: An application does GET user → miss → fetch DB → SET cache → return. Concurrently, DELETE user → DELETE DB → DELETE cache. Due to a race, the cache is SET after the DELETE. The deleted user now lives in cache. Best fix?
options:
  - Use a distributed lock around all read-modify-write operations on this key
  - Use versioned cache keys — append the row's updated_at timestamp — stale SET is rejected by TTL
  - Use write-through — always write cache and DB together, never separately
  - Use a short TTL (e.g., 5s) so stale data expires quickly even if the race occurs
answer: 1
explain: "Version-stamped cache keys: include the row's version/updated_at in the key (e.g., user:42:v1703500000). After deletion, the DB version advances; the stale SET writes an old-version key that future reads won't use. Alternatively: always DELETE cache on write instead of SET — delete is idempotent and safe regardless of race. Short TTL mitigates but doesn't prevent: 5 seconds of stale deleted-user data may still be unacceptable."
```

```quiz
q: Which eviction policy should a cache use when it's serving a social media feed where recent posts matter most and old posts are rarely accessed?
options:
  - LRU (Least Recently Used) — evict the entry accessed least recently
  - LFU (Least Frequently Used) — evict the entry with the lowest access count
  - FIFO (First In, First Out) — evict the oldest entry regardless of access
  - Random — evict a random entry when space is needed
answer: 0
explain: LRU (Least Recently Used) is the right choice for recency-biased workloads. In a social feed, users scroll through recent posts; posts from 2 weeks ago are rarely re-accessed. LRU keeps recently-accessed posts (hot) and evicts posts that haven't been viewed in a while (cold). LFU would retain historically popular posts even if nobody has viewed them recently — wrong for feed use cases. Redis defaults to LRU and also offers LFU (use LFU for content that is globally popular regardless of recency).
```
