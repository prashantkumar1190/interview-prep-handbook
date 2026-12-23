---
id: sd-case-studies-ecommerce-amazon
title: E-commerce Platform (Amazon / Shopify)
slug: /system-design/case-studies/ecommerce-amazon
track: system-design
prerequisites: []
minutes: 8
tags: []
---

# E-commerce Platform (Amazon / Shopify)

## Requirements

**Functional:**
- Browse and search product catalog (100M+ SKUs)
- Add to cart / save for later
- Checkout (order placement + payment)
- Inventory management (track stock, reserve on order)
- Order tracking (fulfillment pipeline)
- Product reviews and ratings

**Non-functional:**
- P99 product search < 100ms
- Checkout consistency: never oversell inventory
- 99.99% availability for browse; 99.999% for checkout
- 1M+ concurrent users during Prime Day / Black Friday (10× normal)
- Eventual consistency OK for cart; strong consistency required for inventory

## Scale Estimation

| Metric | Value |
|---|---|
| Total SKUs | 100M (Amazon: 350M+) |
| Daily active users | 50M |
| Peak concurrent users | 1M+ (Black Friday) |
| Orders/day | 10M (Amazon: ~25M) |
| Peak checkout TPS | 5K/sec |
| Product page views/day | 500M |

## Architecture Diagram

```mermaid
flowchart TD
    C["<b>Clients</b><br/><small>Web browser + mobile app<br/>Product browsing, search, checkout<br/>Receives CDN-cached assets for browse<br/>Direct API calls for cart + order</small>"]
    CDN["CDN + API Gateway\nstatic assets, auth, rate limiting"]
    PC["Product Catalog Service\nsearch + detail pages"]
    OS["Order Service\ncart → checkout → track"]
    ES["Elasticsearch\nproduct search + faceted filter"]
    PG["PostgreSQL (orders)\n+ Inventory Service"]
    PR["Product DB (Postgres)\n+ Redis product cache"]
    RC["Redis\ncart + inventory reserve cache"]
    KF["Kafka\nfulfillment, notifications, analytics"]

    C --> CDN
    CDN --> PC
    CDN --> OS
    PC --> ES
    OS --> PG
    ES --> PR
    PG --> RC
    RC --> KF

    style C fill:#4A90D9,color:#fff
    style CDN fill:#9B59B6,color:#fff
    style PC fill:#4A90D9,color:#fff
    style OS fill:#4A90D9,color:#fff
    style ES fill:#27AE60,color:#fff
    style PG fill:#27AE60,color:#fff
    style PR fill:#F39C12,color:#fff
    style RC fill:#F39C12,color:#fff
    style KF fill:#E74C3C,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Inventory reservation | Two-phase: soft-reserve on add-to-cart (Redis), hard-commit on purchase (DB) | Only hard-commit at purchase | Soft-reserve: prevents oversell race during checkout; Redis: fast, TTL auto-releases abandoned carts |
| Cart storage | Redis (user_id → cart items) | PostgreSQL | Redis: sub-ms reads, TTL-based expiry, session-like lifecycle; PG: overkill for volatile cart data |
| Product search | Elasticsearch (full-text + faceted filters) | PostgreSQL full-text | ES: purpose-built for search; PG full-text doesn't support faceted counts (category: Electronics 1200) efficiently |
| Order consistency | ACID PostgreSQL transactions | Saga pattern (distributed) | For simple checkout (single DB), ACID simpler; Saga needed only if payment + inventory span multiple services with no shared DB |
| Oversell prevention | DB atomic decrement: `UPDATE inventory SET qty = qty - 1 WHERE qty > 0` | Application-level check then update | Application-level has TOCTOU race; atomic UPDATE handles concurrency correctly |

### Numbers to Remember

- **100M SKUs** in Elasticsearch; 100M product rows in PostgreSQL
- **Cart TTL:** 30 days in Redis (abandon cleanup)
- **Inventory soft-reserve TTL:** 15 minutes (checkout window)
- **5K TPS** peak checkout → PostgreSQL with PgBouncer handles this (row-level locking per SKU)
- **P99 product page:** <100ms (Elasticsearch + Redis product detail cache)
- **10M orders/day** = ~115 orders/sec average; 5K/sec peak = ~43× average (Black Friday effect)

### Interview Talking Points

1. **"How do you prevent overselling?"**
   → Atomic DB update: `UPDATE inventory SET qty = qty - N WHERE product_id = ? AND qty >= N`. Returns rowsAffected: if 0 → out of stock → 409. Redis soft-reserve reduces DB contention: only one user per SKU reaches the final DB decrement.

2. **"How does the cart-to-checkout flow work?"**
   → Cart in Redis (fast, ephemeral). Checkout: (1) for each item, Redis `DECR inventory_reserve:{sku_id}` → soft-reserve for 15 min. (2) Payment via Stripe. (3) On payment success → DB `UPDATE inventory` (hard-commit). (4) If payment fails → Redis `INCR` (release reserve).

3. **"How do you handle Black Friday 10× traffic?"**
   → Pre-scale: Elasticsearch nodes + Redis cluster + API Gateway capacity a week before. Queue: checkout requests → SQS FIFO queue → throttled processing (rate-match DB capacity). Virtual queue / waiting room if >5K TPS. CDN: 95%+ of product page traffic served from edge cache.

4. **"How does faceted search work (category: Electronics → sub-categories with counts)?"**
   → Elasticsearch `aggs` (aggregations): alongside search results, compute term counts per facet field. `terms: { field: "category", size: 20 }` → returns `[{key: "Electronics", doc_count: 1200}, ...]`. Counts update in near-real-time as inventory changes.

5. **"How do you handle a flash sale (1 item, 1M users)?"**
   → Redis `INCR sold_count:{flash_sale_id}` with Lua script. Atomic: first N callers (N = inventory) get `sold_count <= N` → proceed; rest → 410 Gone. Product page: CDN-cached "SOLD OUT" response after inventory = 0 (cache tag invalidation). Waiting room for pre-registration.

### API Design

```
Product catalog:
  GET /api/v1/products/search
    ?q=laptop&category=Electronics&brand=Apple
    &min_price=500&max_price=2000
    &sort=relevance|price_asc|rating
    &page=1&limit=24
    200: { "products": [{...}], "total": 1234,
           "facets": {
             "brand": [{"Apple": 234}, {"Dell": 189}],
             "price_range": [{"<$500": 23}, {"$500-$1000": 189}]
           } }

  GET /api/v1/products/{id}
    200: { "product_id": "p_xyz", "title": "MacBook Pro 16\"",
           "price": 2499, "in_stock": true, "qty_available": 42,
           "images": [...], "rating": 4.7, "review_count": 2341,
           "seller": {...}, "shipping_options": [...] }

Cart:
  GET  /api/v1/cart                (get current cart)
  POST /api/v1/cart/items          (add item)
    Body: { "product_id": "p_xyz", "qty": 1 }
    200: { "cart": { "items": [...], "subtotal": 2499 } }
    409: { "error": "INSUFFICIENT_STOCK", "available": 0 }
  PATCH /api/v1/cart/items/{id}    (update qty)
  DELETE /api/v1/cart/items/{id}   (remove item)

Checkout:
  POST /api/v1/orders
    Body: { "cart_id": "cart_xyz",
            "shipping_address": {...},
            "payment_method_id": "pm_stripe_abc",
            "idempotency_key": "ord_client_abc" }
    201: { "order_id": "ord_xyz", "total": 2499,
           "estimated_delivery": "2024-01-17", "status": "confirmed" }
    409: { "error": "ITEM_OUT_OF_STOCK", "product_id": "p_xyz" }

Order tracking:
  GET /api/v1/orders/{id}
    200: { "order_id": "ord_xyz", "status": "shipped",
           "tracking_number": "1Z999AA1...",
           "events": [
             { "timestamp": "...", "status": "order_placed" },
             { "timestamp": "...", "status": "shipped" }
           ] }

Reviews:
  POST /api/v1/products/{id}/reviews
    Body: { "rating": 5, "title": "Best laptop ever", "body": "..." }
  GET  /api/v1/products/{id}/reviews?sort=helpful&limit=10
```

### Failure Scenarios

```
Elasticsearch DOWN
  → Product search fails; show "search temporarily unavailable"
  → Product detail pages: fall back to PostgreSQL (slower ~50ms vs <10ms)
  → Browse by category: cached category pages at CDN still work
  → ES cluster (5 shards × 2 replicas): single node failure = no impact

Inventory Redis (Soft Reserve) DOWN
  → Skip soft-reserve; go directly to PostgreSQL atomic UPDATE
  → Slower (~10ms vs ~1ms) but correct; risk: higher contention on DB
  → Redis Cluster RF=3; full outage extremely rare

PostgreSQL DOWN (inventory hard-commit)
  → Checkout fails (503); orders cannot be placed
  → Cart data safe in Redis; users can retry after recovery
  → Patroni auto-failover ~30s; Kafka events queued for replay

Payment Service (Stripe) DOWN
  → Soft-reserve held in Redis; TTL not yet expired
  → Return 503; allow retry within 15-min window
  → Stripe SLA 99.99%; true outage rare

Flash Sale Oversell
  → Redis Lua: `if qty > 0 then qty - 1 else "sold_out" end` (atomic)
  → CDN invalidation: on qty=0 → push "SOLD OUT" to CDN edge
  → DB backstop: `UPDATE inventory SET qty = qty - 1 WHERE qty >= 1`
```

### Scaling Strategy

```
PHASE 1: 1M products, 10K DAU
  → PostgreSQL + Elasticsearch (single node), Redis single instance
  → No queue needed; synchronous checkout

PHASE 2: 10M products, 1M DAU, 500 TPS checkout
  → Elasticsearch cluster (5 shards × 2 replicas)
  → Redis Cluster for cart + inventory cache
  → PgBouncer connection pooling (checkout burst management)
  → CDN: product images + detail page cache (1-hr TTL, invalidate on price/stock change)

PHASE 3: Black Friday / Amazon scale (100M+ products, 1M+ concurrent)
  → Elasticsearch: 50+ shards, region-specific clusters
  → Checkout queue: SQS FIFO → throttle to DB capacity (rate-match to prevent overload)
  → Virtual queue / waiting room for extreme demand (Prime Day)
  → Eventual consistency for cart (CRDTs for concurrent cart edits from multiple devices)
  → Microservices: Product, Inventory, Cart, Order, Payment as independent services
  → Event sourcing for order state machine (order-events Kafka topic = audit trail)
```

### Flow Summary

```
SEARCH:
  User: "laptop under $1000" → GET /products/search?q=laptop&max_price=1000
  → API Gateway → Product Service
  → Elasticsearch: multi_match query + price range filter + aggregations
  → Return top-24 results + facet counts

CHECKOUT:
  User clicks "Buy Now"
  → POST /orders { cart_id, payment_method, idempotency_key }
  → For each cart item:
      Redis DECR inventory_reserve:{sku_id} (soft-reserve 15 min TTL)
      If Redis qty < 0: INCR back + return 409
  → Stripe.charge(amount, payment_method_id)
  → Stripe success → PostgreSQL transaction:
      UPDATE inventory SET qty = qty - N WHERE qty >= N
      INSERT INTO orders (status='confirmed')
      INSERT INTO order_items
  → Redis: DEL soft-reserve keys
  → Kafka: "order.confirmed" → fulfillment, email, analytics
  → Return order_id + confirmation to user
```

---

## Deep Dives

### 1. Inventory Reservation — Preventing Oversell

```python
def checkout(user_id: str, cart_items: list, payment_method: str) -> Order:
    with redis_pipeline() as pipe:
        for item in cart_items:
            # Atomic soft-reserve: fail if stock insufficient
            result = pipe.eval("""
                local qty = redis.call('GET', KEYS[1])
                if qty and tonumber(qty) >= tonumber(ARGV[1]) then
                    redis.call('DECRBY', KEYS[1], ARGV[1])
                    redis.call('EXPIRE', KEYS[1], 900)  -- 15 min TTL
                    return 1
                else
                    return 0
                end
            """, 1, f"inventory:{item.sku_id}", item.qty)
            if result == 0:
                rollback_reserves(pipe, cart_items_reserved_so_far)
                raise OutOfStockError(item.sku_id)

    # Hard commit after payment
    psp_result = stripe.charge(cart.total, payment_method)
    if psp_result.succeeded:
        with db.transaction():
            for item in cart_items:
                rows = db.execute(
                    "UPDATE inventory SET qty = qty - %s WHERE sku_id = %s AND qty >= %s",
                    item.qty, item.sku_id, item.qty
                )
                if rows == 0:
                    raise OutOfStockError(item.sku_id)  # rare race
            order = db.insert("INSERT INTO orders ...")
        clear_soft_reserves(cart_items)
        return order
    else:
        rollback_reserves(cart_items)
        raise PaymentFailedError()
```
