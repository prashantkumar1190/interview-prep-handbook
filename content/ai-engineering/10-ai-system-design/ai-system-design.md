---
id: ai-ai-system-design
title: AI Engineering System Design — Case Studies
slug: /ai-engineering/ai-system-design
track: ai-engineering
prerequisites: []
minutes: 26
tags: []
---

# AI Engineering System Design — Case Studies

Interview-style case studies for AI-native system design questions.
Format: scale → architecture diagram → key decisions → follow-ups.

---

## Design an LLM Serving Infrastructure

**Requirements:** serve a large language model (e.g. 70B parameter) to thousands of concurrent users with low latency and high throughput.

### Scale estimation
- 10K concurrent users, avg 500 input tokens + 200 output tokens per request
- Target: p50 TTFT (Time To First Token) < 500ms, p99 < 2s
- 1 A100 (80 GB) at bf16 → 70B model needs 2×80 GB GPUs minimum

### Architecture diagram

```
 ┌──────────────────────────────────────────────────────────────────┐
 │                        CLIENT TIER                               │
 │   Browser / Mobile App / API Consumer                           │
 └──────────────────────┬───────────────────────────────────────────┘
                        │  HTTPS (streaming SSE / WebSocket)
 ┌──────────────────────▼───────────────────────────────────────────┐
 │                    INFERENCE GATEWAY                             │
 │   Auth → Rate Limit → Request Queue → Load Balancer             │
 └──────┬─────────────────────┬────────────────────────────────────┘
        │                     │
 ┌──────▼──────┐       ┌──────▼──────┐       ┌─────────────┐
 │  Worker 1   │       │  Worker 2   │       │  Worker N   │
 │  (vLLM)     │       │  (vLLM)     │  ...  │  (vLLM)     │
 │             │       │             │       │             │
 │ ┌─────────┐ │       │ ┌─────────┐ │       │ ┌─────────┐ │
 │ │Scheduler│ │       │ │Scheduler│ │       │ │Scheduler│ │
 │ │Cont.    │ │       │ │Cont.    │ │       │ │Cont.    │ │
 │ │Batching │ │       │ │Batching │ │       │ │Batching │ │
 │ └────┬────┘ │       │ └────┬────┘ │       │ └────┬────┘ │
 │      │      │       │      │      │       │      │      │
 │ ┌────▼────┐ │       │ ┌────▼────┐ │       │ ┌────▼────┐ │
 │ │KV Cache │ │       │ │KV Cache │ │       │ │KV Cache │ │
 │ │(Paged  │ │       │ │(Paged  │ │       │ │(Paged  │ │
 │ │Attn)   │ │       │ │Attn)   │ │       │ │Attn)   │ │
 │ └────┬────┘ │       │ └────┬────┘ │       │ └────┬────┘ │
 └──────┼──────┘       └──────┼──────┘       └──────┼──────┘
        │  Tensor Parallel (NVLink)                  │
 ┌──────▼──────────────────────────────────────────────────────────┐
 │                       GPU CLUSTER                               │
 │                                                                 │
 │   Node 1: [GPU 0]──[GPU 1]──[GPU 2]──[GPU 3]  (NVLink)        │
 │                 ↕ Tensor Parallel ↕                             │
 │   Node 2: [GPU 4]──[GPU 5]──[GPU 6]──[GPU 7]  (NVLink)        │
 │                 ↕ Pipeline Parallel (Infiniband) ↕              │
 │   Node 1: Layers  1–40    Node 2: Layers 41–80                 │
 └─────────────────────────────────────────────────────────────────┘

Continuous Batching (iteration-level scheduling):
─────────────────────────────────────────────────
  Time →  t1    t2    t3    t4    t5    t6
  Slot A: [req1──────────────── DONE]
  Slot B: [req2──────── DONE]
  Slot C: [req3──────────────────────── DONE]
  Slot D:               [req4 inserted when slot freed at t3]
                                   [req5 inserted at t4]
  ↑ GPU never idles — new requests fill freed slots immediately
```

### Key design decisions

**1. Continuous batching** — GPU utilization rises from ~30% (naïve batch) to 80–90%. As soon as one sequence completes, that slot is immediately filled with a new request.

**2. PagedAttention (KV Cache)** — KV cache stored in non-contiguous memory pages (like OS virtual memory). Pages shared across requests with identical prefixes (same system prompt → compute once, cache for all users).

**3. Parallelism strategy**
- **Tensor parallel** (within a node, NVLink): split each layer's weight matrix across GPUs. All GPUs participate in every token. Minimizes latency.
- **Pipeline parallel** (across nodes, Infiniband): each node runs a range of layers. Lower bandwidth needed. Better for throughput.

**4. Quantization**
| Precision | VRAM vs fp16 | Quality Loss | Use when |
|---|---|---|---|
| fp16/bf16 | 1× (baseline) | Negligible | Default |
| int8 | 0.5× | Minimal | Memory-constrained |
| int4 (GPTQ/AWQ) | 0.25× | Moderate | Edge / cost-sensitive |

**5. Autoscaling** — scale on GPU memory utilization + queue depth (not CPU). Pre-warm instances: 70B model takes 2–5 min to load weights → maintain warm standby pool.

### Follow-ups
- **Speculative decoding:** small draft model predicts N tokens → large model verifies in one pass. 2–3× speedup on output-bound workloads.
- **Disaggregated prefill/decode:** separate GPU pools for prefill (compute-bound) vs decode (memory-bandwidth-bound).

---

## Design a RAG Pipeline (Retrieval-Augmented Generation)

**Requirements:** given a user question, retrieve relevant documents from a large corpus and pass them to an LLM to generate a grounded answer.

### Scale estimation
- 10M documents, avg 2 KB each → 20 GB raw text
- After chunking (512 tokens/chunk) → ~50M chunks
- Each chunk embedded as 1536-dim float → 50M × 1536 × 4 bytes = ~300 GB vector storage
- Query latency budget: < 2 sec end-to-end

### Architecture diagram

```
 INGESTION PIPELINE (offline / batch)
 ══════════════════════════════════════════════════════════════════
 ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌────────────┐
 │ Raw Docs │───▶│ Chunker  │───▶│ Embedder │───▶│Vector Store│
 │(S3/Blob) │    │          │    │(batch)   │    │(Pinecone / │
 │          │    │Fixed-size│    │          │    │ Weaviate / │
 │          │    │512 tokens│    │1536-dim  │    │ pgvector)  │
 │          │    │50 overlap│    │vectors   │    │            │
 └──────────┘    └────┬─────┘    └──────────┘    └────────────┘
                      │
                      ▼ also store
                 ┌──────────────────────┐
                 │   Metadata Store     │
                 │   (PostgreSQL)       │
                 │   doc_id | source    │
                 │   title  | timestamp│
                 └──────────────────────┘
                      │ also index for
                      ▼ BM25 keyword search
                 ┌──────────────────────┐
                 │  Keyword Index       │
                 │  (Elasticsearch /    │
                 │   BM25)              │
                 └──────────────────────┘

 QUERY PIPELINE (online, per request)
 ══════════════════════════════════════════════════════════════════
 ┌──────────┐
 │User Query│
 └────┬─────┘
      │
      ├──────────────────────────────────────┐
      ▼                                      ▼
 ┌──────────┐                         ┌──────────┐
 │  Query   │                         │  BM25    │
 │ Embedder │                         │  Keyword │
 │ (1536-d) │                         │  Search  │
 └────┬─────┘                         └────┬─────┘
      │                                    │
      ▼                                    ▼
 ┌──────────┐                         ┌──────────┐
 │   ANN    │                         │ Top-100  │
 │  Search  │                         │ by BM25  │
 │ Top-100  │                         │          │
 │ (HNSW)   │                         │          │
 └────┬─────┘                         └────┬─────┘
      │                                    │
      └──────────────┬─────────────────────┘
                     │  Reciprocal Rank Fusion (RRF)
                     ▼  merge + deduplicate
              ┌──────────────┐
              │  Top-100     │
              │  Combined    │
              │  Candidates  │
              └──────┬───────┘
                     │
                     ▼
              ┌──────────────┐
              │  Reranker    │
              │  (cross-     │
              │  encoder)    │
              │  Top-100     │
              │   → Top-5    │
              └──────┬───────┘
                     │
                     ▼
              ┌──────────────┐
              │ Context      │
              │ Builder      │
              │ (format      │
              │ chunks +     │
              │ citations)   │
              └──────┬───────┘
                     │
                     ▼
              ┌──────────────┐    ┌────────────┐
              │     LLM      │───▶│  Answer    │
              │  (with RAG   │    │  + Sources │
              │   context)   │    │            │
              └──────────────┘    └────────────┘
```

### Key design decisions

**1. Chunking strategy** — the most underrated decision. Fixed-size (simple, loses boundaries) vs semantic (paragraph splits, better coherence) vs hierarchical (store both paragraph + doc-level summaries, retrieve at both levels). Chunk size tradeoff: larger = more context but dilutes relevance score.

**2. Reranking (the quality multiplier)** — bi-encoder (embedding similarity) is fast but coarse. Cross-encoder reranker scores (query, chunk) pairs directly — much higher quality. Pattern: embed → retrieve 100 → rerank → pass top 5 to LLM.

**3. Hybrid search** — dense vectors miss exact keyword matches ("contract #A-12345"). BM25 catches keywords but misses semantic. Hybrid (Reciprocal Rank Fusion) gives both.

**4. ANN algorithms**
- **HNSW:** graph-based, O(log n), high recall, high memory. Best for quality-sensitive.
- **IVF:** cluster-based, lower memory, good for billion-scale.

### Follow-ups
- **Stale docs:** embed with `created_at`, apply recency decay, or freshness pre-filter.
- **Hallucination mitigation:** ask LLM to cite the source for each claim; post-hoc check facts against retrieved chunks.

---

## Design an AI Guardrails System

**Requirements:** intercept every LLM request and response to enforce safety, compliance, and quality policies — without destroying latency.

### Scale estimation
- 100K requests/day → ~1.2 req/sec average, 50 req/sec peak
- Each check must add < 100ms (p99)
- Policies: PII detection, toxicity, prompt injection, topic restriction, format validation

### Architecture diagram

```
                        ┌──────────┐
                        │  Client  │
                        └────┬─────┘
                             │ request
                             ▼
 ┌───────────────────────────────────────────────────────────────┐
 │                    INPUT GUARDRAIL PIPELINE                   │
 │                                                               │
 │  Raw Prompt                                                   │
 │       │                                                       │
 │       ├──────────────────────────────────────────────┐        │
 │       │                                              │        │
 │       ▼  (run in parallel)                           │        │
 │  ┌─────────┐  ┌─────────────┐  ┌──────────────┐    │        │
 │  │  Regex  │  │  PII / NER  │  │  Injection   │    │        │
 │  │Blocklist│  │  Scanner    │  │  Classifier  │    │        │
 │  │ < 1 ms  │  │  10–30 ms   │  │  10–50 ms    │    │        │
 │  └────┬────┘  └──────┬──────┘  └──────┬───────┘    │        │
 │       │              │                │             │        │
 │       └──────────────┴────────────────┘             │        │
 │                      │ any BLOCK?                   │        │
 │               ┌──────▼──────┐                       │        │
 │               │  UNCERTAIN? │──────────────────────▶│        │
 │               │  escalate   │                       │        │
 │               └──────┬──────┘                       │        │
 │                      │                              │        │
 │                      ▼                              │        │
 │              ┌──────────────┐                       │        │
 │              │ LLM-as-Judge │  only if uncertain    │        │
 │              │  200–500 ms  │  (expensive, rare)    │        │
 │              └──────┬───────┘                       │        │
 │                     │                               │        │
 │  ┌──────────────────▼────────────────────────────┐  │        │
 │  │  Decision: PASS / BLOCK (429) / MODIFY (redact)│  │        │
 │  └──────────────────┬────────────────────────────┘  │        │
 └─────────────────────┼──────────────────────────────-┘        │
                       │ PASS (prompt may be modified)
                       ▼
              ┌────────────────┐
              │   LLM API      │
              │ (OpenAI/Claude)│
              └───────┬────────┘
                       │ response
 ┌─────────────────────▼──────────────────────────────────────────┐
 │                   OUTPUT GUARDRAIL PIPELINE                    │
 │                                                                │
 │  LLM Response                                                  │
 │       │                                                        │
 │       ├─────────────────────────────────────────┐             │
 │       ▼  (run in parallel)                      │             │
 │  ┌──────────┐  ┌──────────────┐  ┌───────────┐  │             │
 │  │Toxicity  │  │  PII         │  │ Format    │  │             │
 │  │Classifier│  │  Redaction   │  │ Validator │  │             │
 │  │          │  │  (replace    │  │ (JSON     │  │             │
 │  │          │  │  entities)   │  │  schema)  │  │             │
 │  └────┬─────┘  └──────┬───────┘  └─────┬─────┘  │             │
 │       └───────────────┴─────────────────┘             │        │
 │                       │ any BLOCK?                             │
 │  ┌────────────────────▼──────────────────────────────┐         │
 │  │  Decision: PASS / BLOCK (redact + deliver) / ERROR │         │
 │  └────────────────────┬──────────────────────────────┘         │
 └───────────────────────┼────────────────────────────────────────┘
                         │
                         ▼
                    ┌──────────┐    ┌────────────────────┐
                    │  Client  │    │ Audit Log           │
                    │ Response │    │ (every decision     │
                    └──────────┘    │  logged, no raw PII)│
                                    └────────────────────┘

Latency Budget:
  Total: 2000ms
  ├── Input guardrails:  150ms  (parallel checks)
  ├── LLM call:         1500ms
  ├── Output guardrails: 200ms  (streaming: check per chunk)
  └── Network:           150ms
```

### Key design decisions

**1. Layered checks (fast → slow)** — never run expensive checks on everything. Blocklist/regex first (< 1ms), local classifier second (10–50ms), LLM-as-judge only when lower layers are uncertain.

**2. Run checks in parallel** — PII scanner + injection classifier + topic filter all run simultaneously. Reduces total input pipeline latency to max(individual check), not sum.

**3. PII handling modes**
- **Detect only:** log and alert, let through (audit)
- **Redact input:** replace before sending to LLM → `[NAME]`, `[EMAIL]`
- **Redact output:** scrub PII that LLM echoes back

**4. Streaming output checks** — check per sentence/chunk as tokens arrive, not after full response. Cuts perceived latency significantly.

**5. Policy-as-config** — each policy is a YAML config entry. Different tenants get different policy sets. No code changes to add a new policy.

### Follow-ups
- **False positives at scale:** 1% FPR × 100K requests/day = 1000 blocked legitimate requests. Run in shadow mode (log-only) before enforcing.
- **Adversarial robustness:** paraphrasing bypasses keyword classifiers → LLM-as-judge for high-risk categories.

---

## Design an LLM Gateway / AI Proxy

**Requirements:** middleware between applications and multiple LLM providers — routing, fallbacks, cost tracking, rate limiting, caching, observability.

### Scale estimation
- 50 internal apps, 500K requests/day → ~6 req/sec average
- 20 models across OpenAI, Anthropic, Azure, local vLLM
- Gateway overhead target: < 5ms, 99.9% uptime even during provider outages

### Architecture diagram

```
 ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐
 │ App1 │  │ App2 │  │ App3 │  │ App4 │  │ AppN │
 └──┬───┘  └──┬───┘  └──┬───┘  └──┬───┘  └──┬───┘
    │          │         │         │          │
    └──────────┴─────────┴────┬────┴──────────┘
                              │  OpenAI-compatible API
                              ▼
 ╔═══════════════════════════════════════════════════╗
 ║               AI GATEWAY                         ║
 ║                                                   ║
 ║  ┌─────────────────────────────────────────────┐  ║
 ║  │ 1. Auth & Quota Check                       │  ║
 ║  │    Redis: per-app token bucket              │  ║
 ║  │    Org quota → App quota → User quota       │  ║
 ║  │    → 429 if exceeded                        │  ║
 ║  └──────────────────────┬──────────────────────┘  ║
 ║                         │                         ║
 ║  ┌──────────────────────▼──────────────────────┐  ║
 ║  │ 2. Prompt Cache                             │  ║
 ║  │    Exact match: hash(messages) → response  │  ║
 ║  │    Semantic: embed(query) → cosine ≥ 0.95  │  ║
 ║  │    → HIT: return cached response            │  ║
 ║  └──────────────────────┬──────────────────────┘  ║
 ║                   CACHE MISS                      ║
 ║  ┌──────────────────────▼──────────────────────┐  ║
 ║  │ 3. Router                                   │  ║
 ║  │    Cost routing: simple task → cheap model  │  ║
 ║  │    Latency routing: peak hours → smaller    │  ║
 ║  │    A/B: 10% traffic → new model             │  ║
 ║  │    Fallback chain: gpt-4o → claude → mini   │  ║
 ║  └──────────────────────┬──────────────────────┘  ║
 ║                         │                         ║
 ║  ┌──────────────────────▼──────────────────────┐  ║
 ║  │ 4. Provider Abstraction Layer               │  ║
 ║  │                                             │  ║
 ║  │  ┌─────────┐ ┌─────────┐ ┌─────────────┐  │  ║
 ║  │  │ OpenAI  │ │Anthropic│ │   Azure     │  │  ║
 ║  │  │ Client  │ │ Client  │ │ OpenAI      │  │  ║
 ║  │  └─────────┘ └─────────┘ └─────────────┘  │  ║
 ║  │  ┌─────────────────────────────────────┐   │  ║
 ║  │  │ Local vLLM Client (on-prem)         │   │  ║
 ║  │  └─────────────────────────────────────┘   │  ║
 ║  │   → normalize all responses to OpenAI fmt  │  ║
 ║  └──────────────────────┬──────────────────────┘  ║
 ║                         │  (or fallback to next)  ║
 ║  ┌──────────────────────▼──────────────────────┐  ║
 ║  │ 5. Response Transformer                     │  ║
 ║  │    Normalize schema, extract usage tokens   │  ║
 ║  └──────────────────────┬──────────────────────┘  ║
 ║                         │                         ║
 ║  ┌──────────────────────▼──────────────────────┐  ║
 ║  │ 6. Cost Tracker + Observability             │  ║
 ║  │    tokens × price → usage_events table      │  ║
 ║  │    latency, model, app_id → metrics store   │  ║
 ║  └─────────────────────────────────────────────┘  ║
 ╚═══════════════════════════════════════════════════╝
                              │
                              ▼
                       ┌────────────┐
                       │  Response  │
                       │  to App    │
                       └────────────┘

Fallback Chain:
  gpt-4o ──5xx/timeout──▶ claude-3-5-sonnet ──5xx/timeout──▶ gpt-4o-mini
  ↑ primary              ↑ secondary                          ↑ always-on fallback

Quota Hierarchy:
  Org: 10M tokens/day
    └─ App: 1M tokens/day
         └─ User: 10K tokens/hour
```

### Key design decisions

**1. Unified OpenAI-compatible API** — all 50 apps use the same client code regardless of which provider is behind it. Gateway translates schemas internally. Apps never change when you swap providers.

**2. Routing strategies** — cost routing (cheap model for classification tasks), latency routing (smaller model during peak), A/B routing (10% to new model for quality comparison), fallback chain (automatic failover on 5xx/timeout).

**3. Semantic prompt cache** — exact-match cache has low hit rate. Semantic cache embeds the query and returns cached response if cosine similarity > 0.95. High savings for support bots with repeated questions.

**4. Streaming passthrough** — gateway must pass-through streaming tokens, not buffer full response. Use HTTP chunked transfer or SSE proxy.

**5. Data residency routing** — if request metadata flags PII, router sends to on-prem vLLM or Azure-in-region, never to external API.

### Follow-ups
- **Model versioning:** when provider deprecates a model, update mapping in gateway once — not across 50 apps.
- **Budget alerts:** "App X used 80% of monthly budget" — alert team before they hit the wall.

---

## Design an LLM Evaluation System

**Requirements:** continuously evaluate LLM outputs for quality — offline (before deployment) and online (in production) — to detect regressions, compare models, and measure improvement.

### Scale estimation
- 500 golden test cases for offline eval
- 100K production requests/day sampled at 1% = 1000 evaluations/day online
- Eval results stored and queryable for trend analysis

### Architecture diagram

```
 OFFLINE EVAL (pre-deployment gate)
 ══════════════════════════════════════════════════════════════════
 ┌───────────────┐
 │ Golden Dataset│  ← manually curated Q + gold answer pairs
 │ (versioned)   │  ← mined from prod thumbs-down + human review
 └───────┬───────┘
         │ 500 test cases
         ▼
 ┌───────────────┐  parallel execution
 │ Prompt Runner │──────────────────────────────────┐
 │ (N workers)   │                                  │
 └───────┬───────┘                                  │
         │ LLM responses                             │
         ▼                                           │
 ┌───────────────────────────────────────────┐       │
 │  Evaluator Pipeline (run in parallel)     │       │
 │                                           │       │
 │  ┌──────────┐ ┌──────────┐ ┌──────────┐  │       │
 │  │  Exact   │ │ ROUGE /  │ │LLM-as-  │  │       │
 │  │  Match   │ │  BLEU    │ │ Judge   │  │       │
 │  │(instant) │ │ (fast)   │ │(200ms)  │  │       │
 │  └────┬─────┘ └────┬─────┘ └────┬────┘  │       │
 │       └────────────┴────────────┘        │       │
 │                    │ scores               │       │
 └────────────────────┼───────────────────-─┘       │
                      ▼                             │
              ┌───────────────┐                     │
              │   Eval DB     │                     │
              │ (scores +     │                     │
              │  eval_version)│                     │
              └───────┬───────┘                     │
                      │                             │
                      ▼                             │
              ┌───────────────┐  FAIL               │
              │   Regression  │──────────▶ BLOCK    │
              │   Gate        │           deployment │
              │ score ≥ baseline?         (CI check) │
              └───────┬───────┘                     │
                   PASS │                           │
                      ▼                             │
              ┌───────────────┐                     │
              │  Deploy Model │◀────────────────────┘
              └───────┬───────┘
                      │

 ONLINE EVAL (continuous production monitoring)
 ══════════════════════════════════════════════════════════════════
              ┌───────────────┐
              │  Production   │  100K req/day
              │  Traffic      │
              └───────┬───────┘
                      │  sample 1%
                      ▼
              ┌───────────────┐
              │   Sampler     │
              │   (1000/day)  │
              └───────┬───────┘
                      │ async (non-blocking)
                      ▼
              ┌───────────────┐
              │  Async Eval   │
              │  Worker Queue │
              └───────┬───────┘
                      │
                      ▼
              ┌────────────────────┐
              │  LLM-as-Judge      │
              │  (accuracy 1–5,    │
              │   groundedness 1–5,│
              │   conciseness 1–5) │
              └───────┬────────────┘
                      │  scores
                      ▼
              ┌───────────────┐
              │  Metrics Store│  7-day rolling avg
              └───────┬───────┘
                      │
              ┌───────▼───────┐  avg drops > 5%?
              │  Alert Engine │──────────────────▶ PagerDuty / Slack
              └───────────────┘

Feedback Loop: production failures → golden dataset
─────────────────────────────────────────────────────
  User thumbs-down
       │
       ▼
  Candidate pool → Human review → Golden dataset
                                 (closes the loop)
```

### Key design decisions

**1. Eval type hierarchy** — exact match (free) → BLEU/ROUGE (fast) → smaller eval model → LLM-as-judge (expensive). Gate expensive evals behind cheaper ones.

**2. LLM-as-judge design** — use a more capable model than the one being evaluated. Score accuracy, groundedness, conciseness separately. Calibrate periodically against human ratings to detect judge drift.

**3. Eval versioning** — if you change the eval prompt, historical scores become incompatible. Store `eval_version` alongside every score. Only compare scores within the same version.

**4. Regression gate** — block deployment if offline eval drops > 5% from baseline. CI/CD check, not manual decision.

**5. Feedback loop** — thumbs-down from users → candidate pool → human review → golden dataset. The golden set grows over time and covers real failure modes.

### Follow-ups
- **Multi-turn eval:** golden dataset needs full conversation histories for agent/chat systems — much harder to maintain.
- **Latency eval:** track p50/p95/p99 TTFT alongside quality — faster but slightly worse model may be preferred.

---

## Design an AI Agent Orchestration System

**Requirements:** execute multi-step AI tasks — the agent plans, calls tools, observes results, re-plans, and produces a final answer.

### Scale estimation
- 10K agent sessions/day
- Avg session: 5 LLM calls, 3 tool calls, 2 min total duration
- Max: 50 steps, 10 min timeout
- Tool calls must be sandboxed (code execution, web browsing)

### Architecture diagram

```
 ┌──────────┐
 │  Client  │
 └────┬─────┘
      │  POST /agent/run { task: "..." }
      ▼
 ┌────────────────────────────────────────────────┐
 │               AGENT API                       │
 │   Session Manager (create / resume sessions)  │
 │   session_id → agent_steps table (Postgres)   │
 └────────────────────┬───────────────────────────┘
                      │
                      ▼
 ╔═══════════════════════════════════════════════╗
 ║          ORCHESTRATOR LOOP                   ║
 ║                                              ║
 ║  ┌──────────────────────────────────────┐    ║
 ║  │  1. Build Prompt                     │    ║
 ║  │     system + task + full step history│    ║
 ║  │     (summarize old steps if > ctx)   │    ║
 ║  └──────────────────┬───────────────────┘    ║
 ║                     │                        ║
 ║  ┌──────────────────▼───────────────────┐    ║
 ║  │  2. LLM Call                         │    ║
 ║  │     → emits: Thought + Action(s)     │    ║
 ║  │     → or: Final Answer               │    ║
 ║  └──────────────────┬───────────────────┘    ║
 ║                     │                        ║
 ║            ┌────────▼─────────┐              ║
 ║            │  Final Answer?   │──YES──▶ DONE ║
 ║            └────────┬─────────┘              ║
 ║                    NO                        ║
 ║  ┌──────────────────▼───────────────────┐    ║
 ║  │  3. Tool Dispatch                    │    ║
 ║  │     parse tool call JSON             │    ║
 ║  │     validate schema                  │    ║
 ║  │     run (possibly parallel)          │    ║
 ║  │                                      │    ║
 ║  │  ┌──────────┐ ┌──────────┐           │    ║
 ║  │  │ Tool A   │ │ Tool B   │  parallel  │    ║
 ║  │  │(web srch)│ │(calc)    │  if        │    ║
 ║  │  └────┬─────┘ └────┬─────┘  multiple │    ║
 ║  │       └────────────┘        tool calls│    ║
 ║  └──────────────────┬───────────────────┘    ║
 ║                     │                        ║
 ║  ┌──────────────────▼───────────────────┐    ║
 ║  │  4. Observation                      │    ║
 ║  │     wrap tool output                 │    ║
 ║  │     append to step history (DB)      │    ║
 ║  └──────────────────┬───────────────────┘    ║
 ║                     │                        ║
 ║  ┌──────────────────▼───────────────────┐    ║
 ║  │  5. Loop Guard                       │    ║
 ║  │     step count > 50? → truncate      │    ║
 ║  │     elapsed > 10 min? → timeout      │    ║
 ║  └──────────────────┬───────────────────┘    ║
 ║                     │  loop back ──────────┐  ║
 ╚═════════════════════╪══════════════════════╪══╝
                       │                      │
                       └──────────────────────┘
                             (ReAct loop)

 TOOL REGISTRY
 ══════════════════════════════════════════════════
 ┌─────────────────────────────────────────────┐
 │  Tool             │ Sandbox    │ Timeout    │
 │───────────────────┼────────────┼────────────│
 │  code_execute     │ Docker     │ 30s        │
 │  web_search       │ Browser VM │ 10s        │
 │  rag_search       │ No sandbox │ 5s         │
 │  api_call         │ Allowlist  │ 10s        │
 │  file_read        │ Read-only  │ 5s         │
 └─────────────────────────────────────────────┘

 CODE SANDBOX (most critical safety boundary)
 ══════════════════════════════════════════════════
 ┌─────────────────────────────────────────────┐
 │   Docker container (per session)            │
 │   - no network access                       │
 │   - tmpfs only (destroyed on exit)          │
 │   - CPU: 1 core max, Memory: 512 MB max     │
 │   - stdout + stderr captured → observation  │
 └─────────────────────────────────────────────┘

 SESSION STATE (checkpointing for resumability)
 ══════════════════════════════════════════════════
 agent_sessions: session_id | user_id | status | created_at
 agent_steps:    session_id | step_num | type | content | ts
                                        (thought/action/observation)
```

### Key design decisions

**1. ReAct loop** — Thought → Action → Observation cycle. Each iteration: LLM sees full history → produces thought + action → tool runs → observation appended. LLM "thinks aloud" before every action.

**2. Tool definitions quality** — tool descriptions are part of the system prompt. Bad descriptions → wrong tool selection. Write descriptions as: "Use this for X. Do NOT use for Y."

**3. Sandboxed code execution** — never run LLM-generated code on the host. Docker container per session, no network, temp filesystem destroyed after session.

**4. Parallel tool calls** — LLM can emit multiple tool calls in one response. Orchestrator runs them in parallel, waits for all results, then proceeds.

**5. Context window management** — if step history exceeds LLM context limit, summarize older steps into a compressed "memory" block.

### Follow-ups
- **Human-in-the-loop:** some tool calls require approval ("delete file", "send email"). Pause loop, send approval request, resume on confirmation.
- **Hierarchical agents:** manager agent decomposes task, spawns sub-agents, waits for results via message-passing.

---

## Design an LLM Fine-Tuning Pipeline

**Requirements:** collect training data, fine-tune a base model, evaluate, deploy, and monitor — repeatably.

### Scale estimation
- Dataset: 10K–100K examples
- Base model: 7B parameters (fine-tune on a single A100 with LoRA/QLoRA)
- Training run: ~2–8 hours
- Gate: automated + human spot-check before promotion to production

### Architecture diagram

```
 STAGE 1: DATA COLLECTION & PREPARATION
 ══════════════════════════════════════════════════════════════════
 ┌─────────────────┐  ┌─────────────────┐  ┌──────────────────┐
 │  Production     │  │  Human          │  │  Synthetic       │
 │  Logs           │  │  Annotation     │  │  Generation      │
 │  (thumbs-down,  │  │  Platform       │  │  (LLM generates  │
 │   corrections)  │  │                 │  │   examples,      │
 │                 │  │                 │  │   human reviews) │
 └────────┬────────┘  └────────┬────────┘  └────────┬─────────┘
          └───────────────────┬┘                    │
                              ▼                     │
                   ┌─────────────────┐              │
                   │  Raw Examples   │◀─────────────┘
                   └────────┬────────┘
                            │
                            ▼
                   ┌────────────────────────────────────┐
                   │  Data Pipeline                     │
                   │                                    │
                   │  Deduplication (hash + semantic)   │
                   │        ↓                           │
                   │  Quality Filter (auto-score)       │
                   │        ↓                           │
                   │  Formatter (instruction-response   │
                   │   pairs, chat template applied)    │
                   │        ↓                           │
                   │  Train/Val Split (80/20)           │
                   └────────────────────┬───────────────┘
                                        │
                                        ▼
                              ┌────────────────┐
                              │ Training Set   │
                              │ (JSONL, S3)    │
                              └────────┬───────┘

 STAGE 2: TRAINING
 ══════════════════════════════════════════════════════════════════
       ┌─────────────────────────────────────┐
       │  Base Model (HuggingFace / S3)      │
       │  e.g. Llama-3-7B (frozen weights)   │
       └────────────────────┬────────────────┘
                            │
                            ▼
       ┌─────────────────────────────────────┐
       │  Fine-Tuning Job                    │
       │                                     │
       │  LoRA: add low-rank matrices to     │
       │  attention layers (rank r=16)        │
       │  → train only 1-10% of params       │
       │                                     │
       │  QLoRA: base model in 4-bit +       │
       │  LoRA adapters → fits on 1 A100     │
       └────────────────────┬────────────────┘
                            │  every N steps
                            ▼
                   ┌────────────────┐
                   │  Checkpoint    │  → S3
                   │  Storage       │
                   └────────┬───────┘
                            │  training complete
                            ▼

 STAGE 3: EVALUATION GATE
 ══════════════════════════════════════════════════════════════════
                   ┌────────────────────────────────────┐
                   │  Eval Job (runs automatically)     │
                   │                                    │
                   │  ┌──────────────────────────────┐  │
                   │  │ Golden set eval (automated)  │  │
                   │  │ score ≥ baseline on all       │  │
                   │  │ task metrics?                 │  │
                   │  └──────────────┬───────────────┘  │
                   │                 │                  │
                   │  ┌──────────────▼───────────────┐  │
                   │  │ Safety eval (adversarial)     │  │
                   │  │ did fine-tuning break safety?  │  │
                   │  └──────────────┬───────────────┘  │
                   │                 │                  │
                   │  ┌──────────────▼───────────────┐  │
                   │  │ Regression eval               │  │
                   │  │ still good at out-of-domain?  │  │
                   │  └──────────────┬───────────────┘  │
                   │                 │                  │
                   │  ┌──────────────▼───────────────┐  │
                   │  │ Human spot-check (20–50 ex.)  │  │
                   │  └──────────────────────────────┘  │
                   └─────────────────┬──────────────────┘
                              PASS?
                   ┌────────────────────────────────────┐
                   │  NO → reject, log why, alert team  │
                   │  YES → promote to Model Registry   │
                   └────────────────────────────────────┘

 STAGE 4: DEPLOYMENT & CONTINUOUS RETRAINING
 ══════════════════════════════════════════════════════════════════
   ┌───────────────┐              ┌───────────────────────────┐
   │ Model Registry│              │  Serving Infra            │
   │               │  blue/green  │  ┌─────────┐ ┌─────────┐ │
   │ base_model    │─────────────▶│  │  Blue   │ │  Green  │ │
   │ lora_adapter  │   swap       │  │ (old)   │ │ (new)   │ │
   │ eval_scores   │              │  └─────────┘ └─────────┘ │
   │ dataset_ver   │              └───────────────────────────┘
   │ status        │
   └───────┬───────┘
           │  monitor production
           ▼
   ┌───────────────┐  quality drops?
   │  Drift Monitor│──────────────────▶ Trigger re-train
   └───────────────┘  (or monthly schedule)
           │
           └──── feedback to Stage 1 (loop)
```

### Key design decisions

**1. LoRA/QLoRA** — freeze base model, train only small rank-decomposition matrices on attention layers. 10–100× cheaper than full fine-tuning. QLoRA: base model in 4-bit → fits 7B on a single 24 GB GPU.

**2. Data quality over quantity** — 1K high-quality, task-matched examples >> 100K noisy ones. Every example must be from the target domain.

**3. Eval gate before deployment** — automated score check, safety regression check, human spot-check. No model promotes without passing all three.

**4. Base + adapter separation** — store base model once. LoRA adapters are small (MBs). Swap adapters on the same base for different tasks without re-loading weights.

### Follow-ups
- **DPO (preference alignment):** collect (good response, bad response) pairs → trains model toward preferred style without a reward model.
- **Catastrophic forgetting:** include 5–10% of original pre-training data in fine-tuning set to preserve general capabilities.

---

## Design an SLM Deployment (Small Language Model)

**Requirements:** deploy a 1B–7B model that runs on-device or on cheap CPU-only servers, with no dependency on external APIs.

### When SLM over LLM?
| Factor | Choose SLM | Choose LLM |
|---|---|---|
| Latency | < 100ms required | < 2s is acceptable |
| Privacy | PII must stay on-device | External API acceptable |
| Cost | Very high volume | Lower volume, quality critical |
| Connectivity | Offline / edge | Always online |
| Task | Classification, extraction | Multi-step reasoning |

### Architecture diagram

```
 REQUEST FLOW: Cascade (SLM → LLM fallback)
 ══════════════════════════════════════════════════════════════════
 ┌──────────┐
 │  Client  │
 └────┬─────┘
      │  request
      ▼
 ┌────────────────────────────────────────────┐
 │               ROUTER                      │
 │                                           │
 │  Task metadata:                           │
 │  - classify?    → definitely SLM          │
 │  - extract?     → likely SLM             │
 │  - multi-step?  → definitely LLM         │
 └────────────────────┬───────────────────── ┘
                      │
         ┌────────────▼──────────────┐
         │   SLM Inference           │
         │   (fast, cheap, local)    │
         │                           │
         │  On-device:               │
         │   llama.cpp (GGUF q4)     │
         │   CoreML (Apple)          │
         │   ONNX Runtime (Windows)  │
         │                           │
         │  On-prem server:          │
         │   Ollama / vLLM (CPU)     │
         │   int4 quantized          │
         └──────────────┬────────────┘
                        │  response + confidence score
                        ▼
         ┌──────────────────────────────┐
         │   Confidence Check           │
         │                              │
         │   score ≥ 0.90?              │
         └──────┬───────────────┬───────┘
                │               │
              YES              NO
                │               │
                ▼               ▼
         ┌──────────┐    ┌──────────────────────────┐
         │  Return  │    │  Escalate to LLM          │
         │  SLM     │    │                           │
         │  Answer  │    │  OpenAI / Anthropic /     │
         │          │    │  Azure (external API)      │
         │  70-90%  │    │  or large vLLM (on-prem)  │
         │  of reqs │    │                           │
         └──────────┘    └──────────────┬────────────┘
                                        │
                                        ▼
                                 ┌──────────┐
                                 │  Return  │
                                 │  LLM     │
                                 │  Answer  │
                                 └──────────┘

 ON-DEVICE PATH (maximum privacy)
 ══════════════════════════════════════════════════════════════════
 ┌──────────────────────────────────────────────────────────────┐
 │  Mobile / Desktop App                                       │
 │                                                              │
 │  ┌─────────────────────────────────────────────────────┐    │
 │  │  Local Inference Runtime                            │    │
 │  │                                                     │    │
 │  │  ┌──────────┐  ┌────────────┐  ┌───────────────┐   │    │
 │  │  │ llama.cpp│  │CoreML      │  │ONNX Runtime   │   │    │
 │  │  │(GGUF q4) │  │(Apple NE)  │  │(Android/Win)  │   │    │
 │  │  └──────────┘  └────────────┘  └───────────────┘   │    │
 │  └──────────────────────────┬──────────────────────────┘    │
 │                             │                               │
 │  ┌──────────────────────────▼──────────────────────────┐    │
 │  │  Quantized Model File (bundled with app)            │    │
 │  │  7B model @ q4_K_M ≈ 4 GB (fits in device storage) │    │
 │  │  3B model @ q4_K_M ≈ 2 GB (fits in device RAM)     │    │
 │  └─────────────────────────────────────────────────────┘    │
 │                                                              │
 │  Data flows:  User input → model → response                 │
 │               NOTHING leaves the device                     │
 └──────────────────────────────────────────────────────────────┘

 TASK SCOPING (the most important design decision)
 ══════════════════════════════════════════════════════════════════
 ┌──────────────────────────────────────────────────────────────┐
 │                                                              │
 │   General 70B model       Fine-tuned 1B model               │
 │   "classify this PO"  vs  "classify PO → approve/pend/rej"  │
 │                                                              │
 │       ◀──── 1B fine-tuned wins ────▶                        │
 │                                                              │
 │   Key: scope the SLM to EXACTLY the tasks it handles.       │
 │   A narrow 1B beats a general 70B on the specific task.     │
 └──────────────────────────────────────────────────────────────┘

Latency comparison (7B model, q4_K_M):
  MacBook M2 (CPU):  ~20 tokens/sec
  16-core CPU server: ~5–10 tokens/sec
  A100 GPU:          ~100+ tokens/sec
  → For streaming chat: q4 + limit max output tokens
```

### Key design decisions

**1. Cascade routing** — route easy requests to SLM (70–90% of traffic), escalate low-confidence to LLM. Saves 70–90% of LLM API costs.

**2. Task scoping** — a 1B model fine-tuned for one task beats a general 70B on that task. Never try to make an SLM general.

**3. Model formats for edge**
- **GGUF** (llama.cpp): cross-platform CPU, optionally partial GPU offload
- **CoreML:** Apple Neural Engine — best perf on iOS/macOS
- **ONNX int4:** best for Windows/Android, Edge AI Runtime
- **ExecuTorch:** PyTorch mobile, Android + iOS

**4. Confidence score** — temperature-based or trained secondary head. Threshold tuning: too high → too many LLM escalations; too low → bad SLM answers reach users.

### Follow-ups
- **Model updates on-device:** differential patches (send only changed weights), signed with key to prevent tampering.
- **Privacy audit:** even on-device, telemetry/crash reporting can leak. Audit all data flows in the runtime.

---

## Interview Quick Reference

### Which AI system design question is this?

```
"Build a chatbot for our docs"          → RAG pipeline (chunking, ANN, reranking)
"We need to serve GPT at scale"         → LLM serving (continuous batching, KV cache)
"Filter harmful content"                → Guardrails system (layered checks, PII)
"One AI platform for all our teams"     → AI gateway (routing, quota, caching)
"Measure if AI quality is degrading"    → Eval system (LLM-as-judge, golden set)
"Agent that can browse and code"        → Agent orchestration (ReAct, sandboxing)
"Make model better at our domain"       → Fine-tuning pipeline (LoRA, eval, registry)
"Can't send data to OpenAI"             → SLM deployment (on-prem, quantization)
```

### Common cross-cutting concerns

| Concern | Solution |
|---|---|
| Latency | Prompt cache, semantic cache, stream responses, async eval |
| Cost | Route to cheaper model for simple tasks, batch requests, cascade SLM→LLM |
| Privacy | On-prem SLM, guardrail PII scrubbing, tenant isolation, data residency routing |
| Quality | Eval pipeline, golden datasets, LLM-as-judge, reranking |
| Reliability | Fallback chains, circuit breakers, timeout + retry |
| Observability | Log every request (tokens, model, latency, cost), trace multi-step agent flows |

---

---

