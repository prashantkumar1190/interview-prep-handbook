---
id: ai-llms-vs-slms-overview
title: Module 08 — LLMs vs SLMs
slug: /ai-engineering/llms-vs-slms/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 08 — LLMs vs SLMs

## The Core Tradeoff

| Dimension | LLM (GPT-4o, Claude, Gemini) | SLM (Mistral 7B, Phi-3, Llama 3.1 8B) |
|-----------|------------------------------|----------------------------------------|
| Quality | Best for complex reasoning | Good for well-defined tasks |
| Latency | 1-5s typical | 100-500ms self-hosted |
| Cost | $1-15 per million tokens | Infrastructure cost only |
| Privacy | Data leaves your infra | Full data control |
| Offline | No | Yes |
| Customization | Fine-tune is costly | Fine-tune is accessible |

## When SLMs Win

1. **Latency is critical** — real-time features, autocomplete, streaming UI
2. **Cost at scale** — high volume, well-defined task, LLM is expensive
3. **Data privacy** — regulated data, can't send to third-party APIs
4. **Offline / edge** — mobile, devices, air-gapped environments
5. **Specialized domain** — fine-tuned SLM often beats general LLM on narrow tasks

## When LLMs Win

1. **Complex reasoning** — multi-step logic, planning, ambiguous instructions
2. **Broad knowledge** — general questions, open-ended tasks
3. **Low volume** — cost savings from SLM don't justify the engineering overhead
4. **Fast prototyping** — no fine-tuning pipeline needed

## Fine-Tuning SLMs

**When to fine-tune:**
- You need consistent output format (JSON schema, specific tone)
- Domain vocabulary the base model doesn't know
- Distilling a complex LLM prompt into a faster model

**Methods:**

| Method | Full Params | VRAM | Use When |
|--------|-------------|------|----------|
| Full fine-tune | Yes | High (40-80GB for 7B) | Maximum quality, have resources |
| LoRA | No (low-rank adapters) | Medium (16-24GB for 7B) | Standard fine-tuning approach |
| QLoRA | No (quantized + LoRA) | Low (8-12GB for 7B) | Consumer GPU, tight budget |

**LoRA intuition:** instead of updating all weights, inject small trainable matrices into attention layers. Full model stays frozen. Much less memory, nearly as good quality.

## Distillation

**Knowledge distillation:** train a small model to mimic a large model's outputs.

Process:
1. Generate a large dataset of (prompt, LLM response) pairs using the teacher model
2. Fine-tune the student SLM on this dataset
3. Student learns to replicate teacher's style, format, and reasoning patterns

**Use case:** you have a perfect GPT-4o prompt → distill into a 7B model that does the same thing 10x cheaper.

## Notable SLMs

| Model | Params | Strengths |
|-------|--------|-----------|
| Phi-3 Mini (Microsoft) | 3.8B | Surprisingly capable, tiny |
| Mistral 7B | 7B | Strong baseline, great for fine-tuning |
| Llama 3.1 8B | 8B | Meta's open model, instruction-tuned variants |
| Gemma 2 9B | 9B | Google, strong reasoning for size |
| Qwen 2.5 7B | 7B | Strong on code and multilingual |

