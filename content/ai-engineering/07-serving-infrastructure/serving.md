---
id: ai-serving-infrastructure-serving
title: Serving Infrastructure
slug: /ai-engineering/serving-infrastructure/serving
track: ai-engineering
prerequisites: []
minutes: 5
tags: []
---

# Serving Infrastructure

## The Inference Stack

```
Request → Load Balancer → Inference Server (vLLM / TGI / TensorRT-LLM) → GPU(s)
```

Inference serving is fundamentally different from training. Training: maximize GPU throughput on big batches. Inference: minimize latency for interactive users.

---

## KV Cache

**The critical optimization that makes LLM serving practical.**

Transformer attention computes Key-Value pairs for every token. These can be reused if the prefix is the same.

```
Request 1: system_prompt + user_message_A → compute KV for all tokens
Request 2: system_prompt + user_message_B → system_prompt KV already cached!
                                            → only compute KV for user_message_B
```

**Without KV cache:** every request re-computes the system prompt from scratch.
**With KV cache:** system prompt computed once per server startup (or per cache duration).

**Practical implication:** put stable content (system prompt, few-shot examples, documents) at the beginning of the prompt. Providers cache by prefix.

```java
// Anthropic prompt caching (cost optimization)
// Using Anthropic Java SDK
AnthropicOkHttpClient client = AnthropicOkHttpClient.fromEnv();

Message response = client.messages().create(
    MessageCreateParams.builder()
        .model("claude-opus-5-5")
        .maxTokens(2048)
        .addSystemOfTextBlockParam(TextBlockParam.builder()
            .text("You are an expert assistant...")
            .cacheControl(CacheControlEphemeral.builder().build()) // cache this prefix
            .build())
        .messages(messages)
        .build()
);
// Input tokens that hit cache cost 90% less
```

---

## Batching

**Why batch:** GPUs have massive parallelism — processing 1 request uses a tiny fraction of GPU. Batching N requests together uses it efficiently.

| Strategy | Description | Use when |
|----------|-------------|---------|
| **Static batching** | Wait for N requests, process together | Offline batch jobs |
| **Continuous batching** | Add new requests as slots free up | Online serving (vLLM) |
| **Dynamic batching** | Auto-tune batch size based on load | Auto-scaling systems |

**vLLM's PagedAttention:** manages KV cache like virtual memory paging → allows much larger effective batch sizes → higher GPU utilization.

---

## Quantization

Reduce model weights from 32-bit to 16-bit or 8-bit or 4-bit:

| Precision | Memory | Quality loss | Use case |
|-----------|--------|-------------|---------|
| FP32 | 100% | None (baseline) | Training |
| FP16 / BF16 | 50% | Negligible | Standard inference |
| INT8 | 25% | Minimal | Edge, cost optimization |
| INT4 | 12.5% | Small | Mobile, very cost-sensitive |
| GGUF Q4_K_M | ~12% | Small | Local inference (llama.cpp) |

```java
// Load quantized model — Python/HuggingFace tooling handles quantization at deploy time.
// From Java: call the served quantized model via its HTTP endpoint (vLLM, Ollama, HF TGI)
// started with --load-in-4bit via CLI or Docker:
//
//   vllm serve meta-llama/Llama-3.1-8B-Instruct \
//       --quantization awq --load-in-4bit --gpu-memory-utilization 0.9
//
// Java client calls the OpenAI-compatible endpoint:
OpenAIClient client = OpenAIClient.builder()
    .baseUrl("http://localhost:8000/v1")
    .apiKey("none")
    .build();

ChatCompletion result = client.chat().completions().create(
    ChatCompletionCreateParams.builder()
        .model("meta-llama/Llama-3.1-8B-Instruct")
        .addUserMessage("Hello")
        .build()
);
```

---

## Speculative Decoding

**Problem:** autoregressive generation is slow — one token at a time.

**Idea:** use a small draft model to predict N tokens ahead, verify with big model in parallel:

```
Small model (fast): predicts tokens 1-5 speculatively
Large model (slow): verifies tokens 1-5 in one forward pass
                    accept all if match, reject at first mismatch

Result: often 2-3x speedup for the large model
```

Effective when draft and target model have similar style (same family, different size).

---

## Streaming

Always stream for user-facing applications:

```java
// Streaming response — user sees tokens as they're generated
// Using Anthropic Java SDK
AnthropicOkHttpClient client = AnthropicOkHttpClient.fromEnv();

MessageCreateParams params = MessageCreateParams.builder()
    .model("claude-sonnet-5-5")
    .maxTokens(1024)
    .addUserMessage("Explain quantum computing")
    .build();

try (MessageStream stream = client.messages().stream(params)) {
    stream.getTextStream()
          .forEach(text -> System.out.print(text)); // print each token as it arrives
}
```

**Why streaming matters:**
- Time-to-first-token (TTFT) ≈ instant feel vs waiting 5 seconds
- Users read as model generates → perceived latency much lower
- Server can start work on next request while tokens stream

---

## Load Balancing for Inference

Inference servers are stateful (KV cache). Load balancing strategies:

| Strategy | Cache hits | Latency |
|----------|-----------|---------|
| **Round robin** | Low | Balanced |
| **Session affinity** | High for same user | Uneven load |
| **Prefix-aware routing** | High if requests share prefix | Complex |
| **Least loaded** | Low | Optimal utilization |

For production: **prefix-aware routing** maximizes cache hit rate → significant cost savings.

---

## GPU Memory Math

Rough calculation for model deployment:

```
FP16 memory = model_parameters × 2 bytes

7B model  = 7B × 2 bytes = 14 GB → needs 1× A100 (40GB) or 2× RTX 3090 (24GB)
13B model = 26 GB  → needs 1× A100 80GB or 2× A100 40GB
70B model = 140 GB → needs 4× A100 80GB (tensor parallel)
```

Plus KV cache overhead: depends on context length and batch size.

```
KV cache per token ≈ 2 × n_layers × d_model × 2 bytes
GPT-3: ~1.3 MB per token sequence of length 2048
```

---

## Latency Breakdown

```
Request → Network → Tokenize → TTFT (time to first token) → Streaming tokens
              ↑                        ↑                           ↑
           ~10ms                  ~200-2000ms                ~20-100ms per token
```

**TTFT dominated by:** context length (processing input tokens), queue time, model size.

**Tokens per second dominated by:** model size, GPU memory bandwidth, batch size.

---

## vLLM Quick Start

```bash
pip install vllm

# Serve model
python -m vllm.entrypoints.openai.api_server \
    --model meta-llama/Llama-3.1-8B-Instruct \
    --max-model-len 32768 \
    --gpu-memory-utilization 0.9

# Call OpenAI-compatible API
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "meta-llama/Llama-3.1-8B-Instruct", "messages": [{"role": "user", "content": "Hello"}]}'
```

**vLLM key features:** continuous batching, PagedAttention, OpenAI-compatible API, speculative decoding support.
