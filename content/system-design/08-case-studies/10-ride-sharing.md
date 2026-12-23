---
id: sd-case-studies-ride-sharing
title: Ride Sharing Backend (Uber)
slug: /system-design/case-studies/ride-sharing
track: system-design
prerequisites: []
minutes: 17
tags: []
---

# Ride Sharing Backend (Uber)

> **Interview Prompt:** "Design the backend for a ride-sharing app like Uber — riders request rides, drivers are matched in real time, and location is tracked throughout the trip."

---

## Requirements

### Functional Requirements
- Rider opens app → sees nearby available drivers on a map
- Rider requests a ride → system matches them with the optimal driver
- Driver receives notification and can accept or decline
- Real-time location tracking during the trip (rider sees driver approaching)
- Fare is calculated at trip end
- Surge pricing when demand > supply in a geographic area

### Non-Functional Requirements
- **Scale:** 25M rides/day → ~290 rides/sec; 5M active drivers × 1 location update/4 sec → 1.25M location writes/sec
- **Latency:** driver match must complete < 5 seconds; location updates < 1 second
- **Consistency:** no two riders can be matched to the same driver simultaneously (strong consistency for matching)
- **Availability:** rider-facing reads can be eventually consistent; write operations (booking, matching) must be strongly consistent
- **Geo-scale:** globally distributed — region-based deployment, no cross-continent latency

---

## Scale Estimation

| Metric | Value |
|---|---|
| Rides per day | 25M |
| Rides per second (peak) | ~290 |
| Active drivers | 5M |
| Location updates/driver | every 4 seconds |
| Location write QPS | 5M / 4 = 1.25M writes/sec |
| Location read QPS (riders seeing nearby drivers) | ~5M active riders × 1 req/5 sec = 1M reads/sec |
| Avg trip duration | 15 minutes |
| Concurrent active trips | 290 trips/sec × 15 min × 60 = ~260K active trips |

The dominant challenge is the **1.25M location writes/sec** — this is the system's hottest write path.

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    RA["Rider App"]
    DA["Driver App\nGPS stream every 4s"]
    AG["API Gateway\nauth, routing, TLS"]
    TS["Trip Service\nride state machine"]
    LS["Location Service\nGPS ingestion, geo index"]
    MS["Matching Service\nETA-based scoring"]
    GS[("Geo Store\nRedis Geo, 1.25M writes/s")]
    NS["Notification Service\npush to driver app"]
    TDB[("Trip DB\nPostgreSQL + Cassandra")]

    RA --> AG
    DA --> AG
    AG --> TS
    AG --> LS
    TS --> MS
    LS --> GS
    GS --> MS
    MS --> NS
    NS --> TDB

    style RA fill:#3498db,color:#fff
    style DA fill:#3498db,color:#fff
    style AG fill:#6c3483,color:#fff
    style TS fill:#8e44ad,color:#fff
    style LS fill:#8e44ad,color:#fff
    style MS fill:#8e44ad,color:#fff
    style GS fill:#f39c12,color:#fff
    style NS fill:#8e44ad,color:#fff
    style TDB fill:#27ae60,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Driver location store | Redis Geo (in-memory geospatial sorted set) | PostGIS (PostgreSQL extension) | Redis: in-memory, O(log N) range query, built for 1.25M writes/sec; PostGIS disk I/O can't keep up |
| Location update pipeline | Kafka buffer → Location Service → Redis | Direct writes from driver app | Kafka absorbs bursts; acceptable 100–500ms lag; prevents Redis overload during GPS storms |
| Concurrency for matching | PostgreSQL SELECT FOR UPDATE on driver row | Redis distributed lock (Redlock) | PG transaction guarantees atomicity; Redlock needs Lua or multi-node quorum for safety |
| Driver scoring | ETA-based (Maps API) | Euclidean distance | 500m on freeway ≠ 500m on empty road; ETA gives better match quality and UX |
| Offline detection | Redis SETEX 30s TTL (auto-expire) | Explicit status updates from app | TTL automatically handles backgrounded apps and crashes — no "offline" message needed |

### Numbers to Remember

- **1.25M location writes/sec** — dominant write path (5M drivers × 1 write every 4 sec)
- **2 km** search radius; **10 candidates** returned from GEOSEARCH per request
- **30s TTL** on driver location key — driver effectively offline if no update for 30s
- **10 seconds** driver response window to accept or decline a ride
- **~290 rides/sec** peak (25M rides/day)
- **~260K active trips** concurrently at peak

### Interview Talking Points

1. **"How do you find nearby drivers efficiently?"**
   → Redis Geo: `GEOSEARCH drivers:available BYRADIUS 2000m ASC COUNT 10`. Redis Sorted Set stores geohash-encoded score. Can't do 2D float range scans in SQL at 1.25M writes/sec — no index works.

2. **"How do you prevent two riders from booking the same driver?"**
   → `SELECT id FROM drivers WHERE id=? AND status='available' FOR UPDATE` inside a PostgreSQL transaction. Row lock ensures only one transaction sets status='matched'. Concurrent requests serialize; first wins.

3. **"How do you handle 1.25M location writes per second?"**
   → Stateless Location Service (100+ instances, auto-scaled). Kafka ingestion buffer absorbs spikes. Redis Cluster sharded by driver_id. Fire-and-forget from driver app (async ACK). 100–500ms location lag is acceptable.

4. **"How does surge pricing work?"**
   → Background job every 60s: for each geohash/S2 cell, compute demand/supply ratio. Store multiplier in Redis (SETEX 2-min TTL). On ride request: look up cell's multiplier. Display to rider before confirming.

5. **"What if a driver's GPS is unreliable?"**
   → Kalman filter client-side smooths GPS drift. Server validates: reject position jumps >500m in <5s (physically impossible). On heartbeat timeout: retry fetch; if no GPS after 2 min, trigger recovery workflow.

### API Design

```
Rider:
  POST /api/v1/rides
    Body: { "pickup": { "lat": 37.7749, "lng": -122.4194 },
            "dropoff": { "lat": 37.3861, "lng": -122.0839 } }
    201: { "ride_id": "r_xyz", "status": "SEARCHING",
           "fare_estimate": "$18.50", "eta_min": 4 }

  GET /api/v1/rides/{id}
    200: { "status": "MATCHED",
           "driver": { "id": "d_abc", "name": "Carlos", "rating": 4.9, "car": "Toyota Camry" },
           "driver_eta_min": 2, "driver_location": { "lat": 37.776, "lng": -122.419 } }

  POST /api/v1/rides/{id}/cancel
    200: { "cancellation_fee": "$5.00" }

Driver:
  PATCH /api/v1/drivers/me/location
    Body: { "lat": 37.7760, "lng": -122.4188, "heading": 180, "speed_kmh": 35 }
    204: (fire-and-forget; queued to Kafka internally)

  POST /api/v1/rides/{id}/accept
    200: { "rider": { "name": "Alice", "pickup": { "lat": 37.7749, "lng": -122.4194 } } }

  POST /api/v1/rides/{id}/arrive    (driver at pickup)
  POST /api/v1/rides/{id}/start     (rider boarded)
  POST /api/v1/rides/{id}/complete  (at dropoff)
    200: { "fare_final": "$21.75", "distance_km": 8.3, "duration_min": 22 }

Shared:
  GET /api/v1/drivers/nearby?lat=37.7749&lng=-122.4194&radius_m=2000
    200: { "drivers": [ { "id": "d_abc", "distance_m": 420, "eta_min": 2 } ] }
```

### Failure Scenarios

```
Redis Geo DOWN (location store)
  → Driver matching fails; cannot find nearby drivers
  → Redis Cluster RF=2 per shard; single shard failure = only drivers in that hash range affected
  → Full outage: fall back to PostGIS (slower ~100ms vs 1ms); alert ops
  → Driver apps continue sending GPS → Kafka queues for replay on Redis recovery

Location Service DOWN (1 of N instances)
  → Kafka consumer group rebalances; other instances pick up partitions (<30s)
  → Location may lag by one rebalance window; acceptable for rider map display

Trip DB (PostgreSQL) DOWN
  → Ride creation fails (503); in-flight trip state transitions fail
  → PostgreSQL auto-failover to replica in ~30s (Patroni)
  → Completed trip fares stored in Kafka events; can replay for billing on recovery

Driver Goes Offline Mid-Trip
  → Redis SETEX expires (30s no heartbeat) → driver location removed from geo index
  → Active trip in DB is NOT affected — location disappearing doesn't cancel the trip
  → App reconnects + resumes GPS; Cassandra has full trip history for fare calculation

Matching Service DOWN
  → Ride requests queue in Redis ("finding driver..."); riders wait
  → If not matched in 90s: return "no drivers available"
  → K8s restarts matching pods; riders see delay but rides eventually matched
```

### Scaling Strategy

```
PHASE 1: 1 city, 50K drivers, 100K rides/day
  → Single Redis Geo instance, 1 PostgreSQL primary
  → 10 Location Service instances

PHASE 2: 10 cities, 5M drivers, 25M rides/day (target scale)
  → Redis Cluster: 18 nodes (sharded by driver_id)
  → Kafka: 30 brokers, partitioned by driver city_id
  → Location Service: 100+ stateless instances, auto-scaled
  → City-based routing: NYC drivers → NYC Redis cluster (reduce cross-city GeoSearch latency)

PHASE 3: Global, 50M+ drivers
  → Regional deployment per continent (US, EU, APAC, LATAM) — no cross-region matching
  → Each region: independent Redis Geo, PostgreSQL, Kafka clusters
  → Global config service: region boundaries, surge pricing policy, driver scoring weights
  → Real-time traffic integration (Google Maps API) cached per cell for ETA computation
```

### Flow Summary

```
DRIVER goes online:
  App sends GPS every 4 sec → Kafka → Location Service → Redis GEOADD (TTL 30s)

RIDER requests ride:
  POST /rides → Trip Service creates SEARCHING trip in PostgreSQL
  Matching Service: GEOSEARCH nearby drivers → score by ETA → try first candidate
  → BEGIN TRANSACTION; SELECT driver FOR UPDATE; UPDATE status=matched; INSERT trip; COMMIT
  → Notify driver via WebSocket push (10-sec accept window)

DRIVER accepts:
  Trip transitions: MATCHED → DRIVER_ARRIVED → IN_TRIP → COMPLETING → COMPLETED
  Each state change: persists in PostgreSQL (ACID); appended to Cassandra event log
  Location updates throughout trip recorded in Cassandra for fare calculation
  At completion: fare = (base + time × rate + distance × rate) × surge_multiplier
                 distance derived from Cassandra GPS track
```

---

## Deep Dives

### Driver Location Storage — Geospatial Indexing

**The core challenge:** "Find all available drivers within 5 km of [lat=37.7, lng=-122.4]"

Naive SQL: `SELECT * WHERE lat BETWEEN x1 AND x2 AND lng BETWEEN y1 AND y2` — requires a 2D range scan; indexes don't help efficiently for 2D.

**Solution: Geohash or S2 cells**

**Geohash:**
```java
// Encode: (37.7749, -122.4194) → "9q8yy" (5-char precision ≈ 4.9 km × 4.9 km)
// Key property: nearby points share prefix
// "9q8yy" and "9q8yz" are adjacent cells

List<String> findNearbyDrivers(double lat, double lng, double radiusKm) {
    int precision = geohashPrecisionForRadius(radiusKm);
    String centerCell = GeoHash.encodeHash(lat, lng, precision);
    List<String> cells = new ArrayList<>(GeoHash.neighbors(centerCell));
    cells.add(centerCell);

    List<String> drivers = new ArrayList<>();
    for (String cell : cells) {
        drivers.addAll(jedis.smembers("drivers:" + cell));
    }

    return drivers.stream()
                  .filter(d -> haversine(getDriverLocation(d), lat, lng) <= radiusKm)
                  .collect(Collectors.toList());
}
```

**Redis Geo commands (simpler alternative):**
```java
// Store driver location
jedis.geoadd("drivers:available", lng, lat, driverId);

// Query nearby (returns drivers within 5 km, sorted by distance)
List<GeoRadiusResponse> nearby = jedis.georadius(
    "drivers:available", lng, lat, 5, GeoUnit.KM,
    GeoRadiusParam.geoRadiusParam().withCoord().count(20).sortAscending()
);
```

**Driver location TTL:** `redis.expire(f'driver:{id}:location', 30)` — if no heartbeat in 30 seconds, driver is considered offline (auto-removed from geo index).

### Data Model

```sql
-- Users
users:
  id | phone | name | rating | payment_method_id | created_at

-- Drivers  
drivers:
  id | user_id | license | vehicle_id | rating | status (available/unavailable/on_trip)

-- Rides
rides:
  id              UUID PRIMARY KEY
  rider_id        UUID REFERENCES users(id)
  driver_id       UUID REFERENCES drivers(id)
  status          ENUM('requested','matched','en_route','arrived','in_trip','completed','cancelled')
  pickup_lat      DOUBLE PRECISION
  pickup_lng      DOUBLE PRECISION
  dest_lat        DOUBLE PRECISION
  dest_lng        DOUBLE PRECISION
  surge_multiplier DECIMAL(3,2)
  fare_estimate   DECIMAL(8,2)
  fare_final      DECIMAL(8,2)
  requested_at    TIMESTAMPTZ
  completed_at    TIMESTAMPTZ
  
  CONSTRAINT one_active_ride_per_driver 
    UNIQUE (driver_id) WHERE status NOT IN ('completed', 'cancelled')
```


**The problem:** given a rider at (lat=37.7749, lng=-122.4194), find all available drivers within 2 km. 

**Why naive SQL fails at scale:**
```sql
-- This requires a full table scan or 2D index range query
-- At 5M drivers, this doesn't scale
SELECT driver_id, lat, lng
FROM driver_locations
WHERE lat BETWEEN 37.76 AND 37.79
  AND lng BETWEEN -122.44 AND -122.40
  AND status = 'available';
```

The 2D range query on floating-point coordinates can't use a standard B-tree index effectively.

**Geohash approach:**

Geohash divides the Earth into a grid of cells. Each cell is identified by a string — longer strings = smaller cells.

```
"9q8yy" covers San Francisco (~2.4km × 4.9km)
"9q8yyd" covers a neighborhood (~0.6km × 1.2km)
"9q8yydm" covers a city block (~77m × 152m)

Properties:
  - Nearby cells share a common prefix (usually)
  - Query = "find all drivers whose geohash starts with prefix P"
  - SQL: SELECT * FROM drivers WHERE geohash LIKE '9q8yy%'
  - This IS index-friendly (B-tree prefix scan)
```

**Edge case:** cells at geohash boundaries may be close in space but have different prefixes. Solution: search the target cell + 8 adjacent cells.

**Redis Geo commands (preferred at scale):**

```
GEOADD drivers:available 37.7749 -122.4194 "driver_123"
GEOADD drivers:available 37.7751 -122.4190 "driver_456"

# Find all drivers within 2000m of rider
GEOSEARCH drivers:available 
  FROMMEMBER rider_789 
  BYRADIUS 2000 m 
  ASC 
  COUNT 10

# Returns: [driver_123 (0.4km), driver_456 (0.5km), ...]
```

Redis Geo uses a Sorted Set internally with the geohash encoded as the score. `GEOSEARCH` is O(N+log(N)) where N = results returned.

**S2 Geometry (Uber's actual approach):**

Google's S2 library divides the Earth into a hierarchy of cells using a quad-tree projection. Used by Uber because:
- More uniform cell sizes at all levels (geohash cells vary in size near poles)
- Cell IDs are 64-bit integers (fast arithmetic)
- Native support in many languages

```java
// Get all S2 cells at level 15 (~1.2km × 1.2km) covering a 2km radius
S2LatLng center = S2LatLng.fromDegrees(37.7749, -122.4194);
S2Cap cap = S2Cap.fromAxisAngle(
    center.toPoint(),
    S1Angle.radians(2.0 / 6371.0)  // 2km radius in radians
);

S2RegionCoverer.Options options = new S2RegionCoverer.Options.Builder()
    .setMinLevel(15).setMaxLevel(15).build();
S2RegionCoverer coverer = new S2RegionCoverer(options);
List<S2CellId> cells = coverer.getCovering(cap).cellIds();

// Query: find drivers in any of these cells
// for (S2CellId cellId : cells) {
//     jedis.smembers("drivers:cell:" + cellId.id());
// }
```

### Location Update Pipeline

```
Driver sends GPS → Location Service (stateless, regional)
                 → Redis GEOADD (update current position, TTL 30s)
                 → Cassandra (append-only location history for billing/disputes)

TTL 30s on Redis:
  If driver stops updating (app backgrounded, connection lost):
    Key expires → driver effectively removed from available pool
  On reconnect: first update re-adds driver to pool
```

**Handling 1.25M writes/sec:**
- Location Service is stateless → scale horizontally to N instances
- Redis Cluster: shard drivers by driver_id (or S2 cell for locality)
- Write path is fire-and-forget for the driver app (async acknowledgment)
- Kafka as buffer: driver app → Kafka → Location Service consumers → Redis
  - Kafka absorbs write spikes; Location Service processes at steady rate
  - Tradeoff: adds ~100-500ms of location lag (acceptable)

### Trip State Machine

```
State transitions:
  SEARCHING → driver accepts → MATCHED
  MATCHED → driver arrives at pickup → DRIVER_ARRIVED
  DRIVER_ARRIVED → rider boards → IN_TRIP
  IN_TRIP → destination reached → COMPLETING
  COMPLETING → fare processed → COMPLETED
  
  Any state → timeout or cancellation → CANCELLED

Stored in:
  PostgreSQL: current trip state (ACID for concurrent updates)
  
  CREATE TABLE trips (
    id BIGINT PRIMARY KEY,
    rider_id BIGINT,
    driver_id BIGINT,
    status VARCHAR(20),
    pickup_lat FLOAT, pickup_lng FLOAT,
    dropoff_lat FLOAT, dropoff_lng FLOAT,
    fare_estimate DECIMAL(10,2),
    fare_final DECIMAL(10,2),
    started_at TIMESTAMP,
    completed_at TIMESTAMP
  );
```

**Concurrency control for matching:**

The hardest consistency problem: two riders can't be matched to the same driver simultaneously.

```sql
-- Atomic driver reservation using SELECT FOR UPDATE
BEGIN;
  SELECT id FROM drivers 
  WHERE id = :driver_id AND status = 'available'
  FOR UPDATE;  -- row lock
  
  UPDATE drivers SET status = 'matched' WHERE id = :driver_id;
  INSERT INTO trips (rider_id, driver_id, status) VALUES (:rider_id, :driver_id, 'SEARCHING');
COMMIT;
```

If another request tries to match the same driver concurrently, the `SELECT FOR UPDATE` blocks until the first transaction commits or rolls back. Only one succeeds.

### Matching Service

```java
Optional<String> findMatch(String riderId, double pickupLat, double pickupLng) {
    // 1. Find nearby available drivers (geo query)
    List<GeoRadiusResponse> candidates = jedis.georadius(
        "drivers:available", pickupLng, pickupLat,
        2000, GeoUnit.M,
        GeoRadiusParam.geoRadiusParam().sortAscending().count(10)
    );

    // 2. Score each by ETA (not just distance)
    TreeMap<Long, String> byEta = new TreeMap<>();
    for (GeoRadiusResponse resp : candidates) {
        String driverId = resp.getMemberByString();
        long eta = mapsApi.getEta(getDriverLocation(driverId), pickupLat, pickupLng);
        byEta.put(eta, driverId);
    }

    // 3. Try to match in ETA order (first available wins)
    for (Map.Entry<Long, String> entry : byEta.entrySet()) {
        String driverId = entry.getValue();
        try {
            reserveDriver(driverId, riderId);
            notifyDriver(driverId, riderId);
            return Optional.of(driverId);
        } catch (DriverAlreadyMatchedException e) {
            // try next candidate
        }
    }
    return Optional.empty();
}
```

**Notification to driver:**
- Driver app maintains a persistent WebSocket (or long-poll fallback)
- Matching Service → Notification Service → push to driver's WebSocket connection
- Driver has 10 seconds to accept; on timeout, move to next candidate
- If driver declines: move to next candidate

### Surge Pricing

```
Every 60 seconds, background job:
  For each S2 cell at level 10 (~24km × 24km):
    demand = count(ride_requests in this cell in last 5 min)
    supply = count(available drivers in this cell)
    
    multiplier = max(1.0, 1 + (demand - supply) / supply × sensitivity)
    # Cap at 2.5× (configurable)
    
    SETEX surge:{cell_id} 120 {multiplier}  # TTL 2 min

On ride request:
  cell_id = get_s2_cell(rider_lat, rider_lng, level=10)
  multiplier = GET surge:{cell_id}  # 1.0 if no surge
  fare_estimate = base_fare × multiplier
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Redis Geo for driver locations | Yes | PostGIS / SQL | Redis Geo: in-memory, O(log N), perfect for real-time 1.25M writes/sec; PostGIS adds disk I/O |
| Kafka buffer for location updates | Yes | Direct Redis writes | Kafka absorbs spikes; location lag (100–500ms) is acceptable for safety/billing |
| S2 / Geohash for geo indexing | S2 (Uber) / Geohash (simple) | Quadtree | S2 more uniform; Geohash simpler to implement; Quadtree needs custom implementation |
| PostgreSQL for trip state | Yes | NoSQL | Trip state needs ACID transactions for driver matching; SELECT FOR UPDATE prevents double-booking |
| ETA-based driver scoring | Yes | Distance-based | 500m away on a freeway = slower than 800m away on empty roads; ETA gives better UX |
| Soft TTL on driver location | 30 sec expiry | Explicit status updates | TTL automatically handles driver going offline or backgrounding the app |

---

## Interview Questions

### Ask the interviewer (clarify before designing)
1. What's the primary scale — city, country, global? (affects regional deployment strategy)
2. Do we need to support carpooling (one driver, multiple riders going similar routes)?
3. How important is ETA accuracy vs. speed of matching?
4. Do drivers see passenger rating before accepting, or is it blind acceptance?
5. What's the acceptable latency for a match — under 5 seconds? Under 2?
6. Do we need fraud detection (fake GPS, inflated fares)?

### Expect from the interviewer (they will probe these)
1. **"How do you find nearby drivers efficiently?"** → Redis Geo / S2 geohash. Divide Earth into cells; query the target cell + neighbors. Redis GEOSEARCH is O(N+log N). Cannot do 2D float range scans in SQL at this scale.
2. **"How do you prevent two riders from booking the same driver?"** → `SELECT FOR UPDATE` in PostgreSQL: row-level lock on the driver record during booking transaction. Atomic: check status = available + set to matched.
3. **"How do you handle 1.25M location writes per second?"** → Stateless Location Service scaled horizontally; Kafka as ingestion buffer; Redis Cluster sharded by driver_id. Fire-and-forget from driver app.
4. **"How does surge pricing work?"** → Per S2 cell, compute demand/supply ratio every 60 seconds; store multiplier in Redis with TTL; shown to rider before confirming.
5. **"What if a driver's GPS is unreliable or they go offline mid-trip?"** → Kalman filter client-side to smooth GPS drift; server validates unrealistic position jumps; heartbeat timeout triggers trip recovery workflow (alert rider, attempt re-dispatch).
6. **"How do you calculate fare?"** → Base fare + (time × time_rate) + (distance × distance_rate) × surge_multiplier. Distance from GPS track (Cassandra append-only log). Fare is re-computed at trip end from actual route.
7. **"How do you handle the matching timeout — driver doesn't respond in 10 seconds?"** → Matching Service tracks acceptance state in Redis (SETNX with 10s TTL); on expiry, move to next candidate in sorted list; re-query geo if all candidates exhausted.
8. **"How do you scale matching globally?"** → Regional deployment: each city/region has its own matching cluster. No cross-region matching (a driver in Paris won't match a rider in London). Region boundaries managed by a configuration service.

### Design variants (follow-up directions)
- **"Add carpooling (UberPool)"** → Route optimization problem: find passengers going in the same direction within a time window. Use geographic corridor matching rather than point-to-point. Much harder — requires solving a variant of the Traveling Salesman Problem in real time.
- **"Add driver ratings and ride preferences"** → Post-trip: both parties rate; rating stored in User table (rolling average). At matching time: filter by minimum rating, accessibility needs, car type preference.
- **"Add real-time ETA for the rider"** → Every 5 seconds: recalculate driver's ETA to pickup using current driver position + live traffic from Maps API. Push update to rider's WebSocket connection.

