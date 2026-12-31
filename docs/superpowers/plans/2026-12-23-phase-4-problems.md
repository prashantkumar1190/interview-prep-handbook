# Phase 4: Practice Problems — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every one of the 140 DSA problems has its own page. The 24 with starter code can be written and run in the browser. Solved problems come back for re-solving on a 1/7/30-day ladder. A pattern-hidden mode trains recognising which technique a problem needs.

**Architecture:**
- **Problem pages:** each problem is a markdown doc in `content/dsa/10-problems/<id>.md`, so it reads on GitHub and the site renders it like any page.
  - A `remark-problem` plugin turns its Hints, Approach and Solution sections into reveal-on-demand components, and places the workspace slot between them.
  - The `learning-data` plugin also emits `data/problems/<id>.json`, holding starters and examples, plus a `problems[]` list in the manifest.
- **Code runner:** `src/core/runner` defines a `CodeRunner` interface. The Wandbox implementation runs code on explicit **Run** only.
- **Workspace:** CodeMirror 6, lazy-loaded so it never counts toward page weight. Drafts, attempts and the re-solve ladder live in a new IndexedDB `problems` store (schema v2), included in export/import.
- **Pages:** `/practice` lists and filters problems. Today interleaves due re-solves with cards. Progress adds problems solved and pattern-guess accuracy.

**Tech Stack:**
- Existing: Docusaurus 3.10.2, React 19, TypeScript, idb, zod, ts-fsrs, vitest, Playwright + axe.
- Added: `codemirror` 6 with `@codemirror/lang-java`, `lang-python`, `lang-cpp`, `lang-javascript` and `lang-go`, exact versions.

**Spec:** `docs/superpowers/specs/2026-12-22-learning-platform-design.md`. Sections:
- §4.2 Problems content model
- §4.3 pipeline
- §4.4 `problems` store
- §5 routes and workspace sketch
- §6 pattern-hidden mode and re-solve ladder
- §7.2 `CodeWorkspace` and `PatternGuess`
- §10 security and CSP
- §11 steps 4–5
- §12 phase 4 ("done when")

## Rulings against the spec (decided here; check these)

1. **Location:** problems live in `content/dsa/10-problems/<id>.md`, not `content/problems/<pattern>/<slug>.md`.
   - Inside the DSA track, the existing frontmatter, sidebar and track machinery work unchanged.
   - A flat folder means the URL, breadcrumb and file path never reveal the pattern, which pattern-hidden mode needs.
2. **One page per problem, no separate `/practice/<id>` route:** the problem doc page at `/learn/dsa/problems/<id>/` *is* the workspace, injected by the existing DocItem wrapper. `/practice` is the list. This reuses search, offline precache, the edit link and code tabs.
3. **Single source per problem:** each problem's section moves out of `dsa/07-problem-sets/*.md` into its own file. Problem-set pages keep their pattern teaching (core idea, templates, tips) and gain a linked "Problems" table. Without this, every solution would exist twice and drift apart.
4. **Own-words statements:** no problem statement is pasted from another site.
   - The 24 problems that `study.html` had full statements for are rewritten in our words, keeping the examples and constraints, which are facts.
   - The other 116 use the problem-set page's existing one-line `**Problem:**` summary, already in our words. So all 140 get a statement, not just a source link.
5. **Example check, not a judge:** `study.html` compared output with expected values. For parity, when a problem has example outputs and the run produces output, the workspace compares stdout lines with the examples in order, ignoring whitespace, and shows ✓ or ✗ per example. There are no hidden tests and no verdict on the solution (§4.2 still holds: no stdin contract).
6. **Problem JSON carries only what the client needs:** starters, examples, title, difficulty and patterns. Solutions render on the page and stay out of the JSON (§4.3 listed them; nothing reads them).
7. **Problem ids:** kebab case of the title (`contains-duplicate`), not `study.html`'s abbreviations (`p-contains-dup`). Nothing stored uses the old ids.
8. **`TODO.md`:** it is a personal job-search list (resume, personal stories, named companies), so it is **not** turned into public GitHub issues automatically. Task 9 asks the user. `PROGRESS.md` is deleted (§11 step 5).

## Global Constraints

- **Supported languages** (same as `remark-code-tabs` LANGS): `python`, `java`, `ts`, `js`, `cpp`, `go`. Phase 4 ships Java starters only; Python is a content project (§12). The workspace offers whatever starters a problem has.
- **Wandbox compilers:** Java `openjdk-jdk-22+36`. For the others, use the newest non-`head` version listed in `https://wandbox.org/api/list.json` at implementation time, and record the choice in the ledger.
  - Run timeout: 30 s (AbortController).
  - Output shown is capped at 64 KB per stream, with a "(output truncated)" note.
- **Re-solve ladder** (§6):
  - *Solved* moves `ladderStep` from s to s+1 and schedules the next re-solve [1, 7, 30] days out (s+1 = 1, 2, 3), at the start of that local day.
  - *Solved* at step 3 marks the problem `mastered`, with no further re-solves.
  - *Couldn't solve* sets the step to 0 and the next re-solve to +1 day.
  - Re-solves start from a **blank editor** (the starter), with the previous code available but collapsed.
- **Pattern-hidden mode** (`settings.patternHidden`, default off): before the user picks a guess, no pattern is visible anywhere, including tags, hints, the `/practice` row and filters, the page title and the Today item.
  - A guess is correct if it is any of the problem's patterns.
  - Every guess is logged in `patternGuesses`.
- **Patterns:** a fixed list in `website/scripts/patterns.json`, the 17 `study.html` categories as kebab slugs with labels (`arrays-hashing`: "Arrays & Hashing", …). `content:check` rejects unknown patterns.
- **Privacy notice:** the workspace always shows "Code runs on wandbox.org — don't paste secrets." (§10). Nothing is sent before an explicit Run.
- **CSP** (§10): `connect-src 'self' https://wandbox.org`; scripts from self plus SHA-256 hashes of the inline scripts in each built page; `style-src 'self' 'unsafe-inline'` (Mermaid and Docusaurus inline styles); `worker-src 'self'`.
- **Unchanged from phases 2+3:**
  - No raw hex outside `tokens.css`.
  - AA contrast, 44 px touch targets, and state never shown by colour alone.
  - Output and HTML from runs are shown as **text**, never as HTML.
  - Never change existing `id`/`slug` values.
  - Branch `phase-4-problems`; PR with `check` green; confirm the git identity before each commit; no co-author lines; merging needs the user's OK.

## Review Focus

1. **Code runner down, slow or offline:** a readable message, Run re-enabled afterwards, the draft untouched. → Task 6 e2e `runner failure keeps the draft and says why` (route-mocked 500, a 30 s timeout via fake clock, and `context.setOffline`).
2. **Pattern leaking in hidden mode:** no pattern text in the DOM of the problem page, the `/practice` list or the Today item before a guess. → Task 7 e2e `hidden mode reveals no pattern before a guess` (asserts no pattern label appears in `document.body.innerText` and none in `title`).
3. **Losing a draft:** reload mid-edit, switching language, opening a due re-solve. The previous code is never overwritten until the user types. → Task 6 e2e `drafts survive reload and re-solve starts blank`.
4. **Old export file, or two devices:** a v1 file imports into the v2 app. Merging problems keeps both devices' attempts and pattern guesses, and the newer draft per language. → Task 1 unit `imports a v1 file` and `merges problems field by field`.
5. **Hostile or huge output:** stdout containing `<img src=x onerror=alert(1)>` shows literally; 1 MB of output is truncated, not frozen. → Task 6 e2e `output is text and capped`.

---

## File map

```
content/dsa/10-problems/README.md, <id>.md ×140      Task 3
content/dsa/07-problem-sets/*.md                      Task 3 (slimmed to pattern overviews + Problems table)
content/system-design/08-case-studies/0[1-5]-*.md     Task 9 (## Timed practice)
website/scripts/patterns.json                         Task 2
website/scripts/frontmatter.mjs                       Task 2 (problem id/slug rule)
website/src/core/content-types/problem/{parse,types}.ts  Task 2
website/scripts/learning/loadContent.ts               Task 2 (problems[] + JSON)
website/plugins/learning-data/index.ts                Task 2
website/plugins/remark-problem/index.ts               Task 4
website/src/core/problems/ladder.ts                   Task 1
website/src/core/store/{types,schema,merge,idb}.ts    Task 1 (schema v2)
website/src/core/runner/{types,wandbox,compare}.ts    Task 5
website/src/core/srs/queue.ts                         Task 8 (interleave)
website/src/components/{CodeWorkspace,Hints,Reveal,ProblemHeader,PatternGuess,ResolveCard}/   Tasks 4, 6, 7, 8
website/src/theme/DocItem/Content/index.tsx           Task 4 (problem branch)
website/src/pages/practice.tsx                        Task 7
website/src/pages/today.tsx, progress.tsx             Task 8
website/plugins/csp/index.ts                          Task 10
```

---

### Task 1: Problems store, schema v2, re-solve ladder

**Files:** `src/core/problems/ladder.ts`, `src/core/store/{types,schema,merge,idb}.ts`. Tests: `test/core/ladder.test.ts`, `test/core/store.test.ts`.

**Interfaces (produces):**
```ts
type Lang = 'python' | 'java' | 'ts' | 'js' | 'cpp' | 'go';
interface ProblemAttempt { ts: number; outcome: 'solved' | 'failed'; lang: Lang }
interface PatternGuessLog { ts: number; guess: string; correct: boolean }
interface ProblemRecord {
  id: string; status: 'attempted' | 'solved' | 'mastered'; ladderStep: 0 | 1 | 2 | 3;
  nextResolveAt?: number; attempts: ProblemAttempt[]; code: Partial<Record<Lang, string>>;
  patternGuesses: PatternGuessLog[]; updatedAt: number;
}
recordOutcome(prev: ProblemRecord | undefined, id: string, outcome: 'solved' | 'failed', lang: Lang, now: number): ProblemRecord
isDue(rec: ProblemRecord, now: number): boolean
// ProgressStore gains: getProblem(id), putProblem(rec), allProblems(), dueProblems(now)
// Settings gains: patternHidden: boolean (default false); ExportFile gains problems: ProblemRecord[]
// SCHEMA_VERSION = 2; MIGRATIONS[1] creates the 'problems' store (keyPath id, index nextResolveAt)
```

- [ ] **Step 1: Failing tests.**
  - `ladder.test.ts` (TZ=America/New_York), with `now` = 2027-01-10 15:00 local:
    - First solve → step 1, due 2027-01-11 00:00.
    - Then solved → step 2, +7 days. Then → step 3, +30 days. Then → `mastered` with no `nextResolveAt`.
    - Failed at step 2 → step 0, due the next local midnight, status unchanged if it was solved (`solved` stays `solved`).
    - Failed on a first attempt → status `attempted`.
    - Every outcome appends an attempt.
  - `store.test.ts`:
    - `put/get/dueProblems` round-trip, due oldest first.
    - `upgrades a v1 database without losing data`: create a v1 db with a card and a module, reopen with the current code, and the card and module are intact and the `problems` store exists.
    - `imports a v1 file`: a `schemaVersion: 1` file with no `problems` imports OK.
    - `merges problems field by field`:
      - Two records for the same id. The newer wins `status`, `ladderStep` and `nextResolveAt`.
      - `attempts` and `patternGuesses` are a union de-duplicated by `ts`.
      - `code` per language takes the newer record's value, else the older one's.
    - Settings without `patternHidden` read as `false`.
- [ ] **Step 2: Run** `npx vitest run test/core`. Expected: FAIL.
- [ ] **Step 3: Implement.** `ExportFileSchema`: `problems` optional (default `[]`) and `settings.patternHidden` optional. A file with schemaVersion 1 or 2 is accepted.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: problems store (schema v2) and re-solve ladder`

---

### Task 2: Problem content type and pipeline

**Files:** `scripts/patterns.json`, `scripts/frontmatter.mjs`, `src/core/content-types/problem/{types,parse}.ts`, `registry.ts`, `scripts/learning/loadContent.ts`, `plugins/learning-data/index.ts`. Tests: `test/core/content-types.test.ts`, `test/learning-data.test.ts`, `test/frontmatter.test.ts`.

**Problem file format** (also documented in CONTRIBUTING, Task 11):
````markdown
---
id: two-sum            # generated: file name
slug: /dsa/problems/two-sum
difficulty: easy       # easy | medium | hard
patterns: [arrays-hashing]
lists: []              # optional
source: https://…      # optional
---
# Two Sum
## Problem            (required)
## Examples           ```input / ```output pairs, in order (optional)
## Constraints        list (optional)
## Hints              ordered list (optional)
## Approach           (optional)
## Complexity         (optional)
## Solution           one fenced block per language (required)
## Starter code       ```java starter blocks: full runnable programs (optional)
## Follow-ups         list (optional)
````

**Interfaces (produces):**
```ts
interface ProblemData { id; title; difficulty: 'easy'|'medium'|'hard'; patterns: string[]; permalink;
  examples: {input: string; output: string}[]; starters: Partial<Record<Lang, string>> }
interface ManifestProblem { id; title; difficulty; patterns: string[]; lists: string[]; permalink; hasStarter: boolean }
// Manifest gains problems: ManifestProblem[]; problem docs are NOT in modules[]
// parseProblem(root, frontMatter) → {data: ProblemData, errors: ParseError[]}
```

- [ ] **Step 1: Failing tests.**
  - `frontmatter.test.ts`: `deriveMeta('dsa/10-problems/two-sum.md', …)` gives id `two-sum` and slug `/dsa/problems/two-sum`. The folder README keeps the module rule.
  - `content-types.test.ts`, on fixture markdown, asserting exact messages with line numbers:
    - Parses examples in order and starters by language.
    - Errors on: a missing `## Problem`, a missing `## Solution`, an `input` block without its `output`, a starter in an unsupported language, an unknown pattern, and a difficulty outside the enum.
  - `learning-data.test.ts`:
    - A problem fixture goes into `manifest.problems` (not `modules`) and its JSON has no solution text.
    - The real content now yields `problems.length === 0`; Task 3 raises this to 140.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A file is a problem when it is under `dsa/10-problems/` and is not `README.md`.
  - `content:check` prints "content OK: N files, X cards, Y quizzes, Z problems".
- [ ] **Step 4: Run** `npm test && npm run content:check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: problem content type in the learning-data pipeline`

---

### Task 3: Migrate the 140 problems (§11 step 4)

**Files:** `content/dsa/10-problems/` (README plus 140 files), `content/dsa/07-problem-sets/01–17*.md`. Script: one-time, in the scratchpad, reading `git show 2550b52^:study.html`.

- [ ] **Step 1: Failing test** in `learning-data.test.ts`, `migrated problems`:
  - 140 problems, all 17 patterns used.
  - 24 with a Java starter and examples; 12 with hints.
  - Every problem has a statement and at least one Java solution.
  - Card and quiz counts unchanged (72 / 73).
- [ ] **Step 2: Write the migration script.**
  - Match each `PROBLEMS` item to its problem-set section by normalised heading, plus an explicit alias table for the 47 renamed headings (for example "Two Sum II" → "Two Sum II — Input Array Is Sorted"). The script fails on any unmatched name.
  - Each section's blockquote notes and `**Approach:**` text become `## Approach`, its code blocks become `## Solution`, and its `**Problem:**` line becomes `## Problem`.
  - The 24 `PROB_INFO` problems get examples, constraints and the Java starter under `## Starter code`.
  - The 12 `PROB_EXTRA` problems get hints, complexity and follow-ups.
  - `patterns` = the study.html category; difficulty E/M/H → easy/medium/hard.
- [ ] **Step 3: Rewrite the 24 full statements in our own words** (Ruling 4) by hand after the script runs. Keep examples and constraints exactly.
- [ ] **Step 4: Slim the problem-set pages.** Remove each migrated section and add `## Problems`: a table of title (linked to `../10-problems/<id>.md`) and difficulty, in the original order. Keep every non-problem section. Run `grep -rn "problem-sets/.*#" content` and fix any links to removed anchors.
- [ ] **Step 5: Fidelity check (script).**
  - Every fenced code block removed from the problem-set pages appears verbatim in exactly one problem file.
  - Every `PROB_INFO` starter appears verbatim.
  - Ledger the counts.
- [ ] **Step 6: Run** `node scripts/frontmatter.mjs ../content && npm test && npm run content:check && npm run build`. Expected: PASS with 140 problems, and no broken links or anchors.
- [ ] **Step 7: Commit** `content: one page per DSA problem (140), problem sets link to them`

---

### Task 4: Problem pages

**Files:** `plugins/remark-problem/index.ts`, `src/components/{Hints,Reveal,ProblemHeader}/`, `src/theme/DocItem/Content/index.tsx`, `docusaurus.config.ts` (sidebar generator). Tests: `test/remark-problem.test.ts`, `e2e/problem-page.spec.ts`.

- [ ] **Step 1: Failing tests.**
  - `remark-problem.test.ts`, for problem docs only (it leaves other docs untouched):
    - `## Hints` list → `<Hints items={[html…]}>`.
    - `## Starter code` section removed from the page.
    - `<ProblemWorkspace/>` inserted before `## Approach` (or after Hints, or at the end).
    - Approach, Complexity and Solution wrapped in `<Reveal label="Show approach and solution">`.
  - `problem-page.spec.ts`:
    - `/learn/dsa/problems/two-sum/` shows the title, difficulty as text, pattern tags, and hints revealed one at a time ("Show hint 1 of 3").
    - The solution is collapsed until "Show approach and solution" is clicked.
    - The page is absent from the sidebar, and the DSA "Problems" category links to its README.
    - Problem-set pages link to problem pages.
    - axe passes, light and dark.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The DocItem wrapper branches on `frontMatter.difficulty`: problems get `ProblemHeader` instead of `ModuleHeader`.
  - A `sidebarItemsGenerator` filters out problem docs.
  - `Reveal` is `<details>` styled like `PageCard`.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: problem pages with progressive hints and hidden solutions`

---

### Task 5: Code runner

**Files:** `src/core/runner/{types,wandbox,compare}.ts`. Test: `test/core/runner.test.ts`, which mocks `fetch` (the external service is the one unavoidable mock).

**Interfaces (produces):**
```ts
interface RunRequest { lang: Lang; code: string; stdin?: string; signal?: AbortSignal }
interface RunResult { stdout: string; stderr: string; exitCode: number | null; ms: number; truncated: boolean }
interface CodeRunner { run(req: RunRequest): Promise<RunResult> }   // throws RunnerError {message: user-facing}
export const wandbox: CodeRunner
compareExamples(stdout: string, examples: {output: string}[]): {expected: string; actual: string | null; pass: boolean}[]
```

- [ ] **Step 1: Failing tests.**
  - The request body has the right compiler per language.
  - `program_output`, `program_error` and `compiler_error` map to the result; `status` maps to `exitCode`.
  - HTTP 500 → `RunnerError` "The code runner (wandbox.org) returned an error. Try again in a moment."
  - Network failure → "Couldn't reach the code runner (wandbox.org). Check your connection."
  - Abort after 30 s → "The run took longer than 30 seconds and was stopped."
  - Output over 64 KB → truncated with `truncated: true`.
  - `compareExamples`: whitespace-insensitive; a missing line → `actual: null`, fail; extra lines are ignored.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: Wandbox code runner and example comparison`

---

### Task 6: Code workspace

**Files:** `src/components/CodeWorkspace/` (CodeMirror, lazy via `React.lazy`), the `ProblemWorkspace` MDX component, `package.json`. Test: `e2e/workspace.spec.ts`. Every test intercepts `https://wandbox.org/api/compile.json` with `page.route`; CI never calls the real service.

- [ ] **Step 1: Failing e2e.**
  - `runs the starter and checks examples`:
    - Load Two Sum. The editor holds the Java starter.
    - Ctrl+Enter runs it (mock returns `[0, 1]\n[1, 2]`). Output shows both lines, plus "Example 1 ✓", "Example 2 ✓" and the time.
    - The notice "Code runs on wandbox.org — don't paste secrets." is visible.
  - `runner failure keeps the draft and says why` (Review Focus 1):
    - Type, then the mock returns 500: the message shows, Run is enabled again, and the editor text is unchanged.
    - Offline: Run is disabled with "Run needs internet".
  - `drafts survive reload and re-solve starts blank` (Review Focus 3):
    - Type, wait 1 s, reload: the draft is restored.
    - Click "Solved" → "Solved — re-solve tomorrow".
    - Advance the clock a day (`page.clock`): the editor holds the starter, and "Your previous solution" is collapsed and contains the draft.
  - `output is text and capped` (Review Focus 5): the mock returns `<img src=x onerror=alert(1)>` and 1 MB of text. The literal text shows, no dialog fires, and "(output truncated)" appears.
  - `Couldn't solve` schedules tomorrow.
  - Keyboard only: the editor is reachable by Tab and exits with Esc, then Tab.
  - axe passes, light and dark, phone and desktop.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Layout:** stacked on phones; editor beside the output from 997 px wide.
  - **Language:** the picker shows only languages with starters. When the reader's preferred language has none, show "No Python starter yet — contribute" linking to the edit URL.
  - **Saving:** drafts autosave to `code[lang]` 1 s after typing stops.
  - **Theme:** `EditorView.theme` uses token CSS variables only.
  - **Size:** the workspace chunk is lazy and loads when the slot scrolls into view or on focus.
- [ ] **Step 4: Run** the full suite. Expected: PASS. Ledger the workspace chunk size, gzipped.
- [ ] **Step 5: Commit** `feat: in-browser code workspace with drafts and the re-solve ladder`

---

### Task 7: `/practice` and pattern-hidden mode

**Files:** `src/pages/practice.tsx`, `src/components/PatternGuess/`, `ProblemHeader`, `Hints`, BottomNav and navbar. Test: `e2e/practice.spec.ts`.

- [ ] **Step 1: Failing e2e.**
  - `/practice` lists 140 problems. Filters work and combine:
    - pattern (select)
    - difficulty ("Easy", "Medium", "Hard" toggle buttons with `aria-pressed`)
    - status (all / not started / due / solved)
    - title search
  - The count "Showing 9 of 140" updates as filters change.
  - The list and language filters (§5) render only once any problem has `lists` or a non-Java starter; none do yet. A unit-level check on the filter builder covers this.
  - Rows show difficulty and status as text, plus "Runs in browser" for problems with starters.
  - `hidden mode reveals no pattern before a guess` (Review Focus 2):
    - Turn on "Hide patterns". The pattern filter and tags are gone from `/practice`.
    - On Two Sum, no pattern label is in `document.body.innerText`, and hints say "Guess the pattern to unlock hints".
    - Pick "Two Pointers" in the "Which pattern fits?" select: "Not quite — it's Arrays & Hashing", and tags and hints appear.
    - The guess is stored as incorrect.
  - The setting persists across reload.
  - Practice appears in the navbar and the phone BottomNav (Today, Learn, Practice, Progress).
  - axe passes.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run** the full suite. Expected: PASS, and `/practice` is under 200 KB gzipped JS.
- [ ] **Step 5: Commit** `feat: practice list with filters and pattern-hidden mode`

---

### Task 8: Today and Progress

**Files:** `src/core/srs/queue.ts` (`interleave`), `src/components/ResolveCard/`, `src/pages/today.tsx`, `src/pages/progress.tsx`. Tests: `test/core/srs.test.ts`, `e2e/today.spec.ts`, `e2e/progress.spec.ts`.

- [ ] **Step 1: Failing tests.**
  - `interleave(cards, extras, seed)` spreads extras evenly and deterministically, never adjacent while cards remain, and keeps card order.
  - Today with one due re-solve: the item reads "Re-solve · Two Sum · easy" (no pattern) with "Open workspace", and "Later" moves it to the end.
  - Empty states count re-solves.
  - Progress gains a Problems section:
    - "3 of 140 solved · 1 due".
    - Per-pattern guess accuracy ("Arrays & Hashing: 2 of 3 right") once any guess exists.
    - Export includes problems.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: problem re-solves in Today, problem stats in Progress`

---

### Task 9: Timed practice and retiring the old app (§11 steps 4–5)

**Files:** `content/system-design/08-case-studies/01–05`, `PROGRESS.md`, `TODO.md`. Test: `learning-data.test.ts` `timed practice`.

- [ ] **Step 1: Failing test.** Case studies 01–05 each have `## Timed practice` with the prompt and one `### <Section> (N min)` per `DESIGN_PRACTICE` section: a hint paragraph and a `- [ ]` checklist.
- [ ] **Step 2: Convert `DESIGN_PRACTICE`** with a scratchpad script. The checklist text stays exactly as it was. Strip company-specific comparisons ("like bit.ly" becomes "a URL shortening service"; vendor-neutral rule).
- [ ] **Step 3: Parity check.** List every `study.html` feature (problems and statements, starters and run, hints, complexity reveal, follow-ups, example tests, quizzes, flashcards, timed practice, progress) and point to where each now lives. Ledger the table.
- [ ] **Step 4:** Delete `PROGRESS.md`. **Ask the user** what to do with `TODO.md` (Ruling 8) and do what they say.
- [ ] **Step 5: Run** the full suite. **Commit** `content: timed system-design practice; retire study.html leftovers`

---

### Task 10: CSP and the size budget in CI

**Files:** `plugins/csp/index.ts` (`postBuild`: for every built HTML file, hash its inline scripts and insert the `<meta http-equiv="Content-Security-Policy">` as the first child of `<head>`), `e2e/site.spec.ts`, `e2e/budget.spec.ts`.

- [ ] **Step 1: Failing e2e.**
  - Across the `site.spec` page list, plus `/today`, `/practice`, `/progress` and a problem page with a mocked run, no `securitypolicyviolation` event fires, and the page has the CSP meta with `connect-src 'self' https://wandbox.org`.
  - `budget.spec`: the JS that `/today`, `/practice` and `/progress` execute (resourceType script) is under 200 KB gzipped, measured from `build/`.
- [ ] **Step 2: Run.** Expected: FAIL (no CSP; the budget test passes only if already under budget, so confirm it fails by temporarily setting the limit to 150 KB, then restore).
- [ ] **Step 3: Implement.** **Step 4: Run** the full suite, plus the offline spec (the service worker must still register under CSP). Expected: PASS.
- [ ] **Step 5: Commit** `feat: content security policy and JS budget check`

---

### Task 11: Review, docs, ship

- [ ] **Step 1:** Screenshot `/practice` (normal and hidden), a problem page (hints, workspace idle, running, output with ✓/✗, error, offline), Today with a re-solve, and Progress problems. Use phone and desktop sizes, light and dark.
- [ ] **Step 2:** Run the `design:accessibility-review` and `design:design-critique` frameworks on them. Fix Critical/Major findings RED→GREEN with e2e assertions; ledger minors.
- [ ] **Step 3: Docs.**
  - CONTRIBUTING: the problem format, starters as full programs that print one line per example, and own-words statements.
  - README: the Practice section and checks table.
  - CLAUDE.md: the problem rules.
- [ ] **Step 4:** Full suite (`npm test`, `content:check`, typecheck, lint, build, e2e). Push, open the PR, CI green. **Ask the user before merging.** After the merge: watch the deploy, then run a live Wandbox smoke test by hand (Two Sum starter on the real site) and the offline spec against the live site.

---

## Out of scope

- Python (and other) starters and solutions for all problems: content project 2.
- Hidden test cases and real judging (§8 extension).
- An interactive timer for system-design practice (future content type).
- Phase 5: role paths, settings page, calibration view.
- The 10 deferred minors from the phase 2+3 review (separate follow-up).
