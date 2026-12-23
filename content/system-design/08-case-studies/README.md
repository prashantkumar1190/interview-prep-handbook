---
id: sd-case-studies-overview
title: System Design Case Studies
slug: /system-design/case-studies/overview
track: system-design
prerequisites: []
minutes: 5
tags: []
---

# System Design Case Studies

24 production-scale system design case studies, each with:
- Requirements (functional + non-functional)
- Scale estimation table
- ASCII architecture diagram
- 5+ deep dives with working code (Python / Java)
- SQL/NoSQL data models
- Tradeoffs & alternatives table
- Clarifying questions to ask the interviewer
- 10 probe questions to expect from the interviewer
- 3 design variants

---

## Index

| # | System | Key Concepts |
|---|---|---|
| [01](01-url-shortener.md) | **URL Shortener** | Base62 encoding, Redis cache, 301 vs 302, custom aliases |
| [02](02-rate-limiter.md) | **Rate Limiter** | Fixed window, sliding window counter, token bucket, Redis Lua scripts |
| [03](03-key-value-store.md) | **Key-Value Store** | Consistent hashing, LSM Tree, Bloom filter, leaderless replication |
| [04](04-notification-system.md) | **Notification System** | Kafka fan-out, idempotency keys, APNs/FCM, quiet hours, DLQ |
| [05](05-chat-system.md) | **Chat System** | WebSocket, Cassandra time-series, Redis presence, group fan-out |
| [06](06-news-feed.md) | **News Feed** | Push vs pull, hybrid fan-out, celebrity threshold, Redis Sorted Sets |
| [07](07-search-autocomplete.md) | **Search Autocomplete** | Trie + precomputed top-K, offline Spark pipeline, CDN edge caching, trending |
| [08](08-web-crawler.md) | **Web Crawler** | URL Frontier two-queue, Bloom filter dedup, robots.txt, URL normalization |
| [09](09-distributed-file-storage.md) | **Dropbox / File Storage** | 4 MB chunking, SHA-256 content addressing, delta sync, global dedup |
| [10](10-ride-sharing.md) | **Uber / Ride Sharing** | Geohash/S2 geo indexing, Redis GEORADIUS, driver matching, surge pricing |
| [11](11-event-ticketing.md) | **Ticketmaster** | Redis SETNX seat locking, virtual queue, Lua atomic decrement, QR HMAC |
| [12](12-video-streaming.md) | **YouTube / Video Streaming** | HLS/DASH, FFmpeg transcoding, adaptive bitrate, CDN push/pull, chunked upload |
| [13](13-distributed-id-generator.md) | **Unique ID Generator** | Snowflake 64-bit (41+10+12), ZooKeeper machine IDs, clock skew, UUID v7 |
| [14](14-job-scheduler.md) | **Distributed Job Scheduler** | Redis sorted set, exactly-once with distributed lock, leader election, missed jobs |
| [15](15-hotel-reservation.md) | **Hotel Reservation** (Airbnb/Booking.com) | Pre-populated availability table, atomic UPDATE WHERE status='available', Redis hold, Elasticsearch geo+date |
| [16](16-proximity-service.md) | **Proximity Service** (Yelp/Google Places) | Geohash precision-6, 9-cell neighbor search, Elasticsearch geo_distance, Haversine ranking |
| [17](17-payment-system.md) | **Payment System** (Stripe/PayPal) | Client-side idempotency key, double-entry accounting, PSP webhook, Kafka reconciliation |
| [18](18-recommendation-system.md) | **Recommendation System** (Netflix/Spotify) | ALS matrix factorization, two-tower retrieval, FAISS ANN, cold-start, Flink real-time signals |
| [19](19-distributed-message-queue.md) | **Distributed Message Queue** (Kafka design) | Append-only segment files, Gorilla compression, ISR, zero-copy sendfile(), pull model, at-least-once |
| [20](20-ecommerce-amazon.md) | **E-commerce Platform** (Amazon/Shopify) | Redis soft-reserve + PostgreSQL hard-commit, Elasticsearch faceted search, Lua atomic decrement |
| [21](21-search-engine.md) | **Search Engine** (Google/Elasticsearch) | Inverted index, TF-IDF/BM25, PageRank, scatter-gather, term-based sharding |
| [22](22-ad-click-aggregation.md) | **Ad Click Aggregation** (Facebook Ads) | Flink tumbling windows, watermark late events, ClickHouse columnar, Lambda architecture, fraud detection |
| [23](23-collaborative-editor.md) | **Collaborative Editor** (Google Docs/Figma) | CRDT (conflict-free), WebSocket, Redis Pub/Sub broadcast, snapshot + op log, offline sync |
| [24](24-metrics-monitoring.md) | **Metrics & Monitoring** (Prometheus/Datadog) | Pull vs push, Gorilla compression, PromQL, Thanos/S3 long-term, cardinality explosion, alert evaluation |

---

## Quick Reference — Common Patterns

| Problem | Solution | File |
|---|---|---|
| Find nearby users/drivers | Redis GEORADIUS / Geohash cells | [10](10-ride-sharing.md) |
| Prevent double-booking | Redis SETNX (atomic lock + TTL) | [11](11-event-ticketing.md) |
| Deduplicate 50B URLs | Bloom filter (60 GB vs 1 TB for exact) | [08](08-web-crawler.md) |
| Rate limit at API layer | Sliding window counter via Redis Lua | [02](02-rate-limiter.md) |
| Fan-out notifications | Kafka per-channel + idempotency key | [04](04-notification-system.md) |
| Write-heavy time-series | Cassandra (partition by entity, cluster by time) | [05](05-chat-system.md) |
| Feed aggregation at scale | Hybrid push/pull with celebrity threshold | [06](06-news-feed.md) |
| Typeahead under 100ms | Trie + precomputed top-K at every node | [07](07-search-autocomplete.md) |
| Distributed unique IDs | Snowflake (time + machine + sequence) | [13](13-distributed-id-generator.md) |
| Scheduled jobs exactly-once | Redis lock + idempotent handlers + DLQ | [14](14-job-scheduler.md) |
| Large file storage | Chunked upload → content-addressed S3 | [09](09-distributed-file-storage.md) |
| Video streaming at scale | HLS segments + CDN + ABR | [12](12-video-streaming.md) |
| Write-heavy DB | LSM Tree (MemTable → WAL → SSTable) | [03](03-key-value-store.md) |
| Short URL resolution | Base62 + Redis read-through cache | [01](01-url-shortener.md) |
| Prevent double booking (hotel/ticket) | Pre-populated availability table + atomic UPDATE WHERE status='available' | [15](15-hotel-reservation.md) |
| Find nearby places by location | Geohash precision-6 + 9-cell neighbor search | [16](16-proximity-service.md) |
| Payment exactly-once | Client idempotency key + double-entry ledger + PSP webhook | [17](17-payment-system.md) |
| Personalized recommendations | Two-tower retrieval + FAISS ANN + re-ranking | [18](18-recommendation-system.md) |
| High-throughput message queue | Append-only segments + zero-copy + ISR replication | [19](19-distributed-message-queue.md) |
| Real-time click/event aggregation | Flink tumbling windows + ClickHouse + Lambda reconciliation | [22](22-ad-click-aggregation.md) |
| Concurrent document editing | CRDT tombstone characters + WebSocket + snapshot + op log | [23](23-collaborative-editor.md) |
| Metrics at scale | Gorilla compression + PromQL + Thanos S3 tiering | [24](24-metrics-monitoring.md) |
| Full-text search + ranking | Inverted index + BM25 + PageRank scatter-gather | [21](21-search-engine.md) |
