# TODO — Gaps Before Applying

Target roles: Software Engineer, AI Engineer, Forward Deployed Engineer (FDE), Engineering Manager.
Audit date: 2026-12-22.

## P0 — Blockers (do first)

- [ ] **Write the 12 behavioral stories** in `behavioral/01-story-bank.md` (all still `_Write here._`)
  - Use real numbers from your work (latency, cost, users, team size)
  - Time each one aloud: 90–120 sec
- [ ] **Fill in the 14 Amazon LP slots** in `behavioral/02-amazon-lps.md`
- [ ] **Draft and rehearse "Tell me about yourself"** using `behavioral/05-career-narrative.md`, with versions for each role (SWE / AI / FDE / EM)
- [ ] **Resume + portfolio**: one version per role, and at least one AI project you can demo live

## P1 — Missing tracks

### `engineering-manager/` (new)
- [ ] People management: 1:1s, feedback, coaching
- [ ] Hiring: interview loops, leveling, closing candidates
- [ ] Performance management: handling an underperformer, promotions, PIPs
- [ ] Team building: org design, onboarding, retention, morale
- [ ] Delivery: roadmap planning, prioritization, scope vs. date tradeoffs
- [ ] Stakeholders: managing up and across, dealing with conflict
- [ ] EM story bank (separate from the IC stories)
- [ ] EM system design: how a manager talks through architecture in an interview

### `fde/` (new)
- [ ] What the role is (FDE vs. solutions engineer vs. SWE), and how loops work at Palantir, OpenAI, Anthropic, etc.
- [ ] Live scoping of an ambiguous customer problem: framework plus practice prompts
- [ ] Customer communication: discovery questions, pushing back, managing expectations
- [ ] Debugging in an unfamiliar environment: data, auth, networking, integrations
- [ ] Building a prototype or demo under time pressure (e.g. a RAG/agent POC in 60 min)
- [ ] FDE story bank: customer wins, escalations, saying no
- [ ] Link to `ai-engineering/` (which covers the technical half)

## P2 — Practice (the material exists, the reps don't)

- [ ] Start ticking off problems in `PROGRESS.md` (0 / 150 so far)
- [ ] Do 3+ full mock system design interviews (out loud, 45 min, timed)
- [ ] Do 2+ mock behavioral loops
- [ ] Take the Claude certification mock exams

## P3 — Housekeeping

- [ ] Fix the 6 broken DSA links in `PROGRESS.md` (`foundations.md`, `linear-structures.md`, `trees.md`, `graphs.md`, `core-patterns.md`, `dp.md` don't exist; the content is split into per-topic files)
- [ ] Merge the duplicate case studies in `system-design/08-case-studies/`:
  - [ ] `09-dropbox.md` + `09-distributed-file-storage.md`
  - [ ] `10-uber-ride-sharing.md` + `10-ride-sharing.md`
  - [ ] `11-ticketmaster.md` + `11-event-ticketing.md`
  - [ ] `12-youtube.md` + `12-video-streaming.md`
  - [ ] `13-unique-id-generator.md` + `13-distributed-id-generator.md`
  - [ ] `14-job-scheduler.md` + `14-distributed-job-scheduler.md`
- [ ] Delete the empty `dsa/07-problem-sets/test.java`
- [ ] Copy `progress.json` from the other laptop if you used the dashboard there (it's missing here)
- [ ] Put this folder in a private git repo so the laptops stay in sync
