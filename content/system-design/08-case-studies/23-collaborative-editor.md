---
id: sd-case-studies-collaborative-editor
title: Collaborative Real-time Editor (Google Docs / Figma)
slug: /system-design/case-studies/collaborative-editor
track: system-design
prerequisites: []
minutes: 9
tags: []
---

# Collaborative Real-time Editor (Google Docs / Figma)

## Requirements

**Functional:**
- Multiple users edit the same document simultaneously
- Changes appear on all users' screens within ~100ms
- Support text editing, cursors, selections visible for all collaborators
- Offline editing with sync on reconnect
- Undo/redo history (per user and global)
- Persistent document storage with version history

**Non-functional:**
- Convergence: all clients reach identical state eventually
- No lost edits (concurrent edits from different users both preserved)
- 1M documents, 100M users, 10K concurrent collaborative sessions
- Latency for edit propagation: <100ms for co-located users

## Scale Estimation

| Metric | Value |
|---|---|
| Total documents | 1M |
| Concurrent collaborative sessions | 10K |
| Users per session (avg) | 3 |
| Operations/sec per session | 5–50 (keystrokes) |
| Total ops/sec | 500K/sec peak |
| Document size (avg) | 100 KB (compressed) |

## Architecture Diagram

```mermaid
flowchart TD
    CL["Clients — Browser / Desktop\nLocal document state + pending ops buffer"]
    CS["Collaboration Server\nOT/CRDT engine per document session\n- Transform concurrent ops\n- Broadcast to all clients"]
    RP["Redis Pub/Sub\nbroadcast ops to all\nserver instances"]
    OL["Operation Log — Kafka\npersist all ops for\nreplay + history"]
    DS["Document Store — S3\nsnapshots every 100 ops"]
    PG["PostgreSQL\ndoc metadata, permissions, sharing"]

    CL -->|"WebSocket (persistent)"| CS
    CS --> RP
    CS --> OL
    RP --> DS
    OL --> PG

    style CL fill:#4A90D9,color:#fff
    style CS fill:#9B59B6,color:#fff
    style RP fill:#F39C12,color:#fff
    style OL fill:#E74C3C,color:#fff
    style DS fill:#27AE60,color:#fff
    style PG fill:#27AE60,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Conflict resolution | CRDT (Conflict-free Replicated Data Type) | OT (Operational Transformation) | CRDT: simpler to implement correctly, no central authority needed, offline-first; OT: requires central server for transformation, but Google Docs uses it; both converge |
| Real-time transport | WebSocket (persistent bidirectional) | HTTP long-polling, SSE | WebSocket: lowest latency, bidirectional; SSE: server→client only; long-polling: high overhead |
| State broadcast | Redis Pub/Sub per doc_id channel | Direct server-to-server RPC | Redis: decouples servers; multiple servers can join same doc session via pub/sub |
| Persistence | Snapshot every N ops + operation log (Kafka) | Full document save per op | Per-op DB write = DB bottleneck at 500K ops/sec; snapshots + log = efficient; rebuild = replay ops from last snapshot |
| Cursor/presence | Redis HSET (user_id → cursor_pos, TTL 30s) | Included in op messages | Separate presence channel: cursor updates are high-frequency + low-importance; don't pollute op log |

### Numbers to Remember

- **100ms** target for op propagation (typing → all users see it)
- **Snapshot every 100 ops** to bound replay time (worst case: replay 100 ops from snapshot)
- **WebSocket connection**: ~8 KB memory per connection; 10K sessions × 3 users = 30K connections
- **CRDT timestamp**: Lamport clock or Hybrid Logical Clock (HLC) per operation
- **Offline sync**: client buffers ops locally → on reconnect: submit all pending ops → server resolves conflicts
- **Operation types:** `insert(pos, text)`, `delete(pos, len)`, `format(range, attrs)` (rich text)

### Interview Talking Points

1. **"What is CRDT and why does it guarantee convergence?"**
   → CRDT (Conflict-free Replicated Data Type): data structure where operations can be applied in any order and still reach the same final state. For text: assign each character a unique immutable ID + logical timestamp. Insert = "insert after character ID X". Even if two users insert at the same position simultaneously → deterministic tie-breaking by user_id → both characters preserved, same order on all clients.

2. **"What problem does Operational Transformation (OT) solve?"**
   → User A inserts "X" at position 5. User B deletes position 5 at the same time. If B's delete arrives at A after A's insert: delete must be transformed to position 6 (account for A's insert). OT: when two concurrent ops arrive, transform the later op relative to the earlier op. Requires a central server to establish op ordering.

3. **"How do you handle a user going offline for 30 minutes then reconnecting?"**
   → Client buffers all local ops with Lamport timestamps while offline. On reconnect: sends buffered ops with their original timestamps. Server's CRDT engine replays ops in timestamp order → conflict resolution runs → server broadcasts the resolved state to all clients. Client receives corrected state + merges with local state.

4. **"How do you implement undo/redo with concurrent edits?"**
   → Per-user undo stack. Undoing user A's op doesn't affect user B's edits. Undo = insert a "tombstone-removal" op for A's last op (CRDT: soft-delete the character A inserted). Complex: if B edited the same character A wants to undo → undo becomes a no-op or partial.

5. **"How does presence (cursor positions) work?"**
   → Separate lightweight channel from document ops. Cursor updates sent every 100ms (not on every keystroke). Redis HSET: `presence:{doc_id}:{user_id}` → `{pos, color, name}` with TTL 30s. All clients subscribe to `presence:{doc_id}` channel → receive cursor updates via Redis Pub/Sub → render as colored cursors.

### API Design

```
Document:
  POST /api/v1/documents
    Body: { "title": "Untitled Document", "type": "text" }
    201: { "doc_id": "d_xyz", "share_url": "https://docs.example.com/d/d_xyz" }

  GET /api/v1/documents/{id}
    200: { "doc_id": "d_xyz", "title": "...", "content": {...CRDT state...},
           "version": 1234, "last_modified": "...", "owner": "u_abc",
           "collaborators": ["u_bob", "u_carol"] }

  PATCH /api/v1/documents/{id}         (rename / change sharing settings)

Collaboration (WebSocket):
  ws://collab.example.com/docs/{doc_id}?token=JWT

  Client → Server messages:
    { "type": "op", "op": { "type": "insert", "char_id": "c_new_1",
      "after_id": "c_prev_xyz", "text": "h", "user_id": "u_abc",
      "lamport_clock": 42 } }
    { "type": "cursor", "pos": 123, "user_id": "u_abc" }
    { "type": "ping" }

  Server → Client messages:
    { "type": "op", "op": {...same structure...}, "server_seq": 1235 }
    { "type": "cursor", "user_id": "u_bob", "pos": 89, "color": "#3498db" }
    { "type": "presence_joined", "user": { "id": "u_bob", "name": "Bob" } }
    { "type": "presence_left", "user_id": "u_bob" }
    { "type": "snapshot", "content": {...full CRDT state...}, "version": 1234 }

History / versioning:
  GET /api/v1/documents/{id}/history?limit=20
    200: { "versions": [ { "version": 1234, "timestamp": "...",
           "user_id": "u_abc", "op_count": 5, "summary": "Added paragraph" } ] }

  GET /api/v1/documents/{id}/snapshot?version=1200
    200: { "content": {...} }   (restore to past version)

Sharing:
  PATCH /api/v1/documents/{id}/sharing
    Body: { "access": "anyone_with_link", "permission": "edit" }
  POST /api/v1/documents/{id}/collaborators
    Body: { "email": "bob@example.com", "permission": "comment" }
```

### Failure Scenarios

```
Collaboration Server DOWN (1 of N pods)
  → WebSocket clients: auto-reconnect (exponential backoff 1s → 30s)
  → On reconnect: client sends its current Lamport clock → server replays missing ops
  → Client-side buffering: ops generated during disconnect → submitted on reconnect
  → K8s restarts pod in <30s; Redis Pub/Sub state persists independently

Redis Pub/Sub DOWN
  → Ops from one server can't reach clients on other servers
  → Fallback: single server mode (all clients for a doc routed to same server via sticky sessions)
  → Redis Cluster RF=3; full outage extremely rare

Kafka (Op Log) DOWN
  → Ops still processed (in-memory CRDT state); but not persisted
  → Risk: if collaboration server also crashes → ops in-memory are lost
  → Mitigation: sync write to PostgreSQL for every 10th op (slower but durable anchor)

Network Partition (Client offline for hours)
  → Client buffers ops in localStorage (IndexedDB)
  → On reconnect: submit all buffered ops with original Lamport timestamps
  → Server CRDT engine: merge offline ops into current state → conflict resolution
  → Send corrected full snapshot back to reconnecting client

Document Corruption (CRDT invariant violated)
  → Fallback: load from last consistent S3 snapshot + replay op log from that point
  → Full document rebuild from op log (bounded by 100-op snapshot interval)
```

### Scaling Strategy

```
PHASE 1: 1K documents, 100 concurrent sessions
  → Single collaboration server, single Redis node, PostgreSQL
  → WebSocket load on single node (30K connections max)

PHASE 2: 100K documents, 10K concurrent sessions
  → Collaboration server pool (10 pods); sticky routing by doc_id via consistent hash
  → Redis Pub/Sub: broadcast ops between pods when multiple servers own users of same doc
  → Kafka: persist all ops; S3 snapshots every 100 ops
  → Redis Cluster for presence + op buffer

PHASE 3: Google Docs scale (1M+ documents, 100K+ concurrent sessions)
  → Collaboration service sharded by doc_id; dedicated mini-cluster per high-traffic doc
  → CDN + WebSocket connection pooling (Cloudflare Durable Objects)
  → Op log: dedicated Kafka cluster with 7-day retention
  → ML: auto-generate change summaries ("Alice added 3 paragraphs about pricing")
  → Offline-first mobile: local CRDT state in IndexedDB; sync via REST batch API
```

### Flow Summary

```
USER TYPES CHARACTER "h" AT POSITION 42:
  Client: generate CRDT op { insert after char_id=c_prev_42, text="h",
          char_id=c_new_client_123, lamport=15 }
  → Apply locally immediately (no network wait → 0ms latency for typist)
  → WebSocket send op to Collaboration Server

COLLABORATION SERVER RECEIVES OP:
  → Validate sender permissions
  → Assign server_seq (monotonically increasing sequence number)
  → Apply op to in-memory CRDT document state
  → Persist to Kafka (op_log topic, partition=doc_id)
  → Redis Pub/Sub: publish { op + server_seq } to channel doc:{doc_id}
  → All server instances subscribed to channel → forward to their WebSocket clients

CLIENT RECEIVES REMOTE OP:
  → If op.lamport_clock == local.expected_clock: apply directly
  → If gap (missed ops): request missing range from server
  → Apply to local CRDT state → re-render document
  → Update cursor positions of remote users

SNAPSHOT (every 100 ops):
  Collaboration Server: serialize current CRDT state → S3 bucket
  → Record snapshot version in PostgreSQL
  → Old ops before snapshot can be GC'd from Kafka (retention)
```

---

## Deep Dives

### 1. CRDT for Text (Logoot / LSEQ Approach)

```python
from dataclasses import dataclass
from typing import Optional
import uuid

@dataclass
class Char:
    char_id: str           # unique: f"{user_id}_{lamport_clock}"
    text: str              # the character value
    after_id: Optional[str]  # logical position: "insert after this char_id"
    deleted: bool = False  # tombstone (don't remove — others may reference)

class CRDTDocument:
    def __init__(self):
        self.chars: dict[str, Char] = {"ROOT": Char("ROOT", "", None)}
        self.order: list[str] = ["ROOT"]  # ordered list of char_ids

    def insert(self, text: str, after_id: str, user_id: str, clock: int) -> Char:
        char_id = f"{user_id}_{clock}"
        char = Char(char_id, text, after_id)
        self.chars[char_id] = char
        # Insert into order list after after_id
        idx = self.order.index(after_id) + 1
        self.order.insert(idx, char_id)
        return char

    def delete(self, char_id: str):
        self.chars[char_id].deleted = True  # tombstone, never remove

    def to_string(self) -> str:
        return "".join(c.text for cid in self.order
                       if not (c := self.chars[cid]).deleted and c.text)

    # Convergence: apply same ops in any order → same result
    # Two users insert at same position → tie-break by char_id (lexicographic)
```
