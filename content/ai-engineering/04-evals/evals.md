---
id: ai-evals
title: Evals — Measuring LLM System Quality
slug: /ai-engineering/evals
track: ai-engineering
prerequisites: []
minutes: 5
tags: []
---

# Evals — Measuring LLM System Quality

## Why Evals Are Hard (and Essential)

LLM outputs are probabilistic and free-form. "Correct" is often subjective. You can't unit test your way to a good LLM system.

**Core rule:** if you can't measure it, you can't improve it. Build evals before building features. Otherwise you're shipping blind.

---

## Offline Evals (Pre-production)

Run against a fixed labeled dataset before deployment.

### Exact Match

```java
double exactMatchEval(List<Map<String, String>> examples) {
    int correct = 0;
    for (Map<String, String> ex : examples) {
        String prediction = model.predict(ex.get("input"));
        if (prediction.strip().equalsIgnoreCase(ex.get("expected").strip())) {
            correct++;
        }
    }
    return (double) correct / examples.size();
}
```

Good for: classification, structured output, yes/no, multiple choice.

### Heuristic / Regex

```java
boolean hasCitation(String output) {
    return output.matches(".*\\[\\d+\\].*");  // has [1] [2] style citations
}

boolean isValidJson(String output) {
    try {
        new ObjectMapper().readTree(output);
        return true;
    } catch (Exception e) {
        return false;
    }
}

boolean isWithinLength(String output, int maxChars) {
    return output.length() <= maxChars;
}
```

Good for: format compliance, structural requirements.

### LLM-as-Judge

Use a strong LLM to grade outputs:

```java
// Using the Anthropic Java SDK
AnthropicClient client = new AnthropicClient();

static final String JUDGE_PROMPT = """
    You are evaluating an AI assistant's response to a user question.

    Question: %s
    Reference answer: %s
    AI response: %s

    Rate the AI response on:
    1. Correctness (1-5): Does it match the reference answer?
    2. Completeness (1-5): Does it cover all key points?
    3. Hallucination (yes/no): Does it state anything false?

    Respond as JSON: {"correctness": N, "completeness": N, "hallucination": "yes/no", "reasoning": "..."}""";

Map<String, Object> llmJudge(String question, String reference, String response) throws Exception {
    Message result = client.messages().create(
        CreateMessageParams.builder()
            .model("claude-opus-5-5")
            .maxTokens(500)
            .messages(List.of(Map.of(
                "role", "user",
                "content", String.format(JUDGE_PROMPT, question, reference, response)
            )))
            .build()
    );
    return new ObjectMapper().readValue(result.getContent().get(0).getText(), Map.class);
}
```

**LLM-as-judge risks:**
- Positional bias: prefers first option when comparing two
- Verbosity bias: prefers longer responses
- Self-serving bias: LLM prefers responses that look like its own outputs
- Mitigation: randomize order, use diverse judge models, calibrate against human scores

### Semantic Similarity

```java
// Using a Java embedding library (e.g., DJL or similar)
double semanticSimEval(String prediction, String reference) {
    float[] embPrediction = embeddingModel.encode(prediction);
    float[] embReference = embeddingModel.encode(reference);
    return cosineSimilarity(embPrediction, embReference);
}

double cosineSimilarity(float[] a, float[] b) {
    double dot = 0, normA = 0, normB = 0;
    for (int i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

Good for: open-ended answers where exact wording doesn't matter.

---

## Online Evals (Production)

Monitor quality in real traffic.

### User Signals

```
Thumbs up/down       → direct quality signal
Regenerate clicked   → implicit negative signal
Copy clicked         → implicit positive signal
Follow-up question   → may indicate incomplete answer
Session abandonment  → may indicate failure
```

**Instrumentation:**

```java
void trackResponseFeedback(String sessionId, String responseId, String feedbackType) {
    analytics.track("ai_feedback", Map.of(
        "session_id", sessionId,
        "response_id", responseId,
        "type", feedbackType,   // "positive", "negative", "regenerate"
        "model", responseMetadata.get("model"),
        "latency_ms", responseMetadata.get("latency")
    ));
}
```

### Shadow Testing

Run new model/prompt in parallel, compare outputs without showing new version to users:

```java
String handleRequest(String userMessage) {
    // Production response (shown to user)
    String prodResponse = prodModel.complete(userMessage);

    // Shadow response (logged, not shown)
    String shadowResponse = newModel.complete(userMessage);
    logger.logShadow(userMessage, prodResponse, shadowResponse);

    return prodResponse;
}
```

---

## Eval Dataset Construction

### Golden Set

Manually curated examples with verified expected outputs. Small but high quality.

```java
List<Map<String, String>> goldenSet = List.of(
    Map.of(
        "input", "What is the capital of France?",
        "expected_output", "Paris",
        "category", "factual",
        "difficulty", "easy"
    )
    // ...
);
```

**Avoid:** cherry-picking easy examples. Include hard cases, edge cases, failure modes.

### Synthetic Data Generation

```java
List<Map<String, Object>> generateEvalExamples(String topic, int n) throws Exception {
    String prompt = String.format("""
        Generate %d diverse evaluation examples for an AI assistant about %s.

        For each example provide:
        - A realistic user question
        - The correct expected answer
        - Difficulty: easy/medium/hard

        Focus on edge cases, ambiguities, and common misconceptions.

        Output as JSON array: [{"question": "...", "answer": "...", "difficulty": "..."}]""",
        n, topic);

    String response = llm.complete(prompt);
    return new ObjectMapper().readValue(response, List.class);
}
```

### Production Log Mining

Sample actual user queries, have humans label responses:

```java
// Sample 1% of production traffic
boolean shouldSample(String requestId) {
    return Math.abs(requestId.hashCode()) % 100 == 0;
}

// Queue for human labeling
if (shouldSample(requestId)) {
    labelingQueue.push(Map.of(
        "query", query,
        "response", response,
        "labeler_instructions", "Rate 1-5: does this fully answer the question?"
    ));
}
```

---

## Regression Testing

Before shipping any change (prompt, model, retrieval), run against eval set:

```java
Map<String, Object> regressionTest(Config newConfig, List<Map<String, String>> evalDataset,
                                    double threshold) {
    List<Double> baselineScores = runEval(PROD_CONFIG, evalDataset);
    List<Double> newScores = runEval(newConfig, evalDataset);

    double baselineAvg = baselineScores.stream().mapToDouble(Double::doubleValue).average().orElse(0);
    double newAvg = newScores.stream().mapToDouble(Double::doubleValue).average().orElse(0);

    if (newAvg < baselineAvg * threshold) {
        return Map.of("pass", false, "regression", baselineAvg - newAvg);
    }
    return Map.of("pass", true, "delta", newAvg - baselineAvg);
}
```

---

## Eval Metrics Summary

| Metric | Use when | Tools |
|--------|---------|-------|
| Accuracy / F1 | Classification | sklearn |
| BLEU / ROUGE | Translation, summarization | nltk, evaluate |
| Semantic similarity | Open-ended, synonyms ok | sentence-transformers |
| LLM-as-judge score | Complex quality dimensions | Claude Opus, GPT-4o |
| Latency p50/p99 | Performance | Prometheus |
| Hallucination rate | Factual accuracy | LLM-as-judge + grounding check |
| Refusal rate | Safety compliance | Pattern match + LLM-judge |
