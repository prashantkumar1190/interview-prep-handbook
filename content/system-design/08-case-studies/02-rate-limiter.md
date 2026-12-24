---
id: sd-case-studies-rate-limiter
title: Rate Limiter
slug: /system-design/case-studies/rate-limiter
track: system-design
prerequisites: []
minutes: 14
tags: []
---

# Rate Limiter

> **Interview Prompt:** "Design a rate limiter that can be used as middleware in a distributed system."

---

## Requirements

### Functional Requirements
- Limit the number of requests a client (by user ID, IP, or API key) can make in a time window
- Return HTTP 429 Too Many Requests when limit exceeded
- Support multiple rules: per-user, per-IP, per-endpoint, global
- Rules configurable without redeployment (e.g., 100 req/min for free tier, 10,000 req/min for paid)
- Throttle gracefully — include `Retry-After` header

### Non-Functional Requirements
- **Latency:** rate limit check must add < 1ms to request path
- **Availability:** if the rate limiter is unavailable, fail open (allow requests) rather than block all traffic
- **Consistency:** eventual consistency is acceptable — slight over-counting is OK; massive under-counting is not
- **Scale:** 10M requests/sec globally across all services

---

## Scale Estimation

| Metric | Value |
|---|---|
| Global RPS | 10M req/sec |
| Rate limit checks | 10M/sec → Redis must handle 10M ops/sec |
| Rules stored | ~100K client rules |
| Data per rule | ~100 bytes → 10 MB total (fits in RAM) |
| Redis cluster size | 10M ops/sec / 100K ops/sec per node = ~100 nodes (sharded) |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    REQ(["<b>Incoming Request</b><br/><small>HTTP/HTTPS with headers:<br/>X-API-Key, Authorization JWT,<br/>X-Forwarded-For (source IP)</small>"])

    AG["<b>API Gateway</b><br/><small>TLS termination · JWT validation<br/>Injects user context into request<br/>Calls rate limiter BEFORE routing<br/>Hot-reloads rules from Config Service</small>"]

    subgraph MIDDLEWARE["Rate Limiter Middleware"]
        KEY["<b>Extract Identity Key</b><br/><small>Priority: API key &gt; user_id &gt; IP<br/>Per-endpoint rules (GET ≠ POST)<br/>Key format: rate:{id}:{endpoint}</small>"]
        TB["<b>Token Bucket Algorithm</b><br/><small>tokens = min(N, prev + elapsed × rate)<br/>State: {tokens, last_refill} in Redis<br/>Memory: O(1) per user (constant!)<br/>Allows controlled bursting</small>"]
        SW["<b>Sliding Window Log</b><br/><small>ZADD key score=now member=uuid<br/>ZREMRANGEBYSCORE 0 (now - window_ms)<br/>ZCARD → count in current window<br/>Memory: O(requests_in_window) per user</small>"]
        KEY --> TB
        KEY --> SW
    end

    REQ --> AG
    AG --> MIDDLEWARE

    TB --> RC[("<b>Redis Cluster</b><br/><small>Atomic Lua script = no TOCTOU race<br/>6 nodes: 3 shards × 2 replicas<br/>Key TTL = window_size (auto-cleanup)<br/>100K ops/sec per node · 10M/sec total</small>")]
    SW --> RC

    RC -->|"tokens &gt; 0 / count &lt; limit"| ALLOW(["<b>Route to Upstream Service</b><br/><small>Headers added to response:<br/>X-RateLimit-Limit: 100<br/>X-RateLimit-Remaining: N<br/>X-RateLimit-Reset: epoch_ts</small>"])
    RC -->|"tokens == 0 / count &gt;= limit"| DENY(["<b>429 Too Many Requests</b><br/><small>Retry-After: 30<br/>Body: {error: rate_limit_exceeded,<br/>retry_after: 60}</small>"])

    CFG["<b>Config Service</b><br/><small>Polls Rules DB every 30s<br/>Pushes to all Gateway instances<br/>Zero-downtime rule updates<br/>Example: POST /checkout → 10/min</small>"] -->|hot-reload rules| AG
    DB[("<b>Rules DB (Postgres)</b><br/><small>Stores: {endpoint, limit, window_sec,<br/>algorithm, tier} per client/key<br/>~100K rules · 10MB total in RAM</small>")] --- CFG

    style REQ fill:#dbeafe,stroke:#3b82f6
    style AG fill:#e0e7ff,stroke:#6366f1
    style KEY fill:#f3e8ff,stroke:#9333ea
    style TB fill:#f3e8ff,stroke:#9333ea
    style SW fill:#f3e8ff,stroke:#9333ea
    style RC fill:#fef9c3,stroke:#eab308
    style ALLOW fill:#dcfce7,stroke:#22c55e
    style DENY fill:#fee2e2,stroke:#ef4444
    style CFG fill:#f3e8ff,stroke:#9333ea
    style DB fill:#dcfce7,stroke:#22c55e
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| Algorithm | Sliding Window Log | Accurate; no boundary spike; memory-proportional to request count | Fixed Window: **boundary spike problem** (2× limit in 1ms); Token Bucket: harder to reason about analytically |
| Token Bucket | Also valid (burst use-cases) | Allows controlled bursting; constant O(1) memory per user | Fixed Window: spike problem makes it unsuitable for strict limits |
| State store | Redis (centralized) | Atomic INCR/ZADD shared across all app instances; O(1) | Local in-process: state not shared — requests routed to different servers see different counts |
| Atomicity | Redis Lua script | Lua runs atomically on Redis — check + increment as one operation; no race | Two separate commands (GET then INCR): **TOCTOU race condition** — two threads both see "under limit" simultaneously |
| Deployment | Gateway (global) + per-service (defense in depth) | Gateway catches broad abuse; services protect against internal failures | Gateway only: single point of failure; per-service only: rules duplicated, hard to change globally |

### Numbers to Remember

- **Fixed window spike**: a user can send **2× the limit** in 1ms if window resets at :00 (send 100 at :59.999, then 100 at :00.001) — this is the exam trap
- **Sliding Window Log** memory: **O(N)** per user where N = requests in window (can be large for high-volume users)
- **Token Bucket** memory: **O(1)** per user (just stores: `tokens` and `last_refill_time`)
- **Redis ZADD** for sorted set: **O(log N)** per request
- Typical API limits: **100 req/min** per user; **10,000 req/min** per IP

### Interview Talking Points

- **"What's wrong with Fixed Window?"** — The boundary spike. Window resets at :00. User sends 100 req at :59 and 100 req at :01 — that's 200 requests in 2 seconds, double the intended rate limit.
- **"How do you make Redis operations atomic?"** — Lua script: `local c = redis.call('INCR', key); if c == 1 then redis.call('EXPIRE', key, 60) end; return c`. Runs as a single atomic transaction. No TOCTOU.
- **"What headers do you return on a rate-limited response?"** — `X-RateLimit-Limit: 100`, `X-RateLimit-Remaining: 23`, `X-RateLimit-Reset: 1735000000` (epoch), `Retry-After: 30` on `429 Too Many Requests`.
- **"What if the rate limiter service goes down?"** — **Fail open** for user-facing APIs (allow requests, log the miss). **Fail closed** for sensitive endpoints (payments, auth). Configurable per-route policy.
- **"How do you rate-limit across data centers?"** — Each DC has its own Redis. Accept slight over-counting rather than adding cross-DC latency. For global hard quotas, use an async sync mechanism with eventual consistency.

### API Design

```
(Applied transparently as middleware — not a user-facing API)

Internal check endpoint (service-to-service):
  GET /internal/ratelimit/check?key={user_id|ip|api_key}&route={route_name}
  200: { "allowed": true, "remaining": 73, "limit": 100, "reset_at": 1735000060 }
  200: { "allowed": false, "retry_after": 30 }

Admin API — manage rules (hot-reload, no restart needed):
  POST /api/v1/admin/ratelimit/rules
    Body: { "key_type": "user_id", "route": "/api/checkout", "limit": 10, "window_sec": 60, "algorithm": "sliding_window" }
    201: { "rule_id": "r_abc123" }

  PUT /api/v1/admin/ratelimit/rules/{rule_id}
    Body: { "limit": 20 }
    200: { "effective_immediately": true }

Headers returned on EVERY response:
  X-RateLimit-Limit: 100
  X-RateLimit-Remaining: 23
  X-RateLimit-Reset: 1735000060   (Unix epoch of window reset)

Headers returned ONLY on 429:
  Retry-After: 30
```

### Failure Scenarios

```
Redis Cluster DOWN
  → Configurable per-route fail policy:
    fail open  → allow request; log the miss (user-facing APIs, search, reads)
    fail closed → return 429 (sensitive APIs: /checkout, /transfer, /auth)
  → Redis Cluster RF=2 per shard; single node failure = no impact
  → Full cluster outage: ops alert fires; most user-facing routes continue via fail open

Lua Script Error (Redis OOM, script timeout)
  → Catch exception; default to ALLOW (never block users on internal errors)
  → Log error rate; alert if >1% of requests return Lua errors
  → Fix Redis resource issue; Lua script is idempotent — safe to retry

Rules DB DOWN
  → Each Rate Limiter instance caches rules locally (last known state, 5-min TTL)
  → New rule changes are not applied until DB recovers
  → Acceptable: rules change rarely; brief stale-rules window is OK

Rate Limiter Instance DOWN (one of N instances)
  → LB routes to other instances; zero user impact
  → Sliding window state lives in Redis (not in-process) → no state loss

Clock Skew Between App Servers
  → All timestamp comparisons use Redis server time (ZADD uses Redis TIME command)
  → Client clocks are irrelevant; Redis is the single time authority
```

### Scaling Strategy

```
PHASE 1: Centralized (<100K req/sec)
  → Single Redis Cluster (6 nodes) behind all app instances
  → Gateway-level rate limiting only
  → Works for most web applications

PHASE 2: Regional Redis (~1M req/sec)
  → Deploy Redis cluster per AWS region (us-east, eu-west, ap-south)
  → Each region handles its own traffic; no cross-region latency
  → Accept slight over-counting across regions (rarely an issue in practice)
  → Global hard quota enforcement via async sync (monetary transactions only)

PHASE 3: Hybrid local + Redis (~10M req/sec)
  → Local in-memory counter per app instance (super fast, O(1))
  → Sync to Redis every 100ms in batches (single INCRBY instead of INCR per request)
  → Trade-off: each node may allow up to (limit × num_instances) in a sync window
  → Use pure Redis for sensitive routes; local counter only for non-critical limits
```

### Flow Summary

```mermaid
flowchart LR
    REQ([Request]) --> AG["API Gateway
Rate Limiter Middleware"]
    AG --> RC[("Redis Cluster
sliding window counters")]
    RC -->|ALLOW| SVC["Backend Service"]
    RC -->|DENY| ERR(["429 Too Many Requests"])
    CFG["Config Service"] --> DB[("Rules DB
Postgres")]
    DB -->|hot-reload rules| AG
    style REQ fill:#dbeafe,stroke:#3b82f6
    style AG fill:#e0e7ff,stroke:#6366f1
    style RC fill:#fef9c3,stroke:#eab308
    style SVC fill:#f3e8ff,stroke:#9333ea
    style CFG fill:#f3e8ff,stroke:#9333ea
    style DB fill:#dcfce7,stroke:#22c55e
    style ERR fill:#fee2e2,stroke:#ef4444
```

**Component responsibilities:**
- **API Gateway:** enforces rate limits before routing; runs rate limiter middleware inline
- **Rate Limiter Middleware:** reads/writes counter to Redis; checks against rule thresholds
- **Redis Cluster:** stores counters; sharded by client ID for horizontal scale
- **Config Service:** manages rate limit rules; pushes updates to limiters via pub/sub
- **Rules DB:** durable storage for rate limit policies

---

## Deep Dives

### 1. Algorithms

#### Fixed Window Counter
```
Window: 00:00–01:00
Key: "user:123:2024-01-01-00:00"
Counter: INCR → if > limit → 429

                     ✓ limit=5     window resets
                     req 1,2,3,4,5 → OK
                     req 6 → 429
```
**Problem:** Burst at window boundaries — 5 at 00:59 + 5 at 01:01 = 10 in 2 seconds despite limit of 5/min.

---

#### Sliding Window Log
Store timestamp of every request in a sorted set. Count entries in `[now - window, now]`.
```java
boolean isAllowed(String userId, int limit, int windowSeconds) {
    String key = "log:" + userId;
    long now = System.currentTimeMillis();
    long cutoff = now - (windowSeconds * 1000L);

    Pipeline pipe = jedis.pipelined();
    pipe.zremrangeByScore(key, 0, cutoff);        // remove old entries
    pipe.zadd(key, now, String.valueOf(now));      // add current timestamp
    Response<Long> count = pipe.zcard(key);
    pipe.expire(key, windowSeconds);
    pipe.sync();

    return count.get() <= limit;
}
```
- Pros: perfectly accurate; no boundary burst
- Cons: O(n) storage per user (all timestamps stored); at high QPS, memory-intensive

---

#### Sliding Window Counter (hybrid) — Best practical choice
```
Smooth the fixed window by interpolating the previous window's count:

current_count = current_window_count + previous_window_count × (1 - elapsed_ratio)

If window = 60s, 30s elapsed → elapsed_ratio = 0.5
previous had 80 reqs, current has 30:
rate = 30 + 80 × 0.5 = 70 → allow if limit=100, deny if limit=60
```
- O(1) storage (just two counters per key)
- Approximate but accurate enough for most rate limiting needs

---

#### Token Bucket
```
bucket = { tokens: MAX_TOKENS, last_refill: timestamp }

refill_rate = MAX_TOKENS / WINDOW

on request:
  tokens_to_add = (now - last_refill) * refill_rate
  current_tokens = min(MAX_TOKENS, bucket.tokens + tokens_to_add)
  if current_tokens >= 1:
    allow, tokens -= 1
  else:
    deny
```
- Allows bursts up to MAX_TOKENS
- Naturally smooths traffic over time
- Used in real APIs (AWS, Stripe)

---

### 2. Redis Implementation — Atomic Operations

The critical challenge: read-then-write must be atomic (race condition otherwise).

**Using Lua script (runs atomically on Redis):**
```lua
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local current = tonumber(redis.call('GET', key) or '0')
if current >= limit then
    return 0  -- deny
end
redis.call('INCR', key)
redis.call('EXPIRE', key, window)
return 1  -- allow
```

This runs atomically — no race condition between checking and incrementing.

---

### 3. Distributed Rate Limiting

**Problem:** With multiple gateway nodes, each has its own Redis connection. How to enforce a global limit?

**Option A: Centralized Redis** — all nodes talk to one Redis cluster. Simple, accurate, but Redis is SPOF.

**Option B: Local + sync** — each node tracks locally, syncs with peers every 100ms. Fast (local read), eventually consistent (slight over-counting window).

**Option C: Per-node quota** — divide global quota by number of nodes. Node gets 100/10 = 10 req/sec. Simple, but doesn't handle hot nodes.

**Winner: Centralized Redis** with async replication to replicas for reads. Writes (INCR) go to primary, reads can tolerate slightly stale counts from replica. If Redis is down: fail open (allow all requests) with an alert.

---

### 4. Rule Hierarchy

```
Global limit:    1,000,000 req/min
Per-service:     100,000 req/min (per API)
Per-user (paid): 10,000 req/min
Per-user (free): 100 req/min
Per-IP:          1,000 req/min (spam protection)
```

Check all applicable rules; deny if any exceeded. Use Redis pipeline to batch all rule checks into one round trip.

---

### 5. Response Headers

```http
HTTP/1.1 429 Too Many Requests
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1700000060
Retry-After: 30
```

Clients use these to implement backoff. Required for any public API.

---

## Data Model

```
Redis keys:
  ratelimit:{user_id}:{window_start}  → counter (expires at window_end)
  ratelimit:ip:{ip}:{window_start}    → counter
  ratelimit:key:{api_key}:{window_start} → counter

PostgreSQL (rules config):
  rate_limit_rules:
    id          UUID
    entity_type VARCHAR(20)  -- 'user', 'ip', 'api_key', 'global'
    entity_id   VARCHAR(255) -- NULL for global
    endpoint    VARCHAR(255) -- NULL for all endpoints
    limit       INTEGER
    window_sec  INTEGER
    tier        VARCHAR(20)  -- 'free', 'paid', 'enterprise'
    created_at  TIMESTAMPTZ
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Algorithm | Sliding window counter | Token bucket | Simpler, O(1) storage, accurate enough |
| Storage | Redis | In-process memory | Shared across distributed nodes |
| Atomicity | Lua script | MULTI/EXEC transaction | Lua is atomic and faster |
| On Redis failure | Fail open | Fail closed | Availability > strict limiting |
| Config storage | Postgres + pub/sub | Etcd / Zookeeper | Postgres simpler; rules change rarely |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What granularity? Per-user, per-IP, per-API-key, or all three?
2. What's the time window — per second, per minute, per day?
3. Hard limit (stop immediately) or soft limit (queue overflow)?
4. Should it be a separate service, or middleware in the API gateway?
5. What happens if the rate limiter service is down — fail open or fail closed?
6. Do different user tiers (free/paid) have different limits?

### Expect from the interviewer (they will probe these)

1. **"What algorithm do you use?"** → Sliding window counter; explain its boundary advantage over fixed window; mention token bucket for burst tolerance
2. **"How do you handle the race condition between read and increment?"** → Lua script on Redis; runs atomically, no TOCTOU bug
3. **"How do you handle multiple data centers?"** → Each DC has its own Redis cluster with per-DC quota; or replicate with eventual consistency and accept slight over-counting
4. **"What if Redis goes down?"** → Fail open (allow requests); circuit breaker pattern; alert on-call; local in-process fallback with coarser granularity
5. **"Fixed window vs sliding window — what's the attack?"** → Burst at boundary: 5 req at :59 + 5 at :01 = 10 in 2 seconds despite 5/min limit; sliding window prevents this
6. **"How do you change limits without redeployment?"** → Config service writes to Postgres; pushes to limiter nodes via Redis pub/sub; limiters hot-reload rules
7. **"How do you rate limit distributed across 50 gateway nodes?"** → Centralized Redis; each node does INCR atomically; global counter is authoritative
8. **"Token bucket vs leaky bucket?"** → Token bucket allows bursts; leaky bucket smooths output at constant rate — leaky bucket is better for protecting a downstream service, token bucket is better for clients
9. **"What headers do you return on 429?"** → `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After` — industry standard, enables client backoff
10. **"How do you rate limit by user AND by IP?"** → Both keys checked in same Redis pipeline; if either exceeds limit, deny

### Design variants

- **"Rate limit by cost, not count"** → Each request has a "cost" (expensive AI queries = 10 credits, simple GET = 1); decrement token bucket by cost not by 1
- **"Make rate limiting as fast as possible"** → Move check to edge/CDN layer (Cloudflare Workers); sub-millisecond; global Redis cluster with regional replicas
- **"Support adaptive rate limiting"** → Dynamically tighten limits based on backend service health (error rate, latency); implement via circuit breaker pattern

## Timed practice

Design a rate limiter that throttles API requests. It should support multiple algorithms and work in a distributed environment.

### Requirements (5 min)

What granularity? Per user? Per IP? Per endpoint? Hard vs soft limits?

- [ ] Limit at user level, IP level, or API key level — clarify which
- [ ] Hard limit (drop) vs soft limit (delay) — default hard
- [ ] Algorithms: Token Bucket (burst) vs Sliding Window (accurate)
- [ ] Distributed: rules must be consistent across app server cluster
- [ ] Return HTTP 429 on exceed with Retry-After header; add < 5ms latency to hot path

### Estimation (3 min)

Focus on Redis ops per request and counter memory footprint.

- [ ] 1 Redis GET + 1 SET per request at minimum
- [ ] Redis: single-digit ms latency, 100K+ ops/sec per node
- [ ] Counter memory: 1 int64 × N active keys — tiny even at 10M active users
- [ ] Rules config: small (KB), load from DB on start, cache in memory with TTL refresh
- [ ] No heavy storage — counters are ephemeral; timestamps only for sliding log

### API Design (4 min)

The rate limiter is middleware — not a client-facing API. Focus on response contract and config API.

- [ ] Middleware: intercepts every request before handler; returns 429 or passes through
- [ ] Response headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset
- [ ] 429 body: {error: "rate_limit_exceeded", retryAfter: <secs>}
- [ ] Rules config API: GET/PUT /rules/{userId} for ops to adjust limits
- [ ] Rules format: {limit: 100, windowSec: 60, algorithm: "sliding_window"}

### Data Model (5 min)

Sketch Redis data structures for each algorithm.

- [ ] Token Bucket: Redis hash {tokens, lastRefill} per user; atomic update with Lua
- [ ] Fixed Window: INCR key="user:{id}:{window_start}", EXPIRE to window end
- [ ] Sliding Window Log: ZADD key score=timestamp, ZCOUNT to count in range
- [ ] Sliding Window Counter: two adjacent fixed-window counters + interpolation
- [ ] Rules storage: rules DB (Postgres) → pulled at startup, cached in memory, TTL 60s

### High-Level Design (10 min)

Middleware layer, Redis for shared state, rules fetched from config service.

- [ ] Rate limiter middleware: deployed on each app server or as sidecar/API gateway plugin
- [ ] Redis cluster for shared counters — shard by user_id
- [ ] Lua script for atomic check-and-increment (single roundtrip, no race)
- [ ] Rules service: PostgreSQL source → app-local in-memory cache with periodic refresh
- [ ] Fallback: if Redis is down, fail open (allow) or closed (deny) — explicit policy

### Deep Dive (13 min)

Race conditions, Lua scripts, algorithm internals, cluster mode, failure.

- [ ] Race condition: Lua script on Redis (EVAL) atomically reads and writes in single op
- [ ] Sliding window math: count = prev_window_count × (1 - elapsed/window) + curr_count
- [ ] Redis WATCH/MULTI/EXEC alternative — but Lua is simpler and lower-latency
- [ ] Redis cluster sharding: hash slot on user_id; cross-slot ops impossible (use hash tags)
- [ ] Multi-tier limits: per-second + per-minute + per-day — middleware checks all
- [ ] Leaky Bucket for outbound rate limiting: smooths bursts at cost of variable latency

### Bottlenecks & Trade-offs (5 min)

Name the trade-off and your choice.

- [ ] Fail open vs fail closed: fail open for external API (UX); fail closed for financial ops
- [ ] Accuracy vs performance: Sliding Window Log = exact but memory-heavy; Counter = approximate but fast
- [ ] Centralized vs distributed: single Redis = consistent but SPOF; cluster = HA at ops cost
- [ ] Algorithm choice: Token Bucket for burst-tolerant APIs; Sliding Window for exact SLAs
- [ ] Hard vs soft: hard limit is simpler; soft (queue + delay) adds complexity for marginal UX gain
