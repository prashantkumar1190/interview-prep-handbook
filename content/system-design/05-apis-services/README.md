---
id: sd-apis-services-overview
title: Module 05 — APIs & Services
slug: /system-design/apis-services/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 05 — APIs & Services

## REST

**Principles:** stateless, resource-based URLs, standard HTTP verbs  
**Best practices:**
- Nouns in URLs, not verbs: `/orders/123` not `/getOrder?id=123`
- Use HTTP status codes correctly: 200/201/204/400/401/403/404/409/422/500
- Versioning: `/v1/orders` or `Accept: application/vnd.api.v1+json`
- Pagination: cursor-based (stable, works for real-time data) > offset-based (can skip/duplicate on insert)

## GraphQL

**When it wins:**
- Multiple clients with different data needs (mobile vs web vs partner API)
- Avoid over-fetching and under-fetching
- Rapid product iteration — frontend can evolve queries without backend changes

**Tradeoffs:**
- N+1 query problem (use DataLoader/batching)
- Harder to cache than REST (each query is different)
- Schema complexity grows fast
- Overkill for simple, stable APIs

## gRPC

**When it wins:**
- Internal service-to-service communication
- High throughput, low latency needed
- Strongly typed contracts via protobuf
- Streaming (server-side, client-side, bidirectional)

**Tradeoffs:**
- Not human-readable (binary protocol)
- Poor browser support without gRPC-Web
- Protobuf schema changes need careful versioning

## API Versioning

| Strategy | How | Tradeoff |
|----------|-----|----------|
| URL path | `/v1/`, `/v2/` | Visible, easy to route, pollutes URLs |
| Header | `Accept-Version: 2` | Clean URLs, harder to test in browser |
| Query param | `?version=2` | Easy, but query params feel wrong for versioning |

Rule: version when you make **breaking changes**. Non-breaking additions don't need a new version.

## Rate Limiting

**Algorithms:**
- Token bucket: refills at fixed rate, allows bursts up to bucket size
- Leaky bucket: processes at fixed rate, smooths bursts
- Fixed window counter: simple, but burst at window boundary
- Sliding window log: accurate, memory-intensive
- Sliding window counter: approximation of sliding log, memory-efficient

**Where to implement:** API gateway (globally) + per-service (defense in depth)

**Headers to return:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`

## Service Communication Patterns

**Synchronous (HTTP/gRPC):** caller waits — simple but coupling, cascading failures  
**Asynchronous (messaging):** caller fires and forgets — decoupled but harder to debug

**Circuit breaker:** stop calling a failing service, fail fast, retry after timeout  
**Bulkhead:** isolate failures — dedicate thread pools per downstream dependency  
**Retry with exponential backoff + jitter:** avoid synchronized retry storms
