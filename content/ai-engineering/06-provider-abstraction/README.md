---
id: ai-provider-abstraction-overview
title: Module 06 — Provider Abstraction (AI Gateway)
slug: /ai-engineering/provider-abstraction/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 06 — Provider Abstraction (AI Gateway)

## The Problem

Your application calls `openai.chat.completions.create(...)` directly. Now:
- You want to try Anthropic for cost reasons
- OpenAI has an outage
- One team blows the monthly budget
- You need to audit every LLM call
- You want to route simple tasks to cheap models, complex ones to powerful models

Solving each of these in application code creates a mess. The solution: **an AI gateway — a single internal service all LLM calls go through**.

## Core Design

```
Application → AI Gateway → Provider (OpenAI / Anthropic / Azure / local)
```

The gateway owns: routing, fallbacks, retries, rate limiting, cost tracking, logging.  
The application sees: one clean interface.

## Interface Design

```typescript
interface AIClient {
  complete(request: CompletionRequest): Promise<CompletionResponse>
  embed(request: EmbeddingRequest): Promise<EmbeddingResponse>
}

interface CompletionRequest {
  messages: Message[]
  model?: ModelPreference   // "fast", "smart", "cheap", or specific model ID
  maxTokens?: number
  temperature?: number
  metadata?: Record<string, string>  // for cost attribution
}
```

The application never imports the OpenAI SDK directly. Only the gateway does.

## Routing Logic

```
Is model explicitly specified?
  → route to that provider

Is "fast" requested?
  → use cheapest/fastest model (e.g. gpt-4o-mini, claude-haiku)

Is "smart" requested?
  → use best model (e.g. o1, claude-sonnet-4-5)

Default?
  → use configured default model
```

**Cost-based routing:** estimate token cost of request, route to cheapest model that can handle complexity.

## Fallback Chains

```
Primary: claude-sonnet-4-5
  → Failure (429/500/timeout)
  → Fallback 1: gpt-4o
    → Failure
    → Fallback 2: azure-openai/gpt-4o
      → Failure
      → Return error to caller
```

**What counts as a fallback trigger:** HTTP 429 (rate limit), 500/503 (server error), timeout, context length exceeded.

**What doesn't:** 400 (bad request — your bug, not the provider's), 401 (auth — fix it, don't retry).

## Retry Strategy

- Exponential backoff with jitter: `wait = base * 2^attempt + random(0, base)`
- Max 3 retries
- Retry on: 429, 503, timeouts
- Do NOT retry on: 400, 401, 403, 404

## Cost Tracking

Every request logs:
- Provider, model
- Input tokens, output tokens
- Calculated cost (input_tokens * input_price + output_tokens * output_price)
- Metadata: team, feature, user (from request)

Aggregate in a time-series store. Alert when a team exceeds budget.

## Rate Limiting

Per-team limits enforced at the gateway — not at the provider level (too late, too coarse).

Use token bucket per team. Redis `INCRBY` with TTL is enough for most cases.

## What to Build (Capstone)

1. `AIClient` interface and two provider implementations (OpenAI + Anthropic)
2. Routing logic (fast/smart/cheap/explicit)
3. Fallback chain with retry and exponential backoff
4. Request/response logging middleware
5. Cost calculation per request
6. Simple in-memory rate limiter per team
7. Test: simulate provider failure, confirm fallback fires

**Language:** TypeScript or Python — your choice.
