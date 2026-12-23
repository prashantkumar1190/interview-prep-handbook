---
id: ai-serving-infrastructure-overview
title: Module 07 — Serving Infrastructure
slug: /ai-engineering/serving-infrastructure/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 07 — Serving Infrastructure

## The Inference Stack

```
Request → Load Balancer → Inference Server (vLLM / TGI / TensorRT-LLM) → GPU(s)
```

## KV Cache

**What it is:** transformer attention computes key-value pairs for every token in context. These can be cached and reused across requests that share a prefix.

**Why it matters:**
- Without cache: re-compute all previous tokens on every new token generated
- With cache: only compute new tokens, reuse cached KV pairs
- Makes long-context generation much cheaper

**Practical implications:**
- System prompts that are identical across users benefit enormously from prefix caching
- Anthropic's prompt caching (and OpenAI's) work this way — structure prompts so the stable part comes first

## Batching

**Naive batching:** wait until N requests arrive, process together — adds latency  
**Continuous batching (iteration-level scheduling):** add new requests mid-generation, don't wait for a batch to finish  
**Speculative decoding:** a small draft model generates tokens, large model verifies — 2-3x speedup for auto-regressive generation

**Why batching matters:** GPU utilization is highest when processing many tokens in parallel. Single-request serving leaves GPU idle.

## Quantization

Reduce model weights from 32-bit or 16-bit floats to lower precision:

| Format | Memory | Quality | Use When |
|--------|--------|---------|----------|
| FP32 | 4 bytes/param | Reference | Training |
| FP16 / BF16 | 2 bytes/param | ≈ FP32 | Standard inference |
| INT8 | 1 byte/param | Slight degradation | Cost reduction |
| INT4 | 0.5 bytes/param | Noticeable on complex tasks | Very constrained environments |
| GGUF (Q4_K_M etc.) | Variable | Tunable | Local/edge inference |

**Rule:** FP16/BF16 for production cloud inference. INT8 when cost matters and quality is acceptable. INT4 for local or edge.

## GPU Economics

**Cloud options:**
- NVIDIA A100 (40/80GB): $2-4/hr — standard for training and large inference
- NVIDIA H100 (80GB): $4-8/hr — fastest inference, best for high-throughput
- NVIDIA L4 (24GB): ~$0.70/hr — cost-effective for medium models
- Consumer GPUs (3090/4090): 24GB VRAM, great for local fine-tuning

**Model memory rule of thumb:**
- Model params (billions) × precision bytes × 1.2 overhead ≈ VRAM needed
- 7B model in FP16: ~14GB → fits on L4 or 2× consumer GPUs
- 70B model in FP16: ~140GB → needs 2× A100 80GB or 4× A100 40GB

## When to Self-Host vs API

| Factor | API (OpenAI/Anthropic) | Self-hosted |
|--------|------------------------|-------------|
| Privacy | Data leaves your infra | Full control |
| Cost at scale | Expensive per token | Fixed infra cost |
| Maintenance | None | Significant |
| Latest models | Immediate | Lag behind frontier |
| Latency | Variable | Tunable |

**Rule:** start with APIs. Self-host when: privacy requirements prevent external data transfer, OR volume makes API cost exceed infra cost (usually >$10K/month).

## Inference Servers

| Server | Notes |
|--------|-------|
| vLLM | Most popular open source, continuous batching, PagedAttention |
| TGI (HuggingFace) | Good ecosystem integration |
| TensorRT-LLM (NVIDIA) | Fastest on NVIDIA hardware, complex setup |
| Ollama | Local development, simple |
| llama.cpp | CPU inference, low-resource environments |
