---
id: sd-case-studies-event-ticketing
title: Event Ticketing System (Ticketmaster)
slug: /system-design/case-studies/event-ticketing
track: system-design
prerequisites: []
minutes: 15
tags: []
---

# Event Ticketing System (Ticketmaster)

> **Interview Prompt:** "Design a ticket booking system like Ticketmaster that handles high-demand on-sale events."

---

## Requirements

### Functional Requirements
- Browse and search events (by city, date, artist, venue)
- View seat map and select specific seats
- Reserve seats temporarily while completing checkout
- Purchase tickets; receive confirmation + QR code
- Transfer or resell tickets
- Cancel/refund within policy window

### Non-Functional Requirements
- **Scale:** 100K events listed; peak 1M concurrent users during popular on-sale
- **Consistency:** no double-booking — a seat must be sold to exactly one buyer
- **Latency:** seat availability reads < 50ms; reservation < 200ms
- **Availability:** 99.99% uptime; flash sales are time-sensitive
- **Durability:** completed purchases must never be lost

---

## Scale Estimation

| Metric | Estimate |
|---|---|
| Total events listed | 100K |
| Peak concurrent users (Taylor Swift on-sale) | 1M |
| Peak transactions/sec | 50K |
| Seat selection reads/sec | 500K |
| Avg tickets per order | 2 |
| DB write rate at peak | 100K rows/sec |

**Storage:**
- 100K events × 50K seats avg = 5B seat records → ~500 GB (seats table)
- Tickets sold: 10M/day × 365 × 5 years = ~18B rows → ~2 TB

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    AG["API Gateway / Load Balancer"]
    ES["Event Service\nbrowse / search / seat maps"]
    WR["Waiting Room Service\nmetered entry for peak demand"]
    SS["Seat Selection Service"]
    SIC[("Seat Inventory Cache\nRedis")]
    RS["Reservation Service\nRedis SETNX — 10-min TTL hold"]
    PS["Payment Service\nStripe / PSP"]
    TS["Ticket Service\nQR code + persist + confirm email"]

    AG --> ES
    AG --> WR
    AG --> SS
    SS --> SIC
    WR --> RS
    RS --> PS
    PS --> TS

    style AG fill:#6c3483,color:#fff
    style ES fill:#8e44ad,color:#fff
    style WR fill:#e74c3c,color:#fff
    style SS fill:#8e44ad,color:#fff
    style SIC fill:#f39c12,color:#fff
    style RS fill:#f39c12,color:#fff
    style PS fill:#8e44ad,color:#fff
    style TS fill:#8e44ad,color:#fff
```

**Data stores:**
- **PostgreSQL:** source of truth for events, seats, tickets, orders
- **Redis:** seat reservation locks, inventory counters, waiting room queue
- **Elasticsearch:** event search (full-text, geo, facets)
- **S3 + CDN:** seat map images, QR code PDFs

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Seat locking | Redis SETNX + 10-min TTL | PostgreSQL SELECT FOR UPDATE | Redis: 100× faster (~1ms vs ~10ms); auto-releases on abandonment; PG lock holds a connection open |
| Waiting room queue | Redis ZADD (sorted set by join timestamp) | Dedicated queue service (SQS FIFO) | Redis: lower latency, supports position lookup; FIFO queue doesn't support position queries |
| Inventory pre-warming | Load all seat IDs to Redis at T-5min | Real-time DB reads per selection | Pre-warming eliminates cold-start thundering herd at on-sale second |
| Payment processing | External PSP (Stripe / Braintree) | Build in-house | PCI-DSS compliance too costly to build; PSP handles tokenization, 3DS, fraud |
| Ticket IDs | Sequential BIGINT (internal) + signed token (external QR) | UUID | BIGINT indexable, smaller; external QR uses HMAC-signed token (unpredictable, unguessable) |

### Numbers to Remember

- **1M concurrent users** during peak on-sale (Taylor Swift effect)
- **50K transactions/sec** at peak
- **10-minute TTL** on Redis seat lock — long enough to checkout, short enough to recirculate abandoned seats
- **5K users/sec** metered from waiting room into purchase flow
- **5B seat records** (100K events × 50K seats avg) → ~500 GB in PostgreSQL
- **QR code** = signed JWT: `{ticket_id, event_id, seat_id}` with HMAC-SHA256 — offline-verifiable at venue

### Interview Talking Points

1. **"How do you prevent two people from buying the same seat?"**
   → Redis `SET seat:{event_id}:{seat_id} {user_id} NX EX 600`. NX = only sets if key doesn't exist (atomic). EX 600 = 10-min TTL auto-releases on abandonment. No race condition between check and set.

2. **"What if Redis goes down during an on-sale?"**
   → Redis Cluster (3 shards × 2 replicas). Single shard failure: affects only seats in that hash range. Full outage fallback: `SELECT id FROM seats WHERE status='available' FOR UPDATE` in PostgreSQL — 10× slower but safe.

3. **"How do you handle 1M users hitting buy simultaneously?"**
   → Waiting Room: all users enter a queue (ZADD by join time). Token dispenser lets N users/sec into the purchase flow. Queued users see estimated wait time. Metering prevents inventory service from being overwhelmed.

4. **"What if a user pays but the ticket write fails?"**
   → Idempotency key on order (order_id generated client-side). Stripe webhook (async) triggers idempotent order completion. At-least-once via Kafka. Ticket created even if first attempt fails — dedup on order_id.

5. **"How does QR validation work at the venue?"**
   → QR = signed JWT: `{ticket_id, event_id, seat_id, exp}` signed with HMAC-SHA256. Scanner verifies signature (offline-capable) + DB check status='purchased' (online). On first scan: set status='scanned' to prevent reuse.

### API Design

```
Browse:
  GET /api/v1/events?city=NYC&genre=pop&q=Taylor
    200: { "events": [{...}], "total": 42 }

  GET /api/v1/events/{id}/seats?section=floor
    200: { "seats": [ { "seat_id": "s_xyz", "section": "Floor A", "row": "12",
           "number": 5, "status": "available", "price": 250.00 } ] }

Reserve a seat (10-min hold):
  POST /api/v1/events/{id}/seats/{seat_id}/reserve
    Body: { "user_id": "u_abc" }
    200: { "reservation_id": "res_xyz", "expires_at": "2024-01-14T10:10:00Z" }
    409: { "error": "SEAT_TAKEN" }

Purchase (complete checkout):
  POST /api/v1/orders
    Body: { "reservation_ids": ["res_xyz", "res_abc"],
            "payment_method_id": "pm_stripe_xyz",
            "idempotency_key": "ord_client_abc" }
    201: { "order_id": "ord_xyz",
           "tickets": [ { "ticket_id": "tkt_xyz", "qr_code": "eyJ...",
                          "seat": "Floor A, Row 12, Seat 5" } ],
           "total": "$500.00" }

Cancel reservation:
  DELETE /api/v1/reservations/{id}
    204: (Redis DEL + seat status reset to available)

Transfer ticket:
  POST /api/v1/tickets/{id}/transfer
    Body: { "recipient_email": "friend@example.com" }
    200: { "new_ticket_id": "tkt_new", "old_qr_invalidated": true }
```

### Failure Scenarios

```
Redis (Seat Lock) DOWN
  → Redis Cluster: single shard failure = only seats in that hash range affected; others unaffected
  → Full fallback: PostgreSQL SELECT FOR UPDATE — 10× slower but safe; alert ops
  → Waiting Room Redis: if down, users bypass room (thundering herd) → LB rate limiting as backstop

Payment Service (Stripe) Timeout
  → Order status = 'pending'; seat lock still held (10-min TTL)
  → Stripe webhook (async) confirms payment → complete order
  → If webhook delayed > 10 min: seat lock expires → seat re-available → user restarts checkout
  → Mitigation: extend seat lock TTL via EXPIRE reset when payment is "in-flight"

Waiting Room Service DOWN
  → Users bypass room → thundering herd hits inventory service
  → LB rate limiting (50K req/sec max to inventory) as backstop
  → K8s restarts waiting room pods in <30s; queue state lives in Redis (not in-pod)

Database (PostgreSQL) DOWN
  → Ticket writes fail; completed payments orphaned
  → Payment confirmation event in Kafka; replay creates ticket on DB recovery
  → PostgreSQL Patroni failover in ~30s
  → Idempotency key on order prevents double ticket on replay

Flash Sale Oversell
  → Redis DECR inventory:{event_id}:remaining returns < 0
  → Immediate INCR rollback + return "sold out"
  → Pre-loading Redis at T-5min: DB not on critical path at on-sale second
```

### Scaling Strategy

```
PHASE 1: Small venue (10K seats, 50K concurrent users)
  → Single Redis instance, PostgreSQL primary + replica
  → No waiting room needed at this scale

PHASE 2: Stadium concert (50K seats, 500K concurrent)
  → Redis Cluster (3 shards), pre-warmed at T-5min
  → Waiting room: Redis sorted set; 5K users/sec metered entry
  → PostgreSQL: connection pooling via PgBouncer (200 real connections, 10K virtual)

PHASE 3: Taylor Swift on-sale (200K seats, 1M+ concurrent)
  → Event-specific Redis instance pre-loaded with full seat inventory
  → CDN-cached seat map SVG (static); only availability check hits API
  → Pre-registration lottery before on-sale: randomize queue position to defeat bots
  → Multi-region Waiting Room (us-east, us-west) for geographic load distribution
```

### Flow Summary

```
PRE-SALE (T-5min):
  → Load all seat IDs into Redis: SADD available_seats:{event_id} seat1...seat50000
  → Pre-warm application server caches

T=0 (on-sale starts):
  → 1M users → Waiting Room (Redis ZADD; each assigned position + estimated wait)
  → 5K users/sec metered into Seat Selection
  → User selects seat → POST /reserve → Redis SETNX → 200 (locked) or 409 (taken)
  → User submits payment → PSP charges card → Stripe webhook fires
  → Ticket Service: creates ticket row + QR JWT, sends confirmation email
  → At venue: QR scanner verifies HMAC signature + DB status='purchased' → entry granted
     On scan: DB status = 'scanned' (prevents QR reuse)
```

---

## Deep Dives

### Seat Locking — The Core Problem

The hardest constraint: exactly one user can hold any given seat at any time.

```java
ReserveResult reserveSeat(String userId, String eventId, String seatId) {
    String lockKey = "seat:" + eventId + ":" + seatId;
    int holdSeconds = 600;

    String acquired = jedis.set(lockKey, userId, SetParams.setParams().nx().ex(holdSeconds));

    if (acquired == null) {
        String currentHolder = jedis.get(lockKey);
        if (userId.equals(currentHolder)) {
            jedis.expire(lockKey, holdSeconds);
            return ReserveResult.alreadyHeld(seatId);
        }
        return ReserveResult.unavailable(seatId);
    }

    reservations.create(new Reservation(
        userId, eventId, seatId,
        Instant.now().plusSeconds(holdSeconds)
    ));
    return ReserveResult.reserved(seatId, Instant.now().plusSeconds(holdSeconds));
}
```

**Why SETNX?**
`SETNX` (SET if Not eXists) is atomic in Redis — no two clients can both succeed. If two users click the same seat simultaneously:
- User A: `SETNX seat:evt1:A14 user_A` → returns `1` (success, lock acquired)
- User B: `SETNX seat:evt1:A14 user_B` → returns `0` (failure, lock already set)

**TTL auto-release:** If user doesn't complete payment in 10 minutes, Redis TTL expires and the seat becomes available again — no manual cleanup needed.

### Oversell Guard — Atomic Counter

For general admission (no assigned seats):

```java
Map<String, Object> reserveGaTicket(String userId, String eventId, int quantity) {
    String inventoryKey = "ga_inventory:" + eventId;

    // Lua script for atomic check-and-decrement
    String luaScript = """
        local current = tonumber(redis.call('GET', KEYS[1]) or '0')
        local qty = tonumber(ARGV[1])
        if current < qty then
            return 0
        end
        redis.call('DECRBY', KEYS[1], qty)
        return 1
        """;

    Long result = (Long) jedis.eval(luaScript,
        List.of(inventoryKey), List.of(String.valueOf(quantity)));

    if (result == 0) return Map.of("status", "SOLD_OUT");

    createReservation(userId, eventId, quantity);
    return Map.of("status", "RESERVED");
}
```

The Lua script runs atomically on Redis — no race condition between checking and decrementing inventory.

**At on-sale start:** `redis.set(f'ga_inventory:{event_id}', total_tickets)`

### Ticket Issuance and QR Code

```
On payment success:
  1. Mark seat as SOLD in PostgreSQL (atomic update)
  2. Release Redis lock: SET seat:evt1:A14 "SOLD" (no TTL — permanent)
  3. Generate QR code:
     payload = {
       'ticket_id': UUID,
       'event_id': ...,
       'seat_id': 'Section A, Row 14, Seat 5',
       'user_id': ...,
       'valid_until': event_start + 2h,
       'signature': hmac_sha256(payload, SECRET_KEY)
     }
     qr_image = qrcode.make(json.dumps(payload))
  4. Store QR in S3; send via email + push notification
  5. Venue scanner validates QR by re-signing and comparing HMAC

For transfers:
  - Generate new QR with new owner's user_id + new ticket_id
  - Invalidate old QR: add old ticket_id to Redis set 'invalidated_tickets'
  - Venue scanner checks Redis before admitting
```


The hardest problem: prevent two users from buying the same seat simultaneously.

**Approach: Redis distributed lock with TTL**

```
// Reserve attempt
SET seat:{event_id}:{seat_id} {user_id} NX EX 600

// NX = only set if key doesn't exist (atomic)
// EX 600 = auto-expire after 10 minutes

// Returns:
//   "OK"   → lock acquired, user can proceed to payment
//   nil    → seat already reserved or sold
```

**Why this works:**
- `SET NX` is atomic at the Redis level — no race condition between check and set
- TTL auto-releases if user abandons checkout (browser close, timeout)
- On payment success: write `tickets` row to PostgreSQL, then `DEL` the Redis key
- On payment failure: `DEL` the Redis key immediately (don't wait for TTL)

**What if Redis goes down?**
- Use Redis Sentinel or Redis Cluster for HA
- Fallback: optimistic locking in PostgreSQL (`SELECT FOR UPDATE` on seat row) — slower but safe
- Never fall back to "just try to insert" without a lock

---

### Waiting Room / Virtual Queue

During high-demand on-sales (1M users hit "buy" at the same second), a waiting room prevents thundering herd.

```
On-sale starts:
  All incoming users → Waiting Room Service
                       ↓
               Assigned a position number (Redis INCR)
               Shown estimated wait time
                       ↓
               Metered into purchase flow at ~5K users/sec
               (controlled by token leaky bucket)
                       ↓
               Session cookie grants entry to Seat Selection
```

**Queue implementation:**
```java
// User joins queue
long position = jedis.incr("queue:" + eventId + ":counter");
jedis.zadd("queue:" + eventId + ":waitlist", timestamp, userId);

// Dispatcher (runs every second)
Set<String> admitted = jedis.zrange("queue:" + eventId + ":waitlist", 0, BATCH_SIZE - 1);
for (String user : admitted) {
    issueSessionToken(user);
    jedis.zrem("queue:" + eventId + ":waitlist", user);
}
```

**Benefits:**
- Protects inventory service from being overwhelmed
- Gives users a fair, predictable experience
- Can be bypassed for VIP / presale users by assigning priority score

---

### Flash Sale Pattern (Pre-warming)

For on-sales with a known start time:

```
T-5 min:
  Load all seat IDs for event into Redis set:
  SADD available_seats:{event_id} seat1 seat2 ... seat50000

  Pre-warm application server caches

T=0 (on-sale):
  Seat selection: SISMEMBER available_seats:{event_id} {seat_id}
  Reserve: SREM available_seats:{event_id} {seat_id}
           SET seat:{event_id}:{seat_id} {user_id} NX EX 600

  All reads/writes hit Redis first (microsecond latency)
  Async: PostgreSQL updated via event queue (Kafka)
```

**Oversell guard:**
```
redis.decr("inventory:{event_id}:remaining")
if result < 0:
    redis.incr("inventory:{event_id}:remaining")  # rollback
    return "sold_out"
```

---

### Data Model

```sql
events
  id          BIGINT PK
  name        VARCHAR
  venue_id    BIGINT FK
  start_time  TIMESTAMP
  on_sale_at  TIMESTAMP
  status      ENUM(draft, on_sale, sold_out, cancelled)

seats
  id          BIGINT PK
  event_id    BIGINT FK
  section     VARCHAR      -- e.g., "Floor A"
  row         VARCHAR      -- e.g., "Row 12"
  number      INT          -- seat number within row
  tier        VARCHAR      -- GA, Silver, Gold, Platinum
  base_price  DECIMAL

tickets
  id          BIGINT PK
  seat_id     BIGINT FK    -- NULL for GA (general admission)
  order_id    BIGINT FK
  user_id     BIGINT FK
  status      ENUM(reserved, purchased, cancelled, transferred)
  qr_code     VARCHAR      -- signed token
  purchased_at TIMESTAMP

orders
  id           BIGINT PK
  user_id      BIGINT FK
  event_id     BIGINT FK
  total_amount DECIMAL
  payment_id   VARCHAR     -- Stripe charge ID
  status       ENUM(pending, paid, refunded)
  created_at   TIMESTAMP
```

---

### Resale / Transfer

```
Transfer flow:
  Seller initiates transfer → old QR code invalidated (status = 'transferred')
  New ticket record created with new user_id
  New QR code generated (signed with ticket_id + secret)
  At venue: scan QR → verify signature + status = 'purchased' (not transferred)
```

**Anti-scalping:** max tickets per user (enforced at order creation), identity verification for large purchases.

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Seat lock storage | Redis SETNX + TTL | DB row-level lock (SELECT FOR UPDATE) | Redis is 100x faster; DB lock holds connection |
| Queue mechanism | Redis ZADD (sorted set) | Dedicated queue service (SQS FIFO) | Redis lower latency for position lookup |
| Inventory pre-load | Redis SET at T-5min | Real-time DB reads | Pre-warming eliminates cold-start thundering herd |
| Ticket ID | BIGINT auto-increment | UUID | Sequential IDs are indexable; UUIDs leak nothing but are larger |
| Payment processing | External PSP (Stripe) | Build in-house | PCI-DSS compliance too costly to build |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the peak concurrency? A local venue (10K fans) vs a Taylor Swift concert (1M+) need different designs.
2. Do we need to support general admission (no assigned seats) as well as assigned seating?
3. What's the refund/cancellation policy — do we need to implement it?
4. Is resale/transfer in scope?
5. What SLA for double-booking? Zero tolerance, or can we handle rare conflicts with compensation?
6. Do we need real-time seat maps or just availability counts?

### Expect from the interviewer (they will probe these)

1. **"How do you prevent double-booking?"** → Redis `SET NX` atomic lock per seat; TTL handles abandoned sessions.
2. **"What if Redis goes down during an on-sale?"** → Redis Cluster / Sentinel HA; fallback to PostgreSQL `SELECT FOR UPDATE`; seat locking degrades gracefully.
3. **"Why TTL 10 minutes?"** → Long enough for checkout flow; short enough that abandoned seats recirculate. Tune based on analytics of checkout completion time.
4. **"How do you handle the thundering herd on on-sale?"** → Waiting room queue; meters users at sustainable rate; Redis absorbs queue state.
5. **"What if a user pays but the ticket write fails?"** → Idempotency key on order; payment confirms via webhook; at-least-once delivery into Kafka; re-process on failure.
6. **"How does QR validation work at the venue?"** → QR = signed JWT (ticket_id + HMAC); venue scanner verifies signature + DB status = 'purchased'; mark as 'scanned' to prevent reuse.
7. **"How do you handle 50K transactions/sec writes?"** → Redis absorbs hot path; async DB writes via Kafka consumer; PostgreSQL with connection pooling (PgBouncer).
8. **"How would you shard the database?"** → Shard by `event_id`; each shard owns all seats for a set of events; avoids cross-shard joins for a single event.

### Design variants (follow-up directions)

- **"What if 10M users try to buy for a single event?"** → Multi-tier waiting room; regional queues; pre-registration lottery before on-sale.
- **"What if we need to support auctions (highest bidder gets seats)?"** → Sealed-bid auction service; bids stored in Redis sorted set; settle at deadline.
- **"How would you add fraud detection?"** → Async ML scoring on each order; hold suspicious orders; pattern detection (velocity, IP, payment method).

