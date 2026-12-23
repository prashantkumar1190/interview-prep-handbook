---
id: sd-case-studies-proximity-service
title: Proximity Service / Nearby Places (Yelp / Google Places)
slug: /system-design/case-studies/proximity-service
track: system-design
prerequisites: []
minutes: 9
tags: []
---

# Proximity Service / Nearby Places (Yelp / Google Places)

## Requirements

**Functional:**
- Search businesses by location + radius (e.g., "pizza within 1 mile")
- Filter by category, rating, open hours
- View business details (name, address, photos, reviews, hours)
- Add/update/delete business listings
- Return results sorted by distance or rating

**Non-functional:**
- P99 search latency < 100ms
- 100M businesses globally
- 100M DAU; peak 50K QPS search
- Read-heavy (1000:1 read:write)
- Location data must be geospatially indexed

## Scale Estimation

| Metric | Value |
|---|---|
| Total businesses | 100M |
| Daily active users | 100M |
| Searches/day | 500M (5 searches/user) |
| Peak QPS | ~50K/sec |
| Avg result set | 20 businesses per search |
| Storage (business records) | ~10 KB each = ~1 TB total |

## Architecture Diagram

```mermaid
flowchart TD
    CL["<b>Clients</b><br/><small>Web / iOS / Android<br/>GET /search/nearby?lat=37.7&amp;lng=-122.4&amp;radius=1000m<br/>GET /businesses/{id} for full details with reviews</small>"]
    LB["<b>CDN + Load Balancer</b><br/><small>CDN caches business images, static pages<br/>L7 LB routes /search → Location Search Service<br/>Routes /businesses/{id} → Business Data Service<br/>TLS termination; rate limit 100 req/s per IP</small>"]
    LS["<b>Location Search Service</b><br/><small>Encode request lat/lng → 6-char Geohash (~1.2km cell)<br/>Query center cell + 8 neighbors (3×3 grid, avoids boundary misses)<br/>Check Redis cache first; fallback to Elasticsearch geo_distance<br/>Post-filter with Haversine formula for exact distance ranking</small>"]
    BDS["<b>Business Data Service</b><br/><small>CRUD for business records: create, update, delete, details<br/>Owns PostgreSQL writes; syncs to Elasticsearch via Kafka CDC<br/>Invalidates Redis geohash cache on any business location update<br/>Returns enriched data: hours, photos, reviews, attributes</small>"]
    GEO["<b>Geospatial Index</b><br/><small>Geohash: encodes lat/lng as prefix string (u4pruydqqv...)<br/>Nearby places share long common prefix → prefix search in KV<br/>6-char precision = 1.2km × 0.6km cell (good for &lt;1mi searches)<br/>Must always search target cell + 8 neighbors for edge accuracy</small>"]
    PG[("<b>PostgreSQL</b><br/><small>100M businesses: id, name, lat/lng, geohash_6, category<br/>Reviews, hours, photos, attributes stored here (~1 TB)<br/>Source of truth; Elasticsearch synced via Kafka CDC<br/>Read replicas serve detail lookups</small>")]
    RD[("<b>Redis Cache</b><br/><small>Key: geo:{geohash_6} → list of business_ids (1-hr TTL)<br/>Key: biz:{id} → full business JSON (30-min TTL)<br/>100M businesses × ~200 bytes = ~20 GB (sharded cluster)<br/>Invalidated by Business Data Service on record update</small>")]
    ES[("<b>Elasticsearch</b><br/><small>geo_point field + geo_distance filter query<br/>Also supports full-text: name, cuisine type, amenity tags<br/>100M docs across 10 shards; handles 50K QPS<br/>Synced from PostgreSQL via Kafka CDC events</small>")]

    CL --> LB
    LB --> LS
    LB --> BDS
    LS --> GEO
    BDS --> PG
    GEO --> RD
    PG --> ES

    style CL fill:#3498db,color:#fff
    style LB fill:#6c3483,color:#fff
    style LS fill:#8e44ad,color:#fff
    style BDS fill:#8e44ad,color:#fff
    style GEO fill:#8e44ad,color:#fff
    style PG fill:#27ae60,color:#fff
    style RD fill:#f39c12,color:#fff
    style ES fill:#27ae60,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Geo indexing | Geohash (encode lat/lng as prefix string) | S2 (spherical geometry cells), PostGIS | Geohash: simple, prefix queries work in any KV store; S2: more accurate shapes; PostGIS: heavy, great for polygon queries |
| Search backend | Elasticsearch `geo_distance` filter | PostGIS + PostgreSQL | ES: purpose-built for geo + full-text, horizontal scale; PostGIS: SQL familiar but doesn't scale horizontally easily |
| Distance calculation | Haversine formula (great-circle distance) | Euclidean (flat-earth approximation) | Euclidean fine <100km; Haversine accurate for city-scale; we use it post-filter to rank results |
| Data separation | Location service (geo) vs Business service (details) | Monolithic service | Geo queries are performance-critical + read-heavy; details are write-moderate; different scaling profiles |
| Cache strategy | Redis: cache `geohash:{cell}` → list of business_ids (1-hour TTL) | Cache full business records | Business IDs rarely change; cache IDs → fetch details separately; smaller cache footprint |

### Numbers to Remember

- **Geohash precision:** 6 chars = ~1.2 km × 0.6 km cell (good for "within 1 mile" searches)
- **100M businesses** → 100M geohash entries in Redis/DB
- **50K QPS** search → Elasticsearch cluster handles this with 10 shards
- **Neighboring cells:** any radius search must check the target cell **+ 8 neighbors** (3×3 grid) to avoid missing businesses near cell boundaries
- **1 TB** total business data (100M × 10 KB) — fits in PostgreSQL with indexes

### Interview Talking Points

1. **"How does geohash-based proximity search work?"**
   → Geohash encodes lat/lng into a string: nearby locations share long common prefixes. `u4pruydqqv` and `u4pruydqqw` are neighbors. For radius search: compute geohash of center point, find the cell and 8 neighbors at the right precision, return all businesses in those cells. Filter to exact radius via Haversine distance.

2. **"Why check 8 neighboring cells?"**
   → A business just across the cell boundary is physically near but in a different cell. Without checking neighbors, results near cell edges are missed. 9 cells (3×3 grid) guarantees full radius coverage.

3. **"How is this different from Uber's driver tracking?"**
   → Uber: millions of drivers moving in real-time (writes every 4s, Redis GEORADIUS, 1-min TTL). Yelp: 100M static businesses (rarely updated, read 1000:1, cacheable). Different problem: Yelp optimizes for read-heavy cached static geo data; Uber optimizes for write-heavy volatile real-time data.

4. **"What if the user searches 'pizza near me' — how does full-text + geo combine?"**
   → Elasticsearch: `bool` query combining `match` on name/category ("pizza") AND `geo_distance` filter (within N km of lat/lng). ES handles both natively in one query — no need to join two systems.

5. **"How do you handle a city with millions of businesses (NYC, Tokyo)?"**
   → Increase geohash precision (7 chars = 150m × 150m) for dense areas. Elasticsearch pagination (from/size or search_after). Rate limit results to top 20 by relevance score.

### API Design

```
Nearby search:
  GET /api/v1/businesses/search
    ?lat=37.7749&lng=-122.4194
    &radius=1000              (meters)
    &category=restaurant
    &min_rating=4.0
    &open_now=true
    &limit=20&cursor=...
    200: { "businesses": [
           { "business_id": "b_xyz", "name": "Tony's Pizza",
             "distance_m": 342, "rating": 4.6, "category": "restaurant",
             "open_now": true, "thumbnail": "...",
             "address": "123 Main St, San Francisco, CA" }
           ], "total": 87, "next_cursor": "..." }

Business detail:
  GET /api/v1/businesses/{id}
    200: { "business_id": "b_xyz", "name": "Tony's Pizza",
           "address": {...}, "phone": "...", "website": "...",
           "hours": { "monday": "11:00-22:00", ... },
           "photos": ["https://cdn.../1.jpg", ...],
           "rating": 4.6, "review_count": 2341,
           "attributes": { "wifi": true, "delivery": true } }

Reviews:
  GET /api/v1/businesses/{id}/reviews?limit=20&cursor=...
  POST /api/v1/businesses/{id}/reviews
    Body: { "rating": 5, "text": "Amazing pizza!", "photos": [...] }

Business management (owners):
  POST /api/v1/businesses
    Body: { "name": "...", "lat": 37.7749, "lng": -122.4194,
            "category": "restaurant", "address": {...}, "hours": {...} }
    201: { "business_id": "b_new" }

  PATCH /api/v1/businesses/{id}   (update details/hours)
  DELETE /api/v1/businesses/{id}  (soft delete; keeps reviews)
```

### Failure Scenarios

```
Elasticsearch DOWN
  → Fallback: PostgreSQL PostGIS query (slower, ~200ms vs <50ms, but correct)
  → CDN-cached popular search results (city-level caches — "restaurants in SF")
  → ES cluster (10 shards × 2 replicas): single node failure = no impact (quorum reads)

Redis (Geohash Cache) DOWN
  → Fallback: direct Elasticsearch query (slightly slower; ~50ms → ~80ms)
  → Redis Cluster RF=3; full outage extremely rare
  → Cache TTL = 1hr: stale cache on Redis restart acceptable

PostgreSQL DOWN
  → Business detail writes fail; reads fall back to Redis cache (business detail TTL = 30min)
  → Patroni auto-failover ~30s
  → Business data changes infrequently; short outage acceptable

Business location update (owner moves)
  → PATCH /businesses/{id} → PG updated → Kafka event → Elasticsearch re-indexed
  → Redis cache invalidated by business_id key
  → Slight delay (minutes) acceptable for business location changes
```

### Scaling Strategy

```
PHASE 1: 1M businesses, 1K QPS
  → PostgreSQL + PostGIS for geo queries; single Elasticsearch node
  → No Redis caching needed at this scale

PHASE 2: 10M businesses, 10K QPS
  → Elasticsearch cluster (5 shards × 2 replicas)
  → Redis: cache geohash cell results (1-hr TTL); cache business detail pages (30-min TTL)
  → CDN: cache search results for popular city+category combos (staleness OK)
  → Read replicas for business detail PostgreSQL (reviews are heavy reads)

PHASE 3: 100M businesses (Yelp/Google scale), 50K QPS
  → Elasticsearch: 10+ shards, region-specific clusters (us-east, eu-west, ap-southeast)
  → Geo-DNS: route users to nearest regional cluster
  → Business service sharded by region/city (US businesses on US shard)
  → Personalization layer: re-rank by user history, preferences (ML model)
  → Photo CDN: separate pipeline (upload → S3 → CDN origin → global edge cache)
```

### Flow Summary

```
SEARCH REQUEST:
  User: "pizza within 1 mile" at lat=37.77, lng=-122.41
  → Location Service: compute geohash(37.77, -122.41) at precision=6 → "9q8yy"
  → Find target cell + 8 neighbors: ["9q8yy", "9q8yz", "9q8yw", ...]
  → Check Redis: geohash:9q8yy:restaurant → cache HIT → list of business_ids
  → For each business_id: fetch detail from Redis or PostgreSQL
  → Calculate Haversine distance; filter to ≤ 1 mile
  → Sort by distance (or rating); return top 20

SEARCH VIA ELASTICSEARCH (cache miss):
  → Elasticsearch geo_distance query:
    { filter: { geo_distance: { distance: "1mi", location: "37.77,-122.41" } },
      query: { match: { categories: "pizza" } } }
  → Returns business_ids + scores
  → Write result list to Redis (TTL 1hr)
  → Fetch full details from PostgreSQL for display
```

---

## Deep Dives

### 1. Geohash — How Spatial Encoding Works

Geohash encodes lat/lng into a base-32 string where **prefix = spatial proximity**.

```
"9q8yy" covers San Francisco downtown
"9q8yy" + all 8 neighbors covers ~2km radius
```

```python
import geohash2

# Encode
cell = geohash2.encode(37.7749, -122.4194, precision=6)  # → "9q8yy"

# Decode back to lat/lng (center of cell + error margins)
lat, lng, lat_err, lng_err = geohash2.decode_exactly("9q8yy")

# Find neighbors
neighbors = geohash2.neighbors("9q8yy")
# → {'n': '9q8yz', 'ne': '9q8yv', 'e': '9q8yu', ...}  (8 cells)

search_cells = ["9q8yy"] + list(neighbors.values())  # 9 total cells
```

**Precision guide:**
```
Precision | Cell size       | Use case
1         | 5000km × 5000km | Continent-level
4         | 40km × 20km     | City-level
6         | 1.2km × 0.6km   | Neighborhood (default for 1-mile radius)
8         | 38m × 19m       | Street-level
```

### 2. Elasticsearch Geo Query

```json
{
  "query": {
    "bool": {
      "must": {
        "multi_match": {
          "query": "pizza",
          "fields": ["name^3", "categories^2", "description"]
        }
      },
      "filter": [
        {
          "geo_distance": {
            "distance": "1mi",
            "location": {
              "lat": 37.7749,
              "lon": -122.4194
            }
          }
        },
        { "range": { "rating": { "gte": 4.0 } } },
        { "term": { "open_now": true } }
      ]
    }
  },
  "sort": [
    { "_score": "desc" },
    { "_geo_distance": {
        "location": { "lat": 37.7749, "lon": -122.4194 },
        "order": "asc", "unit": "m"
      }
    }
  ]
}
```
