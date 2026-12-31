---
id: sd-case-studies-video-streaming
title: Video Streaming System (YouTube / Netflix)
slug: /system-design/case-studies/video-streaming
track: system-design
prerequisites: []
minutes: 16
tags: []
---

# Video Streaming System (YouTube / Netflix)

> **Interview Prompt:** "Design a video streaming platform like YouTube that can handle 500 hours of video uploaded per minute and serve billions of daily views globally."

---

## Requirements

### Functional Requirements
- Upload videos from any device (web, mobile)
- Transcode uploaded video to multiple resolutions (240p → 4K)
- Stream video globally with adaptive quality based on viewer's bandwidth
- Video search and discovery (title, tags, recommendations)
- Resume playback from where user left off
- Thumbnails, captions, chapters

### Non-Functional Requirements
- **Scale:** 500 hours of video uploaded per minute; 1B+ views/day
- **Latency:** video playback starts within 2 seconds of pressing play
- **Availability:** 99.99%; viewers cannot tolerate buffering from service failures
- **Durability:** uploaded videos must never be lost
- **Consistency:** eventual is fine — a newly uploaded video can take minutes to be playable

---

## Scale Estimation

| Metric | Estimate |
|---|---|
| Videos uploaded | 500 hours/min = 30K hours/day |
| Daily video views | 1B = ~11,500 streams/sec |
| Avg video upload size (1080p, 10 min) | ~1.5 GB raw |
| After multi-resolution encoding | ~600 MB stored per video |
| Total storage growth | ~18 PB/day |
| CDN bandwidth (avg 2 Mbps per stream × 11,500) | ~23 Gbps outbound |

**Read/Write ratio:** Heavily read-skewed (~10,000:1 views to uploads).

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    subgraph Upload["Upload Path"]
        CL1["Client"] --> US["Upload Service"]
        US --> RS3[("Raw Storage\nS3 / GCS")]
        RS3 --> TQ["Transcoding Queue\nKafka"]
        TQ --> TW["Transcoding Workers\nparallelized across segments"]
        TW --> ES3[("Encoded Storage S3\nHLS / DASH segments")]
        TW --> MDB[("Metadata DB\ntitle, formats, durations")]
        TW --> CDP["CDN Push\npopular content prefetch"]
    end

    subgraph Stream["Stream Path"]
        CL2["Client Player\nABR"] --> DNS["DNS\ngeo-routed"]
        DNS --> CDN["CDN Edge Node\ncache hit or miss"]
        CDN --> S3O[("S3 Origin\ncache miss fallback")]
    end

    style CL1 fill:#3498db,color:#fff
    style CL2 fill:#3498db,color:#fff
    style US fill:#8e44ad,color:#fff
    style RS3 fill:#27ae60,color:#fff
    style TQ fill:#e74c3c,color:#fff
    style TW fill:#8e44ad,color:#fff
    style ES3 fill:#27ae60,color:#fff
    style MDB fill:#27ae60,color:#fff
    style CDP fill:#8e44ad,color:#fff
    style DNS fill:#6c3483,color:#fff
    style CDN fill:#6c3483,color:#fff
    style S3O fill:#27ae60,color:#fff
```

**Data stores:**
- **S3 / GCS:** raw uploads + encoded segments (HLS `.ts` files, DASH `.mp4` chunks)
- **PostgreSQL / MySQL:** video metadata (title, owner, duration, format list, status)
- **Cassandra:** high-write data (view counts, watch history, comments)
- **Redis:** session state, resume position cache, rate limiting
- **CDN (CloudFront, Akamai, Fastly):** serves 95%+ of video traffic at edge

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Encoding format | HLS + DASH (segment-based manifests) | Single progressive MP4 | Segments enable ABR quality switching; resumable; CDN-friendly; MP4 can't adapt mid-stream |
| Transcoding parallelism | Per-segment workers via Kafka fan-out | Sequential full-video encode | Parallel reduces time-to-ready from hours to minutes; segments are independent |
| CDN model | Pull (long-tail) + Push (top 0.1% viral) | Pull-only or Push-all | Pure pull: origin overload on viral; pure push: too much CDN storage for 1B+ videos |
| View count storage | Cassandra COUNTER type | PostgreSQL row-level increment | Cassandra: 1M writes/sec with no contention; PG row-locking creates bottleneck at scale |
| Watch progress | Redis cache (every 10s) + async DB write | Direct DB write per checkpoint | Redis: fast writes; async DB batch reduces load; loses at most 10s of progress on crash |

### Numbers to Remember

- **500 hours of video uploaded per minute** (YouTube scale)
- **1B+ views/day** = ~11,500 concurrent streams
- **~600 MB** stored per video after multi-resolution encoding
- **2–10 second** HLS/DASH segment duration — balance ABR responsiveness vs HTTP overhead
- **CDN serves ~95%+ of traffic** — only cache misses hit S3
- **5 resolution tiers** per video: 240p, 360p, 480p, 720p, 1080p (optionally 4K)

### Interview Talking Points

1. **"Walk me through what happens when a user uploads a 1-hour video."**
   → Client → Upload Service → S3 (raw). Kafka event triggers workers. Video split into 2-min segments. Workers transcode all segments in parallel across N resolutions. Manifests (.m3u8/.mpd) generated. CDN notified. `videos.status` = 'ready'.

2. **"How does ABR work technically?"**
   → HLS/DASH manifest: separate playlists per resolution. Player measures download speed per segment. If download rate < playback rate → switch to lower quality playlist at next segment boundary. Smooth, no rebuffering.

3. **"How do you handle a super popular video posted by a celebrity?"**
   → CDN origin shield (cache misses go to regional shield, not S3 directly). For accounts >10M subscribers: proactively push to top-10 CDN PoPs at upload time. S3 replication to multiple regions as backup.

4. **"How does resume playback work?"**
   → Progress stored in Redis (HSET progress:{user}:{video} 342 TTL 7d) + async DB write every 30s. On play: check Redis first; else DB. HLS player seeks to `progress_sec` on start.

5. **"What if a video is still transcoding when a user tries to watch?"**
   → `videos.status` column: 'uploading' → 'processing' → 'ready'. Player only fetches formats in `video_formats` table; can play 360p while 1080p is still encoding. No playback until at least one resolution is ready.

### API Design

```
Upload:
  POST /api/v1/videos/upload/init
    Body: { "title": "My Video", "description": "...", "tags": ["tech"] }
    201: { "video_id": "v_xyz", "upload_url": "https://s3...presigned...", "status": "uploading" }
  (Client: PUT video bytes directly to pre-signed S3 URL)

  POST /api/v1/videos/{id}/upload/complete
    204: (triggers Kafka event → transcoding pipeline)

Stream:
  GET /api/v1/videos/{id}/manifest
    200: { "video_id": "v_xyz", "title": "My Video", "duration_sec": 3600,
           "formats": [
             { "resolution": "1080p", "manifest_url": "https://cdn.example.com/v_xyz/1080p.m3u8" },
             { "resolution": "720p",  "manifest_url": "https://cdn.example.com/v_xyz/720p.m3u8" }
           ] }

  (HLS manifest and video segments served directly by CDN)
  GET https://cdn.example.com/v_xyz/720p.m3u8          → HLS playlist
  GET https://cdn.example.com/v_xyz/seg_0_720p.ts      → video segment

Watch progress:
  GET  /api/v1/videos/{id}/progress
    200: { "progress_sec": 342 }  |  404 (never watched)

  PATCH /api/v1/videos/{id}/progress
    Body: { "progress_sec": 342 }
    204: (called every 10 seconds during playback)

Metadata:
  GET /api/v1/videos/{id}
    200: { "video_id": "v_xyz", "title": "...", "owner": {...},
           "views": 1234567, "status": "ready", "duration_sec": 3600,
           "thumbnail_url": "https://cdn.example.com/v_xyz/thumb.jpg" }

  GET /api/v1/search?q=machine+learning&limit=20&cursor=...
    200: { "videos": [{...}], "next_cursor": "...", "has_more": true }
```

### Failure Scenarios

```
Transcoding Worker DOWN (1 of N pods)
  → K8s restarts pod; Kafka consumer group rebalances; other workers pick up tasks
  → In-progress segment: crashed without ACK → Kafka redelivers to new worker
  → Transcoding is idempotent: re-transcoding same segment produces same output

S3 DOWN
  → Uploads fail; streaming fails for non-cached segments
  → CDN continues serving cached popular content (up to CDN cache TTL — often 24h)
  → S3 multi-AZ (99.99% availability, 11-9s durability); true outage is extremely rare

CDN Edge DOWN (single PoP)
  → GeoDNS routes users to next-nearest PoP (<50ms additional latency)
  → Client-side ABR detects slower download → drops to lower quality automatically
  → Transparent failover; no user action needed

Cassandra DOWN (view count store)
  → View count increments fail; display shows cached (stale) count
  → Streaming still works (CDN + S3 — no Cassandra in stream path)
  → Cassandra RF=3; single node failure = no impact (quorum writes still succeed)

Metadata DB DOWN (PostgreSQL)
  → Video search and listing fail (503)
  → Streaming still works: CDN serves segments, client reads manifest from CDN cache
  → PostgreSQL auto-failover in ~30s (Patroni)
```

### Scaling Strategy

```
PHASE 1: 10K videos, 100K views/day
  → 5 transcoding workers, single PostgreSQL, Redis single instance
  → CDN pull-only model; standard S3 storage

PHASE 2: 10M videos, 100M views/day
  → Auto-scaling transcoding worker pool (K8s HPA on Kafka consumer lag)
  → Cassandra cluster (3 nodes, RF=3) for view counts
  → CDN: origin shield per region; push popular content to top-10 PoPs
  → Shard metadata DB by video_id; read replicas for search queries

PHASE 3: YouTube scale (800M videos, 1B+ views/day)
  → Thousands of transcoding workers; dedicated fleets per resolution (240p cheap, 4K GPU-accelerated)
  → Real-time CDN pre-warming: ML model predicts trending → pre-push to edge before viral spike
  → Edge transcoding for live video (encode at CDN PoP for minimum latency)
  → Personalized ABR: model learns user's typical bandwidth → start at their usual quality
```

### Flow Summary

```
UPLOAD:
  Client → Upload Service → S3 (raw video)
  → Kafka: "new video" event
  → Splitter: cut into 2-min segments
  → Kafka: N "transcode segment" events (1 per segment × resolution)
  → Workers: parallel encode → S3 (HLS/DASH segments)
  → Manifest Generator: build .m3u8/.mpd → S3
  → Metadata DB: status = 'ready', video_formats rows inserted
  → CDN notified: prefetch/invalidate video URL prefix

STREAM:
  Viewer → DNS (geo-routed) → CDN edge PoP
  → CDN hit: serve segment directly (<10ms)
  → CDN miss: fetch from S3 origin, cache, serve (100-200ms first request)
  → Player ABR: measures segment download speed → auto-selects quality at segment boundary
  → Progress checkpoint: PATCH /progress every 10s → Redis + async DB
```

---

## Deep Dives

### Upload Pipeline

**Client-side chunked upload:**
```java
static final int CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB chunks

void uploadVideo(Path filePath, String videoId) throws Exception {
    long fileSize = Files.size(filePath);

    UploadSession session = api.createUploadSession(videoId, fileSize);
    String uploadUrl = session.getUploadUrl();

    List<Part> parts = new ArrayList<>();
    try (InputStream in = Files.newInputStream(filePath)) {
        byte[] buffer = new byte[CHUNK_SIZE];
        int partNum = 1;
        int bytesRead;
        while ((bytesRead = in.read(buffer)) != -1) {
            byte[] chunk = Arrays.copyOf(buffer, bytesRead);
            HttpResponse response = httpClient.put(uploadUrl + "&partNumber=" + partNum, chunk);
            parts.add(new Part(partNum, response.getHeader("ETag")));
            partNum++;
        }
    }

    api.completeUpload(videoId, parts);
    // S3 assembles chunks → one object; triggers Lambda → Kafka event
}
```

**Benefits of multipart:**
- Resume on network failure: resume from last successful part
- Parallel uploads: upload multiple parts simultaneously (reduces total time)
- S3 assembles on completion — no server holds the full 10 GB in memory

### Transcoding Pipeline

```
Raw video (uploaded):
  720p source, .mov format, 10 GB

Transcoding workers (FFmpeg):
  Split into 2-minute segments first → enables parallel transcoding
  
  For each segment, produce:
    360p  @ 800 Kbps  → segment_001_360.ts, segment_002_360.ts ...
    720p  @ 2.5 Mbps  → segment_001_720.ts ...
    1080p @ 5 Mbps    → segment_001_1080.ts ...
    4K    @ 15 Mbps   → segment_001_4k.ts ... (only if source is 4K+)
  
  Generate HLS manifest (.m3u8):
    master.m3u8 (lists all quality variants)
    720p.m3u8   (lists all 720p segments with durations)
    ...

Output stored in S3:
  s3://videos/{video_id}/
    master.m3u8
    720p/
      segment_001.ts
      segment_002.ts
      ...
      720p.m3u8
    360p/
      ...
```

**HLS (HTTP Live Streaming):**
- Industry standard for adaptive streaming
- Each segment is a small independent file (2–10 seconds of video)
- Player downloads manifest → picks quality → downloads segments sequentially
- On bandwidth drop: switch to lower quality at next segment boundary — seamless to viewer

**Parallel segment transcoding:** 10 GB video / 2-min segments = ~300 segments. 300 workers in parallel → transcoding completes in time of one segment, not 300× one segment.


Naive approach: transcode the whole video sequentially → 1 hour video at 30 fps takes many minutes of CPU.

**Optimized approach: segment-based parallel transcoding**

```
Step 1: Split raw video into 2-minute segments
  raw.mp4 → [seg_0.mp4, seg_1.mp4, ..., seg_29.mp4]

Step 2: Fan out to transcoding workers (Kafka topic: transcode_jobs)
  Worker 1: seg_0 → seg_0_240p.ts, seg_0_720p.ts, seg_0_1080p.ts
  Worker 2: seg_1 → seg_1_240p.ts, seg_1_720p.ts, seg_1_1080p.ts
  ...
  (all segments transcode in parallel)

Step 3: Stitch segments (can generate manifest before all are done)
  manifest.m3u8:
    #EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=426x240
    240p.m3u8
    #EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720
    720p.m3u8

Step 4: Push to CDN origin
```

**Output formats:**
- **HLS (HTTP Live Streaming):** `.m3u8` manifest + `.ts` segments; dominant for Apple/mobile
- **DASH (Dynamic Adaptive Streaming over HTTP):** `.mpd` manifest + `.mp4` segments; YouTube uses this
- Both slice the video into 2–10 second chunks for adaptive switching

---

### Adaptive Bitrate Streaming (ABR)

ABR lets the client player seamlessly switch quality in real time based on measured bandwidth.

```
Viewer's connection: 50 Mbps (home fiber)
Player starts at 1080p ───────────────────────────────────────────────► normal playback

Viewer switches to mobile (3G, ~1 Mbps):
  Client measures: buffer filling slower than playback rate
  Player requests next segment at 360p instead of 1080p
  Buffer stabilizes → no rebuffering event
  When bandwidth improves → gradually step up quality
```

**Segment manifest (HLS example):**
```
# 240p playlist
#EXTM3U
#EXT-X-TARGETDURATION:10
#EXTINF:10.0,
seg_0_240p.ts
#EXTINF:10.0,
seg_1_240p.ts
...
```

The client periodically measures download speed and chooses which quality playlist to use next. The switch happens at segment boundaries — seamlessly.

---

### CDN Strategy: Push vs Pull

| Strategy | How | When to use |
|---|---|---|
| **Push CDN** | At upload time, distribute to all edge PoPs | Viral / known-popular content |
| **Pull CDN** | Edge fetches from origin on first miss, caches | Long-tail content (most videos) |
| **Origin shield** | Add a mid-tier cache between edge and S3 | Protects S3 from cache-miss storms |

```
YouTube/Netflix hybrid approach:
  - Popular/trending content (top 0.1%): pre-push to all CDN PoPs
  - Everything else: pull-on-demand; CDN caches for 24h after first request
  - Origin shield: CDN POPs that miss → go to regional shield cache (not S3 directly)
  - S3 only gets traffic from shield cache misses (rare after first view)
```

**Geo-DNS routing:**
```
User in Tokyo → DNS resolves to nearest CDN PoP (Tokyo) → ~5ms latency
User in Berlin → DNS resolves to Frankfurt CDN PoP → ~8ms latency
```

---

### Data Model

```sql
videos
  id              BIGINT PK
  owner_id        BIGINT FK (users)
  title           VARCHAR(200)
  description     TEXT
  status          ENUM(uploading, processing, ready, failed)
  duration_sec    INT
  thumbnail_path  VARCHAR          -- S3 path
  created_at      TIMESTAMP

video_formats
  video_id        BIGINT FK
  resolution      VARCHAR          -- "1080p", "720p", "360p"
  bitrate_kbps    INT
  s3_path         VARCHAR          -- path to .m3u8 or .mpd manifest
  size_bytes      BIGINT
  PRIMARY KEY (video_id, resolution)

user_watch_progress
  user_id         BIGINT
  video_id        BIGINT
  progress_sec    INT              -- resume from here
  updated_at      TIMESTAMP
  PRIMARY KEY (user_id, video_id)

-- Cassandra schema for view counts (high write volume)
video_views
  video_id        UUID
  view_date       DATE
  view_count      COUNTER
  PRIMARY KEY (video_id, view_date)
```

---

### Resume Playback

```
On play:
  GET /videos/{id}/progress →
    Redis HGET progress:{user_id}:{video_id}  → cache hit: start position
    Else: SELECT progress_sec FROM user_watch_progress WHERE user_id=? AND video_id=?

During playback (every 10 seconds):
  PATCH /videos/{id}/progress {progress_sec: 342}
    Redis HSET progress:{user_id}:{video_id} 342 (TTL 7 days)
    Async: write to user_watch_progress DB (batch every 30s)

Client-side: seek to position → HLS player requests segments starting at timestamp
```

---

### Hotspot Videos (Viral Traffic Surge)

A celebrity posts a video — instantly millions try to watch.

```
Normal video: CDN pull model, edge caches on first request
Viral video: millions of requests → edge cache fills, but origin gets hammered before TTL warms up

Protection strategy:
  1. Detect surge: CDN request rate spikes > threshold for a video
  2. Origin shield: CDN misses go to regional shield (not directly to S3)
  3. Pre-warm on signal: when a video is published by an account with >10M subscribers,
     proactively push to CDN edges in top-10 PoPs
  4. S3 replication: popular video shards replicated to multiple S3 buckets/regions
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Segment size | 2–10 sec | Shorter (1s) or longer (30s) | Shorter = faster ABR switching but more HTTP requests; longer = fewer requests but coarser adaptation |
| Transcoding parallelism | Per-segment workers | Full-video sequential | Parallel reduces time-to-ready from hours to minutes |
| CDN model | Push popular + pull long-tail | Push all or pull all | Pure push: too much storage at edge; pure pull: origin overload on viral videos |
| View count storage | Cassandra COUNTER | PostgreSQL row | Cassandra handles 1M writes/sec with no contention; PG row locking doesn't scale |
| Format output | HLS + DASH | HLS only | HLS covers iOS/Safari; DASH needed for Chrome/Android without plugin |
| ABR algorithm | Buffer-based (BOLA) | Throughput-based | BOLA is more stable in variable networks; pure throughput oscillates |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the target scale — YouTube (500 hours/min uploaded, 1B+ views/day) or a smaller platform?
2. Is live streaming in scope, or only VOD (video on demand)?
3. Do we need video search / recommendations, or just upload + stream?
4. What devices — web, iOS, Android, Smart TVs? (affects codec/format choices)
5. Any content moderation requirements (copyright detection, NSFW)?

### Expect from the interviewer (they will probe these)

1. **"Walk me through what happens when a user uploads a 1-hour video."** → Client uploads raw to S3 via upload service → Kafka event → transcoding workers split into segments → parallel encode → segments written to S3 → manifests generated → metadata updated → CDN notified.
2. **"How do you prevent a user from watching a video that's still transcoding?"** → `status` field on video; player only fetches playable resolutions already in `video_formats`; can play 360p while 1080p is still encoding.
3. **"How does ABR work, technically?"** → HLS playlist per resolution; client player measures download speed per segment; switches playlist at segment boundary; buffer-based algorithm (BOLA) chooses quality to stabilize buffer depth.
4. **"What if a super popular video gets posted and millions try to watch instantly?"** → CDN origin shield; proactive pre-push for high-follower accounts; S3 multi-region replication for popular content; CDN is absorbing 99%+ of traffic.
5. **"How do you handle resume playback?"** → Progress stored in Redis (fast write, TTL) + async DB write; on play request, check Redis first then DB; seek HLS player to progress_sec.
6. **"How do thumbnails work?"** → Extract frames at transcoding time (e.g., every 10 sec); store in S3; serve via CDN; auto-generate grid for seeking preview.
7. **"How would you add captions?"** → Auto-generate via speech-to-text pipeline (async); store VTT files in S3; reference in HLS manifest as subtitle tracks.
8. **"How would you scale the metadata DB?"** → Shard by `video_id`; read replicas for high-read queries; cache hot metadata (title, thumbnail URL) in Redis with long TTL.

### Design variants (follow-up directions)

- **"What if we need live streaming?"** → WebRTC or RTMP ingestion; real-time segmentation into HLS/DASH with 2–5 sec latency; no pre-transcoding — encode on the fly at ingestion.
- **"How would you detect copyright violations?"** → Fingerprinting pipeline (Content ID): extract audio/visual fingerprints from uploads; compare against reference database; flag matches before publish.
- **"How would you add personalized recommendations?"** → Kafka stream of view events → aggregation layer → ML feature pipeline → collaborative filtering model → pre-computed recommendation lists per user stored in Redis.

## Timed practice

Design a video streaming platform. Users can upload videos, and others can stream them on demand.

### Requirements (5 min)

Upload flow and streaming flow are very different — clarify both. What's out of scope?

- [ ] Upload: transcode to multiple resolutions (360p/720p/1080p/4K); preserve original
- [ ] Stream: adaptive bitrate (ABR), seek support, low startup latency (<2s)
- [ ] Metadata: title, description, tags, comments, likes, view count
- [ ] Global CDN distribution for playback; direct S3 for uploads
- [ ] Recommendation system: out of scope; basic search: in scope

### Estimation (3 min)

Two separate load profiles: upload (write-heavy storage) and streaming (read-heavy bandwidth).

- [ ] Upload: 500 hours of video/min uploaded → ~5M videos/day at avg 5 min
- [ ] Raw storage: 5M × 300MB = 1.5 PB/day before transcode
- [ ] After transcode to 3 resolutions + compression: ~600 GB/day net
- [ ] Streaming: 1B views/day × avg 5 min × 1 Mbps = ~375 TB/day bandwidth
- [ ] CDN absorbs 95%+ of streaming; origin S3 handles cold content only

### API Design (4 min)

Upload uses multipart; streaming uses manifest files. Sketch both.

- [ ] POST /videos/upload/init → {uploadId, presignedUrls[]} — resumable upload init
- [ ] PUT /videos/upload/{uploadId}/complete → triggers transcode pipeline
- [ ] GET /videos/{videoId}/manifest.m3u8 — HLS master manifest (lists quality variants)
- [ ] GET /videos/{videoId}/{quality}/seg{n}.ts — HLS segment
- [ ] GET /videos/{videoId} — metadata (title, duration, views, thumbnails)
- [ ] POST /videos/{videoId}/comments, GET /videos/{videoId}/comments?cursor=

### Data Model (5 min)

Videos metadata in SQL; segments in object storage with structured paths.

- [ ] videos: (videoId, userId, title, description, status:enum, durationSec, createdAt)
- [ ] video_formats: (videoId, resolution, s3Path, bitrateKbps, sizeBytes)
- [ ] S3 path convention: /{videoId}/{resolution}/seg{n:04d}.ts (sequential = cache-friendly)
- [ ] channels: (channelId, userId, subscriberCount) — denorm subscriber count with batch job
- [ ] comments: Cassandra (videoId, commentId DESC, body, userId) — append-heavy
- [ ] search: Elasticsearch index on title + description; triggered on upload complete

### High-Level Design (10 min)

Draw two separate flows: upload pipeline and streaming path.

- [ ] Upload pipeline: browser → LB → upload service → S3 (raw) → Kafka event → transcode workers
- [ ] Transcode: Kubernetes pods run FFmpeg, fan out to 3 resolutions, write HLS segments to S3
- [ ] Completion: CDN invalidated, metadata DB updated, search index updated via Kafka consumer
- [ ] Streaming path: browser → CDN PoP → (cache hit: S3 segment) (miss: origin S3)
- [ ] CDN: DNS geo-routing to nearest PoP; edge TTL = 1 day for segments (immutable)
- [ ] Metadata: MySQL (master + read replicas) for video info; Redis for view count buffering

### Deep Dive (13 min)

Go deep on transcode pipeline, ABR mechanics, or copyright detection.

- [ ] Transcode DAG: segment → audio track extract → parallel resolution encode → package HLS → upload
- [ ] ABR: HLS manifest lists variants; player measures bandwidth, picks segment quality per segment
- [ ] Resumable upload: multipart S3 upload; client tracks etags for each part
- [ ] Seek: each HLS segment is 2–10s independent; player requests by segment index = O(1) seek
- [ ] Hot content: CDN pre-warms top 1% from analytics; long tail pull-through cache
- [ ] Copyright: perceptual hash (pHash) of keyframes → compare against ContentID DB at transcode time
- [ ] DRM: Widevine/FairPlay key server; encrypted segments in S3; license request on play

### Bottlenecks & Trade-offs (5 min)

State the trade-off and which side you pick for each.

- [ ] Storage cost: store all resolutions forever vs. delete 4K after 30 days if rarely viewed
- [ ] Push vs pull CDN: pull CDN for long-tail content (less storage on edge); push CDN for top charts
- [ ] Transcode speed vs cost: more parallel workers = faster, but idle workers waste money (use spot instances)
- [ ] Consistency for view count: exact (expensive DB locking) vs. eventual (batch counter flush) — eventual is fine
- [ ] SQL vs NoSQL for metadata: SQL (MySQL) is fine for structured video metadata; NoSQL for comments at scale
