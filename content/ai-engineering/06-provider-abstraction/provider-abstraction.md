---
id: ai-provider-abstraction
title: Provider Abstraction — AI Gateway
slug: /ai-engineering/provider-abstraction
track: ai-engineering
prerequisites: []
minutes: 5
tags: []
---

# Provider Abstraction — AI Gateway

## The Problem

Your app calls `openai.chat.completions.create()` directly. Now:
- You want to try Anthropic for cost/quality
- OpenAI has an outage
- One team blows the monthly budget
- You need an audit trail for every LLM call
- You want simple tasks on cheap models, complex on powerful

Solving these in application code = tangled mess. **Solution: AI gateway.**

---

## Core Design

```
Application → AI Gateway → Provider (OpenAI / Anthropic / Azure / local)
```

**Gateway owns:** routing, fallbacks, retries, rate limiting, cost tracking, logging.
**Application knows:** nothing about providers, just sends requests to your gateway.

---

## Implementation

### Provider Interface

```java
record LLMRequest(
    List<Map<String, String>> messages,
    String model,
    int maxTokens,       // default 2048
    double temperature,  // default 0.7
    String system        // nullable
) {}

record LLMResponse(
    String content,
    String model,
    String provider,
    int inputTokens,
    int outputTokens,
    double latencyMs
) {}

interface LLMProvider {
    LLMResponse complete(LLMRequest request);
    String name();
}
```

### Provider Implementations

```java
class AnthropicProvider implements LLMProvider {
    private final AnthropicClient client = new AnthropicClient();

    @Override
    public LLMResponse complete(LLMRequest request) {
        long t0 = System.currentTimeMillis();
        MessageResponse resp = client.messages().create(
            MessageCreateParams.builder()
                .model(request.model())
                .maxTokens(request.maxTokens())
                .system(request.system() != null ? request.system() : "")
                .messages(request.messages())
                .build()
        );
        return new LLMResponse(
            resp.content().get(0).text(),
            request.model(),
            "anthropic",
            resp.usage().inputTokens(),
            resp.usage().outputTokens(),
            System.currentTimeMillis() - t0
        );
    }

    @Override public String name() { return "anthropic"; }
}

class OpenAIProvider implements LLMProvider {
    private final OpenAIClient client = new OpenAIClient();

    @Override
    public LLMResponse complete(LLMRequest request) {
        long t0 = System.currentTimeMillis();
        List<Map<String, String>> msgs = new ArrayList<>();
        if (request.system() != null)
            msgs.add(Map.of("role", "system", "content", request.system()));
        msgs.addAll(request.messages());

        ChatCompletion resp = client.chat().completions().create(
            ChatCompletionCreateParams.builder()
                .model(request.model())
                .messages(msgs)
                .maxTokens(request.maxTokens())
                .temperature(request.temperature())
                .build()
        );
        return new LLMResponse(
            resp.choices().get(0).message().content(),
            request.model(),
            "openai",
            resp.usage().promptTokens(),
            resp.usage().completionTokens(),
            System.currentTimeMillis() - t0
        );
    }

    @Override public String name() { return "openai"; }
}
```

### Routing Logic

```java
record RouteConfig(
    String model,            // e.g., "claude-opus-5-5"
    String provider,         // e.g., "anthropic"
    int maxInputTokens,
    double costPer1kInput,
    double costPer1kOutput
) {}

class Router {
    private final List<RouteConfig> routes;

    Router(List<RouteConfig> routes) { this.routes = routes; }

    RouteConfig route(LLMRequest request, String taskType) {
        int inputTokens = estimateTokens(request.messages());

        return switch (taskType) {
            case "simple_classification" -> find("claude-haiku-5-5");  // cheapest
            case "complex_reasoning"     -> find("claude-opus-5-5");   // best
            default -> inputTokens > 100_000
                ? findLongContext()
                : find("claude-sonnet-5-5");  // balance cost/quality
        };
    }

    private RouteConfig find(String model) {
        return routes.stream().filter(r -> r.model().equals(model)).findFirst().orElseThrow();
    }
}
```

### Fallback Chain

```java
class GatewayWithFallback {
    private final Map<String, LLMProvider> providers;
    private final Router router;
    private final List<String> fallbackOrder = List.of("anthropic", "openai", "azure");

    GatewayWithFallback(Map<String, LLMProvider> providers, List<RouteConfig> routes) {
        this.providers = providers;
        this.router = new Router(routes);
    }

    LLMResponse complete(LLMRequest request, String taskType) {
        RouteConfig route = router.route(request, taskType);

        List<String> toTry = new ArrayList<>();
        toTry.add(route.provider());
        fallbackOrder.stream().filter(p -> !p.equals(route.provider())).forEach(toTry::add);

        Exception lastError = null;
        for (String providerName : toTry) {
            try {
                LLMProvider provider = providers.get(providerName);
                LLMResponse resp = callWithRetry(provider, request);
                log(request, resp, providerName, true, null);
                return resp;
            } catch (RateLimitException | ServiceUnavailableException e) {
                lastError = e;
                log(request, null, providerName, false, e.getMessage());
            }
        }
        throw new RuntimeException("All providers failed. Last error: " + lastError);
    }

    private LLMResponse callWithRetry(LLMProvider provider, LLMRequest request) throws Exception {
        int maxRetries = 3;
        for (int attempt = 0; attempt < maxRetries; attempt++) {
            try {
                return provider.complete(request);
            } catch (RateLimitException e) {
                if (attempt == maxRetries - 1) throw e;
                Thread.sleep((long) Math.pow(2, attempt) * 1000); // exponential backoff
            }
        }
        throw new IllegalStateException("unreachable");
    }
}
```

---

## Cost Tracking

```java
// $ per 1M tokens
static final Map<String, double[]> COSTS = Map.of(
    "claude-opus-5-5",   new double[]{15.0,  75.0},
    "claude-sonnet-5-5", new double[]{3.0,   15.0},
    "claude-haiku-5-5",  new double[]{0.25,  1.25},
    "gpt-4o",            new double[]{2.5,   10.0},
    "gpt-4o-mini",       new double[]{0.15,  0.6}
);

double calculateCost(LLMResponse response) {
    double[] prices = COSTS.getOrDefault(response.model(), new double[]{0, 0});
    double inputCost  = (response.inputTokens()  / 1_000_000.0) * prices[0];
    double outputCost = (response.outputTokens() / 1_000_000.0) * prices[1];
    return inputCost + outputCost;
}

void logUsage(LLMRequest request, LLMResponse response, String tenantId) {
    double cost = calculateCost(response);
    db.insert("llm_usage", Map.of(
        "tenant_id",     tenantId,
        "model",         response.model(),
        "provider",      response.provider(),
        "input_tokens",  response.inputTokens(),
        "output_tokens", response.outputTokens(),
        "cost_usd",      cost,
        "latency_ms",    response.latencyMs(),
        "timestamp",     Instant.now()
    ));
}
```

---

## Per-Tenant Rate Limiting

```java
class TenantRateLimiter {
    private final Jedis redis;

    TenantRateLimiter(Jedis redis) { this.redis = redis; }

    boolean checkAndConsume(String tenantId, int tokens) {
        String today = LocalDate.now().toString(); // "2026-12-01"
        String key = "rate:" + tenantId + ":" + today;

        int budget = getBudget(tenantId);
        int current = Integer.parseInt(Optional.ofNullable(redis.get(key)).orElse("0"));

        if (current + tokens > budget)
            throw new QuotaExceededException("Tenant " + tenantId + " exceeded daily token budget");

        redis.incrBy(key, tokens);
        redis.expire(key, 86400);
        return true;
    }

    private int getBudget(String tenantId) {
        TenantConfig config = db.getTenantConfig(tenantId);
        return config.getDailyTokenBudget(1_000_000); // default 1M
    }
}
```

---

## Gateway API

Expose via HTTP so any service can use it:

```java
@RestController
@RequestMapping("/v1")
class GatewayController {
    @Autowired GatewayWithFallback gateway;
    @Autowired TenantRateLimiter rateLimiter;

    @PostMapping("/complete")
    ResponseEntity<?> complete(
        @RequestBody CompletionRequest body,
        @RequestHeader("X-Tenant-Id") String tenantId,
        @RequestHeader("X-Api-Key") String apiKey
    ) {
        if (!validateApiKey(apiKey, tenantId))
            return ResponseEntity.status(401).body("Invalid API key");

        int estimatedTokens = estimateTokens(body.messages());
        rateLimiter.checkAndConsume(tenantId, estimatedTokens);

        LLMRequest request = new LLMRequest(
            body.messages(), body.model(), body.maxTokens(),
            body.temperature(), body.system()
        );
        LLMResponse response = gateway.complete(request, body.taskType());
        logUsage(request, response, tenantId);

        return ResponseEntity.ok(Map.of(
            "content", response.content(),
            "model",   response.model()
        ));
    }
}
```

