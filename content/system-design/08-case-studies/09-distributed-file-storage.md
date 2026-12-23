---
id: sd-case-studies-distributed-file-storage
title: Distributed File Storage (Dropbox)
slug: /system-design/case-studies/distributed-file-storage
track: system-design
prerequisites: []
minutes: 16
tags: []
---

# Distributed File Storage (Dropbox)

> **Interview Prompt:** "Design a distributed file storage system like Dropbox — users upload files from any device, see them synced across all their devices, and can share with others."

---

## Requirements

### Functional Requirements
- Upload files from any device (desktop, mobile, web)
- Files sync automatically across all of a user's devices
- Share files/folders with other users (view or edit permissions)
- Versioning — restore previous versions of a file
- Support files up to 50 GB; total storage per user up to 1 TB

### Non-Functional Requirements
- **Scale:** 500M registered users, 100M active, avg 10 uploads/day per active user
- **Reliability:** files must never be lost (99.999% durability)
- **Consistency:** within a device, file state must be consistent; across devices, eventual consistency within seconds is acceptable
- **Efficiency:** minimize bandwidth — only upload/download changed portions (delta sync)
- **Performance:** small files (< 1MB) upload in < 1 second; large files resumable

---

## Scale Estimation

| Metric | Value |
|---|---|
| Active users | 100M |
| Uploads per active user/day | 10 |
| Total uploads/day | 1B |
| Avg file size | 500 KB |
| Upload throughput | 1B × 500KB / 86400s ≈ 5.8 GB/s |
| Total storage (100M users × 10 GB avg) | 1 Exabyte (deduplicated) |
| Metadata reads/sec | ~100K (file tree, sharing lookups) |
| Sync notifications/sec | ~100K (device-to-device change propagation) |

Storage is the dominant cost. Deduplication at the chunk level is critical — the same file (e.g., a popular template) uploaded by 1M users is stored once.

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    CL["<b>Desktop / Mobile Client</b><br/><small>Client daemon watches filesystem<br/>On change: chunk file → 4 MB blocks<br/>SHA-256 each chunk → only upload new chunks<br/>Delta sync: 1 changed chunk = 4 MB upload (not full file)</small>"]
    AG["<b>API Gateway</b><br/><small>TLS termination · JWT auth<br/>Routes: /metadata → Metadata Service<br/>Routes: /blocks → Block Service<br/>Issues pre-signed S3 URLs for uploads</small>"]
    META["<b>Metadata Service</b><br/><small>Owns: file names, paths, ownership, sharing<br/>File versioning (keeps last N versions)<br/>ACL checks (view/edit per user)<br/>Writes events to Kafka on change</small>"]
    BS["<b>Block Service</b><br/><small>Content-addressed storage<br/>SHA-256(chunk) = S3 key<br/>Same content = same key = zero duplicates<br/>~95% dedup rate for enterprise docs</small>"]
    MDB[("<b>Metadata DB</b><br/><small>PostgreSQL<br/>Tables: files, chunks, shares, versions<br/>~100K metadata reads/sec<br/>File tree + ACLs → relational fits well</small>")]
    S3[("<b>Object Storage</b><br/><small>S3 / Blob Store<br/>~1 Exabyte total (100M users × 10 GB)<br/>Key = SHA-256(chunk)<br/>15-min pre-signed URLs for direct upload</small>")]
    SYNC["<b>Sync Service</b><br/><small>Kafka consumer + WebSocket push<br/>On metadata change → notify all user's devices<br/>~100K sync notifications/sec<br/>Each device fetches only changed chunks</small>"]

    CL -->|"HTTPS"| AG
    AG --> META
    AG --> BS
    META --> MDB
    BS --> S3
    MDB --> SYNC

    style CL fill:#3498db,color:#fff
    style AG fill:#6c3483,color:#fff
    style META fill:#8e44ad,color:#fff
    style BS fill:#8e44ad,color:#fff
    style MDB fill:#27ae60,color:#fff
    style S3 fill:#27ae60,color:#fff
    style SYNC fill:#e74c3c,color:#fff
```

**Key separation:**
- **Metadata Service:** file names, paths, ownership, sharing, versioning — small records, SQL
- **Block Service:** actual file bytes, split into chunks — large binary blobs, object storage
- **Sync Service:** tells other devices "file X changed" — pub/sub

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Chunk size | 4 MB fixed | Variable (rolling hash / Rabin fingerprint) | Fixed: simpler implementation; variable: better dedup for in-place text edits |
| Content-addressed storage | SHA-256 hash as S3 key | Filename-based storage | Hash is the address: same content = same key = zero duplicates by construction |
| Metadata storage | SQL (PostgreSQL) | NoSQL (DynamoDB) | File tree hierarchy, ACLs, versioning — relational joins natural; metadata volume is small |
| File transfer | Pre-signed S3 URLs (bypass app servers) | Proxy through API servers | Pre-signed: eliminates bandwidth cost and latency; proxy: simpler ACL enforcement |
| Sync mechanism | Kafka events → WebSocket push to devices | Client polling | Push-based: real-time (seconds); polling: simple but high latency for real-time feel |

### Numbers to Remember

- **4 MB** chunk size — balance between delta sync granularity and S3 request count
- **SHA-256** content hash — 64-char hex string as S3 object key; content dedup by construction
- **15 min** pre-signed URL TTL — enough for upload; auto-expires if abandoned
- **~1 Exabyte** estimated total storage for 100M users × 10 GB avg (after global dedup)
- **5.8 GB/s** upload throughput at scale (1B uploads/day × 500 KB avg)
- **~95% chunk dedup rate** for typical enterprise documents (templates, standard agreements reused heavily)

### Interview Talking Points

1. **"How do you minimize bandwidth during sync?"**
   → Chunk the file into 4 MB pieces; compute SHA-256 of each. Only upload chunks whose hash the server doesn't already have. A 100 MB file with one paragraph changed = 1 chunk (4 MB) uploaded, not 100 MB.

2. **"How do you avoid storing duplicate files across users?"**
   → Content-addressed storage: SHA-256 hash is the S3 key. Two users uploading the same PDF → same hash → one S3 object. `ref_count` increments per user; chunk deleted only when ref_count drops to 0.

3. **"How do other devices know a file changed?"**
   → Metadata Service publishes `file_changed` event to Kafka. Sync Service subscribes and pushes to all of the user's connected devices via WebSocket. Devices download only the changed chunks.

4. **"How do you handle large file uploads over bad connections?"**
   → Resumable: `POST /upload/init` → `upload_id`. Each chunk uploaded separately with sequence number. If disconnected, `GET /upload/{id}/status` returns completed chunk list. Resume from first missing chunk.

5. **"How do you handle conflicts when two devices edit the same file offline?"**
   → Last-write-wins for simple cases. Conflict (both modified offline): create "file (conflicted copy, Device, Date).ext" alongside the original. User resolves manually — same behavior as Dropbox.

### API Design

```
Initiate upload:
  POST /api/v1/files/upload/init
    Body: { "filename": "report.pptx", "size_bytes": 104857600,
            "chunk_count": 25, "parent_folder_id": "f_abc" }
    201: { "upload_id": "u_xyz",
           "new_chunk_hashes": ["sha256:a3f9...", "sha256:c1d4..."],  // only upload these
           "pre_signed_urls": [ { "hash": "sha256:a3f9...", "url": "https://s3...", "expires_in": 900 } ] }

Upload chunk directly to S3 (bypasses API servers):
  PUT {pre_signed_url}  body=chunk_bytes
  200: S3 ETag

Confirm upload complete:
  POST /api/v1/files/upload/{upload_id}/complete
    Body: { "chunks": [ { "seq": 0, "hash": "sha256:a3f9..." }, ... ] }
    201: { "file_id": "file_xyz", "version": 1, "size_bytes": 104857600 }

Download file:
  GET /api/v1/files/{id}
    200: { "file_id": "file_xyz", "name": "report.pptx", "version": 3,
           "chunks": [ { "seq": 0, "hash": "sha256:a3f9...", "pre_signed_url": "https://s3..." } ] }
  (Client: download chunks in parallel, reassemble)

Share:
  POST /api/v1/files/{id}/share
    Body: { "user_email": "colleague@company.com", "permission": "read" }
    201: { "share_id": "sh_xyz", "share_link": "https://files.example.com/s/xyz" }

Restore version:
  POST /api/v1/files/{id}/restore
    Body: { "version": 2 }
    200: { "current_version": 4 }  // new version pointing at version-2 chunks (no re-copy)
```

### Failure Scenarios

```
S3 DOWN
  → Uploads fail (503); client retries with exponential backoff
  → Downloads: CDN edge may serve recently cached popular files; cold files unavailable
  → S3 is multi-AZ (99.99% availability, 11-9s durability); true outage is extremely rare
  → Pre-signed URLs fail: show "sync paused" to user; queue changes locally for retry

Metadata DB DOWN (PostgreSQL)
  → File writes fail even if S3 succeeded (upload_complete step returns 503)
  → Mitigation: upload_id stored in Redis; client retries complete step when DB recovers
  → Reads: file listings unavailable; client falls back to locally cached directory tree
  → PostgreSQL auto-failover via Patroni in ~30s

Sync Service DOWN (Kafka + WebSocket notifications)
  → Real-time push stops; devices fall back to polling (/files/changes?since={cursor}) every 60s
  → Changes still persist in DB+S3; full consistency restored when Sync Service recovers
  → User experience: file changes appear on other devices within ~60s instead of <5s normally

Client Goes Offline Mid-Upload
  → Progress saved in Redis: HSET upload:{upload_id} chunk_seq 1 ...
  → On reconnect: GET /upload/{id}/status → list of completed chunks → resume from missing chunk
  → Redis TTL: 24h; abandoned uploads auto-cleaned
  → No orphaned S3 chunks: ref_count only incremented on upload_complete
```

### Scaling Strategy

```
PHASE 1: 1M active users, 10M files
  → Single PostgreSQL primary + replica, single S3 bucket, 3 Sync Service nodes

PHASE 2: 100M active users, 10B files
  → Shard metadata DB by user_id (8 shards) — file trees are user-scoped, no cross-shard joins
  → S3 Intelligent Tiering: active chunks → S3 Standard, old versions → S3 Glacier (90% cost saving)
  → Dedicated Chunk Registry service with Redis cache (avoid S3 HEAD checks for existing hashes)
  → CDN for download acceleration (popular shared documents)

PHASE 3: 1B users, Exabyte-scale
  → Multi-region active-active: user's "home region" stores their files; shared files replicated
  → 3-tier dedup: device-level, account-level, global (each tier catches different patterns)
  → Erasure coding for cold storage (saves ~50% vs full 3× replication)
  → ML model: predict which files a user will open next → pre-fetch chunks to edge cache
```

### Flow Summary

```
UPLOAD (file changed on device):
  Client Daemon detects change → split into 4 MB chunks + compute SHA-256 of each
  → POST /upload/init → server returns which chunk hashes it doesn't have
  → Client: PUT only new/changed chunks directly to S3 (pre-signed URLs)
  → POST /upload/complete → Metadata DB updated (new version + ordered chunk list)
  → Kafka event: file_changed → Sync Service → WebSocket push to all user's other devices
  → Other devices: download only the changed chunks → reassemble locally

DOWNLOAD (file opened on another device):
  → GET /api/v1/files/{id} → pre-signed S3 URLs per chunk (or CDN URLs for shared files)
  → Client: download chunks in parallel directly from S3/CDN
  → Reconstruct file locally
```

---

## Deep Dives

### Sharing and Access Control

```sql
permissions:
  id              UUID
  resource_id     UUID         -- file or folder ID
  resource_type   VARCHAR(20)  -- 'file', 'folder'
  grantee_id      UUID         -- user or group
  grantee_type    VARCHAR(20)  -- 'user', 'group'
  permission      VARCHAR(20)  -- 'viewer', 'editor', 'owner'
  created_at      TIMESTAMPTZ
```

**Shared links:**
```java
String createSharedLink(String fileId, String permission, long expiresInSeconds) {
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(
        SecureRandom.getInstanceStrong().generateSeed(32)
    );
    sharedLinks.insert(new SharedLink(
        token, fileId, permission,
        Instant.now().plusSeconds(expiresInSeconds)
    ));
    return "https://dropbox.com/sh/" + token;
}

String resolveSharedLink(String token) {
    SharedLink link = sharedLinks.get(token);
    if (link == null || link.expiresAt().isBefore(Instant.now())) {
        throw new PermissionDeniedException();
    }
    // Generate pre-signed S3 URL for direct download
    return s3.generatePresignedUrl("blocks", link.s3Path(), Duration.ofHours(1));
}
```

### File Versioning and Garbage Collection

```
Keep last 30 versions per file (or configurable per tier):

Retention policy:
  - Delete version_chunks entries for versions beyond N
  - Decrement ref_count on each chunk referenced by deleted version
  - Background GC: DELETE FROM chunks WHERE ref_count = 0
  - DELETE from S3: chunks with ref_count = 0 → s3.delete_object(key=chunk_hash)

Storage tiers:
  Recent 3 versions: S3 Standard (fast, $0.023/GB)
  Versions 4–30: S3 Infrequent Access ($0.0125/GB)
  Archive (> 30 versions): S3 Glacier ($0.004/GB)
```


**Why chunk files?**

If you edit one sentence in a 10 GB file, you don't want to re-upload 10 GB. Chunking enables delta sync: only the changed chunk is uploaded.

```
File: "presentation.pptx" (100 MB)
              ↓ split
Chunk 1: bytes 0–4MB      hash: SHA-256 → "a3f9..."
Chunk 2: bytes 4–8MB      hash: SHA-256 → "b7e2..."
Chunk 3: bytes 8–12MB     hash: SHA-256 → "c1d4..."  ← only this changed
...
Chunk 25: bytes 96–100MB  hash: SHA-256 → "f8a1..."
```

**Sync flow with chunking:**
```
1. Client: file changed → split into 4MB chunks, compute SHA-256 of each
2. Client → Metadata Service: "file X now has chunks [a3f9, b7e2, NEW_HASH, ...]"
3. Metadata Service → Client: "which of these chunk hashes do we NOT have?"
4. Client: upload ONLY the chunks we don't have to Block Service → S3
5. Metadata Service: update file record to reference new chunk list + version
6. Metadata Service → Kafka: publish file_changed event
7. Sync Service → all User's other devices via WebSocket: "file X updated"
8. Other devices: download only the new/changed chunks → reconstruct file
```

**Chunk size tradeoff:**
| Chunk Size | Pros | Cons |
|---|---|---|
| 1 MB | Fine-grained delta sync | More metadata overhead, more S3 requests |
| 4 MB | Good balance | Standard choice |
| 16 MB | Fewer requests for large files | Less efficient for small edits |

Fixed 4 MB chunks are simple. Variable-size chunks (content-defined chunking using rolling hash like Rabin fingerprint) provide better dedup for edits that insert content in the middle of a file.

### Deduplication at the chunk level

**Global deduplication:** If two users upload the same file (e.g., a popular PDF), the chunks have identical hashes → stored once in S3.

```
Block Service:
  chunk_store: { SHA-256_hash → S3_path, ref_count }
  
  store_chunk(hash, data):
    if hash NOT in chunk_store:
      s3.put(key=hash, data=data)
      chunk_store[hash] = { s3_path: "s3://chunks/{hash}", ref_count: 0 }
    chunk_store[hash].ref_count += 1
    return s3_path

  delete_chunk(hash):
    chunk_store[hash].ref_count -= 1
    if ref_count == 0:
      s3.delete(key=hash)
      del chunk_store[hash]
```

This is **content-addressed storage** — the hash IS the address. No duplicates possible by construction.

### Metadata Store

```sql
users:
  id BIGINT PRIMARY KEY
  email VARCHAR(255) UNIQUE
  storage_quota_bytes BIGINT DEFAULT 10737418240   -- 10 GB

files:
  id BIGINT PRIMARY KEY (Snowflake ID)
  owner_id BIGINT REFERENCES users(id)
  parent_folder_id BIGINT REFERENCES files(id)   -- NULL for root
  name VARCHAR(1024) NOT NULL
  is_folder BOOLEAN DEFAULT FALSE
  is_deleted BOOLEAN DEFAULT FALSE
  created_at TIMESTAMP
  updated_at TIMESTAMP

file_versions:
  id BIGINT PRIMARY KEY
  file_id BIGINT REFERENCES files(id)
  version INT NOT NULL
  size_bytes BIGINT
  created_at TIMESTAMP
  created_by_device VARCHAR(64)

file_chunks:
  file_version_id BIGINT REFERENCES file_versions(id)
  sequence INT NOT NULL   -- chunk order (0, 1, 2, ...)
  chunk_hash CHAR(64)    -- SHA-256
  PRIMARY KEY (file_version_id, sequence)

acl:
  file_id BIGINT REFERENCES files(id)
  user_id BIGINT REFERENCES users(id)
  permission ENUM('read', 'write', 'owner')
  PRIMARY KEY (file_id, user_id)
```

**Key pattern:** Files are separated from their versions; versions reference ordered chunk lists. Retrieving a file = get latest version → get chunks in order → fetch each chunk from S3 → reassemble.

### Sync and Conflict Resolution

**Conflict scenario:**
- User edits `report.docx` on laptop (offline)
- Simultaneously edits the same file on phone (offline)
- Both come online → conflict

**Strategy: "conflicted copy" (Dropbox approach)**
```
1. Last-write-wins for simple cases (file not edited on both devices offline)
2. Conflict: create "report (conflicted copy, John's iPhone, 2024-01-15).docx"
   - Both versions preserved
   - User manually resolves
3. For structured types (Google Docs approach): operational transforms — merge changes
   - Complex; Dropbox doesn't do this for arbitrary files
```

### Upload Resumability for Large Files

```
Resumable upload protocol:
1. Client: POST /upload/init { file_size, chunk_count } → upload_id
2. Client: for each chunk:
   POST /upload/{upload_id}/chunk/{seq} body=chunk_data
   Server: store chunk to S3; record seq as uploaded
3. If network drops: 
   GET /upload/{upload_id}/status → { completed_chunks: [0,1,2,5,6] }
   Client resumes from missing chunk 3
4. POST /upload/{upload_id}/complete → server assembles metadata

Upload progress stored in Redis:
  HSET upload:{upload_id} chunk_0 1 chunk_1 1 chunk_3 1 ...
  EXPIRE upload:{upload_id} 86400  -- abandon incomplete uploads after 24h
```

### Pre-signed URLs for Direct Upload/Download

Instead of routing file bytes through app servers (expensive bandwidth):

```
Upload flow:
  1. Client → Metadata Service: "I want to upload chunk {hash}"
  2. Metadata Service → S3: generate pre-signed PUT URL (valid 15 min)
  3. Metadata Service → Client: { upload_url: "https://s3.amazonaws.com/...?signature=..." }
  4. Client: PUT chunk directly to S3 (bypasses app servers)
  5. Client → Metadata Service: "chunk {hash} uploaded"

Download flow:
  1. Client → Metadata Service: "give me file X"
  2. Metadata Service: resolve chunks, generate pre-signed GET URLs
  3. Client: downloads chunks directly from S3
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Content-addressed chunk storage | Yes | File-level storage | Enables global dedup; changed chunk = new hash = new S3 key; unchanged chunks reuse existing |
| SQL for metadata | Yes | NoSQL (DynamoDB) | File tree hierarchy, ACLs, versioning — relational queries are natural; scale is manageable (metadata is small) |
| Delta sync via chunking | Yes | Full file re-upload | 4 MB chunks with hash check: only upload the diff; critical for mobile data usage |
| Eventual consistency for sync | Yes | Strong consistency | Acceptable to see a 2-3 second lag before other devices see changes; synchronous would be too slow |
| Pre-signed S3 URLs | Yes | Proxy through app servers | Bypassing app servers eliminates bandwidth cost and latency |

---

## Interview Questions

### Ask the interviewer (clarify before designing)
1. What's the max file size — 50 GB? (affects chunking strategy and resumability)
2. Do we need real-time collaboration (like Google Docs) or just file sync?
3. How many versions should we retain per file?
4. Is deduplication a priority (cost optimization) or a nice-to-have?
5. What devices need to be supported — desktop, mobile, web browser?
6. Are there compliance requirements (GDPR, data residency) that affect where we store data?

### Expect from the interviewer (they will probe these)
1. **"How do you minimize bandwidth during sync?"** → Chunk the file (4 MB chunks); hash each chunk; only upload chunks with new hashes. Delta sync.
2. **"How do you avoid storing duplicate files across users?"** → Content-addressed chunk store: SHA-256 hash as key. Same content = same hash = one S3 object regardless of how many users store it.
3. **"How does conflict resolution work when two devices edit offline?"** → Last-write-wins for simple cases; create "conflicted copy" when both devices modified the same file offline. Operational transforms only for collaborative document types.
4. **"How do you notify other devices when a file changes?"** → Metadata Service publishes file_changed event to Kafka; Sync Service forwards to all of the user's connected devices via WebSocket.
5. **"How do you handle large file uploads over unreliable connections?"** → Chunked upload with upload_id; track completed chunks in Redis; resume from first missing chunk on reconnect.
6. **"How do you scale the metadata store?"** → Shard users to database instances; file tree queries are always scoped to a user (never cross-user joins), so sharding by user_id works cleanly.
7. **"How do you handle storage quota?"** → Check available quota before upload; deduct on successful commit; quota check is optimistic (pre-check), quota enforcement is strict (commit fails if over limit).
8. **"How do you handle deletion and versioning?"** → Soft-delete with `is_deleted` flag; versions retained for N days (configurable); background job sweeps old versions; chunk ref_count decrements, S3 object deleted when ref_count = 0.

### Design variants (follow-up directions)
- **"Add real-time collaboration (like Google Docs)"** → Operational Transformation (OT) or CRDT for concurrent edits; WebSocket for real-time character-level updates; version vector for conflict detection
- **"Add end-to-end encryption"** → Client-side encryption (file encrypted before upload); server stores ciphertext; key derived from user password, never sent to server; tradeoff: server can't search content
- **"Add thumbnail generation"** → Worker subscribes to upload events; for image files, generates 3 sizes (small/medium/large); stores in S3; serves via CDN; async so it doesn't block the upload response

