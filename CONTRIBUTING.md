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

## Check your change

From `website/`:

```bash
npm ci                    # once; also turns on the pre-commit hook
npm run content:check     # frontmatter, cards and quizzes; errors name the file and line
npm start                 # preview with live reload
```

The pre-commit hook runs the fast checks; CI runs everything, including the build (which fails on broken links) and the browser tests. See the checks table in the [README](README.md#checks).
