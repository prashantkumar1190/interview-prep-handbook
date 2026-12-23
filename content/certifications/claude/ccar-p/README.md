---
id: cert-claude-ccar-p-overview
title: "CCAR-P — Claude Certified Architect: Professional"
slug: /certifications/claude/ccar-p/overview
track: certifications
prerequisites: []
minutes: 7
tags: []
---

# CCAR-P — Claude Certified Architect: Professional

**Cost:** ~$175 · **Duration:** 120 min · **Passing score:** 720/1000

## Exam Focus Areas

1. Enterprise system design with Claude
2. Multi-agent orchestration
3. Deployment surfaces (Anthropic API vs Bedrock vs Vertex)
4. Lifecycle governance

---

## 1. Enterprise System Design

### The AI Gateway Pattern

The right architectural foundation for any enterprise AI platform:

```
Client Applications
        │
        ▼
    AI Gateway
        │
    ┌───┴───┐
    │ Auth  │ ← tenant ID, rate limit check
    │ Route │ ← which model, which provider
    │ Cost  │ ← track spend, enforce budgets
    │ Audit │ ← log every request/response
    │ Cache │ ← prompt caching, semantic cache
    └───────┘
        │
        ▼
  Provider Pool
  ┌──────────────────────────┐
  │ Anthropic API            │
  │ AWS Bedrock              │
  │ GCP Vertex               │
  └──────────────────────────┘
```

**Why this matters for the exam:** enterprise architects are expected to know that you don't call Claude directly from every service. The gateway is where you enforce policy.

### Core Interface Design

```typescript
interface AIClient {
    complete(request: CompletionRequest): Promise<CompletionResponse>;
    stream(request: CompletionRequest): AsyncIterable<StreamChunk>;
}

interface CompletionRequest {
    messages: Message[];
    model?: ModelPreference;      // "fast" | "capable" | "balanced"
    maxTokens?: number;
    tools?: Tool[];
    tenantId: string;             // required for multi-tenancy
    userId?: string;
    requestId: string;            // idempotency + tracing
}
```

### Data Residency and Compliance

Enterprise requirements:
- **GDPR:** no PII in prompts. Use Presidio or similar to scan/redact before sending.
- **SOC2:** audit log every API call with who/what/when/result
- **HIPAA:** PHI must not leave approved regions. Use Bedrock in `us-east-1` or similar.
- **Data residency:** some customers require EU-only processing → use Vertex EU regions

**Decision tree for region selection:**
```
Customer in EU + data residency requirement?
├── Yes → Vertex AI (europe-west1) or Bedrock (eu-west-1)
└── No → Anthropic API (simpler) or closest Bedrock region
```

---

## 2. Multi-Agent Orchestration

### Orchestration Patterns at Scale

**Fan-out / fan-in:**
```
Orchestrator
├── Subagent A (subtask 1)
├── Subagent B (subtask 2)
└── Subagent C (subtask 3)
        │
        └── Results aggregated by Orchestrator
```
Use when subtasks are independent and can run in parallel.

**Sequential pipeline with handoff:**
```
Agent 1 (Researcher) → Agent 2 (Writer) → Agent 3 (Reviewer)
```
Use when output of one stage is input of next.

**Hierarchical:**
```
CEO Agent
├── Engineering Manager Agent
│       ├── Code Review Agent
│       └── Test Generation Agent
└── QA Manager Agent
        └── Regression Test Agent
```
Use for large projects decomposed like a team structure.

### State Management Across Agents

Each agent in a fleet needs access to shared state:

| State Type | Store | Access Pattern |
|------------|-------|----------------|
| Task queue | Redis LIST (LPOP/RPUSH) | Pull-based |
| Shared facts | Redis HASH or vector DB | Key lookup or semantic search |
| Agent memory | Episodic store (Redis or DB) | Per-agent, persisted across sessions |
| Coordination locks | Redis SETNX with TTL | Prevent two agents working same task |

### Conflict Prevention

When multiple agents write to the same repo or resource:
- Use optimistic locking (compare-and-swap before commit)
- Assign tasks at the file or PR level — never overlapping scope
- Each agent owns its branch; merge conflicts are code review concerns

### Termination Conditions

Every orchestrated system must have clear stopping conditions:

```java
class OrchestratorGuard {
    private static final int MAX_ITERATIONS = 50;
    private static final int MAX_TOTAL_TOKENS = 1_000_000;

    boolean shouldStop(AgentState state) {
        if (state.getIterations() >= MAX_ITERATIONS) return true;
        if (state.getTotalTokens() >= MAX_TOTAL_TOKENS) return true;
        if (state.getConsecutiveNoProgress() >= 5) return true;
        return state.isGoalAchieved();
    }
}
```

---

## 3. Deployment Surfaces

### Anthropic API (Direct)

| Feature | Support |
|---------|---------|
| Latest models | Yes — always newest |
| Thinking / adaptive | Full support |
| MCP client | Yes |
| Managed Agents | Yes |
| Prompt caching | Yes |
| Batch API | Yes |
| Data residency | No (US-based) |
| Enterprise contracts | Yes (via sales) |

**Best for:** startups, teams that want simplest integration, need Managed Agents.

### AWS Bedrock (Mantle Client)

| Feature | Support |
|---------|---------|
| Claude models | Subset (not always latest) |
| Region selection | Yes — multiple AWS regions |
| IAM auth | Yes — no Anthropic API keys |
| VPC endpoints | Yes |
| AWS KMS | Yes (CMEK) |
| Batch inference | Yes |
| Managed Agents | No |

**Best for:** AWS-first shops, compliance needs data-at-rest in specific regions.

```java
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;

// Uses AWS credentials from env/IAM role
AnthropicClient client = AnthropicOkHttpClient.builder()
    .fromBedrock()          // switches to Bedrock endpoint
    .awsRegion("us-east-1")
    .build();
```

**Key gotcha:** some newer API features (Managed Agents, latest tool types) may not be available on Bedrock. Always check parity before committing to Bedrock.

### GCP Vertex AI

| Feature | Support |
|---------|---------|
| Claude models | Subset |
| Region selection | Yes |
| GCP IAM auth | Yes |
| VPC Service Controls | Yes |
| EU regions | Yes |
| Web fetch tool | No — only basic web_search |
| Managed Agents | No |

```java
AnthropicClient client = AnthropicOkHttpClient.builder()
    .fromVertex()
    .gcpRegion("europe-west1")
    .gcpProjectId("my-gcp-project")
    .build();
```

**Best for:** GCP-first shops, EU data residency requirements.

### Microsoft Foundry

Anthropic models available through Azure AI Foundry. Similar IAM + compliance story to Bedrock but on Azure. Generally chosen when the enterprise is Microsoft-first.

### Surface Selection Decision Tree

```
Need Managed Agents?
└── Yes → Anthropic API only

AWS-first + data residency?
└── Yes → Bedrock

GCP-first or EU region required?
└── Yes → Vertex AI

Azure-first?
└── Yes → Foundry

Otherwise → Anthropic API (simplest)
```

---

## 4. Lifecycle Governance

### Model Version Pinning

**Always pin model versions in production.** `claude-opus-5-5` today may behave differently than `claude-opus-5-5` after a silent update.

```java
// Pin to exact version — explicit, not alias
String model = "claude-opus-5-5";

// Document in config
Map<String, String> modelConfig = Map.of(
    "default", "claude-opus-5-5",
    "fast", "claude-haiku-5-5",
    "pinnedAt", "2026-11-01",
    "evalScore", "0.91"
);
```

### Deployment Pipeline

```
1. Change proposed (prompt, model version, config)
2. Eval suite runs on golden dataset
3. Score compared to baseline
4. Human review for score changes > 2%
5. Canary deployment (5% traffic)
6. Monitor metrics for 24 hours
7. Full rollout or rollback
```

### Deprecation Management

When a model is deprecated:
1. Anthropic announces deprecation date (usually 3-6 months notice)
2. Identify all callers (grep for model ID in codebase)
3. Run evals on replacement model
4. Update pins and configs
5. Deploy with canary, monitor for regressions

### Prompt Versioning

Treat prompts like code:
- Store in version control
- Tag releases
- Track which prompt version produced which outputs
- Never overwrite — always create new version

```java
Map<String, String> promptRegistry = Map.of(
    "v1.0.0", "You are a procurement assistant...",
    "v1.1.0", "You are a procurement assistant for an enterprise platform...",  // more context
    "v2.0.0", "..."  // breaking change in output format
);
String activeVersion = "v1.1.0";
```

### Governance Checklist

Before any AI feature goes to production:

- [ ] Threat model completed (what can go wrong? prompt injection? PII leak?)
- [ ] Evals defined and passing
- [ ] Token budget enforced (per-request and per-session)
- [ ] Audit logging enabled
- [ ] PII scrubbing in place
- [ ] Model version pinned
- [ ] Runbook written (what to do when it breaks)
- [ ] Oncall knows the system exists

---

## Practice Questions

1. What three architectural components does every enterprise AI gateway need?
2. When should you choose Bedrock over the Anthropic API directly?
3. What is the fan-out/fan-in pattern and when does it apply?
4. Why must you pin model versions in production?
5. Name the five steps of a production deployment pipeline for an LLM change.
6. What governance checklist items are most critical for a system handling procurement data?
7. What feature is available on Anthropic direct but not on Bedrock or Vertex?
