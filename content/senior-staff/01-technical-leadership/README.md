---
id: staff-technical-leadership-overview
title: Module 01 — Technical Leadership
slug: /senior-staff/technical-leadership/overview
track: senior-staff
prerequisites: []
minutes: 3
tags: []
---

# Module 01 — Technical Leadership

## Writing RFCs / Design Docs

An RFC (Request for Comments) is how staff engineers make decisions stick.

**Structure:**
```
1. Summary (2-3 sentences: what problem, what solution)
2. Background (why now, what's the current state)
3. Goals / Non-goals (explicit scope prevents scope creep)
4. Proposal (the design — be specific, include diagrams)
5. Alternatives considered (shows you thought it through)
6. Tradeoffs (what are you giving up?)
7. Open questions (what isn't decided yet)
8. Rollout plan (how do you ship it safely)
```

**What makes an RFC good:**
- Non-goals are as important as goals — explicitly excludes scope
- Alternatives section is honest, not strawmen
- Clear about what's decided vs what's still open
- Short enough to be read — aim for 1-2 pages for most decisions

## Running Design Reviews

**Your job as reviewer:**
- Ask "what breaks?" not "is this wrong?"
- Surface hidden assumptions: "this assumes X — what if X doesn't hold?"
- Probe for failure modes: "what happens if the DB is slow? if the queue backs up?"
- Don't block on personal preference, only on correctness and risk

**Your job as author:**
- Bring your design when it's 60-70% done — not fully baked, not a blank page
- State what feedback you want: "I need help on the data model, not the API design"
- Capture decisions and rationale, not just what changed

## Influencing Without Authority

Staff engineers rarely have direct reports. They influence teams they don't manage.

**Levers:**
- **Build credibility:** your track record makes people listen before you speak
- **Frame problems, not solutions:** "here's the problem" before "here's the answer"
- **Write it down:** spoken opinions vanish, written reasoning compounds
- **Make the right thing easy:** create templates, examples, tooling that makes the correct path the default
- **Give away credit:** teams adopt ideas faster when they feel ownership

**When you're ignored:**
- Understand their constraints — they may have context you don't
- Find the real objection — disagreement about implementation often masks disagreement about goals
- Escalate rarely and carefully — it poisons future influence

## Mentoring

**What good mentoring looks like:**
- Ask questions that help them think, don't give answers that bypass thinking
- Share context they can't get from code or docs: why decisions were made, what failed, what the politics are
- Review their work and explain the why behind feedback
- Celebrate their wins publicly

## Technical Communication

**Writing for engineers:**
- Lead with the conclusion, then the evidence
- Use concrete examples over abstract descriptions
- One idea per paragraph
- If the doc needs to be read more than once to be understood — rewrite it

**Writing for non-engineers:**
- Translate impact, not mechanics: "this means the checkout page will load 2 seconds faster" not "we reduced p99 latency"
- Acknowledge uncertainty honestly — false confidence destroys trust
