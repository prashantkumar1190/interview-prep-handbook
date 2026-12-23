---
id: ai-enterprise-ai-overview
title: Module 09 — Enterprise AI
slug: /ai-engineering/enterprise-ai/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 09 — Enterprise AI

## What Changes at Enterprise Scale

Consumer AI: one user, one session, best-effort.  
Enterprise AI: thousands of users, audit requirements, budget ownership, compliance mandates, existing system integration.

## Multi-Tenancy

**Problem:** serve AI to 10 internal teams (Procurement, Legal, Finance, Engineering) without:
- One team's usage crashing others
- Cross-team data leakage
- No visibility into who's spending what

**Design:**
```
Request → Gateway [identifies tenant from API key/JWT] → enforces per-tenant rate limit → routes to LLM → logs usage tagged to tenant
```

**Tenant isolation levels:**
- Logical isolation: shared infrastructure, separate data/prompts per tenant (usually sufficient)
- Physical isolation: separate model instances per tenant (compliance-driven, expensive)

## Cost Governance

**Budget enforcement:**
1. Set monthly token budget per team
2. Track real-time usage in a counter (Redis)
3. Alert at 70%, 90%, hard-stop at 100%
4. Report monthly cost per team for chargeback

**Cost attribution fields to log every request:**
- `team`, `feature`, `user_id`, `environment` (prod/staging)
- Input tokens, output tokens, model, provider, calculated cost

**Cost optimization levers:**
- Route to cheaper models for simpler tasks
- Implement prompt caching (prefix caching)
- Compress/summarize context instead of sending full history
- Cache LLM responses for identical inputs (careful with staleness)

## Compliance & Data Governance

**Data residency:** some regulated industries require data to stay in a specific region. Use provider region endpoints (Azure OpenAI in EU, AWS Bedrock in region).

**Data retention:** what do you log? For how long? Who can access it?
- LLM inputs/outputs may contain sensitive business data
- Minimum logging principle: log what you need for debugging/billing, nothing more
- Encrypt logs at rest, restrict access

**Audit trail:** for regulated industries, every AI-assisted decision needs:
- What input was provided to the AI
- What the AI output was
- What decision was made
- Who approved it

**Compliance frameworks to know:**
- GDPR: right to erasure — if user data was in LLM context, what does erasure mean?
- SOC2: access controls, audit logs, incident response
- HIPAA (if health data): strict controls, BAA with provider required

## Integrating AI into Existing Systems

**Don't rewrite everything.** Add AI as a layer:
- AI service sits alongside existing services
- Existing APIs don't change, AI enhances results
- Fallback to non-AI path when AI fails or is too slow

**Integration patterns:**
| Pattern | Description |
|---------|-------------|
| Synchronous enhancement | AI enriches a response before returning it |
| Async background | AI processes data in the background, writes results to DB |
| Human-in-the-loop | AI suggests, human approves |
| Autonomous action | AI takes actions directly (requires high confidence + guardrails) |

