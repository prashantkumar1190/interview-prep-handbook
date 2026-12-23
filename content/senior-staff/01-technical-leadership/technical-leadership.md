---
id: staff-technical-leadership
title: Technical Leadership
slug: /senior-staff/technical-leadership
track: senior-staff
prerequisites: []
minutes: 5
tags: []
---

# Technical Leadership

## The Senior/Staff Engineer's Job

Senior: execute complex technical work reliably.
Staff: shape what work gets done and how. Multiply your team.

The shift is from individual contributor to technical force multiplier.

---

## Writing RFCs and Design Docs

An RFC makes decisions stick and builds alignment before implementation.

### Structure

```
1. Summary        — 2-3 sentences: problem + solution + why now
2. Background     — current state, why it's a problem, relevant context
3. Goals          — explicit: "this will enable X"
4. Non-Goals      — explicit: "this does NOT cover Y" (prevents scope creep)
5. Proposal       — the design; diagrams, data models, API shapes, tradeoffs
6. Alternatives   — 2-3 alternatives considered and why rejected
7. Tradeoffs      — what you're giving up with this choice
8. Open Questions — what isn't decided; assigned to owners
9. Rollout Plan   — how to ship safely (gradual, feature flags, rollback plan)
```

### What Makes an RFC Good

- **Non-goals are as important as goals** — without them, scope creeps endlessly
- **Alternatives section** — shows due diligence, prevents "did you think of X?"
- **Short summary** — reviewers read this first; if unclear here, they'll bikeshed details
- **Specific**: "introduce Redis cache for session storage" not "improve caching"
- **Assumes the reader is smart but not omniscient** — provide context, not condescension

### Common Mistakes

| Mistake | Fix |
|---------|-----|
| Writing RFC after decision is made | Write it to get alignment, not to announce |
| Skipping alternatives | Looks like you haven't thought it through |
| Vague goals ("improve performance") | Measurable: "reduce p99 to <200ms" |
| Too long | Executive summary first; details in appendix |
| No rollout plan | Every RFC needs a path to production |

---

## Code Review as Leadership

Reviews are teaching moments, not gatekeeping.

### Review Mindset

```
# BAD: gatekeeping
"This is wrong. Use pattern X instead."

# GOOD: teaching
"This works, but we tend to use X here because [reason].
Here's an example: [link]. Happy to discuss if you have questions."

# ALWAYS: explain the why
"nit: use descriptive variable names — `order` instead of `o`"  ← too terse
"nit: `order` would be clearer than `o` — makes it readable without tracking scope" ← better
```

### What to Review

| Priority | What |
|----------|------|
| Must fix | Correctness bugs, security issues, data loss risk |
| Should fix | Performance issues, inconsistency with codebase patterns |
| Consider | Style, readability, minor design |
| Optional | Nits, personal preference |

**Distinguish these in comments:** "must fix" vs "nit" vs "question" vs "suggestion."

---

## Technical Prioritization

Staff engineers decide what to work on. Framework:

### Impact vs Effort Matrix

```
           Low Effort    High Effort
High Impact   QUICK WIN    MAJOR PROJECT
Low Impact    LOW ROI      AVOID
```

Quick wins first. Major projects need a business case.

### Tech Debt Framework

Not all tech debt is equal:
- **Reckless debt:** shortcuts taken knowingly (address first)
- **Prudent debt:** deliberate shortcuts ("we'll refactor after launch")
- **Inadvertent debt:** what you learned after the fact (fix as you touch the code)

**When to pay it down:**
- Before a feature that relies on the broken area
- When it's slowing your team down measurably
- When it's a security/reliability risk

**Don't:** pay tech debt for its own sake. Tie it to business impact.

---

## Engineering Strategy

Staff-level thinking: what should the team be building over the next 6-12 months?

### Opportunity Assessment

```
1. What are the user/business problems we're not solving?
2. What technical investments would multiply team velocity?
3. What reliability/security/scaling issues will bite us?
4. What's the cost of NOT doing each?
```

### Communicating Up

Different audiences need different abstractions:

```
To engineers: "We need to refactor the auth middleware to support JWT, 
               which is blocking 3 teams from integrating."

To EM/PM:     "Auth refactor: 2-week project, unblocks 3 teams,
               reduces 2-day integration time to 2 hours."

To VP:        "Auth modernization: unblocks our API partnerships roadmap."
```

Same message, different altitude.

---

## Mentorship

Multiplying others is core to staff work.

### 1:1 Mentoring Approach

```
Week 1: understand their goals + current blockers
Week 2+: regular touchpoints on their work
Focus: teach thinking, not answers

WRONG: "Here's the solution to your problem"
RIGHT: "What approaches have you considered? What are the tradeoffs?"
```

### Code Review as Teaching

Leave context-rich comments that explain the why:
```
# Instead of: "Use a dictionary here"
# Write: "A dictionary gives O(1) lookup vs O(n) for list scan.
#         At the scale we're at, this will matter when requests hit ~10K/s."
```

### Team Norms

Staff engineers set the tone:
- Write the first post-mortem without blame — others will follow
- Ask "why" questions in design reviews without sounding accusatory
- Be the first to say "I don't know" — creates psychological safety

---

## Incident Leadership

When production is down, someone needs to coordinate:

```
Incident commander role:
1. Establish communication channel (Slack war room)
2. Assign: one person for investigation, one for communication
3. Drive toward hypothesis: "what changed recently?"
4. Time-box investigation: if no progress in 15 min, try next hypothesis
5. Post-mortem within 48 hours, blameless
```

### Blameless Post-Mortem

```markdown
# Incident: [name] — [date]

## Impact
- Duration: X hours
- Users affected: Y
- Revenue impact: $Z

## Timeline
- 14:30 — monitoring alert fired
- 14:35 — engineer paged, started investigation
- 15:00 — root cause identified
- 15:15 — fix deployed, incident resolved

## Root Cause
[Technical description without blame]

## Contributing Factors
[What made this possible — not "who made a mistake"]

## Action Items
- [ ] Add monitoring for X (#123) — Owner: @person — Due: date
- [ ] Improve runbook for Y (#124) — Owner: @person — Due: date
```
