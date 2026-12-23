---
id: ai-evals-overview
title: Module 04 — Evals
slug: /ai-engineering/evals/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 04 — Evals

## Why Evals Are Hard

Unlike traditional software, LLM outputs are probabilistic and free-form. "Correct" is often subjective. You can't unit test your way to a good LLM system.

**Rule:** if you can't measure it, you can't improve it. Build evals before building features.

## Offline Evals (Pre-production)

Run against a fixed dataset before deployment.

### Exact Match / Heuristic
- Compare output to expected answer exactly or with simple rules
- Works for: structured output (JSON), code, classification, yes/no questions
- Fast, cheap, deterministic

### LLM-as-Judge
- Use a strong LLM (e.g. GPT-4o, Claude Opus) to grade outputs
- Prompt: "Given this question and answer, rate correctness on 1-5 and explain"
- Works for: open-ended answers, summaries, style adherence
- Tradeoffs: expensive, biased toward models similar to judge, non-deterministic

**Reduce LLM judge bias:**
- Use reference answers (compare output vs ground truth, not just the question)
- Use pairwise comparison (which answer is better: A or B?) — more reliable than absolute scores
- Cross-check with multiple judges

### RAGAS (RAG evaluation)
Metrics specifically for RAG pipelines:
- **Faithfulness:** does the answer stay true to the retrieved context?
- **Answer relevance:** does the answer address the question?
- **Context precision:** are the retrieved chunks actually relevant?
- **Context recall:** were all relevant chunks retrieved?

### Human Evaluation
- Ground truth: expensive but authoritative
- Build a small labeled dataset — even 50-100 examples gives signal
- Use for calibration, not at scale

## Online Evals (Production)

Monitor quality in live traffic.

| Signal | What | How |
|--------|------|-----|
| Implicit feedback | Did user accept/regenerate/edit? | Instrument the UI |
| Explicit feedback | Thumbs up/down | Log + store |
| Downstream outcomes | Did user complete their goal? | Funnel analytics |
| Latency / cost | Is performance within budget? | Metrics |
| Error rates | Refusals, format failures, hallucinations | Automated classifiers |

## A/B Testing LLM Systems

- Test model version A vs B on live traffic
- Assign users to cohorts, track downstream metrics
- Minimum detectable effect matters — LLM quality improvements are often small, need enough traffic

## Building an Eval Pipeline

```
1. Define: what does "good" look like for your use case?
2. Create a dataset: golden examples (question + ideal answer)
3. Run your system on the dataset
4. Score with multiple evaluators (heuristic + LLM judge + human sample)
5. Track over time — regressions are silent without this
6. Gate deployments: don't ship if eval scores drop below threshold
```

**Practical advice:** start with 20-50 manually curated examples that cover your edge cases. That's enough to catch regressions.
