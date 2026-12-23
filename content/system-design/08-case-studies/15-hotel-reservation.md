---
id: sd-case-studies-hotel-reservation
title: Hotel Reservation System (Airbnb / Booking.com)
slug: /system-design/case-studies/hotel-reservation
track: system-design
prerequisites: []
minutes: 10
tags: []
---

# Hotel Reservation System (Airbnb / Booking.com)

## Requirements

**Functional:**
- Search hotels by city, dates, guests, filters (price, rating, amenities)
- View hotel details and available room types
- Reserve a room (hold for 10 min → checkout → confirmed booking)
- Cancel reservation
- Manage listings (hotel owners add/update properties)
- Prevent double-booking

**Non-functional:**
- 99.99% availability for search and booking
- No double-booking (correctness > performance on this path)
- Search results < 200ms
- Reservation confirmation < 1s
- 500M hotel records; 100M bookings/year

## Scale Estimation

| Metric | Value |
|---|---|
| Hotels worldwide | ~700K |
| Rooms per hotel (avg) | ~100 |
| Total room-nights (inventory) | ~100M entries |
| Peak booking TPS | ~5K/sec (holiday season) |
| Search QPS | ~50K/sec |
| Read:Write ratio | 10:1 (search-heavy) |

## Architecture Diagram

```mermaid
flowchart TD
    CL["<b>Clients</b><br/><small>Web / iOS / Android<br/>GET /hotels?city=SF&amp;check_in=...&amp;guests=2 for search<br/>POST /bookings with payment_token for reservation</small>"]
    LB["<b>CDN + Load Balancer</b><br/><small>CDN caches hotel images, static assets globally<br/>L7 LB routes /hotels/search → Search Service<br/>Routes /bookings → Booking Service<br/>TLS termination; rate limiting per user</small>"]
    SRCH["<b>Search Service</b><br/><small>Elasticsearch geo_distance filter + date availability<br/>Checks Redis cache first (popular city/date combos, 1-hr TTL)<br/>Returns stubs: id, name, price, thumbnail, avg_rating<br/>50K QPS; Elasticsearch 5–10 shards handles load</small>"]
    BK["<b>Booking Service</b><br/><small>SELECT FOR UPDATE on room_availability row (row-level lock)<br/>Sets 10-min Redis hold during checkout to block concurrent booking<br/>Calls Stripe PSP for card charge atomically<br/>Publishes booking_created event to Kafka on success</small>"]
    ES[("<b>Elasticsearch</b><br/><small>700K hotels indexed with geo_point field<br/>Room availability filtered per check_in/check_out dates<br/>Full-text search on hotel name, amenities, location tags<br/>Synced from Hotel DB via Kafka CDC change events</small>")]
    PG[("<b>PostgreSQL - Bookings</b><br/><small>SELECT FOR UPDATE: row-level lock prevents double-booking<br/>ACID txn: booking row + payment row in one transaction<br/>room_availability: 25B rows (700K hotels × 100 rooms × 365 days)<br/>Append-only design: cancelled = status update, never delete</small>")]
    HDB[("<b>Hotel / Room DB (Postgres)</b><br/><small>Source of truth: hotel details, room types, pricing rules<br/>~700K hotels, ~70M rooms; read replicas for details<br/>Changes propagate to Elasticsearch via Kafka CDC<br/>Pricing engine: rules, promotions, yield management</small>")]
    RD[("<b>Redis</b><br/><small>Key: hold:{hotel_id}:{room_id}:{date}:{user_id} TTL=10min<br/>Prevents ghost availability during checkout flow<br/>Also caches: search results (1-hr TTL), session tokens<br/>Sorted sets for hotel popularity + trending rankings</small>")]
    KF["<b>Kafka</b><br/><small>Topics: booking_confirmed, booking_cancelled, payment_captured<br/>Consumers: notifications, analytics, hotel PMS sync<br/>Decouples booking from downstream side effects<br/>7-day retention for replay and audit</small>"]
    NOTIF["<b>Email / SMS Notifications</b><br/><small>Consumes booking_confirmed events from Kafka<br/>Sends confirmation email + SMS within 5s of booking<br/>Template: booking details, check-in instructions, cancellation link<br/>Uses SendGrid/Twilio; Kafka consumer retries on failure</small>"]

    CL --> LB
    LB --> SRCH
    LB --> BK
    SRCH --> ES
    BK --> PG
    ES --> HDB
    PG --> RD
    HDB --> KF
    KF --> NOTIF

    style CL fill:#3498db,color:#fff
    style LB fill:#6c3483,color:#fff
    style SRCH fill:#8e44ad,color:#fff
    style BK fill:#8e44ad,color:#fff
    style ES fill:#27ae60,color:#fff
    style PG fill:#27ae60,color:#fff
    style HDB fill:#27ae60,color:#fff
    style RD fill:#f39c12,color:#fff
    style KF fill:#e74c3c,color:#fff
    style NOTIF fill:#8e44ad,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Availability check | PostgreSQL SELECT FOR UPDATE | Optimistic locking (version counter) | SELECT FOR UPDATE: simpler, row-level, good for low-contention booking; optimistic: better for high-contention (many users, same room) |
| Room hold during checkout | Redis TTL key (10-min hold) | No hold (pay first) | Hold prevents "ghost" availability: user sees room → goes to checkout → room disappears = bad UX |
| Search index | Elasticsearch (geo_point + date availability filter) | PostgreSQL JSONB + GIN indexes | Elasticsearch: full-text + geo in one query, horizontal scale; PG: simpler but slower at 700K hotels × date range |
| Inventory model | Pre-populated `room_availability` rows (1 row per room per date) | Computed from bookings on-the-fly | Pre-populated: fast writes (UPDATE row); computed: storage efficient but query at booking time is slow |
| Payment | External PSP (Stripe) | In-house payment engine | PCI-DSS compliance too costly; Stripe handles 3DS, fraud, chargebacks |

### Numbers to Remember

- **700K hotels** × ~100 rooms × 365 days = **~25B room-night records** (pre-populated availability table)
- **10-minute hold** in Redis during checkout (`reservation:{hotel_id}:{room_id}:{date}:{user_id}`)
- **5K TPS** peak booking; SELECT FOR UPDATE handles up to ~1K TPS/room type (acceptable)
- **50K QPS** search → Elasticsearch cluster (5–10 shards), Redis cache for popular date/city combos
- **Overbooking buffer:** airlines do it; hotels rarely — target 0% double-booking (correctness requirement)

### Interview Talking Points

1. **"How do you prevent double-booking?"**
   → `UPDATE room_availability SET status='booked', booking_id=? WHERE room_id=? AND date=? AND status='available'` — returns `rowsAffected`. If 0, someone else booked first → 409. This is an atomic conditional update — no lock needed if DB handles row-level locks.

2. **"What if two users try to book the same room simultaneously?"**
   → DB serializes via row-level lock. First transaction commits, second reads `status='booked'` → fails gracefully. Redis hold prevents most races before DB: only one user reaches checkout for a given room.

3. **"How does search know what's available on given dates?"**
   → Elasticsearch indexes `available_dates` as a nested array. For each room_type, we maintain a date bitmap or pre-populated rows. On booking: Elasticsearch document updated async (Kafka consumer). Slight staleness OK for search; final check always on PG.

4. **"How do you handle peak seasons (Christmas, NYE)?"**
   → Redis cache popular hotel+date combos (5-min TTL). Elasticsearch auto-scales (K8s HPA). Booking service: rate limit per user. Waitlist feature for sold-out properties.

5. **"How does Airbnb differ from Booking.com architecturally?"**
   → Airbnb: primarily unique properties (1 unit), hosts manage calendar manually → less inventory scale but more calendar complexity. Booking.com: chain hotels with hundreds of identical room types → need room-type inventory buckets, not individual room tracking.

### API Design

```
Search:
  GET /api/v1/hotels?city=Paris&check_in=2024-06-01&check_out=2024-06-05&guests=2
    &min_price=50&max_price=300&amenities=pool,wifi
    200: { "hotels": [ { "hotel_id": "h_xyz", "name": "Le Grand Hotel",
           "rating": 4.8, "price_from": 120, "thumbnail": "...",
           "available_rooms": 3 } ], "total": 42, "next_cursor": "..." }

Hotel + room details:
  GET /api/v1/hotels/{id}?check_in=2024-06-01&check_out=2024-06-05&guests=2
    200: { "hotel_id": "h_xyz", "name": "...", "amenities": [...],
           "room_types": [
             { "room_type_id": "rt_abc", "name": "Deluxe King",
               "price_per_night": 150, "available": 2, "max_guests": 2,
               "photos": [...] }
           ] }

Reserve (hold room for 10 min):
  POST /api/v1/reservations
    Body: { "room_type_id": "rt_abc", "check_in": "2024-06-01",
            "check_out": "2024-06-05", "guests": 2 }
    201: { "reservation_id": "res_xyz", "total": 750,
           "expires_at": "2024-05-15T10:10:00Z",
           "payment_intent_id": "pi_stripe_abc" }
    409: { "error": "ROOM_UNAVAILABLE" }

Confirm (complete payment):
  POST /api/v1/bookings
    Body: { "reservation_id": "res_xyz", "payment_method_id": "pm_xyz",
            "idempotency_key": "bk_client_abc" }
    201: { "booking_id": "bk_xyz", "confirmation_code": "BK2024ABC",
           "hotel": {...}, "room_type": {...}, "total_charged": 750 }

Cancel:
  DELETE /api/v1/bookings/{id}
    200: { "refund_amount": 600, "refund_eta": "5-7 business days" }

Listing management:
  POST /api/v1/hotels          (create hotel)
  PATCH /api/v1/hotels/{id}    (update)
  POST /api/v1/hotels/{id}/rooms   (add room type)
  PUT /api/v1/hotels/{id}/calendar (update availability/pricing)
```

### Failure Scenarios

```
Room Hold (Redis) DOWN
  → Fallback: skip hold, go directly to DB reservation attempt
  → Risk: worse UX (less checkout protection), but booking correctness maintained via PG SELECT FOR UPDATE
  → Redis Cluster RF=3; full outage extremely rare

Payment Service (Stripe) Timeout
  → Reservation hold extended (EXPIRE reset)
  → Stripe webhook (async) confirms payment → complete booking
  → If webhook delayed > hold TTL: reservation expires → user restarts checkout

Search (Elasticsearch) DOWN
  → Search returns 503; homepage shows cached popular destinations
  → Booking flow unaffected (booking path only uses PostgreSQL)
  → ES cluster: 5 shards × 2 replicas; single node failure = no impact

PostgreSQL DOWN (bookings)
  → Bookings fail; partial payment may have occurred
  → Stripe webhook + Kafka replay re-attempt booking on recovery
  → Patroni auto-failover in ~30s

Double-Booking Race
  → `UPDATE room_availability SET status='booked' WHERE status='available'`
  → Exactly one transaction gets rowsAffected=1; others get 0 → 409
  → Redis hold further reduces contention before DB hit
```

### Scaling Strategy

```
PHASE 1: 10K hotels, 1K bookings/day
  → Single PostgreSQL, Elasticsearch single node, Redis single instance
  → Synchronous availability check on each search result page load

PHASE 2: 100K hotels, 100K bookings/day  
  → Elasticsearch cluster (3 shards × 2 replicas); room_availability pre-populated
  → Redis cache: popular hotel+date pairs (5-min TTL)
  → PgBouncer connection pooling for booking service (100 real PG connections, 5K virtual)
  → CDN: hotel photos + static assets

PHASE 3: Booking.com / Airbnb scale (1M+ listings, 1M+ bookings/day)
  → Availability service sharded by hotel_id range
  → Elasticsearch: 10+ shards, region-specific clusters (US/EU/APAC)
  → Read replicas for hotel detail pages (read-heavy, eventually consistent OK)
  → Caching: hotel detail cache (rarely changes), availability cache (invalidate on booking)
  → Waitlist queue for sold-out properties (Kafka + notification service)
```

### Flow Summary

```
SEARCH:
  User enters city + dates → GET /hotels?...
  → Search Service queries Elasticsearch (geo_point + date availability filter)
  → Redis cache check for popular city+date combos (5-min TTL)
  → Return ranked list (price/rating/distance weighted score)

RESERVE:
  User selects room → POST /reservations
  → Check Redis: is room held by another user? YES → 409
  → Check DB: is room available for all requested dates?
     UPDATE room_availability SET status='held' WHERE status='available' AND ...
     rowsAffected < requested_nights? → 409 ROOM_UNAVAILABLE
  → Redis: SET hold:{room_type_id}:{dates}:{user_id} EX 600
  → Return reservation_id + Stripe PaymentIntent

CHECKOUT:
  User submits payment → Stripe charges card
  → Stripe webhook → Booking Service
  → DB: status = 'confirmed', INSERT INTO bookings
  → Kafka: "booking_confirmed" event → Email/SMS confirmation, Elasticsearch update
  → Redis: DEL hold key
```

---

## Deep Dives

### 1. Preventing Double-Booking: The Core Problem

The critical invariant: **exactly one booking per room per night**.

**Approach A: Pre-populated availability table (chosen)**

```sql
-- room_availability: 1 row per (room_type_id, date)
CREATE TABLE room_availability (
  room_type_id  BIGINT,
  date          DATE,
  status        VARCHAR(20) DEFAULT 'available',  -- available | held | booked
  booking_id    BIGINT REFERENCES bookings(id),
  PRIMARY KEY (room_type_id, date)
);

-- Atomic booking claim (concurrent-safe):
UPDATE room_availability
SET status = 'booked', booking_id = ?
WHERE room_type_id = ? AND date BETWEEN ? AND ?
  AND status = 'available';
-- Returns rowsAffected: if < requested nights, rollback + 409
```

For a 5-night stay: single UPDATE over 5 rows within a transaction. If any row is unavailable, rollback entire transaction.

**Approach B: Date range check + INSERT**

```sql
-- Check (not safe alone):
SELECT COUNT(*) FROM bookings
WHERE room_type_id = ? AND ? < check_out AND ? > check_in
  AND status != 'cancelled';

-- INSERT if 0 (race condition between check and insert!)
-- Need SELECT ... FOR UPDATE to serialize
```

Approach A is simpler and correct. Approach B needs careful locking.

### 2. Search: Elasticsearch Date Availability

The challenge: search needs to return hotels with available rooms, filtered by date range.

**Index design:**

```json
{
  "hotel_id": "h_xyz",
  "name": "Le Grand Hotel",
  "city": "Paris",
  "location": { "lat": 48.8566, "lon": 2.3522 },
  "rating": 4.8,
  "room_types": [
    {
      "room_type_id": "rt_abc",
      "price_per_night": 150,
      "available_dates": ["2024-06-01", "2024-06-02", "2024-06-03", "..."]
    }
  ]
}
```

**Query:**
```json
{
  "query": {
    "bool": {
      "filter": [
        { "term": { "city": "Paris" } },
        { "range": { "rating": { "gte": 4.0 } } },
        { "nested": {
            "path": "room_types",
            "query": {
              "bool": {
                "must": [
                  { "terms": { "room_types.available_dates": ["2024-06-01", "2024-06-02", "2024-06-03"] } },
                  { "range": { "room_types.price_per_night": { "gte": 50, "lte": 300 } } }
                ]
              }
            }
          }
        }
      ]
    }
  }
}
```

**Keeping ES in sync:** Kafka consumer listens to `booking_confirmed` / `booking_cancelled` events → updates `available_dates` array in ES document. Slight eventual consistency (seconds) acceptable for search; booking path always goes to PG.
