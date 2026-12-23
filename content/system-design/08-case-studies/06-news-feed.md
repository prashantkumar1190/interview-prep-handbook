---
id: sd-case-studies-news-feed
title: News Feed System (Twitter / Instagram)
slug: /system-design/case-studies/news-feed
track: system-design
prerequisites: []
minutes: 13
tags: []
---

# News Feed System (Twitter / Instagram)

> **Interview Prompt:** "Design a social media news feed that shows posts from people a user follows."

---

## Requirements

### Functional Requirements
- Users can create posts (text, images, links)
- Users see a feed of posts from people they follow, in reverse chronological order (or ranked)
- Support follow/unfollow
- Paginated feed loading (infinite scroll)
- Handle celebrities with millions of followers

### Non-Functional Requirements
- **Scale:** 300M DAU; each user creates 2 posts/day → 600M posts/day; each user views feed 10x/day → 3B feed reads/day
- **Latency:** feed load < 200ms
- **Availability:** 99.99%
- **Consistency:** eventual — it's OK if a new post takes a few seconds to appear in all followers' feeds

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Posts/day | 300M × 2 | 600M |
| Posts/sec | 600M / 86,400 | ~7,000 |
| Feed reads/day | 300M × 10 | 3B |
| Feed reads/sec | 3B / 86,400 | ~35,000 |
| Read:Write ratio | 35,000 : 7,000 | 5:1 |
| Storage/day | 600M × 1 KB avg | 600 GB |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart LR
    subgraph POST["POST FLOW"]
        C1([Client]) --> PostSvc["<b>Post Service</b><br/><small>Validates + persists post to PostgreSQL<br/>Triggers Fanout Service asynchronously<br/>Returns post_id immediately</small>"]
        PostSvc --> DB1[("<b>PostgreSQL</b><br/><small>Source of truth for all posts<br/>posts table: id, author_id, text, created_at<br/>ACID: edits and deletes are reliable</small>")]
        PostSvc --> FS{"<b>Fanout Service</b><br/><small>Checks author follower count<br/>Threshold: &gt; 1M = celebrity<br/>Below threshold: fan-out to all followers</small>"}
        FS -->|NO · normal user| FC[("<b>Redis Feed Cache</b><br/><small>ZADD feed:{follower_id} score=ts post_id<br/>Top 500 post IDs per user (ZREVRANGE)<br/>TTL: 24h · O(log N) insert per follower</small>")]
        FS -->|YES · celebrity| SKIP(["<b>Skip Fanout</b><br/><small>Post stored once in PostgreSQL<br/>Fetched live at read time per follower<br/>Saves 1M+ Redis writes per post</small>"])
    end
    subgraph READ["READ FLOW"]
        C2([Client]) --> FeedSvc["<b>Feed Service</b><br/><small>1. Reads pre-computed Redis feed<br/>2. Fetches recent celebrity posts (live)<br/>3. Merges + deduplicates + sorts<br/>Returns top N with cursor pagination</small>"]
        FeedSvc --> RRC[("<b>Redis Feed Cache</b><br/><small>ZREVRANGE feed:{user_id} 0 49<br/>Returns 50 post IDs (sorted by score/time)<br/>p99 &lt; 100ms · 24h TTL<br/>Cold miss: rebuild from DB then cache</small>")]
        FeedSvc --> CEL["<b>Celebrity Posts</b><br/><small>Live DB query for each followed celebrity<br/>SELECT * FROM posts WHERE author_id = X<br/>ORDER BY created_at DESC LIMIT 20<br/>Merged in-memory with Redis results</small>"]
        RRC --> MRG{"<b>Merge + Sort</b><br/><small>Combines Redis feed + celebrity posts<br/>Sort by timestamp or ML rank score<br/>Deduplicates post IDs<br/>Returns top N (default 20)</small>"}
        CEL --> MRG
        MRG --> RESP(["<b>Response</b><br/><small>posts[] + next_cursor<br/>Cursor: base64(post_id + ts)<br/>Stable across page turns</small>"])
    end
    style C1 fill:#dbeafe,stroke:#3b82f6
    style C2 fill:#dbeafe,stroke:#3b82f6
    style PostSvc fill:#f3e8ff,stroke:#9333ea
    style FeedSvc fill:#f3e8ff,stroke:#9333ea
    style FS fill:#f3e8ff,stroke:#9333ea
    style DB1 fill:#dcfce7,stroke:#22c55e
    style FC fill:#fef9c3,stroke:#eab308
    style RRC fill:#fef9c3,stroke:#eab308
    style CEL fill:#fef9c3,stroke:#eab308
    style MRG fill:#e0e7ff,stroke:#6366f1
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| Feed strategy | **Hybrid** (write for normal users, read for celebrities) | Balances write amplification vs read latency | Pure fanout-on-write: 1 celebrity post × 1M followers = 1M Redis writes; Pure fanout-on-read: high latency every read since nothing is pre-computed |
| Celebrity threshold | > **1 million followers** | Defines the "hotspot" user; below threshold, fanout cost is acceptable | No threshold: treat everyone the same (doesn't scale for celebrities) |
| Feed store | Redis sorted set (score = timestamp or rank) | O(log N) insert; O(log N) range query; natural ordering by score | MySQL: too slow for read-heavy feed at scale; Plain Redis list: can't rank by engagement score |
| Post storage | PostgreSQL | Relational; ACID for edits/deletes; foreign keys for author info | Cassandra: post edits/deletes are painful; no referential integrity |
| Ranking | Timestamp first, ML score later | Start simple with recency; iterate to engagement-weighted score | Pure engagement: gameable (clickbait wins); Pure ML from day 1: overkill, expensive |

### Numbers to Remember

- **Celebrity threshold**: > **1 million followers** = skip fanout, merge posts on read
- **Feed cache size**: top **500 posts** per user in Redis (pagination after)
- **Redis feed TTL**: **24h** (re-computed on next read if stale)
- **Fanout cost example**: 1 post × 1M followers = **1 million Redis ZADD operations** (why we skip for celebrities)
- **Read:Write ratio**: ~**50:1** (everyone reads, fewer create posts)
- **Feed staleness SLA**: <**100ms** for normal users (pre-computed Redis), <**500ms** for celebrity merge (live fetch)

### Interview Talking Points

- **"What is the celebrity problem?"** — A user with 10M followers posts. Fanout-on-write = 10M Redis writes in seconds. This spikes your write throughput, creates hot keys, and blocks other operations. The fix: skip fanout entirely for celebrities; merge their posts live at read time.
- **"How do you identify a 'celebrity'?"** — A flag on the user profile (`is_celebrity: true`). Set asynchronously when follower count crosses the threshold. Can use a background job that recomputes this flag periodically.
- **"How do you merge celebrity posts at read time?"** — Feed Service fetches (1) the user's pre-computed Redis feed and (2) recent posts from each celebrity the user follows (direct DB queries). Merge both lists by timestamp/score in memory. Return top N.
- **"What if the Redis feed cache is cold (first open or expired)?"** — Compute the feed from DB on the fly, return it, then write it to Redis asynchronously. The user sees slightly higher latency once; subsequent reads are fast.
- **"How do you handle post deletion?"** — Mark as deleted in DB (soft delete). Remove from affected Redis caches asynchronously. At serve time, always filter out deleted posts before returning (defense in depth against async lag).

### API Design

```
POST /api/v1/posts
  Body: { "text": "Hello world!", "media_ids": ["img_abc"], "visibility": "public" }
  201: { "post_id": "p_xyz123", "created_at": "2024-01-14T10:00:00Z" }

GET /api/v1/feed?cursor={cursor}&limit=20
  200: {
    "posts": [{ "id": "p_xyz", "author": { "id": "u_abc", "name": "Alice" },
                "text": "...", "likes": 1234, "created_at": "..." }],
    "next_cursor": "eyJpZCI6InBfeHl6In0=",
    "has_more": true
  }
  Cursor: opaque base64-encoded (post_id + timestamp) → stable pagination across page turns

POST /api/v1/follow/{user_id}
  204: (following; Fanout Service enqueues feed update for new follower async)

DELETE /api/v1/follow/{user_id}
  204: (unfollowed; remove their posts from your feed async)

POST /api/v1/posts/{id}/like
  200: { "likes": 1235, "liked": true }

GET /api/v1/posts/{id}/comments?cursor={cursor}&limit=20
  200: { "comments": [{...}], "next_cursor": "...", "has_more": false }

DELETE /api/v1/posts/{id}
  204: (soft delete; posts[id].deleted_at = NOW(); removed from feeds async)
```

### Failure Scenarios

```
Redis (Feed Cache) DOWN
  → Feed Service falls back to computing feed from DB (JOIN + ORDER BY score)
  → Latency: ~5ms → ~200ms (noticeable but acceptable)
  → Cache rebuilds automatically on recovery when first read comes in
  → Alert: if Redis miss rate > 50%, page oncall

Fanout Service DOWN
  → New posts not pushed to follower Redis caches
  → Posts still persisted to PostgreSQL
  → Recovery: replay Kafka events from last committed offset; backfill feeds on restart
  → Users see a gap in their feed until backfill completes; refresh manually to see missed posts

PostgreSQL (Post DB) DOWN
  → Post writes fail (503)
  → Feed reads can still serve from Redis cache for cached content
  → Postgres auto-failover to replica in ~30s (Patroni)

Celebrity Post with No Fanout (by design)
  → System works as intended — no fanout means celebrity post not affected by DB outage
  → If Post DB degraded: celebrity posts unavailable (merge-on-read needs DB)
  → Acceptable: celebrity posts are delay-tolerant

Feed Pagination Race Condition
  → User follows someone while paginating feed → new posts appear or disappear mid-scroll
  → Cursor-based pagination is stable (anchored at cursor point, not live offset)
  → Some posts may duplicate across pages; acceptable for social feed
```

### Scaling Strategy

```
PHASE 1: 1M DAU, 10K posts/day
  → Single PostgreSQL, 6-node Redis cluster
  → Fanout Service: 5 instances
  → Celebrity threshold: >100K followers

PHASE 2: 100M DAU, 1M posts/day
  → Shard PostgreSQL by user_id (8 shards)
  → Redis: 18-node cluster; separate cluster for feed cache vs post metadata
  → Fanout Service: 50 instances; Kafka partitioned by poster user_id
  → Raise celebrity threshold to >1M followers

PHASE 3: 1B DAU (Facebook/Instagram scale)
  → Dedicated Feed Store service (not raw Redis): custom ranked feed with ML scoring
  → Write path: batch fanout (async, not real-time) for normal users
  → Read path: pre-warmed feeds for predicted-to-open users (ML model)
  → Separate read replicas per geographic region
```

### Flow Summary

```mermaid
flowchart LR
    subgraph POST["CREATE POST flow"]
        C1([Client]) --> AG1["API Gateway"]
        AG1 --> PS["Post Service"]
        PS --> DB1[("PostgreSQL")]
        PS --> KF[["Kafka"]]
        KF --> FS["Fan-out Service"]
        FS --> FC[("Redis
follower feed caches")]
    end
    subgraph READ["READ FEED flow"]
        C2([Client]) --> AG2["API Gateway"]
        AG2 --> FS2["Feed Service"]
        FS2 -->|HIT| RC2[("Redis
pre-computed feed")]
        FS2 -.->|MISS| DB2[("DB")]
        DB2 -.->|compute & cache| RC2
    end
    style C1 fill:#dbeafe,stroke:#3b82f6
    style C2 fill:#dbeafe,stroke:#3b82f6
    style AG1 fill:#e0e7ff,stroke:#6366f1
    style AG2 fill:#e0e7ff,stroke:#6366f1
    style PS fill:#f3e8ff,stroke:#9333ea
    style FS fill:#f3e8ff,stroke:#9333ea
    style FS2 fill:#f3e8ff,stroke:#9333ea
    style DB1 fill:#dcfce7,stroke:#22c55e
    style DB2 fill:#dcfce7,stroke:#22c55e
    style KF fill:#fee2e2,stroke:#ef4444
    style FC fill:#fef9c3,stroke:#eab308
    style RC2 fill:#fef9c3,stroke:#eab308
```

---

## Deep Dives

### 1. Fan-out Models

#### Pull Model (fan-out on read)
```
GET /feed:
  1. Get list of users that current user follows
  2. Fetch recent posts from each of those users
  3. Merge and sort by timestamp
  4. Return top N
```

**Pros:** No pre-computation; storage-efficient; celebrities generate no write amplification.
**Cons:** Very slow at scale — O(following_count) DB queries per feed load. Following 1,000 people = 1,000 queries.

---

#### Push Model (fan-out on write)
```
User posts:
  1. Write post to Posts table (immediate)
  2. Async via Kafka: query follower list
  3. For each follower: insert post_id into their feed_cache table
  
GET /feed:
  SELECT post_id FROM feed_cache WHERE user_id = X ORDER BY created_at DESC LIMIT 20
```

**Pros:** Feed reads are O(1) — just read from pre-computed table.
**Cons:** Celebrity problem — 50M followers × 1 post = 50M writes. Celebrities can't use this.

---

#### Hybrid Model — the right answer

```java
void onNewPost(String postId, String authorId) {
    long followerCount = getFollowerCount(authorId);

    if (followerCount < CELEBRITY_THRESHOLD) {
        List<String> followers = getFollowerIds(authorId);
        for (String followerId : followers) {
            jedis.zadd("feed:" + followerId, System.currentTimeMillis(), postId);
        }
    } else {
        jedis.zadd("celebrity_posts:" + authorId, System.currentTimeMillis(), postId);
    }
}

List<String> getFeed(String userId) {
    // Pre-computed feed for followed normal users
    List<String> feed = new ArrayList<>(jedis.zrevrange("feed:" + userId, 0, 19));

    // Merge in celebrity posts on read
    for (String celebrityId : getFollowedCelebrities(userId)) {
        feed.addAll(jedis.zrevrange("celebrity_posts:" + celebrityId, 0, 19));
    }

    return feed.stream()
               .distinct()
               .sorted((a, b) -> postTimestamp(b).compareTo(postTimestamp(a)))
               .limit(20)
               .collect(Collectors.toList());
}
```

---

### 2. Feed Cache — Redis Data Structure

```
Redis key: feed:{user_id}
Structure: Sorted Set, score = timestamp

ZADD feed:123 1700000001 post_id_A
ZADD feed:123 1700000002 post_id_B

GET FEED: ZREVRANGE feed:123 0 19  → returns top 20 by most recent
```

- Each user's feed cache stores post IDs (not full posts) — saves memory
- Max size per feed: 500 entries (older entries evicted with ZREMRANGEBYRANK)
- Full post data fetched separately: `MGET post:A post:B ...` or batch DB query

---

### 3. Post Storage

```sql
posts:
  id          BIGINT PRIMARY KEY  -- Snowflake ID (sortable by time)
  author_id   BIGINT
  content     TEXT
  media_url   TEXT                -- S3 URL if has image/video
  created_at  TIMESTAMPTZ
  
  INDEX: (author_id, created_at) for profile page queries

follows:
  follower_id    BIGINT
  following_id   BIGINT
  created_at     TIMESTAMPTZ
  PRIMARY KEY (follower_id, following_id)
  INDEX: (following_id) for "who follows celebrity X" queries

feed_cache:
  user_id    BIGINT
  post_id    BIGINT
  score      BIGINT  -- Unix timestamp or ranked score
  PRIMARY KEY (user_id, score DESC)  -- if using Cassandra
```

---

### 4. Ranking vs Reverse Chronological

**Reverse chronological:** simplest; Sorted Set score = timestamp.

**Ranked feed** (like Facebook/Instagram):
- Feed service fetches top 500 candidates from cache
- Ranking model scores each post: `score = f(recency, engagement, author_affinity, media_type)`
- Return top 20 ranked posts
- Scores computed offline (ML batch job) and stored; online scorer applies them at read time

**Feed cursor for pagination:**
- Client sends `cursor = last_post_id_seen`
- Server returns next 20 posts with `score < cursor`
- Avoids page-number drift as new posts are inserted

---

## Data Model

```
Redis:
  feed:{user_id}          → Sorted Set of post_ids (score=timestamp)
  post:{post_id}          → Hash of post data (content, author, media_url)
  celebrity_posts:{author_id} → Sorted Set of recent post_ids
  user_following_celebrities:{user_id} → Set of celebrity IDs followed

PostgreSQL:
  posts (source of truth)
  follows
  
Cassandra (alternative for feed_cache at scale):
  CREATE TABLE feed_cache (
    user_id BIGINT,
    score BIGINT,
    post_id BIGINT,
    PRIMARY KEY (user_id, score)
  ) WITH CLUSTERING ORDER BY (score DESC);
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Fan-out strategy | Hybrid | Pure push or pull | Handles both normal users and celebrities efficiently |
| Feed cache | Redis Sorted Set | Cassandra | Redis: in-memory, fast; Cassandra for durability + larger fan-out |
| Post IDs | Snowflake (time-sortable) | Auto-increment | Sortable without DB query; globally unique across shards |
| Ranking | Optional ML layer | Reverse chron | Reverse chron is simpler; ML improves engagement but adds complexity |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. Reverse chronological or ranked feed?
2. How many people does a typical user follow? What's the max?
3. What's the read/write ratio? (Heavily influences fan-out choice)
4. Do we need real-time updates or is a few seconds of lag OK?
5. What content types — text only, or media?
6. Do we need to support "re-posts" or just original posts?

### Expect from the interviewer (they will probe these)

1. **"Walk me through fan-out on write."** → On post creation, async worker writes post_id to each follower's feed cache; O(1) feed read
2. **"What's wrong with fan-out on write for celebrities?"** → 50M followers × 1 post = 50M Redis writes; blocks fan-out worker; wastes cache space for followers who may never open the app
3. **"How does the hybrid model work?"** → Classify users by follower count; below threshold → fan-out on write; above threshold → fan-out on read, merge at load time
4. **"How do you handle a user who follows 10,000 people?"** → Fan-out from those 10K accounts means 10K posts potentially; cap feed at 500 entries; don't fan-out from inactive accounts (no post in 30 days)
5. **"How do you paginate the feed?"** → Cursor-based: last seen post's score; avoids page drift from new inserts
6. **"What if the fan-out service crashes mid-fan-out?"** → Kafka retains the event; consumer resumes; idempotent: check if post_id already in feed before adding
7. **"How do you add ranking?"** → Fetch 500 candidate post_ids from feed cache; score each with ranking model (recency + engagement + affinity); return top 20
8. **"What if a user hasn't opened the app in 30 days?"** → Don't pre-compute their feed; on first open, compute from DB (pull model); warm cache for future opens
9. **"How do you handle deletions?"** → Soft-delete post in DB; fan-out "delete" event to remove from all feed caches; or filter at read time (check if post is active before returning)
10. **"How do you scale the follow graph?"** → Shard follows table by follower_id; cache hot celebrity follower lists in Redis; paginate follower list during fan-out (batch of 1000)

### Design variants

- **"Add stories (24-hour ephemeral posts)"** → Separate story table with TTL; stories sorted by recency; no fan-out needed (pull model fine since stories are few and ephemeral)
- **"Make feed real-time (WebSocket push)"** → Fan-out service also publishes to per-user WebSocket channel; online users get instant push; offline users get it on next open
- **"Add multi-region support"** → Write posts to home region; async replicate to other regions; fan-out happens in each region; geo-DNS routes users to nearest region

