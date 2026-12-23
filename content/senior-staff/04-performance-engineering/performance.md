---
id: staff-performance-engineering-performance
title: Performance Engineering
slug: /senior-staff/performance-engineering/performance
track: senior-staff
prerequisites: []
minutes: 6
tags: []
---

# Performance Engineering

## Methodology

Don't optimize without measuring. Optimization without profiling is guesswork.

**Process:**
1. Define what "slow" means: which user action, what threshold
2. Measure the baseline
3. Profile to find the bottleneck
4. Optimize the bottleneck (not something else)
5. Measure again — did it improve? did anything regress?

**Amdahl's Law:** if 10% of your code takes 90% of time, optimizing the other 90% has minimal impact on overall performance. Find the 10%.

---

## Types of Bottlenecks

### CPU-Bound

Computation is the limit.

**Symptoms:** CPU utilization near 100%, response times scale with load, latency degrades under concurrent requests.

**Profiling:**
```java
// Use async-profiler or JProfiler for CPU profiling in Java.
// Command-line with async-profiler:
//   ./asprof -d 30 -f profile.html <pid>

// Or enable flight recorder via JVM flags:
//   java -XX:+FlightRecorder -XX:StartFlightRecording=duration=30s,filename=app.jfr -jar app.jar

// In code, use JMH (Java Microbenchmark Harness) for micro-benchmarks:
// @Benchmark
// public void myBenchmark(Blackhole bh) { bh.consume(compute()); }

// Quick wall-clock timing:
long start = System.nanoTime();
// ... run your method ...
long elapsed = System.nanoTime() - start;
System.out.printf("Elapsed: %.3f ms%n", elapsed / 1_000_000.0);
```

**Solutions:**
- Algorithm improvement (O(n²) → O(n log n))
- Caching expensive computations
- Move work off hot path (precompute, background jobs)
- Parallelism (multiprocessing for CPU-bound in Python)

### I/O-Bound

Waiting on disk, network, DB.

**Symptoms:** CPU low, threads blocked waiting, latency spikes on external calls.

**Solutions:**
- Async I/O (don't block thread while waiting)
- Connection pooling (stop paying connection setup cost per request)
- Caching (avoid I/O entirely)
- Read replicas, query optimization

```java
// Sync — blocks thread for every request
User getUser(String userId) throws SQLException {
    return db.query("SELECT * FROM users WHERE id = ?", userId);
}

// Async — thread can handle other requests while waiting (CompletableFuture)
CompletableFuture<User> getUserAsync(String userId) {
    return CompletableFuture.supplyAsync(
        () -> db.query("SELECT * FROM users WHERE id = ?", userId),
        executor
    );
}
```

### Memory-Bound

Memory bandwidth or capacity is the limit.

**Symptoms:** large working set, GC pauses, memory errors, paging/swapping.

**Solutions:**
- Reduce object size (use slots, namedtuple, dataclass)
- Stream rather than load all into memory
- Use efficient data structures (array vs list of objects)
- Fix memory leaks (use memory profiler)

```java
// Memory-heavy — load all rows into memory
List<User> users = db.query("SELECT * FROM users");   // 10M rows = OOM

// Streaming — ResultSet-based, process one row at a time
try (Connection conn = dataSource.getConnection();
     PreparedStatement stmt = conn.prepareStatement("SELECT * FROM users");
     ResultSet rs = stmt.executeQuery()) {
    while (rs.next()) {   // yields one row at a time
        process(rs);
    }
}
```

---

## Database Performance

### Query Optimization

```sql
-- SLOW: full table scan
SELECT * FROM orders WHERE status = 'pending';

-- FAST: add index
CREATE INDEX idx_orders_status ON orders (status);

-- EVEN BETTER: covering index includes all selected columns
CREATE INDEX idx_orders_status_cov ON orders (status) INCLUDE (id, created_at, amount);

-- Analyze query plan
EXPLAIN ANALYZE SELECT * FROM orders WHERE status = 'pending';
-- Look for: Seq Scan (bad), Index Scan (good), Bitmap Index Scan (ok)
```

### N+1 Problem

```java
// N+1 — 1 query to get users + N queries to get each user's orders
List<User> users = db.query("SELECT * FROM users");
for (User user : users) {
    List<Order> orders = db.query(
        "SELECT * FROM orders WHERE user_id = ?", user.getId());   // N queries!
}

// FIXED — 1 query with join
List<UserWithOrders> result = db.query("""
    SELECT u.*, o.id as order_id, o.amount
    FROM users u
    LEFT JOIN orders o ON u.id = o.user_id
""");

// Or: bulk fetch
List<String> userIds = users.stream().map(User::getId).collect(Collectors.toList());
List<Order> orders = db.query(
    "SELECT * FROM orders WHERE user_id = ANY(?)", userIds);
Map<String, List<Order>> ordersByUser = new HashMap<>();
for (Order o : orders) {
    ordersByUser.computeIfAbsent(o.getUserId(), k -> new ArrayList<>()).add(o);
}
```

### Connection Pool Sizing

```java
// Too small → requests wait for connections
// Too large → DB runs out of connections (PostgreSQL limit: ~100)

// Rule of thumb: pool_size = num_workers × 2 to 4
// PgBouncer: deploy in front of DB for multiplexing

// HikariCP (recommended Java connection pool):
HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:postgresql://db:5432/mydb");
config.setUsername("user");
config.setPassword("pass");
config.setMinimumIdle(5);
config.setMaximumPoolSize(20);
HikariDataSource dataSource = new HikariDataSource(config);
```

---

## Caching for Performance

```java
import java.time.*;
import java.util.concurrent.*;

// Simple TTL cache using ConcurrentHashMap
public class TtlCache<K, V> {
    private final ConcurrentHashMap<K, CacheEntry<V>> cache = new ConcurrentHashMap<>();
    private final Duration ttl;

    public TtlCache(Duration ttl) { this.ttl = ttl; }

    public V getOrCompute(K key, java.util.function.Supplier<V> loader) {
        CacheEntry<V> entry = cache.get(key);
        if (entry != null && Duration.between(entry.timestamp, Instant.now()).compareTo(ttl) < 0) {
            return entry.value;
        }
        V result = loader.get();
        cache.put(key, new CacheEntry<>(result, Instant.now()));
        return result;
    }

    private record CacheEntry<V>(V value, Instant timestamp) {}
}

TtlCache<String, List<Product>> catalogCache = new TtlCache<>(Duration.ofSeconds(60));

List<Product> getProductCatalog(String tenantId) {
    return catalogCache.getOrCompute(tenantId,
        () -> db.query("SELECT * FROM products WHERE tenant_id = ?", tenantId));
}
```

**Cache placement strategy:**
1. L1: in-process cache (fastest, per-instance)
2. L2: Redis (shared across instances, still fast)
3. L3: CDN (for HTTP responses, global)

---

## Load Testing

```bash
# k6 load test
cat > load_test.js << 'EOF'
import http from 'k6/http';
import { check } from 'k6';

export let options = {
  stages: [
    { duration: '1m', target: 100 },   // ramp up to 100 users
    { duration: '3m', target: 100 },   // stay at 100
    { duration: '1m', target: 0 },     // ramp down
  ],
  thresholds: {
    http_req_duration: ['p99<500'],    // 99% < 500ms
    http_req_failed: ['rate<0.01'],    // < 1% errors
  },
};

export default function () {
  let res = http.get('http://localhost:3000/api/products');
  check(res, { 'status is 200': (r) => r.status === 200 });
}
EOF

k6 run load_test.js
```

**Load test types:**
- **Baseline:** what's normal performance at expected load?
- **Stress test:** find breaking point
- **Spike test:** sudden 10x traffic — does it recover?
- **Soak test:** sustained load over hours — memory leaks? connection exhaustion?

---

## Frontend Performance

### Core Web Vitals

| Metric | Good | Needs Work | Poor |
|--------|------|------------|------|
| LCP (Largest Contentful Paint) | <2.5s | 2.5-4s | >4s |
| INP (Interaction to Next Paint) | <200ms | 200-500ms | >500ms |
| CLS (Cumulative Layout Shift) | <0.1 | 0.1-0.25 | >0.25 |

**LCP optimization:** lazy-load below-fold images, preload critical images, use CDN.

**Bundle size:**
```bash
npx webpack-bundle-analyzer dist/stats.json   # visualize bundle
npx @next/bundle-analyzer                     # Next.js
```

**Key optimizations:**
- Code splitting: load only what's needed per page
- Tree shaking: eliminate dead code
- Image optimization: WebP/AVIF, responsive images, lazy loading
- Critical CSS: inline above-the-fold CSS, defer rest

---

## Profiling Cheat Sheet

| Language | CPU profiler | Memory profiler |
|----------|-------------|-----------------|
| Python | cProfile, py-spy | memory_profiler, tracemalloc |
| Node.js | --prof flag, clinic.js | --max-old-space-size, heapdump |
| Java | async-profiler, JProfiler | VisualVM, Eclipse MAT |
| Go | pprof | pprof (memory) |
