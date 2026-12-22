# YouTube / Video Streaming

> **Interview Prompt:** "Design a video streaming service like YouTube or Netflix."

---

## Requirements

### Functional Requirements
- Upload videos (up to 10 GB); process and make available for streaming
- Stream videos at multiple quality levels (360p, 720p, 1080p, 4K)
- Adaptive bitrate — automatically adjust quality based on viewer's bandwidth
- Video search, recommendations, comments, likes
- Resume playback from where user left off

### Non-Functional Requirements
- **Scale:** 2B users; 500 hours of video uploaded per minute; 1B video views/day
- **Streaming throughput:** 1B views/day × 30 min avg × 5 Mbps avg = ~1,750 Pbps — served almost entirely by CDN
- **Upload latency:** video should be available for streaming within 5 minutes of upload completing
- **Availability:** 99.99% — a streaming outage during peak hours is a major incident

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Videos uploaded/day | 500 hr/min × 60 min × 24 hr | 720,000 hrs |
| Views/day | 1B | 1B |
| Views/sec | 1B / 86,400 | ~11,500 |
| Avg view duration | 30 min | |
| Avg bitrate | 5 Mbps | |
| Total CDN bandwidth | 11,500 × 5 Mbps | ~57 Tbps |
| Storage per hour of video | 1080p + multi-res ≈ 4 GB | |
| Storage per day | 720K hrs × 4 GB | ~2.9 PB |

---

## High-Level Architecture

```mermaid
flowchart TD
    subgraph Upload["Upload Path"]
        CR["<b>Creator</b><br/><small>Uploads video up to 10 GB<br/>Client chunks: 10 MB parts<br/>Resumes on failure (multipart upload)</small>"] --> US["<b>Upload Service</b><br/><small>Receives chunked upload<br/>Writes raw file to S3<br/>Triggers Kafka event on completion<br/>Deduplicates via content hash</small>"]
        US --> RS3[("<b>Raw S3</b><br/><small>Stores original upload<br/>Triggers transcoding pipeline<br/>Retained for re-transcoding</small>")]
        RS3 --> KF["<b>Kafka</b><br/><small>Transcoding job event<br/>Decouples upload from processing<br/>Durable: job survives worker crashes</small>"]
        KF --> TW["<b>Transcoding Workers</b><br/><small>FFmpeg: parallelized across segments<br/>Output: 360p, 720p, 1080p, 4K<br/>HLS: .m3u8 manifest + .ts segments<br/>Available within 5 min of upload</small>"]
        TW --> ES3[("<b>Encoded S3</b><br/><small>HLS segments per resolution<br/>4 GB per hour of video<br/>~2.9 PB/day at 500 hrs upload/min<br/>Object key: video_id/res/seg.ts</small>")]
        TW --> META["<b>Metadata Service</b><br/><small>Stores: title, description, tags<br/>Generates thumbnails (3 options)<br/>Triggers search indexing + recommendations<br/>Updates video status to READY</small>"]
        META --> PG[("<b>PostgreSQL / Cassandra</b><br/><small>Video metadata, view counts, likes<br/>Cassandra for time-series (view events)<br/>PostgreSQL for user/channel data</small>")]
        META --> IDX[("<b>Search Index</b><br/><small>Elasticsearch<br/>Indexed: title, description, tags, transcript<br/>Powers search + autocomplete</small>")]
        META --> REC["<b>Recommendation Engine</b><br/><small>Receives new video signal<br/>Collaborative filtering (watch history)<br/>Updates home feed candidates</small>"]
        ES3 --> CDP["<b>CDN Origin Push</b><br/><small>Popular content prefetched to CDN PoPs<br/>Trigger: view count &gt; threshold<br/>Avoids CDN MISS storms at viral spike</small>"]
    end

    subgraph Stream["Stream Path"]
        VW["<b>Viewer / Player</b><br/><small>ABR: Adaptive Bitrate<br/>Monitors bandwidth every 2s<br/>Switches resolution seamlessly<br/>Buffers 15s ahead</small>"] --> DNS["<b>DNS</b><br/><small>Geo-routed to nearest CDN PoP<br/>Anycast routing<br/>~57 Tbps total CDN bandwidth</small>"]
        DNS --> CDN["<b>CDN PoP</b><br/><small>Nearest edge server<br/>~95%+ cache hit for popular videos<br/>Serves .ts segments directly<br/>Saves massive origin bandwidth</small>"]
        CDN -->|"cache HIT"| SEG["<b>Return .ts segment</b><br/><small>2-10 second HLS segment<br/>Served directly from edge<br/>Latency: &lt;20ms at nearby PoP</small>"]
        CDN -->|"cache MISS"| ORI["<b>CDN Origin → S3</b><br/><small>Fetch from S3 + cache at edge<br/>Subsequent requests hit CDN<br/>Only for cold/rare content</small>"]
    end

    style CR fill:#3498db,color:#fff
    style VW fill:#3498db,color:#fff
    style US fill:#8e44ad,color:#fff
    style RS3 fill:#27ae60,color:#fff
    style KF fill:#e74c3c,color:#fff
    style TW fill:#8e44ad,color:#fff
    style ES3 fill:#27ae60,color:#fff
    style META fill:#8e44ad,color:#fff
    style PG fill:#27ae60,color:#fff
    style IDX fill:#27ae60,color:#fff
    style REC fill:#8e44ad,color:#fff
    style CDP fill:#6c3483,color:#fff
    style DNS fill:#6c3483,color:#fff
    style CDN fill:#6c3483,color:#fff
    style SEG fill:#27ae60,color:#fff
    style ORI fill:#27ae60,color:#fff
```

---

## Deep Dives

### 1. Upload Pipeline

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

---

### 2. Transcoding Pipeline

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

---

### 3. Adaptive Bitrate Streaming (ABR)

```
Player download algorithm:
  1. Download master.m3u8 → see available quality levels
  2. Start at lowest quality (avoid initial buffering)
  3. After each segment download, measure bandwidth:
     bandwidth = segment_size / download_time
  4. If bandwidth > next_quality_threshold → switch up
     If bandwidth < current_quality_threshold → switch down
  5. Download next segment from chosen quality level
  
Example:
  User on 10 Mbps connection:
    Starts at 360p (800 Kbps) → buffer fills fast → switches to 1080p (5 Mbps)
  User on 2 Mbps connection:
    Starts at 360p → bandwidth insufficient for 720p → stays at 360p
  User on spotty connection:
    Fluctuates between 360p and 720p as bandwidth changes
```

**Buffer management:**
- Player maintains 15–30 seconds of video buffer ahead of playback position
- Buffer fullness determines quality: low buffer → conservative (lower quality); full buffer → aggressive (higher quality)

---

### 4. CDN Strategy

```
90% of views are served entirely from CDN cache.

Cache hierarchy:
  CDN edge PoP (500+ locations globally) → CDN shield (10 regional origins) → S3

Cache warming:
  - Viral video: when views/hour spike → CDN detects → proactively replicates to all PoPs
  - New popular video: uploaded → push top-10 quality levels to CDN origin immediately
  - Long-tail video: first request at edge → cache miss → fetch from S3 → cache at edge
  
Cache TTL:
  Video segments: immutable (never change once encoded) → TTL = 1 year
  Manifests (.m3u8): may update if new quality added → TTL = 5 minutes
  Thumbnails: TTL = 24 hours
```

**Geo-DNS routing:** DNS resolver returns CDN PoP IP based on viewer's geographic location → nearest PoP serves the content. Tokyo viewer → Tokyo PoP, not US-East.

---

### 5. Resumable Playback

```sql
watch_history:
  user_id       UUID
  video_id      UUID
  watched_at    TIMESTAMPTZ
  progress_sec  INTEGER  -- last known position
  completed     BOOLEAN
  PRIMARY KEY (user_id, video_id)
```

**Update strategy:** client sends `PATCH /progress` every 15 seconds with current position. On re-open: `GET /progress?video_id=X` → seek to `progress_sec`.

**Lazy update:** don't write every second — too many writes. Write every 15 seconds OR on pause/tab-close event. Lost 15 seconds of progress on crash: acceptable.

---

## Data Model

```sql
videos:
  id              UUID PRIMARY KEY
  title           VARCHAR(500)
  owner_id        UUID
  description     TEXT
  duration_sec    INTEGER
  status          ENUM('uploading','processing','ready','deleted')
  view_count      BIGINT DEFAULT 0  -- denormalized for display
  like_count      BIGINT DEFAULT 0
  thumbnail_url   TEXT
  created_at      TIMESTAMPTZ

video_formats:
  video_id        UUID
  resolution      VARCHAR(10)   -- '360p', '720p', '1080p'
  bitrate_kbps    INTEGER
  s3_manifest_key TEXT          -- path to .m3u8
  size_bytes      BIGINT
  encoded_at      TIMESTAMPTZ

-- Comments stored separately (high write volume)
comments:
  id          UUID PRIMARY KEY
  video_id    UUID
  user_id     UUID
  content     TEXT
  like_count  BIGINT
  created_at  TIMESTAMPTZ
  parent_id   UUID  -- for nested comments (NULL = top-level)
  
  INDEX: (video_id, created_at DESC)

-- View count: use Redis INCR (avoid per-view DB write)
-- Batch flush Redis counts to PostgreSQL every hour
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Streaming protocol | HLS | DASH | HLS: Apple native, broader browser support; DASH: more flexible, used by Netflix |
| Transcoding | FFmpeg workers on Kafka | AWS Elastic Transcoder | Self-managed: cheaper at scale, more control; managed: simpler ops |
| CDN | Pull with push for popular | Push only | Hybrid: cost-effective; push only: expensive to push all videos everywhere |
| View counts | Redis INCR + batch flush | Direct DB write | Redis: handles 11,500 views/sec without DB bottleneck; DB write: deadlocks at scale |
| Storage | S3 + CDN | Self-hosted object store | S3: 11-nine durability, managed, cheap; self-hosted: expensive ops at this scale |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. Focus on YouTube (UGC upload) or Netflix (licensed content)?
2. Upload pipeline and transcoding in-scope, or just streaming?
3. Live streaming required, or only on-demand?
4. What content length — short clips (TikTok) or long-form (YouTube)?
5. Comments, recommendations in-scope?
6. Geographic restrictions (content licensing per region)?

### Expect from the interviewer (they will probe these)

1. **"Walk me through the upload pipeline."** → Client chunked upload → S3 raw → Kafka trigger → FFmpeg workers → multi-resolution encoded segments → CDN
2. **"What is HLS and how does it enable adaptive bitrate?"** → Breaks video into small segments (2–10 sec); manifest lists quality levels; player switches quality at segment boundaries based on measured bandwidth
3. **"Why split video into segments for transcoding?"** → Enables parallelism: 300 segments → 300 workers → transcodes in fraction of time vs sequential; also enables ABR switching at segment boundaries
4. **"How does the CDN serve 1B views/day?"** → 90%+ served from CDN cache; segments are immutable → indefinite cache TTL; geo-DNS routes to nearest PoP; on cache miss → fetch from S3 origin
5. **"How do you count views efficiently?"** → Redis INCR per view (in-memory, O(1)); batch flush to PostgreSQL every hour; avoids per-view DB write at 11,500/sec
6. **"How do you handle a video that goes viral (10M views in 1 hour)?"** → CDN traffic spike absorbed by edge caches; if origin-miss rate spikes → CDN replicates to more PoPs; S3 scales automatically; Kafka consumer scales transcoding workers horizontally
7. **"How is resumable playback implemented?"** → Client sends progress every 15 seconds to `watch_history` table; on re-open, fetch last position and seek
8. **"What if a transcoding worker crashes mid-job?"** → Kafka retains the job event until ACK; crashed worker doesn't ACK; job redelivered to another worker; idempotent: check if output segment already in S3 before re-encoding
9. **"How do you support 4K streaming globally?"** → 4K segments in S3 at CDN origin; pushed to major PoPs eagerly; long-tail PoPs on-demand; viewer's player only requests 4K if bandwidth supports it (ABR)
10. **"How do you implement video recommendations?"** → Separate ML service: collaborative filtering (users who watched X also watch Y); content features (title, tags, category); computed offline, stored as recommendation list per video/user in Cassandra; served via API

### Design variants

- **"Add live streaming"** → Encoder sends live video chunks to ingest server in real-time; chunks stored to S3 as they arrive; manifest updated in real-time; viewers lag by ~30 seconds (buffer); WebRTC for ultra-low-latency (1-2 sec) streaming
- **"Content licensing per region"** → Tag videos with allowed_regions set; edge CDN servers check request geo; return 403 for restricted regions; GeoIP database at CDN layer
- **"Optimize storage cost for rarely watched videos"** → Track view count over time; videos with < 100 views/month → move to S3 Glacier; on-demand thaw on request (adds 3-5 hour delay, acceptable for cold content)

