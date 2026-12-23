---
id: staff-api-design-overview
title: Module 05 — API Design
slug: /senior-staff/api-design/overview
track: senior-staff
prerequisites: []
minutes: 3
tags: []
---

# Module 05 — API Design

## API Design is Product Design

Your API's users are developers. Their experience — how quickly they understand it, how hard it is to misuse — determines adoption.

**Principle of least surprise:** an API should behave the way the caller expects based on the name alone.

## REST Design Principles

**Resources, not actions:**
```
# Wrong — RPC-style
POST /createOrder
POST /cancelOrder

# Right — resource-oriented
POST /orders          → creates order
DELETE /orders/{id}   → cancels order
```

**Status codes — use them correctly:**
- `200 OK` — success with body
- `201 Created` — resource created, include `Location` header
- `204 No Content` — success with no body (delete, update with no response)
- `400 Bad Request` — client error, invalid input
- `401 Unauthorized` — not authenticated
- `403 Forbidden` — authenticated but not authorized
- `404 Not Found` — resource doesn't exist
- `409 Conflict` — state conflict (duplicate, optimistic lock failure)
- `422 Unprocessable Entity` — valid format but semantic validation failed
- `429 Too Many Requests` — rate limited
- `500 Internal Server Error` — your bug, not theirs

**Pagination:** prefer cursor-based over offset-based  
```json
{
  "data": [...],
  "pagination": {
    "next_cursor": "eyJpZCI6MTAwfQ==",
    "has_more": true
  }
}
```

## Versioning

**When to version:** breaking changes only
- Removing a field or endpoint
- Changing a field type
- Changing required/optional status

**Non-breaking (don't need new version):**
- Adding new optional fields
- Adding new endpoints
- Adding new enum values (if consumers handle unknown values)

**Versioning strategy:** URL path (`/v1/`, `/v2/`) is simplest and most visible. Use it.

## Idempotency

**Idempotent:** calling N times has same effect as calling once.

For non-idempotent operations (payments, order creation), require an idempotency key:
```
POST /charges
Idempotency-Key: a1b2c3d4-unique-per-operation
```

Server stores the key and response. Duplicate requests return the cached response.

**Always idempotent:** GET, PUT, DELETE  
**Not naturally idempotent:** POST, PATCH

## Error Responses

Good errors tell the caller what went wrong and how to fix it:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "message": "must be a valid email address"
      }
    ],
    "request_id": "req_abc123"
  }
}
```

Include: machine-readable error code, human-readable message, field-level details if applicable, request ID for support.

## API Evolution

**Additive changes are safe.** Non-additive changes break clients.

Before removing anything:
1. Deprecate: add `Deprecation` header or `deprecated: true` to docs
2. Wait: give clients a migration window (3-6 months minimum)
3. Communicate: deprecation notices in changelog, email to API users
4. Remove: only after traffic drops to near zero

**Hypermedia (HATEOAS):** include links to related resources in responses. Loosely coupled — clients discover actions instead of hardcoding them. Rarely implemented in practice but worth knowing.

## Developer Experience

A great API has:
- Consistent naming conventions throughout
- Predictable behavior — similar operations work similarly
- Good error messages — developers know what they did wrong
- Working examples in the docs — not pseudocode
- A sandbox / test environment that works exactly like production
