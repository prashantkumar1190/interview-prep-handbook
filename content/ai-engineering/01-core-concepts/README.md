---
id: ai-core-concepts-overview
title: Module 01 — Core Concepts
slug: /ai-engineering/core-concepts/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 01 — Core Concepts

## Transformers (Intuition, Not Math)

**The key innovation:** attention — every token can attend to every other token in context.

Before transformers: RNNs processed tokens sequentially, couldn't parallelize, forgot early context.  
Transformers: process all tokens in parallel, attention weights determine relevance.

**Self-attention in plain English:**
- For each token, compute how much it should "pay attention" to every other token
- Weighted combination of values based on those attention scores
- Multi-head: run attention multiple times with different learned projections → capture different relationship types

**What you need to know practically:**
- Context window = max tokens model can attend to at once (input + output)
- Longer context = more memory, more compute, diminishing returns at extremes
- Position encoding: tokens have no inherent order, so position is injected

## Embeddings

**What they are:** dense vector representations of text (or images, code, etc.) where semantic similarity ≈ vector proximity.

**Key properties:**
- Similar meaning → similar vectors (cosine similarity)
- Dimensionality: 768, 1536, 3072 — higher can capture more nuance
- Embedding a sentence vs a word vs a document — different models optimized for different granularities

**Use cases:** semantic search, clustering, classification, RAG retrieval, deduplication

**Models:** `text-embedding-3-small` (OpenAI), `text-embedding-004` (Google), `all-MiniLM-L6-v2` (open source, fast)

## Fine-tuning vs Prompting vs RAG

| Approach | What It Is | Use When |
|----------|------------|----------|
| Prompting | Guide behavior via instructions in context | Behavior change, format control, persona |
| RAG | Inject external knowledge at query time | Knowledge is dynamic, large, or private |
| Fine-tuning | Update model weights on domain data | Style/format consistency, domain vocabulary, speed (shorter prompts) |

**Decision framework:**
1. Can prompting solve it? → start here, cheapest
2. Does the model lack knowledge? → RAG
3. Does RAG add too much latency or the style is still wrong? → fine-tune
4. Need a small fast model for a specific task? → fine-tune an SLM

## Tokenization

- Text split into tokens (not words) — "unbelievable" = ["un", "bel", "iev", "able"]
- 1 token ≈ 0.75 words in English; non-English languages tokenize less efficiently
- Context window, pricing, and latency all measured in tokens

**Practical implication:** long system prompts cost you on every request. Optimize them.

## Temperature and Sampling

- **Temperature 0:** deterministic, picks most likely token every time — good for factual, structured output
- **Temperature 1:** full randomness from the probability distribution — good for creative tasks
- **Top-p (nucleus sampling):** sample from smallest set of tokens whose cumulative probability ≥ p
- For production: temperature 0–0.3 for factual tasks; 0.7–1.0 for generation
