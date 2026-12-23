---
id: beh-technical-presentation
title: Technical Presentation — Staff-Level Loops
slug: /behavioral/technical-presentation
track: behavioral
prerequisites: []
minutes: 4
tags: []
---

# Technical Presentation — Staff-Level Loops

Staff-level (L6/E6+) interview loops at Google, Apple, Stripe, LinkedIn, and some smaller companies
include a **technical presentation round**. This is distinct from system design. You present your
own past work to a panel of senior engineers and answer deep technical questions.

If you're targeting senior (L5) only, this round is rare — you can skip to the checklist.

---

## What this round tests

The interviewer is not checking whether the system you built was perfect.
They are evaluating:

1. **Can you structure complex technical content clearly?** (how you'd run a design review)
2. **Do you understand the tradeoffs in your own past work?** (depth of ownership)
3. **Can you hold up under deep technical questioning?** (intellectual composure)
4. **Is your scope of thinking staff-caliber?** (do you talk about systems or lines of code?)

---

## Format (typical)

- **20–30 minutes of presentation**, followed by **15–20 minutes of Q&A**
- Usually done to 3–5 senior engineers from different teams
- Topic: "Walk us through the most technically challenging system you've built or led"
- You may use slides or a whiteboard — slides are optional, whiteboard is safer

---

## What to pick as your topic

Pick a project that has:
- **Scale:** real users, real data, real production traffic
- **Tradeoffs:** competing approaches where you made a real choice
- **Failure moment:** something that broke, and what you learned
- **Your specific ownership:** not "we built this" — what specifically YOU designed or decided

Do NOT pick:
- A project where everything went well (sounds manufactured)
- A project where you were a contributor, not an owner
- Something you don't fully understand (panelists will find the gaps)

---

## 25-minute structure

```
[0–3 min]   Context
  - Company, product, what problem this system solved
  - Scale: users, requests/sec, data volume, team size
  - Your role: "I owned the [specific component] and led the design"

[3–10 min]  The Problem (what made it hard)
  - What was the existing state and why it was breaking
  - What constraints made the obvious solution unworkable
  - What the key design tension was

[10–18 min] Your Design
  - Architecture diagram (draw it, don't animate it)
  - 2–3 key decisions with explicit tradeoffs
  - What you chose and what you gave up
  - One thing that broke in production and how you found and fixed it

[18–22 min] Results and Impact
  - Quantified: latency, throughput, reliability, cost, team adoption
  - What it enabled downstream (what wouldn't have been possible without it)
  - What you'd do differently if starting over

[22–25 min] Open to questions
```

---

## Handling Q&A

Deep technical Q&A is where staff-level calibration happens.

**Types of questions you'll get:**

| Question type | What they're testing | How to handle |
|--------------|---------------------|---------------|
| "Why didn't you use X instead?" | Whether you considered alternatives | "We considered X. The tradeoff was [A vs B]. We chose our approach because [specific reason]." |
| "What happens when this fails?" | Failure mode thinking | Describe the failure modes, detection mechanism, recovery path |
| "How would this scale to 10×?" | Forward-looking design | Be honest: "Current design handles up to Y. Beyond that we'd need to [shard/shard/cache differently]" |
| "What's the hardest bug you hit?" | Operational depth | Have a specific production incident ready — what broke, how you found it, how you fixed it |
| "What would you do differently?" | Intellectual honesty | Pick a real thing. Not a fake humble thing. |

**When you don't know the answer:**
> "I don't know the answer off the top of my head, but here's how I'd think about it: [structured reasoning]."

This is a strong signal. Panelists respect structured reasoning over fake confidence.

---

## Practice drill

1. Pick your strongest past project
2. Write the 25-min outline above in note form
3. Record yourself presenting it on video (Loom, Zoom)
4. Watch it back — specifically for: clarity of tradeoffs, "we" vs "I", quantified results
5. Have a peer ask you hard technical questions on it for 15 min
