# Learning Platform — Design

**Date:** 2026-12-22 · **Status:** draft for approval · **Repo:** `prashantkumar1190/interview-prep-handbook` (public)

---

## 1. Intent

Turn this repo from a personal interview-prep folder into a **free, open, one-stop handbook + practice app** for software engineers, students, engineering managers, forward deployed engineers (FDEs) and AI engineers.

It must do two jobs at once:

1. **Teach people to do the job well**: depth, the *why*, tradeoffs, failure modes. This is the existing style.
2. **Get them through the interview**: retrieval practice, problems and mock-style questions.

It should also help people **learn faster and remember longer**. Every practice feature is grounded in learning science (§6). Reading a page must never count as having learned it.

**Two ways in, one codebase:**
- **Handbook:** readable on GitHub Pages and, as plain markdown, on github.com.
- **App:** the same site installed to a phone, iPad or laptop home screen (PWA). It works offline and tracks progress.

### Constraints

- **Hosted at `https://prashantkumar1190.github.io/interview-prep-handbook/`, permanently** (author's decision). `baseUrl: /interview-prep-handbook/`; the PWA scope and `start_url` use the same path. No custom domain, so progress never strands on an old origin.
- **GitHub only.** Hosting is GitHub Pages; CI/CD is GitHub Actions. No external servers, databases or auth providers. The one external dependency is the public code-execution API (Wandbox), called only when a user presses **Run**.
- **No accounts in v1.** Progress lives on the device, with export/import of a file.
- **Vendor-neutral content.** No company-specific parallels (see `CLAUDE.md`).
- **Open to contributors from day one.** PRs for content, translations and fixes.
- **Multi-language code.** Python and Java first, then JavaScript/TypeScript, C++ and Go.
- **Scalable and extensible.** Thousands of cards and hundreds of modules without a rewrite. New practice types, sync backends and code runners plug in rather than requiring a redesign (§8).

---

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- Handbook live on GitHub Pages with search, synced language tabs, diagrams and dark mode, and usable on phones.
- A "Today" review queue using spaced repetition (FSRS), fed by cards written inside the markdown.
- Pretest and "check yourself" questions on modules, plus quizzes.
- DSA practice: code editor and runner, pattern-hidden mode, and re-solve scheduling.
- Role paths for SWE, AI engineer, FDE, EM and student.
- Mastery and calibration views, and progress export/import.
- Installable and offline-capable.
- Contributor setup: guide, templates, content lint in CI.

**Non-goals (v1, possible later; see §8)**
- Accounts or cross-device sync.
- Auto-judged test cases. v1 runs code and shows output; "solved" is self-reported.
- An AI tutor.
- UI translation (i18n of the interface).
- Comments or community features.
- Native desktop or mobile installers.

**Anti-goals (failure even if it "works")**
- "Mark as done" or "I read it" counting as mastery.
- Handbook text and app practice data drifting apart, i.e. two sources of truth.
- Requiring a login to use anything.
- Content locked in a format that reads badly on github.com.
- Rebuilding a single-file monolith like today's `study.html`.
- Streaks, badges or leaderboards. They build habit, not memory.

---

## 3. Approaches considered

| | A. Upgrade `study.html` | **B. Docusaurus site + React practice pages (chosen)** | C. Separate React SPA + separate docs site |
|---|---|---|---|
| Handbook quality | No real URLs or SEO; slow single page | Real URLs, search, sidebar, "edit this page" | Good |
| Fit with plan | Language tabs, extraction and offline all hand-built | Synced tabs, Mermaid, PWA, local search and Pages deploy are built in or official | Everything twice |
| Cost over time | Cheap now; 240 KB file becomes unmaintainable | Moderate; existing `.md` files mostly drop in | Highest; two codebases drift |
| Contributors | Hard | Widely known OSS docs tool | Two stacks |

**Chosen: B.** The user picked it. One codebase serves both the handbook and the app, the content stays plain markdown, and most of the plumbing comes ready-made. `study.html`, `server.py` and `serve.sh` are retired once the new app reaches parity (§11). Their open security findings (cross-site writes, DNS rebinding, XSS) disappear with them.

---

## 4. Architecture

### 4.1 Repo layout

```
content/                      # ALL learning content: plain markdown, readable on github.com
  dsa/  system-design/  ai-engineering/  senior-staff/  behavioral/
  certifications/claude/  engineering-manager/  fde/      # last two: future content projects
  problems/<pattern>/<slug>.md                            # one file per practice problem
paths/                        # role paths (YAML): swe.yml ai.yml fde.yml em.yml student.yml
website/                      # Docusaurus app
  docusaurus.config.ts        # docs plugin path → ../content
  plugins/
    learning-data/            # build-time: parse content → JSON data files (§4.3)
    remark-code-tabs/         # adjacent multi-language code blocks → synced <Tabs>
    remark-cards/             # **Q:**/A: → collapsible card on the page
  src/
    core/                     # framework-agnostic TypeScript, no React imports, unit-tested
      content-types/          # registry: card, quiz, problem (§8.1)
      srs/                    # FSRS wrapper + queue policy
      store/                  # ProgressStore interface + IndexedDB impl + export/import/merge
      runner/                 # CodeRunner interface + Wandbox impl
      mastery/                # mastery + calibration computations
    components/               # design-system components (§7)
    pages/                    # app routes: today, practice, progress, paths, settings
    theme/                    # minimal Docusaurus swizzles
    css/tokens.css            # design tokens (§7.1)
docs/superpowers/specs/       # design docs (not published)
.github/workflows/            # ci.yml, deploy.yml, release.yml
CONTRIBUTING.md  LICENSE (MIT, code)  LICENSE-CONTENT (CC BY-SA 4.0)
```

**Layering rule:** `src/core` never imports React or Docusaurus. Components and pages depend on `core`, never the reverse. That keeps the learning logic testable, and portable to a future native or other front end.

### 4.2 Content model (the contract)

Content files are the single source of truth. The handbook page and the app's practice data are both derived from the same file at build time.

**Module frontmatter.** Every content page that is a module has this:

```yaml
---
id: sd-caching                 # stable, unique, NEVER renamed (progress keys off it)
title: Caching & CDN
track: system-design
prerequisites: [sd-fundamentals]
minutes: 45
tags: [caching, redis, cdn]
---
```

`id` doubles as the Docusaurus doc id. Folder `README.md` files become category index pages.

**Role membership lives only in `paths/*.yml`**, never in module frontmatter, so there is one source of truth. Schema:

```yaml
id: fde
title: Forward Deployed Engineer
summary: One line shown on the home page.
status: early            # early | complete. "early" = built only from existing modules
stages:
  - title: Foundations
    modules: [sd-fundamentals, ai-core-concepts]    # ordered module ids
  - title: Interview
    modules: [sd-case-url-shortener]
    problems: { lists: [blind75] }                  # optional problem filter
capstone: fde-capstone                              # optional module id
```

The designer drafts all five paths from existing modules in phase 5, and the author reviews them. EM and FDE ship as `status: early` until their content projects land.

**Cards.** Recall flashcards use the convention already in `system-design/11-flashcards.md`:

```md
## Check yourself            ← or "## Pretest", or anywhere in a flashcards page

**Q:** Why put a cache in front of the DB rather than add read replicas?
A: Answer, can be multiple paragraphs, lists, code; runs until the next **Q:**, heading, or `---`.
```

The parser also accepts the existing variant `**Q: question text**`, where the whole question is bold.

- **On github.com:** it reads as a bold Q and a plain A.
- **On the site:** `remark-cards` renders it collapsed (answer hidden) for recall.
- **Card kind:** from the enclosing heading. `Pretest` → `pretest`, `Check yourself` → `check`, anything else → `flash`.
- **Card id:** `<moduleId>#<first 8 hex chars of sha1(normalized question text)>`. Normalization: trim, collapse whitespace, lowercase.
  - *Consequence:* editing a question's wording resets that card's progress for everyone. CI reports changed card ids on each PR (§9), so reviewers see it. Typo fixes in answers don't change ids.

**Quizzes** (multiple choice) are fenced YAML, so they read fine on GitHub:

````md
```quiz
q: A payment must debit A and credit B atomically. Strongest fit?
options:
  - Cassandra
  - DynamoDB Global Tables
  - PostgreSQL
answer: 2
explain: Multi-row ACID transactions...
```
````

**Problems.** One file per problem in `content/problems/<pattern>/<slug>.md`:

```yaml
---
id: two-sum
title: Two Sum
difficulty: easy               # easy | medium | hard
patterns: [hash-map]           # hidden in pattern-hidden mode
lists: [blind75, neetcode150]
source: https://leetcode.com/problems/two-sum/
---
```

- **Body sections:** `## Problem` (statement), `## Examples` (fenced `input` / `output` blocks), `## Hints` (ordered list, revealed one by one), `## Approach`, `## Solution` (one fenced block per language, so it becomes tabs).
- **Starter code:** fenced blocks with the `starter` meta, e.g. ```` ```python starter ````.
- **Starter code is a full runnable program** with the example inputs hard-coded in `main`, as the existing Java starters already do. `## Solution` blocks may be LeetCode-style method snippets (reference only, not run).
- **No stdin contract and no output comparison in v1.** Run shows stdout and stderr; the user judges. Auto-judging (harness, stdin format, `tests`) is a future extension (§8).

**Multi-language code.** Adjacent fenced blocks in different supported languages (`python`, `java`, `ts`, `js`, `cpp`, `go`) are grouped by `remark-code-tabs` into Docusaurus `<Tabs groupId="lang">`. Picking a language once applies site-wide, and the choice persists. If the reader's preferred language is missing from a group, the tabs show what exists, plus a small "Not in Python yet — contribute" link to the GitHub edit page.

### 4.3 Build-time data pipeline

The `learning-data` Docusaurus plugin runs at build and writes static JSON into the site:

```
/data/manifest.json            # modules[], problems[], paths[], contentVersion (git sha)
/data/modules/<id>.json        # cards[] {id, kind, qHtml, aHtml}, quizzes[]
/data/problems/<id>.json       # statement, examples, hints, starters{lang}, solutions{lang}, patterns
```

- **Parsing:** with the same remark parsers the site uses, so the page and the data can't disagree.
- **HTML sanitizing:** HTML in the JSON is rendered and sanitized at build time (rehype-sanitize). The client never parses markdown or sets unsanitized HTML.
- **Loading:** files are **lazy-loaded per module or problem** and cached by the service worker. The manifest stays small, around 1 KB per 10 modules, so the app scales to thousands of cards without a bigger initial bundle.

### 4.4 Progress storage

`core/store` defines a `ProgressStore` interface. v1 implements it with **IndexedDB**, not localStorage, because localStorage's ~5 MB limit is too small once code drafts and review logs pile up.

| Store | Key | Holds |
|---|---|---|
| `cards` | cardId or quizId | FSRS state: due, stability, difficulty, reps, lapses, state, lastReview, updatedAt |
| `reviews` | reviewId (uuid) | **Append-only** log: cardId, ts, grade, confidence?, elapsedMs, scheduledDays |
| `problems` | problemId | status, attempts[], nextResolveAt, ladderStep, code{lang→src}, patternGuesses[], updatedAt |
| `modules` | moduleId | readAt, pretestAt, notes ("explain it in your own words"), updatedAt |
| `settings` | singleton | preferred language, desired retention, daily new/review limits, confidence prompt on/off, theme |
| `meta` | singleton | schemaVersion, deviceId |

**Rules that keep it extensible:**
- **Stable keys.** Every record has a stable id and `updatedAt`.
- **Versioned migrations.** `schemaVersion` plus ordered migration functions run on open.
- **Export and import.** Export writes one JSON file of all stores, including schemaVersion and contentVersion. Import validates the file (zod), migrates it, then **merges**:
  - Records: per key, last-writer-wins by `updatedAt`.
  - `reviews`: union by id.
- **Why merge matters:** export/import becomes a manual sync from day one, and any future sync backend is just automated export→merge (§8).
- **Orphans:** if a card is deleted from content, its state is kept but hidden. It comes back if the question returns unchanged.

---

## 5. Information architecture & screens

**Routes**

| Route | Purpose |
|---|---|
| `/` | Home: pick a role → path. Returning users see "Continue" and today's review count |
| `/learn/**` | Handbook pages (Docusaurus docs) |
| `/today` | Review queue: due cards and due problem re-solves, interleaved |
| `/practice` | Problem list with filters (pattern, difficulty, list, language) and a pattern-hidden toggle |
| `/practice/<id>` | Problem workspace |
| `/paths/<role>` | Role path: stages, modules, progress, capstone project |
| `/progress` | Mastery by track, calibration, pattern-recognition accuracy, export/import |
| `/settings` | Language, retention target, daily limits, confidence prompt, theme |

**Navigation**
- **Desktop and iPad:** Docusaurus top navbar with Learn · Today · Practice · Paths · Progress, plus a sidebar on handbook pages.
- **Phone (<600 px) on app routes:** a **bottom tab bar** (Today · Learn · Practice · Progress) for an app-like feel when installed.

**Sketches**

Home (returning user):
```
┌──────────────────────────────────────────────┐
│ Prep Handbook            Learn Today Practice│
├──────────────────────────────────────────────┤
│  Good to see you back.                        │
│  ┌────────────────────────┐  ┌─────────────┐ │
│  │ 24 reviews due today   │  │ Continue     │ │
│  │ ~12 min   [Start →]    │  │ Caching & CDN│ │
│  └────────────────────────┘  └─────────────┘ │
│  Your path: AI Engineer  ▓▓▓▓▓░░░░░  38%      │
│  ─ Choose a different path ─                  │
│  [SWE] [AI Eng] [FDE] [EM] [Student]          │
└──────────────────────────────────────────────┘
```

Today: question side, then revealed:
```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ 7 / 24        System Design  │   │ 7 / 24        System Design  │
│                              │   │ Q: Why put a cache in front… │
│  Why put a cache in front of │   │ ──────────────────────────── │
│  the DB rather than add read │   │ A: Replicas scale reads but  │
│  replicas?                   │   │ each still hits disk; a      │
│                              │   │ cache serves hot keys from   │
│  How sure are you?           │   │ memory at ~100× lower…       │
│  (Guess) (Unsure) (Sure)     │   │                              │
│                              │   │ [Again][Hard][Good][Easy]    │
│   [ Show answer  ␣ ]         │   │  <10m   2d    4d    9d       │
└──────────────────────────────┘   └──────────────────────────────┘
```

Module page header:
```
Caching & CDN                          ⏱ 45 min · SWE · AI · FDE
Prereq: Fundamentals ✓     Mastery: ▓▓▓░░ Familiar (62%)
[ Take 3-question pretest ]   [ Explain it in your own words ]
… handbook content … ## Check yourself (cards, collapsed) …
```

Problem workspace (phone: stacked; desktop: two columns):
```
┌ Two Sum · easy · pattern: [hidden — guess it ▾] ─────────────┐
│ Problem / Examples / Hints (1 of 3 ▸)                        │
├───────────────────────────────────────────────────────────────┤
│ [Python ▾]                                    [Run ▶] [Solved]│
│ 1  def two_sum(nums, target):                                 │
│ …                                                             │
├ stdin ──────────────┬ output ────────────────────────────────┤
│ (optional)          │ [0, 1]                       (82 ms)   │
└─────────────────────┴─────────────────────────────────────────┘
```

---

## 6. Learning-science features (behavior spec)

| Principle | Feature | Behavior |
|---|---|---|
| Spaced repetition | **Today queue** | FSRS via `ts-fsrs`, desired retention 0.90 (settable 0.80–0.95). Defaults: 15 new cards/day, 200 reviews/day |
| Retrieval practice | **Hide-then-grade cards** | Question first. Space reveals; keys 1–4 grade Again/Hard/Good/Easy. Each grade button shows the next interval |
| Retrieval practice | **Quizzes in the queue** | Each quiz question is scheduled by FSRS like a card (state in the `cards` store, keyed by quiz id). It's auto-graded: correct → Good, wrong → Again. Quizzes count toward mastery exactly like cards. That matters because the 73 migrated quiz questions are most of the day-one practice content |
| Generation before input | **Pretest** | Up to 3 `pretest` cards offered before reading a module. Wrong answers are expected, so the copy says so. They enter SRS afterwards |
| Learn before drilling | **New-card gating** | `check` and `flash` cards enter the queue only from modules the user has opened (read or pretested). Nobody gets flooded with unseen material |
| Interleaving | **Mixed queue** | Due items are shuffled across tracks within due-date buckets. Problem re-solves appear in the same queue |
| Interleaving + discrimination | **Pattern-hidden mode** | Problem tags and hints are hidden. The user picks a pattern before coding; correctness is logged per pattern and shown on `/progress` |
| Spacing for skills | **Re-solve ladder** | Marking a problem solved schedules re-solves at +1d, +7d, +30d, each from a **blank editor** (previous code available but collapsed). A failed re-solve resets to +1d |
| Metacognition | **Confidence + calibration** | Optional Guess/Unsure/Sure before reveal. `/progress` lists **overconfident topics**: "Sure" answers graded Again more than 30% of the time over the last 30 reviews per track |
| Elaboration | **Explain it yourself** | A per-module free-text box, saved to `modules.notes`, prompted after the module's check-yourself cards |
| Avoid illusion of competence | **Mastery = recall, not reading** | Module mastery = mean current FSRS retrievability over the module's reviewed cards and quiz questions × coverage (reviewed ÷ total). Levels: Not started (0), Learning (<40%), Familiar (<70%), Proficient (<90%), Mastered (≥90% with coverage ≥80%). Reading only sets `readAt` |

Modules with no cards show "No practice cards yet — contribute", not a mastery level.

---

## 7. Design system

### 7.1 Audit of the current UI
- **Tokens:** `study.html` defines 16 tokens modeled on GitHub's light palette, but has **31 hard-coded hex values**, **no dark mode** and **no responsive rules**.
- **Kept:** the GitHub-familiar look, which suits an audience that lives on GitHub.
- **Fixed:** all three gaps.

**Implementation:** tokens are CSS custom properties in `src/css/tokens.css`, mapped onto Docusaurus's Infima variables (`--ifm-*`). Handbook pages and app pages then share one system. CSS Modules per component; **no second styling framework**. No raw hex values outside `tokens.css`, enforced by stylelint in CI.

**Color** (light / dark; dark values follow GitHub's dark palette, and all text pairs meet WCAG AA 4.5:1):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--c-bg` | `#ffffff` | `#0d1117` | page |
| `--c-surface` | `#f6f8fa` | `#151b23` | cards, panels |
| `--c-surface-2` | `#eaeef2` | `#212830` | hover, inset |
| `--c-border` | `#d0d7de` | `#3d444d` | dividers |
| `--c-text` | `#1f2328` | `#e6edf3` | body |
| `--c-text-muted` | `#57606a` | `#9198a1` | secondary |
| `--c-accent` | `#0969da` | `#4493f8` | links, primary actions, focus ring |
| `--c-success` / `-bg` | `#1a7f37` / `#dafbe1` | `#3fb950` / `#12261e` | correct, Good |
| `--c-warning` / `-bg` | `#9a6700` / `#fff8c5` | `#d29922` / `#272115` | Hard |
| `--c-danger` / `-bg` | `#cf222e` / `#ffebe9` | `#f85149` / `#25171c` | Again, errors |
| `--c-grade-easy` | `#0969da` | `#4493f8` | Easy |
| `--c-mastery-0…4` | 5-step sequential ramp, neutral → accent | same, dark-tuned | mastery meters |

Learning state is **never shown by color alone**. Every grade button and mastery level carries a text label.

**Typography**
- **Fonts:** system UI stack for text, `ui-monospace, SFMono-Regular, Menlo, Consolas` for code. No web fonts, which is fast and works offline.
- **Scale:** 12 · 14 · 16 · 18 · 20 · 24 · 30 · 36.
- **Handbook body:** 17 px, line-height 1.7, max measure 72ch.
- **App UI:** 14–16 px.

**Spacing:** 4 px base. Steps 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64.
**Radius:** 6 (controls), 12 (cards, panels), 999 (pills, badges).
**Elevation:**
- Light mode: 2 levels (`--shadow-1` for cards, `--shadow-2` for dialogs and the bottom bar).
- Dark mode: borders instead of shadows.

**Motion:** 120 ms for state changes, 200 ms for reveals, ease-out. The card reveal is a fade plus slide, never a 3D flip. All motion turns off under `prefers-reduced-motion`.
**Breakpoints:** phone <600 · tablet 600–996 · desktop >996 (Infima's 996). Touch targets ≥44 px.

### 7.2 Components (new)

| Component | Variants / states | Accessibility |
|---|---|---|
| `ReviewCard` | question · revealed · grading · empty queue · offline | Answer region `aria-live="polite"`; focus moves to answer on reveal; Space reveals |
| `GradeBar` | 4 buttons with interval preview; disabled until revealed | Keys 1–4; each button labeled "Good, next in 4 days" |
| `ConfidencePicker` | Guess/Unsure/Sure; hidden if setting off | radiogroup, arrow keys |
| `QuizQuestion` | unanswered · correct · incorrect + explanation | radiogroup; result announced |
| `CodeTabs` | styled Docusaurus Tabs, synced `lang` group | tablist semantics (built in) |
| `CodeWorkspace` | editor (CodeMirror 6, lazy-loaded) · running · output ok/error · offline ("Run needs internet") | editor labeled; Run = Ctrl/⌘+Enter; output `aria-live` |
| `PatternGuess` | hidden · guessed-right · guessed-wrong | select with label |
| `MasteryMeter` | 5 segments + text label + % | `role="meter"` with aria-valuenow/valuetext |
| `PathTimeline` | stage list with per-module status icons + labels | ordered list |
| `ModuleHeader` | role badges, minutes, prerequisites, mastery, pretest CTA | — |
| `RoleBadge`, `EmptyState`, `Toast`, `Dialog` | standard | Dialog traps focus, Esc closes |
| `BottomNav` | phone-only on app routes; active state | `nav` landmark, `aria-current` |

**Process:** before each UI phase ships, run the design plugin's accessibility review (WCAG 2.1 AA) and design critique on the built screens.

---

## 8. Extensibility & scale

### 8.1 Content-type registry
Each practice type lives in `src/core/content-types/<type>/` and provides:
1. a **parser** (mdast → items) used by the build plugin;
2. a **zod schema** for its JSON;
3. a **renderer** component;
4. a **review adapter** saying how its items enter the Today queue and how a result maps to scheduling.

v1 ships three types: `card`, `quiz` and `problem`. A new type, such as system-design prompts, "spot the bug" or ordering exercises, is one new folder with no changes to the queue, store or pipeline.

### 8.2 Extension points (designed for, not built in v1)

| Future capability | Plugs in at |
|---|---|
| Cross-device sync (GitHub repo + fine-grained token, or any backend) | New `ProgressStore` sync adapter that runs export → merge (§4.4). Merge semantics already exist |
| Auto-judged problems | `CodeRunner` + per-language harness templates; `problem` schema gains optional `tests` |
| Offline Python, other runners (Judge0, Piston, Pyodide) | New `CodeRunner` implementation, selected per language |
| AI tutor / answer feedback (bring your own API key, called from the browser) | New panel reading the current card or problem; no store change |
| FSRS parameter optimization | Uses the append-only `reviews` log, which is already kept |
| UI translation | Docusaurus i18n |
| New roles or paths | YAML file in `paths/` only |
| New tracks (EM, FDE, …) | New folder in `content/` only |

### 8.3 Scale targets
- **Content:** handles 500 modules, 10,000 cards and 1,000 problems with no architecture change. Data is per-module lazy JSON, and the manifest stays under 200 KB.
- **Handbook pages:** LCP under 2.5 s on a mid-range phone over 4G.
- **App routes:** under 200 KB gzipped JS, excluding the lazy-loaded editor.
- **Today queue:** builds in under 100 ms for 10,000 card states. One IndexedDB index scan on `due`.

---

## 9. CI/CD & contribution

| Workflow | Trigger | Steps |
|---|---|---|
| `ci.yml` | PR + push | install → typecheck → unit tests (vitest: `core/*`, parsers, merge, mastery) → `content:check` → stylelint → Docusaurus build (`onBrokenLinks: 'throw'`) |
| `deploy.yml` | push to `main` | build → `actions/upload-pages-artifact` → `actions/deploy-pages` |
| `release.yml` | tag `v*` | build → zip the static site → attach to the GitHub Release (runs locally with any static server) |

**`content:check`** fails the PR on any of these:
- frontmatter that doesn't match the schema;
- duplicate `id`s;
- unknown `prerequisites` or path references;
- card or quiz parse errors;
- quiz `answer` out of range.

It also **comments the list of changed or removed card ids** so reviewers can see when progress will reset.

**Contribution kit:**
- `CONTRIBUTING.md` (formats from §4.2, voice and depth guidelines, vendor-neutral rule)
- module and problem templates
- a PR template and issue templates (content error, new module, translation)
- `CODEOWNERS`

Licenses: **MIT for code, CC BY-SA 4.0 for content**.

---

## 10. Security & privacy
- No backend, and nothing leaves the device except code sent to Wandbox on an explicit **Run**. Verified: Wandbox answers cross-origin requests from any site (`access-control-allow-origin: *`). The workspace shows a one-line notice: "Code runs on wandbox.org — don't paste secrets."
- Content HTML is sanitized at build time. Mermaid runs with `securityLevel: 'strict'`. The client never injects unsanitized HTML.
- CSP via meta tag: `connect-src 'self' https://wandbox.org`, scripts from self only. Inline exceptions are limited to what Docusaurus needs, by hash where possible.
- Imported progress files are schema-validated before merging. A bad file is rejected with a message and never partially applied.
- No analytics in v1.

---

## 11. Migration from the current repo

1. **Move the tracks** into `content/` with `git mv`. `claude-certifications/` becomes `content/certifications/claude/`.
2. **Generate frontmatter** for every module with a script. Ids follow the existing `study.html` ids where they exist (`sd-03`-style ids become readable slugs, e.g. `sd-caching`). This is a one-time rename, with no users to migrate yet.
3. **Merge the 6 duplicate case-study pairs** (09–14). Keep the longer file and fold in unique sections from the other.
4. **Convert `study.html` data to markdown with a script:**
   - all **140 problems** in `PROBLEMS` get one file each in `content/problems/`, with the matching Java solution section from `dsa/07-problem-sets/*.md` (about 139 exist). Of these, **24** also get a statement and runnable Java starter (`PROB_INFO`), and **12** get hints (`PROB_EXTRA`). The others ship with solution plus source link and gain statements and starters through content projects;
   - its **73 quiz questions** become `quiz` blocks in the matching module;
   - `11-flashcards.md` already uses the card format;
   - the **5 timed system-design practices** (`DESIGN_PRACTICE`: prompt, timed sections, hints, checklists) become a `## Timed practice` markdown section in case studies 01–05. An interactive timer version is a future content type (§8.1).
5. **Remove** `PROGRESS.md` (the app tracks progress), `TODO.md` (its items become GitHub Issues), and `study.html`, `server.py` and `serve.sh`. Removal happens only once phase 4 reaches parity.
6. **Rewrite `README.md`** as the public landing page: what it is, role paths, links, how to contribute. Update `CLAUDE.md`'s opening and track list to match the platform (five-plus tracks, public, contributor-facing).

---

## 12. Phases (this spec = the platform)

| Phase | Ships | Done when |
|---|---|---|
| 1. Handbook live | Restructure (§11 steps 1–3, 6), Docusaurus, tokens and theme, code tabs, Mermaid, local search, CI + Pages deploy | Site live on Pages, light/dark, usable on phone, CI green |
| 2. Content pipeline | `learning-data` plugin, `remark-cards`, content-type registry, `content:check`, card-id churn comment | JSON emitted for all modules; CI rejects bad content |
| 3. Practice core | ProgressStore (IndexedDB, migrations, export/import/merge), FSRS Today queue, pretest, check yourself, explain-it, mastery, `/progress`, PWA offline | A full review session works offline on an installed phone app |
| 4. Problems | §11 step 4, `/practice`, CodeWorkspace, Wandbox runner, pattern-hidden mode, re-solve ladder; retire `study.html` (§11 step 5) | All 140 problems have pages with Java solutions; the 24 with starters run in the workspace; everything in `study.html` (problems, quizzes, timed practice) exists in the new site; old app deleted |
| 5. Paths & home | `paths/*.yml` for 5 roles, home, `/paths/<role>`, settings, calibration view | Each role lands on a path with real progress |

Each phase ends with unit tests green, the accessibility review and design critique for any new UI, and a deploy.

**Separate content projects** follow this platform, each with its own short spec:
1. Cards for every module, about 10 each; drafted, then human spot-checked.
2. Python solutions for all problems.
3. EM track.
4. FDE track.
5. Student on-ramps.
6. JS/TS, C++ and Go translations, open to contributors.

---

## 13. Decisions made by the designer (check these)

- Docusaurus over Astro Starlight: synced `groupId` tabs, official PWA and Mermaid, React for app pages, contributor familiarity.
- Card syntax `**Q:**/A:` over `<details>` or MDX components: already used in the repo, readable on GitHub, no raw HTML needed.
- Hash-based card ids, with editing a question resetting it: simple and visible in CI. Explicit ids can be added later.
- IndexedDB over localStorage.
- CodeMirror 6 over Monaco: smaller and mobile-friendly.
- Problems run as full stdin/stdout programs; no auto-judging in v1.
- Fixed re-solve ladder (1/7/30 days) rather than FSRS for problems.
- New-card gating by "module opened".
- Bottom tab bar on phones.
- System fonts only.
- MIT + CC BY-SA 4.0.
- Role paths defined only in `paths/*.yml`; no `roles` frontmatter.
- Quizzes are FSRS-scheduled and count toward mastery.
- Problems: full-program starters, no stdin contract, no output comparison in v1. Phase 4 migrates all 140 problems; Python is a content project.
- Timed system-design practice becomes markdown in v1; the interactive timer is a future content type.

## 14. Left to the builder
- Exact Docusaurus 3.x minor version, package manager, and plugin package choices (local search plugin, PWA plugin, CodeMirror wrapper, IndexedDB helper).
- Whether `.md` files need `markdown.format: 'detect'` to avoid MDX v3 parse errors in existing content (expected: yes).
- Build-time syntax highlighting approach for JSON-embedded HTML.
- CSP hashes for Docusaurus inline scripts.
- Exact mastery-ramp color values (must pass AA against surfaces and be distinguishable without color via labels).
- Wandbox compiler names per language.
