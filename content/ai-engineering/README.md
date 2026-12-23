---
id: ai-overview
title: AI Engineering
slug: /ai-engineering
track: ai-engineering
prerequisites: []
minutes: 1
tags: []
---

# AI Engineering

## Goal

Design, build, and operate AI-powered systems for enterprise use — from core LLM concepts to production-grade infrastructure and company-wide AI platforms.

## Modules

| # | Module | Core Focus |
|---|--------|------------|
| 01 | [Core Concepts](01-core-concepts/README.md) | Transformers, embeddings, fine-tune vs RAG vs prompting |
| 02 | [RAG](02-rag/README.md) | Chunking, retrieval, re-ranking, vector DBs |
| 03 | [Agents & Tool Use](03-agents-tool-use/README.md) | ReAct, function calling, multi-agent patterns |
| 04 | [Evals](04-evals/README.md) | Offline/online evals, LLM-as-judge, eval pipelines |
| 05 | [Guardrails & Safety](05-guardrails/README.md) | Prompt injection, PII, output filtering |
| 06 | [Provider Abstraction](06-provider-abstraction/README.md) | AI gateway, routing, fallbacks — build this |
| 07 | [Serving Infrastructure](07-serving-infrastructure/README.md) | Inference optimization, batching, KV cache, quantization |
| 08 | [LLMs vs SLMs](08-llms-vs-slms/README.md) | When to use which, fine-tuning, distillation |
| 09 | [Enterprise AI](09-enterprise-ai/README.md) | Multi-tenancy, compliance, cost governance, integration |

## Capstone

Module 06 — Provider Abstraction — is the hands-on build. By the end you'll have a working AI gateway that routes requests across providers with fallback logic, cost tracking, and a clean interface.

