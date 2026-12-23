---
id: staff-api-design
title: API Design
slug: /senior-staff/api-design
track: senior-staff
prerequisites: []
minutes: 6
tags: []
---

# API Design

## API Design is Product Design

Your API's users are developers. Their experience — how quickly they understand it, how hard it is to misuse — determines adoption.

**Principle of least surprise:** an API should behave the way the caller expects based on the name alone.

---

## REST Design Principles

### Resources, Not Actions

```
# WRONG — RPC-style (verbs in URL)
POST /createOrder
POST /cancelOrder
GET  /getOrderById?id=123

# RIGHT — resource-oriented (nouns, HTTP verbs as actions)
POST /orders          → create order
GET  /orders/123      → get order
PUT  /orders/123      → replace order
PATCH /orders/123     → partial update
DELETE /orders/123    → cancel/delete order
```

### URL Conventions

```
# Collections and items
GET /suppliers              → list all suppliers
GET /suppliers/456          → get supplier 456
GET /suppliers/456/invoices → list invoices for supplier 456

# Actions that don't fit CRUD
POST /orders/123/cancel     → trigger state transition
POST /suppliers/456/suspend → trigger action
POST /users/789/resend-verification → trigger background job

# Filtering/sorting/pagination
GET /orders?status=pending&supplier_id=456&sort=-created_at&limit=20&cursor=abc123
```

### Consistency

Pick a convention and stick to it everywhere:
- `snake_case` or `camelCase` for JSON fields (pick one)
- `kebab-case` for URL paths
- Consistent date format: ISO 8601 (`2024-01-15T10:30:00Z`)
- Consistent error format (see below)

---

## Response Shapes

### Success Responses

```json
// Single resource
GET /orders/123
{
  "id": "ord_abc123",
  "status": "pending",
  "amount": 1500.00,
  "currency": "USD",
  "created_at": "2024-01-15T10:30:00Z",
  "supplier": {
    "id": "sup_xyz789",
    "name": "Acme Corp"
  }
}

// Collection with pagination
GET /orders?cursor=abc
{
  "data": [
    {"id": "ord_abc123", ...},
    {"id": "ord_def456", ...}
  ],
  "meta": {
    "total": 1842,
    "count": 20,
    "next_cursor": "xyz789",
    "has_more": true
  }
}
```

### Error Responses

```json
// Consistent error shape — always
HTTP 422 Unprocessable Entity
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [
      {
        "field": "amount",
        "message": "Must be greater than 0",
        "value": -50
      },
      {
        "field": "currency",
        "message": "Must be a valid ISO 4217 currency code",
        "value": "FAKE"
      }
    ],
    "request_id": "req_abc123",
    "docs_url": "https://docs.api.com/errors/VALIDATION_FAILED"
  }
}
```

**Error design principles:**
- Machine-readable `code` for programmatic handling
- Human-readable `message` for developers
- `request_id` for support tracing
- `docs_url` to help developers self-serve
- Field-level errors for validation failures

---

## Versioning

```
# URI versioning — most common
GET /v1/orders
GET /v2/orders   # breaking change → new version

# Header versioning — cleaner URLs
GET /orders
Accept-Version: 2024-01-15

# Header versioning (GitHub style)
Accept: application/vnd.api.v2+json
```

**Breaking changes require a new version:**
- Removing fields
- Changing field types or names
- Changing semantics of existing fields
- Removing endpoints

**Non-breaking (can add without new version):**
- Adding new optional fields
- Adding new endpoints
- Adding new optional query parameters

**Deprecation policy:** announce → give 6-12 months → sunset.

---

## Pagination

```java
// OFFSET-BASED: simple but inconsistent during mutations
// GET /orders?offset=20&limit=10
// Problem: if someone inserts a row during pagination, page 2 duplicates or skips rows

// CURSOR-BASED: consistent, recommended for production
// GET /orders?cursor=eyJpZCI6MTIzfQ==&limit=10

record PageResult(List<Order> rows, String nextCursor) {}

PageResult paginateOrders(String cursor, int limit) {
    // Decode cursor to get last_id
    Long lastId = (cursor != null) ? decodeCursor(cursor) : null;

    String query = """
        SELECT * FROM orders
        WHERE (? IS NULL OR id > ?)
        ORDER BY id ASC
        LIMIT ?
        """;
    List<Order> rows = db.query(query, lastId, lastId, limit + 1); // fetch +1 to detect has_more

    boolean hasMore = rows.size() > limit;
    if (hasMore) rows = rows.subList(0, limit);

    String nextCursor = hasMore ? encodeCursor(rows.get(rows.size() - 1).id()) : null;
    return new PageResult(rows, nextCursor);
}
```

---

## Rate Limiting Response

```
HTTP 429 Too Many Requests
Retry-After: 30
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1705316400

{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Try again in 30 seconds.",
    "retry_after": 30
  }
}
```

---

## Idempotency

For non-idempotent operations (payment, charge, send email), support idempotency keys:

```java
// POST /orders
@PostMapping("/orders")
ResponseEntity<OrderResponse> createOrder(
        @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
        @RequestBody CreateOrderRequest body) throws Exception {

    if (idempotencyKey != null) {
        // Check if this key was already used
        String cached = jedis.get("idempotency:" + idempotencyKey);
        if (cached != null) {
            return ResponseEntity.ok(objectMapper.readValue(cached, OrderResponse.class)); // return same response
        }
    }

    // Create order
    Order order = createOrderInDb(body);
    OrderResponse response = toResponse(order);

    if (idempotencyKey != null) {
        // Cache for 24 hours
        jedis.setex("idempotency:" + idempotencyKey, 86400, objectMapper.writeValueAsString(response));
    }

    return ResponseEntity.status(201).body(response);
}
```

---

## Webhooks

Outbound callbacks for async events:

```java
void sendWebhook(String endpointUrl, String eventType, Object payload) throws Exception {
    String secret = getWebhookSecret(endpointUrl);

    String body = objectMapper.writeValueAsString(Map.of(
        "event", eventType,
        "data", payload,
        "timestamp", Instant.now().toString(),
        "id", UUID.randomUUID().toString()
    ));

    // HMAC signature for verification
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    String signature = HexFormat.of().formatHex(
        mac.doFinal(body.getBytes(StandardCharsets.UTF_8))
    );

    HttpResponse<String> response = HttpClient.newHttpClient().send(
        HttpRequest.newBuilder()
            .uri(URI.create(endpointUrl))
            .timeout(Duration.ofSeconds(5))
            .header("Content-Type", "application/json")
            .header("X-Webhook-Signature", "sha256=" + signature)
            .header("X-Webhook-Timestamp", String.valueOf(Instant.now().getEpochSecond()))
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build(),
        HttpResponse.BodyHandlers.ofString()
    );

    int status = response.statusCode();
    if (status != 200 && status != 201 && status != 202) {
        throw new WebhookDeliveryException("Webhook failed: " + status);
    }
}

// Recipient verifies signature
boolean verifyWebhook(String payloadBody, String signatureHeader, String secret) throws Exception {
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    String expected = "sha256=" + HexFormat.of().formatHex(
        mac.doFinal(payloadBody.getBytes(StandardCharsets.UTF_8))
    );
    return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                                  signatureHeader.getBytes(StandardCharsets.UTF_8));
}
```

**Webhook reliability:**
- Retry with exponential backoff on failure (3-5 retries over 1-24 hours)
- DLQ for permanently failing endpoints
- Include `X-Webhook-Timestamp` to prevent replay attacks
- Signed payloads for authenticity

---

## OpenAPI (Documentation as Code)

```yaml
openapi: "3.0.0"
info:
  title: Orders API
  version: "1.0.0"
paths:
  /orders:
    get:
      summary: List orders
      parameters:
        - name: status
          in: query
          schema:
            type: string
            enum: [pending, approved, rejected]
        - name: limit
          in: query
          schema:
            type: integer
            default: 20
            maximum: 100
      responses:
        "200":
          description: Success
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/OrderList"
```

**Benefits:** auto-generate client SDKs, interactive documentation (Swagger UI), contract testing.

---

## API Design Checklist

Before shipping a new API:

- [ ] RESTful resource naming (nouns, not verbs)
- [ ] Consistent response shape (success + error)
- [ ] All errors have machine-readable `code`
- [ ] Pagination on all list endpoints
- [ ] Rate limiting with `Retry-After` header
- [ ] Idempotency for non-idempotent operations
- [ ] Authentication on all endpoints (not just sensitive ones)
- [ ] Input validation with descriptive error messages
- [ ] Request IDs for tracing
- [ ] OpenAPI/Swagger documentation
- [ ] Versioning strategy defined
