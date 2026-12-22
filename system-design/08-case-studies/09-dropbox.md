# Dropbox / Distributed File Storage

> **Interview Prompt:** "Design a file hosting service like Dropbox — sync files across devices, share with others."

---

## Requirements

### Functional Requirements
- Upload files from any device; sync across all user's devices automatically
- Share files and folders with other users (view/edit permissions)
- File versioning — restore previous versions
- Support large files (up to 10 GB per file)
- Work offline — sync when connectivity restored

### Non-Functional Requirements
- **Scale:** 500M registered users; 100M active; avg 10 GB quota per user = 1 EB total
- **Upload throughput:** avg 10 file uploads/day × 100M users = 1B uploads/day
- **Latency:** sync should propagate to other devices within seconds
- **Availability:** 99.99% — file sync disruption means lost work
- **Durability:** 11 nines (S3 provides this)

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Active users | 100M | 100M |
| Uploads/day | 10 × 100M | 1B |
| Avg file size | 500 KB | |
| Upload throughput | 1B × 500 KB / 86,400 | ~5.8 TB/sec peak |
| Storage | 100M users × 10 GB avg | 1 EB |
| Dedup savings (global) | ~30% content identical across users | ~300 PB saved |

---

## High-Level Architecture

```mermaid
flowchart TD
    DA["Device A\nedit file"]
    CA["Client App\nchunk + hash"]
    BS["Block Service"]
    S3[("S3 / GCS\nblock storage")]
    META["Metadata Service"]
    PG[("PostgreSQL\nfile tree, versions, chunks")]
    SVC["Sync Service\nKafka events"]
    NS["Notification Service\nWebSocket / long-poll"]
    DB["Device B / C / D\ndownload changed chunks"]
    ACL["ACL Service"]
    PT[("permissions table")]
    SLG["Shared Link Generator"]
    PSU["pre-signed URLs → S3"]

    DA --> CA
    CA --> BS
    BS --> META
    S3 -.->|stores blocks| BS
    PG -.->|file tree| META
    META --> SVC
    SVC --> NS
    NS --> DB

    subgraph Sharing
        ACL <-.-> PT
        SLG --> PSU
    end

    style DA fill:#3498db,color:#fff
    style DB fill:#3498db,color:#fff
    style CA fill:#8e44ad,color:#fff
    style BS fill:#8e44ad,color:#fff
    style META fill:#8e44ad,color:#fff
    style SVC fill:#e74c3c,color:#fff
    style NS fill:#8e44ad,color:#fff
    style S3 fill:#27ae60,color:#fff
    style PG fill:#27ae60,color:#fff
    style ACL fill:#8e44ad,color:#fff
    style PT fill:#27ae60,color:#fff
    style SLG fill:#8e44ad,color:#fff
    style PSU fill:#8e44ad,color:#fff
```

---

## Deep Dives

### 1. Chunking — the core innovation

Instead of uploading the whole file, the client splits it into 4 MB chunks, hashes each with SHA-256, and only uploads chunks that the server doesn't already have.

```java
static final int CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB

List<Chunk> chunkFile(Path filepath) throws Exception {
    List<Chunk> chunks = new ArrayList<>();
    try (InputStream in = Files.newInputStream(filepath)) {
        byte[] buffer = new byte[CHUNK_SIZE];
        int bytesRead;
        while ((bytesRead = in.read(buffer)) != -1) {
            byte[] chunk = Arrays.copyOf(buffer, bytesRead);
            String hash = DigestUtils.sha256Hex(chunk);
            chunks.add(new Chunk(hash, chunk));
        }
    }
    return chunks;
}

void uploadFile(Path filepath, String fileId, int version) throws Exception {
    List<Chunk> chunks = chunkFile(filepath);
    List<String> hashes = chunks.stream().map(Chunk::hash).collect(Collectors.toList());

    Set<String> missingHashes = new HashSet<>(api.checkChunks(hashes).getMissing());

    for (Chunk chunk : chunks) {
        if (missingHashes.contains(chunk.hash())) {
            s3.putObject(chunk.hash(), chunk.data());
        }
    }

    api.createVersion(fileId, version, hashes);
}
```

**Benefits:**
- **Delta sync:** edit a 1 GB file → only the changed 4 MB chunk uploads, not the whole file
- **Global deduplication:** same 4 MB chunk uploaded by 1,000 users stored once. `s3_path = f'blocks/{chunk_hash}'` — hash is the key, not the filename
- **Resumable uploads:** on network failure, resume from last ACK'd chunk

---

### 2. Metadata Storage

```sql
-- File and folder tree
files:
  id              UUID PRIMARY KEY
  owner_id        UUID REFERENCES users(id)
  name            VARCHAR(500)
  parent_folder_id UUID REFERENCES files(id)  -- NULL for root
  is_folder       BOOLEAN DEFAULT FALSE
  is_deleted      BOOLEAN DEFAULT FALSE
  created_at      TIMESTAMPTZ
  updated_at      TIMESTAMPTZ

-- Versions of each file
file_versions:
  id              UUID PRIMARY KEY
  file_id         UUID REFERENCES files(id)
  version_number  INTEGER
  total_size      BIGINT
  created_at      TIMESTAMPTZ
  created_by_device_id UUID

-- Which chunks (in order) make up this version
version_chunks:
  version_id      UUID REFERENCES file_versions(id)
  sequence        INTEGER          -- order of chunk in file
  chunk_hash      VARCHAR(64)      -- SHA-256 hex
  PRIMARY KEY (version_id, sequence)

-- Content-addressed block store (reference counted)
chunks:
  hash            VARCHAR(64) PRIMARY KEY
  s3_path         VARCHAR(500)
  size_bytes      INTEGER
  ref_count       INTEGER DEFAULT 0  -- decrement on version delete; GC when 0
```

---

### 3. Sync Flow — Multi-Device

```
Device A edits file X:
  1. Client detects file change (OS file watcher: inotify / FSEvents / ReadDirectoryChangesW)
  2. Client re-chunks modified file; computes hashes
  3. Client calls POST /sync:
     { file_id, local_version, chunk_hashes: [...] }
  4. Server checks which chunks are new → returns missing list
  5. Client uploads only new chunks to S3 (pre-signed URLs)
  6. Client calls PATCH /files/{id}/version to register new version
  7. Server publishes change event to Kafka: { user_id, file_id, new_version }
  8. Notification Service: look up all of user's connected devices in Redis
  9. Push "file changed" event via WebSocket to Device B, C
  10. Device B receives notification → calls GET /files/{id}/version
  11. Device B downloads only new/changed chunks from S3 → reconstructs file
```

**Race condition (two devices edit same file simultaneously):**
- Both upload their versions
- Server detects version conflict: `base_version` on both edits is the same
- Creates a "conflict copy": `filename (conflicted copy - Device A - 2024-01-01).docx`
- User sees both versions; chooses which to keep

---

### 4. Sharing and Access Control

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

---

### 5. File Versioning and Garbage Collection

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

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Chunk size | 4 MB | 1 MB or 10 MB | 4 MB: balance between granularity of dedup and upload overhead |
| Chunk hash | SHA-256 | MD5 | SHA-256: collision-resistant; MD5 has known attacks (security-sensitive) |
| Deduplication | Global (content-addressed) | Per-user | Global: huge storage savings; requires careful ref-counting for GC |
| Metadata DB | PostgreSQL | DynamoDB | PostgreSQL: relational (file tree, versions); DynamoDB for simpler KV lookups |
| Sync notification | WebSocket | Long polling | WebSocket: lower latency, persistent connection; long poll simpler but higher overhead |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What file size limits? Consumer (Dropbox) vs enterprise (large CAD files)?
2. How many versions to retain? Is versioning a feature for all tiers?
3. Cross-device sync: mobile + desktop? What about web upload?
4. Sharing: external users (unauthenticated shared links) or only within the platform?
5. Offline support required? (affects conflict resolution design)
6. Deduplication: within user, or globally across all users?

### Expect from the interviewer (they will probe these)

1. **"How does chunking enable delta sync?"** → Client re-chunks modified file; only chunks with new hashes need uploading; unchanged chunks already on S3
2. **"How does global dedup work?"** → Chunk hash = content address = S3 key; if 1,000 users upload same 4 MB chunk, stored once; ref_count tracks how many versions reference it
3. **"How do you sync across devices?"** → Change event → Kafka → Notification Service → WebSocket push to all user's devices; each device downloads only new/changed chunks
4. **"How do you handle conflicts?"** → Detect: both devices have same `base_version` before their edits; create conflict copy for both; user reconciles
5. **"How do you handle large file uploads (10 GB)?"** → Multipart upload to S3: parallel chunk uploads, checkpoint progress in Redis; resume on failure from last ACK'd chunk
6. **"How does garbage collection work?"** → ref_count per chunk; version delete decrements ref_count; background sweeper deletes chunks with ref_count = 0 from S3
7. **"How do you generate pre-signed URLs for direct S3 download?"** → AWS SDK: `generate_presigned_url('get_object', ...)` with expiry; client downloads directly from S3, bypassing app servers
8. **"What if the client goes offline and edits a file?"** → Offline changes queue locally; on reconnect, check if server version changed; if yes → conflict; if no → upload as new version
9. **"How do you support folder-level sharing?"** → Permissions inherit from parent folder; check ACL tree on every access; cache resolved permissions in Redis (TTL 1 min)
10. **"How do you handle rename/move operations?"** → Update `name` and `parent_folder_id` in metadata DB; no data movement in S3 (chunks don't move, only the metadata pointer changes)

### Design variants

- **"Make it work for enterprise (strict compliance, e-discovery)"** → Immutable versions with legal hold; WORM storage in S3; audit log of all access events; data residency compliance (EU files stay in EU)
- **"Scale to 1 billion users"** → Shard metadata DB by user_id; partition S3 by chunk_hash prefix; regional deployments with S3 cross-region replication for disaster recovery
- **"Real-time collaborative editing (like Google Docs)"** → Operational Transformation (OT) or CRDTs for concurrent edits; much more complex than file-level sync — Google Docs-level architecture

