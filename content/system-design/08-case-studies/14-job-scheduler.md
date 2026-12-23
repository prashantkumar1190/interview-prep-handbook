---
id: sd-case-studies-job-scheduler
title: Distributed Job Scheduler
slug: /system-design/case-studies/job-scheduler
track: system-design
prerequisites: []
minutes: 18
tags: []
---

# Distributed Job Scheduler

> **Interview Prompt:** "Design a distributed job scheduler that can run millions of scheduled jobs across N workers, guaranteeing each job runs exactly once at its scheduled time — even if individual components fail."

---

## Requirements

### Functional Requirements
- Schedule a job to run at a specific time (one-shot) or on a cron schedule (recurring)
- Cancel or update a scheduled job
- Guarantee exactly-once execution per firing (no double-run, no missed run)
- Inspect job status: pending, running, succeeded, failed
- Retry failed jobs with configurable backoff
- Support job dependencies (job B runs after job A succeeds)

### Non-Functional Requirements
- **Scale:** millions of scheduled jobs; 10K job executions/sec at peak
- **Reliability:** no job is permanently missed, even if the scheduler goes down
- **Latency:** job fires within 5 seconds of its scheduled time (not millisecond-precise)
- **Idempotency:** firing a job twice must not cause double side effects
- **Availability:** 99.99%; scheduler downtime = missed jobs → must handle gracefully

---

## Scale Estimation

| Metric | Estimate |
|---|---|
| Registered jobs | 100M (most dormant) |
| Active jobs (recurring, hourly or more frequent) | 10M |
| Peak job executions/sec | 10K |
| Workers needed (avg job takes 10 sec) | 100K slots = 10K workers × 10 slots each |
| DB rows scanned per second (find due jobs) | ~10K/sec |
| Job payload size | 1 KB avg |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    JR[("Job Registry DB\nall job definitions + metadata")]
    SCH["Scheduler Service\nfinds due jobs, acquires lock,\nenqueues to job queue\nMultiple instances, one leader"]
    JQ["Job Queue\nKafka / SQS\nat-least-once delivery"]
    WP["Worker Pool\nstateless, executes job code,\nreports success/failure"]

    JR -->|"poll for due jobs every 1s"| SCH
    SCH -->|"publish job event"| JQ
    JQ -->|"consume + execute"| WP
    WP -->|"status: last_fired_at, next_run_at"| JR

    style JR fill:#27ae60,color:#fff
    style SCH fill:#8e44ad,color:#fff
    style JQ fill:#e74c3c,color:#fff
    style WP fill:#8e44ad,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Exactly-once mechanism | Redis distributed lock + DB idempotency guard (3 layers) | Fencing tokens (monotonic) | Redis + DB simpler; fencing requires all callers to understand tokens; DB guard handles lock expiry races |
| Leader election | Redis SET NX + TTL | ZooKeeper ephemeral node | Redis: simpler operationally; ZooKeeper: stronger CP guarantees (better for critical financial jobs) |
| Job queue | Kafka (replayable, partitioned by job type) | SQS FIFO | Kafka: replay on scheduler restart, partition consumer groups by job class; SQS simpler but less flexible |
| Polling optimization | Redis hot cache (5-min window) + DB cold scan | Pure DB polling | DB `SELECT WHERE next_run_at <= NOW()` = full scan without partial index; Redis absorbs hot path |
| Missed job policy | Per-job configurable (fire_once/fire_all/skip/fire_latest) | Global policy | Different jobs need different recovery: "daily report" needs fire_once; "cache refresh" needs skip |

### Numbers to Remember

- **100M registered jobs**; **10M active** (recurring ≥ hourly)
- **10K job executions/sec** peak = 100K active worker slots (10K workers × 10 concurrent jobs each)
- **5-second** max scheduling latency (job fires within 5s of scheduled time)
- **30s** heartbeat interval; **2-min** timeout before marking in_progress job as timed_out
- **60-second** max leader re-election time (Redis lock TTL = 60s)
- **4 retry attempts** before permanent failure: 60s → 120s → 240s → alert on-call

### Interview Talking Points

1. **"How do you guarantee exactly-once execution?"**
   → Three layers: (1) Redis `SET job_lock:{id}:{time} NX EX 300` before enqueuing (only one scheduler enqueues); (2) unique `execution_id = {job_id}_{scheduled_time}` as idempotency key; (3) `UPDATE ... WHERE status='pending'` DB guard — only the first worker to claim it wins.

2. **"What if the scheduler crashes after acquiring the lock but before enqueuing?"**
   → Redis lock TTL (5 min) auto-expires. Scheduler restart finds job still pending (`last_fired_at < next_run_at`) and re-enqueues. Max delay = lock TTL (5 min). Acceptable since requirement is "within 5 seconds" steady-state.

3. **"What if a worker crashes mid-job?"**
   → Watchdog detects no heartbeat for 2 minutes → marks execution `timed_out` → re-enqueues with execution_id (idempotency). Next worker checks before executing: if already claimed/completed → skip.

4. **"How do you scale to 10K jobs/sec?"**
   → Single leader scheduler + Redis sorted set pre-loads 5-min window. 100 Kafka partitions, each consumed by a dedicated worker group. Workers auto-scale on Kafka consumer lag metric. DB handles status writes async (via Kafka if needed).

5. **"What happens to jobs during a scheduler outage?"**
   → Workers drain Kafka queue (jobs already enqueued still run). New jobs not fired until leader re-elected (<60s). On recovery: backfill query finds all missed jobs; fires per per-job `missed_policy`.

### API Design

```
Create job:
  POST /api/v1/jobs
    Body: { "name": "daily_report",
            "cron": "0 8 * * *",           // null for one-shot
            "scheduled_at": null,           // set for one-shot
            "payload": { "report_type": "sales" },
            "timeout_sec": 300,
            "retry_policy": { "max_retries": 3, "backoff": "exponential", "base_delay_sec": 60 },
            "missed_policy": "fire_once",   // fire_once | fire_all_missed | skip_missed | fire_latest
            "timezone": "America/New_York" }
    201: { "job_id": "j_xyz", "next_run_at": "2024-01-15T08:00:00-05:00" }

List jobs:
  GET /api/v1/jobs?status=active&limit=50&cursor=...
    200: { "jobs": [{...}], "next_cursor": "..." }

Get executions:
  GET /api/v1/jobs/{id}/executions?limit=20
    200: { "executions": [ { "execution_id": "j_xyz_2024-01-14T08:00:00Z",
           "status": "completed", "started_at": "...", "duration_ms": 2341,
           "result": { "rows_processed": 15000 } } ] }

Manual trigger:
  POST /api/v1/jobs/{id}/trigger
    202: { "execution_id": "j_xyz_manual_1705228800" }

Update:
  PATCH /api/v1/jobs/{id}
    Body: { "cron": "0 9 * * *" }
    200: { "next_run_at": "2024-01-15T09:00:00-05:00" }

Pause / Resume:
  POST /api/v1/jobs/{id}/pause
  POST /api/v1/jobs/{id}/resume
  204: OK

Cancel:
  DELETE /api/v1/jobs/{id}
  204: (soft delete; in-progress execution completes normally)

Worker status update (internal):
  PATCH /internal/v1/executions/{execution_id}
    Body: { "status": "completed", "result": {...} }
  204: OK
```

### Failure Scenarios

```
Scheduler Service DOWN
  → Workers: continue draining Kafka queue (jobs already enqueued still execute normally)
  → New jobs due: not fired until leader re-elected (<60s, Redis lock TTL)
  → On recovery: backfill query fires missed jobs per per-job missed_policy
  → Alert: if scheduler down > 5 min, page on-call

Worker Crashes Mid-Job
  → Heartbeat stops; watchdog marks execution 'timed_out' after 2 min
  → Re-enqueued with same execution_id; next worker checks DB before executing
  → If job is not idempotent: manual review needed; alert on-call on timed_out

Kafka DOWN
  → Workers drain current in-flight messages; then pause
  → Scheduler stops enqueuing (backpressure — Kafka produce fails)
  → Kafka RF=3 (multi-AZ); single AZ failure = no impact
  → Full outage: messages buffer in scheduler memory (bounded); alert ops

DB DOWN (PostgreSQL)
  → Workers cannot update execution status; heartbeats fail
  → Scheduler cannot poll for new jobs
  → PostgreSQL auto-failover in ~30s (Patroni); then normal operation resumes

Redis DOWN (Leader Lock + Hot Cache)
  → Leader election fails → all schedulers go standby
  → Fallback: single designated primary scheduler polls DB directly (no Redis hot path)
  → Hot cache rebuilt from DB query on Redis recovery
```

### Scaling Strategy

```
PHASE 1: 10K registered jobs, 100 executions/sec
  → Single scheduler instance, 10 worker pods, single PostgreSQL
  → Redis single instance for leader lock

PHASE 2: 10M active jobs, 10K executions/sec (target scale)
  → Single leader scheduler + 100 worker pods (auto-scale on Kafka consumer lag)
  → PostgreSQL: shard by job_class (data pipeline jobs on shard A, notification jobs on shard B)
  → Kafka: 100 partitions, consumer groups per job class (isolate slow job types from fast ones)
  → Redis sorted set: pre-load 5-min hot window (~50K out of 10M active jobs due in next 5 min)

PHASE 3: 1B registered jobs, 100K executions/sec
  → Scheduler sharded by job_class: each shard has its own leader + worker pool
  → DB partitioned by next_run_at month; cold partitions archived to S3
  → Sub-second precision jobs: dedicated Redis Lua scheduler (bypass DB polling entirely)
  → Priority queues: 3 Kafka topics (high/medium/low); workers drain high-priority first
```

### Flow Summary

```
SCHEDULE:
  Client → POST /jobs → DB: insert with next_run_at = cron_next(expression)
  → Every 60s: scheduler queries DB for jobs due in next 5 min → load to Redis ZADD
  → Every 1s: ZRANGEBYSCORE redis:next_jobs 0 {now_ms} → list of due jobs
  → For each: Redis SET job_lock:{id}:{time} NX EX 300 (acquire lock; skip if already locked)
  → Publish to Kafka: { job_id, execution_id, payload }
  → DB: update last_fired_at, next_run_at

EXECUTE:
  Worker: Kafka consume → check DB execution_id status (idempotency guard)
  → UPDATE job_executions SET status='in_progress' WHERE execution_id=? AND status='pending'
  → If rowsAffected=0: another worker won → skip
  → Execute job code; heartbeat every 30s
  → UPDATE job_executions SET status='completed', result=?
  → ACK Kafka offset

RECOVER (after scheduler outage):
  Restart → SELECT jobs WHERE next_run_at < NOW() AND last_fired_at < next_run_at AND status='active'
  → Fire each per missed_policy (fire_once / fire_all_missed / skip_missed / fire_latest)
```

---

## Deep Dives

### Job Storage and Scheduling

**Two-layer approach:**

```
Layer 1: PostgreSQL (source of truth for all jobs)
Layer 2: Redis Sorted Set (scheduler's hot-path queue for near-future jobs)

PostgreSQL stores everything:
  - Full job definition (name, payload, cron, retry policy)
  - All historical executions
  - Current status

Redis holds the "next 5 minutes" of pending jobs:
  Key: scheduler:pending
  Score: Unix timestamp of next_run_at
  Member: job_id
  
  ZADD scheduler:pending 1700000060 job_uuid_123
  
  Every second, scheduler runs:
    jobs_due = ZRANGEBYSCORE scheduler:pending 0 {now_unix_ms}
    for each job_id in jobs_due:
        enqueue to Kafka
        ZREM scheduler:pending job_id
        UPDATE jobs SET status='QUEUED', queued_at=NOW() WHERE id=job_id
```

**Why Redis Sorted Set + PostgreSQL, not just PostgreSQL?**

`SELECT * FROM jobs WHERE next_run_at <= NOW() AND status = 'PENDING'` works but under load creates lock contention and slow scans. Redis ZRANGEBYSCORE is in-memory and O(log N + M) for M results — microsecond range query over millions of pending jobs.

### Exactly-Once Execution — The Hard Problem

In a distributed system, achieving true exactly-once is impossible without consensus. Practical solution: **at-least-once delivery + idempotent job handlers**.

```
Problem: scheduler fires job → Kafka delivers to Worker A → A crashes after starting but before marking complete
         → Kafka redelivers to Worker B → job runs twice

Solution: distributed lock before execution

def execute_job(job_id):
    lock_key = f'job:lock:{job_id}:{execution_id}'
    
    # Try to acquire execution lock (10-minute TTL)
    acquired = redis.set(lock_key, 'worker_B', nx=True, ex=600)
    if not acquired:
        logger.info(f"Job {job_id} already being executed, skipping")
        return  # Another worker has this job
    
    try:
        # Mark as RUNNING in DB
        db.update_job_status(job_id, execution_id, 'RUNNING', 
                             started_at=datetime.now())
        
        # Execute the actual work
        result = run_job_handler(job_id)
        
        # Mark as SUCCEEDED
        db.update_job_status(job_id, execution_id, 'SUCCEEDED',
                             completed_at=datetime.now(), result=result)
        
        # Schedule next run if recurring
        if job.cron:
            next_run = compute_next_cron(job.cron)
            db.set_next_run(job_id, next_run)
            redis.zadd('scheduler:pending', {job_id: next_run.timestamp()})
    
    except Exception as e:
        db.update_job_status(job_id, execution_id, 'FAILED', error=str(e))
        maybe_retry(job_id, execution_id, e)
    finally:
        redis.delete(lock_key)
```

**Idempotent job requirement:** Even with locking, rare edge cases (Redis split-brain, network partition) can cause two workers to both hold the lock briefly. The ultimate defense is writing job handlers to be idempotent: `send_invoice(order_id)` checks if invoice already sent before sending again.

### Retry Logic

```java
static final int[] RETRY_DELAYS = {30, 300, 3600, 86400}; // 30s, 5min, 1hr, 1day

void maybeRetry(String jobId, String executionId, Exception error) {
    Job job = db.getJob(jobId);
    int attemptsSoFar = db.getAttemptCount(jobId);
    int maxAttempts = job.getRetryPolicy().getMaxAttempts();

    if (attemptsSoFar >= maxAttempts) {
        db.updateJobStatus(jobId, executionId, "DEAD_LETTERED");
        notifyOps(jobId, "Job failed " + maxAttempts + " times: " + error.getMessage());
        return;
    }

    int delay = RETRY_DELAYS[Math.min(attemptsSoFar, RETRY_DELAYS.length - 1)];
    Instant nextRetry = Instant.now().plusSeconds(delay);

    String newExecutionId = createExecution(jobId, attemptsSoFar + 1);
    db.scheduleRetry(jobId, newExecutionId, nextRetry);
    jedis.zadd("scheduler:pending", nextRetry.toEpochMilli(), jobId);
}
```


The hardest constraint: each job must fire exactly once per scheduled interval. With multiple scheduler nodes and unreliable workers, this requires three layers of protection:

**Layer 1: Distributed lock (prevents double scheduling)**
```
Scheduler polls DB for jobs due in the next minute:
  SELECT * FROM jobs WHERE next_run_at <= NOW() + 60s AND status = 'pending'

Before enqueuing, acquire a Redis lock:
  SET job_lock:{job_id}:{scheduled_time} scheduler_1 NX EX 300
  // NX = only if not exists; EX 300 = 5-minute TTL
  // If another scheduler already acquired the lock → skip this job

Only one scheduler enqueues the job → only one message in the queue
```

**Layer 2: Idempotency key on queue message**
```
Message payload:
{
  "job_id": "abc123",
  "execution_id": "abc123_2024-01-15T10:00:00Z",  // unique per firing
  "payload": {...}
}

Worker checks before executing:
  SELECT status FROM job_executions WHERE execution_id = ?
  If status = 'completed' → skip (already ran; duplicate delivery from queue)
  Else → mark 'in_progress', execute, mark 'completed'
```

**Layer 3: DB idempotency on status transition**
```sql
-- Atomic: only mark in_progress if currently pending
UPDATE job_executions
SET status = 'in_progress', started_at = NOW(), worker_id = ?
WHERE execution_id = ?
  AND status = 'pending'   -- guard: won't run if another worker already claimed it

-- If rowsAffected == 0 → another worker won the race → this worker skips
```

---

### Data Model

```sql
jobs
  id              UUID PK
  name            VARCHAR
  cron_expression VARCHAR          -- NULL for one-shot jobs (e.g., "0 * * * *")
  scheduled_at    TIMESTAMP        -- for one-shot: when to fire
  next_run_at     TIMESTAMP        -- computed from cron_expression
  last_fired_at   TIMESTAMP
  payload         JSONB            -- args passed to the worker
  status          ENUM(active, paused, deleted)
  retry_policy    JSONB            -- {max_retries: 3, backoff: "exponential", base_delay_sec: 60}
  timeout_sec     INT              -- if worker doesn't report in X sec → failed
  created_at      TIMESTAMP

job_executions
  execution_id    VARCHAR PK       -- "{job_id}_{scheduled_time}" — unique per firing
  job_id          UUID FK
  status          ENUM(pending, in_progress, completed, failed, timed_out)
  scheduled_at    TIMESTAMP        -- when this execution was supposed to fire
  started_at      TIMESTAMP
  completed_at    TIMESTAMP
  worker_id       VARCHAR
  retry_count     INT DEFAULT 0
  error_message   TEXT
  result          JSONB

-- Index critical for scheduler poll
CREATE INDEX idx_jobs_next_run ON jobs(next_run_at) WHERE status = 'active';
```

**Next run computation:**
```
After a recurring job fires:
  next_run_at = cron_next(cron_expression, last_fired_at)
  -- e.g., cron "0 * * * *" fired at 10:00 → next = 11:00

After a one-shot job fires:
  status = 'deleted' (or 'completed' if we keep history)
```

---

### Scheduler Service — Leader Election

Multiple scheduler nodes run to avoid SPOF, but we need exactly one to be the "active" scheduler polling the DB at any given time.

**Leader election with Redis (Redlock-like):**
```
Each scheduler node tries every 30 seconds:
  SET scheduler_leader {node_id} NX EX 60
  // "I am the leader for 60 seconds"

If acquired:
  - Poll DB for due jobs (every 1 second)
  - Enqueue each due job
  - Extend lock TTL before expiry: EXPIRE scheduler_leader 60

If not acquired:
  - Standby mode: poll for leader lock every 10 seconds
  - If leader dies (lock expires without renewal): any standby can claim it

Result:
  - Leader processes jobs normally
  - If leader dies: new leader elected within 60 seconds max
  - 60-second max delay is acceptable (requirement: within 5 seconds means 5-sec polling)
```

**Alternative: Use a proper consensus tool**
- ZooKeeper: `create /scheduler/leader {node_id}` as an ephemeral node — auto-released on disconnect
- etcd: leader election primitive built-in (`/scheduler/leader`, TTL leases)

---

### Handling Missed Jobs (Scheduler Was Down)

If the scheduler was down from 10:00 to 10:45, there are jobs that should have fired but didn't.

**On scheduler restart, run the backfill check:**
```sql
SELECT * FROM jobs
WHERE next_run_at < NOW()
  AND last_fired_at < next_run_at   -- never fired for this interval
  AND status = 'active'
```

**Per-job backfill policy (configurable):**

| Policy | Behavior | Use Case |
|---|---|---|
| `fire_once` | Fire immediately (backfill with single execution) | "Send daily report" — one is fine |
| `fire_all_missed` | Fire once per missed interval in order | "Process every hour's data" |
| `skip_missed` | Skip all missed firings, resume normal schedule | "Cache refresh" — stale anyway |
| `fire_latest` | Fire only the most recent missed time | "Health check" — latest is relevant |

```java
// On restart
for (Job job : getMissedJobs()) {
    switch (job.getMissedPolicy()) {
        case FIRE_ONCE:
            enqueue(job, job.next_run_at);
            break;
        case FIRE_ALL_MISSED:
            for (Instant missed : getMissedIntervals(job)) {
                enqueue(job, missed);
            }
            break;
        case SKIP_MISSED:
            updateNextRunAt(job);  // just advance schedule
            break;
        case FIRE_LATEST:
            Instant latest = getMissedIntervals(job).last();
            enqueue(job, latest);
            break;
    }
}
```

---

### Worker Heartbeat and Timeout

Workers execute potentially long-running jobs. If a worker dies mid-job, the execution must be recovered.

```
Worker starts job:
  UPDATE job_executions SET status='in_progress', worker_id='worker-7' WHERE execution_id=?

Worker sends heartbeat every 30 seconds:
  UPDATE job_executions SET last_heartbeat=NOW() WHERE execution_id=?

Watchdog (scheduler):
  SELECT * FROM job_executions
  WHERE status = 'in_progress'
    AND last_heartbeat < NOW() - INTERVAL '2 minutes'
  → Mark as 'timed_out', re-enqueue for retry (if retry_count < max_retries)

Worker completes:
  UPDATE job_executions SET status='completed', completed_at=NOW(), result=? WHERE execution_id=?
```

**Retry with exponential backoff:**
```
retry_count=0: retry after 60s
retry_count=1: retry after 120s
retry_count=2: retry after 240s
retry_count=3: mark as 'failed' permanently; alert via PagerDuty/Slack
```

---

### Polling Optimization at Scale

Naive: `SELECT * FROM jobs WHERE next_run_at <= NOW()` — full table scan every second.

**Optimizations:**
1. **Partial index:** `CREATE INDEX idx_active_jobs ON jobs(next_run_at) WHERE status = 'active'` — only indexes rows that matter.
2. **Scheduler window:** instead of `<= NOW()`, query `<= NOW() + 60s` — batch jobs due in the next minute into the queue now. Reduces polling frequency from 1/sec to 1/min.
3. **Sharding by time bucket:** partition the jobs table by `next_run_at` date — only today's partition is queried.
4. **Redis time-sorted set for hot jobs:** jobs due in the next 5 minutes loaded into `ZRANGEBYSCORE next_jobs 0 {now+5min_ts}` — in-memory, O(log N) range query.

```
Scheduler flow with Redis pre-load:
  Every minute: SELECT jobs due in next 5 minutes → ZADD next_jobs {ts} {job_id}
  Every second: ZRANGEBYSCORE next_jobs 0 {now_ms} → jobs ready to fire now
  Enqueue → ZREM from Redis
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Exactly-once mechanism | Redis lock + DB idempotency guard | Fencing tokens (monotonic) | Redis lock is simpler; DB guard handles lock expiry race conditions |
| Leader election | Redis SET NX | ZooKeeper | Redis is simpler operationally; ZooKeeper has stronger consistency guarantees |
| Queue | Kafka | SQS FIFO | Kafka: replayable, partitioned by job type; SQS FIFO: simpler but less flexible |
| Backfill policy | Per-job configurable | Global skip-missed | Different jobs need different recovery semantics |
| Polling approach | Redis hot cache + DB cold scan | Pure DB polling | Redis absorbs the high-frequency hot path; DB is ground truth |
| Heartbeat interval | 30s / 2min timeout | 5s / 15s timeout | 5s heartbeat = 5x more DB writes; 30s is enough for most jobs |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the target scale — thousands of jobs/day (simple cron) or millions/day (distributed)?
2. Is exactly-once a hard requirement, or is at-least-once with idempotent jobs acceptable?
3. What's the acceptable firing delay? (5 seconds? 1 minute?)
4. Do we need job dependencies (B runs after A)? DAG support?
5. What happens to jobs during a scheduler outage — should they backfill or skip?
6. What's the maximum job duration? Do we need timeout/heartbeat?

### Expect from the interviewer (they will probe these)

1. **"How do you guarantee exactly-once?"** → Three layers: (1) Redis distributed lock before enqueuing (only one scheduler enqueues); (2) unique execution_id as idempotency key (queue dedup); (3) `UPDATE ... WHERE status='pending'` DB guard (workers race-condition safe).
2. **"What if the scheduler crashes after acquiring the lock but before enqueuing?"** → Redis lock TTL (5 min) auto-expires. When scheduler restarts (or new leader elected), it will find the job still pending (`last_fired_at < next_run_at`) and enqueue it. Max delay = lock TTL.
3. **"What if a worker crashes mid-job?"** → Heartbeat watchdog detects no heartbeat for 2 minutes → marks execution `timed_out` → re-enqueues for retry. Worker re-checks execution_id on restart; if already marked completed by another worker, skips.
4. **"How do you handle cron schedule computation?"** → Use a cron library to compute `next_run_at` from the cron expression after each firing. Store `next_run_at` in DB — scheduler just queries `WHERE next_run_at <= NOW()`.
5. **"How do you scale the scheduler to handle 10K jobs/sec?"** → Single scheduler leader + pre-load upcoming jobs into Redis sorted set; horizontal worker pool consuming from Kafka partitioned by job type; DB handles status writes (async, via queue if needed).
6. **"What if the DB goes down?"** → Jobs already in Kafka queue continue executing; scheduler pauses. On DB recovery: workers report results; scheduler resumes polling. Kafka retains messages for configurable retention period.
7. **"How would you implement job dependencies?"** → DAG stored in `job_dependencies(parent_id, child_id)`; on job completion, check if all parents of child are done → if yes, schedule child by updating its `next_run_at = NOW()`.

### Design variants (follow-up directions)

- **"What if jobs need to run at sub-second precision?"** → Redis sorted set with millisecond timestamps; Lua script for atomic dequeue; dedicated scheduler per job class.
- **"How would you add priority queues?"** → Multiple Kafka topics by priority (high/medium/low); workers consume high-priority topic first; backpressure prevents low-priority from starving.
- **"What if you need 100M registered jobs?"** → Partition `jobs` table by `next_run_at` month; only current-month partition is hot; archive completed jobs to cold storage.
- **"How would you add observability?"** → Emit Kafka events on status transitions; Grafana dashboard: p50/p95 scheduling delay, job failure rate by type, worker queue depth; PagerDuty alert on failure rate spike.

