---
id: staff-reliability-engineering-reliability
title: Reliability Engineering
slug: /senior-staff/reliability-engineering/reliability
track: senior-staff
prerequisites: []
minutes: 5
tags: []
---

# Reliability Engineering

## SLOs, Error Budgets, and On-Call

### SLIs, SLOs, SLAs Defined

- **SLI (indicator):** measured metric — "our p99 latency this week was 230ms"
- **SLO (objective):** internal target — "p99 latency must stay < 300ms"
- **SLA (agreement):** external contract — "we guarantee 99.9% uptime, or we credit you"

**Rule:** SLO should be tighter than SLA to leave operational headroom.

### Error Budget

```
Error budget = 1 - SLO

99.9% SLO → 0.1% error budget → 43.8 minutes/month
99.99% SLO → 0.01% error budget → 4.4 minutes/month
```

**How to spend the error budget:**
- Budget remaining → deploy freely, run chaos experiments, take risks
- Budget partially consumed → be cautious with risky deploys
- Budget exhausted → freeze deploys, focus on reliability work

```java
Map<String, Double> calculateErrorBudgetRemaining(double slo, double actualAvailability, int periodDays) {
    double totalMinutes = periodDays * 24 * 60;
    double allowedDowntime = totalMinutes * (1 - slo);
    double actualDowntime = totalMinutes * (1 - actualAvailability);

    double budgetRemaining = Math.max(0, allowedDowntime - actualDowntime);
    double budgetUsedPct = (actualDowntime / allowedDowntime) * 100;

    Map<String, Double> result = new LinkedHashMap<>();
    result.put("allowed_downtime_min", allowedDowntime);
    result.put("actual_downtime_min", actualDowntime);
    result.put("budget_remaining_min", budgetRemaining);
    result.put("budget_used_pct", budgetUsedPct);
    return result;
}
```

---

## Failure Modes and Mitigations

### Cascading Failures

```
Service A calls Service B
B is slow → A accumulates pending requests → A's thread pool exhausts
→ A starts failing → C (calls A) starts failing → ...
```

**Prevention:**

```java
// Timeout: don't wait forever
HttpRequest request = HttpRequest.newBuilder()
    .uri(URI.create(url))
    .timeout(Duration.ofSeconds(2))
    .build();
HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

// Circuit breaker: stop calling when it's failing (Resilience4j)
CircuitBreaker breaker = CircuitBreaker.ofDefaults("externalService");
Supplier<String> decorated = CircuitBreaker.decorateSupplier(breaker, () -> externalService.fetch(id));
String result = decorated.get();

// Bulkhead: separate thread pools per downstream
ExecutorService executorServiceA = Executors.newFixedThreadPool(10);
ExecutorService executorServiceB = Executors.newFixedThreadPool(10);
// B being slow doesn't exhaust A's thread pool
```

### Graceful Degradation

Serve partial functionality rather than total failure:

```java
Page getProductPage(String productId) {
    Product product = productsDb.get(productId);  // required, fail if unavailable

    List<Review> reviews;
    try {
        reviews = reviewsService.get(productId, Duration.ofMillis(500));
    } catch (TimeoutException | ServiceException e) {
        reviews = Collections.emptyList();  // degrade gracefully — page loads without reviews
    }

    List<Product> recommendations;
    try {
        recommendations = mlService.getSimilar(productId, Duration.ofMillis(500));
    } catch (TimeoutException | ServiceException e) {
        recommendations = Collections.emptyList();  // degrade gracefully
    }

    return renderPage(product, reviews, recommendations);
}
```

---

## Chaos Engineering

Deliberately inject failures to find weaknesses before production incidents do.

### Chaos Principles

1. Build a hypothesis: "our system will continue working if service X fails"
2. Define steady state: what does "working" look like? (error rate < 1%)
3. Inject failure: kill a service instance, slow a network link, fill a disk
4. Observe: does steady state hold?
5. Fix if not; document if yes

```java
// Simple chaos: randomly kill instances
class ChaosMonkey {
    private final List<Service> targets;
    private final double probability;
    private final Random random = new Random();

    ChaosMonkey(List<Service> targetServices, double killProbability) {
        this.targets = targetServices;
        this.probability = killProbability;
    }

    void maybeKill() throws Exception {
        for (Service service : targets) {
            if (random.nextDouble() < probability) {
                String instance = service.instances.get(random.nextInt(service.instances.size()));
                new ProcessBuilder("kubectl", "delete", "pod", instance).start().waitFor();
                System.out.println("Chaos: killed " + instance);
            }
        }
    }
}
```

**Start small:** test in staging, then 1% of prod traffic, then broader.

---

## Capacity Planning

Predict when you'll run out of resources before it happens.

```java
/**
 * Returns days until resource hits 80% capacity (action threshold).
 *
 * @param currentUtilization current usage
 * @param growthRatePerDay   average daily growth
 * @param capacity           total capacity
 */
double daysUntilFull(double currentUtilization, double growthRatePerDay, double capacity) {
    double target = capacity * 0.80;  // alert at 80%, not 100%
    if (currentUtilization >= target) return 0;
    return (target - currentUtilization) / growthRatePerDay;
}

// Example:
double days = daysUntilFull(600, 5, 1000);
System.out.printf("Need to provision in %.0f days%n", days);  // → 32 days
```

**Key metrics to track:** storage growth rate, request rate trend, DB query time trends.

---

## On-Call Best Practices

### Runbooks

Every alert should link to a runbook. Runbook template:

```markdown
# Alert: High Error Rate on Payment Service

## When this fires
Error rate > 1% for 5 minutes.

## First 5 minutes
1. Check deployment board — was anything deployed in last 2 hours?
2. If yes: `kubectl rollout undo deployment/payment-service`
3. Check error logs: `kubectl logs -l app=payment-service | grep ERROR`

## Diagnosis tree
- Error is "timeout" → check DB connection pool: `psql -c "SELECT count(*) FROM pg_stat_activity"`
- Error is "auth failed" → check auth service status at [internal link]
- Error is "invalid request" → likely a bad deployment, check for schema mismatch

## Escalation
If not resolved in 20 minutes, page [team lead] and join #incidents Slack.

## Post-incident
- Create ticket for root cause fix
- Update this runbook if steps were wrong
```

### Alert Quality

Alerts should:
1. **Require human action** — if you can automate the response, automate it
2. **Be actionable** — you know what to do when it fires
3. **Represent customer impact** — not "CPU high" but "error rate elevated"

---

## Service Mesh and Observability (Advanced)

A service mesh (Istio, Linkerd) adds observability and reliability at the infrastructure layer:

```
Service A → Envoy sidecar → (mTLS) → Envoy sidecar → Service B
                 ↓                          ↓
           Metrics, traces, logs      Metrics, traces, logs
```

**What you get for free:**
- Automatic mTLS between services
- Automatic latency/error metrics per service pair
- Distributed tracing header propagation
- Traffic policies (circuit breaking, retries, rate limiting at infra layer)

**Cost:** operational complexity, latency overhead (~1-2ms per hop).
