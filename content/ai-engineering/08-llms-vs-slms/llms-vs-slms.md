---
id: ai-llms-vs-slms
title: LLMs vs SLMs
slug: /ai-engineering/llms-vs-slms
track: ai-engineering
prerequisites: []
minutes: 4
tags: []
---

# LLMs vs SLMs

## The Core Tradeoff

| Dimension | LLM (Claude Opus, GPT-4o) | SLM (Mistral 7B, Phi-3, Llama 3.1 8B) |
|-----------|--------------------------|----------------------------------------|
| Quality | Best for complex reasoning | Good for well-defined narrow tasks |
| Latency | 1-5s typical API | 100-500ms self-hosted |
| Cost | $3-75 per 1M tokens | Infrastructure cost only |
| Privacy | Data leaves your infrastructure | Full data control |
| Offline | Requires internet | Fully local |
| Customization | Fine-tune is costly ($$$) | Fine-tune is accessible |
| Context window | 100K-1M tokens | 4K-128K |
| Maintenance | None (vendor) | Model updates, infra management |

---

## When SLMs Win

### 1. Latency is Critical

```
Real-time autocomplete: LLM = 1-3s delay (bad UX)
                        SLM = 100-200ms (acceptable)

Streaming UI: SLM starts producing tokens 10x faster
```

### 2. Cost at Scale

```
1M requests/day × 500 tokens/request = 500M tokens/day

LLM (Claude Sonnet at $3/1M input):  ~$1,500/day
SLM (self-hosted, 1× A100 GPU):       ~$80/day ($3/hr GPU)

Break-even: usually around 100K-500K tokens/day
```

### 3. Data Privacy

- Regulated industries: healthcare (HIPAA), finance (SOC2), EU (GDPR)
- Internal data you can't send to third-party APIs
- Air-gapped environments (defense, government)

### 4. Specialized Domain

A fine-tuned 7B model often beats a general 70B model on a narrow task:

```java
// General GPT-4o vs fine-tuned Llama on medical coding
// General: 78% accuracy on ICD-10 coding
// Fine-tuned 7B: 91% accuracy — trained on medical records

// Why: fine-tuning adapts weight space to domain distribution
```

### 5. High-Volume Structured Tasks

Classification, extraction, summarization with consistent format:
- Input distribution is narrow and predictable
- Output format is well-defined
- Quality gap narrows significantly with few-shot or fine-tuning

---

## When LLMs Win

- Complex reasoning, math, multi-step logic
- Novel tasks you can't anticipate (general assistant)
- Large context (100K+ tokens of documents)
- Zero-shot generalization to new domains
- Highest quality matters more than cost/latency
- Early stage (before you have training data to fine-tune)

---

## Fine-Tuning

### When to Fine-Tune

```
Have labeled examples? → Maybe
Only a few hundred? → Few-shot prompting is probably better
Thousands+ examples? → Fine-tuning likely worth it
Consistent task with stable distribution? → Fine-tuning
Behavior change (style, format, refusals)? → Fine-tuning
Knowledge injection? → RAG is cheaper and updatable
```

### Fine-Tuning Approaches

| Approach | Params trained | Memory | Quality |
|----------|---------------|--------|---------|
| Full fine-tuning | All | High | Best |
| LoRA | Low-rank adapters (~0.1-1% of params) | Low | Near-full |
| QLoRA | LoRA on quantized model | Very low | Good |
| Prefix tuning | Soft prompt tokens | Minimal | OK |

**LoRA (Low-Rank Adaptation)** — most practical:

```java
// LoRA fine-tuning — Python/HuggingFace peft ecosystem handles training.
// Conceptual configuration (passed to Python training script):
//   r = 16            // rank of adaptation matrices
//   lora_alpha = 32   // scaling factor
//   target_modules = ["q_proj", "v_proj"]  // which attention layers to adapt
//   lora_dropout = 0.1
//
// From Java: consume the LoRA-merged model via its served endpoint
// (vLLM, TGI, or Ollama) the same way as any other model — no Java changes needed.
// Only ~0.5% of parameters are trained → LoRA merge fits on a single GPU.
```

### Training Data Format

```java
// Standard instruction fine-tuning format
record TrainingExample(String instruction, String input, String output) {}

List<TrainingExample> trainingExamples = List.of(
    new TrainingExample(
        "Classify this supplier email as: urgent / routine / spam",
        "Dear vendor, Please provide updated W-9 form by EOD",
        "urgent"
    ),
    new TrainingExample(
        "Extract purchase order number from this document",
        "PO# 2024-78341 for 50 units of Product SKU-9821...",
        "2024-78341"
    )
);
```

---

## Knowledge Distillation

Train a small student model to mimic a large teacher model:

```
Teacher (GPT-4o) generates answers on 100K examples
Student (Llama 7B) trained to match teacher's outputs

Result: student gets teacher-level quality on the training distribution
```

```java
// Distillation dataset generation
record DistillationExample(String input, String teacherOutput) {}

List<DistillationExample> generateDistillationData(
        List<Map<String, String>> examples, TeacherModel teacherModel) {
    List<DistillationExample> dataset = new ArrayList<>();
    for (Map<String, String> ex : examples) {
        // Get teacher response
        String teacherResp = teacherModel.complete(ex.get("input"));

        // Also get teacher's soft labels (logprobs) for classification tasks
        dataset.add(new DistillationExample(ex.get("input"), teacherResp));
    }
    return dataset;
}
```

---

## Model Selection Heuristic

```
                           Task volume?
                          /            \
                      High              Low
                    /                      \
           Quality critical?             LLM
              /         \
          Yes             No
           |               |
         LLM          SLM fine-tuned
         
           Data privacy required?
                   |
                  Yes → SLM (self-hosted)
                   No → LLM or SLM API
```

