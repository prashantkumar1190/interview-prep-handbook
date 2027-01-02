# Contributing

Thanks for helping. Fixes, new pages, practice cards and code translations (Python, Java, TypeScript, C++, Go) are all welcome. Every page on the site has an "Edit this page" link that opens the file on GitHub.

## Ground rules

- **Content is plain markdown in `content/`** and must read well on github.com as well as on the site.
- **Vendor-neutral.** No company-specific parallels or product pitches; this is a generic handbook.
- **Depth over speed.** Explain the *why*: design decisions, tradeoffs, failure modes.
- **Never change an existing `id` or `slug`** in a page's frontmatter: progress and links depend on them. For a new page, run `node scripts/frontmatter.mjs ../content` from `website/` to generate them.
- **Behavioral content is templates and frameworks only**, never personal stories.

## Practice content

Cards and quizzes are written inside the page itself, so they render on GitHub too, and the app picks them up at build time.

### Flashcards

A card is a paragraph that starts with a bold `Q:`, followed by its answer. The answer runs until the next question, heading, horizontal rule or quiz block, and can include lists, code and tables.

```markdown
**Q:** Why can a cache that holds 10% of keys serve 90% of reads?

A: Access is skewed: a few hot keys get most of the traffic.
```

The heading a card sits under sets its kind:

| Heading | Kind | Used for |
|---|---|---|
| `## Pretest` | pretest | 2–4 questions offered *before* reading. Guessing first, even wrongly, makes the answer stick. Put this section right after the page title. |
| `## Check yourself` | check | Questions after a section, to test what was just read. |
| anything else | flash | Ordinary review cards. |

### Quizzes

A quiz is a fenced block with the language `quiz`, containing YAML. Put quizzes under a `## Quiz` heading near the end of the page.

````markdown
```quiz
q: Which strategy keeps the cache in sync with the database on every write?
options:
  - Cache-aside
  - Write-through
  - Write-behind
answer: 1
explain: "Write-through writes both on every write. The cost is double write latency."
```
````

- `answer` is the **0-based** index of the correct option.
- `explain` says why the answer is right *and* why the tempting wrong ones are wrong.
- Quote values that contain `:` or start with special characters.

### Ids, and why wording matters

Each card and quiz gets an id from a hash of its question text. If you **reword a question, it becomes a new card** and everyone's review history for the old one is dropped. Fixing a typo is fine; avoid rewording questions for style. Pull requests that change question text get an automatic comment listing the affected cards.

## Problem file format

Each coding problem is one file: `content/dsa/10-problems/<id>.md`. The id is the title in kebab case (`two-sum`), and it is also the file name. The folder is flat on purpose: no URL or path reveals the pattern, which "Hide patterns" mode relies on. Add the problem to the table in that folder's `README.md`.

Frontmatter adds two fields to the generated ones:

```yaml
difficulty: easy          # easy, medium or hard
patterns:                 # slugs from website/scripts/patterns.json; the first is the main one
  - arrays-hashing
```

`content:check` rejects an unknown pattern, and `difficulty` on any page outside `10-problems/`.

The body is a set of `##` sections. [Two Sum](content/dsa/10-problems/two-sum.md) uses all of them:

| Section | Required | Notes |
|---|---|---|
| `## Problem` | yes | The statement, **in your own words**. Never paste problem text from another site; examples and constraints are facts and can be kept. |
| `## Examples` | | `**Example N**`, then an ```` ```input ```` block and an ```` ```output ```` block, in pairs. An optional `Explanation:` line follows. |
| `## Constraints` | | A list. |
| `## Hints` | | A numbered list. The page reveals one hint per click. |
| `## Approach`, `## Complexity`, `## Solution` | Solution, with at least one code block | Shown behind "Show approach and solution". |
| `## Starter code` | | ```` ```java starter ```` (one block per language). The editor opens with it; the section itself is not shown. |
| `## Follow-ups`, `## Similar problems` | | Plain markdown. |

**Starters are full programs.** A starter compiles and runs as is. It holds the empty method to fill in plus a `main` that calls it on each example and **prints one line per example, in example order**. After a run, the workspace compares stdout with the `output` blocks line by line, ignoring whitespace, and shows ✓ or ✗ for each example. This is a check of the examples, not a judge: there are no hidden tests. Java is compiled as `Main.java`, so either name the class `public class Main` or leave it non-public (the existing starters use `class Solution` with a `main` method).

The approach and solution render on the page only; they are never shipped in the problem's JSON. Code runs on [wandbox.org](https://wandbox.org) only when the reader presses Run, and the workspace says so: "Code runs on wandbox.org — don't paste secrets."

## App screens

Home, Today, Practice, Progress, Quiz and problem pages are built from the shared components in `website/src/components/ui` (Button, Pill, SegmentedControl, Tabs, ProgressBar, Kbd, Card) and the design tokens in `website/src/css/tokens.css`. Use those rather than restyling per component:

- **Tokens only.** No raw hex outside `tokens.css` (stylelint fails the build); add a token, with a light and a dark value, and extend `test/tokens.test.ts` if it carries text or a control edge.
- **44 px touch targets.** Size controls with `var(--row-h)`: 36 px with a mouse, 44 px under `(pointer: coarse)` or below 997 px.
- **Never colour alone.** Links in text are underlined; state also shows as text or shape (✓/✗, "Due today", the switch knob).

## Check your change

From `website/`:

```bash
npm ci                    # once; also turns on the pre-commit hook
npm run content:check     # frontmatter, cards, quizzes and problems; errors name the file and line
npm start                 # preview with live reload
```

The pre-commit hook runs the fast checks; CI runs everything, including the build (which fails on broken links) and the browser tests. See the checks table in the [README](README.md#checks).
