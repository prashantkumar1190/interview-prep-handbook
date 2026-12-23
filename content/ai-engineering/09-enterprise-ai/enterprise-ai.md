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
