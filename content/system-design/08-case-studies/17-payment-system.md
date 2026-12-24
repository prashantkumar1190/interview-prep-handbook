---
id: sd-case-studies-payment-system
title: Payment System (Stripe / PayPal / Digital Wallet)
slug: /system-design/case-studies/payment-system
track: system-design
prerequisites: []
minutes: 9
tags: []
---

# Payment System (Stripe / PayPal / Digital Wallet)

## Requirements

**Functional:**
- Charge a payment method (card, wallet, bank transfer)
- Issue refunds (full or partial)
- Send money between accounts (peer-to-peer)
- View transaction history
- Handle webhooks from card networks (Visa/Mastercard)
- Support idempotent retries (never double-charge)

**Non-functional:**
- Exactly-once processing (never charge twice)
- Consistency > availability (AP system not acceptable for money)
- Audit trail: every state change is logged permanently
- 99.999% availability (5-minute downtime/year)
- P99 charge latency < 3s (card network round-trip)
- 1M transactions/day baseline; 10× peak

## Scale Estimation

| Metric | Value |
|---|---|
| Transactions/day | 1M baseline, 10M peak |
| Peak TPS | ~500/sec |
| Avg transaction size | $200 |
| Transaction record size | ~1 KB |
| Storage/year | ~365 GB (small but immutable) |
| Idempotency key TTL | 24–48 hours (cover all retry windows) |

## Architecture Diagram

```mermaid
flowchart TD
    C["<b>Clients (Merchants)</b><br/><small>Web / Mobile / API Partners<br/>POST /charges with Idempotency-Key: {uuid} header<br/>GET /charges/{id} to poll status; webhook subscription<br/>All traffic HTTPS; API key in Authorization header</small>"]
    AG["<b>API Gateway</b><br/><small>API key auth + JWT validation on every request<br/>Rate limit: 100 req/s per merchant (sliding window, Redis)<br/>Rejects malformed requests before they hit Payment Service<br/>Logs all requests with request_id for full audit trail</small>"]
    PS["<b>Payment Service</b><br/><small>Step 1: Check Redis for idempotency_key (return cached result if hit)<br/>Step 2: Persist charge to Ledger DB as PENDING (ACID)<br/>Step 3: Call PSP Connector (Stripe/Braintree) — 1-2s round-trip<br/>Step 4: Update Ledger to COMPLETED/FAILED; cache result in Redis</small>"]
    IS["<b>Idempotency Store (Redis)</b><br/><small>Key: idempotency:{merchant_id}:{key} → cached response JSON<br/>TTL: 48 hours (covers all retry windows including next-day retry)<br/>SETNX: atomic check-and-set, one winner per key<br/>Prevents duplicate PSP calls on client retry</small>"]
    LD["<b>Ledger DB (Postgres)</b><br/><small>Double-entry: every charge = DEBIT buyer + CREDIT merchant<br/>Immutable append-only rows — never UPDATE or DELETE entries<br/>ACID transaction: charge record + 2 ledger entries atomically<br/>Reconciliation invariant: sum(all debits) = sum(all credits) = 0</small>"]
    PSP["<b>PSP Connector (Stripe/Braintree)</b><br/><small>Handles: 3DS authentication, card network routing, fraud scoring<br/>Passes idempotency_key to PSP too (prevents PSP double-charge)<br/>Round-trip latency: 1-2s — the main bottleneck in the system<br/>PCI-DSS compliance handled by PSP (no raw card data stored)</small>"]
    KF["<b>Kafka</b><br/><small>Topics: charge_completed, charge_failed, refund_issued<br/>Consumers: webhook delivery service, daily reconciliation job<br/>Decouples payment completion from all downstream side effects<br/>Dead-letter queue for failed webhook deliveries after 3 retries</small>"]

    C -->|"HTTPS + idempotency_key header"| AG
    AG --> PS
    PS --> IS
    PS --> LD
    IS --> PSP
    LD --> KF

    style C fill:#4A90D9,color:#fff
    style AG fill:#9B59B6,color:#fff
    style PS fill:#9B59B6,color:#fff
    style IS fill:#F39C12,color:#fff
    style LD fill:#27AE60,color:#fff
    style PSP fill:#E74C3C,color:#fff
    style KF fill:#E74C3C,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Exactly-once | Client-provided idempotency key → Redis dedup | Server-generated idempotency | Client retry sends same key → server returns cached result; server-generated can't dedup client retries |
| Ledger model | Double-entry accounting (every txn = debit + credit) | Simple balance UPDATE | Double-entry: immutable, auditable, sum always balances; balance UPDATE: prone to bugs, hard to audit |
| Consistency | Strong (ACID PostgreSQL) | Eventually consistent | Money cannot be "eventually consistent" — $100 deducted but not credited = money lost |
| PSP integration | External PSP (Stripe/Adyen) | Direct card network integration | Card network requires being a licensed acquirer (~$5M investment); PSP provides this + fraud, 3DS |
| Async events | Kafka for webhooks, reconciliation, notifications | Synchronous chained calls | Kafka decouples payment completion from side effects; prevents cascade failures |

### Numbers to Remember

- **500 TPS** peak — PostgreSQL handles this easily; bottleneck is PSP round-trip (~1-2s)
- **48-hour** idempotency key TTL — covers all retry windows (network timeout → retry next day)
- **Double-entry:** every transaction creates 2 ledger rows (debit one account, credit another)
- **Reconciliation:** run daily to verify: sum(all credits) = sum(all debits) = $0 net (balanced ledger)
- **Settlement lag:** card transactions settle in T+1 to T+2 business days (pending vs settled)

### Interview Talking Points

1. **"How do you prevent double-charging on retries?"**
   → Client generates idempotency key (UUID) before first attempt. Includes in every retry: `Idempotency-Key: uuid-abc`. Server checks Redis: if key exists → return cached result (no re-charge). If not → charge → cache result → return. Redis TTL = 48 hours.

2. **"What is double-entry accounting and why use it?"**
   → Every transaction creates 2 entries: `DEBIT account_A $100` and `CREDIT account_B $100`. They always net to zero. This makes the ledger self-consistent and fully auditable — no "where did the money go?" bugs.

3. **"What if the PSP charges the card but our DB write fails?"**
   → This is the hardest case. Options: (1) PSP call first, then DB — if DB fails, we're in an inconsistent state. Mitigation: write "pending" to DB first → call PSP → update to "completed" or "failed". Kafka event enables reconciliation. (2) Compensation transaction: if DB write fails, refund via PSP. Stripe supports idempotent refunds.

4. **"How does reconciliation work?"**
   → Daily job: download PSP settlement file → compare with internal ledger → find mismatches → alert ops. Any discrepancy is flagged as a "reconciliation break" and manually investigated.

5. **"How do you handle currency conversion?"**
   → Store all amounts in smallest currency unit (cents for USD, pence for GBP). Store original currency + amount + exchange rate at time of transaction. Never compute balance by summing across currencies.

### API Design

```
Charge:
  POST /api/v1/charges
    Headers: { "Idempotency-Key": "uuid-client-abc" }
    Body: { "amount": 1000,           (cents: $10.00)
            "currency": "USD",
            "payment_method_id": "pm_stripe_abc",
            "customer_id": "cust_xyz",
            "description": "Order #12345",
            "metadata": { "order_id": "ord_xyz" } }
    201: { "charge_id": "ch_xyz", "status": "succeeded",
           "amount": 1000, "currency": "USD",
           "created_at": "2024-01-14T10:00:00Z" }
    402: { "error": "CARD_DECLINED", "code": "insufficient_funds" }
    409: { "error": "IDEMPOTENT_REPLAY",
           "original_charge": { "charge_id": "ch_xyz", "status": "succeeded" } }

Refund:
  POST /api/v1/refunds
    Headers: { "Idempotency-Key": "uuid-refund-abc" }
    Body: { "charge_id": "ch_xyz",
            "amount": 500,            (partial refund: $5.00)
            "reason": "customer_request" }
    201: { "refund_id": "re_xyz", "status": "pending",
           "amount": 500, "charge_id": "ch_xyz" }

Transfer (P2P):
  POST /api/v1/transfers
    Headers: { "Idempotency-Key": "uuid-transfer-abc" }
    Body: { "from_account_id": "acct_alice",
            "to_account_id": "acct_bob",
            "amount": 5000, "currency": "USD" }
    201: { "transfer_id": "tr_xyz", "status": "completed" }
    400: { "error": "INSUFFICIENT_BALANCE" }

Transaction history:
  GET /api/v1/customers/{id}/transactions?limit=20&cursor=...&type=charge,refund
    200: { "transactions": [ { "id": "ch_xyz", "type": "charge",
           "amount": 1000, "status": "succeeded", "created_at": "..." } ],
           "next_cursor": "..." }

Webhooks (from card network/PSP → our system):
  POST /webhooks/stripe
    Body: { "type": "charge.succeeded", "data": { "charge_id": "ch_xyz" } }
    (Stripe sends HMAC-signed events; verify signature before processing)
```

### Failure Scenarios

```
PSP Timeout (Stripe call hangs)
  → Payment status = 'pending'; do NOT retry immediately (may have already charged)
  → PSP webhook arrives asynchronously → update status to 'succeeded' or 'failed'
  → If no webhook in 24hrs: manual reconciliation against PSP settlement file
  → Client: idempotency key on retry → Redis dedup prevents double-charge

DB Write Fails After PSP Charge
  → Charge succeeded at PSP; DB record missing → money inconsistency
  → Recovery: Kafka event ("psp_charge_succeeded") → retry DB write up to 10 times
  → If still fails: Stripe refund (idempotent, 100% recovery) + alert ops
  → Never lose the idempotency key — it's the reconciliation anchor

Redis (Idempotency Store) DOWN
  → Cannot dedup retries → risk of double-charge
  → Fallback: check PostgreSQL for existing transaction with same idempotency key
    (slower ~10ms vs ~1ms, but safe)
  → Redis Cluster RF=3; full outage extremely rare

Postgres DOWN
  → All charges fail → 503 to clients
  → PSP charges already in-flight: continue; reconcile on recovery
  → Patroni auto-failover ~30s
  → Idempotency store (Redis) survives; dedup still works through the outage

Fraudulent Charge
  → Real-time fraud scoring (Stripe Radar or in-house ML model) on each charge
  → Score > threshold → 3DS challenge required (redirects user to bank auth)
  → Score > hard limit → decline immediately
```

### Scaling Strategy

```
PHASE 1: 10K transactions/day, 10 TPS
  → Single PostgreSQL, Redis single instance, one PSP integration (Stripe)

PHASE 2: 1M transactions/day, 500 TPS
  → PostgreSQL: partition ledger by created_at month (old months = read-only, archivable)
  → PgBouncer connection pooling (PSP callbacks create burst connections)
  → Kafka: async processing of webhooks, reconciliation jobs, notification dispatch
  → Multiple PSP integrations with routing logic (Stripe for US, Adyen for EU)

PHASE 3: Stripe/PayPal scale (billions of transactions/year)
  → Ledger DB sharded by account_id (each shard owns a range of accounts)
  → Global payment routing: choose PSP per transaction (cost optimization, latency, success rate)
  → Multi-region active-active with strong consistency via distributed transactions (2PC)
  → Real-time fraud ML pipeline (Kafka → feature store → model inference → score)
  → Regulatory: PCI-DSS Level 1 audit, SOC2, ISO 27001
```

### Flow Summary

```
CHARGE REQUEST:
  Client → POST /charges { amount, payment_method, idempotency_key }
  → Redis check: idempotency_key exists? → return cached result (no charge)
  → DB write: INSERT INTO transactions (status='pending')
  → PSP call: Stripe.charges.create(...)
  → PSP responds: succeeded / failed
  → DB update: status = 'succeeded' / 'failed'
  → Redis: SET idempotency_key:result TTL=48hr
  → Kafka: "charge.succeeded" event → email receipt, analytics, reconciliation queue
  → Return response to client

DOUBLE-ENTRY LEDGER:
  On charge succeeded:
    INSERT INTO ledger_entries (account_id=customer, amount=-1000, type='debit', txn_id=X)
    INSERT INTO ledger_entries (account_id=platform, amount=+1000, type='credit', txn_id=X)
  Balance = SELECT SUM(amount) FROM ledger_entries WHERE account_id=?
  Invariant: SUM(all entries across all accounts) = 0
```

---

## Deep Dives

### 1. Idempotency — The Core Primitive

```python
def charge(idempotency_key: str, amount: int, payment_method_id: str) -> ChargeResult:
    # Step 1: Check idempotency store
    cached = redis.get(f"idem:{idempotency_key}")
    if cached:
        return ChargeResult.from_json(cached)  # replay — no charge

    # Step 2: Write pending record (crash-safe anchor)
    txn_id = db.insert("INSERT INTO transactions (status, idempotency_key) VALUES ('pending', ?)",
                       idempotency_key)

    # Step 3: Call PSP (may take 1-3 seconds)
    psp_result = stripe.charges.create(amount=amount, source=payment_method_id,
                                        idempotency_key=idempotency_key)

    # Step 4: Update DB
    status = "succeeded" if psp_result.paid else "failed"
    db.execute("UPDATE transactions SET status=?, psp_charge_id=? WHERE id=?",
               status, psp_result.id, txn_id)

    # Step 5: Cache result
    result = ChargeResult(id=txn_id, status=status)
    redis.setex(f"idem:{idempotency_key}", 48 * 3600, result.to_json())

    return result
```

### 2. Double-Entry Ledger

```sql
CREATE TABLE ledger_entries (
  id            BIGSERIAL PRIMARY KEY,
  txn_id        BIGINT NOT NULL,
  account_id    VARCHAR(50) NOT NULL,
  amount        BIGINT NOT NULL,  -- positive=credit, negative=debit, in cents
  currency      CHAR(3) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT no_update CHECK (TRUE)  -- enforced at app layer: never UPDATE
);

-- Balance query
SELECT SUM(amount) AS balance
FROM ledger_entries
WHERE account_id = 'acct_alice' AND currency = 'USD';

-- Reconciliation invariant
SELECT SUM(amount) FROM ledger_entries WHERE currency = 'USD';
-- Must always equal 0 (zero-sum: every debit has a matching credit)
```

## Timed practice

Design a payment processing system. Handle pay-ins (charge customers) and pay-outs (send money to sellers).

### Requirements (5 min)

Correctness and idempotency over speed. ACID is non-negotiable. Clarify scope upfront.

- [ ] Pay-in: customer charges via card, wallet, or saved payment method
- [ ] Pay-out: transfer to merchant bank account (T+1 or T+2 settlement)
- [ ] Idempotency: exactly-once despite network retries or client failures
- [ ] Reconciliation: nightly ledger match with PSP and bank statements
- [ ] Compliance: PCI-DSS — no raw card numbers stored; tokenize at collection point

### Estimation (3 min)

Payment volume is modest vs. typical systems — correctness matters more than throughput.

- [ ] 1M transactions/day ≈ 12/sec average, 50/sec peak (much lower than messaging systems)
- [ ] Each transaction ~1 KB of event data → 1 GB/day — tiny
- [ ] Ledger rows: 2 rows per transaction (double-entry) → 2M rows/day → 60M/month
- [ ] PSP webhook: 1M callbacks/day at < 100 KB each
- [ ] No high-throughput caching needed; correctness over speed — serialize where needed

### API Design (4 min)

Idempotency key in header is the most important design decision. Explain it in the interview.

- [ ] POST /v1/charges  header: Idempotency-Key: {uuid}  body: {amount, currency, paymentMethodId, orderId}
- [ ] Response: {chargeId, status:enum(pending|succeeded|failed), pspReference}
- [ ] POST /v1/payouts  {merchantId, amount, bankAccountId}  — same idempotency pattern
- [ ] GET /v1/charges/{chargeId} — poll status (or rely on webhook)
- [ ] Webhook endpoint: POST /v1/webhooks/psp — HMAC-signed callbacks from PSP

### Data Model (5 min)

Double-entry ledger is the core. Sketch the tables.

- [ ] payments: (paymentId PK, idempotencyKey UNIQUE, orderId, userId, amountCents, currency, status, pspRef, createdAt)
- [ ] ledger_entries: (entryId, paymentId FK, accountId, debitCredit:enum, amountCents, createdAt) — append-only
- [ ] accounts: (accountId, type:enum(user|merchant|escrow|fee), balance — derived, never stored directly)
- [ ] Balance = SUM of ledger entries for account — never update, always append
- [ ] audit_log: (eventId, actor, action, entityId, before, after, timestamp) — immutable

### High-Level Design (10 min)

Draw: client → payment service → PSP → webhook handler → ledger. Each component's SLA.

- [ ] Payment service: validate, check idempotency table, call PSP, record result — 3-step atomic-ish
- [ ] PSP abstraction: one adapter per payment service provider — swap PSP without touching business logic
- [ ] Async PSP call: send charge request, return pending, listen for webhook to get final status
- [ ] Kafka: payment.charged event → fulfillment, analytics, notification services
- [ ] Ledger service: append-only Postgres with serializable isolation for double-entry integrity
- [ ] Wallet service: Redis in-memory balance cache (read-fast) + Postgres ledger as truth

### Deep Dive (13 min)

The hard part: network failures during PSP call, exactly-once, and reconciliation.

- [ ] Exactly-once PSP charge: check idempotency table first; if exists return cached result; else call PSP
- [ ] Webhook processing: HMAC-verify signature → upsert payment status → publish Kafka event
- [ ] Partial failure (payment success, DB write fails): retry → idempotency key returns same PSP result, re-writes OK
- [ ] Saga for distributed tx: payment → inventory hold → fulfillment; compensate with refund on failure
- [ ] Circuit breaker on PSP calls: fail fast after threshold → queue charges for retry when PSP recovers
- [ ] Reconciliation: nightly pull PSP settlement CSV → compare with ledger; alert on amount/count mismatch

### Bottlenecks & Trade-offs (5 min)

Payments have unusual trade-offs — correctness always wins over availability.

- [ ] Sync vs async PSP: sync = simpler but PSP timeout blocks thread; async = better UX but more state machine complexity
- [ ] Strong vs eventual consistency: strong required for balance and double-entry; eventual fine for analytics
- [ ] Idempotency key scope: per payment vs per retry — per payment is safer for exact-once guarantees
- [ ] Monolith vs microservices: start monolith (correctness first); split when compliance scoping demands it
- [ ] SQL vs NoSQL: SQL wins unconditionally for payments — ACID transactions, complex joins for reconciliation, auditability
