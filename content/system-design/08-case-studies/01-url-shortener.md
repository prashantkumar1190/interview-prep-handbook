---
id: sd-case-studies-url-shortener
title: URL Shortener
slug: /system-design/case-studies/url-shortener
track: system-design
prerequisites: []
minutes: 14
tags: []
---

# URL Shortener

> **Interview Prompt:** "Design a URL shortening service like bit.ly or TinyURL."

---

## Requirements

### Functional Requirements
- Given a long URL, generate a unique short URL (e.g., `short.ly/abc123`)
- Redirect users from short URL to original long URL
- Short URLs should be as short as possible (≤ 7 characters)
- Support optional custom aliases (`short.ly/my-brand`)
- Short URLs expire after a configurable TTL (or never)
- Track click analytics (count, timestamp, geo, device)

### Non-Functional Requirements
- **Scale:** 100M URLs created/day; 10:1 read/write ratio → 1,150 writes/sec, 11,500 reads/sec
- **Latency:** redirect must be < 10ms (cached); create < 100ms
- **Availability:** 99.99% — a failed redirect is a broken link for the original publisher
- **Durability:** short→long mappings must never be lost
- **Storage:** ~18 TB over 5 years (URL avg 100 bytes × 100M/day × 365 × 5)

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Writes/sec | 100M / 86,400 | ~1,150 |
| Reads/sec | 10:1 ratio | ~11,500 |
| Storage/day | 100M × 100 bytes | 10 GB |
| Storage/5yr | 10 GB × 365 × 5 | ~18 TB |
| Cache size (top 20% URLs = 80% traffic) | 11,500 × 86,400 × 20% × 100 bytes | ~20 GB/day |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    C(["<b>Client</b><br/><small>Browser or mobile app<br/>POST /shorten · GET /{code}<br/>CDN edge checked first on redirect</small>"]) -->|POST /shorten| LB
    C -->|GET /code| CDN
    CDN{"<b>CDN Edge Cache</b><br/><small>TTL: 24h (URLs go cold after ~24h)<br/>HIT: 302 redirect in ~5ms<br/>MISS: forwards to Load Balancer</small>"} -->|HIT 302 ~5ms| R(["<b>302 Redirect</b><br/><small>Always 302 — never 301<br/>Browser won't cache (analytics preserved)<br/>Location: {long_url} header</small>"])
    CDN -->|MISS| LB["<b>Load Balancer</b><br/><small>L7 (Nginx / ALB)<br/>Routes POST→Write, GET→Redirect<br/>Health checks every 10s</small>"]
    LB --> AG["<b>API Gateway</b><br/><small>TLS termination · JWT auth<br/>Rate limit: 100 req/min/key (Redis token bucket)<br/>Routes by HTTP method and path</small>"]
    AG -->|POST| WS["<b>Write Service</b><br/><small>3 stateless instances<br/>1. Base62(UUID) → 6-char short code<br/>2. INSERT PostgreSQL (UNIQUE constraint)<br/>3. Warm Redis cache + publish Kafka</small>"]
    AG -->|GET| RS["<b>Redirect Service</b><br/><small>20 stateless instances (read-heavy)<br/>1. Redis O(1) lookup (~0.1ms on HIT)<br/>2. MISS: PostgreSQL fallback + warm cache<br/>Returns 302 always — never 301</small>"]
    WS --> RC[("<b>Redis Cluster</b><br/><small>6 nodes · 3 shards × 2 replicas<br/>Key: short_code → long_url, TTL=24h<br/>Warm on write, LRU eviction<br/>Also: custom alias lock via SETNX</small>")]
    WS --> PG[("<b>PostgreSQL</b><br/><small>Primary + 2 read replicas<br/>urls: short_code UNIQUE INDEX<br/>Source of truth for all mappings<br/>Handles ~10K reads/sec per replica</small>")]
    WS --> KF[["<b>Kafka · 3 brokers</b><br/><small>click_events topic · 7-day retention<br/>Decouples redirect from analytics<br/>Write returns before Kafka publish<br/>At-least-once delivery to consumers</small>"]]
    RS -->|O1 lookup| RC
    RC -->|MISS| PG
    RS --> KF
    KF --> CH[("<b>ClickHouse</b><br/><small>Columnar analytics DB<br/>click_events: code, ts, country, referrer<br/>100x faster aggregations vs PostgreSQL<br/>Serves /stats/{code} API endpoint</small>")]
    KF --> CS["<b>Counter Service</b><br/><small>Redis INCR per short_code (O(1))<br/>Real-time click count display<br/>Batch-syncs to PostgreSQL every 60s<br/>Separate from redirect path (async)</small>"]
    style C fill:#dbeafe,stroke:#3b82f6
    style CDN fill:#e0e7ff,stroke:#6366f1
    style LB fill:#e0e7ff,stroke:#6366f1
    style AG fill:#e0e7ff,stroke:#6366f1
    style WS fill:#f3e8ff,stroke:#9333ea
    style RS fill:#f3e8ff,stroke:#9333ea
    style RC fill:#fef9c3,stroke:#eab308
    style PG fill:#dcfce7,stroke:#22c55e
    style KF fill:#fee2e2,stroke:#ef4444
    style CH fill:#dcfce7,stroke:#22c55e
    style CS fill:#fef9c3,stroke:#eab308
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| Short code format | Base62, 6 chars | 56.8B unique IDs; URL-safe characters; human-readable | UUID: 36 chars (ugly in URL); MD5 hash: collision risk; sequential: guessable |
| Redirect type | **302** (temporary) | Analytics still work; can update destination anytime | **301** (permanent): browser caches it forever — clicks stop hitting your server, you lose all analytics |
| Primary DB | PostgreSQL | ACID ensures no duplicate codes; simple schema; foreign keys | Cassandra: overkill (no duplicate prevention); DynamoDB: harder to enforce uniqueness |
| Cache | Redis (write-behind warm) | O(1) lookup; per-key TTL built-in; warm on write to avoid cold-start miss | Memcached: no per-key TTL; CDN: doesn't work for user-generated dynamic URLs |
| ID generation | DB auto-increment | Simple; sequential; Base62(id) = short code — deterministic | UUID: random, can't derive short code predictably; pre-generated pool: extra complexity |

### Numbers to Remember

- `62^6` = **56.8 billion** unique 6-char codes (plenty for years)
- Redis TTL: **24h** (80% of redirects happen within 24h of creation — after that, most URLs go cold)
- Read:Write ratio: **100:1** (redirects dominate)
- 100M redirects/day → **~1,160 RPS** average, **~5,000 RPS** peak
- Storage: 1M new URLs/day × 500 bytes = **~500 MB/day** → ~180 GB/year (small, stays on one DB)

### Interview Talking Points

- **"Why 302 and not 301?"** — 301 is cached by browsers permanently. After the first visit, the redirect never hits your server again. You lose all click analytics and can never update or invalidate the destination. Always use 302.
- **"What if Redis fails?"** — Redis is a cache, not the source of truth. Fall back to PostgreSQL. Latency goes from <1ms to ~5ms — still fine. The system degrades gracefully, not catastrophically.
- **"How do you handle custom aliases?"** — Add a `custom_code` column. On write: check uniqueness with a unique constraint, insert with the user-provided code. Conflict → return 409.
- **"How do you prevent spam/abuse?"** — Rate limit by API key at the gateway. Maintain a Redis SET of banned domains; check on write before persisting.
- **"How do you scale beyond one DB?"** — PostgreSQL handles ~10K writes/sec easily. If you outgrow it: use a distributed ID generator (Snowflake) so each DB shard generates non-colliding IDs without coordination.

### API Design

```
POST /api/v1/shorten
  Body:    { "url": "https://example.com/very-long-path", "alias"?: "my-brand", "ttl_days"?: 30 }
  201:     { "short_url": "short.ly/abc123", "code": "abc123", "expires_at": "2027-01-14T00:00:00Z" }
  400:     Invalid URL format
  409:     Alias already taken
  422:     URL on denylist (malware/spam domain)
  429:     Rate limit exceeded (100 req/min per API key)

GET /{code}
  302:     Location: https://original-long-url.com   (always 302, never 301)
  404:     Short code not found
  410:     URL has expired (expires_at < NOW())
  429:     Rate limited (abuse on specific code)

GET /api/v1/stats/{code}       [auth required — must own URL]
  200:     {
             "total_clicks": 1234,
             "clicks_today": 56,
             "top_countries": [["US", 400], ["IN", 200], ["DE", 150]],
             "top_referrers": [["twitter.com", 300], ["direct", 200]],
             "clicks_by_hour": [12, 8, 3, ...]   // last 24h
           }

DELETE /api/v1/urls/{code}     [auth required]
  204:     Soft delete — sets expires_at = NOW()
  403:     Not the owner
```

### Failure Scenarios

```
Redis Cluster DOWN
  → Redirect Service falls back to PostgreSQL read replicas
  → Latency degrades: <1ms → ~5ms (still within 10ms SLA)
  → No data loss; cache auto-rebuilds from DB on recovery
  → Alert fires; Redis auto-restart; most requests succeed via DB fallback

PostgreSQL Primary DOWN
  → Writes fail (Write Service returns 503)
  → Reads continue from Redis (cached) + PostgreSQL replicas
  → Failover: pg_auto_failover promotes Replica 1 to primary in ~30s
  → Impact window: ~30s of write failures; 0 read failures for cached URLs

Kafka DOWN
  → Write Service: DB write succeeds; just skip Kafka publish (try-catch)
  → Redirect Service: redirect still works; skip click-event publish
  → Analytics lags until Kafka recovers; no click data lost if Kafka has replication
  → Option: local buffer in Write Service with exponential retry

Write Service instance DOWN
  → LB health check detects failure in <10s, stops routing there
  → Remaining 2 of 3 instances absorb the load
  → K8s auto-restarts the failed pod; zero user impact

CDN Edge DOWN (one region)
  → Requests fall back to origin (LB → API Gateway)
  → Popular redirect latency: ~5ms → ~50ms (still fast)
  → Other CDN POPs unaffected
```

### Scaling Strategy

```
PHASE 1: Current (1,160 writes/sec, 11,500 reads/sec)
  → 3 Write Service instances
  → 20 Redirect Service instances
  → 1 PostgreSQL primary + 2 read replicas
  → 6-node Redis cluster (3 shards)
  → Handles ~15K RPS comfortably

PHASE 2: 10× growth (11,600 writes/sec, 115,000 reads/sec)
  → Scale Redirect Service to 50 instances (stateless — just add pods)
  → Add 2 more PostgreSQL read replicas (total: 1 primary + 4 replicas)
  → Expand Redis to 9-node cluster (3×3 or 4 shards)
  → CDN absorbs majority of repeat redirects (cache hit rate ~80%)
  → No DB sharding needed yet

PHASE 3: 100× growth (116,000 writes/sec)
  → DB sharding: shard by first char of short_code (8 shards to start)
  → Each shard has its own Redis cluster
  → Write Service uses consistent hashing to route INSERT to correct shard
  → Redirect Service routes GET to correct shard
  → Consider: Snowflake ID generator per shard (replace auto-increment)
```

### Flow Summary

```mermaid
flowchart LR
    subgraph CREATE["CREATE flow"]
        C1([Client]) --> WS1["<b>Write Service</b><br/><small>Generates Base62(UUID) short code<br/>INSERT PostgreSQL (UNIQUE constraint)<br/>Warms Redis cache on creation</small>"]
        WS1 --> DB1[("<b>PostgreSQL</b><br/><small>Source of truth for all URL mappings<br/>short_code UNIQUE INDEX<br/>Primary + 2 read replicas</small>")]
        WS1 -.->|async warm| RC1[("<b>Redis Cache</b><br/><small>Key: short_code → long_url, TTL 24h<br/>LRU eviction · 6-node cluster<br/>~0.1ms lookup vs ~5ms DB</small>")]
        WS1 -.->|analytics| KF1[["<b>Kafka</b><br/><small>click_events topic · 7-day retention<br/>Does not block write response<br/>At-least-once to consumers</small>"]]
    end
    subgraph REDIRECT["REDIRECT flow"]
        C2([Client]) --> RS["<b>Redirect Service</b><br/><small>Stateless · 20 instances<br/>Hot path: Redis O(1) lookup<br/>Returns 302 always (never 301)</small>"]
        RS -->|HIT 302| RC2[("<b>Redis</b><br/><small>Serves ~80% of redirect traffic<br/>TTL matches URL expiry<br/>~0.1ms p99</small>")]
        RS -.->|MISS| DB2[("<b>PostgreSQL</b><br/><small>Fallback for cache miss<br/>Adds ~5ms latency<br/>Warms Redis after fetch</small>")]
        DB2 -.->|update| RC2
    end
    subgraph ANALYTICS["ANALYTICS flow"]
        KF2[["<b>Kafka</b><br/><small>Receives click events async<br/>Buffers burst traffic<br/>Fan-out to multiple consumers</small>"]] --> AC["<b>Analytics Consumer</b><br/><small>Reads click_events topic<br/>Writes to ClickHouse in batches<br/>At-least-once processing</small>"]
        AC --> CH[("<b>ClickHouse</b><br/><small>Columnar store for aggregations<br/>click by country, referrer, hour<br/>100x faster than PostgreSQL for analytics</small>")]
        KF2 --> CS["<b>Counter Service</b><br/><small>Redis INCR per short_code (O(1))<br/>Real-time click counter<br/>Syncs to DB every 60s</small>"]
    end
    style C1 fill:#dbeafe,stroke:#3b82f6
    style C2 fill:#dbeafe,stroke:#3b82f6
    style WS1 fill:#f3e8ff,stroke:#9333ea
    style RS fill:#f3e8ff,stroke:#9333ea
    style AC fill:#f3e8ff,stroke:#9333ea
    style CS fill:#f3e8ff,stroke:#9333ea
    style DB1 fill:#dcfce7,stroke:#22c55e
    style DB2 fill:#dcfce7,stroke:#22c55e
    style CH fill:#dcfce7,stroke:#22c55e
    style RC1 fill:#fef9c3,stroke:#eab308
    style RC2 fill:#fef9c3,stroke:#eab308
    style KF1 fill:#fee2e2,stroke:#ef4444
    style KF2 fill:#fee2e2,stroke:#ef4444
```

**Component responsibilities:**
- **API Gateway:** rate limiting, auth, TLS termination
- **Write Service:** generates short code, writes to PostgreSQL, publishes to Kafka
- **Redirect Service:** stateless, reads from Redis (hot path), falls back to PostgreSQL
- **Redis:** short→long mapping cache; also used for custom alias reservation
- **PostgreSQL:** source of truth for all mappings; indexed on `short_code`
- **Kafka + Analytics Consumer:** async click tracking without blocking redirects

---

## Deep Dives

### 1. Short Code Generation — the core problem

**Option A: Base62 encoding of auto-increment ID**
```java
private static final String BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

static String encode(long num) {
    StringBuilder result = new StringBuilder();
    while (num > 0) {
        result.append(BASE62.charAt((int)(num % 62)));
        num /= 62;
    }
    return result.reverse().toString();
}

static long decode(String s) {
    long result = 0;
    for (char c : s.toCharArray()) {
        result = result * 62 + BASE62.indexOf(c);
    }
    return result;
}
```
- 6 chars = 62^6 = ~56 billion URLs
- 7 chars = 62^7 = ~3.5 trillion URLs
- Pros: no collision, deterministic, decodable
- Cons: sequential IDs are guessable (enumeration attack) — shuffle or use UUID as the DB ID

**Option B: MD5 / SHA-256 of URL, truncated to 7 chars**
- Pros: same URL always produces same code (dedup for free)
- Cons: collision probability ~0.1% at 100M URLs; must check DB on collision

**Option C: Random 7-char Base62 token**
- Pros: not guessable, simple
- Cons: must check uniqueness on insert; at high volume, collision probability grows

**Winner: Option A** with a UUID as the internal DB ID (not auto-increment), to avoid enumeration. The Base62 of the UUID's first 64 bits gives a non-sequential short code.

---

### 2. Redirect — 301 vs 302

| | 301 Permanent | 302 Temporary |
|---|---|---|
| Browser behavior | Caches redirect, no future server hit | Always hits server |
| Analytics | ❌ Misses repeat clicks (cached by browser) | ✅ Every click hits server |
| Server load | ✅ Lower (browser handles repeats) | ❌ Higher |

**Use 302** if analytics matter (most real use cases). The server-side cache (Redis) handles load — the browser's cache doesn't save you much at scale anyway.

---

### 3. Caching Strategy

- **Write-through:** on URL creation, write to PostgreSQL AND Redis simultaneously
- **Cache eviction:** LRU; cache the top 20% of URLs (they serve 80% of traffic)
- **TTL on cached entries:** match URL expiration time (or 24h default)
- **Cache miss flow:** Redirect Service queries PostgreSQL, writes result to Redis, returns 302 — adds ~5ms vs ~0.1ms for cache hit

---

### 4. Custom Aliases

```
POST /shorten
{ "url": "https://...", "alias": "my-brand" }
```

- Check alias availability: `SELECT 1 FROM urls WHERE short_code = 'my-brand'`
- Reserve in Redis (`SETNX short:my-brand pending EX 60`) to prevent race condition during creation
- On success: write to PostgreSQL, release Redis reservation with actual URL

---

### 5. URL Expiration

```sql
urls: id | short_code | long_url | user_id | expires_at | created_at
```

- Redirect Service checks `expires_at < NOW()` → return 410 Gone
- Background job (cron): `DELETE FROM urls WHERE expires_at < NOW()`; purge from Redis
- For mass expiration events: partition URLs table by `expires_at` for efficient range deletes

---

### Data Model

```sql
urls:
  id          UUID PRIMARY KEY
  short_code  VARCHAR(10) UNIQUE NOT NULL  -- indexed
  long_url    TEXT NOT NULL
  user_id     UUID REFERENCES users(id)
  custom      BOOLEAN DEFAULT FALSE
  expires_at  TIMESTAMPTZ
  created_at  TIMESTAMPTZ DEFAULT NOW()

click_events (ClickHouse / append-only):
  short_code  VARCHAR(10)
  clicked_at  TIMESTAMPTZ
  ip          INET
  user_agent  TEXT
  country     VARCHAR(2)
  referrer    TEXT
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Short code generation | Base62(UUID) | MD5 truncated | No collision, deterministic |
| Redirect type | 302 | 301 | Analytics accuracy |
| Cache | Redis | Memcached | Redis supports TTL, Lua scripts, Sorted Sets for analytics |
| Analytics storage | ClickHouse | PostgreSQL | ClickHouse is columnar, 100x faster for aggregations |
| DB | PostgreSQL | DynamoDB | Relational schema, strong consistency for mappings |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. Do we need analytics (click tracking)? Real-time or batch?
2. Should short URLs expire? Who sets the TTL — the user or the system?
3. Do we support custom aliases? Are they paid/premium?
4. Is there a user authentication model, or is URL creation anonymous?
5. What's the expected read/write ratio and DAU target?
6. Do we need link previews (title, thumbnail) for social sharing?

### Expect from the interviewer (they will probe these)

1. **"How do you generate the short code?"** → Base62 of UUID; explain why MD5 has collision risk
2. **"What happens on a cache miss during redirect?"** → Fall through to PostgreSQL; warm cache on response
3. **"How do you prevent two users from getting the same custom alias?"** → Redis SETNX for atomic reservation
4. **"301 or 302 — which and why?"** → 302 for analytics; 301 reduces server load but loses click data
5. **"How would you scale writes to 100x?"** → Shard PostgreSQL by short_code hash; write to Kafka first (async DB write)
6. **"How do you handle the same long URL being shortened twice?"** → Either dedup (hash the URL as key) or allow duplicates (simpler, two entries)
7. **"How do you prevent spam / abuse?"** → Rate limit by IP (Redis token bucket); blocklist known malware domains
8. **"What if Redis goes down?"** → Redirect Service falls back to PostgreSQL directly; spike in latency but no data loss
9. **"How do you serve analytics?"** → Async: Kafka → ClickHouse; expose `/stats/{code}` endpoint querying ClickHouse
10. **"How do you handle expiration at scale?"** → Partition table by `expires_at` month; batch delete job + Redis TTL auto-eviction

### Design variants

- **"Make it support 1 trillion URLs"** → Switch to 8-char codes (62^8 = 218T); shard DB into 16 shards by first byte of short_code
- **"Add link preview (OpenGraph metadata)"** → Async scraping service crawls long URL on creation; stores title/image in metadata table; CDN serves preview card
- **"Make short URLs unguessable"** → Use cryptographically random tokens; don't base them on sequential IDs

## Timed practice

Design a URL shortening service. Users paste a long URL and get a short 6-8 char alias. Clicking the alias redirects to the original URL.

### Requirements (5 min)

Clarify scale, read/write ratio, URL expiry, analytics needs, custom aliases. State your assumptions out loud.

- [ ] Functional: shorten URL, redirect, (optional) custom alias, (optional) analytics
- [ ] Non-functional: 100M URLs/day write, 10:1 read:write ratio, low latency redirect
- [ ] Availability > consistency for redirect path
- [ ] URL expiry policy — default 5 years?
- [ ] No need to support updating an existing short URL

### Estimation (3 min)

Write QPS → storage for 5 years → cache size. Use powers of 2 and round numbers.

- [ ] Write QPS: 100M / 86,400 ≈ 1,160/s (use 1K)
- [ ] Read QPS: 1,160 × 10 = 11,600/s (use 12K)
- [ ] Storage: 1K × 500B × 5yr × 3×10⁷ s/yr ≈ 75 GB (10K records/s more accurately ~1 TB with metadata)
- [ ] Cache: 20% hot URLs × daily reads × 500B ≈ few GB in Redis
- [ ] Bandwidth: 12K × 500B ≈ 6 MB/s read throughput

### API Design (4 min)

Define the two core endpoints. Justify 301 vs 302.

- [ ] POST /api/v1/shorten  {longUrl, customAlias?, expiryDays?} → {shortUrl, shortCode}
- [ ] GET /{shortCode}  → 301/302 redirect to longUrl
- [ ] 301 Permanent: browser caches — no server hit on repeat, loses analytics
- [ ] 302 Temporary: server hit every time — allows click tracking
- [ ] GET /api/v1/{shortCode}/stats → {clicks, lastAccess} (optional)

### Data Model (5 min)

Sketch the main table and what indexes you need.

- [ ] Table: urls (shortCode PK, longUrl, userId, createdAt, expiresAt, clickCount)
- [ ] Index on shortCode (already PK) for O(1) redirect lookup
- [ ] Index on userId for listing user's URLs
- [ ] No foreign key to users table needed in hot path
- [ ] If analytics needed: separate events table (shortCode, timestamp, ip, userAgent)

### High-Level Design (10 min)

Draw: client → LB → app servers → cache → DB. Where does ID generation happen?

- [ ] ID gen: auto-increment ID → Base62 encode → 7 chars handles trillions
- [ ] Or: Snowflake ID service for distributed generation
- [ ] App servers stateless; cache (Redis) for hot shortCode → longUrl lookups
- [ ] DB write: insert new mapping; read: check cache first, then DB
- [ ] Redirect service separate from write service (different SLAs)

### Deep Dive (13 min)

Go deep on 2–3: hash collisions, analytics pipeline, custom alias, DB scaling.

- [ ] Collision: check DB existence before insert; retry with different ID if taken
- [ ] Custom alias: validate length + charset + uniqueness (same table, flag column)
- [ ] Expiry: TTL column + background sweep job OR lazy delete on redirect (simpler)
- [ ] Analytics: write-path publishes Kafka event → consumer updates analytics DB async
- [ ] Cache invalidation: on URL delete/expiry, DEL from Redis; TTL as safety net
- [ ] DB scaling: PostgreSQL for ACID; shard by consistent hash on shortCode at massive scale

### Bottlenecks & Trade-offs (5 min)

Name the trade-off, state which side you pick, tie it to the requirement.

- [ ] 301 vs 302: 302 for analytics visibility despite extra server hops
- [ ] Availability vs consistency: AP — stale redirect still works; eventually consistent cache
- [ ] SQL vs NoSQL: SQL wins here (simple schema, ACID for unique codes, easy range queries)
- [ ] Monolith vs microservices: start monolith; split redirect service only when redirect SLA diverges
- [ ] Scaling write: single-region DB fine at 1K/s; consider read replicas before sharding
