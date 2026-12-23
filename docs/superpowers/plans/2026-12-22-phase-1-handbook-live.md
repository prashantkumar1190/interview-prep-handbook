# Phase 1 — Handbook Live Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the existing content as a Docusaurus handbook on GitHub Pages, with design tokens, light/dark mode, synced language tabs, Mermaid, local search and CI/CD. The site must be usable on a phone.

**Architecture:**
- Content moves to `content/` and stays plain markdown. A generated frontmatter block gives every page a stable `id` and `slug`.
- A Docusaurus app in `website/` reads `../content` and parses `.md` as CommonMark.
- A small remark plugin turns adjacent multi-language code blocks into synced tabs.
- Design tokens in one CSS file feed Docusaurus's Infima theme.
- GitHub Actions runs CI on PRs and deploys `main` to Pages.

**Tech Stack:** Node 22, npm, Docusaurus 3.10 (classic preset, TypeScript), `@docusaurus/theme-mermaid`, `@easyops-cn/docusaurus-search-local`, vitest, stylelint, `yaml`, `unified` + `remark-parse` (tests), GitHub Actions (`actions/deploy-pages`).

**Spec:** `docs/superpowers/specs/2026-12-22-learning-platform-design.md` (§4.1, §4.2, §7.1, §9, §10, §11 steps 1–3 and 6, §12 phase 1).

## Global Constraints

- Site URL `https://prashantkumar1190.github.io`, `baseUrl: '/interview-prep-handbook/'`. Permanent; never a custom domain.
- Docs plugin: `path: '../content'`, `routeBasePath: 'learn'`, `markdown.format: 'detect'` (`.md` = CommonMark; 91 files contain `<`/`{` that break MDX).
- `onBrokenLinks: 'throw'`, `onBrokenMarkdownLinks: 'throw'`, `trailingSlash: true`.
- Mermaid `securityLevel: 'strict'`.
- Content stays readable on github.com: no `.mdx` conversions and no JSX in content files.
- Content is vendor-neutral (no company-specific parallels).
- No raw hex colors outside `website/src/css/tokens.css` (stylelint `color-no-hex`).
- All text/background token pairs meet WCAG AA, at least 4.5:1.
- System fonts only: no web fonts.
- Supported code-tab languages, in display order: `python` Python, `java` Java, `ts` TypeScript, `js` JavaScript, `cpp` C++, `go` Go. Tab `groupId: 'lang'`, `queryString: true`.
- Licenses: MIT for code, CC BY-SA 4.0 for content.
- **Git:** work on branch `phase-1-handbook`. Before **every** commit, run `git config user.name; git config user.email` and confirm `Prashant Kumar <prashantkumar1190@gmail.com>`. Never add a `Co-Authored-By` line. Never push or merge without the author's explicit OK (Task 7).

## Review Focus

1. **Frontmatter generator run twice:** the second run must change nothing (ids and slugs are permanent). Tested in Task 2 (`is idempotent`).
2. **Titles containing `:`, quotes or `#`:** frontmatter must stay valid YAML. Tested in Task 2 (`escapes YAML-hostile titles`).
3. **Code blocks inside list items or blockquotes:** they're grouped only with siblings in the same container, never across containers. Tested in Task 4 (`groups within containers only`).
4. **Deep links and refresh on Pages:** `/interview-prep-handbook/learn/system-design/caching/` must load directly, with no 404. Tested in Task 3 (build output has `learn/system-design/caching/index.html`).
5. **Phone width (375 px):** wide tables and long code lines must scroll inside their box, never widen the page. Checked in Task 3 CSS and Task 7 at 375 px.

---

### Task 1: Restructure content into `content/`

**Files:**
- Move: `dsa/ system-design/ ai-engineering/ senior-staff/ behavioral/` → `content/<same>/`; `claude-certifications/` → `content/certifications/claude/`
- Delete: `content/dsa/07-problem-sets/test.java` (empty)
- Merge then delete the shorter file of each pair in `content/system-design/08-case-studies/`. The survivor keeps its name:
  `09-distributed-file-storage.md` ← `09-dropbox.md` · `10-ride-sharing.md` ← `10-uber-ride-sharing.md` · `11-event-ticketing.md` ← `11-ticketmaster.md` · `12-video-streaming.md` ← `12-youtube.md` · `13-distributed-id-generator.md` ← `13-unique-id-generator.md` · `14-job-scheduler.md` ← `14-distributed-job-scheduler.md`
- Modify: `study.html` (TRACKS `path:` values), `content/system-design/08-case-studies/README.md` and any file linking to a deleted duplicate

**Interfaces:**
- Produces: the `content/` tree that Tasks 2–3 read. `study.html` keeps working from the repo root until phase 4.

- [ ] **Step 1: Create the branch and move the folders with `git mv`** (history is preserved).
- [ ] **Step 2: Merge each duplicate pair.** Read both files and append to the survivor any section, design variant, probe question or tradeoff row the survivor lacks. Then `git rm` the shorter file. Merge content only, without rewriting.
- [ ] **Step 3: Update links.** Prefix every `path:'…'` in `study.html` with `content/` and point the 6 deleted names at their survivors. Fix markdown links to deleted files.
- [ ] **Step 4: Verify** that every study.html path exists and nothing links to a deleted file:

```bash
grep -oE "path:'[^']+'" study.html | cut -d"'" -f2 | while read p; do [ -f "$p" ] || echo "MISSING $p"; done
grep -rnE '09-dropbox|10-uber-ride-sharing|11-ticketmaster|12-youtube|13-unique-id-generator|14-distributed-job-scheduler' content study.html
```
Expected: no output from either command.

- [ ] **Step 5: Commit** (identity check first): `git commit -m "Move content into content/, merge duplicate case studies"`

---

### Task 2: Frontmatter + category generator

**Files:**
- Create: `website/scripts/frontmatter.mjs`
- Test: `website/test/frontmatter.test.ts`
- Modify (generated): every `content/**/*.md`; create `content/**/_category_.json`

**Interfaces:**
- Produces:
  - `TRACKS: Record<string, {code: string, label: string, position: number}>`, with the values below.
  - `deriveMeta(relPath: string, markdown: string): {id: string, slug: string, title: string, track: string, minutes: number}`. `relPath` is relative to `content/`, e.g. `system-design/03-caching/caching.md`.
  - `applyFrontmatter(markdown: string, meta): string`. Idempotent: existing `id` and `slug` are kept verbatim, and only missing keys are added.
  - CLI: `node scripts/frontmatter.mjs <contentDir>` writes every `.md` and each directory's `_category_.json`. It exits 1 with the clashing paths if any `id` or `slug` repeats.

`TRACKS` values: `system-design` sd "System Design" 1 · `dsa` dsa "DSA" 2 · `ai-engineering` ai "AI Engineering" 3 · `senior-staff` staff "Senior & Staff" 4 · `behavioral` beh "Behavioral" 5 · `certifications` cert "Certifications" 6.

**Derivation rules:**
- **Segments:** strip `^\d+-` from every path segment and drop `.md`.
- **`slug`:**
  - track-root `README.md` → `/<track>`;
  - other `README.md` → `/<dir>/overview`;
  - a file whose base equals its parent dir → `/<dir>`;
  - otherwise → `/<dir>/<base>`.
- **`id`:** `<code>-` followed by the slug's segments after the track, joined by `-`. A track-root README becomes `<code>-overview`.
- **`title`:** the first `# ` heading's text, or a Title Case version of the base name.
- **`minutes`:** `max(1, ceil(words / 200))`.
- **Frontmatter key order:** `id, title, slug, track, prerequisites: [], minutes, tags: []`.
- **`_category_.json`:** `{label, position, link: {type: 'doc', id: <README id>}}`. Track dirs get their label and position from `TRACKS`. Other dirs get a Title Case label and a position from their numeric prefix; `link` is included only when a README exists.

- [ ] **Step 1: Set up vitest and write the failing tests.** Run `npx create-docusaurus@3.10.2 website classic --typescript`, then add `vitest` and `yaml` as devDependencies and add the script `"test": "vitest run"`.

```ts
import { deriveMeta, applyFrontmatter } from '../scripts/frontmatter.mjs';
test('module file', () => expect(deriveMeta('system-design/03-caching/caching.md', '# Caching & CDN\n'))
  .toMatchObject({ id: 'sd-caching', slug: '/system-design/caching', title: 'Caching & CDN', track: 'system-design' }));
test('folder readme', () => expect(deriveMeta('system-design/03-caching/README.md', '# Caching\n'))
  .toMatchObject({ id: 'sd-caching-overview', slug: '/system-design/caching/overview' }));
test('track root readme', () => expect(deriveMeta('dsa/README.md', '# DSA\n')).toMatchObject({ id: 'dsa-overview', slug: '/dsa' }));
test('nested cert', () => expect(deriveMeta('certifications/claude/ccar-f/README.md', '# X\n'))
  .toMatchObject({ id: 'cert-claude-ccar-f-overview', track: 'certifications' }));
test('minutes', () => expect(deriveMeta('dsa/a.md', 'word '.repeat(450)).minutes).toBe(3));
test('escapes YAML-hostile titles', () => {
  const out = applyFrontmatter('# CAP: "Pick 2" #1\nbody', deriveMeta('dsa/cap.md', '# CAP: "Pick 2" #1\n'));
  expect(parseFrontmatter(out).title).toBe('CAP: "Pick 2" #1');      // parseFrontmatter = test helper using `yaml`
});
test('is idempotent', () => {
  const once = applyFrontmatter('# T\nx', deriveMeta('dsa/t.md', '# T\nx'));
  expect(applyFrontmatter(once, deriveMeta('dsa/t.md', once))).toBe(once);
});
test('keeps existing id/slug', () => {
  const src = '---\nid: custom\nslug: /x\n---\n# T\n';
  expect(parseFrontmatter(applyFrontmatter(src, deriveMeta('dsa/t.md', src)))).toMatchObject({ id: 'custom', slug: '/x' });
});
```

- [ ] **Step 2: Run** `cd website && npm test`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `website/scripts/frontmatter.mjs` per the Interfaces and rules above. Use `yaml`'s `stringify` so escaping is handled.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.
- [ ] **Step 5: Generate.** Run `node scripts/frontmatter.mjs ../content`. Expected: exit 0. Then run it a second time and check that `git status --short content | wc -l` is the same after both runs, and that `git diff` shows only frontmatter additions and `_category_.json` files.
- [ ] **Step 6: Commit** (identity check first): `git commit -m "Add stable frontmatter ids and categories to content"`

---

### Task 3: Docusaurus site serving `content/`

**Files:**
- Modify: `website/docusaurus.config.ts`, `website/package.json`, `website/src/pages/index.tsx` (landing page), `website/src/css/custom.css`
- Delete: scaffold samples (`website/docs`, `website/blog`, `website/src/components/HomepageFeatures`)
- Modify content only where the build reports errors

**Interfaces:**
- Consumes: Task 2 frontmatter and `_category_.json`.
- Produces: `npm run build` → `website/build/`. Scripts: `build`, `serve`, `typecheck` (`tsc --noEmit`), `test`.

**Config values:**
- **Site:** `title: 'Prep Handbook'`, `tagline: 'Learn the job. Pass the interview.'`.
- **URL and links:** `url`, `baseUrl`, `trailingSlash`, `onBroken*` and `markdown.format` as in Global Constraints.
- **Docs plugin:**
  - `path: '../content'`, `routeBasePath: 'learn'`, `sidebarPath` → autogenerated single sidebar.
  - `editUrl: ({docPath}) => 'https://github.com/prashantkumar1190/interview-prep-handbook/edit/main/content/' + docPath`.
- **Navbar:** "Learn" (sidebar), plus the GitHub repo link on the right.
- **Footer:** "Code MIT · Content CC BY-SA 4.0".
- **Mermaid:** `themes: ['@docusaurus/theme-mermaid', ['@easyops-cn/docusaurus-search-local', {hashed: true, docsRouteBasePath: 'learn', indexBlog: false}]]`, `markdown.mermaid: true`, `themeConfig.mermaid: {theme: {light: 'neutral', dark: 'dark'}, options: {securityLevel: 'strict'}}`.
- **Prism:** `additionalLanguages: ['java', 'bash', 'sql']`.
- **Landing page:** a heading, the tagline, and 6 track cards (label and link to `/learn/<track slug>` from `TRACKS`). It's a placeholder; phase 5 replaces it.
- **CSS:** `.theme-doc-markdown table { display: block; overflow-x: auto; }` and `pre { overflow-x: auto; }` (Review Focus 5).

- [ ] **Step 1: Configure** per the values above, and remove the scaffold samples.
- [ ] **Step 2: Build** with `npm run build`. Fix each reported error at its source:
  - a broken link → fix the link in content;
  - a CommonMark or Mermaid parse error → fix the content.
  Never loosen `onBroken*` and never rename files to `.mdx`. Expected: build succeeds.
- [ ] **Step 3: Verify the routes:**

```bash
test -f build/learn/system-design/caching/index.html && test -f build/learn/dsa/index.html && echo ROUTES-OK
grep -l 'class="mermaid\|docusaurus-mermaid-container' -r build/learn | head -1
npm run typecheck
```
Expected: `ROUTES-OK`, at least one Mermaid page path, and typecheck exit 0.

- [ ] **Step 4: Commit** (identity check first): `git commit -m "Add Docusaurus handbook site reading content/"`

---

### Task 4: Synced multi-language code tabs

**Files:**
- Create: `website/plugins/remark-code-tabs/index.mjs`, `website/src/components/LangTabs/index.tsx`, `website/src/components/LangTabs/missingPreferred.ts`, `website/src/theme/MDXComponents.tsx` (swizzle: wrap)
- Test: `website/test/remark-code-tabs.test.ts`, `website/test/missingPreferred.test.ts`
- Modify: `website/docusaurus.config.ts` (docs `remarkPlugins`); `content/dsa/07-problem-sets/01-arrays-hashing.md` (add a Python Two Sum block directly after the Java one, as the live example)

**Interfaces:**
- Produces:
  - `remarkCodeTabs()`, the default export: a unified transformer.
  - `LANGS: Array<{lang: string, label: string}>` in the Global Constraints order.
  - `missingPreferred(available: string[], preferred: string | null): boolean`. True when `preferred` is non-null and not in `available`.
- **Transform:** within any parent's `children`, a run of ≥2 directly adjacent `code` nodes whose `lang` values are all in `LANGS` and all different becomes one `mdxJsxFlowElement` named `LangTabs`. Its children are `TabItem` elements (`value` = lang, `label` from `LANGS`), each wrapping the original code node, ordered by `LANGS`.
- **Globals:** `LangTabs` and `TabItem` are registered globally in `MDXComponents`, because `.md` files can't contain imports.
- **`LangTabs` behavior:** renders `@theme/Tabs` with `groupId="lang"` and `queryString`. When `missingPreferred(...)` is true, it shows the line "Not in {label} yet — contribute" linking to `useDoc().metadata.editUrl`. The preferred language is read from Docusaurus's stored tab choice for group `lang`.

- [ ] **Step 1: Write the failing tests.** Parse with `unified().use(remarkParse)`, run the plugin, inspect the tree:

```ts
test('groups adjacent python+java', () => {
  const tree = run('```java\na\n```\n```python\nb\n```');
  expect(tree.children).toHaveLength(1);
  expect(tree.children[0]).toMatchObject({ type: 'mdxJsxFlowElement', name: 'LangTabs' });
  expect(tabValues(tree.children[0])).toEqual(['python', 'java']);       // LANGS order
});
test('single block untouched', () => expect(run('```java\na\n```').children[0].type).toBe('code'));
test('same language twice not grouped', () => expect(run('```java\na\n```\n```java\nb\n```').children.map(n => n.type)).toEqual(['code', 'code']));
test('unsupported lang breaks the run', () => expect(run('```java\na\n```\n```bash\nb\n```').children.map(n => n.type)).toEqual(['code', 'code']));
test('paragraph between blocks breaks the run', () => expect(run('```java\na\n```\n\ntext\n\n```python\nb\n```').children.map(n => n.type)).toEqual(['code', 'paragraph', 'code']));
test('groups within containers only', () => {
  const tree = run('- item\n\n  ```java\n  a\n  ```\n  ```python\n  b\n  ```\n\n```go\nc\n```');
  expect(tree.children.map(n => n.type)).toEqual(['list', 'code']);      // top-level go stays alone
  expect(tree.children[0].children[0].children.some(n => n.name === 'LangTabs')).toBe(true);
});
// missingPreferred.test.ts
test.each([[['python','java'], 'go', true], [['python','java'], 'java', false], [['java'], null, false]])
  ('missingPreferred(%j, %j) = %j', (a, p, e) => expect(missingPreferred(a, p)).toBe(e));
```

- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the plugin, `missingPreferred`, `LangTabs` and the `MDXComponents` wrap. Register the plugin in docs `remarkPlugins`, then add the Python Two Sum block.
- [ ] **Step 4: Run** `npm test` and `npm run build`, then check the live example:

```bash
grep -c 'role="tablist"' build/learn/dsa/problem-sets/arrays-hashing/index.html
```
Expected: tests PASS, build OK, count ≥1. **If tabs don't render for `.md` files, stop and report BLOCKED.** Don't work around it by converting content to MDX.

- [ ] **Step 5: Commit** (identity check first): `git commit -m "Add synced language tabs for adjacent code blocks"`

---

### Task 5: Design tokens and theme

**Files:**
- Create: `website/src/css/tokens.css`, `website/.stylelintrc.json`
- Modify: `website/src/css/custom.css` (import tokens; map onto Infima; typography)
- Test: `website/test/tokens.test.ts`

**Interfaces:**
- Produces: CSS custom properties that phase 3 components use. Light values go under `:root`, dark values under `[data-theme='dark']`.

**Token values** (spec §7.1, verbatim):
- **Colors:**
  - `--c-bg` `#ffffff`/`#0d1117`
  - `--c-surface` `#f6f8fa`/`#151b23`
  - `--c-surface-2` `#eaeef2`/`#212830`
  - `--c-border` `#d0d7de`/`#3d444d`
  - `--c-text` `#1f2328`/`#e6edf3`
  - `--c-text-muted` `#57606a`/`#9198a1`
  - `--c-accent` `#0969da`/`#4493f8`
  - `--c-success` `#1a7f37`/`#3fb950`, `--c-success-bg` `#dafbe1`/`#12261e`
  - `--c-warning` `#9a6700`/`#d29922`, `--c-warning-bg` `#fff8c5`/`#272115`
  - `--c-danger` `#cf222e`/`#f85149`, `--c-danger-bg` `#ffebe9`/`#25171c`
  - `--c-grade-easy` = accent
- **Spacing:** `--space-1…8` = 4 8 12 16 24 32 48 64 px.
- **Radius:** `--radius-sm` 6px, `--radius-md` 12px, `--radius-pill` 999px.
- **Motion:** `--dur-fast` 120ms, `--dur-reveal` 200ms, `--ease` ease-out. Both durations are `0ms` under `prefers-reduced-motion: reduce`.
- **Shadows:** `--shadow-1` and `--shadow-2` in light; `none` in dark.
- **Fonts:** `--font-sans: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`, `--font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
- **Infima mapping:**
  - `--ifm-background-color` ← bg
  - `--ifm-background-surface-color` ← surface
  - `--ifm-font-color-base` ← text
  - `--ifm-color-primary` ← accent, with the six `-dark/-darker/-darkest/-light/-lighter/-lightest` shades via `color-mix()`
  - `--ifm-toc-border-color` and `--ifm-hr-background-color` ← border
  - `--ifm-font-family-base` and `--ifm-font-family-monospace` ← the font tokens
- **Reading:** `.theme-doc-markdown { font-size: 17px; line-height: 1.7; max-width: 72ch; }`.

- [ ] **Step 1: Write the failing test.** Parse `tokens.css` for each theme and compute WCAG contrast:

```ts
const pairs = [['text','bg'],['text','surface'],['text-muted','bg'],['text-muted','surface'],['accent','bg'],['accent','surface'],
               ['success','success-bg'],['warning','warning-bg'],['danger','danger-bg']];
test.each(['light','dark'])('%s theme pairs meet AA', theme => {
  const t = readTokens(theme);                                   // test helper: { 'text': '#1f2328', ... }
  for (const [fg, bg] of pairs) expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL (`tokens.css` missing).
- [ ] **Step 3: Implement** `tokens.css` and the `custom.css` mapping with the values above. If a spec value fails the test, darken (light theme) or lighten (dark theme) only that token, to the nearest passing shade, and note the change in the commit message. Set stylelint to `{"rules": {"color-no-hex": true, "color-named": "never"}, "ignoreFiles": ["src/css/tokens.css", "build/**"]}`, and add the script `"lint:css": "stylelint \"src/**/*.css\""`.
- [ ] **Step 4: Run** `npm test && npm run lint:css && npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** (identity check first): `git commit -m "Add design tokens, Infima mapping, light/dark theme"`

---

### Task 6: CI and Pages deploy workflows

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: npm scripts `typecheck`, `test`, `lint:css`, `build` (Tasks 3–5), all run in `website/`.

**Workflows:**
- **`ci.yml`:** triggered on `pull_request` and on `push` to branches other than `main`. Ubuntu, `actions/setup-node` with Node 22 and npm cache keyed on `website/package-lock.json`. Steps: `npm ci`, `npm run typecheck`, `npm test`, `npm run lint:css`, `npm run build`, with `working-directory: website`.
- **`deploy.yml`:** triggered on `push` to `main` and `workflow_dispatch`. `permissions: {contents: read, pages: write, id-token: write}`, `concurrency: {group: pages, cancel-in-progress: false}`. The build job runs the same steps as CI, then `actions/upload-pages-artifact` with `path: website/build`. The deploy job uses `needs: build`, `environment: github-pages`, and `actions/deploy-pages`.

- [ ] **Step 1: Write both workflows** per the above.
- [ ] **Step 2: Validate locally.** Run `npx --yes action-validator .github/workflows/ci.yml .github/workflows/deploy.yml`, then repeat the CI steps from a clean install: `cd website && rm -rf node_modules && npm ci && npm run typecheck && npm test && npm run lint:css && npm run build`. Expected: validator reports no errors and every command exits 0.
- [ ] **Step 3: Commit** (identity check first): `git commit -m "Add CI and GitHub Pages deploy workflows"`

---

### Task 7: README, licenses, CLAUDE.md, final review, ship

**Files:**
- Modify: `README.md` (create at repo root), `CLAUDE.md`
- Create: `LICENSE` (MIT, "Copyright (c) 2026 Prashant Kumar"), `LICENSE-CONTENT` (CC BY-SA 4.0 notice + link to the legal code)

**Content:**
- **`README.md`:** what it is (spec §1, one paragraph), the live site link, the tracks with links to `content/<track>/`, "Run locally" (`cd website && npm ci && npm start`), and a "Contributing" line (guide comes in phase 2). Licenses.
- **`CLAUDE.md`:**
  - Replace the opening line "Personal study space across three tracks…" with: public, open-source handbook and practice app; content in `content/`, site in `website/`, specs in `docs/superpowers/`.
  - Update track paths to `content/…` and add `senior-staff`, `behavioral`, `certifications`.
  - Replace "Code in Java unless otherwise specified" with "Code examples: Python and Java as adjacent blocks (rendered as tabs); add TS/JS/C++/Go when available".
  - Keep the vendor-neutral rule.

- [ ] **Step 1: Write the README, licenses and CLAUDE.md changes.**
- [ ] **Step 2: Run the full check** with `cd website && npm test && npm run lint:css && npm run typecheck && npm run build`. Expected: all pass.
- [ ] **Step 3: Check it in the browser.** Run `npm run serve` and open it at 375 px wide and at desktop width, in both light and dark mode:
  - the home page;
  - `/learn/system-design/caching/` (Mermaid);
  - `/learn/dsa/problem-sets/arrays-hashing/` (tabs: switching to Java persists across pages and reloads);
  - a page with a wide table (no horizontal page scroll at 375 px);
  - search for "consistent hashing".

  Expected: all of the above behave as described.
- [ ] **Step 4: Review the UI.** Run the design plugin's `design:accessibility-review` and `design:design-critique` on the served home and caching pages. Fix any WCAG AA failures, and record the remaining critique points in the PR description.
- [ ] **Step 5: Commit** (identity check first): `git commit -m "Add README, licenses, update CLAUDE.md for the platform"`
- [ ] **Step 6: Ship, only after the author's explicit OK.** Ask first, then:
  1. Re-check the git identity and that `gh auth status` shows `prashantkumar1190` active.
  2. `git push -u origin phase-1-handbook`
  3. Enable Pages with the Actions source: `gh api -X POST repos/prashantkumar1190/interview-prep-handbook/pages -f build_type=workflow`.
  4. Merge to `main` the way the author picks: fast-forward or PR.
  5. Watch `deploy.yml` with `gh run watch`.

  Expected: `https://prashantkumar1190.github.io/interview-prep-handbook/` serves the handbook.
