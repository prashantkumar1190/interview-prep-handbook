# Prep Handbook

**Learn the job. Pass the interview.**

A free, open-source handbook for software engineers, students, engineering managers, forward deployed engineers and AI engineers. It goes deep on the *why* behind each topic (design decisions, tradeoffs, failure modes) so you can do the job well, not just recite answers.

**Read it online → https://prashantkumar1190.github.io/interview-prep-handbook/**

## Practice

The site is also a study app, built on how memory works:

- **Home:** opens on what to do today: how many cards and re-solves are due, a preview of the queue, where you left off, each track's mastery, and problems solved per pattern. The top bar shows today's count on every practice screen.
- **Today:** a daily review queue of flashcards and quiz questions, scheduled by spaced repetition (FSRS). Cards from a page unlock once you open it. Solved problems come back as re-solves after 1, 7 and 30 days.
- **Practice:** 140 coding problems grouped by pattern in learning order, each group with its own progress. Filter by status and difficulty, and tick a problem to mark it solved straight from the list. Turn on "Hide patterns" to get a flat list and guess the pattern before the tags and hints appear.
- **Problem pages:** a workbench with the problem, hints (one at a time), solution and your notes on the left, and on problems with starter code an editor on the right that runs your code and shows a pass/fail card per example. Solved and Couldn't solve sit in the header and schedule the re-solves. On phones it becomes Problem, Code and Result tabs with the actions pinned at the bottom.
- **Quizzes:** every scenario quiz in one place, by topic or all at once, for free practice (answers aren't recorded).
- **On every page:** a short pretest before you read (guessing first helps the answer stick), "check yourself" cards, a scenario quiz, and a box to explain the idea in your own words.
- **Progress:** mastery per page and track, measured by what you can still recall, not by what you've read, plus problems solved and pattern-guess accuracy.
- **Offline and installable:** add it to your home screen and review with no connection.

| Home | Practice | Problem page |
|---|---|---|
| ![Home: things to review today, continue, tracks and problems solved by pattern](website/static/img/readme/home.png) | ![Practice: problems grouped by pattern with difficulty, status and a solved checkbox](website/static/img/readme/practice.png) | ![Problem page: statement on the left, the editor and passing example cards on the right](website/static/img/readme/problem.png) |

Progress stays in your browser. Export it from Progress to back it up or move it to another device. The one thing sent anywhere is your code when you press Run: it runs on [wandbox.org](https://wandbox.org), so don't paste secrets. See the [design doc](docs/superpowers/specs/2026-12-22-learning-platform-design.md).

## Tracks

| Track | What's inside |
|---|---|
| [DSA](content/dsa/README.md) | Data structures, core patterns, dynamic programming, problem sets, low-level design, concurrency |
| [System Design](content/system-design/README.md) | Fundamentals, storage, caching, messaging, distributed systems, observability, 24 case studies |
| [AI Engineering](content/ai-engineering/README.md) | RAG, agents, evals, guardrails, provider abstraction, serving, LLMs vs SLMs, enterprise AI |
| [Senior & Staff](content/senior-staff/README.md) | Technical leadership, reliability, security, performance, API design |
| [Behavioral](content/behavioral/README.md) | Story bank, leadership principles, career narrative, technical presentations |
| [Certifications](content/certifications/claude/README.md) | Study guides for Claude developer and architect certifications |

## Run locally

```bash
cd website
npm ci           # also turns on the pre-commit hook
npm start        # dev server with live reload
```

### Checks

| Command (in `website/`) | What it checks | Runs |
|---|---|---|
| `npm test` | Unit tests: frontmatter, code tabs, diagram prep, colour contrast (text and control edges), card/quiz/problem parsing, scheduling, re-solve ladder, code runner, storage, mastery, quiz shuffle, the shared tabs, CSP | pre-commit hook + CI |
| `npm run content:check` | Every page's frontmatter, cards, quizzes and problems are valid (errors name the file and line) | pre-commit hook + CI |
| `npm run typecheck` / `npm run lint:css` | Types; no hard-coded colours outside `tokens.css` | pre-commit hook + CI |
| `npm run build` | Full site; fails on any broken link | CI |
| `npm run build && npm run e2e` | Browser checks: every diagram renders, WCAG 2.1 AA (light/dark, phone/desktop), no sideways scroll, type scale, touch targets, keyboard focus, code tabs, search, review queue (`today.spec`), progress export/import, offline (`offline.spec`). App screens: the top bar and its counts (`topbar.spec`), Home's plan and first visit (`home.spec`), the problem page's tabs, header outcome, deep links, phone layout and small-laptop fit (`problem-page.spec`), the editor, runs, example cards, drafts, notes, shortcuts and runner failures, with the runner mocked (`workspace.spec`), `/practice` groups, filters, quick solve and "Hide patterns" leaks (`practice.spec`), the quiz hub (`quiz.spec`), the shared UI components (`ui.spec`), the Content Security Policy (`csp.spec`) and the JS budget, under 200 KB gzipped for Home, Today, Practice, Progress and Quiz (`budget.spec`) | CI |

First browser run: `npx playwright install chromium`. Skip the hook once with `git commit --no-verify`.

## Contributing

Fixes, new modules and translations (Python, Java, TypeScript, C++, Go) are welcome. Every page has an "Edit this page" link. See [CONTRIBUTING.md](CONTRIBUTING.md) for the card, quiz, pretest and problem formats, and [ROADMAP.md](ROADMAP.md) for what's planned.

## License

- Code (`website/`): [MIT](LICENSE)
- Content (`content/`): [CC BY-SA 4.0](LICENSE-CONTENT)
