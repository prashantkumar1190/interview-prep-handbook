---
id: sd-case-studies-notification-system
title: Notification System
slug: /system-design/case-studies/notification-system
track: system-design
prerequisites: []
minutes: 14
tags: []
---

# Notification System

> **Interview Prompt:** "Design a notification system that sends push notifications, SMS, and emails at scale."

---

## Requirements

### Functional Requirements
- Send notifications via three channels: push (iOS/Android), SMS, email
- Support real-time and scheduled notifications
- Support notification templates (dynamic content injection)
- Track delivery status: sent → delivered → opened
- Allow user preferences: opt-out per channel, quiet hours, notification frequency caps
- Retry on failure; deduplication to prevent double-send

### Non-Functional Requirements
- **Scale:** 10M notifications/day (mix of push, SMS, email); 10x peak during flash sales
- **Latency:** real-time notifications < 1 second end-to-end for critical alerts
- **Reliability:** at-least-once delivery; dedup at consumer prevents double-send
- **Availability:** 99.9%; a failed notification is bad UX but not data loss
- **Throughput:** burst of 1M notifications/minute during peak events

---

## Scale Estimation

| Channel | Volume/Day | Throughput |
|---|---|---|
| Push (iOS/Android) | 7M | ~80/sec avg, ~12K/sec peak |
| Email | 2M | ~23/sec avg, ~3.5K/sec peak |
| SMS | 1M | ~11/sec avg, ~1.7K/sec peak |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    UA(["<b>User Action</b><br/><small>e.g. order placed, payment failed<br/>Triggers real-time notification<br/>Publishes event to Event Service</small>"]) --> ES["<b>Event Service</b><br/><small>Receives system events<br/>Validates + normalizes payload<br/>Forwards to API Gateway</small>"]
    MC(["<b>Marketing Campaign</b><br/><small>Bulk sends to segmented user lists<br/>Fan-out in batches of 10K users<br/>Rate-throttled to match provider limits</small>"]) --> CS2["<b>Campaign Service</b><br/><small>Manages campaign scheduling<br/>User segment queries<br/>Paginated fan-out to avoid queue flood</small>"]
    SJ(["<b>Scheduled Job</b><br/><small>Cron-triggered notifications<br/>e.g. weekly digest, payment reminders<br/>Enqueued at scheduled_at time</small>"]) --> SS["<b>Scheduler Service</b><br/><small>Stores future notifications in DB<br/>Cron polls for due notifications<br/>Publishes to API Gateway at due_at</small>"]
    ES --> AG["<b>API Gateway</b><br/><small>TLS · JWT auth · rate limiting<br/>Validates notification payload<br/>Routes all sources to Notification Service</small>"]
    CS2 --> AG
    SS --> AG
    AG --> NS["<b>Notification Service</b><br/><small>1. Validate: check user prefs + quiet hours<br/>2. Enrich: inject template variables<br/>3. Fan-out: publish to per-channel Kafka topics<br/>Idempotency key: {notification_id}:{channel}</small>"]
    NS --> KF[["<b>Kafka · 3 topics</b><br/><small>Topics: push / sms / email<br/>7-day retention per topic<br/>Each channel scales independently<br/>At-least-once delivery guarantee</small>"]]
    KF --> PQ[["<b>Push Queue</b><br/><small>Kafka topic: notifications.push<br/>~7M messages/day (dominant channel)<br/>Workers auto-scale on consumer lag</small>"]]
    KF --> SQ[["<b>SMS Queue</b><br/><small>Kafka topic: notifications.sms<br/>~1M messages/day<br/>Higher cost → rate-throttled</small>"]]
    KF --> EQ[["<b>Email Queue</b><br/><small>Kafka topic: notifications.email<br/>~2M messages/day<br/>Slowest channel · batched sends</small>"]]
    PQ --> PW["<b>Push Worker</b><br/><small>Sends to APNs (iOS) or FCM (Android)<br/>410 response = uninstall → delete device token<br/>Retry: immediate → 30s → 5min → 1h → DLQ<br/>Idempotency check before each send</small>"]
    SQ --> SW["<b>SMS Worker</b><br/><small>Sends via Twilio API<br/>Provider abstraction: swap Twilio → Vonage<br/>Rate limit: respect Twilio quota/sec<br/>Retry with backoff on 429/5xx</small>"]
    EQ --> EW["<b>Email Worker</b><br/><small>Sends via SendGrid or AWS SES<br/>Template rendering + variable injection<br/>Tracks open/click via tracking pixel<br/>Bounce handling → unsubscribe</small>"]
    PW --> DB[("<b>Delivery Tracking DB</b><br/><small>Stores: sent → delivered → opened<br/>Idempotency keys (7-day TTL)<br/>UNIQUE constraint prevents double-send<br/>Source for analytics dashboard</small>")]
    SW --> DB
    EW --> DB
    DB --> AN["<b>Analytics & Monitoring</b><br/><small>Delivery rate / open rate / bounce rate<br/>Alert on DLQ growth (failed sends)<br/>Per-channel throughput dashboards<br/>User opt-out compliance tracking</small>"]
    style UA fill:#dbeafe,stroke:#3b82f6
    style MC fill:#dbeafe,stroke:#3b82f6
    style SJ fill:#dbeafe,stroke:#3b82f6
    style AG fill:#e0e7ff,stroke:#6366f1
    style NS fill:#f3e8ff,stroke:#9333ea
    style KF fill:#fee2e2,stroke:#ef4444
    style PQ fill:#fee2e2,stroke:#ef4444
    style SQ fill:#fee2e2,stroke:#ef4444
    style EQ fill:#fee2e2,stroke:#ef4444
    style PW fill:#f3e8ff,stroke:#9333ea
    style SW fill:#f3e8ff,stroke:#9333ea
    style EW fill:#f3e8ff,stroke:#9333ea
    style DB fill:#dcfce7,stroke:#22c55e
    style AN fill:#dcfce7,stroke:#22c55e
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Queue per channel | Kafka topic per channel (push/SMS/email) | Single queue with channel filter | Separate: different scale/retry/throughput per channel; email 10× slower than push |
| Delivery guarantee | At-least-once + idempotency key dedup | At-most-once (fire and forget) | Better to deliver twice (idempotency catches it) than to lose a notification |
| Idempotency storage | DB row with UNIQUE constraint (7-day TTL) | Redis SETNX | DB is durable — survives Redis restarts; Redis is faster but volatile |
| Retry mechanism | Kafka DLQ with exponential backoff | Cron-based retry table | Kafka native DLQ integrates with existing pipeline; no extra polling service needed |
| Provider abstraction | Channel Worker → Provider interface (swap providers) | Direct provider calls | Can swap Twilio → Vonage, SendGrid → SES without changing worker logic |

### Numbers to Remember

- **10M notifications/day** baseline; **10× peak** = 100M during flash sales
- **1M/min burst** = ~16,667/sec at absolute peak
- **4 retry attempts** before DLQ: immediate → 30s → 5min → 1h
- **7-day** idempotency key TTL (re-sending the same event after 7 days is treated as new)
- **410 Gone** = APNs/FCM signal for uninstalled app — delete device token immediately
- Push: **7M/day**, Email: **2M/day**, SMS: **1M/day** (push is the dominant channel by volume)

### Interview Talking Points

1. **"How do you prevent double-sending?"**
   → Idempotency key = `{notification_id}:{channel}`. Worker checks DB before sending; inserts with UNIQUE constraint after. Kafka retry (at-least-once) → DB check catches duplicate → skip. Worker is fully idempotent.

2. **"What happens when APNs is down?"**
   → Kafka consumer retries with backoff (30s → 5min → 1h). After 4 failures: DLQ; alert on-call. Messages retained in Kafka (7-day TTL). Other channels (email, SMS) unaffected — separate Kafka topics.

3. **"How do you handle 1M notifications in 1 minute?"**
   → Kafka absorbs the burst. Auto-scale workers on consumer lag metric (lag > 10K → add instances). Rate limit per external provider API — APNs, Twilio, SendGrid each have quota limits that workers must respect.

4. **"How do you respect user quiet hours across timezones?"**
   → User preferences store timezone. `shouldSend()` converts `now` to user local time, checks quiet window (22:00–08:00). Critical priority (security alerts, failed payments) bypasses this check.

5. **"How do you send to 50M users in a campaign?"**
   → Don't publish 50M Kafka messages at once — saturates the queue. Publish one campaign event; Fan-out Workers paginate user IDs in batches (10K), publishing notification events progressively. Rate throttle matches provider limits.

### API Design

```
POST /api/v1/notifications
  Body: { "user_id": "u_abc", "template_id": "order_shipped",
          "context": { "order_id": "ORD-123", "carrier": "FedEx" },
          "priority": "HIGH",   // LOW | NORMAL | HIGH | CRITICAL
          "channels": ["push", "email"] }
  202: { "notification_id": "n_xyz", "status": "queued" }

GET /api/v1/notifications/{id}/status
  200: { "notification_id": "n_xyz",
         "push": "delivered", "email": "sent",
         "push_delivered_at": "2024-01-14T10:00:05Z",
         "email_opened_at": null }

POST /api/v1/notifications/batch
  Body: { "user_ids": ["u_a", "u_b", "u_c"], "template_id": "...", "context": {...} }
  202: { "batch_id": "b_xyz", "queued": 3 }

PUT /api/v1/users/{id}/notification-preferences
  Body: { "push_enabled": true, "email_enabled": true, "sms_enabled": false,
          "quiet_start_hour": 22, "quiet_end_hour": 8,
          "timezone": "America/New_York", "frequency_cap_per_day": 10 }
  200: OK

DELETE /api/v1/users/{id}/push-tokens/{token}
  204: (called by worker on 410 Gone from APNs/FCM — uninstalled app)

POST /api/v1/campaigns
  Body: { "template_id": "...", "segment": "all_active_users",
          "send_at": "2024-01-15T10:00:00Z", "timezone": "America/New_York" }
  201: { "campaign_id": "c_xyz", "estimated_recipients": 10000000 }
```

### Failure Scenarios

```
Push Provider DOWN (APNs / FCM)
  → Kafka consumer retries with exponential backoff (immediate → 30s → 5min → 1h)
  → After 4 failures: DLQ; alert on-call
  → Other channels unaffected (separate Kafka topics — email/SMS continue)
  → Messages retained in Kafka (7-day TTL); replay automatically when provider recovers

Kafka Cluster DOWN
  → Notification Service cannot fan-out new notifications
  → Workers drain current in-flight messages; then pause
  → Kafka RF=3 (multi-AZ); single AZ failure = no downtime
  → Full outage: messages buffer at API level; alert ops

Notification Service Instance DOWN
  → LB routes to other instances (stateless); zero user impact
  → Kafka consumer group rebalances; other workers pick up partitions in <30s

SendGrid DOWN (email provider)
  → Circuit breaker trips (failure rate > 50%)
  → Auto-failover to SES (AWS Simple Email Service)
  → Provider abstraction layer handles routing transparently
  → Ops alert: notify team of provider switch; monitor SES cost

User Preferences DB DOWN
  → Fail-open: allow sending on all channels (avoid silently dropping notifications)
  → Log the miss: "sent without preference check"
  → Recover: re-process via DLQ with preference check when DB recovers (may send again — idempotency key handles dedup)
```

### Scaling Strategy

```
PHASE 1: 1M notifications/day
  → 3 Kafka brokers, 5 push workers, 2 email workers, 2 SMS workers
  → Single Redis for idempotency key cache

PHASE 2: 100M notifications/day (~1,200/sec avg, 20K/sec peak)
  → Auto-scale workers on Kafka consumer lag metric
  → Separate Kafka clusters per channel (push cluster, email cluster, SMS cluster)
  → Regional Redis for idempotency keys; prefer local region for cache hits
  → Provider load balancing: 2 email providers round-robin for throughput

PHASE 3: 1B notifications/day
  → Geo-partitioned Kafka: US, EU, APAC clusters
  → User notifications routed to their home region (quiet hours respected without cross-region clock conversion)
  → ML model: predict user open rate by channel × time → route to highest-probability channel first
  → Tiered dedup: Redis fast-path (last 24h), DB slow-path (last 7 days)
```

### Flow Summary

```mermaid
flowchart LR
    TR([Trigger]) -->|user action / campaign / scheduled| AG["API Gateway"]
    AG --> NS["Notification Service"]
    NS --> PREF{"Check User Prefs
quiet hours? opt-in? cap?"}
    PREF -->|pass| FO["Fan-out to Kafka
push / sms / email topics"]
    FO --> WK["Channel Workers
check idempotency → provider"]
    WK --> DL[("notification_log")]
    WK -->|provider fail| RT["Retry w/ backoff
immediate → 30s → 5min → 1h"]
    RT -->|4 failures| DLQ[["DLQ → alert on-call"]]
    style TR fill:#dbeafe,stroke:#3b82f6
    style AG fill:#e0e7ff,stroke:#6366f1
    style NS fill:#f3e8ff,stroke:#9333ea
    style PREF fill:#f3e8ff,stroke:#9333ea
    style FO fill:#fee2e2,stroke:#ef4444
    style WK fill:#f3e8ff,stroke:#9333ea
    style DL fill:#dcfce7,stroke:#22c55e
    style RT fill:#fef9c3,stroke:#eab308
    style DLQ fill:#fee2e2,stroke:#ef4444
```

---

## Deep Dives

A single "Order Shipped" event may need to send push + email + SMS to one user. The Notification Service:

```java
void processNotificationRequest(NotificationEvent event) {
    User user = getUser(event.getUserId());
    UserPreferences prefs = getPreferences(event.getUserId());
    Template template = getTemplate(event.getTemplateId());

    for (String channel : List.of("push", "sms", "email")) {
        if (shouldSend(user, prefs, channel, event)) {
            String msg = renderTemplate(template, event.getContext(), channel);
            kafka.publish("notification." + channel, Map.of(
                "user_id", event.getUserId(),
                "message", msg,
                "idempotency_key", event.getId() + ":" + channel,
                "priority", event.getPriority()
            ));
        }
    }
}
```

**Kafka topic per channel** ensures different throughput requirements don't block each other. Email is slower (5 req/sec per SMTP connection); push can be batched and fast.

---

### 2. User Preference Enforcement

Checked before fan-out to avoid unnecessary work:

```
Preference checks:
  1. channel_opt_in: user opted into this channel? (email unsubscribe list)
  2. quiet_hours: now within user's local quiet hours? (defer until morning)
  3. frequency_cap: user received N notifications in last 24h? (suppress)
  4. notification_type_opt_in: user opted into this category? (marketing, transactional, alerts)
```

```java
boolean shouldSend(User user, UserPreferences prefs, String channel, NotificationEvent event) {
    if (!prefs.isChannelEnabled(channel)) return false;
    if (prefs.inQuietHours(user.getTimezone())) {
        if (!"CRITICAL".equals(event.getPriority())) return false;
    }
    if (prefs.isFrequencyExceeded(user.getId(), channel, Duration.ofHours(24))) {
        if ("MARKETING".equals(event.getPriority())) return false;
    }
    return true;
}
```

**Critical notifications** (security alerts, failed payments) bypass quiet hours and frequency caps.

---

### 3. Delivery Workers — Channel-Specific Logic

**Push Worker (APNs / FCM):**
```java
void sendPush(Notification notification) {
    List<DeviceToken> tokens = getDeviceTokens(notification.getUserId());
    for (DeviceToken token : tokens) {
        try {
            if ("ios".equals(token.getPlatform())) {
                apnsClient.send(token.getToken(), notification.getPayload());
            } else {
                fcmClient.send(token.getToken(), notification.getPayload());
            }
            updateStatus(notification.getId(), token.getId(), "DELIVERED");
        } catch (InvalidTokenException e) {
            removeToken(token.getToken());
        } catch (RateLimitException e) {
            requeueWithDelay(notification, e.getRetryAfter());
        }
    }
}
```

**Token management:** APNs/FCM return `410 Gone` for invalid tokens (user uninstalled app). The worker deletes these immediately — otherwise stale tokens accumulate and waste API quota.

---

### 4. Retry and At-Least-Once Delivery

**Kafka guarantees:** message is not acknowledged until worker writes to delivery DB. On crash, Kafka redelivers.

**Idempotency key** prevents double-send:
```java
void sendNotification(NotificationMessage msg) {
    if (db.exists("sent_notifications", msg.getIdempotencyKey())) {
        return;
    }
    sendViaProvider(msg);
    db.insert("sent_notifications", msg.getIdempotencyKey(), Duration.ofDays(7));
}
```

**Retry with backoff:**
- Attempt 1: immediate
- Attempt 2: 30 seconds
- Attempt 3: 5 minutes
- Attempt 4: 1 hour
- After 4 failures: move to DLQ (dead letter queue) for manual inspection

**Dead Letter Queue (DLQ):** separate Kafka topic; alert on-call if DLQ length exceeds threshold. DLQ consumers can retry after provider incident resolves.

---

### 5. Scheduled Notifications

For campaigns scheduled 24h+ in advance:

```
Campaign created → stored in Postgres with send_at timestamp
Scheduler Service (cron every minute):
  SELECT * FROM scheduled_campaigns 
  WHERE send_at BETWEEN NOW() AND NOW() + 1 MINUTE
  AND status = 'PENDING'
  → publish to Kafka
  → update status = 'QUEUED'
```

**High-volume campaigns (10M sends at once):**
- Don't publish 10M Kafka messages at once — this saturates the queue
- Instead, store a single "campaign" event and have workers partition users by user_id range
- Each worker processes its range: `WHERE user_id BETWEEN range_start AND range_end`

---

### 6. Delivery Tracking

```
notification_events (append-only, ClickHouse or PostgreSQL):
  notification_id  UUID
  user_id          UUID
  channel          ENUM('push', 'sms', 'email')
  status           ENUM('queued', 'sent', 'delivered', 'opened', 'failed', 'bounced')
  provider         VARCHAR(50)  -- 'apns', 'fcm', 'twilio', 'sendgrid'
  created_at       TIMESTAMPTZ
  
  INDEX: (user_id, created_at) for user history
  INDEX: (notification_id, status) for delivery tracking
```

**Delivery confirmation sources:**
- Push: APNs/FCM send delivery receipts for iOS; Android via FCM data messages
- Email: SMTP bounce codes; SendGrid webhook on open/click/bounce
- SMS: Twilio delivery receipts via webhook

---

## Data Model

```sql
-- Notification definitions
notification_templates:
  id           UUID PRIMARY KEY
  name         VARCHAR(100)
  channel      VARCHAR(20)
  subject      TEXT           -- email subject / push title
  body_template TEXT          -- Mustache/Handlebars template

-- User preferences
user_notification_preferences:
  user_id         UUID
  channel         VARCHAR(20)
  enabled         BOOLEAN DEFAULT TRUE
  quiet_start_hour SMALLINT DEFAULT 22  -- 10 PM
  quiet_end_hour   SMALLINT DEFAULT 8   -- 8 AM
  frequency_cap   INTEGER DEFAULT 10   -- per 24h

-- Device tokens (for push)
device_tokens:
  id           UUID
  user_id      UUID
  platform     ENUM('ios', 'android')
  token        VARCHAR(500) UNIQUE
  created_at   TIMESTAMPTZ
  last_active  TIMESTAMPTZ

-- Delivery log
notification_log:
  id              UUID
  user_id         UUID
  template_id     UUID
  channel         VARCHAR(20)
  idempotency_key VARCHAR(255) UNIQUE
  status          VARCHAR(20)
  sent_at         TIMESTAMPTZ
  delivered_at    TIMESTAMPTZ
  opened_at       TIMESTAMPTZ
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Queue | Kafka | RabbitMQ / SQS | Kafka: replay on failure, ordered delivery, high throughput |
| Fan-out | Separate queues per channel | Single queue with channel tag | Separate: different scale/retry per channel |
| Dedup | Idempotency key in DB | Redis set | DB is durable; Redis could lose on restart |
| Retry | Kafka DLQ | Cron-based retry table | Kafka native DLQ integrates with existing pipeline |
| Scheduling | Cron + DB | Redis sorted set | DB is simpler for large campaigns; Redis better for user-level scheduling |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What channels are required? Push, SMS, email, Slack, webhooks?
2. Are notifications real-time (triggered by events) or batch (scheduled campaigns)?
3. What volume? DAU and notification frequency per user?
4. What level of delivery guarantee — at-most-once, at-least-once, exactly-once?
5. Do we need personalization/templating, or just raw message delivery?
6. What counts as a "failure" — provider timeout? Uninstalled app?

### Expect from the interviewer (they will probe these)

1. **"How do you prevent double-sending?"** → Idempotency key per (notification_id, channel) pair; check before every send; store result for 7 days
2. **"What happens when APNs is down?"** → Kafka consumer pauses; messages retain in Kafka (retention period 7 days); retry with exponential backoff; DLQ for persistent failures
3. **"How do you handle 1M notifications in 1 minute?"** → Kafka buffer absorbs spike; scale workers horizontally (auto-scale on consumer lag metric); rate limit per provider API
4. **"How do you respect user quiet hours across timezones?"** → Store user timezone in preferences; convert notification time to local time before quiet-hour check; defer to next send window
5. **"What if a user uninstalls the app?"** → APNs returns 410 Gone; worker deletes stale token immediately; FCM similarly; prevents wasted API calls
6. **"How do you track delivery vs open rates?"** → Webhook callbacks from providers; email pixel tracking; SDK callback on push notification open; write events to notification_log
7. **"How do you handle frequency caps for marketing?"** → Redis counter per (user_id, day); INCR on send; check before fan-out; critical notifications bypass caps
8. **"How do you send to 50M users in a campaign?"** → Paginate user IDs; publish 50M Kafka messages in batches; use consumer groups to parallelize across worker fleet; throttle to stay within provider rate limits
9. **"What if a notification template renders incorrectly for some users?"** → Feature flag on template version; canary send to 1% → monitor open/bounce rate → roll out or roll back
10. **"How do you support multiple providers for SMS?"** → Provider abstraction layer; primary provider Twilio, failover to Vonage; circuit breaker per provider; route by country for cost optimization

### Design variants

- **"Make it real-time (sub-100ms push)"** → Dedicated priority queue for critical notifications; bypass Kafka (direct send); WebSocket push for in-app notifications
- **"Add in-app notification inbox"** → WebSocket connection per user; notification service pushes to WebSocket server; in-app badge count via Redis INCR
- **"Support multilingual templates"** → Template table keyed by (template_id, locale); enrichment service selects locale from user profile before rendering

