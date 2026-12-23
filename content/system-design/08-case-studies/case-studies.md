---
id: sd-case-studies
title: System Design Case Studies
slug: /system-design/case-studies
track: system-design
prerequisites: []
minutes: 28
tags: []
---

# System Design Case Studies

---

## URL Shortener

**Requirements:** create short URL → original URL mapping; 302 redirect on access.

### Scale estimation
- 100M URLs created/day → 1150 writes/sec
- 10:1 read/write ratio → 11,500 reads/sec
- Storage: URL avg 100 bytes × 100M/day × 365 days × 5 years ≈ 18 TB

### Architecture diagram

```
 ┌───────────────────────────────────────────────────────────────┐
 │                        CLIENT                                 │
 └───────────┬──────────────────────────────────┬────────────────┘
             │  POST /shorten                   │  GET /{code}
             ▼                                  ▼
 ┌───────────────────┐                ┌──────────────────────────┐
 │   WRITE PATH      │                │      READ PATH           │
 │                   │                │                          │
 │  API Gateway      │                │  API Gateway             │
 │       │           │                │       │                  │
 │       ▼           │                │       ▼                  │
 │  Write Service    │                │  ┌────────────────────┐  │
 │  - validate URL   │                │  │   Redis Cache      │  │
 │  - generate code  │                │  │   code → long_url  │  │
 │  - Base62(id)     │                │  │   TTL: 24h         │  │
 │       │           │                │  └────────┬───────────┘  │
 │       ▼           │                │           │              │
 │  ┌────────────┐   │                │     HIT? ─┤─ MISS       │
 │  │ PostgreSQL │   │                │      │    │   │          │
 │  │ (source of │   │                │      │    │   ▼          │
 │  │  truth)    │   │                │  302 ◀    │  PostgreSQL  │
 │  │            │   │                │ Redirect  │  lookup      │
 │  │ id | code  │   │                │           │              │
 │  │ long_url   │   │                │           └──▶ warm cache│
 │  │ user_id    │   │                └──────────────────────────┘
 │  │ created_at │   │
 │  └──────┬─────┘   │
 │         │         │
 │         ▼         │
 │  async warm cache │
 │  (write-behind)   │
 └───────────────────┘

Base62 ID → Code (how it works):
  DB auto-increment ID: 12345678
  12345678 ÷ 62 → remainder sequence → reverse → "dnh9v"
  6 chars = 62^6 = 56.8B unique codes
```

### Key design decisions

**Short code generation:**
- Option 1: `Base62(auto-increment id)` → `abc123` — no collision, deterministic, 6 chars
- Option 2: `MD5(URL)[0:7]` — collision risk, requires existence check
- **Option 1 wins:** simpler, no collision, ID is the source of truth

**Redirect type:**
- **301 Permanent:** browser caches, server never sees repeat requests → no analytics possible
- **302 Temporary:** every request hits server → enables click tracking and A/B testing
- **Use 302** unless cost is the concern

```java
static final String BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

String encode(long num) {
    StringBuilder result = new StringBuilder();
    while (num > 0) {
        result.append(BASE62.charAt((int)(num % 62)));
        num /= 62;
    }
    return result.reverse().toString();
}
```

### Follow-ups
- **Custom short codes:** check availability, reserve in DB with `UNIQUE` constraint
- **Click analytics:** async click event → Kafka → aggregation service (non-blocking)
- **Rate limiting:** 10 creates/min per IP via Redis token bucket

---

## Rate Limiter

**Requirements:** enforce per-client request limits, return 429 on exceeded quota.

### Architecture diagram

```
 ┌───────────────────────────────────────────────────────────────┐
 │                     API GATEWAY                               │
 │                                                               │
 │  ┌────────────────────────────────────────────────────────┐   │
 │  │               RATE LIMITER MIDDLEWARE                  │   │
 │  │                                                        │   │
 │  │  Extract key: IP, user_id, or API key                 │   │
 │  │                                                        │   │
 │  │  ┌──────────────┐    ┌──────────────┐                 │   │
 │  │  │ Token Bucket │    │Sliding Window│  (pick one)     │   │
 │  │  │              │    │  Log         │                 │   │
 │  │  │ N tokens/sec │    │              │                 │   │
 │  │  │ burst = max  │    │ sorted set   │                 │   │
 │  │  │ capacity     │    │ per user     │                 │   │
 │  │  └──────┬───────┘    └──────┬───────┘                 │   │
 │  │         │                  │                          │   │
 │  │         └──────────────────┘                          │   │
 │  │                   │                                   │   │
 │  │  ┌────────────────▼─────────────────┐                 │   │
 │  │  │            Redis                 │                 │   │
 │  │  │  Atomic INCR / ZADD              │                 │   │
 │  │  │  Shared across all app instances │                 │   │
 │  │  └──────────────────────────────────┘                 │   │
 │  │                   │                                   │   │
 │  │  Under limit?     │   Over limit?                     │   │
 │  │      │            │        │                          │   │
 │  └──────┼────────────┼────────┼──────────────────────────┘   │
 │         │            │        │                               │
 │         ▼            │        ▼                               │
 │  Route to service    │  429 Too Many Requests                 │
 │                      │  Retry-After: 30                       │
 └──────────────────────┼────────────────────────────────────────┘
                        │
              Sliding Window Log (Redis Sorted Set):
              ZADD user:key {now} {request_id}
              ZREMRANGEBYSCORE user:key 0 (now - window)
              ZCARD user:key → current count

Deployment options:
  ┌─────────────────────────────────────────────────────────┐
  │  Option A: Gateway layer (centralized)                  │
  │    + one place to change rules                          │
  │    - gateway becomes a bottleneck                       │
  │                                                         │
  │  Option B: Per-service (defense in depth)               │
  │    + services protect themselves                        │
  │    - rules duplicated, harder to update                 │
  │                                                         │
  │  Best: Gateway (coarse, global) + per-service (fine)   │
  └─────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Redis** for shared state across all instances — local in-memory doesn't work in distributed systems
- **Token bucket** for bursty traffic (APIs), **sliding window** for precise enforcement (billing, auth)
- **Return `Retry-After` header** so callers back off gracefully
- **Fail open vs fail closed:** if Redis is down, let traffic through (fail open) unless security-critical

---

## Notification System

**Requirements:** send email, push, SMS to 1M users/day reliably.

### Scale estimation
- 1M notifications/day → ~12/sec average, up to 10K/sec during peak (flash sale, breaking news)
- Different channels fail independently (SMS provider down shouldn't block emails)

### Architecture diagram

```
 ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
 │ Order    │  │ Promo    │  │ Alert    │  │ Social   │
 │ Service  │  │ Service  │  │ Service  │  │ Service  │
 └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘
      └─────────────┴─────────────┴─────────────┘
                              │  events (Kafka)
                              ▼
                   ┌────────────────────┐
                   │  Notification      │
                   │  Service           │
                   │                   │
                   │  1. Validate user  │
                   │  2. Check prefs    │  ← user opted out?
                   │  3. Dedup check    │  ← idempotency key
                   │  4. Rate limit     │  ← don't spam user
                   └────────┬───────────┘
                            │
              ┌─────────────┼──────────────┐
              │             │              │
              ▼             ▼              ▼
    ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
    │  Email Queue │ │  Push Queue  │ │  SMS Queue   │
    │  (SQS/Kafka) │ │  (SQS/Kafka) │ │  (SQS/Kafka) │
    └──────┬───────┘ └──────┬───────┘ └──────┬───────┘
           │                │                │
           ▼                ▼                ▼
    ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
    │  Email       │ │  Push        │ │  SMS         │
    │  Worker      │ │  Worker      │ │  Worker      │
    └──────┬───────┘ └──────┬───────┘ └──────┬───────┘
           │                │                │
           ▼                ▼                ▼
    ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
    │  SendGrid    │ │  FCM / APNs  │ │  Twilio      │
    └──────┬───────┘ └──────┬───────┘ └──────┬───────┘
           │                │                │
           └────────────────┴────────────────┘
                            │  delivery webhooks
                            ▼
                   ┌────────────────────┐
                   │  notification_logs │
                   │  id | user_id      │
                   │  channel | status  │
                   │  pending→sent      │
                   │  →delivered/failed │
                   └────────────────────┘

Retry with exponential backoff:
  attempt 1 → fail → wait 2s
  attempt 2 → fail → wait 4s
  attempt 3 → fail → wait 8s
  attempt 4 → fail → dead letter queue → alert
```

### Key design decisions
1. **Decouple sending from business logic** — services emit events; notification service handles delivery
2. **Per-channel queues** — email failure doesn't block SMS; each channel scales independently
3. **Idempotency key** — prevents duplicate notifications if the event is processed twice (Kafka at-least-once)
4. **User preferences table** — check before sending: `(user_id, channel, opted_in, do_not_disturb_until)`

---

## Feed System (Twitter / Facebook)

**Requirements:** user posts → followers see posts in reverse-chronological feed.

### Architecture diagram

```
 POST FLOW (write path)
 ═══════════════════════════════════════════════════════════════
 ┌──────────┐
 │  User A  │  POST /tweet
 └────┬─────┘
      ▼
 ┌────────────────┐
 │  Post Service  │
 │  - save post   │
 │  - get fanout  │
 └───────┬────────┘
         │
         ├────────────────────────────────────────────┐
         ▼                                            ▼
 ┌──────────────────┐                      ┌──────────────────┐
 │  posts table     │                      │  Fanout Service  │
 │  (PostgreSQL)    │                      │  (async worker)  │
 │  id | user_id    │                      │                  │
 │  content | ts    │                      │  Is user a       │
 └──────────────────┘                      │  celebrity?      │
                                           │  (> 1M followers)│
                                           └──────┬───────────┘
                                                  │
                              ┌───────────────────┼────────────────────┐
                              │  NO               │                    │  YES
                              ▼                   │                    ▼
                   ┌──────────────────┐           │       Do NOT fanout — too expensive
                   │  Fanout on WRITE │           │       (10M writes per tweet)
                   │                 │           │
                   │  Get all        │           │
                   │  followers →    │           │
                   │  insert post_id │           │
                   │  into each      │           │
                   │  user's feed    │           │
                   │  cache          │           │
                   └──────────────────┘           │

 READ FLOW (get feed)
 ═══════════════════════════════════════════════════════════════
 ┌──────────┐
 │  User B  │  GET /feed
 └────┬─────┘
      ▼
 ┌────────────────────────────────────────────────────────────┐
 │                     Feed Service                          │
 │                                                           │
 │  1. Read pre-computed feed from cache (normal users)      │
 │       feed:user_b → [post_id_1, post_id_2, ...]           │
 │                                                           │
 │  2. Merge celebrity posts on-the-fly (celebrities)        │
 │       - check who User B follows that IS a celebrity      │
 │       - fetch their recent posts directly from DB         │
 │       - merge + resort with pre-computed feed             │
 │                                                           │
 │  3. Hydrate post IDs → full post data                     │
 └────────────────────────────────────────────────────────────┘

 HYBRID MODEL SUMMARY:
 ┌────────────────────────────────────────────────────────────┐
 │  User type         │  Write approach    │  Read approach   │
 │────────────────────┼────────────────────┼──────────────────│
 │  Normal user       │  Fanout on write   │  Read from cache │
 │  Celebrity (>1M)   │  Skip fanout       │  Merge on read   │
 └────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Push (fanout on write):** pre-computed feed, O(1) read, but O(followers) write — unbearable for celebrities
- **Pull (fanout on read):** compute feed on-demand — O(following) per read, doesn't scale for high-follow-count users
- **Hybrid:** normal users push, celebrities pull — covers 99.9% of cases optimally

---

## Search Autocomplete

**Requirements:** type "inter" → suggestions: "internet", "interface", "interview" — < 100ms latency.

### Architecture diagram

```
 OFFLINE PIPELINE (runs daily)
 ═══════════════════════════════════════════════════════════════
 ┌──────────────┐    ┌────────────────────┐    ┌────────────────┐
 │  Query Logs  │───▶│  Frequency Counter │───▶│  Trie Builder  │
 │  (S3)        │    │  (Spark / batch)   │    │  (batch job)   │
 │  all searches│    │                    │    │                │
 │  of past 7d  │    │  "internet" → 50K  │    │  pre-compute   │
 └──────────────┘    └────────────────────┘    │  top-10 at     │
                                                │  each node     │
                                                └───────┬────────┘
                                                        │
                                                        ▼
                                                ┌────────────────┐
                                                │  Trie Store    │
                                                │  (Redis /      │
                                                │  in-memory     │
                                                │  per server)   │
                                                └────────────────┘

 TRIE STRUCTURE (key insight):
  root
  └─ 'i'  topK: ["is","it","internet"]
     └─ 'n'  topK: ["internet","interview"]
        └─ 't'  topK: ["internet","interview"]
           └─ 'e'  topK: ["internet","interview"]
              └─ 'r'  topK: ["internet","interview","interface"]

 ONLINE QUERY FLOW
 ═══════════════════════════════════════════════════════════════
 ┌───────────┐
 │   User    │  types "inter"
 └─────┬─────┘
       │  GET /suggest?q=inter
       ▼
 ┌─────────────────────────────────────────────────────────────┐
 │                      CDN EDGE                              │
 │  "inter" → cached? → return top-10 suggestions            │
 │  Cache TTL: 1 hour (popular prefixes change slowly)        │
 └──────────────────────┬──────────────────────────────────────┘
                   CACHE MISS
                        │
                        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │               AUTOCOMPLETE SERVICE                         │
 │                                                            │
 │  ┌──────────────────────────────────────────────────────┐  │
 │  │                  Trie Lookup                         │  │
 │  │  traverse: 'i' → 'n' → 't' → 'e' → 'r'             │  │
 │  │  return node.topK: ["internet","interview","..."]    │  │
 │  │  O(prefix_length) — extremely fast                   │  │
 │  └──────────────────────────────────────────────────────┘  │
 └──────────────────────┬──────────────────────────────────────┘
                        │  results
                        ▼
                 ┌─────────────┐
                 │  Response   │
                 │  ["internet"│
                 │  "interview"│
                 │  "interface"]
                 └─────────────┘
```

### Key design decisions
- **Pre-compute top-K at every trie node** — no expensive DFS at query time; just read the pre-stored list
- **CDN + regional cache** — cache at the edge, invalidate daily when trie is rebuilt
- **Debounce on client** — only send request after 100ms of no typing → reduces requests by ~70%

---

## Distributed Job Scheduler

**Requirements:** run jobs at scheduled times across N workers — no duplicate execution.

### Architecture diagram

```
 ┌──────────────────────────────────────────────────────────────┐
 │                    JOB REGISTRY (PostgreSQL)                 │
 │                                                              │
 │  jobs: id | name | cron_expr | handler | last_fired | status │
 └────────────────────────────┬─────────────────────────────────┘
                              │  poll every second
 ┌────────────────────────────▼─────────────────────────────────┐
 │                     SCHEDULER SERVICE                        │
 │  (runs on multiple nodes — only one fires each job)          │
 │                                                              │
 │  ┌──────────────────────────────────────────────────────┐    │
 │  │  Distributed Lock (Redis)                           │    │
 │  │  SETNX scheduler:leader {node_id} EX 30            │    │
 │  │  Only the leader node fires jobs                    │    │
 │  │  Other nodes are hot standbys (re-elect if TTL exp) │    │
 │  └──────────────────────────┬───────────────────────────┘    │
 │                             │  if leader                     │
 │  ┌──────────────────────────▼───────────────────────────┐    │
 │  │  Scan for due jobs                                  │    │
 │  │  SELECT * FROM jobs WHERE next_fire_at <= NOW()     │    │
 │  └──────────────────────────┬───────────────────────────┘    │
 └────────────────────────────┼─────────────────────────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  Job Queue (Kafka / SQS)       │
              │  job_id | payload | fire_at    │
              └───────────────┬───────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌──────────┐   ┌──────────┐   ┌──────────┐
        │ Worker 1 │   │ Worker 2 │   │ Worker N │
        │ claims   │   │ claims   │   │ claims   │
        │ job      │   │ job      │   │ job      │
        └────┬─────┘   └────┬─────┘   └────┬─────┘
             │              │              │
             └──────────────┴──────────────┘
                            │
                            ▼
              ┌───────────────────────────────┐
              │  Status Update → PostgreSQL    │
              │  pending → in_progress         │
              │  → completed / failed          │
              └───────────────────────────────┘

 EXACTLY-ONCE EXECUTION GUARANTEE:
 ┌──────────────────────────────────────────────────────────────┐
 │  1. Scheduler holds distributed lock → only one fires job   │
 │  2. Worker claims job atomically (UPDATE ... WHERE status=   │
 │     'pending') — only one worker gets it                    │
 │  3. Idempotent handlers — safe to re-run on failure         │
 └──────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Distributed lock** — multiple scheduler instances, only the leader fires jobs. TTL on lock = heartbeat interval → auto-failover if leader crashes
- **At-least-once delivery** — if worker crashes mid-job, job times out and re-queues. Handlers must be idempotent
- **Missed jobs on restart** — on startup, scan for jobs that should have fired → backfill or skip based on policy

---

## YouTube / Netflix (Video Streaming)

**Requirements:** upload, transcode to multiple resolutions, stream to millions globally.

### Scale estimation
- 500 hours uploaded/min; 1B+ views/day → ~11,500 streams/sec
- 1 hour 1080p raw ≈ 9 GB; after multi-res encoding ≈ 4–5 GB stored

### Architecture diagram

```
 UPLOAD & TRANSCODING PATH
 ═══════════════════════════════════════════════════════════════
 ┌──────────┐
 │  Creator │
 └────┬─────┘
      │  POST video (chunked upload, multipart S3)
      ▼
 ┌────────────────────────────────────────────────────────────┐
 │  Upload Service                                           │
 │  - multipart upload to S3 (raw)                          │
 │  - save metadata: video_id, owner, title, status=pending │
 └───────────────────────────────┬────────────────────────────┘
                                 │  event: video_uploaded
                                 ▼
                      ┌──────────────────────┐
                      │  Kafka Topic         │
                      │  (video.uploaded)    │
                      └──────────┬───────────┘
                                 │  consumed by
                                 ▼
 ┌────────────────────────────────────────────────────────────┐
 │  Transcoding Pipeline                                     │
 │                                                           │
 │  1. Split raw video into 2-min chunks                     │
 │                                                           │
 │  2. Parallel transcode workers:                           │
 │     ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
 │     │ 240p     │ │ 480p     │ │ 720p     │ │ 1080p    │  │
 │     │ worker   │ │ worker   │ │ worker   │ │ worker   │  │
 │     └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │
 │          └────────────┴────────────┴─────────────┘        │
 │                              │                            │
 │  3. Output: HLS format                                    │
 │     master.m3u8 (manifest)                                │
 │     ├── 240p.m3u8 → segment_0001.ts, segment_0002.ts ...  │
 │     ├── 720p.m3u8 → ...                                   │
 │     └── 1080p.m3u8 → ...                                  │
 └────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
                      ┌──────────────────────┐
                      │  Encoded S3 Bucket   │
                      │  + CDN origin push   │
                      └──────────────────────┘

 STREAMING (PLAYBACK) PATH
 ═══════════════════════════════════════════════════════════════
 ┌──────────┐
 │  Viewer  │  play video
 └────┬─────┘
      │  DNS lookup (geo-routed to nearest PoP)
      ▼
 ┌─────────────────────────────────────────────────────────────┐
 │              CDN EDGE NODE (Frankfurt, Singapore, etc.)    │
 │                                                            │
 │  Request: /video/{id}/master.m3u8                          │
 │       │                                                    │
 │       ├── HIT in cache? → stream .ts segments immediately  │
 │       │                                                    │
 │       └── MISS → pull from CDN origin → cache locally      │
 └─────────────────────────────────────────────────────────────┘

 ADAPTIVE BITRATE (what happens on the client):
 ┌─────────────────────────────────────────────────────────────┐
 │  t=0s:   Start at 240p (safe, low bandwidth)               │
 │  t=10s:  Bandwidth measured = 10 Mbps → switch to 1080p    │
 │  t=65s:  Bandwidth drops to 2 Mbps → switch to 480p        │
 │                                                            │
 │  Each segment is 2–10s — quality changes seamlessly        │
 └─────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Chunked parallel transcode** — 2-min segments distributed across workers. 1-hour video transcodes in ~5 min instead of 60 min
- **HLS/DASH format** — playlists + segments; enables CDN caching per segment
- **CDN push vs pull** — push popular content to edges at upload time; pull-on-request for long-tail

### Follow-ups
- **Resuming playback:** store `progress_seconds` per user per video — seek to that timestamp on resume
- **Hotspot video (viral):** pre-warm CDN edge nodes; origin-shield layer protects S3 from origin stampede

---

## Uber Backend (Ride Sharing)

**Requirements:** riders request rides, drivers accept, real-time location, matching, fare.

### Scale estimation
- 25M rides/day → ~290 rides/sec
- Driver location: 5M active × 1 update/4 sec → 1.25M location writes/sec

### Architecture diagram

```
 ┌───────────┐                              ┌───────────┐
 │ Rider App │                              │ Driver App│
 └─────┬─────┘                              └─────┬─────┘
       │  Request ride                            │  GPS every 4s
       │                                          │
 ┌─────▼──────────────────────────────────────────▼──────────┐
 │                     API GATEWAY                           │
 └─────┬────────────────────────────────────────┬────────────┘
       │                                        │
       ▼                                        ▼
 ┌───────────────────┐           ┌──────────────────────────┐
 │   RIDE SERVICE    │           │   LOCATION SERVICE       │
 │                   │           │                          │
 │  State machine:   │           │  Write path:             │
 │  REQUESTING       │           │  GPS → Redis Geo Index   │
 │  → MATCHED        │           │  GEOADD drivers:live     │
 │  → DRIVER_EN_ROUTE│           │    {lat} {lon} {driver}  │
 │  → IN_TRIP        │           │  TTL 30s (auto-removes   │
 │  → COMPLETED      │           │  offline drivers)        │
 └────────┬──────────┘           │                          │
          │                      │  Cassandra (audit trail  │
          ▼                      │  for billing + history)  │
 ┌───────────────────┐           └──────────────────────────┘
 │  MATCHING SERVICE │
 │                   │  GEORADIUS query → nearest N drivers
 │  1. Query Redis:  │◀─────────────────────────────────────
 │     nearest 20   │
 │     available    │
 │     drivers       │
 │                   │
 │  2. Score by ETA  │  (not just distance — ETA accounts
 │     (call Maps)   │   for traffic, road network)
 │                   │
 │  3. Offer to top  │
 │     candidate     │
 │     → wait 10s    │
 │     → next if     │
 │       no accept   │
 └────────┬──────────┘
          │
          ▼
 ┌───────────────────┐           ┌──────────────────────────┐
 │  NOTIFICATION     │           │   PRICING SERVICE        │
 │  SERVICE          │  ◀────────│                          │
 │  Push to driver   │           │  Surge pricing:          │
 │  app via FCM/APNs │           │  demand/supply ratio     │
 └───────────────────┘           │  per S2 geo cell         │
                                 │  computed every 1 min    │
                                 │  stored in Redis         │
                                 └──────────────────────────┘

 S2 GEOSPATIAL INDEXING (why not simple lat/lon range query):
 ┌──────────────────────────────────────────────────────────────┐
 │  Problem: "find drivers within 2km of (lat,lon)"            │
 │                                                             │
 │  Naive: SELECT * WHERE lat BETWEEN x1 AND x2 AND lon ...   │
 │  → Full table scan, can't use 2D index efficiently          │
 │                                                             │
 │  S2/Geohash: map lat/lon → cell ID (hierarchical grid)     │
 │  Nearby search: query center cell + 8 adjacent cells        │
 │  → 9 point lookups in Redis hash, O(1) each                 │
 └──────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Redis Geo** (`GEOADD`/`GEORADIUS`) — fast geospatial queries, TTL auto-removes offline drivers
- **S2/Geohash cells** — reduce 2D range problem to cell ID lookups
- **ETA-based matching** — driver 1km away facing traffic loses to driver 1.5km on a clear road
- **Cassandra for trip history** — append-only, high write throughput, partition by `driver_id`

---

## Dropbox / Distributed File System

**Requirements:** upload from any device, sync across devices, share with others, versioning.

### Scale estimation
- 500M registered, 100M active users; 10 GB avg quota = 1 EB total (deduplicated)

### Architecture diagram

```
 ┌───────────────────────────────────────────────────────────────┐
 │                      DESKTOP CLIENT                          │
 │                                                              │
 │  File watcher detects change                                │
 │       │                                                      │
 │  Split file into 4 MB chunks                                │
 │  Compute SHA-256 of each chunk                              │
 │       │                                                      │
 │       ▼                                                      │
 │  POST /sync { chunk_hashes: ["abc...", "def..."] }          │
 └────────────────────────────────┬──────────────────────────--┘
                                  │
 ┌────────────────────────────────▼───────────────────────────┐
 │                    SYNC SERVICE                            │
 │                                                            │
 │  "Which of these hashes do you NOT have yet?"              │
 │  → compare against chunk store                             │
 │  → return: ["abc..." already have, "def..." need upload]   │
 └────────────────────────────────┬───────────────────────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │  upload new chunks│                   │  skip existing
              ▼                   │                   │  (dedup!)
 ┌────────────────────┐           │          ┌────────────────────┐
 │  Block Store (S3)  │           │          │  "abc..." already  │
 │  chunk_hash → data │           │          │  in S3 → reuse     │
 │  content-addressed │           │          └────────────────────┘
 └────────────────────┘           │
                                  │
 ┌────────────────────────────────▼───────────────────────────┐
 │                   METADATA SERVICE                         │
 │                                                            │
 │  Update file record:                                       │
 │  files:       id | owner_id | name | parent | deleted_at  │
 │  chunks:      id | hash | s3_path | size_bytes            │
 │  file_chunks: file_id | version | seq | chunk_id          │
 │                                                            │
 │  Publish change event to Kafka                             │
 └────────────────────────────────┬───────────────────────────┘
                                  │
                                  ▼
 ┌────────────────────────────────────────────────────────────┐
 │               NOTIFICATION SERVICE                        │
 │  (WebSocket / long poll to all user's devices)            │
 │                                                            │
 │  "File X has changed"                                      │
 │   → Device B wakes up                                      │
 │   → queries Metadata Service for which chunks changed      │
 │   → downloads only NEW chunks from S3 (delta sync)        │
 │   → reconstructs file                                      │
 └────────────────────────────────────────────────────────────┘

 DEDUPLICATION — the killer feature:
 ┌──────────────────────────────────────────────────────────────┐
 │  User A uploads video.mp4 (hash = abc123)                   │
 │  User B uploads same video.mp4 (hash = abc123)              │
 │                                                             │
 │  → S3 stores it ONCE                                        │
 │  → Both users' metadata point to same S3 object            │
 │  → 1 EB deduplicated storage actually holds >> 1 EB data   │
 └──────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **Content-addressed storage** (SHA-256 → S3 key) — same file uploaded by 1M users stored once
- **Delta sync** — only upload/download changed chunks, not the whole file. 100 MB file, 1 KB change → upload 4 MB max
- **Pre-signed S3 URLs** — client downloads chunks directly from S3, bypassing app servers

---

## Ticketmaster (Event Ticketing)

**Requirements:** browse events, select seats, purchase — with no double-booking during thundering herd.

### Scale estimation
- Popular concert on-sale → 1M concurrent users hitting "buy" simultaneously
- Peak: 50K transactions/sec during on-sale window

### Architecture diagram

```
 ┌───────────┐
 │  Browser  │  10M users try to buy at 10:00 AM
 └─────┬─────┘
       │
 ┌─────▼─────────────────────────────────────────────────────┐
 │               VIRTUAL QUEUE / WAITING ROOM                │
 │                                                           │
 │  On-sale opens → all users enter virtual queue           │
 │  Redis FIFO: RPUSH queue:{event_id} {user_session}       │
 │  Metered drain: 1000 users/sec into purchase flow        │
 │  User sees: "You are #4521 in line. Est. wait: 4 min"    │
 │                                                           │
 │  → Prevents thundering herd on inventory service          │
 └────────────────────────────┬──────────────────────────────┘
                              │  when user's turn comes
                              ▼
 ┌────────────────────────────────────────────────────────────┐
 │                    SEAT SELECTION                         │
 │                                                           │
 │  ┌─────────────────────────────────────────────────────┐  │
 │  │  Seat Inventory — Redis                            │  │
 │  │  seat:{event_id}:{seat_id} → available/held/sold   │  │
 │  │  Pre-loaded before on-sale begins                  │  │
 │  └─────────────────────────────────────────────────────┘  │
 │                                                           │
 │  User clicks seat → atomically reserve:                  │
 │  SETNX seat:{event_id}:{seat_id} {user_id} EX 600       │
 │                │                                          │
 │         ┌──────▼──────────┐                              │
 │         │  Got the lock?  │                              │
 │         └──────┬──────────┘                              │
 │          YES   │   NO                                    │
 │                │   └──▶ "Seat taken, choose another"     │
 │                ▼                                          │
 │        10-min hold granted                               │
 └────────────────────────────┬──────────────────────────────┘
                              │
                              ▼
 ┌────────────────────────────────────────────────────────────┐
 │                     PAYMENT FLOW                          │
 │                                                           │
 │  User submits payment → Stripe/Adyen                     │
 │                                                           │
 │  On SUCCESS:                                              │
 │    INSERT INTO tickets (seat_id, user_id, order_id)      │
 │    DELETE Redis key (release lock / mark sold)           │
 │    Emit email + QR code                                   │
 │                                                           │
 │  On TIMEOUT (10 min no payment):                         │
 │    Redis TTL expires → seat returns to available         │
 │    Next user in queue can claim it                        │
 └────────────────────────────────────────────────────────────┘

Seat state machine:
  available ──SETNX──▶ reserved (10 min TTL)
                ├── payment success ──▶ sold (PostgreSQL)
                └── TTL expires ──▶ available again
```

### Key design decisions
- **Redis SETNX atomic** — `SET IF NOT EXISTS` is a single CPU instruction on Redis; two concurrent users are serialized at the Redis level — only one wins, the other gets nil immediately
- **Virtual queue** — absorbs the thundering herd before inventory service sees it. Without this, 50K req/sec would hammer the reservation system on the first second
- **TTL = auto-release** — no background job needed to clean up abandoned holds; Redis handles it

---

## Key-Value Store (Design DynamoDB / Redis)

**Requirements:** `get(key)`, `put(key, value)`, `delete(key)` — horizontally scalable, low latency, fault-tolerant.

### Architecture diagram

```
 ┌──────────────────────────────────────────────────────────────┐
 │               CLIENT LIBRARY (embedded)                     │
 │                                                              │
 │  hash(key) → position on consistent hash ring               │
 │  → route request to correct node (no extra hop)             │
 └────────────────────────────────┬─────────────────────────────┘
                                  │
                    ┌─────────────▼──────────────┐
                    │      COORDINATOR NODE      │
                    │  (the node that owns key)  │
                    └─────────────┬──────────────┘
                                  │  replicate to N-1 more nodes
                       ┌──────────┼──────────┐
                       ▼          ▼          ▼
                   ┌──────┐  ┌──────┐  ┌──────┐
                   │Node A│  │Node B│  │Node C│  W=2 R=2 N=3
                   └──┬───┘  └──┬───┘  └──┬───┘
                      │         │         │
              ack      └─────────┘         │
              W=2: return to client when 2 of 3 ack write

 CONSISTENT HASH RING (how keys map to nodes):
 ┌──────────────────────────────────────────────────────────────┐
 │                                                              │
 │          0                    2^32                          │
 │          ├─── NodeA ──── NodeB ──── NodeC ──── NodeA ───    │
 │                                                              │
 │  hash("user:123") → 1.2B → falls between NodeA and NodeB   │
 │  → NodeB owns this key                                       │
 │                                                              │
 │  Virtual nodes (vnodes): each physical node has 150         │
 │  positions → uniform distribution even with heterogeneous   │
 │  hardware                                                    │
 └──────────────────────────────────────────────────────────────┘

 STORAGE ENGINE — LSM TREE (what happens inside each node):
 ┌──────────────────────────────────────────────────────────────┐
 │  WRITE PATH                                                  │
 │                                                              │
 │  put("key", val)                                             │
 │       │                                                      │
 │       ├──▶  WAL (append-only log) ← durability guarantee    │
 │       │                                                      │
 │       └──▶  MemTable (sorted in-memory tree)                │
 │               │                                             │
 │               │  when full (e.g., 64 MB)                    │
 │               ▼  flush to disk                              │
 │          SSTable_1 (immutable sorted file)                  │
 │          SSTable_2 ...                                       │
 │          SSTable_N ...                                       │
 │               │                                             │
 │               │  background compaction                      │
 │               ▼  (merge + remove tombstones)                │
 │          Fewer, larger SSTables                             │
 │                                                              │
 │  READ PATH                                                   │
 │                                                              │
 │  get("key")                                                  │
 │       │                                                      │
 │       1. Check MemTable (most recent, in memory)             │
 │       2. Check Bloom filter per SSTable                      │
 │          → "key definitely NOT in this SSTable?" → skip     │
 │          → saves expensive disk reads                        │
 │       3. Binary search newest SSTable → ...oldest           │
 │       4. Return first found                                  │
 └──────────────────────────────────────────────────────────────┘

Quorum tradeoffs:
  W=2 R=2 N=3 → Strong consistency (W+R > N)
  W=1 R=1 N=3 → Eventual consistency, max performance
  W=3 R=1 N=3 → Write-heavy, reads always fresh
```

### Key design decisions
- **Consistent hashing** — adding/removing a node only remaps 1/N of keys, not everything
- **LSM Tree** — write amplification traded for fast writes; Bloom filter avoids disk reads for missing keys
- **Quorum** — tunable consistency: `W + R > N` guarantees at least one node has latest value

---

## Facebook Messenger / Chat System

**Requirements:** 1:1 messaging, group chat, history, presence, read receipts — 100B messages/day.

### Architecture diagram

```
 ┌──────────┐                                      ┌──────────┐
 │  User A  │                                      │  User B  │
 │  (online)│                                      │  (online)│
 └────┬─────┘                                      └────┬─────┘
      │  WebSocket (persistent)                         │  WebSocket
      │                                                 │
 ┌────▼─────────────────────────────────────────────────▼─────┐
 │               WEBSOCKET SERVERS                           │
 │  (stateful — each holds open connections)                 │
 │                                                           │
 │  ┌──────────────────────────┐  ┌──────────────────────┐   │
 │  │  WS Server 1             │  │  WS Server 2         │   │
 │  │  user_a → conn_123       │  │  user_b → conn_456   │   │
 │  └──────────────────────────┘  └──────────────────────┘   │
 └──────────────────────┬────────────────────────────────────┘
                        │
                        ▼
 ┌──────────────────────────────────────────────────────────────┐
 │                   MESSAGE SERVICE                           │
 │                                                            │
 │  1. Persist to Cassandra (async, WAL)                       │
 │  2. Look up: which WS server hosts User B?                  │
 │     Redis: user:b → ws_server_2                            │
 │  3. Forward to WS Server 2 via pub/sub                     │
 └──────────────┬──────────────────────────┬───────────────────┘
                │                          │
                ▼                          ▼
 ┌──────────────────────┐    ┌────────────────────────────────┐
 │   Cassandra          │    │  User B: ONLINE?               │
 │                      │    │                                │
 │  Partition: conv_id  │    │  YES → push via WS             │
 │  Cluster:  ULID      │    │  NO  → Notification Service    │
 │                      │    │        → FCM/APNs push notif   │
 │  conv_id | msg_id    │    └────────────────────────────────┘
 │  sender  | body      │
 │  type    | read_by   │
 └──────────────────────┘

 PRESENCE SYSTEM:
 ┌──────────────────────────────────────────────────────────────┐
 │  Client heartbeat every 10s:                                │
 │  SETEX user:{id}:online 1 30   ← Redis key, TTL 30s        │
 │                                                             │
 │  Missed heartbeat → key expires → user shows as offline    │
 │  "Last seen" → recorded in users table on first miss        │
 └──────────────────────────────────────────────────────────────┘

 MESSAGE ROUTING (cross-server):
 ┌──────────────────────────────────────────────────────────────┐
 │  User A (on Server 1) sends to User B (on Server 2)        │
 │                                                             │
 │  Server 1 → Redis Pub/Sub (channel: user:b)                │
 │  Server 2 (subscribed to user:b) → delivers to User B's    │
 │            WebSocket connection                             │
 └──────────────────────────────────────────────────────────────┘

 GROUP CHAT FAN-OUT STRATEGY:
 ┌────────────────────────────────────────────────────────────┐
 │  Small groups (< 100):  Fanout on WRITE                    │
 │    Message → copied to each member's inbox                 │
 │    Fast read: each member reads their own inbox            │
 │                                                            │
 │  Large groups (> 100):  Fanout on READ                     │
 │    Message stored once in shared log                       │
 │    Members pull from shared log on open                    │
 └────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **WebSocket** — HTTP is req/response; chat needs server-initiated push → persistent TCP connection
- **Cassandra schema** — partition by `conversation_id`, cluster by `ULID` (time-sortable) → `WHERE conv_id = X ORDER BY msg_id DESC` is a range scan on partition, O(1) lookup
- **Redis for user→server mapping** — look up which WS server holds a user's connection; updated on connect/disconnect

---

## Distributed Unique ID Generator (Snowflake)

**Requirements:** globally unique IDs, time-sortable, 100K+/sec, no central bottleneck.

### Architecture diagram

```
 WHY NOT UUID / AUTO-INCREMENT:
 ┌──────────────────────────────────────────────────────────────┐
 │  UUID v4:        random 128 bits → not sortable, large      │
 │  Auto-increment: single DB → bottleneck, can't shard        │
 └──────────────────────────────────────────────────────────────┘

 SNOWFLAKE 64-BIT ID LAYOUT:
 ┌──────────────────────────────────────────────────────────────┐
 │  Bit 63     Bits 22-62         Bits 12-21     Bits 0-11     │
 │  ┌───┬────────────────────┬──────────────┬─────────────┐    │
 │  │ 0 │  41-bit timestamp  │  10-bit      │  12-bit     │    │
 │  │   │  (ms since epoch)  │  machine ID  │  sequence   │    │
 │  └───┴────────────────────┴──────────────┴─────────────┘    │
 │       ~69 years of range    1024 nodes     4096 IDs/ms/node │
 └──────────────────────────────────────────────────────────────┘

 DEPLOYED TOPOLOGY:
 ┌──────────────────────────────────────────────────────────────┐
 │                                                              │
 │  ZooKeeper                                                   │
 │  ┌────────────────────────────────────────────────────────┐  │
 │  │  /id-generators/node-001 → machine_id = 1             │  │
 │  │  /id-generators/node-002 → machine_id = 2             │  │
 │  │  ...                                                   │  │
 │  └────────────────────────────────────────────────────────┘  │
 │          │ on startup, claim a machine_id lease              │
 │          ▼                                                   │
 │  ┌──────────────────────────────────────────────────────┐    │
 │  │  ID Generator Node 1   ID Generator Node 2   ...    │    │
 │  │  machine_id = 1        machine_id = 2               │    │
 │  │                                                      │    │
 │  │  State (per node, in-memory):                        │    │
 │  │  lastTimestamp = 0                                   │    │
 │  │  sequence = 0                                        │    │
 │  └──────────────────────────────────────────────────────┘    │
 └──────────────────────────────────────────────────────────────┘

 ID GENERATION (single node, in-memory, no locks needed):
 ┌──────────────────────────────────────────────────────────────┐
 │  nextId():                                                  │
 │    now = currentTimeMs - EPOCH                              │
 │    if now == lastTimestamp:                                  │
 │      sequence = (sequence + 1) & 0xFFF  // 12-bit cap       │
 │      if sequence == 0: now = waitNextMillis()  // overflow  │
 │    else:                                                     │
 │      sequence = 0                                           │
 │    lastTimestamp = now                                       │
 │    return (now << 22) | (machineId << 12) | sequence        │
 │                                                             │
 │  Clock skew protection:                                     │
 │    if currentTime < lastTimestamp:                          │
 │      throw ClockMovedBackException                          │
 │      // refuse to generate until clock catches up          │
 └──────────────────────────────────────────────────────────────┘

 TIME-SORTABILITY IN PRACTICE:
 ┌──────────────────────────────────────────────────────────────┐
 │  ID generated at t=100ms, machine=5, seq=0                  │
 │  → 100 << 22 | 5 << 12 | 0 = 419430420480                  │
 │                                                             │
 │  ID generated at t=100ms, machine=5, seq=1                  │
 │  → 419430420481   (1 greater → sorts after)                 │
 │                                                             │
 │  ID generated at t=101ms, machine=1, seq=0                  │
 │  → 423624699904   (much greater → 1 ms later sorts after)   │
 └──────────────────────────────────────────────────────────────┘
```

### Key design decisions
- **No coordination between nodes** — each generates independently using machine ID bits for uniqueness
- **Time-ordered** — prefix is timestamp, so IDs generated later are always larger → natural sort order in databases, great for B-tree indexes
- **Clock skew** — NTP can move clock backward. Detect and refuse generation until clock catches up

---

## Web Crawler

**Requirements:** crawl web from seed URLs, follow links, store content for indexing — 1B pages/day.

### Scale estimation
- 1B pages/day → 11,500 pages/sec
- Avg 100 KB/page → 100 TB/day raw HTML

### Architecture diagram

```
 ┌──────────────────────────────────────────────────────────────┐
 │                     SEED URLS                               │
 │          (top 1M domains, sitemap.xml files)                │
 └────────────────────────────────┬─────────────────────────────┘
                                  │
                                  ▼
 ╔═══════════════════════════════════════════════════════════════╗
 ║                     URL FRONTIER                            ║
 ║                                                             ║
 ║  Front Queue (prioritized by PageRank / freshness):        ║
 ║  ┌────────────────────────────────────────────────────┐    ║
 ║  │ Priority 10: google.com, bbc.com, wikipedia.org   │    ║
 ║  │ Priority 5:  nytimes.com, github.com              │    ║
 ║  │ Priority 1:  random long-tail domains             │    ║
 ║  └────────────────────────────────────────────────────┘    ║
 ║                                                             ║
 ║  Back Queue (per-domain, enforces crawl-delay):            ║
 ║  ┌────────────────────────────────────────────────────┐    ║
 ║  │  google.com   → 1 req / 2s   (robots.txt: 2s)     │    ║
 ║  │  github.com   → 1 req / 5s   (robots.txt: 5s)     │    ║
 ║  │  ... one Redis sorted set per domain               │    ║
 ║  └────────────────────────────────────────────────────┘    ║
 ╚══════════════════════════════════════════════╤══════════════╝
                                               │ URL ready to fetch
                                               ▼
 ┌──────────────────────────────────────────────────────────────┐
 │                   FETCHER WORKERS (N)                       │
 │                                                              │
 │  - Stateless (can crash/restart freely)                     │
 │  - DNS cache (avoid DNS per request)                        │
 │  - Check robots.txt (cached 24h per domain)                 │
 │  - Timeout 30s                                              │
 │  - HTTP GET → raw HTML                                      │
 └────────────────────────────────┬─────────────────────────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              ▼                   ▼                   ▼
    ┌──────────────────┐ ┌──────────────────┐ ┌──────────────┐
    │  Raw HTML Store  │ │  Link Extractor  │ │  Content     │
    │  (S3)            │ │                  │ │  Indexer     │
    │                  │ │  Parse <a href>  │ │              │
    │  all pages       │ │  Normalize URLs  │ │  → Search    │
    │  kept as-is      │ │  → Dedup Filter  │ │    Pipeline  │
    │  for reprocessing│ └────────┬─────────┘ └──────────────┘
    └──────────────────┘          │
                                  ▼
 ┌──────────────────────────────────────────────────────────────┐
 │                   URL DEDUP FILTER                          │
 │                                                              │
 │  Bloom Filter: 1B URLs × 10 bits = 10 Gb (fits in RAM)     │
 │                                                              │
 │  Before adding URL to Frontier:                             │
 │  1. Normalize: lowercase, remove #fragment, sort params     │
 │  2. Check Bloom filter: "Have I seen this?"                 │
 │     → YES (99% confident): discard                         │
 │     → NO: add to Frontier                                   │
 │                                                              │
 │  False positive rate ~1%: occasionally re-crawl seen URL    │
 │  → acceptable (we just re-fetch and re-index the page)      │
 └──────────────────────────────────────────────────────────────┘
                                  │  new URLs
                                  └──▶ back to URL Frontier ↑
```

### Key design decisions
- **URL Frontier politeness** — per-domain back-queue with crawl delay. Without it, we'd hammer google.com with 1000 req/sec and get IP-banned
- **Bloom filter deduplication** — 1B URLs × 64 bytes in a hash map = 64 GB; Bloom filter at 10 bits/entry = 1.25 GB. 50× memory savings, 1% false positive rate is fine
- **Stateless fetchers** — if one crashes, its in-flight URL times out and returns to Frontier. No state to recover

### Follow-ups
- **Duplicate content (not URLs):** SimHash of page content → near-duplicate detection (different URLs, same content)
- **JS-rendered pages:** headless browser (Puppeteer) for JS-heavy sites — 10–100× more expensive per page

---

## Design Template (5 Steps in Interview)

1. **Clarify requirements** — scale, features, constraints, non-functional
2. **High-level design** — boxes and arrows, 3-5 services
3. **Deep dive** — pick 2-3 interesting components (usually data model, caching, scaling)
4. **Scale + bottlenecks** — where does it break, how to fix
5. **Wrap up** — what's not covered, what you'd monitor
