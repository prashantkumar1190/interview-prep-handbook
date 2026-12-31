# Practice redesign ("Workbench") — design

Date: 2026-12-31 · Status: draft for approval · Follows: phase 4 (PR #13)
Mockups: [assets/2026-12-31-practice-redesign-mockups.html](assets/2026-12-31-practice-redesign-mockups.html) (open in a browser; fonts load from Google there only for the mockup)

## Why

The owner judged the phase-4 practice UI "very very bad" and the old single-file `study.html` better. A side-by-side review found the cause was layout and density, not colour:

- The problem page is a long documentation page; the editor sits ~1,100 px down in a 375 px box, code wraps, and the table of contents eats ~500 px.
- Home is six static cards with no progress or next step.
- `/practice` is an A–Z list, 9 rows per screen, with difficulty as plain text.
- Run results are a plain bullet list.
- There is no design-system layer for app screens (no UI type scale, no density, no shared Button/Pill/Tabs/ProgressBar).

The goal is **better than both** the current site and the old app, not a copy of the old app ("not old style but something better").

## Goals

1. A problem page that works like a focused workbench: problem and editor side by side, full height, no scrolling to reach Run or the outcome.
2. Home opens on what to do today.
3. `/practice` reads like a roadmap: grouped by pattern, in learning order, with progress per group, and you can mark a problem solved from the list.
4. One consistent, compact visual language for app screens (home, practice, problem pages, today, progress, quiz), while reading pages stay comfortable.
5. Keep everything phase 4 earned (below).

Success: the owner judges it better than both; at 1280×800 a problem page shows statement, editor, Run, result and Solved without scrolling; at 1440×900 `/practice` shows at least ~15 problem rows.

## Non-goals

- Changing content, problem files, learning data, scheduling, or the store's meaning.
- Porting the old app's frame (sidebar with counts on every page, Study/Problems/Quiz tabs). Chosen: keep the current frame.
- A dark-first or IDE-only look (direction C) as the default.
- New features beyond what is listed (no timer, no role paths, no settings page).

## Anti-goals (it fails even if it "works" if…)

- It looks like a GitHub clone or a generic SaaS card kit.
- Reading pages get worse (line length, size, sidebar, TOC stay as today).
- Accessibility regresses: 44 px touch targets on touch screens, keyboard access, visible focus, AA contrast, state never by colour alone.
- Pattern-hidden mode leaks (all existing leak tests stay green; new surfaces obey the same rule).
- JS budget is broken, or offline/CSP stop working.

## Must keep (constraints)

- Docusaurus 3.10 + React 19 site in `website/`, GitHub Pages, CSP meta (`connect-src 'self' https://wandbox.org`, hashed inline scripts, `font-src 'self' data:`), PWA offline, IndexedDB store with export/import.
- JS budget: under 200 KB gzipped for `/today`, `/practice`, `/progress` **and now `/`** (home becomes an app page; add it to `e2e/budget.spec.ts`).
- Pattern-hidden rules from phase 4: no pattern visible before a guess on problem pages, `/practice` rows and filters, page title, Today item.
- No raw hex outside `tokens.css`; content stays vendor-neutral; never change frontmatter `id`/`slug`; card/quiz question text unchanged.
- Problem JSON still never ships approach/solution; problem doc pages remain the source of statement, hints and solution.

## Approaches considered

**Frame.** (A) Port the old app's frame everywhere (top tabs + sidebar with counts on all pages) — closest to the old feel, biggest change, fights reading pages and phones. (B) Keep the current frame and rebuild the practice screens. **Chosen: B.**

**Visual direction** (mocked on the Two Sum page):
- A · Workbench — calm IDE-like split, tabs on the left, editor right, pass/fail cards, outcome in the header.
- B · Study desk — textbook serif reading, hints as margin notes, session progress in the top bar.
- C · Focus mode — dark, editor-first, ⌘K bar, status bar with shortcuts.

**Chosen: A as the base**, because it works for every audience (students, managers, FDEs, not only IDE users), still works on the 116 problems without starter code (the left side stands alone; outcome lives in the header), and stacks cleanly on phones. **Borrowed:** from B, hints revealed inline one at a time and today's session progress in the top bar; from C, visible keyboard shortcuts. **Changed from A:** no dark left rail — one slim top bar on every page, so the site stays one place.

## The design (decided)

### Visual language
- **Typeface:** IBM Plex Sans (UI and reading) and IBM Plex Mono (code), site-wide, **self-hosted** woff2 (no Google Fonts: CSP and offline). Reading pages keep 17 px body; app screens use a compact UI scale (roughly 12 / 13 / 14 / 16 / 20 / 24 px).
- **Colour:** keep the existing token set and the green/amber/red semantics; change the accent from GitHub blue to **indigo `#3346d3`** (light). Dark-mode accent and all pairs must pass AA (the existing `tokens.test.ts` contrast checks extend to new tokens).
- **Difficulty** as coloured pills with text (Easy green, Medium amber, Hard red). Results as tinted cards with ✓/✗ and text.
- **Density:** app lists use compact rows (~34–36 px) with a mouse; under `(pointer: coarse)` every target is ≥44 px.
- **Shared UI components** (new, in `src/components/ui/`): Button (primary / secondary), Pill, SegmentedControl, Tabs (ARIA tabs pattern), ProgressBar, Kbd, Card. App screens use these instead of per-component restyling.

### Top bar (all pages)
Brand · Today · Learn · Practice · Progress · search (⌘K, the existing search). On app screens (Home, Today, Practice, Progress, Quiz, problem pages) the Today link carries a count badge and the bar shows "Today N of M"; reading pages show neither (so they don't load the manifest just to draw the bar). Both load lazily after hydration and must not grow the main bundle meaningfully (budget test guards it).

*Counting (my call):* **done (N)** = cards graded today (review logs since the start of the local day) + problem attempts recorded today. **Left** = cards due now + new cards still allowed by today's new-card limit + problems due for a re-solve — the same inputs `/today` uses, without in-session requeues. **M = N + left.** The badge shows *left*. Home's "N things to review today" is the same *left* number. "Later" or opening a re-solve doesn't count as done. On phones the existing BottomNav stays (Today · Learn · Practice · Progress).

### Problem page (desktop ≥ 997 px)
- Full-width layout: no docs sidebar (already hidden), **no TOC**, height = viewport below the top bar; the two panes scroll independently.
- **Header row:** breadcrumb (Practice / *pattern* / ), title, difficulty pill, re-solve schedule (4-step track with plain text, e.g. "back tomorrow if solved"), then **Couldn't solve** and **Solved** with shortcut hints. In hidden mode before a guess, the breadcrumb pattern is omitted and the pattern guess shows in the header area.
- **Left pane, tabs:** **Problem** (Problem, Examples, Constraints) · **Hints · k of n** (revealed one at a time, each stays open, "Show hint k+1" with shortcut) · **Solution** (Approach, Complexity, Solution, Similar problems, Follow-ups — gated exactly like today's Reveal in hidden mode) · **Notes** (a per-problem textarea, autosaved).
- **Right pane (only when the problem has a starter):** language select, "Draft saved", the wandbox notice ("Code runs on wandbox.org — don't paste secrets"), **Run** (⌘/Ctrl+Enter); full-height CodeMirror with line numbers and no soft wrap (horizontal scroll inside an accessible, focusable scroller); result area with a summary pill ("2 of 2 pass", time) and one card per example (expected / got), raw output and "(output truncated)" available below.
- **No starter:** the right pane shows the "No starter code yet — contribute" note and a short "how to practise without the editor" line; outcome buttons still work from the header.
- Keyboard: Run ⌘/Ctrl+Enter; Solved and next-hint shortcuts are shown as Kbd hints. No single-key shortcut fires while focus is in the editor, a text field or the notes.

### Problem page (phone/tablet < 997 px)
Title + difficulty, then tabs **Problem · Code · Result** (Code/Result only with a starter; Hints/Solution/Notes live inside Problem as sections or sub-tabs — builder's call). A pinned action bar: **Run** (if starter), **Solved**, **Couldn't solve**, all ≥44 px, above the BottomNav.

### Home (`/`)
- Left: "**N things to review today**", an estimate in minutes, a preview of the first ~5 queue items (kind, prompt or problem title, track or difficulty — never a problem's pattern), the mix ("5 cards · 2 re-solves · 1 new") and **Start review** (→ `/today`). Empty state: what to do instead (open a module in Learn, or pick a problem).
- Right: **Continue** (the most recently opened module, from a new `lastOpenedAt` field; show its pretest/mastery state — no scroll-position tracking), then one **progress bar per track** with a mastery word.
- Bottom: **Problems solved by pattern**, 17 bars in learning order with totals ("23 of 140 · 3 mastered").
- First-time visitors with no data see the same layout with zeroed bars and a one-line welcome plus the track descriptions they get today (the handbook still has to sell itself to a newcomer).

### Practice (`/practice`)
- Header: "Practice", "N of 140 solved · M due today", overall progress bar.
- Filter bar: title search; SegmentedControl All / Not started / Due / Solved; SegmentedControl Easy / Medium / Hard (toggle, multi); "Hide patterns" switch.
- **Groups by pattern** in `patterns.json` order (the learning order), each a collapsible card with "k of n" and a progress bar. Within a group: easy → medium → hard, then title. **In hidden mode the list is flat, not grouped** (my call): sorted by difficulty then title, so neither group membership nor position can be matched back to a pattern (unnamed "Set 1…17" in learning order would map straight onto the Home strip). Nothing on the page names a pattern.
- **Rows:** checkbox, title (link), difficulty pill, status text (Due today / Solved / Mastered / blank), "Runs code" when it has a starter.
- **Checkbox:** the box is ticked when the problem has ever been solved (status solved or mastered), **including when it is due again** or its last attempt failed; the status text then says "Due today". Ticking an unticked row records **Solved** through the same ladder as the problem page (`recordOutcome`). A ticked row cannot be unticked from the list; re-solves and misses are recorded on the problem page, so one click in the list can never advance the re-solve ladder (my call).

### Today, Progress, Quiz
- **Today** and **Progress** keep their behaviour and get the new top bar, components and compact scale. Progress leads with one summary line and lists started modules first; modules with no cards collapse into a count (as today).
- **Quiz hub** (`/quiz`, new, not mocked): the quiz categories as a grid of cards with question counts and a "Start all" button; reuses `QuizQuestion`/`QuizBlock` and existing quiz data from the manifest/modules. **Answers are free practice and store nothing** (my call), exactly like quizzes on module pages today; scheduling stays in Today, so the hub can't pull unread modules into reviews or touch daily limits and mastery. Added to the top bar only if it fits; otherwise linked from Home and Learn.

### Data
- `ProblemRecord` gains optional `notes?: string` (merge: the newer record's notes win).
- `ModuleRecord` gains optional `lastOpenedAt?: number`, written on every visit to a module page (today `readAt` is written once and merge keeps the earliest, so it can't answer "most recent"). Merge: the later value wins.
- Both are optional in the zod schema so old exports still import; no IndexedDB version bump (no new stores or indexes). No other store changes.

## Left to the builder
- How the problem doc page becomes the full-width two-pane layout (swizzle/wrap of `DocItem` layout, frontmatter flags, CSS), and how `remark-problem` groups sections into tabs — as long as statement, hints and solution stay in the server HTML (search, no-JS) and hidden-mode gating and leak tests hold.
- Exact type scale steps, spacing, dark-mode accent value (AA-tested), icon use.
- Where "Your previous solution" sits (Solution tab or under the editor).
- Phone placement of Hints/Solution/Notes inside the Problem tab.
- Font subsetting and loading strategy (`font-display: swap`, preload) within CSP and the precache.
- Order of work and how to keep `main` shippable between steps.

## Calls made without the owner (correct any)
- Indigo accent and IBM Plex, site-wide including reading pages.
- The "problems solved by pattern" strip on Home stays visible in hidden mode: it is an aggregate that names no problem.
- The list checkbox can't untick.
- Quiz hub included though not mocked.
- Notes added to problems (the old app had them).
- `lastOpenedAt` added to modules for "Continue".
- Hidden mode shows `/practice` as a flat list.
- A due-again solved problem stays ticked in the list.
- Quiz hub answers aren't stored.
- Top-bar counts defined as above, and shown only on app screens.
