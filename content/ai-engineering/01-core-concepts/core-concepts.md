---
id: ai-core-concepts
title: AI Engineering Core Concepts
slug: /ai-engineering/core-concepts
track: ai-engineering
prerequisites: []
minutes: 6
tags: []
---

# AI Engineering Core Concepts

## Transformers — The Mental Model

**Before transformers:** RNNs processed tokens one at a time, left to right. Long-range dependencies were lossy. No parallelism.

**Transformers:** process all tokens simultaneously using **attention** — each token looks at every other token and decides how much to "attend" to it.

```
Sentence: "The bank on the river was steep"
                              ↑
When encoding "bank", high attention to "river" → river bank, not financial bank
```

### Self-Attention (Intuition)

For each token, compute three vectors: **Query**, **Key**, **Value**

```
Attention(Q, K, V) = softmax(QK^T / √d_k) × V

Intuition:
- Query: "what am I looking for?"
- Key:   "what do I contain?"
- Value: "what should I contribute?"

QK^T: dot product of my query against each token's key → similarity score
Softmax: normalize into probabilities (how much to attend to each)
× V: weighted sum of values
```

**Multi-head attention:** run attention N times in parallel with different learned projections → captures different relationship types simultaneously.

### What You Actually Need to Know

| Concept | What it means practically |
|---------|--------------------------|
| Context window | Max tokens model attends to at once (input + output combined) |
| Token | ~4 chars English; word boundaries vary by tokenizer |
| Temperature | 0 = deterministic, 1 = default sampling, >1 = more random |
| Top-p (nucleus) | Sample from top-p probability mass; reduces tail nonsense |
| Logprobs | Model's confidence in each token choice |

---

## Embeddings

Dense vector representation of text. Semantically similar text → nearby vectors.

```java
// Cosine similarity of embeddings
// text-embedding-3-small: 1536 dims
// distance 0.0 = identical, 1.0 = opposite

double cosineSim(double[] a, double[] b) {
    double dot = 0, normA = 0, normB = 0;
    for (int i = 0; i < a.length; i++) {
        dot   += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

**What embeddings capture:**
- Semantic meaning: "car" and "automobile" are close
- Relationships: "king" - "man" + "woman" ≈ "queen"
- Not: exact wording, structure, format

**When to use embeddings:**
- Semantic search (find similar documents)
- Clustering (group related items)
- RAG retrieval (find relevant chunks)
- Classification input features

**Embedding models:** `text-embedding-3-small` (OpenAI), `all-mpnet-base-v2` (SentenceTransformers), `voyage-3` (Voyage AI)

---

## Prompting Strategies

### Zero-Shot vs Few-Shot

```java
// Zero-shot: just describe the task
String prompt = "Classify this review as positive or negative: 'The product broke after 2 days'";

// Few-shot: show examples first
String prompt = """
        Classify these reviews:
        "Great quality, fast shipping" → positive
        "Arrived broken, no refund" → negative
        "Works fine, nothing special" → neutral

        "The product broke after 2 days" →
        """;
```

Few-shot is surprisingly powerful. 3-5 examples often close the gap to fine-tuning for well-defined tasks.

### Chain-of-Thought (CoT)

```java
// Without CoT — model jumps to answer, often wrong on reasoning
String prompt = "If I have 15 apples and give 7 to Alice and 3 to Bob, how many do I have?";

// With CoT — model reasons step by step
String prompt = "... Let's think step by step.";
// → "15 - 7 = 8. 8 - 3 = 5. Answer: 5."
```

CoT significantly improves performance on math, logic, multi-step problems. Use for anything requiring reasoning.

### Structured Output

```java
// Force JSON output — reduces parsing failures
String prompt = """
        Extract the person's information as JSON:
        "John Smith, 35, works at Google as an SDE"

        Respond only with JSON in this exact format:
        {"name": "...", "age": ..., "employer": "...", "title": "..."}
        """;
```

For production, use provider's native structured output / function calling — higher reliability than prompting for JSON.

---

## Fine-Tuning vs RAG vs Prompting

```
Decision tree:
                    Does the task require new knowledge
                    (data the model hasn't seen)?
                    YES → RAG (inject at query time)
                              or Fine-tune (bake into weights)
                    NO  → Better prompting probably works

                    Is the knowledge static (rarely changes)?
                    YES → Fine-tune
                    NO  → RAG (can update retrieval index)

                    Is the task about STYLE/FORMAT/BEHAVIOR?
                    (not knowledge, but how to respond)
                    YES → Fine-tune
```

| Approach | Best for | Cost | Latency |
|----------|---------|------|---------|
| **Prompting** | Behavior you can describe in words | Lowest | Lowest |
| **RAG** | Factual knowledge, private data, fresh data | Medium | Medium (retrieval + LLM) |
| **Fine-tuning** | Consistent style, specialized format, behavior at scale | High upfront | Lower (smaller prompt) |
| **RAG + Fine-tune** | Domain expertise + fresh knowledge | Highest | Medium |

---

## Tokenization

Models don't see words — they see tokens. This matters for:
- **Cost:** billing by token (input + output)
- **Context limits:** "32K context" = 32K tokens
- **Performance:** some tasks change character when tokenized differently

```java
// Rough rules of thumb:
// 1 token ≈ 4 chars English
// 1 token ≈ ¾ word
// 100 tokens ≈ 75 words ≈ 1 short paragraph

// Tokens per language vary widely:
// English: 1 token/word (roughly)
// Chinese/Japanese: 1 char can be 1-3 tokens
// Code: more tokens than natural language (symbols, formatting)
```

**Why it matters for RAG:** a 500-word chunk ≈ 666 tokens. A 128K context window holds ~192 chunks maximum — but long contexts degrade attention ("lost in the middle" problem).

---

## Common Failure Modes

| Failure | Cause | Mitigation |
|---------|-------|------------|
| **Hallucination** | Model generates plausible-sounding falsehoods | RAG with citations, grounded prompts |
| **Context confusion** | Contradictory info in prompt | Clear structure, explicit priority rules |
| **Prompt injection** | User input overrides instructions | Input sanitization, structured prompts |
| **Format inconsistency** | Model ignores output format | Structured output API, schema validation |
| **Sycophancy** | Model agrees rather than corrects | Explicit "be honest even if wrong" instructions |
| **Lost in the middle** | Attention degrades on middle of long context | Put key info at start/end, not middle |
