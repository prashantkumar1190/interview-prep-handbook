---
id: sd-observability-overview
title: Module 07 — Observability
slug: /system-design/observability/overview
track: system-design
prerequisites: []
minutes: 2
tags: []
---

# Module 07 — Observability

## The Three Pillars

### Metrics
- Numeric measurements over time (counters, gauges, histograms)
- Good for: dashboards, alerting, capacity planning
- Tools: Prometheus, Datadog, CloudWatch
- Key metrics: request rate, error rate, latency (p50/p95/p99), saturation (CPU, memory)

**USE method (infrastructure):** Utilization, Saturation, Errors  
**RED method (services):** Rate, Errors, Duration

### Logs
- Discrete events with context
- Structured logs (JSON) > unstructured — queryable, parseable
- Include: trace ID, user ID, request ID, timestamp, severity, message
- Tools: ELK stack, Datadog Logs, Cloud Logging

**Don't log:** passwords, tokens, PII  
**Do log:** request/response metadata, errors with stack traces, state transitions

### Traces
- End-to-end request flow across services
- Span: one unit of work, parent-child relationships form a trace tree
- Trace ID propagated in headers across service calls
- Tools: Jaeger, Zipkin, Datadog APM, OpenTelemetry (the standard)

## Alerting Strategy

**Symptom-based alerting > cause-based:** alert on "users are experiencing errors" (SLO breach) not "CPU is high"

**Alert fatigue:** too many alerts → alerts ignored → incidents missed. Keep alert count low and actionable.

**Four golden signals (Google SRE):** Latency, Traffic, Errors, Saturation

## Error Budgets

If SLO = 99.9% availability:
- Budget = 0.1% = 43.8 minutes/month of allowed downtime
- Track budget burn rate — burning too fast? freeze risky deployments
- Budget to spare? ship features, take risks

## Dashboards

A good dashboard answers: **is the service healthy right now?**  
- Top row: SLO status (green/red)
- Second row: RED metrics (rate, errors, duration)
- Third row: resource utilization
- Bottom: logs link, runbook link

## OpenTelemetry

The emerging standard for instrumentation. Vendor-neutral.
- Instrument once → export to any backend
- Auto-instrumentation for popular frameworks
- Covers metrics, logs, and traces under one SDK
