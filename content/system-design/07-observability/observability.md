---
id: sd-observability
title: Observability
slug: /system-design/observability
track: system-design
prerequisites: []
minutes: 5
tags: []
---

# Observability

## The Three Pillars

| Pillar | What it answers | Examples |
|--------|----------------|---------|
| **Metrics** | Is something wrong right now? | p99 latency, error rate, CPU, QPS |
| **Logs** | What happened? | Request logs, error messages, audit trail |
| **Traces** | Why is it slow? | Distributed request flow, per-service timing |

Each pillar answers a different question. You need all three.

---

## Metrics

### Key Metrics to Track (RED Method)

For every service:
- **R**ate — requests per second
- **E**rrors — error rate (errors/total)
- **D**uration — latency distribution (p50, p99, p999)

```java
// Micrometer + Prometheus metrics in Java (Spring Boot)
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.MeterRegistry;

@Component
class RequestMetrics {
    private final Counter requestCount;
    private final Timer requestLatency;

    RequestMetrics(MeterRegistry registry) {
        this.requestCount = Counter.builder("http_requests_total")
            .description("Total requests")
            .tags("method", "GET", "endpoint", "/users", "status", "200")
            .register(registry);
        this.requestLatency = Timer.builder("http_request_duration_seconds")
            .description("Latency")
            .tags("method", "GET", "endpoint", "/users")
            .register(registry);
    }

    // In request handler:
    void recordRequest(Duration duration) {
        requestCount.increment();
        requestLatency.record(duration);
    }
}
```

### USE Method (for infrastructure)

For every resource (CPU, memory, disk, network):
- **U**tilization — % of capacity used
- **S**aturation — work waiting in queue
- **E**rrors — error events

### Percentiles vs Averages

**Averages hide tail latency.** If p50 = 10ms but p99 = 2000ms, users are experiencing 2-second loads but averages look fine.

```
p50 = median — 50% of requests are faster than this
p95 = 95% of requests are faster than this
p99 = 99% of requests are faster than this
p999 = 99.9% — catches extreme outliers
```

---

## Logging

### Structured Logging

```java
// Structured logging with SLF4J + Logback (JSON layout)
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import net.logstash.logback.argument.StructuredArguments;

Logger log = LoggerFactory.getLogger(UserService.class);

// Structured log — parseable, queryable
log.info("user.login",
    StructuredArguments.keyValue("user_id", "u-123"),
    StructuredArguments.keyValue("ip", "192.168.1.1"),
    StructuredArguments.keyValue("duration_ms", 23),
    StructuredArguments.keyValue("success", true)
);

// Output (with logstash-logback-encoder):
// {"event": "user.login", "user_id": "u-123", "ip": "192.168.1.1",
//  "duration_ms": 23, "success": true, "timestamp": "2024-01-15T10:30:00Z"}
```

**Why structured:** `grep "ERROR" app.log` vs `SELECT * WHERE level='error' AND user_id='u-123'` — the latter is infinitely more useful for debugging.

### Log Levels

| Level | Use |
|-------|-----|
| ERROR | Something failed that shouldn't have |
| WARN | Something unexpected, service still running |
| INFO | Normal significant events (startup, login, payment) |
| DEBUG | Detailed flow for debugging (disable in prod) |

### What to Log

Always log:
- Request ID (for tracing across services)
- User/tenant ID
- Action performed
- Duration
- Outcome (success/failure)
- Error details on failure

Never log:
- Passwords, tokens, PII (GDPR)
- Full request/response bodies (unless specifically needed + protected)

---

## Distributed Tracing

Traces follow a request across all services it touches.

```mermaid
sequenceDiagram
    participant U as User
    participant GW as API Gateway
    participant Auth as Auth Svc
    participant US as User Svc
    participant PG1 as PostgreSQL
    participant Ord as Order Svc
    participant Redis as Redis
    participant PG2 as PostgreSQL

    U->>+GW: Request (t=0ms)
    GW->>+Auth: Validate token (t=20ms)
    Auth-->>-GW: OK (+15ms)
    GW->>+US: Fetch user (t=35ms)
    US->>+PG1: SELECT users (t=35ms)
    PG1-->>-US: rows (+180ms)
    US-->>-GW: user data (+200ms)
    GW->>+Ord: Fetch orders (t=235ms)
    Ord->>+Redis: Cache lookup (t=235ms)
    Redis-->>-Ord: MISS (+5ms)
    Ord->>+PG2: SELECT orders (t=240ms)
    PG2-->>-Ord: rows (+100ms)
    Ord-->>-GW: orders (+120ms)
    GW-->>-U: Response (total 450ms)
```

**Span:** single unit of work with start/end time and metadata
**Trace:** tree of spans from one request

```java
// OpenTelemetry Java SDK
import io.opentelemetry.api.GlobalOpenTelemetry;
import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.Tracer;

Tracer tracer = GlobalOpenTelemetry.getTracer("com.example.service");

User getUser(String userId) {
    Span span = tracer.spanBuilder("get_user").startSpan();
    try (var scope = span.makeCurrent()) {
        span.setAttribute("user.id", userId);

        Span dbSpan = tracer.spanBuilder("db.query").startSpan();
        User user;
        try (var dbScope = dbSpan.makeCurrent()) {
            user = db.query("SELECT * FROM users WHERE id = ?", userId);
        } finally {
            dbSpan.end();
        }
        return user;
    } finally {
        span.end();
    }
}
```

**OpenTelemetry** is the standard: instrument once, export to any backend (Jaeger, Zipkin, Datadog, Honeycomb).

---

## Alerting

### Alert on Symptoms, Not Causes

**Wrong:** "Alert if CPU > 80%"
**Right:** "Alert if error rate > 1% or p99 latency > 500ms"

CPU being high might be fine. Users experiencing errors is not fine.

### Alert Fatigue

If alerts fire too often, on-call engineers start ignoring them. Every alert should:
1. Require human action
2. Be actionable (you know what to do)
3. Represent a customer-impacting condition

### Runbooks

Each alert should link to a runbook: "when this fires, do X, Y, Z first."

---

## Dashboards

### Golden Signals Dashboard

One dashboard per service with 4 panels:
1. Request rate (RPS over time)
2. Error rate (% of requests failing)
3. p50/p99 latency
4. Saturation (queue depth, DB connections, CPU)

Anything else is a drill-down dashboard for debugging.

---

## Health Checks

```java
// Spring Boot health endpoints
@RestController
class HealthController {

    @GetMapping("/health/live")   // Is the process alive? (restart if failing)
    ResponseEntity<Map<String, String>> liveness() {
        return ResponseEntity.ok(Map.of("status", "ok"));
    }

    @GetMapping("/health/ready")  // Is the process ready to serve traffic?
    ResponseEntity<Map<String, String>> readiness() {
        try {
            db.ping();            // check DB connection
            redis.ping();         // check cache connection
            return ResponseEntity.ok(Map.of("status", "ok"));
        } catch (Exception e) {
            return ResponseEntity.status(503)
                .body(Map.of("status", "unhealthy", "detail", e.getMessage()));
        }
    }
}
```

Kubernetes uses `/health/live` for liveness probe and `/health/ready` for readiness probe.
