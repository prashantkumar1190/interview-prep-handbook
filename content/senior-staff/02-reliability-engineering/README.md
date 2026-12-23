---
id: staff-reliability-engineering-overview
title: Module 02 — Reliability Engineering
slug: /senior-staff/reliability-engineering/overview
track: senior-staff
prerequisites: []
minutes: 3
tags: []
---

# Module 02 — Reliability Engineering

## SLOs, SLIs, SLAs (Revisited for Practice)

**SLI examples:**
- Availability: `successful requests / total requests`
- Latency: `% of requests completing in < 300ms`
- Error rate: `% of requests with 5xx response`

**SLO examples:**
- 99.9% availability over 30 days
- p99 latency < 500ms
- Error rate < 0.1%

**Error budget = 1 - SLO**
- 99.9% SLO → 0.1% budget → 43.8 minutes/month
- 99.95% SLO → 0.05% budget → 21.9 minutes/month

**How to use the error budget:**
- Budget remaining? Deploy freely, run experiments, take risks
- Budget burning fast? Freeze releases, focus on reliability
- Budget exhausted? No new features until budget recovers

## Incident Management

**Severity levels (example):**
| Severity | Criteria | Response |
|----------|----------|----------|
| SEV1 | Full outage, revenue impact | Immediate all-hands |
| SEV2 | Major feature down, significant user impact | Within 15 minutes |
| SEV3 | Degraded performance, partial impact | Within 1 hour |
| SEV4 | Minor issue, minimal impact | Next business day |

**Incident response process:**
1. **Detect** — alert fires or user report
2. **Triage** — confirm severity, assign incident commander
3. **Mitigate** — stop the bleeding (rollback, disable feature flag, scale up)
4. **Communicate** — status page, internal stakeholders
5. **Resolve** — permanent fix
6. **Postmortem** — within 48 hours

**Incident commander role:** one person drives coordination, delegates investigation. They manage communication, not the technical fix.

## Postmortems

**Blameless:** the goal is system improvement, not punishment. People made the best decisions with available information.

**Structure:**
```
1. Summary (1-2 sentences)
2. Impact (duration, users affected, revenue)
3. Timeline (what happened when, minute by minute)
4. Root cause(s)
5. Contributing factors
6. What went well
7. What went wrong
8. Action items (owner + deadline for each)
```

**Root cause analysis:**
- Five whys: keep asking "why" until you reach a system-level cause
- Root cause is usually not "human error" — it's the system that allowed the error to have that impact

## Chaos Engineering

**Principle:** if something is going to break in production, it's better to break it on purpose in a controlled environment.

**Start small:**
- Kill one replica of a service — does the system recover?
- Inject latency on a downstream call — does the circuit breaker trip?
- Corrupt a small % of cache entries — does the system degrade gracefully?

**GameDay:** scheduled exercise where the team deliberately injects failures and practices responding.

## On-Call Health

Signs of unhealthy on-call:
- More than 1-2 actionable alerts per shift
- Same alerts firing repeatedly without being resolved
- Engineers are afraid of being on-call

Good on-call: every alert is actionable, has a runbook, and resolves within the rotation without escalation.
