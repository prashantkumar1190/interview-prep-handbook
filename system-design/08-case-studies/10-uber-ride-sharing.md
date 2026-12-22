# Uber / Ride Sharing Backend

> **Interview Prompt:** "Design the backend for a ride-sharing service like Uber."

---

## Requirements

### Functional Requirements
- Riders can request a ride; specify pickup and destination
- Drivers broadcast their location; go available/unavailable
- Match nearby available drivers to rider requests
- Real-time location tracking during trip
- Fare estimation before booking; final fare on completion
- Surge pricing based on supply/demand imbalance
- Push notifications to both rider and driver

### Non-Functional Requirements
- **Scale:** 25M rides/day; 5M active drivers; riders refresh "nearby drivers" every 4 seconds
- **Driver location writes:** 5M drivers × 1 update/4s = 1.25M writes/sec
- **Latency:** driver matching < 2 seconds; location update < 1 second
- **Availability:** 99.99% — a failed match means lost revenue
- **Consistency:** eventual OK for location; strong for ride state machine (can't double-book a driver)

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Rides/day | 25M | 25M |
| Rides/sec | 25M / 86,400 | ~290 |
| Driver location writes/sec | 5M / 4 | 1.25M |
| "Nearby drivers" reads/sec | 25M riders × 10 refreshes/min / 60 | ~4.1M |
| Matching events/sec | 290 (new ride requests) | 290 |

---

## High-Level Architecture

```mermaid
flowchart TD
    RA["<b>Rider App</b><br/><small>Requests ride with pickup + destination<br/>Polls nearby driver pins every 4s<br/>Receives match notification via push</small>"]
    DA["<b>Driver App</b><br/><small>GPS stream: 1 update every 4s<br/>5M drivers × 0.25/s = 1.25M writes/sec<br/>Toggle available/unavailable</small>"]
    AG["<b>API Gateway</b><br/><small>TLS termination · JWT auth<br/>Routes ride requests and driver updates<br/>~4M+ reads/sec for nearby-driver queries</small>"]
    RRS["<b>Ride Request Service</b><br/><small>Creates ride with state machine<br/>States: requested → matched → in-progress → completed<br/>Triggers matching for new requests</small>"]
    MS["<b>Matching Service</b><br/><small>Query Redis Geo for drivers within radius<br/>Score by: ETA + rating + acceptance rate<br/>Offer to top-N drivers, first accept wins<br/>Must complete in &lt;2 seconds</small>"]
    LS["<b>Location Service</b><br/><small>Receives GPS pings from driver app<br/>Writes to Redis Geo (GEOADD)<br/>Publishes to Kafka for analytics + surge</small>"]
    TS["<b>Trip Service</b><br/><small>Owns ride state machine<br/>Strong consistency: DB-level locks<br/>No double-booking: driver_id UNIQUE per active trip<br/>Writes final fare on completion</small>"]
    NS["<b>Notification Service</b><br/><small>APNs (iOS) + FCM (Android)<br/>Sends match notifications to both parties<br/>Triggered by state machine transitions</small>"]
    GEO[("<b>Redis Geo Index</b><br/><small>GEOADD drv:{city} lon lat driver_id<br/>GEORADIUS: find drivers within R km<br/>1.25M writes/sec · low-latency reads<br/>Eventual consistency: stale by &lt;4s</small>")]
    KF["<b>Kafka</b><br/><small>Location stream + analytics events<br/>Consumers: Pricing Service, Analytics<br/>Decouples location ingestion from pricing</small>"]
    PS["<b>Pricing Service</b><br/><small>Surge = demand / supply ratio per cell<br/>Geohash cells: 5-char (~5km × 5km)<br/>Recalculates every 30s from Kafka stream<br/>1.5x, 2x, 3x multipliers</small>"]

    RA --> AG
    DA --> AG
    AG --> RRS
    AG --> TS
    DA --> LS
    LS --> GEO
    LS --> KF
    GEO --> MS
    MS --> RRS
    RRS --> NS
    KF --> PS

    style RA fill:#3498db,color:#fff
    style DA fill:#3498db,color:#fff
    style AG fill:#6c3483,color:#fff
    style RRS fill:#8e44ad,color:#fff
    style MS fill:#8e44ad,color:#fff
    style LS fill:#8e44ad,color:#fff
    style TS fill:#8e44ad,color:#fff
    style NS fill:#8e44ad,color:#fff
    style GEO fill:#f39c12,color:#fff
    style KF fill:#e74c3c,color:#fff
    style PS fill:#8e44ad,color:#fff
```

---

## Deep Dives

### 1. Driver Location Storage — Geospatial Indexing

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

---

### 2. Location Update Flow

```
Driver sends GPS every 4 seconds:
  POST /location { lat, lng, driver_id, timestamp }

Location Service:
  1. Validate (sanity check: lat/lng bounds, velocity)
  2. Update Redis:
     - GEOADD drivers:available {lng} {lat} {driver_id}  → replaces old position atomically
  3. If driver is in active trip:
     - Publish to Kafka: { driver_id, trip_id, lat, lng, timestamp }
     - Rider app subscribes via WebSocket → real-time map pin movement
  4. Store in Cassandra (trip history for billing audit):
     - Only during active trip; not for all 1.25M/sec updates
```

**Cassandra location history:**
```
CREATE TABLE driver_location_history (
  trip_id      UUID,
  driver_id    UUID,
  timestamp    TIMESTAMP,
  lat          DOUBLE,
  lng          DOUBLE,
  speed_kmh    FLOAT,
  PRIMARY KEY (trip_id, timestamp)
) WITH CLUSTERING ORDER BY (timestamp ASC);
```

This gives per-trip location trail (useful for fare calculation, dispute resolution, replay for audit).

---

### 3. Matching Service — Driver Assignment

```java
RideResult requestRide(String riderId, double pickupLat, double pickupLng,
                        double destLat, double destLng) {
    // Step 1: Find candidate drivers within 5 km
    List<Driver> candidates = locationService.findNearbyDrivers(pickupLat, pickupLng, 5, 10);

    if (candidates.isEmpty()) return RideResult.noDrivers();

    // Step 2: Score by ETA (not just distance)
    List<Map.Entry<Driver, Long>> scored = candidates.stream()
        .map(d -> Map.entry(d, getEta(d, pickupLat, pickupLng)))
        .sorted(Map.Entry.comparingByValue())
        .collect(Collectors.toList());

    // Step 3: Lock ride to prevent double assignment
    String rideId = createRide(riderId, pickupLat, pickupLng, destLat, destLng);

    // Step 4: Offer to best driver; fall through on timeout
    for (Map.Entry<Driver, Long> entry : scored.subList(0, Math.min(3, scored.size()))) {
        Driver driver = entry.getKey();
        long eta = entry.getValue();
        if (offerRide(driver.getId(), rideId, 10)) {
            updateRideState(rideId, "MATCHED", driver.getId());
            notifyDriver(driver.getId(), rideId);
            notifyRider(riderId, driver.getId(), eta);
            return RideResult.matched(driver, eta);
        }
    }

    updateRideState(rideId, "UNMATCHED");
    return RideResult.noAccept();
}
```

**Preventing double assignment:** Redis `SETNX ride:{ride_id}:driver {driver_id} EX 15` — atomic lock. Only the first offer accepted; subsequent offers to same driver fail fast.

**ETA calculation:** Call Google Maps / OSRM Routing API with driver current position and rider pickup. Cache route results in Redis (same start→end pairs repeat frequently).

---

### 4. Ride State Machine

```
REQUESTED → MATCHED → DRIVER_EN_ROUTE → ARRIVED → IN_TRIP → COMPLETED
                                                           ↓
                                                        CANCELLED (at any step)
```

State transitions are stored in PostgreSQL with strict constraint: a ride can only progress forward (or cancel). Driver can only be in one ACTIVE ride at a time — enforced by DB constraint `UNIQUE (driver_id) WHERE status IN ('MATCHED','DRIVER_EN_ROUTE','ARRIVED','IN_TRIP')`.

---

### 5. Surge Pricing

```java
double computeSurge(double lat, double lng) {
    String zone = GeoHash.encodeHash(lat, lng, 4); // precision 4 ≈ 40 km cell

    long demand = Long.parseLong(jedis.get("demand:" + zone));
    long supply = jedis.georadius("drivers:available:" + zone,
        lng, lat, 40, GeoUnit.KM,
        GeoRadiusParam.geoRadiusParam()).size();

    if (supply == 0) return MAX_SURGE;

    double ratio = (double) demand / supply;
    if (ratio < 1.0) return 1.0;
    if (ratio < 1.5) return 1.5;
    if (ratio < 2.0) return 2.0;
    return 2.5;
}
// Update every minute via scheduled job
// Stored in Redis: surge:{zone} → multiplier
// Shown to rider before they confirm booking
```

---

## Data Model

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

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Geo indexing | Redis Geo / Geohash | PostGIS | Redis: in-memory, O(log n) GEORADIUS; PostGIS: more features but slower |
| Location storage | Redis (current) + Cassandra (history) | PostgreSQL only | Redis: 1.25M writes/sec; Cassandra: write-optimized for trip history |
| Driver-rider matching | Sequential offer (best → fallback) | Broadcast | Sequential: fair to drivers; broadcast: faster match but thundering herd |
| Surge pricing | Zone-based | Per-ride dynamic | Zone-based: stable, predictable; per-ride: more accurate but complex |
| Trip state | PostgreSQL with UNIQUE constraint | Redis state machine | PostgreSQL: strong consistency, audit trail; Redis: faster but no durability |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the target scale — city, country, global?
2. Do we need real-time map updates during the trip?
3. Driver matching: simple distance, or ETA-based?
4. Surge pricing: required, or is static pricing OK to start?
5. Payments in-scope or out-of-scope?
6. Pool/shared rides, or only private rides?

### Expect from the interviewer (they will probe these)

1. **"How do you find nearby drivers efficiently?"** → Redis GEORADIUS (geo index); or Geohash cells + Redis set per cell; explain why naive SQL lat/lng range scan doesn't scale
2. **"What if two riders simultaneously request and match the same driver?"** → Redis SETNX for atomic lock on driver assignment; first request wins; second gets next candidate
3. **"How do you track driver location at 1.25M writes/sec?"** → Redis GEOADD (atomic, O(log n)); only write to Cassandra during active trips (not all 1.25M updates)
4. **"How does the state machine prevent invalid transitions?"** → DB UNIQUE constraint on (driver_id) WHERE status = active; PostgreSQL enforces this atomically
5. **"How do you calculate surge pricing?"** → Demand/supply ratio per geo zone; recomputed every minute; stored in Redis; shown to rider before confirm
6. **"What if the driver goes offline mid-trip?"** → Heartbeat timeout (30s TTL in Redis); Location Service detects loss; triggers alert to rider; dispatches new driver if threshold exceeded
7. **"How do you calculate fare?"** → Base rate × (time + distance) × surge_multiplier; time and distance computed from location history in Cassandra; shown as estimate at booking, finalized at completion
8. **"How do you handle GPS drift?"** → Kalman filter on driver side smooths GPS noise; server validates unrealistic position jumps (> 200 km/h movement → reject update)
9. **"How do you support 290 ride matches/sec?"** → Matching Service is stateless; horizontally scalable; bottleneck is Redis GEORADIUS (O(N) but N is small in a city geo cell)
10. **"How does real-time map update work for the rider?"** → Driver location published to Kafka during trip; Kafka consumer pushes to rider's WebSocket connection; map pin moves in real time

### Design variants

- **"Add carpooling (multiple riders on one route)"** → Route matching service: find rides with compatible pickup/dropoff; add rider to existing trip; ETA recalculation; fare split
- **"Scale to handle a major event (stadium opening, 100K riders)"** → Pre-warm: pre-allocate additional driver supply; predictive surge pricing based on calendar events; virtual queuing for riders
- **"Make pricing transparent (show route before booking)"** → Routing API call at request time; store estimated route in ride record; display map preview to rider before confirming

