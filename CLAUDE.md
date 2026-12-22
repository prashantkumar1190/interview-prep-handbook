# CLAUDE.md — Study Prep

Personal study space across three tracks. No production constraints — depth over speed.

## Tracks

### `dsa/` — Data Structures & Algorithms
- Problems, patterns, and solutions (LeetCode-style and beyond)
- For each topic: explain the data structure/algorithm, when to use it, time/space complexity, and common pitfalls
- Group by pattern: sliding window, two pointers, BFS/DFS, dynamic programming, etc.
- Code in Java unless otherwise specified

### `system-design/` — System Design
- Case studies, design exercises, and architecture notes
- Cover both fundamentals (CAP, consistency models, caching, queuing) and real systems (Kafka, Redis, CDNs, databases)
- Include tradeoffs — not just "how it works" but "why this over that"

### `ai-engineering/` — AI Engineering for Enterprise
Focus areas:
- **LLMs vs SLMs**: when to use which, tradeoffs in cost/latency/quality/privacy
- **Provider abstraction**: designing a clean AI wrapper layer over OpenAI, Anthropic, Azure OpenAI, etc.
  - Routing logic, fallbacks, model versioning
  - Prompt management and versioning
  - Cost tracking and observability
- **Enterprise AI patterns**: RAG, agents, tool use, guardrails, compliance

## Style

- Go deep on the *why* — design decisions, tradeoffs, failure modes
- Concrete examples and runnable code over abstract descriptions
- Keep content vendor-neutral: no company-specific parallels; it's a generic handbook
- When a concept connects across tracks (e.g. consistent hashing shows up in both DSA and system design), note the link
