---
id: ai-enterprise-ai
title: Enterprise AI
slug: /ai-engineering/enterprise-ai
track: ai-engineering
prerequisites: []
minutes: 6
tags: []
---

# Enterprise AI

## What Changes at Enterprise Scale

Consumer AI: one user, one session, best-effort.
Enterprise AI: thousands of users, audit requirements, budget ownership, compliance mandates, existing system integration.

The problems shift from "does the model work?" to "how do we govern it?"

---

## Multi-Tenancy

Serve AI to N internal teams without cross-team data leakage or one team disrupting others.

### Tenant Isolation Levels

| Level | Isolation | Cost | Use when |
|-------|-----------|------|---------|
| Shared everything | None | Lowest | Dev/test only |
| Soft isolation | App-layer filtering | Low | Low risk data |
| Hard isolation | DB/index per tenant | Medium | Sensitive data |
| Infrastructure isolation | Separate instances | High | Regulated data |

### Implementation

```java
class TenantAwareGateway {
    public Response complete(CompletionRequest request, String tenantId, String userId) {
        // 1. Authorize tenant has access to this model
        TenantConfig config = getTenantConfig(tenantId);
        if (!config.getAllowedModels().contains(request.getModel())) {
            throw new SecurityException(
                "Tenant " + tenantId + " not allowed to use " + request.getModel());
        }

        // 2. Apply tenant's system prompt override
        if (config.getSystemPromptPrefix() != null) {
            String base = request.getSystem() != null ? request.getSystem() : "";
            request.setSystem(config.getSystemPromptPrefix() + "\n\n" + base);
        }

        // 3. Rate limit per tenant
        rateLimiter.check(tenantId, estimateTokens(request));

        // 4. Retrieve from tenant's isolated index
        if (config.isRagEnabled()) {
            List<Message> msgs = request.getMessages();
            String query = msgs.get(msgs.size() - 1).getContent();
            List<String> context = retrieve(query, tenantId);
            request = injectContext(request, context);
        }

        // 5. Complete
        Response response = provider.complete(request);

        // 6. Log with tenant attribution
        logUsage(tenantId, userId, request, response);

        return response;
    }
}
```

---

## Cost Governance

### Budget Enforcement

```java
class BudgetController {
    private final Database db;
    private final AlertClient alerts;

    BudgetController(Database db, AlertClient alerts) {
        this.db = db;
        this.alerts = alerts;
    }

    void checkBudget(String tenantId, double estimatedCost) {
        Budget budget = db.getBudget(tenantId);
        double spent = db.getMonthSpend(tenantId);

        if (spent + estimatedCost > budget.getHardLimit()) {
            throw new BudgetExceededException(
                "Would exceed hard limit $" + budget.getHardLimit());
        }

        if (spent > budget.getSoftLimit() && !budget.isSoftAlertSent()) {
            alerts.send(budget.getContactEmail(),
                String.format("AI spend at %.0f has exceeded soft limit $%.0f",
                    spent, budget.getSoftLimit()));
            db.markSoftAlertSent(tenantId);
        }
    }

    List<UsageRow> getCostReport(String tenantId, String period) {
        return db.query("""
            SELECT date, model, provider,
                   SUM(input_tokens) as input_tokens,
                   SUM(output_tokens) as output_tokens,
                   SUM(cost_usd) as cost
            FROM llm_usage
            WHERE tenant_id = ? AND period = ?
            GROUP BY date, model, provider
        """, tenantId, period);
    }
}
```

### Chargeback

Tag all LLM usage to cost centers for internal billing:

```java
void logUsageWithChargebacks(Response response, String tenantId, String userId, String feature) {
    double cost = calculateCost(response);

    db.insert("llm_usage", Map.of(
        "tenant_id", tenantId,
        "user_id", userId,
        "feature", feature,           // "contract_review", "supplier_qa", etc.
        "cost_center", getCostCenter(tenantId),
        "cost_usd", cost,
        "model", response.getModel(),
        "tokens", response.getInputTokens() + response.getOutputTokens()
    ));

    // Monthly cost center report → finance team
}
```

---

## Audit & Compliance

### What to Audit

Every LLM interaction in an enterprise context must be auditable:

```java
Map<String, Object> createAuditRecord(String tenantId, String userId,
                                       Request request, Response response,
                                       Map<String, String> metadata) {
    Map<String, Object> record = new LinkedHashMap<>();
    record.put("audit_id", UUID.randomUUID().toString());
    record.put("timestamp", Instant.now().toString());
    record.put("tenant_id", tenantId);
    record.put("user_id", userId);

    // Request (store sanitized version for audit)
    record.put("model", request.getModel());
    record.put("input_hash", sha256(request.getMessages().toString()));  // hash for privacy
    record.put("input_tokens", response.getInputTokens());

    // Response
    record.put("output_hash", sha256(response.getContent()));
    record.put("output_tokens", response.getOutputTokens());
    record.put("latency_ms", response.getLatencyMs());

    // Context
    if (metadata != null) {
        record.put("feature", metadata.get("feature"));
        record.put("session_id", metadata.get("session_id"));
    }

    // Cost
    record.put("cost_usd", calculateCost(response));

    return record;
}
```

**Retention:** match audit log retention to compliance requirements (GDPR: delete on request; SOX: 7 years; HIPAA: 6 years).

### GDPR Compliance

```java
class GDPRCompliantGateway {
    public Response complete(Request request, String tenantId, String userId, String region) {
        // EU users → EU-deployed models only
        if ("EU".equals(region)) {
            if (!isEuCompliant(request.getModel())) {
                throw new ComplianceException("EU data must use EU-hosted models only");
            }
        }

        // Redact PII before sending to any external provider
        Request sanitizedRequest = piiDetector.redact(request);

        // Log without PII
        auditLog(sanitizedRequest, tenantId, userId);

        return provider.complete(sanitizedRequest);
    }

    public void handleErasureRequest(String userId) {
        // GDPR right to erasure
        db.deleteUserInteractions(userId);
        db.deleteUserAuditLogs(userId);
        // Note: hashed records may remain for billing reconciliation
    }
}
```

---

## Human-in-the-Loop

For high-stakes decisions, don't automate fully:

```java
class HumanInLoopWorkflow {
    public Map<String, Object> processContract(String contractText, String tenantId) {
        // AI does initial analysis
        Analysis aiAnalysis = llm.analyzeContract(contractText);

        // Confidence threshold gate
        if (aiAnalysis.getConfidence() < 0.85) {
            // Route to human review
            String reviewId = reviewQueue.submit(Map.of(
                "contract", contractText,
                "ai_analysis", aiAnalysis,
                "reason", "Low confidence — requires human review"
            ));
            return Map.of("status", "pending_review", "review_id", reviewId);
        }

        // High risk clauses → always human review
        boolean hasHighRisk = aiAnalysis.getClauses().stream()
            .anyMatch(clause -> "high".equals(clause.getRisk()));
        if (hasHighRisk) {
            String reviewId = reviewQueue.submit(Map.of(
                "contract", contractText,
                "ai_analysis", aiAnalysis
            ));
            return Map.of("status", "pending_review", "review_id", reviewId);
        }

        return Map.of("status", "approved", "analysis", aiAnalysis);
    }
}
```

---

## Model Versioning & Rollout

```java
class ModelVersionManager {
    private final Map<String, String> versions = new HashMap<>();
    private int canaryPercentage = 5;  // 5% of traffic to canary

    ModelVersionManager() {
        versions.put("stable", "claude-sonnet-5-5");
        versions.put("canary", "claude-opus-5-5");   // testing new model
        versions.put("legacy", "claude-haiku-5-5");  // fallback
    }

    public String selectModel(String tenantId, String feature) {
        // Tenant-level pinning
        TenantConfig tenantConfig = getTenantConfig(tenantId);
        if (tenantConfig.getPinnedModel() != null) {
            return tenantConfig.getPinnedModel();
        }

        // Canary rollout
        if (Math.abs((tenantId + feature).hashCode()) % 100 < canaryPercentage) {
            return versions.get("canary");
        }

        return versions.get("stable");
    }
}
```

---

## Integration Patterns

### Example: Supplier Risk Assistant

```java
class ProcurementAIAssistant {
    private final ProcurementClient procurement;
    private final AIGateway ai;

    ProcurementAIAssistant(ProcurementClient procurement, AIGateway ai) {
        this.procurement = procurement;
        this.ai = ai;
    }

    public String analyzeSupplierRisk(String supplierId, String tenantId) {
        // Fetch data from the procurement system
        Supplier supplier = procurement.getSupplier(supplierId);
        List<Transaction> transactions = procurement.getSupplierTransactions(supplierId, 90);

        // Build grounded prompt
        String context = String.format("""
            Supplier: %s
            Country: %s
            Risk Score: %s
            Recent transactions: %s
            """,
            supplier.getName(), supplier.getCountry(),
            supplier.getRiskScore(), toJson(transactions));

        Response response = ai.complete(
            List.of(Map.of("role", "user", "content", "Analyze risk for this supplier:\n" + context)),
            "You are a procurement risk analyst. Base your analysis only on provided data.",
            tenantId,
            "supplier_risk_analysis"
        );

        return response.getContent();
    }

    public String draftRfpResponse(String rfpId, String tenantId) {
        RFP rfp = procurement.getRfp(rfpId);
        List<PastResponse> pastResponses = procurement.getSimilarRfpResponses(rfp);

        Response response = ai.completeWithRag(
            rfp.getRequirements(),
            pastResponses,
            "Draft a professional RFP response based on past successful responses.",
            tenantId
        );
        return response.getContent();
    }
}
```

---

## Enterprise AI Maturity Model

| Level | Description |
|-------|-------------|
| **1 — Experiment** | Manual prompting, no governance |
| **2 — Pilot** | Gateway + basic logging |
| **3 — Managed** | Multi-tenant, cost tracking, guardrails |
| **4 — Governed** | Full audit trail, budget enforcement, human-in-loop |
| **5 — Platform** | Self-serve AI for all teams, internal marketplace |

Most enterprises are at Level 2-3. Level 4+ requires significant platform investment.

## Quiz

Scenario questions: pick an answer, then read why.

```quiz
q: A company wants to build an internal chatbot that answers HR policy questions from 5,000 employees. The bot must never make up information and must cite its source. What architecture best meets this?
options:
  - Fine-tune GPT-4o on all HR documents so it memorizes the policies
  - "RAG: embed HR docs into a vector DB, retrieve top-5 chunks per query, instruct LLM to answer only from retrieved context and cite sources"
  - Use a large context window and paste all HR documents into every prompt
  - Build a keyword search engine that returns the matching document section
answer: 1
explain: "RAG (Retrieval-Augmented Generation) is the correct pattern: embed HR documents once into a vector DB, retrieve the most relevant chunks per question, then instruct the LLM to answer ONLY from those chunks and cite the source document. This prevents hallucination (the LLM can only say 'I don't know' if no relevant chunk is found), keeps answers grounded, and scales to tens of thousands of documents without expensive fine-tuning. Fine-tuning stores knowledge in weights, which is brittle and expensive to update. Stuffing all documents into every prompt is impractical at scale and expensive."
```

```quiz
q: Your company uses Claude for one use case and GPT-4o for another. Sometimes a provider is down. 50 internal apps all have their own API keys and provider-specific code. What's the best way to improve resilience and reduce maintenance?
options:
  - Tell apps to catch errors and show 'AI is currently unavailable'
  - "Build an internal AI gateway: unified OpenAI-compatible API endpoint, provider-agnostic to callers, with automatic fallback chain and centralized API key management"
  - Give every app two sets of API keys (one per provider) and let them implement their own fallback
  - Only use one provider to eliminate the complexity
answer: 1
explain: "An AI gateway is the production pattern: it exposes a single OpenAI-compatible endpoint to all 50 apps (they never change their client code). The gateway handles provider routing, automatic fallback (if Claude returns 5xx/timeout, retry with GPT-4o-mini), centralized API key rotation, and cost/usage tracking per app. This converts an O(N) maintenance problem (each app handles its own fallback) into an O(1) problem (fix it once in the gateway). Open-source options: LiteLLM, Portkey. Build your own if you need custom routing logic."
```

```quiz
q: "A law firm wants to use AI to analyze contracts for risk. Their primary concern: client contract data is strictly confidential and cannot leave their infrastructure. What is the best solution?"
options:
  - Use Claude with Anthropic's enterprise data privacy agreement
  - Deploy an open-source model (Llama 3 70B or Mistral) on-premises using vLLM or Ollama
  - Use Azure OpenAI since Microsoft is a trusted partner
  - Anonymize all contract data before sending to the API, then de-anonymize responses
answer: 1
explain: When data must not leave the company's infrastructure, deploy an open-source model on-premises. Llama 3 70B or Mistral 7B/Mixtral running on vLLM (GPU) or Ollama (CPU) means no data ever leaves the company's servers. Azure OpenAI does improve data residency but data still leaves the company to Microsoft. Anonymization is fragile — legal terms are often the sensitive part and hard to anonymize without losing meaning. Claude/OpenAI enterprise agreements reduce risk but data still passes through Anthropic/OpenAI infrastructure.
```

```quiz
q: A company launches an AI customer support bot. After 2 months, they notice accuracy dropped from 92% to 74%. The product hasn't changed, but the volume of edge-case questions has grown. What is the most robust fix?
options:
  - Upgrade to a newer/larger model
  - "Implement an online eval pipeline: sample 1% of production traffic, run LLM-as-judge scoring, trigger alerts when rolling average drops, feed low-scoring examples back into the golden eval set"
  - Increase the temperature setting to make the bot more creative
  - Rewrite the system prompt to be more specific
answer: 1
explain: "Quality drift in production is a data distribution shift problem, not just a prompt problem. The proper fix is a continuous eval loop: (1) sample production traffic, (2) score with LLM-as-judge for accuracy and groundedness, (3) alert when 7-day rolling average drops below threshold, (4) route low-scoring examples to human review, (5) add reviewed failures to the golden dataset. This closes the feedback loop so quality issues are caught early and training data reflects real-world distribution. Upgrading to a bigger model is expensive and doesn't address the data problem. Prompt rewrites help but don't scale — you need systematic measurement."
```

```quiz
q: A company wants to give 1,000 employees access to AI assistants. Each department has a different monthly budget, and HR documents should not be visible to Finance employees. What architecture handles this?
options:
  - Give each employee their own OpenAI API key and let them manage their own usage
  - "Multi-tenant AI gateway: per-department API keys with token quotas, per-request access control filtering (only retrieve documents the requesting user can read), and full audit logging of every request"
  - One shared API key across the company with client-side rate limiting
  - Fine-tune one model per department to encode their documents in its weights
answer: 1
explain: "A multi-tenant AI gateway solves all three requirements: (1) token quotas per department enforce budget controls and alert at 80% usage; (2) access-control filtering in the RAG layer ensures document retrieval is scoped to what the requesting user (and their department) is authorized to read — this must be enforced server-side, not client-side; (3) every request is logged (timestamp, user, department, tokens, cost, model) for compliance and chargeback. Per-employee API keys are unmanageable at scale. Per-department fine-tuning is prohibitively expensive and can't be updated when documents change."
```

```quiz
q: You're building a system that extracts structured data from supplier invoices (vendor name, invoice number, line items, total). What approach gives the most reliable structured output?
options:
  - Use regex patterns on OCR text — fast and predictable
  - "Call LLM with the invoice text and ask for JSON output using structured output mode (response_format: json_object), then validate each field with business rules"
  - Ask the LLM to describe the invoice in prose, then parse the prose with another LLM call
  - Use a traditional ML classification model trained on labeled invoice data
answer: 1
explain: "LLM with structured output mode (JSON mode / function calling) is the modern standard for document extraction. The key is: (1) use response_format: json_object or tool_use to guarantee parseable JSON output — without this, LLMs sometimes embed JSON in prose; (2) define the exact schema in the prompt ('return ONLY valid JSON with these fields: ...'); (3) validate every extracted field after parsing (regex for dates/amounts, range checks for quantities); (4) if validation fails, retry or route to human review. This handles unstructured, messy, varied invoice formats that break regex. Traditional ML classifiers require large labeled datasets and can't handle novel formats."
```

```quiz
q: A developer AI coding assistant needs to suggest autocomplete with < 50ms latency for every keystroke. Cloud API calls to GPT-4o average 800ms. How do you meet the latency requirement?
options:
  - Optimize the GPT-4o prompt to reduce tokens, bringing latency to ~300ms
  - Run a 3B parameter code model locally on the developer's machine (SLM); escalate to a remote large model only for complex multi-line completions where the user has paused typing
  - Cache all previous completions in Redis; return cached suggestion if the current prefix was seen before
  - Use WebSockets instead of HTTP to reduce connection overhead
answer: 1
explain: "On-device SLM (Small Language Model) is the solution used by GitHub Copilot and Cursor. A 3B code model (Starcoder2-3B, DeepSeek-Coder-1.3B) runs at 20–50 tokens/sec on an M-series MacBook CPU — fast enough for single-line completion under 50ms. The cascade pattern: (1) local SLM handles 80–90% of completions (single-line, context-local); (2) when the user pauses or needs multi-file context, escalate async to remote GPT-4o or Claude for a richer suggestion. This gives sub-100ms perceived latency while keeping quality for complex completions. Caching helps but hit rate is very low for code (too many unique prefixes)."
```

```quiz
q: "A company is rolling out a new AI feature for their procurement platform: users can describe what they want to buy in natural language, and the system creates a purchase order. The LLM sometimes creates POs with incorrect supplier names or pricing. How do you make this safe for production?"
options:
  - Increase the LLM temperature so it's more confident in its answers
  - "Human-in-the-loop: LLM drafts the PO from intent extraction, the system validates all fields against the ERP/catalog data, shows the user a confirmation screen, and only submits after explicit user approval"
  - Automatically submit the LLM-generated PO and let the ERP system reject invalid ones
  - Fine-tune the LLM on past POs so it memorizes correct supplier names and prices
answer: 1
explain: "Human-in-the-loop with validation is the correct pattern for high-stakes transactions. The pipeline: (1) LLM extracts intent from natural language (item, quantity, delivery date); (2) system looks up validated supplier/catalog data from the ERP — the LLM never guesses prices or supplier IDs; (3) LLM drafts the PO using validated data; (4) user sees a confirmation screen ('Create PO for 500 chairs from Supplier X at $89 each = $44,500 — confirm?'); (5) user approves → submit to ERP. Never auto-submit financial transactions from LLM output without validation and approval. Fine-tuning on past POs bakes in stale prices and can't handle new suppliers."
```
