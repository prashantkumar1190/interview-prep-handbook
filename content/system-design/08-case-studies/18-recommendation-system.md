---
id: sd-case-studies-recommendation-system
title: Recommendation System (Netflix / Spotify / Amazon)
slug: /system-design/case-studies/recommendation-system
track: system-design
prerequisites: []
minutes: 9
tags: []
---

# Recommendation System (Netflix / Spotify / Amazon)

## Requirements

**Functional:**
- Recommend items to users (movies, songs, products)
- Personalized recommendations based on user history
- "Because you watched/listened to X" explanations
- Trending / Popular recommendations for cold-start users
- Near-real-time updates (new watch/listen → update recs within minutes)

**Non-functional:**
- P99 recommendation fetch < 100ms
- 100M+ users, 10M+ items catalog
- Recs stale by at most 1 hour (batch refresh acceptable for most users)
- Cold-start: new users get popularity-based recs immediately

## Scale Estimation

| Metric | Value |
|---|---|
| Total users | 100M |
| Total items | 10M (Netflix: ~20K; Spotify: 100M songs; Amazon: 500M products) |
| User events/day (watches, skips, ratings) | 1B |
| Recommendation fetch QPS | 50K/sec (homepage loads) |
| Model training frequency | Daily full retrain + hourly incremental |

## Architecture Diagram

```mermaid
flowchart TD
    UA["<b>User Actions (Events)</b><br/><small>Streams: watch, click, skip, rate, add-to-cart, search<br/>Schema: {user_id, item_id, action_type, watch_pct, ts, context}<br/>Implicit signals (watch%) often stronger than explicit star ratings<br/>~1M events/sec at Netflix/YouTube scale</small>"]
    KF["<b>Kafka Event Stream</b><br/><small>Topic: user-events (partitioned by user_id for per-user ordering)<br/>Consumed by both real-time and batch pipelines simultaneously<br/>7-day retention for batch replay and model retraining<br/>~1 TB/day ingested at scale</small>"]
    RT["<b>Real-time Pipeline (Flink)</b><br/><small>Sliding window aggregation: last 1-hour user signals<br/>Updates user short-term interest vector in Feature Store<br/>Recomputes trending items (popular in last 1–24hr window)<br/>Latency: &lt;5s from raw event to updated user features</small>"]
    BP["<b>Batch Pipeline (Spark)</b><br/><small>Daily full model retrain on all historical interaction data<br/>Matrix Factorization (ALS): learns latent 256-dim user/item vectors<br/>Neural CF: deep model for complex interaction patterns<br/>Output: user embeddings written to Model Store (S3)</small>"]
    FS["<b>Feature Store (Redis)</b><br/><small>Key: user:{id}:vec → 256-float embedding + recent_items list<br/>Key: item:{id}:vec → 256-float item embedding<br/>10M users × 256 floats × 4B = ~10 GB (sharded cluster)<br/>Written by real-time pipeline; read by Recommendation Service</small>"]
    MS["<b>Model Store (S3 + Model Server)</b><br/><small>S3: versioned model artifacts (ALS matrices, neural net weights)<br/>Model server: loads current version, runs inference on-demand<br/>Two-tower: query tower (user vec) + item tower → dot product score<br/>ANN search via FAISS/ScaNN: top-500 candidates in &lt;10ms</small>"]
    RS["<b>Recommendation Service</b><br/><small>Stage 1 (candidate gen): ANN over user embedding → top-500 items<br/>Stage 2 (ranking): deep model scores 500 with rich features<br/>Stage 3 (filtering): remove watched, age-restricted, low-quality<br/>Result: top-10 written to Redis cache for serving</small>"]
    RC["<b>Redis Cache</b><br/><small>Key: recs:{user_id} → ordered list of item_ids (top-10)<br/>TTL: 1 hour (batch refresh for most users every hour)<br/>Cache hit: ~10ms latency; on-demand inference: ~50ms<br/>Cold-start fallback: trending top-50 for users with &lt;20 interactions</small>"]

    UA --> KF
    KF --> RT
    KF --> BP
    RT --> FS
    BP --> MS
    FS --> RS
    MS --> RS
    RS --> RC

    style UA fill:#4A90D9,color:#fff
    style KF fill:#E74C3C,color:#fff
    style RT fill:#9B59B6,color:#fff
    style BP fill:#9B59B6,color:#fff
    style FS fill:#F39C12,color:#fff
    style MS fill:#27AE60,color:#fff
    style RS fill:#4A90D9,color:#fff
    style RC fill:#F39C12,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Algorithm | Matrix Factorization (ALS) for offline + Two-tower neural network for online retrieval | Content-based filtering | CF captures latent patterns from behavior (watches without needing item metadata); content-based works for cold items but misses serendipity |
| Offline vs online | Offline batch (daily ALS) + online retrieval (two-tower) | Pure online (too slow) | ALS: best quality but slow to train; two-tower: fast retrieval at query time; hybrid gives both |
| Candidate generation → Ranking pipeline | 2-stage: fast candidate retrieval → expensive re-ranking | Single-stage scoring all items | Scoring all 10M items for 100M users = 10^15 operations; 2-stage narrows to top-500 → then rank |
| Serving | Precomputed + cached (Redis, 1-hr TTL) for most users | On-demand model inference | On-demand: stale by 0s but 10–50ms inference per request × 50K QPS = infeasible at scale |
| Cold-start | Popularity-based (trending top-50) + onboarding preferences quiz | No recs for new users | Zero recs = bad UX; trending gives good-enough recs until enough history accumulates |

### Numbers to Remember

- **2-stage pipeline:** candidate generation (top 500) → ranking → top 10 presented
- **1-hour TTL** on precomputed recommendations (hourly refresh for most users)
- **~10ms** Redis cache hit; ~50ms on-demand model inference; daily batch = hours
- **Cold-start threshold:** ~20 interactions → switch from popularity to personalized recs
- **Embedding dimension:** 128–256 floats per user/item vector (ALS/two-tower output)
- **10M items × 256 floats × 4 bytes = ~10 GB** item embedding matrix (fits in memory)

### Interview Talking Points

1. **"How does collaborative filtering work?"**
   → Find users with similar behavior patterns. If user A and B both watched movies X, Y, Z, and B also watched W → recommend W to A. Matrix Factorization (ALS) learns latent vectors for each user and item; dot product of vectors predicts rating/affinity.

2. **"Walk me through the 2-stage recommendation pipeline."**
   → Stage 1 (candidate generation): fast nearest-neighbor search using user embedding vs item embeddings (ANN: Approximate Nearest Neighbor in FAISS/ScaNN) → returns top-500 candidates in <10ms. Stage 2 (ranking): expensive model (deep neural net) scores each of 500 candidates using rich features (user history, context, item freshness) → returns top-10.

3. **"How do you handle new items (cold start for items)?"**
   → No interaction data yet. Use content-based features: genre, tags, description embeddings (BERT-encoded). Feed content features into two-tower model directly. Gradually blend in collaborative signal as interactions accumulate.

4. **"How do you incorporate real-time signals (just-watched movie)?"**
   → Flink real-time pipeline: on each watch event → update user's recent-items feature vector in Redis Feature Store. Next recommendation request uses both precomputed ALS vectors (1-hr old) AND fresh Redis signal. Session-based model (transformer) on recent N interactions for immediate freshness.

5. **"How do you A/B test recommendation models?"**
   → Split users into buckets (10% see model v2). Track metrics: CTR (click-through rate), watch time, return rate. Gradual rollout: 1% → 5% → 10% → 50% → 100%. Feature flags on recommendation service select which model version per user bucket.

### API Design

```
Fetch recommendations:
  GET /api/v1/users/{id}/recommendations
    ?context=homepage              (homepage | because_you_watched | trending | similar)
    &seed_item_id=item_xyz         (for "similar to X" context)
    &limit=20
    200: { "recommendations": [
           { "item_id": "item_xyz", "title": "...", "score": 0.94,
             "reason": "Because you watched Inception",
             "thumbnail": "https://cdn.../thumb.jpg",
             "metadata": { "genre": "sci-fi", "year": 2024 } }
           ], "model_version": "als_v3.2", "cache_age_sec": 234 }

Similar items:
  GET /api/v1/items/{id}/similar?limit=10
    200: { "items": [{...}] }

Trending (cold-start / anonymous):
  GET /api/v1/trending?category=action&region=US&limit=20
    200: { "items": [{...}], "computed_at": "2024-01-14T10:00:00Z" }

Record interaction (implicit feedback):
  POST /api/v1/events
    Body: { "user_id": "u_xyz", "item_id": "item_abc",
            "event_type": "watch_complete",    (watch_start|watch_complete|skip|like|dislike|click)
            "watch_pct": 100,
            "session_id": "sess_xyz",
            "timestamp": "2024-01-14T10:30:00Z" }
    202: (async; Kafka consumer processes)

Explicit feedback:
  POST /api/v1/users/{id}/ratings
    Body: { "item_id": "item_abc", "rating": 4 }  (1-5 stars)
  POST /api/v1/users/{id}/not_interested
    Body: { "item_id": "item_abc" }
```

### Failure Scenarios

```
Redis (Recommendation Cache) DOWN
  → Fallback: on-demand model inference (~50ms, 10× slower)
  → Further fallback: popularity-based recs from DB (always fresh, always available)
  → Redis Cluster RF=3; full outage extremely rare

Model Server DOWN
  → Cache fallback covers most traffic (1-hr TTL means most users served from cache)
  → Cold-start users: serve trending top-50 (from DB, no model needed)
  → K8s restarts model server pods; horizontal scaling (multiple replicas)

Batch Pipeline DELAYED (Spark job fails)
  → Stale recommendations (yesterday's model); acceptable for 24hrs
  → Alert SRE when model age > 36 hours
  → Real-time pipeline (Flink) still updates signals; online two-tower still fresh

Feature Store DOWN (Redis for user signals)
  → Recommendations use last-known features (stale by cache TTL)
  → Degrade to popularity-based for users with no cached features
  → Feature store rebuilt from Kafka replay on recovery
```

### Scaling Strategy

```
PHASE 1: 1M users, 100K items
  → Single ALS model (Python, implicit library), cron-scheduled daily
  → PostgreSQL stores user-item interactions; Redis caches top-20 recs per user
  → No real-time pipeline needed

PHASE 2: 10M users, 1M items
  → Spark ALS (distributed matrix factorization); Kafka event pipeline
  → Two-tower model for fast candidate retrieval (FAISS index on item embeddings)
  → Redis cluster: precomputed recs (TTL 1hr), feature store (user recent items)
  → A/B testing framework (user bucket → model version mapping)

PHASE 3: Netflix/Spotify scale (100M+ users, 10M+ items)
  → Thousands of Spark workers for daily retraining
  → Real-time Flink pipeline: session-based transformer model for immediate personalization
  → Candidate generation: ScaNN (Google's ANN) → 500 candidates in <5ms
  → Ranking: deep neural net with 100+ features; GPU inference servers
  → Personalized email/push recs: separate batch job + notification system
```

### Flow Summary

```
OFFLINE (daily):
  Kafka → Spark → ALS matrix factorization (100M users × 10M items)
  → User embedding vectors + item embedding vectors → S3 Model Store
  → Precompute: top-500 candidates per user → rank → store top-20 in Redis
  → Redis TTL = 1hr (refresh hourly via streaming update)

ONLINE (per request):
  GET /recommendations?user_id=u_xyz
  → Redis cache hit? → return immediately (P99 <10ms)
  → Cache miss: two-tower model (user embedding → ANN search → top-500 items)
              → Ranking model (500 → top-20 with contextual features)
              → Cache result in Redis (TTL 1hr)
              → Return to client

REAL-TIME SIGNAL UPDATE:
  User watches movie → POST /events
  → Kafka → Flink → Redis Feature Store: append item_id to recent_items[user_id]
  → Next recommendation request uses fresh recent_items context
```

---

## Deep Dives

### 1. Matrix Factorization (ALS)

```
User-Item matrix R:
         item1  item2  item3  item4
user1  [  5      ?      3      ?   ]
user2  [  ?      4      ?      1   ]
user3  [  2      ?      ?      5   ]

Factorize into:
  R ≈ U × V^T
  U: users × k (latent factors per user)   e.g., k=128
  V: items × k (latent factors per item)

  user1_vector = [0.2, -0.5, 0.8, ...]   (128 floats)
  item3_vector = [0.3, -0.4, 0.9, ...]   (128 floats)
  predicted_rating(user1, item3) = dot(user1_vector, item3_vector)

ALS (Alternating Least Squares): fix V, solve for U analytically; fix U, solve for V. Repeat until convergence. Parallelizable on Spark.
```

### 2. Approximate Nearest Neighbor (Candidate Generation)

```python
import faiss
import numpy as np

# Build index from item embeddings (10M items × 128 dims)
item_embeddings = np.load("item_embeddings.npy")  # shape: [10M, 128]
index = faiss.IndexFlatIP(128)   # Inner Product (cosine similarity if normalized)
index.add(item_embeddings)

# Query: find 500 nearest items to user embedding
user_vector = np.array([[0.2, -0.5, 0.8, ...]])  # shape: [1, 128]
scores, item_indices = index.search(user_vector, k=500)
# Returns 500 candidate item IDs in ~1-5ms
```
