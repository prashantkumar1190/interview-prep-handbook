# Practice Redesign ("Workbench") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the practice screens (problem page, home, `/practice`, today, progress, a new quiz hub) as one compact "Workbench" design: problem and editor side by side, home as today's plan, practice as a grouped roadmap.

**Architecture:** A small design-system layer (tokens, self-hosted IBM Plex, shared `ui/` components) underneath. The problem doc page becomes a full-width two-pane Workbench: `remark-problem` emits panes, and a React context shares the problem record between the header's outcome buttons and the editor. Today's queue building moves into one loader that `/today`, home and the top bar share.

**Tech Stack:** Docusaurus 3.10, React 19, TypeScript, CodeMirror 6, IndexedDB (idb) with zod, vitest, Playwright and axe, `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono`.

**Spec:** `docs/superpowers/specs/2026-12-31-practice-redesign-design.md`. Mockups: `docs/superpowers/specs/assets/2026-12-31-practice-redesign-mockups.html`.

## Global Constraints

- **Branch and git rules:**
  - Branch `phase-4-5-practice-redesign`; PR with the CI `check` green; squash merge only after the user's OK.
  - Check `git config user.email` = prashantkumar1190@gmail.com before every commit; no Co-Authored-By lines.
- **JS budget:** under 200 KB gzipped for `/today`, `/practice`, `/progress` and `/` (`e2e/budget.spec.ts`).
- **CSP must keep working:** `connect-src 'self' https://wandbox.org`; `font-src 'self' data:`; no Google Fonts or other external origins. Offline (PWA) must keep working: `e2e/offline.spec.ts` stays green.
- **Pattern-hidden mode:** no pattern visible before a guess on problem pages, `/practice` rows and filters, the page title, and Today/Home queue items. All existing leak tests stay green or are rewritten to assert the same rule on the new markup.
- **Accessibility:** AA contrast (`test/tokens.test.ts`); ≥44 px targets under `(pointer: coarse)` or below 997 px; visible focus; state never shown by colour alone; axe passes in light and dark.
- **Content rules:** no raw hex outside `src/css/tokens.css` (stylelint); never change frontmatter `id`/`slug`; card and quiz question text unchanged; content vendor-neutral.
- **Problem data:** problem JSON never ships approach or solution text. Statement, hints and solution stay in the problem page's server HTML (search, no-JS).
- **Visual values:**
  - Accent (light) `#3346d3`. Dark accent: pick one that passes AA on `bg` and `surface`, and record it in the ledger.
  - Fonts: IBM Plex Sans for the UI and reading, IBM Plex Mono for code, both self-hosted.
  - Reading pages keep a 17 px body and their 72ch measure.
  - App UI scale is 12 / 13 / 14 / 16 / 20 / 24 px.
- **Layout:** desktop Workbench from 997 px wide; below that, phone/tablet tabs.
- **Data changes (only these):** `ProblemRecord.notes?: string` (merge: the newer record wins) and `ModuleRecord.lastOpenedAt?: number` (merge: the later value wins). Both optional in zod, with no IndexedDB version bump.
- **Top-bar counts:**
  - **done** = review logs since the start of the local day + problem attempts since the start of the local day.
  - **left** = cards due now + new cards still allowed today + problems due for re-solve (the inputs `/today` uses, without in-session requeues).
  - **total** = done + left.
  - The badge shows **left**. Counts appear only on app screens: `/`, `/today`, `/practice`, `/progress`, `/quiz` and problem pages.
- **`/practice`:**
  - Groups follow `scripts/patterns.json` order; within a group, easy → medium → hard, then title.
  - In hidden mode the list is **flat**, sorted by difficulty then title.
  - The checkbox is ticked when the status is solved or mastered (including due again). Ticking records Solved via `recordOutcome`. A ticked box cannot be unticked.
- **Quiz hub answers store nothing.**

## Review Focus

1. **Deep links into a closed tab:** a search result or link to `#approach`, `#hints` or `#follow-ups` on a problem page opens the tab holding that heading and scrolls to it, so the reader doesn't land on Problem with nothing highlighted. Owned by Task 5 e2e `hash opens the tab holding the heading`.
2. **The other 116 problems** (no starter; 128 have no hints): the Workbench still looks complete. There is no empty Hints tab, the right pane shows the no-starter note, and the outcome works from the header. Owned by Task 6 e2e `no-starter problem is a complete workbench`.
3. **Small laptop (1280×800, and 1024×768) with long code lines:** Run, the result summary and Solved are all visible without scrolling the page; long lines scroll inside the editor, never wrap, and never widen the page. Owned by Task 6 e2e `fits a 1280x800 screen`.
4. **A first visit, or storage blocked:** home, the top bar and practice render zero states without throwing; the badge simply doesn't appear. Owned by Task 4 e2e `top bar survives blocked storage` and Task 8 e2e `home first visit`.
5. **Shortcuts while typing:** pressing `H` or `S` in the editor, the notes or the search box types the letter, and nothing is recorded or revealed. Owned by Task 6 e2e `shortcuts never fire while typing`.

---

### Task 1: Design-system foundation

**Files:**
- Modify: `src/css/tokens.css`, `src/css/custom.css`, `package.json` (add the `@fontsource` packages), `docusaurus.config.ts` (theme-color meta → new accent)
- Create: `src/components/ui/{Button,Pill,SegmentedControl,Tabs,ProgressBar,Kbd,Card}.tsx`, `src/components/ui/ui.module.css`, `src/components/ui/index.ts`
- Test: `test/tokens.test.ts`, `test/ui-tabs.test.tsx`, `e2e/site.spec.ts`

**Interfaces:**
- Produces, from `src/components/ui/index.ts`:
  - `Button(props: ButtonHTMLAttributes & {variant?: 'primary' | 'secondary'; kbd?: string})`
  - `Pill({tone, children}: {tone: 'easy' | 'medium' | 'hard' | 'success' | 'danger' | 'neutral'; children: ReactNode})`
  - `SegmentedControl<T extends string>({label, options, value, onChange, multi}: {label: string; options: {value: T; label: string}[]; value: T | Set<T>; onChange(v: T | Set<T>): void; multi?: boolean})`, rendering a group of `aria-pressed` buttons
  - `Tabs({label, tabs, selected, onSelect}: {label: string; tabs: {id: string; label: string; content: ReactNode}[]; selected: string; onSelect(id: string): void})`, using the ARIA tabs pattern: arrow keys move, Home/End jump, and panels are `role=tabpanel` with `aria-labelledby`. All panels stay mounted (hidden with `hidden`), so their content stays in the DOM and SSR.
  - `ProgressBar({value, label}: {value: number /* 0..1 */; label: string})`, rendering `role=progressbar` with aria values
  - `Kbd({children})`
  - `Card({as, children, className})`
- Produces new tokens:
  - type: `--text-xs` 12px, `--text-sm` 13px, `--text-md` 14px, `--text-lg` 16px, `--text-xl` 20px, `--text-2xl` 24px
  - row height: `--row-h` 36px, and 44px under `(pointer: coarse)`
  - fonts: `--font-sans: 'IBM Plex Sans', system-ui, …` and `--font-mono: 'IBM Plex Mono', ui-monospace, …`

- [ ] **Step 1: Failing tests.**
  - `tokens.test.ts`: `light accent is #3346d3`; add `['accent', 'surface-2']` to the AA pairs.
  - `ui-tabs.test.tsx` (vitest plus `react-dom/server` and a jsdom render, following how existing tests render if any; otherwise add `@testing-library/react` as a devDependency): ArrowRight moves the selection from the first to the second tab; every panel is in the markup; the selected tab has `aria-selected=true`.
  - `site.spec.ts`: on a reading page, `getComputedStyle(body).fontFamily` starts with `"IBM Plex Sans"`, and no request goes to any origin other than the site's.
- [ ] **Step 2: Run.** `npm test` and `npx playwright test e2e/site.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Install `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` and import their latin weights (400, 500, 600 and 400, 500) from `custom.css`; webpack emits them as same-origin assets.
  - Set the accent and dark accent.
  - Build the components with the tokens only.
  - Reading pages stay at 17 px.
- [ ] **Step 4: Run** the full suite (`npm test`, typecheck, `lint:css`, build, `npx playwright test`). Expected: PASS, including csp, offline and budget.
- [ ] **Step 5: Commit** `feat: design tokens, IBM Plex, shared UI components`

### Task 2: Store additions

**Files:** `src/core/store/{types,schema,merge}.ts`, `src/data/useModulePractice.ts`. Test: `test/core/store.test.ts`.

**Interfaces:**
- Produces: `ProblemRecord.notes?: string` and `ModuleRecord.lastOpenedAt?: number`.
- `useModulePractice` writes `lastOpenedAt = now` on every page visit (keeping `readAt` set once).

- [ ] **Step 1: Failing tests:**
  - `imports an export without notes or lastOpenedAt`
  - `merge keeps the newer problem's notes`
  - `merge keeps the later lastOpenedAt`
  - `notes round-trip through export and import`
- [ ] **Step 2: Run** `npx vitest run test/core/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the fields, the zod optionals and the merge rules. In `useModulePractice`, write on every visit without re-rendering the page.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: problem notes and module last-opened in the store`

### Task 3: Shared today plan and counts

**Files:**
- Create: `src/core/srs/today.ts`, `src/data/todayPlan.ts`
- Modify: `src/pages/today.tsx` (use the loader; behaviour unchanged)
- Test: `test/core/srs.test.ts`, `e2e/today.spec.ts`

**Interfaces:**
- Produces `todayCounts(x: {reviewsToday: number; attemptsToday: number; cardsLeft: number; resolvesLeft: number}): {done: number; left: number; total: number}` in `src/core/srs/today.ts`.
- Produces `loadTodayPlan(baseUrl: string, now?: number): Promise<TodayPlan>` in `src/data/todayPlan.ts`.
  - `TodayPlan` = today.tsx's current `Session` fields (`store`, `settings`, `items`, `states`, `queue`, `openedAny`, `problems`, `cardCount`) plus `counts: {done; left; total}`.
  - `attemptsToday` counts attempts with `ts >= startOfLocalDay(now)` across all problem records.
- Produces `loadTodayCounts(baseUrl: string): Promise<{done: number; left: number; total: number}>`, a thin wrapper.

- [ ] **Step 1: Failing tests:**
  - `todayCounts sums done and left` (vitest; 3 reviews + 1 attempt, 4 cards + 2 re-solves → `{done: 4, left: 6, total: 10}`).
  - e2e: with 2 seeded due re-solves and no cards, `loadTodayPlan` (via `/today`) still shows them, and existing today.spec tests pass unchanged.
- [ ] **Step 2: Run** them. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.** Move `startSession` out of today.tsx into `loadTodayPlan`, unchanged except for adding `counts`.
- [ ] **Step 4: Run** `npm test` and `npx playwright test e2e/today.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor: one loader for today's plan and counts`

### Task 4: Top bar

**Files:**
- Modify: `docusaurus.config.ts` (navbar items)
- Create: `src/theme/NavbarItem/ComponentTypes.tsx` (swizzle `--wrap` style: spread the original map, add `custom-todayLink`), `src/components/TodayLink/index.tsx`, `src/css/custom.css` (navbar look)
- Test: `e2e/topbar.spec.ts`

**Interfaces:**
- Navbar items: `custom-todayLink` (renders a "Today" link to `/today`), Learn, Practice, Quiz (`/quiz`, added by Task 11; add the item in Task 11), Progress, GitHub (right), search.
- On app routes (`/`, `/today/`, `/practice/`, `/progress/`, `/quiz/`, `/learn/dsa/problems/*`), `TodayLink` lazy-loads `loadTodayCounts` after mount (dynamic `import()`, so it isn't in main) and shows a badge with `left` (when > 0) and, on desktop, the text "Today N of M" with a ProgressBar.

- [ ] **Step 1: Failing e2e:**
  - `badge shows what's left`: seed 2 due re-solves → the Today link's badge reads "2", and `/learn/system-design/caching/` has no badge.
  - `top bar survives blocked storage`: with `indexedDB` deleted via an init script, `/practice` renders and there's no badge or error.
  - `top bar adds no JS to reading pages`: the caching page loads no `todayPlan` chunk (assert no script URL containing the chunk name, or the same main size as before ±2 KB).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Lazy-load the counts; no flash (render the plain link during SSR).
- [ ] **Step 4: Run** the full suite including budget and csp. Expected: PASS.
- [ ] **Step 5: Commit** `feat: top bar with today's progress on app screens`

### Task 5: Problem page Workbench, layout and tabs

**Files:**
- Modify: `plugins/remark-problem/index.ts`, `src/theme/MDXComponents.tsx`, `src/theme/DocItem/Content/index.tsx`
- Create: `src/theme/DocItem/Layout/index.tsx` (a wrapper that, for problem docs, drops the TOC and goes full width), `src/components/Workbench/{index.tsx,Pane.tsx,ProblemBar.tsx,ProblemContext.tsx,styles.module.css}`
- Delete: `src/components/Reveal/` and `src/components/ProblemHeader/` if no longer used (their behaviour moves into Workbench)
- Test: `test/remark-problem.test.ts`, `e2e/problem-page.spec.ts`, `e2e/practice.spec.ts` (leak tests)

**Interfaces:**
- `remark-problem` emits `<Workbench id="…" hasStarter="true|false">` whose children are:
  - `<Pane tab="problem">` holding Problem, Examples and Constraints
  - `<Pane tab="hints">` with `<Hints items=…/>`, only when the page has hints
  - `<Pane tab="solution">` holding Approach, Complexity, Solution, Similar problems and Follow-ups
  - `<Pane tab="notes"/>`
  - `<ProblemWorkspace id=…/>`, the code slot

  Starter code is still dropped. It must still run before remark-code-tabs.
- `ProblemContext` produces:
  - `ProblemProvider({id, patterns, children})`
  - `useProblem(): {record?: ProblemRecord; storageOk: boolean; outcome: string; finishing: boolean; finish(o: 'solved' | 'failed'): Promise<void>; registerCode(get: (() => {lang: Lang; code: string; starter: string}) | null): void; clearOutcome(): void}`

  `finish` holds the serialised save logic moved from CodeWorkspace: one `serial()` chain, a fresh read, `recordOutcome`, snapshotting code unless it equals the starter, clearing `code[lang]`, and disabling while finishing or while an outcome is set.
- `ProblemBar`: breadcrumb (`Practice / <pattern label> /`, with the pattern omitted while locked), title, difficulty `Pill`, the re-solve track (4 steps plus text from the record: "back tomorrow if solved" at step 0, then "in 7 days" / "in 30 days" / "Mastered"), and `Couldn't solve` and `Solved` `Button`s (`kbd` hints). In hidden mode before a guess, `PatternGuess` renders in the bar area.
- Solution-pane gating replaces Reveal: `locked` shows "Guess the pattern to unlock the approach and solution"; otherwise the content shows. SSR renders the content inside the (hidden) tabpanel.

- [ ] **Step 1: Failing tests:**
  - remark unit tests: `emits Workbench with problem/hints/solution/notes panes`, `no hints → no hints pane`, `follow-ups go to the solution pane`.
  - e2e:
    - `workbench layout`: at 1440×900, Two Sum has no `.table-of-contents`; the problem tabs and the code pane sit side by side (bounding boxes) above the fold.
    - `tabs are keyboard operable`.
    - `hash opens the tab holding the heading`: goto `#approach` → the Solution tab is selected and `#approach` is in the viewport.
    - `Solved in the header records an attempt`.
    - the leak tests are updated so that in hidden mode, before a guess, the Solution pane shows the lock text and nothing names the pattern outside the guess select.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Move the outcome logic from CodeWorkspace into ProblemContext (CodeWorkspace calls `registerCode`). Keep server HTML for all panes.
- [ ] **Step 4: Run** the full suite. Expected: PASS (the leak tests over 140 pages included).
- [ ] **Step 5: Commit** `feat: problem page workbench with tabs and header outcome`

### Task 6: Workbench right pane, results, notes, shortcuts

**Files:** `src/components/CodeWorkspace/{index.tsx,Editor.tsx,styles.module.css}`, `src/components/Workbench/Pane.tsx` (Notes), `src/components/Workbench/useShortcuts.ts`. Test: `e2e/workspace.spec.ts`, `e2e/problem-page.spec.ts`.

**Interfaces:**
- Consumes `useProblem()` from Task 5 and `ProblemRecord.notes` from Task 2.
- Right pane:
  - header row: language select, "Draft saved", the notice "Code runs on wandbox.org — don't paste secrets.", `Button variant=primary kbd="⌘↵"` Run
  - editor: full height with line numbers, no soft wrap, horizontal scroll inside a focusable scroller (keep the axe `scrollable-region-focusable` fix: the scroller must be tabbable or have a focusable child)
  - results: a summary `Pill` ("k of n pass", tone success/danger) with the time, one card per example (✓/✗, expected, got), then the raw stdout/stderr and "(output truncated)" in a collapsed details
- No starter: "No starter code yet — contribute" (the edit link), plus one line, "Work it out on paper or in your own editor, then mark it solved."
- Notes pane: a labelled textarea that autosaves `notes` 1 s after typing stops through the same serial chain, showing "Saved" or a save error.
- `useShortcuts`:
  - `Mod+Enter` runs (already there).
  - `Mod+S` = Solved, but only on problem pages, with `preventDefault`.
  - `H` = next hint, only when focus is not in an input, textarea, contenteditable or the editor.
  - Shown as `Kbd`.

- [ ] **Step 1: Failing e2e:**
  - `results show a summary and per-example cards` (mocked run: "0 of 2 pass", two ✗ cards).
  - `no-starter problem is a complete workbench` (koko-eating-bananas: no CodeMirror requested; the no-starter note; no Hints tab when there are no hints; Solved in the header works).
  - `fits a 1280x800 screen` (Two Sum: Run, the result summary after a mocked run, and Solved are all within the viewport with `window.scrollY === 0`; a 200-char line doesn't widen `document.documentElement.scrollWidth`; repeat at 1024×768).
  - `shortcuts never fire while typing` (type "hs" into the editor and into the notes → no hint revealed, no attempt stored).
  - `notes autosave and survive reload`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite (axe light and dark included). Expected: PASS.
- [ ] **Step 5: Commit** `feat: workbench editor pane, result cards, notes and shortcuts`

### Task 7: Problem page on phones and tablets

**Files:** `src/components/Workbench/{index.tsx,styles.module.css}`, `src/components/CodeWorkspace/styles.module.css`. Test: `e2e/problem-page.spec.ts`.

**Interfaces:**
- Below 997 px, the Workbench shows top-level tabs **Problem · Code · Result** (Code and Result only with a starter).
  - Hints, Solution and Notes are sections inside Problem (as sub-tabs or stacked; the builder's call).
  - A pinned action bar sits above the BottomNav: Run (with a starter), Solved, Couldn't solve, each ≥44 px.
  - After a run, the Result tab is selected automatically.

- [ ] **Step 1: Failing e2e at 390×844:**
  - `phone tabs and pinned actions`: there are three tabs; Run, Solved and Couldn't solve are visible without scrolling; a mocked run switches to Result and shows the summary.
  - `no-starter phone page has only Problem`.
  - axe on the phone layout.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: workbench on phones and tablets`

### Task 8: Home dashboard

**Files:** `src/pages/index.tsx`, `src/pages/index.module.css`. Test: `e2e/home.spec.ts`, `e2e/budget.spec.ts` (add `''` for `/`).

**Interfaces:**
- Consumes `loadTodayPlan` (Task 3), `moduleMastery`/`trackMastery` (`src/core/mastery/mastery.ts`, used as `progress.tsx` uses them), `ModuleRecord.lastOpenedAt` (Task 2), and `ui` components.
- Layout, per the mockup:
  - **Left:** "N things to review today" (N = `counts.left`; "Nothing to review today" at 0), "About M minutes" (M = ceil(left × 1.5)), the first 5 queue items (kind "Card" / "Re-solve", the card prompt as text or the problem title, then the track label for cards or the difficulty `Pill` for problems; never a pattern), "x cards · y re-solves", and a `Start review` link to `/today`.
  - **Right:** "Continue" (the module with the highest `lastOpenedAt`, showing its title and a MasteryMeter; hidden when there is none), then one `ProgressBar` per track with the mastery label.
  - **Bottom:** "Problems solved by pattern", 17 bars in `patterns.json` order, plus "S of 140 · K mastered".
- First visit (no records): a one-line welcome plus the six track cards with their blurbs (today's content, restyled), and zeroed bars. The page is static in SSR and fills in on the client.

- [ ] **Step 1: Failing e2e:**
  - `home shows today's plan` (seed 2 due re-solves → "2 things to review today", Two Sum listed with "Easy", no pattern label anywhere in the queue).
  - `continue points at the last opened module` (visit caching, then messaging → Continue shows Messaging).
  - `home first visit` (fresh profile: the welcome plus track cards, no errors; also with IndexedDB blocked).
  - axe light and dark.
  - budget: `/` under 200 KB.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: home shows today's plan and progress`

### Task 9: Practice list

**Files:** `src/pages/practice.tsx`, `src/pages/practice.module.css`, `src/core/problems/practice.ts`. Test: `test/core/practice.test.ts` (create it if `filterProblems` tests live elsewhere; follow where they are), `e2e/practice.spec.ts`.

**Interfaces:**
- Produces `groupProblems(problems: ManifestProblem[], hidden: boolean): {key: string; label: string | null; problems: ManifestProblem[]}[]` in `practice.ts`.
  - Not hidden: one group per pattern in `patterns.json` order, labelled; sorted easy → medium → hard, then title; empty groups dropped.
  - Hidden: a single group with `label: null`, sorted by difficulty then title.
- Page:
  - header: "Practice", "S of 140 solved · D due today", and a ProgressBar
  - filter bar: title search; `SegmentedControl` (All / Not started / Due / Solved); multi `SegmentedControl` (Easy / Medium / Hard); a "Hide patterns" switch (`role=switch`)
  - groups: collapsible `Card`s with "k of n" and a ProgressBar, the first group with progress open, the rest closed
  - rows: checkbox (`aria-label="Mark <title> solved"`), title link, difficulty `Pill`, status text (Due today / Solved / Mastered / blank), "Runs code" when `hasStarter`
- Checkbox: ticking calls `recordOutcome(prev, id, 'solved', defaultLang, now)` through a fresh read and write. `defaultLang` is the preferred language if it is a known `Lang`, otherwise `'java'`. A ticked box is disabled, with a title explaining "Record re-solves on the problem page".

- [ ] **Step 1: Failing tests:**
  - unit: `groupProblems orders by patterns.json and difficulty`; `hidden mode is one flat unlabelled group`.
  - e2e:
    - `groups follow the roadmap` (the first group is "Arrays & Hashing", with Two Sum before Group Anagrams).
    - `ticking marks solved and can't be unticked` (tick Two Sum → the status reads "Solved" and one attempt is stored; reload → it's still ticked and disabled).
    - `a due-again solved problem stays ticked`.
    - `hidden mode list is flat and names no pattern` (the existing leak assertion on `/practice`, plus no group headers).
    - `shows at least 15 rows at 1440x900` (expand the first two groups).
    - axe.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite, including budget. Expected: PASS.
- [ ] **Step 5: Commit** `feat: practice list grouped by pattern with quick solve`

### Task 10: Today and Progress restyle

**Files:** `src/pages/{today,progress}.tsx` and their `.module.css`, `src/components/{ReviewCard,ResolveCard,GradeBar,MasteryMeter}/styles.module.css` as needed. Test: `e2e/today.spec.ts`, `e2e/progress.spec.ts`.

**Interfaces:**
- Behaviour unchanged.
- Visual: the `ui` components and the compact scale.
- Progress leads with one summary line: "Cards: R reviewed · M modules started · Problems: S of 140 solved · D due". It then lists started modules first in each track, with modules not yet started under a "Not started (n)" disclosure, and modules without cards as a count (as today).

- [ ] **Step 1: Failing e2e:** `progress leads with a summary` (seeded data → the summary text) and `not-started modules are collapsed`. Existing today and progress specs must stay green.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: today and progress in the workbench style`

### Task 11: Quiz hub

**Files:** create `src/pages/quiz.tsx` and `src/pages/quiz.module.css`; modify `docusaurus.config.ts` (the Quiz navbar item), `src/components/TodayLink` (count on `/quiz/`). Test: `e2e/quiz.spec.ts`.

**Interfaces:**
- Consumes `loadManifest` (modules with `quizzes > 0`), `loadModule(baseUrl, id).quizzes`, and `QuizQuestion`.
- Page: "Quizzes", "Q questions across C topics", `Start all` (all quizzes in a stable shuffled order seeded by the day), then a grid of `Card`s, one per module with quizzes (title and "n questions").
- A session view: one question at a time, with progress "3 of 12", the existing answer and feedback behaviour, and an end screen with the score and "Back to quizzes".
- Stores nothing (no store import on this page).

- [ ] **Step 1: Failing e2e:**
  - `hub lists quiz topics` (count = the number of manifest modules with quizzes).
  - `a topic runs one question at a time and shows a score`.
  - `the quiz hub stores nothing` (after answering, IndexedDB has no new reviews or cards).
  - axe.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: quiz hub for free practice`

### Task 12: Review, docs, ship

- [ ] **Step 1:** Screenshot every changed screen at 1440×900, 1280×800, 1024×768 and 390×844, in light and dark, with seeded data and a fresh profile. Compare against the mockups.
- [ ] **Step 2:** Run the `design:accessibility-review` and `design:design-critique` frameworks on them. Fix Critical/Major findings RED→GREEN with e2e assertions; ledger the minors.
- [ ] **Step 3: Docs.** Update the README screenshots and section text, the CONTRIBUTING note on `src/components/ui` (use these, tokens only), and ROADMAP.md (remove anything done).
- [ ] **Step 4:** Run the full suite. Push, open the PR, and get CI green. **Ask the user before merging.** After the merge: watch the deploy, check the live problem page (a real Wandbox run), and run the offline spec against the live site.

---

## Out of scope

- New problem content, starters in other languages, hidden tests, role paths, a settings page, a timer.
- The deferred minors from the phase 4 review (they're tracked in PR #13).
