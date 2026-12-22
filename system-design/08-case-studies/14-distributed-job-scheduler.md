# Distributed Job Scheduler

> **Interview Prompt:** "Design a distributed job scheduler that runs tasks at specified times across a fleet of workers."

---

## Requirements

### Functional Requirements
- Schedule jobs to run at a specific time (`run_at = 2024-01-01T09:00:00Z`)
- Schedule recurring jobs (`cron = "0 9 * * *"` → every day at 9 AM)
- Each job executes exactly once (at-most-once or exactly-once semantics)
- Track execution status: pending → running → succeeded / failed
- Retry on failure with configurable attempts and backoff
- Cancel or pause scheduled jobs
- Support millions of jobs with sub-second scheduling precision

### Non-Functional Requirements
- **Scale:** 1M scheduled jobs; 10K jobs firing per minute at peak
- **Precision:** jobs should fire within 1 second of scheduled time
- **Availability:** 99.99% — a failed scheduler means missed jobs (financial reports, billing runs, SLA notifications)
- **Exactly-once execution:** in a distributed system this is hard; at-least-once + idempotent job logic is the realistic model

---

## Scale Estimation

| Metric | Value |
|---|---|
| Total scheduled jobs | 1M |
| Jobs firing per second (peak) | ~167 (10K/min) |
| Job payload size | avg 1 KB |
| Scheduler DB size | 1M × 1 KB = 1 GB |
| Worker fleet | 10K jobs/min / 100 jobs/worker/min = 100 workers |

---

## High-Level Architecture

```mermaid
flowchart TD
    CL["<b>Client API</b><br/><small>REST: POST /jobs with cron expr + payload + retry policy<br/>Returns job_id; GET /jobs/{id}/runs for execution history<br/>API key auth; validates cron expression server-side</small>"]
    JSS["<b>Job Submission Service</b><br/><small>Validates + persists job definition to PostgreSQL<br/>Computes next_run_at from cron expression<br/>ZADD scheduler:pending next_run_at job_id in Redis<br/>Idempotent: same job_name + schedule = no duplicate</small>"]
    JDB[("<b>Jobs DB (PostgreSQL)</b><br/><small>Source of truth: jobs, executions, retry_log tables<br/>~1M active jobs; 10M execution rows/month<br/>Tracks: status, retries_left, last_run_at, next_run_at<br/>Never delete: soft-delete for audit history</small>")]
    RD[("<b>Redis Sorted Set</b><br/><small>Key: scheduler:pending; score = next_run_at (epoch ms)<br/>Only holds next 5 minutes of due jobs (hot window)<br/>ZRANGEBYSCORE 0 now → returns due batch each poll<br/>Faster than querying PostgreSQL every second</small>")]
    SCH["<b>Scheduler (Leader Daemon)</b><br/><small>Leader-elected via Redis SETNX + heartbeat every 5s<br/>Polls Redis every 1s: ZRANGEBYSCORE 0 (now + 1s)<br/>Publishes due jobs to Kafka; updates JDB with RUNNING status<br/>Failover &lt;10s if leader crashes (next node acquires lock)</small>"]
    KF["<b>Kafka</b><br/><small>Topic: job-executions (partitioned by job_type)<br/>Decouples scheduler from worker execution timing<br/>Retains unprocessed jobs during worker outage<br/>At-least-once delivery + worker idempotency key per run_id</small>"]
    WP["<b>Worker Pool</b><br/><small>Stateless Kafka consumers (auto-scaling via HPA)<br/>Runs job in isolated process/container with timeout<br/>Reports: SUCCESS, FAILED, TIMED_OUT to Status Service<br/>Default timeout = 30s; job-specific override allowed</small>"]
    SS["<b>Status Service</b><br/><small>Updates execution row: status, duration, error_message<br/>Retry logic: exponential backoff (delay = 2^n × base_delay)<br/>Requeues failed jobs via Kafka if retries_remaining &gt; 0<br/>Triggers alert if failure_rate &gt; threshold in rolling window</small>"]
    AL["<b>Alerting</b><br/><small>PagerDuty / Slack on failure_rate &gt; threshold<br/>Dead-letter queue for jobs exceeding max retries<br/>Metrics: success_rate, p99_duration per job_type<br/>SLA monitoring: alert if job hasn't run within expected window</small>"]
    ADM["<b>Admin UI</b><br/><small>View / trigger / cancel / pause any job manually<br/>Browse execution history + worker logs<br/>Force-retry from dead-letter queue<br/>Manual override of next_run_at for one-time reschedule</small>"]

    CL --> JSS
    JSS --> JDB
    JSS --> RD
    RD --> SCH
    SCH --> KF
    SCH --> JDB
    KF --> WP
    WP --> SS
    SS --> JDB
    SS --> KF
    SS --> AL
    ADM --> JDB

    style CL fill:#3498db,color:#fff
    style JSS fill:#8e44ad,color:#fff
    style JDB fill:#27ae60,color:#fff
    style RD fill:#f39c12,color:#fff
    style SCH fill:#8e44ad,color:#fff
    style KF fill:#e74c3c,color:#fff
    style WP fill:#8e44ad,color:#fff
    style SS fill:#8e44ad,color:#fff
    style AL fill:#e74c3c,color:#fff
    style ADM fill:#3498db,color:#fff
```

---

## Deep Dives

### 1. Job Storage and Scheduling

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

---

### 2. Exactly-Once Execution — The Hard Problem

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

---

### 3. Scheduler Leader Election

Only one scheduler instance should fire jobs at any time (dual-firing = double execution risk).

```java
void schedulerLoop() throws Exception {
    while (true) {
        String acquired = jedis.set("scheduler:leader",
            InetAddress.getLocalHost().getHostName(),
            SetParams.setParams().nx().ex(10));

        if (acquired != null) {
            fireDueJobs();
            jedis.expire("scheduler:leader", 10);
        } else {
            String currentLeader = jedis.get("scheduler:leader");
            log.debug("Standby, leader is {}", currentLeader);
        }

        Thread.sleep(1000);
    }
}
```

**Leader failure:** If leader crashes, `scheduler:leader` key expires in 10 seconds. Next standby instance acquires the lock and takes over. At most 10 seconds of missed scheduling — acceptable for most use cases.

**Alternative: ZooKeeper / etcd leader election.** More robust, handles network partitions correctly. Overkill for most schedulers; Redis-based is simpler and works for 99% of cases.

---

### 4. Retry Logic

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

---

### 5. Handling Missed Jobs (Scheduler Downtime)

If the scheduler was down for 30 minutes (maintenance, crash, deployment):

```java
void onSchedulerStartup() {
    Instant oneHourAgo = Instant.now().minusSeconds(3600);

    List<Job> missedJobs = db.query(
        "SELECT * FROM jobs WHERE next_run_at < NOW() " +
        "AND status = 'PENDING' AND next_run_at > ?", oneHourAgo);

    for (Job job : missedJobs) {
        switch (job.getMissedExecutionPolicy()) {
            case "FIRE_IMMEDIATELY" -> enqueueJob(job);
            case "SKIP" -> {
                db.updateStatus(job.getId(), "MISSED");
                if (job.getCron() != null) {
                    db.setNextRun(job.getId(), computeNextCron(job.getCron()));
                }
            }
            case "FIRE_ALL_MISSED" -> {
                List<Instant> missedTimes = computeMissedCronTimes(
                    job.getCron(), job.getLastRunAt(), Instant.now());
                for (Instant t : missedTimes) {
                    enqueueJobForTime(job, t);
                }
            }
        }
    }
}
```

---

## Data Model

```sql
jobs:
  id              UUID PRIMARY KEY
  name            VARCHAR(255)
  handler_type    VARCHAR(100)  -- e.g., 'SendInvoice', 'GenerateReport'
  payload         JSONB         -- input data for handler
  cron            VARCHAR(100)  -- NULL for one-shot jobs
  next_run_at     TIMESTAMPTZ
  status          ENUM('pending', 'queued', 'running', 'succeeded', 'failed', 'cancelled', 'dead_lettered')
  retry_policy    JSONB         -- { max_attempts: 3, backoff: 'exponential' }
  missed_policy   ENUM('skip', 'fire_immediately', 'fire_all_missed')
  owner_service   VARCHAR(100)
  created_at      TIMESTAMPTZ
  updated_at      TIMESTAMPTZ
  
  INDEX: (next_run_at) WHERE status = 'PENDING'  -- scheduler's main query
  INDEX: (owner_service, status)                 -- for per-service monitoring

job_executions:
  id              UUID PRIMARY KEY
  job_id          UUID REFERENCES jobs(id)
  attempt_number  INTEGER
  status          ENUM('running', 'succeeded', 'failed')
  started_at      TIMESTAMPTZ
  completed_at    TIMESTAMPTZ
  result          JSONB
  error           TEXT
  worker_id       VARCHAR(100)
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Scheduler storage | Redis sorted set + PostgreSQL | PostgreSQL only | Redis: in-memory ZRANGEBYSCORE; PostgreSQL-only: simpler but slower under load |
| Exactly-once | Distributed lock + idempotent handlers | True exactly-once (Kafka transactions) | Lock: simpler, 99.9% effective; Kafka transactions: complex, still needs idempotency |
| Leader election | Redis TTL + SETNX | ZooKeeper / etcd | Redis: simple; ZooKeeper: stronger consistency but more ops |
| Worker dispatch | Kafka consumer group | Direct RPC | Kafka: durable, retryable, decoupled; direct RPC: faster but no durability |
| Cron parsing | Standard cron expression | Custom DSL | Standard cron: familiar to ops; most libraries parse it (Quartz, cron-parser) |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. At-most-once, at-least-once, or exactly-once semantics required?
2. What's the scheduling precision needed — second, minute, or coarser?
3. How long can jobs run? Short tasks (seconds) or long-running jobs (hours)?
4. Do jobs have dependencies (job A must complete before job B starts)?
5. What failure handling — retry, skip, alert?
6. Multi-tenant (different services scheduling their own jobs) or single-tenant?

### Expect from the interviewer (they will probe these)

1. **"How do you fire jobs at the right time?"** → Redis sorted set scored by next_run_at; scheduler polls every second with ZRANGEBYSCORE; fires all due jobs into Kafka
2. **"How do you prevent double execution?"** → Redis distributed lock per (job_id, execution_id); first worker wins; second sees lock and skips; idempotent job handlers as final safety net
3. **"What if the scheduler crashes?"** → Leader election: standby takes over when TTL expires (< 10 sec gap); on startup: scan DB for missed jobs; apply missed execution policy
4. **"How do you handle cron job next-run calculation?"** → After execution completes, compute `next_run_at` from cron expression + current time; update DB and re-add to Redis sorted set
5. **"Why Redis sorted set instead of a message queue with delays?"** → Some queues (SQS) have max delay limits; Redis sorted set: arbitrary future times, easy to query what's due, O(log N) range query
6. **"How do you scale to 10K jobs/sec?"** → Multiple Kafka partitions → multiple worker consumer groups; each partition handled by one consumer; horizontal scale by adding workers
7. **"What if a job runs for hours and the lock expires?"** → Extend lock TTL via heartbeat: worker sends EXPIRE every 5 minutes while running; lock TTL = 10 minutes (longer than heartbeat interval)
8. **"How do you handle time zones for cron jobs?"** → Store cron expression + timezone in job definition; compute next_run_at in that timezone; convert to UTC for storage and comparison
9. **"What if the job queue backs up (workers can't keep up)?"** → Autoscale workers based on Kafka consumer lag metric; prioritize high-priority jobs; alert when lag exceeds threshold
10. **"How do you implement job dependencies?"** → DAG (directed acyclic graph) of jobs; on job completion, check if any dependent jobs can now be unblocked; enqueue them; use Postgres with `parent_job_id` FK

### Design variants

- **"Make it exactly-once with no business logic requirement"** → Kafka transactions + idempotent producer; each job execution wrapped in a transaction that atomically publishes result + marks complete; true exactly-once at the message level
- **"Scale to 1M job firings per second"** → Partition scheduler by job hash; each partition has its own scheduler; Redis cluster shard by partition; 1000 schedulers × 1K jobs/sec = 1M/sec
- **"Add job dependencies (workflow/DAG)"** → Store job graph in DB; on job complete, trigger dependency check; enqueue dependent jobs whose all parents are complete; this is essentially Apache Airflow's model

