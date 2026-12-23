---
id: staff-performance-engineering-overview
title: Module 04 — Performance Engineering
slug: /senior-staff/performance-engineering/overview
track: senior-staff
prerequisites: []
minutes: 3
tags: []
---

# Module 04 — Performance Engineering

## Methodology First

Don't optimize without measuring. Optimization without profiling is guesswork.

**Process:**
1. Define what "slow" means: which user action, what threshold
2. Measure the baseline
3. Profile to find the bottleneck
4. Optimize the bottleneck (not something else)
5. Measure again — did it improve? did anything regress?

**Amdahl's Law:** if 10% of your code takes 90% of time, optimizing the other 90% has minimal impact.

## Types of Bottlenecks

**CPU-bound:** computation is the limit  
→ Profile: which functions consume most CPU time?  
→ Fix: algorithm improvement, caching expensive computation, parallelism

**I/O-bound:** waiting for disk, network, or DB  
→ Profile: where is time spent waiting?  
→ Fix: caching, connection pooling, async I/O, batching requests

**Memory-bound:** GC pressure, large allocations, cache misses  
→ Profile: heap allocations, GC pause times  
→ Fix: reduce allocations, reuse objects, choose better data structures

**Concurrency bottleneck:** lock contention, thread starvation  
→ Profile: thread states, lock wait time  
→ Fix: finer-grained locking, lock-free data structures, reduce shared state

## Database Performance

**Common causes of slow queries:**
- Missing index — table scan instead of index scan
- N+1 queries — 1 query to get 100 items + 100 queries for details
- Over-fetching — `SELECT *` when you need 2 columns
- Missing pagination — loading millions of rows into memory
- Locking — long transactions hold locks

**How to investigate:**
- `EXPLAIN ANALYZE` — shows query plan and actual execution times
- Slow query log — catch all queries over N milliseconds
- Look for sequential scans on large tables

**N+1 fix:** eager loading (JOIN or IN clause) instead of a query per result.

## Profiling Tools

| Language | Tool |
|----------|------|
| Node.js | `--prof` flag + `--prof-process`, clinic.js, 0x |
| Python | `cProfile`, `py-spy` (sampling profiler, production-safe) |
| Java | JProfiler, async-profiler, Java Flight Recorder |
| Go | `pprof` |
| Browser | Chrome DevTools Performance tab |

**Sampling vs instrumentation profilers:**
- Sampling: low overhead, safe in production, statistical accuracy
- Instrumentation: exact measurements, high overhead, use in dev/staging

## Benchmarking

**Microbenchmarks:** measure a single function in isolation  
**Load tests:** simulate realistic traffic (k6, Locust, wrk)

**Benchmarking traps:**
- JIT warmup: first N iterations are slower — throw away initial results
- System variance: run multiple times, report median + p99 not just average
- Testing the wrong thing: benchmark the whole path (network + DB) not just the function

## Memory

**Common memory issues:**
- Memory leaks: references held longer than needed → heap grows indefinitely
- Excessive allocations: creating objects in hot loops → GC pressure
- Off-heap leaks: native memory, file handles, DB connections not closed

**Profiling memory:** heap snapshots (Chrome DevTools, Java heap dumps), allocation profilers

## Frontend Performance

- Core Web Vitals: LCP (loading), FID/INP (interactivity), CLS (layout stability)
- Reduce bundle size: code splitting, tree shaking, lazy loading
- Reduce render blocking: defer non-critical JS, preload critical resources
- Image optimization: correct format (WebP), correct size, lazy load below the fold
