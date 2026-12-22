# Ticketmaster (Event Ticketing)

> **Interview Prompt:** "Design an event ticketing system like Ticketmaster — browse events, select seats, purchase tickets with no double-booking."

---

## Requirements

### Functional Requirements
- Browse events (concerts, sports, theater)
- View seat map for a specific event; see which seats are available
- Reserve a seat (hold for 10 minutes while user completes checkout)
- Purchase ticket (atomic: reserve → charge → issue)
- Support high-demand on-sale events (1M concurrent users at the moment tickets go on sale)
- QR code ticket delivery; support ticket transfer
- Waitlist for sold-out events

### Non-Functional Requirements
- **Scale:** 100K events listed; most have < 100 concurrent buyers; peak: 1M users hit a single on-sale simultaneously
- **Peak throughput:** 50K transactions/sec during on-sale window
- **Latency:** seat availability check < 100ms; reservation < 500ms
- **Consistency:** strong — two users MUST NOT get the same seat
- **Availability:** 99.99% — a failed purchase during on-sale is catastrophic for Ticketmaster's reputation

---

## Scale Estimation

| Metric | Value |
|---|---|
| Concurrent users during peak on-sale | 1M |
| Transactions/sec at peak | 50K |
| Total seats per large venue | ~80,000 |
| Hold period | 10 minutes |
| Redis ops/sec for seat locking | ~50K SETNX + 50K GET = 100K |

---

## High-Level Architecture

```mermaid
flowchart TD
    subgraph Normal["Normal Browsing"]
        CL1["<b>Client</b><br/><small>Browse events, view seat maps<br/>Read-heavy · highly cacheable</small>"] --> CDN["<b>CDN</b><br/><small>Caches event listings + seat map images<br/>TTL: 5 min · 95%+ hit rate<br/>Absorbs browsing traffic at scale</small>"]
        CDN --> ES["<b>Event Service</b><br/><small>Read-heavy, rarely changes<br/>Returns event details + seat map layout<br/>Cache-friendly: event data is stable</small>"]
    end

    subgraph Purchase["Ticket Purchase — Peak Load"]
        CL2["<b>Client</b><br/><small>1M concurrent users on on-sale<br/>Select seats → reserve → checkout</small>"] --> AG["<b>API Gateway</b><br/><small>TLS · JWT auth<br/>Rate limits per user/IP<br/>Routes purchase flow</small>"]
        AG --> VQ["<b>Virtual Queue</b><br/><small>Waiting room = metered entry<br/>Admits N users/sec to purchase flow<br/>Everyone else waits with position indicator<br/>Prevents thundering herd on on-sale</small>"]
        VQ --> SS["<b>Seat Selection Service</b><br/><small>Reads seat availability from Redis<br/>Returns real-time available/held/sold<br/>Updates view: &lt;100ms latency</small>"]
        SS --> SI[("<b>Seat Inventory</b><br/><small>Redis HASH: seat_id → status<br/>All seats for event in memory<br/>~80K entries per large venue<br/>Atomic reads: no stale availability</small>")]
        SS --> RS["<b>Reservation Service</b><br/><small>Atomically holds seat for buyer<br/>SETNX on Redis key (NX = only if not exists)<br/>One call grants the hold — no race condition</small>"]
        RS --> RD[("<b>Redis SETNX hold</b><br/><small>Key: seat:{event_id}:{seat_id}<br/>Value: user_id · TTL: 600s (10 min)<br/>If key exists → seat already held<br/>Auto-releases if checkout abandoned</small>")]
        RS --> PS["<b>Payment Service</b><br/><small>Stripe / Braintree integration<br/>Charge card while hold is active<br/>On failure → release Redis hold<br/>Idempotent: use payment_intent_id</small>"]
        PS --> TKS["<b>Ticket Service</b><br/><small>Creates permanent ticket record<br/>Marks seat SOLD in Postgres<br/>Issues QR code (UUID → S3 PDF)<br/>Triggers notifications</small>"]
        TKS --> PG[("<b>PostgreSQL</b><br/><small>Permanent record: ticket, user, seat, price<br/>Seat status: available/held/sold<br/>Source of truth after purchase</small>")]
        TKS --> QR["<b>QR Code Generator</b><br/><small>Signed UUID = tamper-proof ticket<br/>PDF stored to S3 · emailed to buyer<br/>Scan at venue = validate signature</small>"]
        TKS --> NT["<b>Email + Push Notification</b><br/><small>Order confirmation email (SES/SendGrid)<br/>Push: 'Your tickets are ready'<br/>Calendar invite attachment</small>"]
    end

    style CL1 fill:#3498db,color:#fff
    style CL2 fill:#3498db,color:#fff
    style CDN fill:#6c3483,color:#fff
    style AG fill:#6c3483,color:#fff
    style VQ fill:#e74c3c,color:#fff
    style SS fill:#8e44ad,color:#fff
    style RS fill:#8e44ad,color:#fff
    style PS fill:#8e44ad,color:#fff
    style TKS fill:#8e44ad,color:#fff
    style SI fill:#f39c12,color:#fff
    style RD fill:#f39c12,color:#fff
    style PG fill:#27ae60,color:#fff
    style QR fill:#8e44ad,color:#fff
    style NT fill:#8e44ad,color:#fff
    style ES fill:#8e44ad,color:#fff
```

---

## Deep Dives

### 1. Seat Locking — The Core Problem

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

---

### 2. Seat Inventory Model

```
Two layers:
  - Redis: fast availability check + temporary holds (sub-millisecond)
  - PostgreSQL: authoritative seat status (source of truth)

Redis keys during active on-sale:
  seat:{event_id}:{seat_id}  → user_id (if held/sold) or absent (if available)
  
  At on-sale start: pre-load all seats as "available" (absence of key = available)
  On hold: SETNX with 10-min TTL
  On purchase: SET with no TTL (permanent) + write to PostgreSQL
  On payment failure: DEL (release hold)
  On TTL expiry: auto-released back to "available"
```

**PostgreSQL as source of truth:**
```sql
seats:
  id           UUID
  event_id     UUID
  section      VARCHAR(20)   -- 'Floor', 'Section 101'
  row          VARCHAR(5)    -- 'A', 'B'... or '1', '2'...
  number       INTEGER
  tier         VARCHAR(20)   -- 'General', 'VIP', 'Platinum'
  status       ENUM('available', 'reserved', 'sold')
  reserved_by  UUID          -- NULL if available
  reserved_at  TIMESTAMPTZ
  expires_at   TIMESTAMPTZ
  sold_to      UUID          -- NULL if not sold
  sold_at      TIMESTAMPTZ
```

---

### 3. Virtual Queue (Waiting Room)

For high-demand on-sales, 1M users hitting the site simultaneously would overwhelm the ticket inventory service. Solution: a virtual queue meters users into the purchase flow.

```
When user visits event page during on-sale:
  1. Server checks queue capacity: redis.get('queue:evt1:active_sessions')
  2. If below threshold (e.g., 50K): let user in immediately
  3. If above threshold: 
     a. Assign queue position: redis.incr('queue:evt1:counter') → position 50001
     b. Issue queue token (JWT with position + timestamp)
     c. Client polls: "Your position: 50,001 — estimated wait: 25 min"

Queue draining:
  Dispatcher (cron every second): 
    if active_sessions < 50K:
      let next N users from queue through
      N = target_active_sessions - current_active_sessions
  
  On session complete/expire:
    redis.decr('queue:evt1:active_sessions')
    → opens slot for next queued user
```

**Why this works:** Instead of 1M users hammering the inventory service, only 50K are in the purchase flow at any time. The other 950K are in the waiting room — they get a fair queue position based on arrival order.

**Anti-bot:** Issue queue token only after CAPTCHA solve; token is single-use and user-bound (signed JWT with IP + user_agent hash).

---

### 4. Oversell Guard — Atomic Counter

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

---

### 5. Ticket Issuance and QR Code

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

---

## Data Model

```sql
events:
  id           UUID PRIMARY KEY
  name         VARCHAR(500)
  venue_id     UUID
  start_time   TIMESTAMPTZ
  on_sale_at   TIMESTAMPTZ
  status       ENUM('upcoming', 'on_sale', 'sold_out', 'completed')

venues:
  id    UUID PRIMARY KEY
  name  VARCHAR(500)
  capacity INTEGER

seats:  (see above)

tickets:
  id           UUID PRIMARY KEY
  seat_id      UUID REFERENCES seats(id)
  event_id     UUID REFERENCES events(id)
  owner_id     UUID REFERENCES users(id)
  order_id     UUID
  qr_hash      VARCHAR(64)   -- HMAC of ticket payload
  status       ENUM('valid', 'scanned', 'transferred', 'refunded')
  issued_at    TIMESTAMPTZ
  
orders:
  id           UUID PRIMARY KEY
  user_id      UUID
  event_id     UUID
  total_amount DECIMAL(10,2)
  payment_intent_id VARCHAR(255)   -- Stripe payment intent
  status       ENUM('pending', 'paid', 'refunded', 'failed')
  created_at   TIMESTAMPTZ
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Seat locking | Redis SETNX | DB row lock | Redis SETNX: sub-millisecond, auto-TTL; DB lock: deadlock risk at 50K TPS |
| Inventory for GA | Redis DECRBY (Lua) | PostgreSQL transaction | Redis: 50K atomic ops/sec; PostgreSQL: bottleneck at this TPS |
| Queue | Redis counter + poll | Kafka queue | Redis: simple, low latency for position checks; Kafka: overkill for queue position |
| Ticket auth | HMAC-signed QR | Simple UUID QR | HMAC: tamper-proof without DB lookup at venue; UUID: requires DB on every scan |
| Payment | Sync (wait for Stripe) | Async | Sync: simpler state; async: faster UX but complex rollback on payment failure |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. Assigned seating only, or general admission as well?
2. What's the peak traffic assumption — Taylor Swift on-sale (1M users)?
3. Resale market in-scope? (adds transfer/validation complexity)
4. What payment providers? In-scope to design payment flow?
5. Mobile-only, or also at-venue kiosk?
6. Regional compliance (some countries restrict ticket resale)?

### Expect from the interviewer (they will probe these)

1. **"How do you prevent two users from buying the same seat?"** → Redis SETNX atomic lock; first user gets it, all others get `seat_unavailable`; TTL auto-releases if payment not completed
2. **"What happens if payment fails after seat is reserved?"** → Redis TTL expires after 10 min; seat returns to available; or explicit release on payment failure event
3. **"How do you handle 1M concurrent users at on-sale?"** → Virtual queue (waiting room): only 50K users in purchase flow; rest get queue position; metered entry as sessions complete
4. **"Why Redis SETNX instead of a database transaction?"** → Database row locks at 50K TPS create contention; Redis SETNX is in-memory, O(1), and auto-expires without cleanup jobs
5. **"How does the QR code validation work at the venue?"** → HMAC-signed payload; scanner re-signs with same key; if signatures match, ticket valid; check invalidation set for transferred/refunded tickets
6. **"What if Redis crashes during an on-sale?"** → Redis Sentinel/Cluster for HA; on failure, fall back to PostgreSQL advisory locks (slower but correct); accept degraded throughput
7. **"How do you handle ticket transfers?"** → Generate new ticket with new owner; add old ticket to invalidation set; new QR issued; old QR rejected at venue
8. **"What if a user's browser crashes after payment but before QR delivery?"** → Payment intent ID stored in order; on next login, check for completed orders without issued tickets; reissue QR from stored order
9. **"How do you detect scalper bots?"** → Virtual queue position + CAPTCHA; rate limit: 1 purchase per user per event; device fingerprinting; flag users who repeatedly abandon carts
10. **"How do you scale the event browsing (not just purchase)?"** → CDN caches event pages (heavy read traffic); event metadata rarely changes; cache TTL = 1 hour; seat availability is NOT cached (must be real-time)

### Design variants

- **"Resale marketplace (StubHub-style)"** → Ticket transfer creates a "for sale" listing; buyer purchases; system atomically transfers ownership; generates new QR; tracks resale price vs face value
- **"Waitlist for sold-out events"** → User joins waitlist (FIFO queue in Redis); on cancellation/refund, next in queue gets offer with 15-min window to purchase; offer expires → goes to next user
- **"Dynamic pricing (prices rise as event fills)"** → Track purchase velocity per tier; above 70% sold → increase price by tier; real-time price shown on seat map; algorithmic pricing like airline seats

