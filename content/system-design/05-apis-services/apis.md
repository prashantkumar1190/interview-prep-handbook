---
id: sd-apis-services-apis
title: APIs & Services
slug: /system-design/apis-services/apis
track: system-design
prerequisites: []
minutes: 7
tags: []
---

# APIs & Services

## REST

**Representational State Transfer** — architectural style using HTTP semantics.

### Core Constraints

1. **Stateless:** no session state on server; client sends everything needed per request
2. **Uniform interface:** consistent resource naming, standard methods
3. **Resource-based:** URLs identify resources, not actions

### HTTP Methods & Semantics

| Method | Idempotent | Safe | Use |
|--------|-----------|------|-----|
| GET | Yes | Yes | Read resource |
| POST | No | No | Create resource |
| PUT | Yes | No | Full replacement |
| PATCH | No | No | Partial update |
| DELETE | Yes | No | Delete resource |

**Idempotent:** calling N times has same effect as calling once.
**Safe:** does not modify state.

### URL Design

```
/users                   # collection
/users/123               # single resource
/users/123/orders        # nested resource
/users/123/orders/456    # specific nested resource

# Actions that don't fit CRUD:
POST /orders/456/cancel   # trigger state transition
POST /users/123/activate  # trigger action
```

### HTTP Status Codes

| Range | Meaning |
|-------|---------|
| 2xx | Success |
| 200 OK | Standard success |
| 201 Created | Resource created (include Location header) |
| 204 No Content | Success, no body (DELETE) |
| 3xx | Redirect |
| 4xx | Client error |
| 400 Bad Request | Malformed request |
| 401 Unauthorized | Not authenticated |
| 403 Forbidden | Authenticated but not allowed |
| 404 Not Found | Resource doesn't exist |
| 409 Conflict | State conflict (duplicate, stale update) |
| 422 Unprocessable | Validation error |
| 429 Too Many Requests | Rate limited |
| 5xx | Server error |
| 500 Internal Error | Catch-all server error |
| 503 Service Unavailable | Downstream dependency down |

### Pagination

```
# Offset-based (simple, but inconsistent during mutations)
GET /users?offset=0&limit=20
GET /users?page=2&per_page=20

# Cursor-based (consistent, better for large datasets)
GET /users?cursor=eyJpZCI6MTAwfQ==&limit=20
Response: { "data": [...], "next_cursor": "eyJpZCI6MTIwfQ==" }
```

### Versioning

```
# URI versioning (most common, explicit)
GET /v1/users
GET /v2/users

# Header versioning (cleaner URLs, harder to test)
GET /users
Accept: application/vnd.api.v2+json
```

---

## GraphQL

Client specifies exactly what data it needs. Server sends exactly that.

```graphql
# Client asks for only the fields it needs
query {
  user(id: "123") {
    name
    email
    orders(last: 5) {
      id
      amount
      status
    }
  }
}
```

**When GraphQL wins:**
- Multiple clients with different data needs (mobile vs desktop)
- Avoiding over-fetching (REST returns whole user, GraphQL returns just name + email)
- Avoiding under-fetching (REST requires 3 calls, GraphQL does 1)
- Rapidly evolving APIs (add fields without breaking existing clients)

**GraphQL downsides:**
- Complex queries can be expensive → needs query depth/cost limiting
- Caching harder (all requests POST to `/graphql`)
- N+1 problem: fetching users → fetching orders for each user separately
  - Solution: **DataLoader** (batches + caches per request)

```java
// DataLoader pattern — batches DB lookups per request
// Java: use java-dataloader library or implement with CompletableFuture
BatchLoader<String, List<Order>> batchLoader = userIds ->
    CompletableFuture.supplyAsync(() -> {
        Map<String, List<Order>> ordersByUser = db.fetchOrdersForUsers(userIds);
        return userIds.stream()
            .map(uid -> ordersByUser.getOrDefault(uid, Collections.emptyList()))
            .collect(Collectors.toList());
    });
```

---

## gRPC

Google's RPC framework using **Protocol Buffers** (protobuf) over HTTP/2.

```protobuf
// Define service in .proto file
service UserService {
  rpc GetUser (GetUserRequest) returns (UserResponse);
  rpc StreamUsers (StreamRequest) returns (stream UserResponse);
}

message GetUserRequest {
  string user_id = 1;
}
```

**When gRPC wins:**
- Microservice-to-microservice (internal APIs)
- Need streaming (server streaming, client streaming, bidirectional)
- Strict API contracts across teams/languages
- Low latency + high throughput (binary encoding, HTTP/2 multiplexing)

**gRPC downsides:**
- Not human-readable (binary protocol)
- Browser support requires grpc-web proxy
- More tooling setup than REST

---

## Reverse Proxy

A server that **sits in front of backend servers** and forwards client requests to them on their behalf.

```mermaid
flowchart LR
    C["Client"]:::client
    RP["Reverse Proxy<br/>Nginx / HAProxy<br/><br/>SSL terminate<br/>Load balance<br/>Cache static<br/>Compress"]:::proxy
    SA["Server A<br/>HTTP"]:::server
    SB["Server B<br/>HTTP"]:::server
    SC["Server C<br/>HTTP"]:::server

    C -->|HTTPS| RP
    RP -->|HTTP| SA
    RP -->|HTTP| SB
    RP -->|HTTP| SC

    classDef client fill:#dbeafe,stroke:#3b82f6
    classDef proxy fill:#e0e7ff,stroke:#6366f1
    classDef server fill:#dcfce7,stroke:#22c55e
```

**What it does:**
- **SSL/TLS termination** — handles HTTPS; backend servers only need plain HTTP (simpler certs)
- **Load balancing** — distributes requests across backend pool (round-robin, least connections, IP hash)
- **Static content caching** — serves CSS/JS/images from cache; never hits backend
- **Compression** — gzip/brotli responses before sending to client
- **Hide internal topology** — clients never know real server IPs (security)
- **DDoS protection** — absorbs traffic spikes; connection rate limits before reaching app

**Reverse Proxy vs Load Balancer:**

| | Reverse Proxy | Load Balancer |
|---|---|---|
| Primary job | Protocol translation + cross-cutting concerns | Traffic distribution |
| Layer | L7 (HTTP-aware) | L4 (TCP) or L7 |
| SSL termination | Yes | Optional (depends) |
| Content caching | Yes | No |
| Example tools | Nginx, HAProxy, Caddy | AWS ALB, HAProxy, F5 |

> In practice these overlap — Nginx is both. The distinction is conceptual: proxy = transform/cache/protect; load balancer = distribute.

**Reverse Proxy vs API Gateway:**

| | Reverse Proxy | API Gateway |
|---|---|---|
| Auth | No (or basic) | Full JWT/OAuth validation |
| Rate limiting | Basic (IP-level) | Per user/plan/endpoint |
| Routing logic | URL prefix rules | Complex routing (by header, body, tenant) |
| Transform | Basic headers | Full request/response transformation |
| Use when | Infra layer (ops-managed) | Business logic entry point (developer-managed) |

**Common choice:** Nginx as reverse proxy at the edge + API Gateway (Kong/AWS) one layer behind for auth + rate limiting.

---

## API Gateway

Sits in front of all services; provides cross-cutting concerns:

```mermaid
flowchart LR
    C["Client"]:::client
    GW["API Gateway<br/><br/>Auth and JWT<br/>Rate limiting<br/>Routing<br/>Request transforms"]:::gateway
    SA["Service A"]:::service
    SB["Service B"]:::service
    SC["Service C"]:::service

    C -->|request| GW
    GW --> SA
    GW --> SB
    GW --> SC

    classDef client fill:#dbeafe,stroke:#3b82f6
    classDef gateway fill:#e0e7ff,stroke:#6366f1
    classDef service fill:#f3e8ff,stroke:#9333ea
```

**Responsibilities:**
- Authentication & authorization (validate JWT, check permissions)
- Rate limiting per client/plan
- Request routing
- SSL termination
- Request/response transformation
- Logging & monitoring
- Load balancing

**Common choices:** Kong, AWS API Gateway, Nginx, Traefik

---

## Rate Limiting Algorithms

### Token Bucket

```java
class TokenBucket {
    private double tokens;
    private final double rate;       // tokens/second refill rate
    private final double capacity;
    private long lastRefillMs;

    TokenBucket(double rate, double capacity) {
        this.rate = rate;
        this.capacity = capacity;
        this.tokens = capacity;
        this.lastRefillMs = System.currentTimeMillis();
    }

    synchronized boolean consume(int count) {
        long now = System.currentTimeMillis();
        double elapsed = (now - lastRefillMs) / 1000.0;
        this.tokens = Math.min(capacity, this.tokens + elapsed * rate);
        this.lastRefillMs = now;
        if (this.tokens >= count) {
            this.tokens -= count;
            return true;
        }
        return false;
    }
}
```

**Allows bursts** up to bucket size. Good for most APIs.

### Sliding Window (Redis)

```java
boolean isAllowed(Jedis jedis, String userId, int windowSeconds, int maxRequests) {
    String key = "rate:" + userId;
    long now = System.currentTimeMillis();
    long windowStart = now - windowSeconds * 1000L;

    Pipeline pipe = jedis.pipelined();
    pipe.zremrangeByScore(key, 0, windowStart);          // remove old entries
    pipe.zadd(key, now, String.valueOf(now));             // add current request
    Response<Long> countResponse = pipe.zcard(key);
    pipe.expire(key, windowSeconds);
    pipe.sync();

    return countResponse.get() <= maxRequests;
}
```

### Fixed Window

Simple counter per time window (e.g., 100 req/minute):
- **Problem:** burst at window boundary — 100 req at 11:59:59, 100 req at 12:00:00 = 200 req in 2 seconds
- Use sliding window to avoid this

---

## Idempotency Keys

For non-idempotent operations (payment, charge), clients send an idempotency key:

```
POST /payments
Idempotency-Key: uuid-abc-123

{ "amount": 100, "currency": "USD" }
```

Server stores key → result mapping. If same key arrives again, return stored result without re-executing.
