# Prep Handbook

**Learn the job. Pass the interview.**

A free, open-source handbook for software engineers, students, engineering managers, forward deployed engineers and AI engineers. It goes deep on the *why* behind each topic (design decisions, tradeoffs, failure modes) so you can do the job well, not just recite answers.

**Read it online → https://prashantkumar1190.github.io/interview-prep-handbook/**

## Practice

The site is also a study app, built on how memory works:

- **Today:** a daily review queue of flashcards and quiz questions, scheduled by spaced repetition (FSRS). Cards from a page unlock once you open it. Solved problems come back as re-solves after 1, 7 and 30 days.
- **Practice:** 140 coding problems to filter by pattern, difficulty and status. Mark any problem solved to schedule its re-solves; problems with starter code also get an editor that runs your code and checks it against the examples. Turn on "Hide patterns" to guess the pattern before the tags and hints appear.
- **On every page:** a short pretest before you read (guessing first helps the answer stick), "check yourself" cards, a scenario quiz, and a box to explain the idea in your own words.
- **Progress:** mastery per page and track, measured by what you can still recall, not by what you've read, plus problems solved and pattern-guess accuracy.
- **Offline and installable:** add it to your home screen and review with no connection.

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
| `npm test` | Unit tests: frontmatter, code tabs, diagram prep, colour contrast, card/quiz/problem parsing, scheduling, re-solve ladder, code runner, storage, mastery, CSP | pre-commit hook + CI |
| `npm run content:check` | Every page's frontmatter, cards, quizzes and problems are valid (errors name the file and line) | pre-commit hook + CI |
| `npm run typecheck` / `npm run lint:css` | Types; no hard-coded colours outside `tokens.css` | pre-commit hook + CI |
| `npm run build` | Full site; fails on any broken link | CI |
| `npm run build && npm run e2e` | Browser checks: every diagram renders, WCAG 2.1 AA (light/dark, phone/desktop), no sideways scroll, type scale, touch targets, code tabs, search, review queue, quizzes, progress export/import, offline. Problems: the workspace (`workspace.spec`: runs, example checks, drafts, runner failures, with the runner mocked), `/practice` filters and "Hide patterns" leaks (`practice.spec`), the Content Security Policy (`csp.spec`) and the JS budget, under 200 KB gzipped for Today, Practice and Progress (`budget.spec`) | CI |

First browser run: `npx playwright install chromium`. Skip the hook once with `git commit --no-verify`.

## Contributing

Fixes, new modules and translations (Python, Java, TypeScript, C++, Go) are welcome. Every page has an "Edit this page" link. See [CONTRIBUTING.md](CONTRIBUTING.md) for the card, quiz, pretest and problem formats, and [ROADMAP.md](ROADMAP.md) for what's planned.

## License

- Code (`website/`): [MIT](LICENSE)
- Content (`content/`): [CC BY-SA 4.0](LICENSE-CONTENT)
