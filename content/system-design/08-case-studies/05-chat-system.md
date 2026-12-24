---
id: sd-case-studies-chat-system
title: Chat System (Facebook Messenger / WhatsApp)
slug: /system-design/case-studies/chat-system
track: system-design
prerequisites: []
minutes: 15
tags: []
---

# Chat System (Facebook Messenger / WhatsApp)

> **Interview Prompt:** "Design a real-time chat system that supports 1-on-1 messaging and group chats."

---

## Requirements

### Functional Requirements
- 1-on-1 real-time messaging between users
- Group chats (up to 500 members)
- Message delivery status: sent → delivered → read (double-check marks)
- Online presence indicator (online/offline/last seen)
- Message persistence — users can scroll back through history
- Media support: images, videos, documents (up to 100 MB)
- Push notifications for offline users

### Non-Functional Requirements
- **Scale:** 1B users; 50M DAU; 100 messages/user/day = 5B messages/day
- **Latency:** message delivery < 100ms (p99) for online users
- **Availability:** 99.99% — a chat app going down is catastrophic
- **Consistency:** messages must arrive in order within a conversation
- **Storage:** 5B messages × avg 100 bytes = 500 GB/day → 180 TB/year (before media)

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Messages/day | 50M users × 100 msgs | 5B |
| Messages/sec | 5B / 86,400 | ~57,000/sec |
| Active connections | 50M DAU × 1 connection | 50M WebSockets |
| Storage/day (text) | 5B × 100 bytes | 500 GB |
| Media storage | Separate (CDN + object storage) | |
| WebSocket servers | 50M conns / 100K per server | 500 servers |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    C(["<b>Mobile/Web Client</b><br/><small>Maintains 1 persistent WebSocket per device<br/>Single handshake · low per-frame overhead<br/>50M simultaneous connections cluster-wide</small>"]) -->|WebSocket persistent TCP| WF["<b>WebSocket Server Fleet</b><br/><small>500 servers · 100K connections/server<br/>Stateful: each server holds open sockets<br/>Publishes/receives via Redis Pub/Sub<br/>Sticky sessions not required (Redis routes)</small>"]
    WF --> PS["<b>Presence Service</b><br/><small>SETEX user:{id}:alive 1 EX 30<br/>Client heartbeat every 30s to keep TTL alive<br/>Auto-expires = offline on disconnect/crash<br/>O(1) lookup: GET user:{id}:alive</small>"]
    WF --> MS["<b>Message Service</b><br/><small>1. Persist: write to Cassandra (source of truth)<br/>2. Route: Redis lookup user→ws_server_id<br/>3. Push: notify offline users via APNs/FCM<br/>Publishes to Redis channel for target server</small>"]
    PS --> RC[("<b>Redis Pub/Sub</b><br/><small>user:{id} → ws_server_id mapping<br/>Channel per WS server: server:{id}<br/>All 500 WS servers subscribe to their channel<br/>Also stores presence TTL keys</small>")]
    MS --> CASS[("<b>Cassandra Message Store</b><br/><small>Partition key: (sender_id, receiver_id)<br/>Clustering key: ULID (time-sortable)<br/>Messages stored in order on disk = no ORDER BY<br/>TTL per row for message expiry</small>")]
    MS --> RC
    subgraph FANOUT["Group Chat Fan-out Strategy"]
        SM{"<b>Group size?</b>"}
        SM -->|small group &lt;100| FW["<b>Fan-out ON WRITE</b><br/><small>Write message to each member's inbox<br/>N writes per post (N = member count)<br/>Read is O(1): just read own inbox<br/>Cost acceptable for small groups</small>"]
        SM -->|large group &gt;100| FR["<b>Fan-out ON READ</b><br/><small>Store message once in group store<br/>Each reader fetches at read time<br/>Avoids 10K+ inbox writes per post<br/>Higher read latency (acceptable tradeoff)</small>"]
        SM -->|Celebrity chats| HYB["<b>Hybrid</b><br/><small>Partition: normal members get write fanout<br/>Celebrity posts stored once separately<br/>Read: merge own inbox + celebrity posts<br/>Best of both strategies</small>"]
    end
    style C fill:#dbeafe,stroke:#3b82f6
    style WF fill:#e0e7ff,stroke:#6366f1
    style PS fill:#f3e8ff,stroke:#9333ea
    style MS fill:#f3e8ff,stroke:#9333ea
    style RC fill:#fef9c3,stroke:#eab308
    style CASS fill:#dcfce7,stroke:#22c55e
    style SM fill:#f3e8ff,stroke:#9333ea
    style FW fill:#dcfce7,stroke:#22c55e
    style FR fill:#fef9c3,stroke:#eab308
    style HYB fill:#e0e7ff,stroke:#6366f1
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| Transport | WebSocket | Full-duplex; single handshake; low per-frame overhead; server can push without client asking | HTTP polling: 10s latency; Long polling: holds connection open but re-opens after each response — same overhead as WebSocket with more complexity |
| Message DB | Cassandra | Write-optimized; horizontal scale; TTL per row for message expiry; wide-row maps to conversation model | MySQL: single-node bottleneck; sharding manually is painful; PostgreSQL: relational overhead you don't need for append-only messages |
| Message ID | ULID (time-sortable) | Lexicographic sort = chronological order; no extra sort needed in DB; unique per shard | UUID v4: random — requires separate `created_at` timestamp column and ORDER BY every query |
| Routing | Redis `user_id → ws_server_id` map | O(1) lookup; shared across all 500 WS servers | Broadcast to all servers: N×M messages (500 servers × all online users) — extremely wasteful |
| Group fan-out threshold | 100 members | Small groups: write to each inbox (instant read); Large: too expensive to write 10K+ inboxes | No threshold: treating a 10K member group like a DM would spike write throughput |
| Presence | Redis SETEX (TTL 30s) + heartbeat | Auto-expires if client disconnects without clean close; O(1) check | DB polling: 50M users × every 30s = huge DB load; Persistent connection state: lost on server restart |

### Numbers to Remember

- **500 WS servers** for **50M concurrent connections** (100K connections/server)
- **Group fan-out threshold**: **100 members** (smaller = fanout on write, larger = fanout on read)
- **Presence heartbeat**: every **30s** (keep SETEX TTL alive)
- **Message fetch on open**: last **50 messages** (paginate after)
- **Cassandra partition key**: `(sender_id, receiver_id)` — keeps conversations co-located on same node
- **ULID**: 48-bit timestamp (ms precision) + 80-bit random = time-sortable + globally unique

### Interview Talking Points

- **"Why WebSocket over long-polling?"** — Long polling re-opens the HTTP connection after each response (new headers, new handshake). At 50M concurrent users that's enormous overhead. WebSocket handshakes once and maintains a lightweight persistent connection with no per-message headers.
- **"How does server A deliver a message to a user on server B?"** — Redis Pub/Sub. Server A looks up `user:b → ws_server_2` in Redis. Publishes to channel `server:ws_server_2`. Server B is subscribed and receives it, delivering over the open WebSocket.
- **"Why Cassandra over MySQL for messages?"** — Messages are append-only, partitioned by conversation, range-queried by time. Cassandra's wide-row storage maps perfectly. MySQL can't scale the write throughput; sharding it manually is a nightmare.
- **"How do you guarantee message ordering?"** — ULID gives time-sortable IDs. Cassandra clustering key on ULID = messages stored in order on disk = reads return in order without an extra ORDER BY.
- **"What if the recipient is offline?"** — Message Service checks presence Redis. Offline → enqueue to APNs (iOS) or FCM (Android). Message stored in Cassandra; delivered in-order on reconnect with client's last-seen ID.

### API Design

```
Auth: JWT Bearer token on all requests

WebSocket connection (primary channel):
  WS /ws?token={jwt}
  Client → Server: { "type": "message", "to": "user_b", "body": "Hello!" }
  Server → Client: { "type": "message", "from": "user_a", "id": "ULID_xyz", "body": "Hello!", "ts": 1735000000 }
  Client → Server: { "type": "ack", "id": "ULID_xyz" }     (delivery acknowledgement)
  Server → Client: { "type": "presence", "user_id": "user_a", "online": true }
  Server → Client: { "type": "typing", "from": "user_b", "conversation_id": "conv_abc" }

REST API — history & group management:
  GET /api/v1/messages?with={user_id}&before={ulid}&limit=50
  200: { "messages": [{ "id": "ULID_xyz", "from": "user_a", "body": "Hello!", "ts": 1735000000 }],
         "has_more": true, "next_cursor": "ULID_abc" }

  POST /api/v1/conversations          (create group chat)
    Body: { "name": "Team Chat", "members": ["user_a", "user_b", "user_c"] }
    201: { "conversation_id": "conv_xyz", "type": "group" }

  POST /api/v1/conversations/{id}/members
    Body: { "user_id": "user_d" }
    204: (added)

  GET /api/v1/presence/{user_id}
    200: { "online": true }  |  { "online": false, "last_seen": "2024-01-14T10:00:00Z" }
```

### Failure Scenarios

```
WebSocket Server DOWN (one instance)
  → Client detects close event; exponential backoff reconnect (1s → 2s → 4s → 8s...)
  → Reconnects to any available WS server via LB
  → Messages sent during disconnect: stored in Cassandra; delivered on reconnect via
    "fetch since last_seen_id" query at reconnect time

Redis DOWN (routing map)
  → Server cannot look up "user_b → ws_server_2"
  → Fallback: push notification via APNs/FCM (slower ~1–5s but message delivered)
  → Redis Cluster RF=2 per shard; single shard failure = only that shard's users affected

Cassandra DOWN
  → Message write fails; return error to sender; client displays "failed to send"
  → Client retries with exponential backoff (1s, 3s, 9s)
  → Cassandra RF=3; any 1 node failure = zero impact (quorum writes still succeed)

Group Chat Fan-out Service DOWN
  → Fan-out to 10,000 group members fails
  → Messages persisted in Cassandra; members fetch on next app open
  → Real-time delivery degraded; message still delivered eventually

Push Notification Provider DOWN (APNs/FCM)
  → Offline users don't receive push
  → Message stored in Cassandra; delivered in-order on next reconnect
  → Not a critical path; degrade gracefully
```

### Scaling Strategy

```
PHASE 1: 10M concurrent users
  → 100 WS servers (100K connections each)
  → Redis: 6 nodes (3 shards) for user→server routing
  → Cassandra: 10 nodes, RF=3

PHASE 2: 100M concurrent users (WhatsApp scale)
  → 1,000 WS servers
  → Redis: shard routing map by user_id prefix → 10 Redis clusters (90% routing cache hit)
  → Cassandra: 100 nodes, partition by conversation_id
  → Dedicated Presence Service with its own Redis (decouple from routing Redis)

PHASE 3: Global distribution
  → Regional deployment (US, EU, APAC)
  → Users routed to nearest region via GeoDNS
  → Cross-region messages: Kafka topic replication between regions
  → Cassandra Global Tables or CockroachDB for cross-region message history access
```

### Flow Summary

```mermaid
flowchart TD
    C(["Mobile/Web Client"]) -->|WebSocket persistent TCP| WF["WebSocket Server Fleet"]
    WF --> PS["Presence Service"]
    WF --> MS["Message Service"]
    PS --> RC[("Redis
online routing map")]
    MS --> KF[["Kafka
message queue"]]
    KF --> CASS[("Cassandra
Message Store")]
    CASS --> PN["Push Notification
APNs / FCM for offline"]
    subgraph GROUP["Group Chat"]
        S([Sender]) --> MS2["Message Service"]
        MS2 --> FS["Fan-out Service"]
        FS -->|online| WS2["WebSocket deliver"]
        FS -->|offline| PN2["Push notification"]
    end
    style C fill:#dbeafe,stroke:#3b82f6
    style S fill:#dbeafe,stroke:#3b82f6
    style WF fill:#e0e7ff,stroke:#6366f1
    style PS fill:#f3e8ff,stroke:#9333ea
    style MS fill:#f3e8ff,stroke:#9333ea
    style MS2 fill:#f3e8ff,stroke:#9333ea
    style FS fill:#f3e8ff,stroke:#9333ea
    style RC fill:#fef9c3,stroke:#eab308
    style KF fill:#fee2e2,stroke:#ef4444
    style CASS fill:#dcfce7,stroke:#22c55e
    style PN fill:#f3e8ff,stroke:#9333ea
    style PN2 fill:#f3e8ff,stroke:#9333ea
```

---

## Deep Dives

### 1. Real-Time Delivery — WebSocket vs Polling

**Short polling:** client asks "any new messages?" every N seconds.
- Simple but terrible UX; N=1s = 50M requests/sec just for polling
- Not real-time — 1-second lag minimum

**Long polling:** client asks; server holds open until a message arrives, then responds.
- Better; still one round-trip per message; HTTP overhead; connection dropped on timeout

**WebSocket:** persistent bidirectional TCP connection.
- Server pushes instantly; no round-trip overhead
- 50M simultaneous connections → 500 WebSocket servers (100K connections/server)
- Each connection uses ~50KB RAM → 500 servers × 100K × 50KB = 2.5 TB RAM total

**Server-Sent Events (SSE):** one-way server push over HTTP.
- Fine for notifications but not bidirectional — WebSocket wins for chat

**Winner: WebSocket** — the standard for chat. Each client maintains one persistent connection to a WebSocket server.

---

### 2. Message Delivery Flow (1-on-1)

```
Alice sends "Hello Bob":
  1. Alice's client → WebSocket → WebSocket Server A
  2. Server A validates, assigns message ID, publishes to Kafka (topic: messages)
  3. Server A returns ACK to Alice → message shows as "sent" (one check)
  4. Kafka consumer (Message Service) persists to Cassandra
  5. Message Service looks up Bob's WebSocket server in Redis:
     - Redis key: online_users:{bob_id} = "WebSocketServerB"
  6. If Bob ONLINE: Message Service pushes to Server B; Server B delivers to Bob's socket
     → Bob's client sends delivery receipt → "delivered" (two checks)
  7. If Bob OFFLINE: Message Service routes to Push Notification Service → APNs/FCM
  8. When Bob opens app: WebSocket reconnects; server delivers unread messages from Cassandra

Delivery receipt (read receipt):
  Bob opens message → client sends read event → updates status to "read" (blue checks)
```

---

### 3. Online Presence

**Problem:** 50M users; each WebSocket connection state must be queryable by other users.

**Solution: Redis hash per user**
```java
// When user connects
jedis.setex("presence:" + userId, 30, "online");        // expires in 30s
jedis.hset("socket_location:" + userId, "server", serverId);

// Heartbeat every 10s (keep alive)
jedis.setex("presence:" + userId, 30, "online");

// When user disconnects
jedis.del("presence:" + userId);
jedis.del("socket_location:" + userId);
```

**Last seen:** on disconnect, write `last_seen = now()` to users table.

**Optimization:** Don't broadcast presence to all friends on connect — too expensive at scale. Instead: lazily fetch presence when user opens a chat window (pull model). Use pub/sub for active conversations only.

---

### 4. Group Chat Fan-out

For a group of 500 members sending 1 message:
```
Sender → Message Service
           ↓
       Load group members: SELECT member_id FROM group_members WHERE group_id = X
       For each member:
         if online: push via WebSocket
         if offline: push via notification service
```

**Fan-out at 500 members:**
- 57K messages/sec × 500 members = 28.5M pushes/sec at peak
- Must be async — use Kafka with per-group partition
- Large groups (>100 members): use separate high-fan-out worker pool

**Message ID ordering:**
- Use Snowflake ID or sequence per conversation — guarantees ordering within conversation
- Client sorts by message ID, not by received_at (network jitter can reorder)

---

### 5. Storage — Cassandra for Messages

Why Cassandra (not PostgreSQL)?
- Write-heavy (57K msg/sec); Cassandra's LSM storage is write-optimized
- Natural time-series model; messages accessed by conversation + time range
- Scales horizontally; no single-leader bottleneck

```
Cassandra schema:

CREATE TABLE messages (
  conversation_id  UUID,
  message_id       BIGINT,  -- Snowflake ID (sortable by time)
  sender_id        UUID,
  content          TEXT,
  content_type     VARCHAR,  -- 'text', 'image', 'video'
  media_url        TEXT,
  status           VARCHAR,
  created_at       TIMESTAMP,
  PRIMARY KEY (conversation_id, message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
```

**Query pattern:** load last 20 messages → `SELECT * WHERE conversation_id = X LIMIT 20`
**Partition key = conversation_id** → all messages for a chat are co-located on one Cassandra node. Fast read.

**Retention:** Keep 90 days in Cassandra (hot storage); archive older messages to S3 (cold storage). Cassandra TTL: `CREATE TABLE ... WITH default_time_to_live = 7776000;`

---

### 6. Media Handling

```
Client uploads image:
  1. Client → Media Service: request pre-signed S3 URL
  2. Media Service: generate pre-signed URL, return to client
  3. Client: upload directly to S3 (bypasses app servers)
  4. After upload complete: client sends message with media_url (pointing to CDN)
  5. Recipients: download via CDN URL (not from chat server)

CDN flow:
  S3 (origin) → CloudFront/CDN edge → recipient client
```

**Why pre-signed URLs?** Avoids routing large media files through chat servers. S3 handles 100 MB uploads directly. Chat service only handles metadata (URL pointers).

**Thumbnail generation:** async Lambda function triggered by S3 upload event. Stores thumbnail URL alongside original.

---

## Data Model

```sql
-- Users
users:
  id           UUID PRIMARY KEY
  username     VARCHAR(50) UNIQUE
  phone        VARCHAR(20) UNIQUE
  avatar_url   TEXT
  last_seen    TIMESTAMPTZ

-- Conversations (1-on-1 or group)
conversations:
  id           UUID PRIMARY KEY
  type         ENUM('one_to_one', 'group')
  name         TEXT         -- NULL for 1-on-1
  created_by   UUID
  created_at   TIMESTAMPTZ

-- Group members
conversation_members:
  conversation_id  UUID
  user_id          UUID
  role             ENUM('admin', 'member')
  joined_at        TIMESTAMPTZ
  PRIMARY KEY (conversation_id, user_id)

-- Messages (Cassandra — see above)

-- Message receipts (Cassandra)
CREATE TABLE receipts (
  conversation_id  UUID,
  user_id          UUID,
  last_read_msg_id BIGINT,
  PRIMARY KEY (conversation_id, user_id)
);
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Real-time protocol | WebSocket | Long polling / SSE | WebSocket: bidirectional, lowest latency, standard for chat |
| Message storage | Cassandra | PostgreSQL | Cassandra: write-optimized, horizontal scale, time-series model |
| Fan-out mechanism | Kafka + workers | Direct push | Kafka: decouples sender from delivery; retryable; absorbs spikes |
| Presence tracking | Redis with TTL | DB polling | Redis: in-memory, O(1) lookup, TTL auto-expires stale state |
| Media storage | S3 + CDN | Store in DB | S3: cheap, scalable, CDN reduces latency globally |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. 1-on-1 only, or also group chats? What's the max group size?
2. Do we need message persistence (scroll back), or ephemeral (like old Snapchat)?
3. What delivery guarantees — at-most-once, at-least-once, exactly-once?
4. Do we need end-to-end encryption?
5. Media support — images, video? Max file size?
6. Cross-device sync — does a message sent on phone appear on desktop?

### Expect from the interviewer (they will probe these)

1. **"Why WebSocket and not polling?"** → WebSocket is persistent bidirectional; polling needs N requests/sec per user = unsustainable at 50M users; WebSocket pushes instantly with one connection per client
2. **"How do you route a message to the recipient?"** → Sender's WebSocket server publishes to Kafka; Message Service looks up recipient's server in Redis; pushes to that server; server delivers on the socket
3. **"What happens if the recipient is offline?"** → Message saved to Cassandra; push notification sent via APNs/FCM; on reconnect, client fetches unread messages since `last_seen`
4. **"How do you guarantee message ordering?"** → Snowflake ID (time-based, monotonic) as message ID; Cassandra clustering key ensures storage order; clients sort by message ID before display
5. **"How do you scale to 50M WebSocket connections?"** → 500 WebSocket servers at 100K connections/server; stateless — any server can connect; connection location stored in Redis for routing
6. **"How does group chat fan-out work?"** → Async fan-out via Kafka; for 500-member group, fan-out worker delivers to each online member's WebSocket server; offline members get push notifications
7. **"How do you sync read receipts across devices?"** → `last_read_message_id` per (user, conversation) in Cassandra; when second device opens app, fetches this and marks messages accordingly
8. **"What if a WebSocket server crashes?"** → Client detects disconnect; reconnects to any server; Redis updated with new server location; messages queued in Kafka are redelivered
9. **"How do you handle message deduplication?"** → Client generates a client-side UUID per message send; server deduplicates on UUID; prevents duplicate delivery on retry
10. **"End-to-end encryption?"** → Signal Protocol (double ratchet); server stores only ciphertext; keys managed on devices; server cannot read message content — but this complicates message search and backup

### Design variants

- **"Add message search"** → Index messages in Elasticsearch; async indexing from Kafka; search endpoint queries ES with user_id + query string; note: incompatible with E2E encryption unless client-side index
- **"Add voice/video calls"** → WebRTC for peer-to-peer media streams; signaling server (chat backend) for SDP exchange; TURN server for NAT traversal; call metadata stored separately from messages
- **"Scale to WhatsApp (2B users)"** → Shard WebSocket servers by user geography; regional Cassandra clusters with cross-region replication; local message delivery stays in region; cross-region messages route through global Kafka

## Timed practice

Design a real-time chat system. Support 1-on-1 and group messaging.

### Requirements (5 min)

Distinguish 1:1 vs group, online presence, message history, media. What's out of scope?

- [ ] 1-on-1 messaging and group chat (clarify max group size — 500 members?)
- [ ] Online presence indicator (online/offline/last seen)
- [ ] Message history / persistence — how long?
- [ ] Read receipts (sent / delivered / read)
- [ ] Push notifications for offline users
- [ ] Media: text + images; no real-time video/calls for now

### Estimation (3 min)

Connection count is the unique challenge here. Focus on WebSocket scale + message volume.

- [ ] 50M DAU, each sends 40 messages/day → 2B messages/day ≈ 23K msg/sec
- [ ] Avg message: 100 bytes → 200 GB/day storage
- [ ] Peak 2× average → 46K msg/sec needs ~100 chat server nodes
- [ ] WebSocket connections: 50M concurrent long-lived connections (key constraint)
- [ ] Presence heartbeat: 50M users × 1 pulse/5s = 10M events/sec — dedicate a service

### API Design (4 min)

WebSocket for real-time; REST for history/setup.

- [ ] WS connect: ws://chat-server/{userId} with JWT auth token in header
- [ ] WS frame: {type:"message", to:userId/groupId, body, clientMsgId, timestamp}
- [ ] WS ack: {type:"ack", clientMsgId, serverId} — proves delivery to server
- [ ] REST GET /messages?roomId={id}&before={msgId}&limit=50 — paginated history
- [ ] REST POST /rooms — create group; PATCH /rooms/{id}/members — add/remove

### Data Model (5 min)

Messages need fast append by room + sequential read; presence is ephemeral.

- [ ] messages table: (msgId BIGINT, roomId, senderId, body, type, createdAt, deletedAt)
- [ ] Partition key = roomId for Cassandra/HBase; clustering key = msgId DESC for sorted reads
- [ ] rooms: (roomId, type:1v1|group, name, createdAt)
- [ ] room_members: (roomId, userId, joinedAt, lastReadMsgId)
- [ ] Presence: Redis hash user:{id} → {status, lastSeen}; TTL = 10s; heartbeat refreshes

### High-Level Design (10 min)

Draw: client → WebSocket server → Kafka → delivery + storage. Each component's job.

- [ ] Chat gateway: WebSocket servers; each holds map of userId → socket connection
- [ ] Service discovery: Zookeeper maps userId → which gateway server they're on
- [ ] Send path: gateway → Kafka topic → consumer fans out to recipients's gateways
- [ ] Storage consumer: Kafka → write to Cassandra (messages) + update last_read
- [ ] Offline: gateway checks presence; if offline → push notification service (APNs/FCM)
- [ ] Sync on reconnect: client sends lastMsgId → server streams missed messages

### Deep Dive (13 min)

Pick: message ordering + exactly-once delivery, group fan-out, E2E encryption.

- [ ] Message ordering: Snowflake ID (monotonic per server) + logical clock per room
- [ ] Exactly-once delivery: clientMsgId as idempotency key; dedup at consumer level
- [ ] Group fan-out: for small groups (<100) fan-out on write (push to each gateway); large groups fan-out on read
- [ ] Media: S3 presigned URL upload → deliver URL in message body; thumbnail generated async
- [ ] Read receipts: "delivered" = gateway ack; "read" = client event back via WS
- [ ] E2E encryption (Signal protocol): key exchange at session start; server stores ciphertext only

### Bottlenecks & Trade-offs (5 min)

Name each trade-off and your reasoning.

- [ ] Fan-out on write vs read: write = low read latency but expensive for large groups (1M-member channel → different arch)
- [ ] Push vs pull for offline: push (APNs) for mobile battery; pull on reconnect for history accuracy
- [ ] WS vs long-polling: WS wins on latency; long-polling fallback for restrictive proxies
- [ ] Availability vs consistency: AP for messages — eventual is fine; CP for presence — stale online status is OK
- [ ] Storage: Cassandra (write-optimized, LSM tree) vs Postgres (ACID, harder to shard) — Cassandra for message volume
