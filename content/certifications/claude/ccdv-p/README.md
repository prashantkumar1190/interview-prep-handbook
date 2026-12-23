---
id: cert-claude-ccdv-p-overview
title: "CCDV-P — Claude Certified Developer: Professional"
slug: /certifications/claude/ccdv-p/overview
track: certifications
prerequisites: []
minutes: 7
tags: []
---

# CCDV-P — Claude Certified Developer: Professional

**Cost:** ~$175 · **Duration:** 120 min · **Passing score:** 720/1000

## Exam Focus Areas

1. Claude apps at scale
2. CI/CD eval gates
3. Observability for LLM systems
4. Incident response
5. Fleets of coding agents

---

## 1. Claude Apps at Scale

### Multi-tenancy

Every tenant's data must be isolated. Architecture options:

| Approach | How | Tradeoff |
|----------|-----|----------|
| Separate API keys | One key per tenant | Easy, but expensive at scale |
| Shared key + tenant ID in context | Single key, tenant label in every prompt | Cheap, but no hardware isolation |
| Separate deployments | Full stack per tenant | Most isolated, highest ops cost |

**Budget enforcement:**

```java
class TenantBudgetGuard {
    boolean checkAndReserve(String tenantId, int estimatedTokens) {
        String key = "budget:" + tenantId + ":" + currentMonth();
        long newTotal = jedis.incrBy(key, estimatedTokens);
        jedis.expire(key, 32 * 86400); // 32 days
        return newTotal <= TENANT_MONTHLY_LIMIT.get(tenantId);
    }
}
```

### Cost Attribution

Track per-request cost for chargebacks and anomaly detection:

```json
{
    "tenant_id": "...",
    "user_id": "...",
    "model": "claude-opus-5-5",
    "input_tokens": 450,
    "output_tokens": 230,
    "cost_usd": 0.0048
}
```

### Prompt Caching at Scale

Cache the system prompt to reduce cost on repeated calls:

```java
// Cache the system prompt to reduce cost on repeated calls
client.messages().create(
    MessageCreateParams.builder()
        .model(Model.CLAUDE_OPUS_5_5)
        .system(List.of(SystemBlockParam.builder()
            .text(systemPrompt)
            .cacheControl(CacheControlEphemeral.builder().build())
            .build()))
        .addUserMessage("...")
        .build()
);
```

- Cache TTL: 5 minutes
- Minimum cacheable tokens: 1024 (Opus/Sonnet), 2048 (Haiku)
- `cache_read_input_tokens` in `response.usage` tells you if it hit

---

## 2. CI/CD Eval Gates

### The Principle

No LLM change deploys without passing evals. This applies to:
- Prompt changes
- Model upgrades
- System prompt changes
- RAG configuration changes

### Pipeline Structure

```
1. Developer proposes change
2. Automated eval runner runs golden dataset
3. Score computed (heuristic + LLM-as-judge)
4. Gate: score >= threshold AND no regression from baseline
5. Deploy or block
```

### Eval Gate Implementation

```yaml
# GitHub Actions example
- name: Run Evals
  run: python run_evals.py --dataset golden.jsonl --threshold 0.85

- name: Check Regression
  run: python check_regression.py --baseline baseline_scores.json --current current_scores.json --max-regression 0.05
```

### Score Thresholds

Set thresholds per task type:
- Classification: 0.90+ (high precision needed)
- Summarization: 0.75+ (more subjective)
- Code generation: 0.85+ (verify it runs)
- Safety filtering: 0.99+ (near-perfect required)

### LLM-as-Judge at Scale

Batch judge calls to reduce cost:

```java
// Judge prompt pattern — use String.format() or a template engine
String judgePrompt = """
    Rate this response on a scale of 1-5 for the following criteria:
    - Accuracy (1-5)
    - Helpfulness (1-5)
    - Conciseness (1-5)

    Question: %s
    Reference answer: %s
    Response to judge: %s

    Return JSON: {"accuracy": N, "helpfulness": N, "conciseness": N}
    """.formatted(question, reference, response);
```

**Bias reduction:**
- Use pairwise comparison instead of absolute scoring
- Include reference answer alongside response
- Run judge multiple times for high-stakes decisions
- Use a different model as judge than the model being evaluated

---

## 3. Observability for LLM Systems

### Three Layers

**Infra layer** (standard — Datadog/Prometheus/Grafana):
- API latency (p50/p95/p99)
- Error rate (4xx, 5xx)
- Throughput (requests/sec)

**LLM-specific layer:**
- Token usage per request (input/output/cache read)
- Cost per request / per user / per day
- Model called, effort level
- Prompt version / deployment ID
- Latency to first token (TTFT)

**Quality layer:**
- Eval score over time (track drift)
- User feedback signals (thumbs up/down, edits)
- Hallucination rate from online monitoring
- Refusal rate (too high = prompt is triggering safety; too low = guardrails failing)

### Structured Logging

Every LLM call should emit a structured log:

```json
{
  "timestamp": "...",
  "request_id": "req_abc123",
  "tenant_id": "acme-corp",
  "model": "claude-opus-5-5",
  "effort": "high",
  "input_tokens": 450,
  "output_tokens": 230,
  "cache_read_tokens": 300,
  "latency_ms": 1240,
  "ttft_ms": 420,
  "stop_reason": "end_turn",
  "cost_usd": 0.00648,
  "prompt_version": "v1.3.2"
}
```

### Alerting

| Alert | Trigger | Action |
|-------|---------|--------|
| Error rate spike | > 1% 5xx in 5 min | Page oncall |
| Latency regression | p95 > 2x baseline | Investigate provider issues |
| Cost anomaly | > 2x expected spend/hour | Check runaway loops |
| Eval score drop | Score drops > 5% | Roll back prompt change |
| Refusal rate spike | > 5x baseline | Prompt may have changed |

---

## 4. Incident Response

### Incident Classifications

| SEV | Criteria | Response Time |
|-----|----------|---------------|
| SEV-1 | Complete outage, data loss | Immediate |
| SEV-2 | Degraded for all users | 15 min |
| SEV-3 | Degraded for some users | 1 hour |
| SEV-4 | Minor issues | Next business day |

### LLM-Specific Incident Triggers

- Jailbreak/prompt injection detected in production
- PII leaking in responses
- Model generating harmful content at scale
- Runaway agent loop consuming > 10x expected tokens
- API key compromised

### Response Playbook

1. **Detect** — alert fires or user reports
2. **Mitigate first** — stop the bleeding (kill the route, roll back, disable feature flag)
3. **Communicate** — status page, stakeholders
4. **Investigate** — look at logs, reproduce the issue
5. **Fix** — patch, test, redeploy
6. **Review** — blameless postmortem, action items

### For Runaway Agent Loops

```java
// Always set a hard token budget on agentic workflows
static final int MAX_AGENT_TOKENS = 100_000;

class AgentBudgetGuard {
    private int totalTokens = 0;

    void check(Usage usage) {
        totalTokens += usage.inputTokens() + usage.outputTokens();
        if (totalTokens > MAX_AGENT_TOKENS) {
            throw new BudgetExceededException("Agent exceeded token budget");
        }
    }
}
```

---

## 5. Fleets of Coding Agents

### What Is a Coding Agent Fleet?

Multiple parallel agents working on the same codebase — reviewing PRs, writing tests, fixing bugs — coordinated to avoid conflicts.

### Key Design Decisions

**Isolation:** each agent gets its own git branch or sandbox. Never let agents share a working directory.

**Coordination:** use a task queue (Redis, SQS) to distribute work. Each agent picks a task, does it, opens a PR.

**Review gate:** agent-written code must pass human or automated review before merge.

### Architecture Pattern

```
Task Queue (Redis LPOP)
      │
      ▼
Agent Pool (N parallel agents)
      │
Each agent:
1. Pull task from queue
2. Create git branch
3. Make changes
4. Run tests in sandbox
5. Open PR
6. Report result
```

### Claude Code for Coding Agents

Claude Code can be driven programmatically:

```bash
# Non-interactive mode
claude --print --no-color "Fix the failing test in auth_test.py"

# With specific files in context
claude --print "Review this file" < src/auth.ts
```

**Key flags:**
- `--print` — non-interactive, single response
- `--no-color` — clean output for parsing
- `--model` — override model
- `--max-tokens` — cap output

### Safety for Coding Agent Fleets

- Agents should never push directly to `main` — always via PR
- Run agents in sandboxed environments (containers, VMs)
- Limit file system access to the repo clone only
- Review diffs before merge, even for "simple" fixes
- Track agent attribution: which agent authored which change

---

## Practice Questions

1. What Redis pattern enforces a monthly token budget per tenant?
2. What is the minimum number of cacheable tokens for Claude Haiku 5.5?
3. What field in `response.usage` indicates a prompt cache hit?
4. Name three things that should trigger an eval gate run in a CI/CD pipeline.
5. What is the correct response order during an incident?
6. Why should coding agents always work on separate branches rather than a shared working directory?
7. What Claude Code flag enables non-interactive single-response mode?
