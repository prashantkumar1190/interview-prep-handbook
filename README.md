# Prep Handbook

**Learn the job. Pass the interview.**

A free, open-source handbook for software engineers, students, engineering managers, forward deployed engineers and AI engineers. It goes deep on the *why* behind each topic (design decisions, tradeoffs, failure modes) so you can do the job well, not just recite answers.

**Read it online → https://prashantkumar1190.github.io/interview-prep-handbook/**

Spaced-repetition review, quizzes and a code runner are on the way. See the [design doc](docs/superpowers/specs/2026-12-22-learning-platform-design.md).

## Tracks

| Track | What's inside |
|---|---|
| [System Design](content/system-design/README.md) | Fundamentals, storage, caching, messaging, distributed systems, observability, 24 case studies |
| [DSA](content/dsa/README.md) | Data structures, core patterns, dynamic programming, problem sets, low-level design, concurrency |
| [AI Engineering](content/ai-engineering/README.md) | RAG, agents, evals, guardrails, provider abstraction, serving, LLMs vs SLMs, enterprise AI |
| [Senior & Staff](content/senior-staff/README.md) | Technical leadership, reliability, security, performance, API design |
| [Behavioral](content/behavioral/README.md) | Story bank, leadership principles, career narrative, technical presentations |
| [Certifications](content/certifications/claude/README.md) | Study guides for Claude developer and architect certifications |

## Run locally

```bash
cd website
npm ci
npm start        # dev server with live reload
```

## Contributing

Fixes, new modules and translations (Python, Java, TypeScript, C++, Go) are welcome. Every page has an "Edit this page" link. A full contributor guide is coming soon.

## License

- Code (`website/`): [MIT](LICENSE)
- Content (`content/`): [CC BY-SA 4.0](LICENSE-CONTENT)
