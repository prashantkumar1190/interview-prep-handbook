# Phases 2+3: Quizzes and Flashcard Review — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Readers can review flashcards and quizzes in a spaced-repetition "Today" queue that tracks mastery on the device and works offline as an installed phone app.

**Architecture:**
- A build plugin parses `**Q:**`/A: cards and fenced `quiz` blocks out of `content/` using shared parsers in `src/core/content-types/`. It writes sanitized JSON to `/data/`.
- Handbook pages render the same blocks in place: cards collapsed, quizzes interactive.
- Progress lives in IndexedDB behind a `ProgressStore` interface. Scheduling is FSRS (`ts-fsrs`), and mastery is computed from recall, never from reading.
- `/today` and `/progress` are React pages built on `src/core`, and `@docusaurus/plugin-pwa` makes the site work offline.

**Tech Stack:**
- Already in the site: Docusaurus 3.10.2, React 19, TypeScript, vitest, Playwright + axe.
- Added by this plan: `ts-fsrs` 6, `idb` 8, `zod` 4, `@docusaurus/plugin-pwa` 3.10.2, `remark-gfm`, `remark-rehype`, `rehype-sanitize`, `rehype-stringify`; dev-only `fake-indexeddb` 6 and `tsx` 4.

**Spec:** `docs/superpowers/specs/2026-12-22-learning-platform-design.md`. Sections: §4.2 content model, §4.3 pipeline, §4.4 storage, §5 routes and sketches, §6 learning science, §7 design system, §8.1 registry, §9 `content:check`, §10 security, §12 phases 2–3.

## Global Constraints

- `src/core` never imports React or Docusaurus (§4.1). Browser code imports only `types.ts`, `review.ts`, `srs/*`, `store/*` and `mastery/*` from core. The `parse.ts` files use `node:crypto` and are build-only.
- Card id: `<moduleId>#<first 8 hex of sha1(normalized question)>`. Normalization: trim, collapse whitespace, lowercase (§4.2). Quiz id: `<moduleId>#q<first 8 hex of sha1(normalized q)>`. Module ids never contain `#`, so `moduleIdOf(itemId) = itemId.split('#')[0]`.
- Card kind comes from the nearest preceding heading: `Pretest` → `pretest`, `Check yourself` → `check`, anything else → `flash` (case-insensitive).
- FSRS desired retention defaults to 0.90 (range 0.80–0.95). Limits: 15 new items and 200 reviews per local day (§6).
- Quizzes are FSRS-scheduled like cards and count toward mastery. Auto-graded: correct → Good (3), wrong → Again (1).
- Mastery = mean current retrievability over reviewed items × coverage (reviewed ÷ total).
  - Levels: Not started (0 reviewed), Learning (<40%), Familiar (<70%), Proficient (<90%), Mastered (≥90% and coverage ≥80%).
  - A module with no items shows "No practice cards yet — contribute".
- Grade keys: Space reveals; 1–4 grade Again/Hard/Good/Easy. Each button shows its next interval and has an aria-label like "Good, next in 4 days".
- Learning state is never shown by colour alone; every grade and mastery level carries a text label (§7.1).
- Motion: 200 ms fade+slide reveal, never a 3D flip, and none under `prefers-reduced-motion`. Touch targets ≥44 px.
- HTML in JSON is sanitized at build time with `rehype-sanitize` (default schema). The client never parses markdown and only sets build-sanitized HTML (§10).
- No raw hex outside `tokens.css` (stylelint). New text colour pairs need AA 4.5:1; meter segments need 3:1 against `--c-surface` (WCAG 1.4.11).
- Content edits never change an existing frontmatter `id` or `slug`.
- Work on branch `phase-2-3-practice`. `main` is protected: ship by PR, with CI check `check` green. Check the git identity before every commit (repo-local `Prashant Kumar <prashantkumar1190@gmail.com>`). No co-author lines. Merging needs the user's OK.

## Review Focus

1. **Content changed after progress exists:** a card's question is edited or removed. The queue skips items no longer in content, and their state is kept but hidden (§4.4 orphans), without crashing. → Task 6 test `skips orphaned states`.
2. **Bad progress file imported:** malformed JSON, the wrong shape, or a newer `schemaVersion`. Rejected with a readable message, and nothing is written. → Task 5 test `rejects a bad file without writing anything`.
3. **IndexedDB unavailable** (storage blocked, some private modes): `/today` and `/progress` explain that progress can't be saved in this browser. Handbook pages keep working. → Task 8 e2e `explains when storage is unavailable`.
4. **Local-day boundary:** daily limits count from local midnight, not UTC and not "last 24 h". A review at 23:59 doesn't use up the next day's allowance. → Task 6 test `daily limits reset at local midnight`.
5. **Unsafe HTML in content** (a contributor PR with `<script>` or `onerror=`): stripped from the JSON, and never executed on `/today`. → Task 1 test `sanitizes unsafe HTML`.

---

## File map

```
website/src/core/content-types/
  types.ts                # CardItem, QuizItem, ModuleData, Manifest (shared by build + browser)
  html.ts                 # toSafeHtml(nodes) — build only
  card/parse.ts  card/review.ts
  quiz/parse.ts  quiz/review.ts
  registry.ts             # build-side registry: {type, parse, schema}; review adapters in review.ts
website/src/core/srs/     scheduler.ts  queue.ts  day.ts
website/src/core/store/   types.ts  idb.ts  merge.ts  schema.ts
website/src/core/mastery/ mastery.ts
website/scripts/learning/ loadContent.ts  churn.ts
website/scripts/content-check.ts   website/scripts/make-icons.mjs
website/plugins/learning-data/index.ts      # Docusaurus plugin → website/.learning-data/data/*.json
website/plugins/remark-cards/index.ts       # cards → <PageCard>, quiz → <QuizBlock>
website/src/data/  learningData.ts  store.ts
website/src/components/  PageCard  QuizQuestion  QuizBlock  ReviewCard  GradeBar  ConfidencePicker
                         MasteryMeter  ModuleHeader  ExplainIt  BottomNav  StorageNotice
website/src/theme/DocItem/Content/index.tsx # wrap: ModuleHeader above, ExplainIt below, sets readAt
website/src/pages/today.tsx  progress.tsx
website/static/manifest.json  website/static/img/icon-{192,512,maskable-512}.png
```

---

### Task 1: Card and quiz parsers, sanitized HTML, registry

**Files:**
- Create: `src/core/content-types/{types,html,registry}.ts`, `card/{parse,review}.ts`, `quiz/{parse,review}.ts`
- Test: `test/core/content-types.test.ts`
- Modify: `package.json` (add `remark-gfm`, `remark-rehype`, `rehype-sanitize`, `rehype-stringify`, `zod`, exact versions)

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  type CardKind = 'pretest' | 'check' | 'flash';
  interface CardItem { type: 'card'; id: string; moduleId: string; kind: CardKind; qHtml: string; aHtml: string }
  interface QuizItem { type: 'quiz'; id: string; moduleId: string; qHtml: string; options: string[]; answer: number; explainHtml: string }
  type PracticeItem = CardItem | QuizItem;
  interface ModuleData { id: string; title: string; track: string; cards: CardItem[]; quizzes: QuizItem[] }
  interface ManifestModule { id: string; title: string; track: string; permalink: string; cards: number; quizzes: number; pretest: number }
  interface Manifest { contentVersion: string; modules: ManifestModule[] }
  interface ParseError { line: number; message: string }
  ```
- Produces (`card/parse.ts`): `parseCards(root: Root, moduleId: string): { cards: ParsedCard[]; errors: ParseError[] }`.
  - `ParsedCard = { id; kind; question: PhrasingContent[]; answer: RootContent[]; index: number; length: number }`.
  - `index`/`length` give the span in `root.children` that the card covers, so remark-cards can splice it.
- Produces (`quiz/parse.ts`): `parseQuizzes(root, moduleId): { quizzes: ParsedQuiz[]; errors: ParseError[] }`.
  - `ParsedQuiz = { id; q: string; options: string[]; answer: number; explain: string; index: number }`.
  - `QuizSource` zod: `{ q: string min 1, options: string[] min 2, answer: int, explain: string min 1 }`. The answer must be in range.
- Produces (`html.ts`): `toSafeHtml(nodes: RootContent[]): string` (remark-rehype → rehype-sanitize → rehype-stringify) and `mdToSafeHtml(md: string): string`.
- Produces (`review.ts`): `cardRating(grade: 1|2|3|4): 1|2|3|4` (identity) and `quizRating(correct: boolean): 1|3`.
- Produces (`registry.ts`): `CONTENT_TYPES: { card: {parse: parseCards}, quiz: {parse: parseQuizzes} }`.

Card rules (pin all in tests):
- **Question paragraph:** a top-level paragraph whose first child is `strong` and whose text starts with `Q:`. Both `**Q:** text` and `**Q: text**` count.
- **Question text:** the paragraph text up to its first line break, minus `Q:`.
- **Answer:** the rest of that paragraph after the line break, plus following siblings, up to the next question paragraph, heading or thematic break. A leading `A:` is stripped.
- **Errors:** an empty answer is an error, and so is a duplicate id within the module.

- [ ] **Step 1: Write the failing tests** (parse markdown with `unified().use(remarkParse).use(remarkGfm)`)

```ts
test('same-paragraph Q/A (flashcards style)', () => {
  const {cards} = parseCards(md('## Caching\n\n**Q: Why cache?**\nA: Memory is fast.'), 'sd-x');
  expect(cards).toHaveLength(1);
  expect(toText(cards[0].question)).toBe('Why cache?');
  expect(toSafeHtml(cards[0].answer)).toBe('<p>Memory is fast.</p>');
  expect(cards[0].kind).toBe('flash');
  expect(cards[0].id).toBe('sd-x#' + sha1('why cache?').slice(0, 8));
});
test('blockquote answer and code-block answer run until the next Q', ...);      // concurrency.md style
test('**Q:** prefix variant with A: in the next paragraph', ...);
test('kind from nearest heading: Pretest → pretest, Check yourself → check', ...);
test('answer stops at heading and ---', ...);
test('id ignores case and whitespace in the question', ...);
test('reports empty answers and duplicate questions with line numbers', ...);
test('quiz: parses YAML block, id is <module>#q<hash>', ...);
test('quiz: answer out of range and missing options are errors with the block line', ...);
test('sanitizes unsafe HTML', () => {
  expect(mdToSafeHtml('<script>alert(1)</script><img src=x onerror=alert(1)>ok'))
    .not.toMatch(/script|onerror/);
});
test('real content parses with no errors', ...);   // runs both parsers over every file in ../content
```

- [ ] **Step 2: Run** `cd website && npx vitest run test/core/content-types.test.ts`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement** the files above. Use `node:crypto` `createHash('sha1')`, and `yaml.parse` plus zod for quizzes.
- [ ] **Step 4: Run** the same command. Expected: PASS, including the real-content test, which reports 69 cards and 0 errors.
- [ ] **Step 5: Commit** `feat(core): card and quiz parsers with sanitized HTML`

---

### Task 2: Learning-data plugin, `content:check`, CI gates

**Files:**
- Create: `scripts/learning/loadContent.ts`, `scripts/learning/churn.ts`, `scripts/content-check.ts`, `plugins/learning-data/index.ts`
- Modify:
  - `docusaurus.config.ts`: add `plugins: [learningData]` and `staticDirectories: ['static', '.learning-data']`
  - `.gitignore`: add `/.learning-data`
  - `package.json`: add `tsx`, and the script `"content:check": "tsx scripts/content-check.ts ../content"`
  - `.githooks/pre-commit`: run `npm run --silent content:check` after the frontmatter check
  - `.github/workflows/ci.yml`: add a `content:check` step after `npm test`, plus a new `card-churn` job
- Test: `test/learning-data.test.ts`; e2e `e2e/data.spec.ts`

**Interfaces:**
- Consumes: Task 1 `parseCards`, `parseQuizzes`, `toSafeHtml`, `mdToSafeHtml`, and the types.
- Produces (`loadContent.ts`): `loadContent(contentDir: string): { manifest: Manifest; modules: ModuleData[]; errors: string[] }`.
  - Each error reads `path:line message`.
  - `permalink = '/learn' + slug + '/'`.
  - `contentVersion` is `process.env.GITHUB_SHA?.slice(0,7)`, else `git rev-parse --short HEAD`, else `'dev'`.
- Validation:
  - Frontmatter is checked against a zod schema: `{id, title, slug, track ∈ tracks.json codes, prerequisites: string[], minutes: int ≥1, tags: string[]}`, with unknown keys allowed.
  - Duplicate `id`/`slug` and unknown `prerequisites` are errors.
  - Card and quiz errors are reported with their path and line.
- Produces (plugin): on `loadContent`, writes `website/.learning-data/data/manifest.json` and `.../data/modules/<id>.json` (`ModuleData`). It throws if there are errors, so the build fails. `getPathsToWatch` returns `['../content/**/*.md']`.
- Produces (`churn.ts`): `churnReport(baseIds: string[], headIds: string[]): string`.
  - Returns `''` when no id is removed.
  - Otherwise returns markdown: `### Card progress will reset\n` followed by a bullet per removed or changed id, plus `N added`.
- CLI flags: `content-check.ts <dir> [--ids-out file] [--ids-only]`. `--ids-only` writes ids even when validation fails, which the base checkout needs.

- [ ] **Step 1: Failing tests**
  - `loadContent` on a temp fixture dir:
    - 2 modules: one card, one quiz, one module without items. Expect the manifest counts, the permalink and the module JSON shape.
    - Expect errors for a duplicate id, an unknown prerequisite, an unknown track and a quiz answer out of range.
  - `churnReport`:
    - `(['a#1','a#2'], ['a#2','a#3'])` contains `a#1` and `1 added`.
    - `(['a#1'], ['a#1','a#2'])` returns `''`.
  - `loadContent('../content')` returns 0 errors.
- [ ] **Step 2: Run** `npx vitest run test/learning-data.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** CI `card-churn` job, `if: github.event_name == 'pull_request'`:
  - Permissions: `contents: read, pull-requests: write`.
  - Checkout with `fetch-depth: 0`, then `npm ci`.
  - `git worktree add ../base ${{ github.event.pull_request.base.sha }}`.
  - Run content-check `--ids-only --ids-out` on both content dirs.
  - `npx tsx -e` to call `churnReport` → `churn.md`, and append it to `$GITHUB_STEP_SUMMARY`.
  - If `churn.md` is non-empty: `gh pr comment <n> --body-file churn.md --edit-last || gh pr comment <n> --body-file churn.md`, with `continue-on-error: true` (fork PRs get a read-only token).
- [ ] **Step 4: Run** the unit tests, `npm run content:check` (expect `content OK: 146 files, 69 cards, 0 quizzes`) and `npm run build`. Then the e2e test `data.spec.ts`:
  - `GET data/manifest.json` returns 200, and `sd-flashcards` has `cards: 60`.
  - `GET data/modules/sd-flashcards.json` has 60 cards, each `qHtml` non-empty.
  - Validate both workflow files with `npx @action-validator/cli`.
- [ ] **Step 5: Probe:** add a quiz with `answer: 9` to a temp copy of the content; `content:check` must exit 1 and print the file and line. Then **commit** `feat: learning-data JSON, content:check and card-churn report`.

---

### Task 3: Migrate the 73 quiz questions into the handbook

**Files:**
- Modify, appending a `## Quiz` section to each page:

  | study.html category | Count | Module file |
  |---|---|---|
  | DB Selection | 10 | `content/system-design/09-sql-vs-nosql.md` |
  | Caching | 8 | `content/system-design/03-caching/caching.md` |
  | Consistency & Availability | 8 | `content/system-design/06-distributed-systems/distributed-systems.md` |
  | Component Selection | 8 | `content/system-design/04-messaging/messaging.md` |
  | Scaling | 8 | `content/system-design/02-storage/storage.md` |
  | API Design | 5 | `content/system-design/05-apis-services/apis.md` |
  | Estimation | 5 | `content/system-design/00-estimation-cheat-sheet.md` |
  | Trade-offs | 5 | `content/system-design/01-fundamentals/fundamentals.md` |
  | Enterprise AI Design | 8 | `content/ai-engineering/09-enterprise-ai/enterprise-ai.md` |
  | Small Business AI | 8 | `content/ai-engineering/12-ai-for-small-business/ai-for-small-business.md` |

- Test: extend `test/learning-data.test.ts`

The migration script is one-time and lives in the scratchpad, not the repo: `study.html` is deleted in phase 4.
- It extracts the `QUIZ_QUESTIONS` array literal and evaluates it. The input is our own file.
- Each question becomes a fenced `quiz` block: `yaml.stringify({q, options, answer: correct, explain: explanation}, {lineWidth: 0})`.
- Blocks are appended in source order under `## Quiz`, after a one-line intro: "Scenario questions: pick an answer, then read why."
- It refuses to touch a file that already contains a quiz block.

- [ ] **Step 1: Failing test** `migrated quizzes round-trip`: `loadContent('../content')` has 73 quizzes in total, with the per-module counts from the table. For `sd-sql-vs-nosql`, quiz 2 has `answer: 2` and options[2] starts with `"PostgreSQL"`.
- [ ] **Step 2: Run.** Expected: FAIL (0 quizzes).
- [ ] **Step 3: Run the migration script.** Check one page by eye on github.com-style rendering, e.g. `npx -y marked` on the file, and confirm the YAML reads cleanly.
- [ ] **Step 4: Run** the test, `npm run content:check` (expect `69 cards, 73 quizzes`) and `npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** `content: move the 73 scenario quiz questions into their modules`

---

### Task 4: Render cards and quizzes on handbook pages

**Files:**
- Create: `plugins/remark-cards/index.ts`, `src/components/PageCard/`, `src/components/QuizQuestion/`, `src/components/QuizBlock/`
- Modify: `docusaurus.config.ts` (`remarkPlugins: [remarkCards, remarkCodeTabs]`; cards first, so code inside answers still becomes tabs), `src/theme/MDXComponents.tsx` (register `PageCard` and `QuizBlock`)
- Test: `test/remark-cards.test.ts`; e2e `e2e/practice-on-page.spec.ts`

**Interfaces:**
- Consumes: Task 1 `parseCards` and `parseQuizzes`, with their `index`/`length`.
- Produces (remark plugin):
  - Each card span becomes `<PageCard id kind>`. Its first child is a paragraph holding the question; the rest is the answer nodes.
  - Each `quiz` code node becomes `<QuizBlock data="<JSON of {id, q, options, answer, explainHtml}>"/>`, a string attribute. `.md` is CommonMark and can't hold expressions.
  - The module id comes from `file.data.frontMatter.id`. If it's missing (a page without frontmatter), the plugin does nothing. Step 1's first unit test pins that Docusaurus exposes it there for `.md`. If it doesn't, parse the frontmatter from `file.value` with the `FM` regex from `scripts/frontmatter.mjs`, and ledger a ruling.
- Produces (`QuizQuestion`): props `{qHtml: string; options: string[]; answer: number; explainHtml: string; onAnswer?: (correct: boolean) => void}`. States: unanswered, correct, incorrect.
  - The options are a `role="radiogroup"` with arrow keys; picking one locks the answer.
  - The result line has `aria-live="polite"` and reads "Correct" or "Not quite — the answer is …", followed by the explanation.
  - Colours use `--c-success`/`--c-danger` and always come with that text.
- `PageCard` renders `<details>` with `<summary>` as the question (native keyboard and screen-reader support). Answers stay collapsed by default.

- [ ] **Step 1: Failing tests**
  - Unit: running remark-cards over `## H\n\n**Q: a?**\nA: b\n\n` produces one `mdxJsxFlowElement` named `PageCard` with `id`, `kind="flash"` and 2 children.
  - Unit: a `quiz` block becomes a `QuizBlock` whose `data` JSON has `answer` and `explainHtml`.
  - e2e (`learn/system-design/flashcards/`):
    - 60 `details` elements, all closed. Clicking the first opens it and shows the answer text.
    - On `learn/system-design/sql-vs-nosql/`, choosing a wrong option on quiz 1 shows "Not quite" plus the explanation, and the radios become disabled.
    - axe finds no violations on both pages.
- [ ] **Step 2: Run** `npx vitest run test/remark-cards.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Splice from the end of `root.children` so earlier indexes stay valid.
- [ ] **Step 4: Run** the unit tests, then `npm run build && npx playwright test e2e/practice-on-page.spec.ts`, then the full `npm run e2e`. Expected: PASS, with the existing 55 still green.
- [ ] **Step 5: Commit** `feat: collapsed cards and interactive quizzes on handbook pages`

---

### Task 5: ProgressStore — IndexedDB, migrations, export/import/merge

**Files:**
- Create: `src/core/store/{types,schema,merge,idb}.ts`
- Modify: `package.json` (add `idb`; dev dep `fake-indexeddb`)
- Test: `test/core/store.test.ts` (start with `import 'fake-indexeddb/auto'`)

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  interface StoredCard { id: string; due: number; fsrs: SerializedCard; updatedAt: number }   // due = ms epoch, top-level for the index
  interface ReviewLog { id: string; cardId: string; ts: number; grade: 1|2|3|4; prevState: 0|1|2|3;
                        confidence?: 'guess'|'unsure'|'sure'; elapsedMs: number; scheduledDays: number }
  interface ModuleRecord { id: string; readAt?: number; pretestAt?: number; notes?: string; updatedAt: number }
  interface Settings { retention: number; newPerDay: number; reviewsPerDay: number; confidencePrompt: boolean; updatedAt: number }
  interface ExportFile { app: 'prep-handbook'; schemaVersion: number; contentVersion: string; exportedAt: number;
                         cards: StoredCard[]; reviews: ReviewLog[]; modules: ModuleRecord[]; settings: Settings | null }
  interface ProgressStore {
    getCard(id): Promise<StoredCard|undefined>; putCard(c): Promise<void>; dueCards(before: number): Promise<StoredCard[]>;
    getCards(ids: string[]): Promise<Map<string, StoredCard>>; addReview(r): Promise<void>; reviewsSince(ts: number): Promise<ReviewLog[]>;
    getModule(id); putModule(m); allModules(): Promise<ModuleRecord[]>;
    getSettings(): Promise<Settings>; putSettings(s): Promise<void>;
    exportAll(contentVersion: string): Promise<ExportFile>;
    importMerge(input: unknown): Promise<{ok: true; added: number; updated: number} | {ok: false; error: string}>;
  }
  const DEFAULT_SETTINGS = { retention: 0.9, newPerDay: 15, reviewsPerDay: 200, confidencePrompt: true };
  const SCHEMA_VERSION = 1;
  ```
- Produces: `openProgressStore(name = 'prep-handbook'): Promise<ProgressStore>`.
  - Stores: `cards` (index `due`), `reviews` (index `ts`), `modules`, `settings`, `meta` (holds `schemaVersion` and a `deviceId` uuid).
  - `MIGRATIONS: Array<(db, tx) => void>` run in order in `upgrade`. v1 creates the stores.
  - On `versionchange`, the connection closes itself, so another tab can upgrade.
  - The `problems` store is added by phase 4 as migration 2.
- Produces (`merge.ts`, pure): `mergeExport(local: ExportFile, incoming: ExportFile): {merged: ExportFile; added: number; updated: number}`.
  - Records: last-writer-wins per key by `updatedAt`.
  - Reviews: union by id.
  - Settings: the newer `updatedAt` wins.
- `schema.ts`: zod `ExportFileSchema`. A `schemaVersion` newer than `SCHEMA_VERSION` is rejected with "This file is from a newer version of the app — update and try again."

- [ ] **Step 1: Failing tests**
  - Put, then get, a card.
  - `dueCards(t)` returns only cards with `due ≤ t`, oldest first.
  - `reviewsSince` filters by `ts`.
  - `getSettings` returns the defaults on a fresh DB.
  - `mergeExport`: a newer remote record wins, an older one is ignored, reviews are a union with no duplicates, and the counts are correct.
  - The export → import round-trip into a fresh DB matches.
  - `rejects a bad file without writing anything` (Review Focus 2): for each of `'{'`, `{app:'x'}`, `{...valid, schemaVersion: 99}` and a valid file with one card missing `due`, `importMerge` returns `ok: false` with a message, and the store is unchanged.
- [ ] **Step 2: Run** `npx vitest run test/core/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `idb` `openDB`. `importMerge` validates, then merges, then writes everything in one `readwrite` transaction across all stores, so it is never partly applied.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): IndexedDB progress store with export, import and merge`

---

### Task 6: Scheduler and Today queue

**Files:**
- Create: `src/core/srs/{scheduler,queue,day}.ts`
- Modify: `package.json` (add `ts-fsrs`)
- Test: `test/core/srs.test.ts` (run with `TZ=America/New_York`, set in the test via `process.env.TZ` before the imports, or `vi.stubEnv`)

**Interfaces:**
- Consumes: Task 5 `StoredCard`, `ReviewLog`, `Settings`.
- Produces (`scheduler.ts`):
  - `newCard(id: string, now: number): StoredCard`.
  - `gradeCard(card: StoredCard, rating: 1|2|3|4, now: number, retention: number): { card: StoredCard; log: Pick<ReviewLog,'cardId'|'ts'|'grade'|'prevState'|'scheduledDays'> }`, built on `fsrs({request_retention})` with `.next()`.
  - `previews(card, now, retention): Record<1|2|3|4, number>`: milliseconds until due for each rating.
  - `formatInterval(ms: number): string`. Under 1 h → `"<10m"` style rounded minutes (`"10m"`); under 1 d → `"5h"`; under 30 d → `"4d"`; under 365 d → `"3mo"`; otherwise `"1.2y"`.
  - `retrievability(card: StoredCard, now: number): number`, via `fsrs().get_retrievability(card, now, false)`. It is 0 when the card has never been reviewed.
- Produces (`day.ts`): `startOfLocalDay(now: number): number`.
- Produces (`queue.ts`):
  ```ts
  interface QueueItemRef { id: string; moduleId: string; track: string; kind: 'pretest'|'check'|'flash'|'quiz' }
  interface QueueInput { items: QueueItemRef[]; states: Map<string, StoredCard>; openedModules: Set<string>;
                         reviewsToday: ReviewLog[]; settings: Settings; now: number; seed: number }
  function buildQueue(input: QueueInput): string[];           // item ids in order
  function requeue(queue: string[], id: string, due: number, now: number): string[]; // append if due ≤ now+20min
  const moduleIdOf = (itemId: string) => itemId.split('#')[0];
  ```
- Queue policy:
  - **Due items:** items with state and `due ≤ now`. Bucket them by local due day, oldest first, and shuffle within each bucket using the seeded PRNG (mulberry32).
  - **Daily caps:** reviews are capped at `reviewsPerDay` minus today's reviews whose `prevState ≠ 0`. New items follow, capped at `newPerDay` minus today's reviews with `prevState = 0`.
  - **New items:** no state, kind ≠ `pretest`, and the module is in `openedModules`; quizzes are gated the same way. They are shuffled with the same PRNG.
  - **Orphans:** states whose id isn't in `items` are ignored.

- [ ] **Step 1: Failing tests**
  - A Good grade on a new card yields `reps 1` and a future due date. A later Again increments `lapses`.
  - `previews` is ordered: Again < Hard < Good < Easy.
  - `formatInterval`: `9*60e3 → "9m"`, `2*864e5 → "2d"`, `90*864e5 → "3mo"`.
  - `new items only from opened modules; pretest never enters as new`.
  - `respects newPerDay and reviewsPerDay using today's log`.
  - `daily limits reset at local midnight` (Review Focus 4): 15 new reviews logged at 23:59 local mean 0 new allowed at 23:59:30, and 15 allowed at 00:00:30 the next day.
  - `due buckets oldest day first; shuffle is deterministic for a seed and mixes tracks`.
  - `skips orphaned states` (Review Focus 1): a state for `sd-x#dead` with no matching item doesn't appear and doesn't throw.
  - `requeue` appends an Again card due in 1 min, and doesn't append a card due in 2 days.
- [ ] **Step 2: Run** `npx vitest run test/core/srs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Store ts-fsrs cards with dates as ms numbers, converting at the boundary.
- [ ] **Step 4: Run.** Expected: PASS. Also check the speed: `buildQueue` over 10,000 states finishes in under 100 ms (§8.3); assert with `performance.now()` and a generous CI margin of under 300 ms.
- [ ] **Step 5: Commit** `feat(core): FSRS scheduler and interleaved daily queue`

---

### Task 7: Mastery

**Files:**
- Create: `src/core/mastery/mastery.ts`
- Test: `test/core/mastery.test.ts`

**Interfaces:**
- Consumes: Task 6 `retrievability`.
- Produces:
  - `type MasteryLevel = 'no-cards'|'not-started'|'learning'|'familiar'|'proficient'|'mastered'`
  - `moduleMastery(itemIds: string[], states: Map<string, StoredCard>, now: number): { level: MasteryLevel; pct: number; coverage: number; reviewed: number; total: number }`, where `pct` is 0–100, rounded.
  - `trackMastery(modules: Array<ReturnType<typeof moduleMastery>>): { pct: number; level: MasteryLevel }`: the mean of `pct` over modules with items. Level: `no-cards` if no module has items, `not-started` if none has a review, otherwise the same thresholds as modules (the Mastered threshold only on `pct ≥ 90`).
  - `MASTERY_LABEL: Record<MasteryLevel, string>`: "No practice cards yet", "Not started", "Learning", "Familiar", "Proficient", "Mastered".

- [ ] **Step 1: Failing tests**
  - 0 items → `no-cards`. Items with no states → `not-started` at 0%.
  - Threshold cases: build states whose retrievability is pinned by stubbing `now` relative to `due`, or use a helper with a known R. Check 39 → learning, 40 → familiar, 69 → familiar, 70 → proficient, 89 → proficient, and ≥90 with coverage ≥0.8 → mastered.
  - Reading alone (a module record with `readAt`) doesn't change mastery.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): recall-based mastery levels`

---

### Task 8: `/today` review page, navigation, storage notice

**Files:**
- Create:
  - `src/data/learningData.ts`: `loadManifest(baseUrl)` and `loadModule(baseUrl, id)`, cached in memory, fetching `${baseUrl}data/...`.
  - `src/data/store.ts`: `getStore(): Promise<ProgressStore>`, memoized. It rejects with `StorageUnavailableError` when `indexedDB` is missing or `open` fails.
  - `src/components/{ReviewCard,GradeBar,ConfidencePicker,BottomNav,StorageNotice}/` and `src/pages/today.tsx`
- Modify: `docusaurus.config.ts` (navbar items `Today` → `/today`, `Progress` → `/progress`), `src/css/tokens.css` (only if a needed token is missing)
- Test: `e2e/today.spec.ts`

**Interfaces:**
- Consumes: Tasks 1, 5, 6. `buildQueue` gets its items from `loadModule` for every module in `openedModules` ∪ `{moduleIdOf(id) for due states}`, so the manifest stays small (§4.3).
- `ReviewCard` props: `{item: CardItem; onGraded(rating, confidence?, elapsedMs)}`, with these states:
  - **question:** an optional `ConfidencePicker` (radiogroup Guess/Unsure/Sure, shown when `settings.confidencePrompt` is on) and a "Show answer" button (Space).
  - **revealed:** the answer region has `aria-live="polite"`, focus moves to it, and a 200 ms fade+slide plays. `GradeBar` appears.
- `GradeBar` props: `{previews: Record<1|2|3|4, number>; onGrade(r)}`. Each button shows the label plus `formatInterval`, with an aria-label like "Good, next in 4 days". Keys 1–4 grade.
- Quizzes in the queue render `QuizQuestion` (from Task 4) with `onAnswer` → `quizRating`, then a "Next" button (Enter).
- Each grade calls `gradeCard`, `putCard` and `addReview` (uuid via `crypto.randomUUID()`), then `requeue` and advances. The header shows `n / total` and the track label.
- Empty queue: "Nothing due right now." When no module has been opened yet: "Open a module in Learn to unlock its cards." with a link. At the end of a session: "Done for today — N reviewed."
- `BottomNav`: shown only below 600 px, on `/today` and `/progress`. Items Today · Learn · Progress, inside a `nav` landmark with `aria-current` on the active one. Practice joins in phase 4.
- `StorageNotice`: "Progress can't be saved in this browser (storage is blocked or unavailable). You can still read everything in Learn."

- [ ] **Step 1: Failing e2e**
  - `full session`:
    - Mark the flashcards module as opened. Task 9 adds the real "visit sets `readAt`" behaviour, so until then the test visits `today/` once (which creates the stores), then writes `{id: 'sd-flashcards', readAt: Date.now(), updatedAt: Date.now()}` into the `modules` store with raw `indexedDB.open('prep-handbook')` in `page.evaluate`. Task 9 replaces this seeding with a real visit.
    - Go to `today/`. The header shows `1 / 15` (15 new per day).
    - Press Space, and the answer is visible and focused. Press 3, and the header shows `2 / 15`.
    - Reload: the count continues from today's log (`1` already reviewed).
  - `quiz item in queue`: open `sql-vs-nosql`. A quiz appears, and answering it shows the explanation and the "Next" button.
  - `grade buttons label intervals`: `getByRole('button', {name: /Good, next in/})` is visible.
  - `explains when storage is unavailable` (Review Focus 3): `addInitScript` deletes `window.indexedDB`. `today/` shows the StorageNotice, and `learn/system-design/caching/` still renders.
  - axe on `today/` in light and dark, at phone and desktop sizes: no violations. On phone, the bottom nav is visible and its touch targets are at least 44 px.
- [ ] **Step 2: Run** `npm run build && npx playwright test e2e/today.spec.ts`. Expected: FAIL (404).
- [ ] **Step 3: Implement.** The page body sits inside `<BrowserOnly>`, and nothing touches IndexedDB during SSR.
- [ ] **Step 4: Run** the spec, then the full `npm run e2e`, `npm test`, `npm run typecheck` and `npm run lint:css`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: Today review queue with grading, quizzes and phone navigation`

---

### Task 9: Module pages — opened tracking, header, pretest, explain-it

**Files:**
- Create: `src/theme/DocItem/Content/index.tsx` (a **wrap** swizzle: `npm run swizzle @docusaurus/theme-classic DocItem/Content -- --wrap --typescript`), `src/components/{ModuleHeader,MasteryMeter,ExplainIt}/`
- Modify:
  - `content/system-design/03-caching/caching.md`: add `## Pretest` near the top with 3 short cards about cache basics, vendor-neutral, so the feature has real content. Ruling: this is content the spec assigns to a content project; 3 cards are enough to make the pretest testable.
  - `src/css/tokens.css`: add `--c-mastery-1…4`, a sequential ramp from neutral to accent in both themes.
  - `test/tokens.test.ts`: mastery steps have ≥3:1 against `--c-surface`.
- Test: `e2e/module.spec.ts`

**Interfaces:**
- Consumes: `useDoc().frontMatter.id` as the module id; Tasks 5–7; `loadModule`.
- On mount, the wrapper calls `putModule({...existing, readAt: existing.readAt ?? now})`, which unlocks this module's cards for the queue (§6 gating).
- `MasteryMeter` props: `{level: MasteryLevel; pct: number}`. Five segments with `role="meter"`, `aria-valuenow={pct}`, `aria-valuemin=0`, `aria-valuemax=100`, `aria-valuetext="Familiar, 62%"`, and a visible text label.
- `ModuleHeader`:
  - Shows `⏱ {minutes} min` and the mastery meter, or "No practice cards yet — contribute", linking to the doc's `editUrl`.
  - Shows a pretest call-to-action when the module has pretest cards and `pretestAt` is unset: "Take the {n}-question pretest". It opens an inline panel that runs them through `ReviewCard` with the copy "Guessing first helps you remember the answer when you read it — wrong answers are expected."
  - Finishing the panel grades the cards (creating their state) and sets `pretestAt`.
- `ExplainIt`: shown after the content on modules with items. "Explain it in your own words" is a labelled textarea, autosaved to `modules.notes` 500 ms after typing stops, with a "Saved" status that has `aria-live="polite"`.
- The wrapper renders nothing extra on pages without frontmatter `id`, and during SSR it renders only the original content (hydration-safe).

- [ ] **Step 1: Failing e2e**
  - `visiting a module unlocks its cards`: visit the flashcards page, then `today/` shows cards. Replace the Task 8 seeding with this.
  - `pretest`: the caching page shows "Take the 3-question pretest". Completing it hides the call-to-action on reload, and those 3 cards exist in the store.
  - `explain it persists`: type in the box, wait for "Saved", reload, and the text is still there.
  - `mastery meter`: after grading 1 flashcard Good, the flashcards page meter reads "Learning".
  - `no-cards module`: `learn/system-design/observability/` shows "No practice cards yet — contribute" with a link to github.com.
  - axe on the caching page with the panel open: no violations.
- [ ] **Step 2: Run** `npm run build && npx playwright test e2e/module.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** the full suite (`npm test`, `npm run e2e`, typecheck, lint). Expected: PASS.
- [ ] **Step 5: Commit** `feat: module header with mastery and pretest, explain-it notes`

---

### Task 10: `/progress` — mastery by track, export and import

**Files:**
- Create: `src/pages/progress.tsx`
- Test: `e2e/progress.spec.ts`

**Interfaces:**
- Consumes: Tasks 5 and 7, `loadManifest`/`loadModule`, `TRACKS` (`scripts/tracks.json`), `MasteryMeter`, `BottomNav`, `StorageNotice`.
- Page layout: one section per track (label from `tracks.json`) showing the track `MasteryMeter`, then a list of modules with items, each with its meter and a link.
  - Module JSON loads only for modules that have items (manifest `cards + quizzes > 0`).
  - Modules without items are summarized as one line: "N modules have no practice cards yet."
- Export button downloads `prep-handbook-progress-YYYY-MM-DD.json` from `exportAll(manifest.contentVersion)`.
- Import is a labelled file input → `importMerge`. The result is announced (`aria-live`): "Imported: 12 added, 3 updated." or the error message.

- [ ] **Step 1: Failing e2e**
  - Grade 2 cards in `today/`. On `progress/`, System Design shows "Learning".
  - Export, capturing the `download` event, and the file parses with `app: 'prep-handbook'`.
  - Clear the site data in a new context, import the file, and "Imported: 2 added" appears; the meter matches again.
  - Importing a `.json` containing `{}` shows an error and changes nothing.
  - axe on `progress/` in both themes: no violations.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat: progress page with mastery by track and export/import`

---

### Task 11: Installable and offline (PWA)

**Files:**
- Modify:
  - `package.json`: add `@docusaurus/plugin-pwa` 3.10.2, exact.
  - `docusaurus.config.ts`: plugin options `{offlineModeActivationStrategies: ['appInstalled', 'standalone', 'queryString'], injectManifestConfig: {globPatterns: ['**/*.{html,js,css,json,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024}, pwaHead: [manifest link, theme-color #0969da, apple-touch-icon]}`.
- Create:
  - `static/manifest.json`: `name "Prep Handbook"`, `short_name "Prep"`, `start_url "/interview-prep-handbook/today/"`, `scope "/interview-prep-handbook/"`, `display "standalone"`, `background_color "#ffffff"`, `theme_color "#0969da"`, plus icons 192, 512 and a maskable 512.
  - `scripts/make-icons.mjs`: renders `static/img/logo.svg` with Playwright Chromium to the three PNGs; the maskable one has 20% padding on `#0969da`. Commit the PNGs.
- Test: `e2e/offline.spec.ts`

- [ ] **Step 1: Failing e2e** `full review session works offline`, the phase "done when" (§12):
  - Phone viewport. Visit `learn/system-design/flashcards/?offlineMode=1`, then wait for `navigator.serviceWorker.ready` and for the precache to finish (poll `caches.keys()` until a workbox precache exists).
  - `context.setOffline(true)`.
  - Go to `today/`, review 3 cards with Space then 3, and reload; the count persists.
  - Open `learn/system-design/caching/` offline, and it renders.
  - `GET manifest.json` is valid JSON with the `start_url` above, and each icon URL returns 200.
- [ ] **Step 2: Run** `npm run build && npx playwright test e2e/offline.spec.ts`. Expected: FAIL (no service worker).
- [ ] **Step 3: Implement.** If the plugin doesn't build with this Docusaurus setup, stop and ledger a ruling with the error before trying anything else.
- [ ] **Step 4: Run** the full suite. Also check the size: the total precache is printed by the build, and app-route JS is under 200 KB gzipped (§8.3), measured from `build/assets/js` for the `/today` chunk list. Ledger the numbers.
- [ ] **Step 5: Commit** `feat: installable offline app (PWA)`

---

### Task 12: Accessibility review, design critique, docs, ship

**Files:**
- Modify: `README.md` (the checks table gains `npm run content:check`, plus a "Practice" section), `CLAUDE.md` (card and quiz formats, and the content:check rule), `CONTRIBUTING.md` (create: card, quiz and pretest formats; ids reset when a question's wording changes; vendor-neutral rule).

- [ ] **Step 1:** Screenshot `/today` (question, revealed and quiz states), `/progress`, and the caching page with its header and pretest. Use phone and desktop sizes in light and dark, with Playwright into the scratchpad.
- [ ] **Step 2:** Run the `design:accessibility-review` and `design:design-critique` skills on those screens. Fix every Critical and Major finding, each one RED→GREEN with an e2e assertion. Ledger the minors as deferred.
- [ ] **Step 3:** Docs. Run the full suite (`npm test`, `content:check`, typecheck, lint, build, `npm run e2e`). Expected: all green.
- [ ] **Step 4:** Check the git identity, push `phase-2-3-practice`, open the PR (`gh pr create`), and wait for `check` and `card-churn`. Ask the user before merging. After the merge, watch the deploy, then run `e2e/offline.spec.ts`'s flow by hand against the live site.

---

## Out of scope (later phases or separate)

- Calibration view and `/settings`: phase 5. Settings are stored now with defaults.
- `/practice`, problems and the code runner: phase 4.
- CSP meta tag and `release.yml`: §9/§10, picked up with phase 4.
- Syntax highlighting inside JSON-embedded answers: answers show plain `<pre><code>` in `/today`.
- Writing cards for every module: content project 1.
