# CLAUDE.md — Prep Handbook

Public, open-source handbook + practice app for software engineers, students, managers, FDEs and AI engineers: learn the job and pass the interview. Depth over speed.

- **Content:** `content/` — plain markdown, the single source of truth (must read well on github.com)
- **Site:** `website/` — Docusaurus app, deployed to GitHub Pages at `https://prashantkumar1190.github.io/interview-prep-handbook/`
- **Specs & plans:** `docs/superpowers/`

## Tracks

### `content/dsa/` — Data Structures & Algorithms
- Problems, patterns, and solutions (LeetCode-style and beyond)
- For each topic: explain the data structure/algorithm, when to use it, time/space complexity, and common pitfalls
- Group by pattern: sliding window, two pointers, BFS/DFS, dynamic programming, etc.

### `content/system-design/` — System Design
- Case studies, design exercises, and architecture notes
- Cover both fundamentals (CAP, consistency models, caching, queuing) and real systems (Kafka, Redis, CDNs, databases)
- Include tradeoffs — not just "how it works" but "why this over that"

### `content/ai-engineering/` — AI Engineering for Enterprise
Focus areas:
- **LLMs vs SLMs**: when to use which, tradeoffs in cost/latency/quality/privacy
- **Provider abstraction**: designing a clean AI wrapper layer over OpenAI, Anthropic, Azure OpenAI, etc.
  - Routing logic, fallbacks, model versioning
  - Prompt management and versioning
  - Cost tracking and observability
- **Enterprise AI patterns**: RAG, agents, tool use, guardrails, compliance

### `content/senior-staff/` — Senior & Staff Engineering
- Technical leadership, reliability, security, performance, API design

### `content/behavioral/` — Behavioral
- Generic templates and frameworks only; never commit personal stories

### `content/certifications/` — Certification study guides

## Content rules

- Every page starts with generated frontmatter (`id`, `slug`, …). **Never change an existing `id` or `slug`**: progress and links key off them. New pages: run `node scripts/frontmatter.mjs ../content` from `website/`.
- Code examples: Python and Java as adjacent fenced blocks (rendered as synced tabs); add TS/JS/C++/Go when available.
- Link to other pages by relative `.md` path (folders: link their `README.md`). The build fails on broken links.
- Practice content lives in the page markdown (formats in `CONTRIBUTING.md`): cards are a paragraph starting `**Q:**` followed by the answer; a `## Pretest` or `## Check yourself` heading sets their kind; quizzes are ```` ```quiz ```` YAML blocks (`q`, `options`, 0-based `answer`, `explain`) under `## Quiz`.
- A card's or quiz's id is a hash of its question text: rewording a question resets everyone's progress on it. Fix typos freely; avoid gratuitous rewording.
- Problems: one file per problem in `content/dsa/10-problems/<id>.md` (id = kebab-case title = file name), frontmatter `difficulty` (easy/medium/hard) and `patterns` (slugs from `website/scripts/patterns.json`). Statements in our own words, never copied. Starters are full programs that print one line per example, in example order. Format in `CONTRIBUTING.md` ("Problem file format").
- Run `npm run content:check` from `website/` after editing content (the pre-commit hook and CI run it too).

## Style

- Go deep on the *why* — design decisions, tradeoffs, failure modes
- Concrete examples and runnable code over abstract descriptions
- Keep content vendor-neutral: no company-specific parallels; it's a generic handbook
- When a concept connects across tracks (e.g. consistent hashing shows up in both DSA and system design), note the link
