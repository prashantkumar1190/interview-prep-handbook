---
id: sd-estimation-cheat-sheet
title: Back-of-the-Envelope Estimation Cheat Sheet
slug: /system-design/estimation-cheat-sheet
track: system-design
prerequisites: []
minutes: 7
tags: []
---

# Back-of-the-Envelope Estimation Cheat Sheet

Interviewers use estimation to check if you can reason about scale before diving into design.
You don't need a perfect answer. You need a structured, defensible order-of-magnitude estimate.

---

## The Numbers to Memorize

### Time (latency)

| Operation | Latency | Relative |
|-----------|---------|----------|
| L1 cache reference | 0.5 ns | 1× |
| L2 cache reference | 7 ns | 14× |
| RAM read | 100 ns | 200× |
| SSD random read | 150 µs | 300,000× |
| SSD sequential 1MB | 1 ms | — |
| HDD seek | 10 ms | 20,000,000× |
| Network within datacenter | 0.5 ms | — |
| Cross-continental network | 150 ms | — |
| Mutex lock/unlock | 25 ns | — |

**Rules of thumb:**
- RAM: ~100ns per access
- SSD: ~100µs for random read, ~1ms for sequential 1MB
- HDD: ~10ms seek — avoid random disk I/O at scale
- Datacenter round-trip: ~1ms
- Cross-ocean: ~150ms

---

### Throughput

| Medium | Speed |
|--------|-------|
| Gigabit network | 1 Gbps = 125 MB/s |
| 10 Gbps network | 10 Gbps = 1.25 GB/s |
| SSD sequential write | 500 MB/s |
| RAM bandwidth | 10–50 GB/s |
| Kafka (single broker) | ~100 MB/s |
| Redis (single node) | ~100K ops/sec |
| Postgres (simple queries) | ~10K–50K QPS |

---

### Storage

| Unit | Size |
|------|------|
| 1 KB | 1,000 bytes (~1 short email) |
| 1 MB | 1,000 KB (~1 photo, ~1 minute MP3) |
| 1 GB | 1,000 MB (~1 feature film SD, 1,000 photos) |
| 1 TB | 1,000 GB (~500 hours HD video) |
| 1 PB | 1,000 TB |

**Typical record sizes:**
- UUID: 16 bytes
- Timestamp: 8 bytes
- URL: ~100 bytes
- Tweet: ~300 bytes
- User row (name, email, hashed password): ~100 bytes
- Photo: 300 KB–1 MB
- 4K video: ~10 GB/hour

---

### Scale

| Metric | Typical value |
|--------|---------------|
| Requests per day for large consumer app | ~100M–1B/day |
| Seconds per day | 86,400 ≈ 100K |
| Requests per second (100M/day) | 100M / 100K = **1,000 RPS** |
| Requests per second (1B/day) | 1B / 100K = **10,000 RPS** |
| Avg QPS to peak QPS multiplier | 2× to 5× |
| Read:Write ratio for most apps | 10:1 to 100:1 |

---

## The Mental Model — Order of Magnitude

Work in powers of 10. Never get lost in arithmetic.

```
10^0  = 1
10^3  = 1 thousand   (1K)
10^6  = 1 million    (1M)
10^9  = 1 billion    (1B)
10^12 = 1 trillion   (1T)

Memory powers of 2:
  2^10 = 1 KB
  2^20 = 1 MB
  2^30 = 1 GB
  2^40 = 1 TB
```

**Useful approximation:** `2^10 ≈ 10^3` (1024 ≈ 1000)
So `1 GB = 2^30 bytes ≈ 10^9 bytes`

---

## Estimation Framework (use in interviews)

```
Step 1: Assumptions
  "Let me assume X daily active users, each doing Y actions per day."

Step 2: QPS calculation
  Total requests/day = DAU × actions per user per day
  QPS = total requests / 86,400 seconds
  Peak QPS = QPS × 2 (or 3 for spiky traffic)

Step 3: Storage
  Storage/day = records/day × avg record size
  5-year storage = storage/day × 365 × 5

Step 4: Bandwidth
  Write bandwidth = write QPS × avg request size
  Read bandwidth = read QPS × avg response size

Step 5: Infrastructure
  "Given X QPS, we need Y servers at Z RPS each."
```

---

## 10 Estimation Drills

### Drill 1: Twitter timeline QPS

**Scenario:** 300M DAU, each reads timeline 10x/day, each write 1 tweet/day.

```
Read QPS  = 300M × 10 / 86,400 = 3B / 86,400 ≈ 35,000 RPS
Write QPS = 300M × 1 / 86,400 = 300M / 86,400 ≈ 3,500 RPS
Peak read = 35,000 × 3 = ~100K RPS
```

---

### Drill 2: Twitter storage for tweets

**Scenario:** 300M DAU × 1 tweet/day, tweet ~300 bytes, store 5 years.

```
Writes/day = 300M × 1 = 300M tweets/day
Size/day   = 300M × 300 bytes = 90GB/day
Size/year  = 90GB × 365 ≈ 33TB/year
5-year     = 33TB × 5 = 165TB total tweet storage
(+ media: negligible without images)
```

---

### Drill 3: URL shortener traffic

**Scenario:** 100M shortened URLs/day, 10:1 read:write, 100 bytes per URL record.

```
Write QPS = 100M / 86,400 ≈ 1,200 QPS
Read QPS  = 1,200 × 10 = 12,000 QPS
Peak read = 12,000 × 2 = 24,000 QPS

Storage/day = 100M × 100 bytes = 10GB/day
5-year      = 10GB × 365 × 5 = 18TB
```

---

### Drill 4: Notification system throughput

**Scenario:** 1B users, 10% receive a push notification/day, avg message 500 bytes.

```
Notifications/day = 1B × 0.1 = 100M/day
QPS = 100M / 86,400 ≈ 1,200 QPS

Write bandwidth = 1,200 × 500 bytes = 600KB/s
(trivial for a Kafka topic — Kafka handles 100MB/s easily)
```

---

### Drill 5: Instagram photo storage

**Scenario:** 1B users, 10% upload 1 photo/day, avg photo 1MB.

```
Photos/day = 1B × 0.1 = 100M photos/day
Storage/day = 100M × 1MB = 100TB/day
Storage/year = 100TB × 365 = 36.5PB/year
```

**Reality check:** This is why Instagram uses S3 and aggressive CDN caching.

---

### Drill 6: Chat message throughput

**Scenario:** 100M DAU, each sends 20 messages/day, avg message 100 bytes.

```
Messages/day = 100M × 20 = 2B/day
QPS = 2B / 86,400 ≈ 23,000 QPS
Write bandwidth = 23,000 × 100 bytes = 2.3MB/s
(trivial — WebSocket servers handle this easily with persistent connections)
```

---

### Drill 7: Google Search index size

**Scenario:** Rough estimate of web pages Google indexes.

```
~5B web pages
Avg page content: ~100KB (HTML stripped)
Full text index: ~20% of content (inverted index with compression)

Raw storage estimate: 5B × 100KB = 500PB raw
Index storage: 500PB × 0.2 = 100PB

Reality: Google's index is estimated at ~100-200PB (we're in the right order of magnitude)
```

---

### Drill 8: Netflix video storage

**Scenario:** 15,000 titles, 3 encoding qualities per title, avg 2 hours per title.

```
Encodings: HD (4GB/hr), SD (1GB/hr), Mobile (0.5GB/hr) = 5.5GB/hr total
Hours/title: 2h average
Storage/title: 2h × 5.5GB/hr = 11GB
Total: 15,000 × 11GB = 165TB
(+ multiple datacenters, redundancy: × 3 = ~500TB)

Reality: Netflix CDN cache is petabytes when counting all copies at all edge locations.
```

---

### Drill 9: Uber driver location updates

**Scenario:** 1M active drivers, each sends GPS update every 5 seconds.

```
Updates/sec = 1M / 5 = 200,000 QPS
Data per update: driver_id (8B) + lat/lng (16B) + timestamp (8B) = 32 bytes
Write throughput = 200K × 32 bytes = 6.4MB/s
(Redis GEOADD handles 100K ops/sec on a single node — need ~2–3 nodes minimum)
```

---

### Drill 10: Web crawler rate

**Scenario:** Crawl 1B pages in 30 days.

```
Pages/day  = 1B / 30 ≈ 33M pages/day
Pages/sec  = 33M / 86,400 ≈ 400 QPS
Avg page size: 500KB
Bandwidth  = 400 × 500KB = 200MB/s = 1.6Gbps
(Need a 10Gbps pipe minimum; in practice multiple distributed crawlers)

URL frontier entries: 1B URLs × ~100 bytes = 100GB
Bloom filter for dedup: 1B × 10 bits / 8 = 1.25GB in memory
```

---

## In an Interview

**What the interviewer wants:**
1. You show the math, not just the answer
2. You make assumptions explicit ("I'll assume 300M DAU")
3. You sanity-check the result ("that's 165TB which is reasonable for a major platform")
4. You connect numbers to design decisions ("so we need read replicas, one node won't handle 35K QPS")

**What to say when you can't remember a number:**
> "I don't remember the exact latency for SSD random reads — I'll use 1ms as a conservative estimate."

That's fine. The structure matters more than the exact number.

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: Twitter has 300M daily active users. Each user sends 2 tweets/day on average. What's the approximate write QPS for tweets?
options:
  - ~70 tweets/sec
  - ~700 tweets/sec
  - ~7,000 tweets/sec
  - ~70,000 tweets/sec
answer: 2
explain: "300M users × 2 tweets/day = 600M tweets/day. 1 day ≈ 86,400 seconds (use 100,000 for estimation). 600M / 100,000 ≈ 6,000 tweets/sec ≈ ~7,000 tweets/sec. Add 2–3× peak factor = ~15,000–20,000 writes/sec at peak. The estimation pattern: (users × events/day) / seconds/day. Remember: 1 day ≈ 10^5 seconds. Rule of thumb: 1M events/day ≈ 11 events/sec."
```

```quiz
q: YouTube has 500 hours of video uploaded per minute. At 100 MB/hour of compressed storage per video, how much new storage is consumed per day?
options:
  - ~720 GB/day
  - ~72 TB/day
  - ~720 TB/day
  - ~7.2 PB/day
answer: 1
explain: "500 hours/min × 60 min/hr × 24 hr/day = 720,000 hours of video/day. At 100 MB/hour = 72,000,000 MB = 72,000 GB = 72 TB/day. Add encoding into multiple resolutions (3 resolutions × some overhead) ≈ 72 TB × 2 ≈ ~150 TB/day net. The estimation: hours/day × MB/hour = MB, convert to TB (÷ 10^6). YouTube's actual storage growth is massive — this ~72 TB/day is just for new uploads at compressed quality before transcoding."
```

```quiz
q: "A system stores user activity events: 100M users, each generates 50 events/day, each event is 200 bytes. How much storage is needed for 1 year?"
options:
  - ~36 GB
  - ~365 GB
  - ~36 TB
  - ~365 TB
answer: 3
explain: "100M users × 50 events/day × 200 bytes = 10^8 × 50 × 200 = 10^12 bytes = 1 TB/day. 1 TB/day × 365 days = 365 TB/year. The pattern: (users × events/day × bytes/event) gives bytes/day, then multiply by retention period. Convert: 10^9 bytes = 1 GB, 10^12 bytes = 1 TB, 10^15 = 1 PB. At 365 TB, you're looking at a distributed storage system (HDFS, S3, Cassandra cluster) — well beyond a single disk."
```

```quiz
q: A Redis cache holds the 'hot' 20% of a user database. The database has 50M users, each user's cached representation is 1 KB. How much RAM does the Redis cluster need?
options:
  - ~1 GB
  - ~10 GB
  - ~100 GB
  - ~1 TB
answer: 1
explain: "20% of 50M users = 10M users cached. 10M users × 1 KB/user = 10M KB = 10 GB. Redis overhead adds ~20–40 bytes per key for metadata, so actual RAM ≈ 10 GB × 1.3 ≈ ~13 GB. A Redis cluster with 3 nodes × 8 GB each handles this easily. The pattern: (number of items) × (bytes per item) = total bytes, convert to GB (÷ 10^9). Rule of thumb: 1M items × 1KB = 1 GB."
```

```quiz
q: A streaming platform has 50M daily active users, each watching 2 hours/day on average at 4 Mbps bitrate. What average outbound bandwidth does the platform need?
options:
  - ~1 Tbps
  - ~13 Tbps
  - ~130 Tbps
  - ~1,300 Tbps
answer: 1
explain: "50M users × 2 h/day × 3600 s/h = 360B user-seconds/day. Divide by 86,400 s/day ≈ 4.17M average concurrent viewers. 4.17M × 4 Mbps = 16.7 million Mbps = 16.7 Tbps ≈ ~13–17 Tbps. Quick formula: (DAU × hours_per_day / 24) × bitrate_Mbps → divide by 10^6 for Tbps. Netflix's actual bandwidth is ~200+ Tbps at peak; this estimate is in the right ballpark for a mid-size streaming platform."
```
