---
title: "Design a payment system"
summary: "Case study: pay-in and payout flows for an e-commerce platform. Double-entry ledger, idempotency keys, PSP integration with webhooks, payment state machine, retries, reconciliation, and how to get effectively exactly-once money movement."
parent: case-studies
order: 100
level: advanced
tags: [system-design, payments, ledger, case-study]
updated: 2026-12-09
sources:
  - https://docs.stripe.com/api/idempotent_requests
  - https://docs.stripe.com/payments/payment-intents
  - https://www.pcisecuritystandards.org/
  - https://martinfowler.com/eaaDev/AccountingTransaction.html
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
---

## TL;DR

A payment system moves money correctly, once, and provably. The design rests on four ideas: a **payment state machine** driven by events, an **idempotency key** on every mutating call so retries never double-charge, an immutable **double-entry ledger** as the source of truth for balances, and **reconciliation** against the PSP's (payment service provider's) settlement files to catch anything that drifted. Money is never "exactly once" at the network level; it is at-least-once delivery plus idempotent processing.

## Explained simply

### The problem, before any jargon

An online marketplace takes a customer's card, charges 100.00, keeps a 10.00 fee and later pays the remaining 90.00 to the seller. That sounds like one database update. In reality the money is handled by an outside company, the **PSP** (payment service provider, such as Stripe or Adyen), which talks to the card networks for you. Your servers and the PSP talk over a network that can drop a reply at the worst possible moment.

So the hard questions are not about speed. A million orders a day is only about 12 payments a second. They are about correctness:

- The customer's request timed out. Did the charge happen or not? If you simply try again, you might charge them twice.
- Your server charged the card and then crashed before saving that fact. Now money moved and you have no record.
- Months later, finance asks why the books are 37.50 off. Can you prove where every cent went?

A payment system is designed so that money moves **once**, and you can **prove** it.

### The picture to keep in your head

A small shop with a till, a notebook and numbered receipts.

- Every purchase gets a numbered ticket before anything is charged. If the customer says "my phone froze, did it go through?", you look up the ticket number and give the same answer again rather than charging again. That ticket number is the **idempotency key**: a unique id per logical operation (one per checkout attempt, not one per network retry), so repeating the request has no extra effect.
- Each ticket moves through fixed stages: created, processing, authorized, captured, refunded, and so on. You can only move forward along allowed arrows. That is the **payment state machine**.
- The notebook records every movement of money as at least two lines: "this much left here" and "this much arrived there". The lines of each movement add up to zero, so a mistake shows up immediately. You never erase a line; you correct mistakes with a new line. That is a **double-entry ledger**, and it is the source of truth for balances.
- At the end of each day you compare your notebook with the PSP's statement of what it actually settled. Any difference gets investigated. That is **reconciliation**.

### Step by step: a checkout where the reply gets lost

The customer pays 100.00 for seller 17's item; the platform fee is 10.00. Money is stored as whole cents (10000), never as floating point numbers, because floats cannot represent amounts like 0.10 exactly.

1. **Card details go straight to the PSP.** The browser sends the card number to the PSP's own form fields and gets back a **token**, a stand-in reference like `pm_...`. Your servers never see the card number, which keeps you out of most of the heavy **PCI DSS** card security rules.
2. **The app creates key K.** The checkout page generates a random UUID as the idempotency key and sends "pay order 1001, 10000 cents, token, key K" to your payment service.
3. **Record intent first.** In one database transaction, the service inserts a `payments` row with status `PROCESSING` and key K. A unique constraint on the key means a second insert with K is rejected. The row is committed **before** anyone talks to the PSP, so a crash from here on leaves a trace.
4. **Call the PSP with the same key K.** The PSP charges the card. Its reply "succeeded" is lost on the way back; your service sees a timeout.
5. **A timeout is "unknown", not "failed".** The service does not create a new charge. The client retries with the same key K. Your service finds the existing row, sees it is still `PROCESSING`, and asks the PSP about key K. Because the PSP also deduplicates by key, even a repeated charge request with K returns the first result, not a second charge.
6. **Record the result.** In one transaction: move the payment to `CAPTURED` (only if it is currently in the right earlier state), save the PSP's reference, and post the ledger entries below.
7. **Tell other services.** In that same transaction, write a row to an **outbox** table. A separate process reads the outbox and publishes "payment captured" to the order service. If the process dies before publishing, the row is still there and is sent later.
8. **The webhook arrives too.** The PSP also calls your **webhook** (an HTTP endpoint it notifies when things change). You check its signature, notice the payment is already `CAPTURED`, and do nothing. Duplicate and late events are normal and must be harmless.

The ledger entries posted in step 6:

| Account | Debit | Credit |
| --- | --- | --- |
| psp_clearing (money the PSP owes us) | 100.00 | |
| merchant_payable:seller_17 (what we owe the seller) | | 90.00 |
| platform_revenue | | 10.00 |

Debits total 100.00 and credits total 100.00, so the transaction balances. Later, when the PSP pays out to your bank, another transaction moves 100.00 from `psp_clearing` to `bank`. Paying the seller debits `merchant_payable` and credits `bank`. A refund posts the reverse lines rather than deleting anything.

### Why "exactly once" is built, not given

No network can guarantee a message arrives exactly once. Messages can be lost, so senders retry, so receivers see duplicates. The working recipe is **at-least-once delivery** (keep retrying until confirmed) plus **idempotent processing** (a repeat has no extra effect, thanks to keys, unique constraints and state checks) plus **reconciliation** to catch anything that slipped through. Say this explicitly in an interview.

### Authorize versus capture

For cards, **authorization** means the customer's bank reserves the money and promises to pay. **Capture** means you actually claim it. They can be separate: a hotel or ride app authorizes an estimate and captures the final amount later. Authorizations expire, typically after about 7 days. Shops usually do both in one step.

### Reconciliation in plain words

Each day, download the PSP's settlement report. Match each line to your payment by PSP reference or idempotency key, and compare amount, currency, status and fees. Fix safe mismatches automatically (for example, apply a webhook you missed) and send the rest to a person, posting any correction as new ledger entries. Comparing your ledger, the PSP report and the bank deposit is the final safety net.

### How to spot a broken design

- A new idempotency key generated on each retry, which defeats the purpose.
- The PSP called before the intent row is saved.
- A timeout treated as a decline and retried as a fresh charge.
- A `balance` column updated in place with no entries behind it.
- Money stored as floats.
- Webhooks accepted without signature checks, or processed slowly enough that the PSP retries them in storms.
- No daily reconciliation, so small mismatches pile up unnoticed for months.

## Core idea

### Step 1: Requirements and scope

Scope: an online marketplace like a shop or ride app that charges customers and pays out sellers, using an external **PSP** (Stripe, Adyen, PayPal, Razorpay, and so on) rather than talking to card networks directly.

**Functional**

- **Pay-in**: customer pays for an order by card, wallet or bank transfer.
- **Payout**: platform pays sellers (to bank accounts or wallets).
- Refunds and partial refunds, cancellations, chargebacks (disputes).
- Payment status visible to user and merchant; receipts.
- Reconciliation reports for finance.

**Non-functional**

- **Correctness above all**: no double charges, no lost payments, balances always add up. Prefer consistency over availability for the money path.
- Durability: every state change persisted before acknowledging.
- Auditability: immutable history.
- Security and compliance: **PCI DSS** (never store raw card numbers or CVV unless you are certified; use PSP-hosted fields or tokenization), strong customer authentication (3-D Secure, **SCA** in Europe).
- Reasonable latency: payment authorization within a few seconds; the PSP is the slow part.
- Resilient to PSP outages and timeouts.

### Step 2: Estimates (illustrative)

1 million orders per day: about 12 payments per second on average, perhaps 100 per second at peak (flash sale). That is small by throughput standards; the difficulty is correctness, not scale. Storage: each payment produces around 3 to 6 ledger entries and 10 events at about 1 KB each, so 1M x 10 KB = 10 GB per day, about 3.6 TB per year, easily handled by a sharded relational database. This is why payments systems favor **PostgreSQL/MySQL with ACID transactions**, not eventually consistent stores.

### Step 3: Payment methods (the "types")

| Type | How money moves | Flow | Latency to final | Notes |
| --- | --- | --- | --- | --- |
| Card (credit/debit) | Card network (Visa, Mastercard), issuer approves | Authorize, then capture, then settlement in 1 to 3 days | Auth in seconds, settlement days | Chargebacks possible for up to about 120 days; 3-D Secure for SCA |
| Digital wallets (Apple Pay, Google Pay, PayPal) | Tokenized card or stored balance | Usually same as card via PSP | Seconds | Device-based authentication |
| Bank debit (ACH US, SEPA Direct Debit EU) | Pull money from account | Mandate, submit batch, settle | 1 to 5 days; returns for weeks | Cheap, slow, return risk |
| Bank transfer / real-time rails (UPI, PIX, FedNow, Faster Payments, SEPA Instant) | Push payment | Customer approves in bank app, PSP gets confirmation | Seconds | Final and irrevocable, no chargebacks |
| Buy now pay later | Provider pays merchant, customer repays later | Redirect, approve, capture | Seconds | Provider holds credit risk |
| Cash / vouchers | Customer pays offline | Generate reference, wait for confirmation webhook | Hours to days | Expire references |
| Crypto | Blockchain transfer | Address, confirmations | Minutes | Volatility, irreversible |

Card flows distinguish **authorization** (the issuer reserves funds and promises payment) from **capture** (you claim the funds). Authorizations expire (about 7 days for most cards). Hotels and ride-hailing authorize first and capture the final amount later; shops often do **auth and capture in one step**.

### Step 4: Do not touch card data: tokenization

The browser sends the card number straight to the PSP using hosted fields or an SDK and receives a **token** (`pm_...`). Your servers only ever see the token. This keeps you in the lightest PCI scope (SAQ A). Your database stores token, last four digits, brand, expiry month and year.

### Step 5: High-level architecture

```mermaid
flowchart LR
  C["Client: web or mobile"] -->|"card data"| PSPJS["PSP hosted fields"]
  C -->|"order and token"| GW["API gateway"]
  GW --> PS["Payment service"]
  PS --> DB[("Payments DB<br/>payments, attempts, idempotency keys")]
  PS --> LED["Ledger service"]
  LED --> LDB[("Ledger DB: append-only entries")]
  PS -->|"charge with idempotency key"| PSP["External PSP"]
  PSP -->|"webhook events"| WH["Webhook receiver"]
  WH --> Q[("Event queue")]
  Q --> PS
  PS --> OB[("Outbox")]
  OB --> K[("Kafka: payment events")]
  K --> N["Notifications, orders, analytics"]
  REC["Reconciliation job"] --> LDB
  REC --> SF["PSP settlement files"]
```

Key services: **Payment service** (orchestrates), **Ledger service** (records money movement), **Webhook receiver** (accepts PSP events, verifies signatures), **Reconciliation** (batch).

### Step 6: Payment state machine

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> REQUIRES_ACTION: 3DS needed
  REQUIRES_ACTION --> PROCESSING: customer authenticated
  CREATED --> PROCESSING: submitted to PSP
  PROCESSING --> AUTHORIZED: PSP authorized
  PROCESSING --> FAILED: declined or error
  AUTHORIZED --> CAPTURED: capture succeeded
  AUTHORIZED --> VOIDED: cancelled before capture
  CAPTURED --> PARTIALLY_REFUNDED
  CAPTURED --> REFUNDED
  CAPTURED --> DISPUTED: chargeback
  FAILED --> [*]
  VOIDED --> [*]
  REFUNDED --> [*]
```

Store the state in a `payments` row with a `version` column. Transitions use a conditional update (`UPDATE ... SET status='CAPTURED', version=version+1 WHERE id=? AND status='AUTHORIZED' AND version=?`) so concurrent or duplicate events cannot skip or repeat steps. Add an **`UNKNOWN`/`PROCESSING`** state for when the PSP call timed out: you do not know whether the charge happened, so you must query the PSP rather than guess.

### Step 7: Idempotency, the heart of safe retries

Networks fail: a client times out after sending a charge request and retries. Without protection the customer is charged twice. The fix (see [[idempotency-exactly-once]]):

1. The client generates a unique **idempotency key** (UUID) per logical operation (for example per checkout attempt) and sends it in a header (`Idempotency-Key`).
2. The server, in the same DB transaction as the work, inserts a row `(key, request_hash, status, response)` with a unique constraint on the key.
3. If the key already exists: if the request is still in progress return 409/"in progress"; if complete, return the **stored response** exactly; if the request body differs, return an error (key misuse).
4. The same key is passed on to the PSP so that the PSP also dedupes (Stripe, Adyen and PayPal support it).

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Payment service
  participant D as Database
  participant S as PSP
  C->>P: POST /payments with Idempotency-Key K
  P->>D: insert key K as in_progress
  alt K already exists
    D-->>P: conflict
    P-->>C: stored response or 409 in progress
  else new key
    P->>S: charge with key K
    S-->>P: result
    P->>D: save payment, ledger entries, response in one tx
    P-->>C: 201 result
  end
```

Order of operations matters: **record intent before calling the PSP** (write the payment row and the attempt as `PROCESSING`), call the PSP with the key, then record the result. If the service crashes between the PSP call and the DB write, a recovery job finds `PROCESSING` payments older than a threshold and asks the PSP "what happened to key K?" (status lookup), then completes the transition. Webhooks give a second path to the truth.

### Step 8: The double-entry ledger

A **ledger** is an append-only record of money movements. In **double-entry bookkeeping** every transaction posts at least two entries, a **debit** on one account and an **credit** on another, whose amounts sum to zero. The invariant `sum(all entries) = 0` makes errors detectable, and balances are derived from entries instead of being a mutable number that can silently drift.

Accounts (examples): `customer_funds_in_transit`, `psp_clearing`, `merchant_payable:seller_17`, `platform_revenue`, `refunds`, `bank`.

Customer pays 100.00 for a seller's item with a 10.00 platform fee (in minor units, 10000 cents):

| Entry | Account | Debit | Credit |
| --- | --- | --- | --- |
| 1 | psp_clearing (asset) | 100.00 | |
| 2 | merchant_payable:seller_17 (liability) | | 90.00 |
| 3 | platform_revenue | | 10.00 |

Debits 100 = credits 100. When the PSP settles to the bank, a second transaction moves `psp_clearing` to `bank`. A payout to the seller debits `merchant_payable` and credits `bank`. A refund posts the reverse entries; **never update or delete** a ledger row, post a compensating transaction instead.

Rules:

- Store money as **integers in minor units** (cents) with a currency code; never floats. Different currencies are different accounts.
- Each ledger transaction has a unique id derived from the business event (payment id plus type), with a unique constraint, so posting twice is a no-op (idempotent).
- Post all entries of a transaction atomically in one DB transaction.
- Compute balances as a sum of entries, with snapshots or cached running balances updated in the same transaction for speed. Prevent negative balances where required using `SELECT ... FOR UPDATE` on the account row or a conditional update.

### Step 9: Data model

```mermaid
erDiagram
  PAYMENT ||--o{ PAYMENT_ATTEMPT : has
  PAYMENT ||--o{ LEDGER_TRANSACTION : produces
  LEDGER_TRANSACTION ||--|{ LEDGER_ENTRY : contains
  ACCOUNT ||--o{ LEDGER_ENTRY : holds
  PAYMENT {
    uuid id PK
    string order_id
    bigint amount_minor
    string currency
    string status
    int version
    string idempotency_key UK
  }
  PAYMENT_ATTEMPT {
    uuid id PK
    uuid payment_id FK
    string psp_name
    string psp_reference
    string status
    string error_code
  }
  LEDGER_TRANSACTION {
    uuid id PK
    string business_key UK
    timestamp created_at
  }
  LEDGER_ENTRY {
    uuid id PK
    uuid transaction_id FK
    string account_id FK
    bigint amount_minor
    string direction
  }
```

### Step 10: Webhooks and asynchronous results

Many methods complete asynchronously (3-D Secure, bank transfers, wallets). The PSP calls your **webhook** endpoint with events like `payment.succeeded`, `payment.failed`, `refund.created`, `dispute.opened`.

- **Verify signatures** (HMAC with a shared secret) and reject old timestamps to prevent forgery and replay.
- **Acknowledge fast** (return 2xx immediately after persisting the raw event), process asynchronously from a queue.
- **Deduplicate** by event id; events may be delivered more than once and out of order. Make handlers idempotent and state-machine aware (ignore an `authorized` event that arrives after `captured`).
- Don't trust the webhook payload blindly for large decisions; for money-critical transitions re-fetch the object from the PSP API.
- Provide a manual and scheduled **sync** that polls PSP status for payments stuck in non-final states.

### Step 11: Reliable event publishing: the outbox

After a payment is captured you must tell the orders service. Writing to the DB then publishing to Kafka can lose the event if the process dies between them. Use the **transactional outbox**: insert an `outbox` row in the same DB transaction as the state change; a relay process (poller or CDC such as Debezium) publishes rows to Kafka and marks them sent. Consumers must be idempotent because delivery is at least once. See [[distributed-transactions]].

### Step 12: Multi-step flows across services: sagas

Checkout spans order, inventory, payment and shipping. A distributed ACID transaction is impractical, so use a **saga**: a sequence of local transactions, each with a compensating action (refund payment, release inventory). Orchestration (one coordinator service tracking state) is easier to reason about for money than pure choreography. See [[distributed-transactions]].

### Step 13: Reconciliation

Even with careful code, your records and the PSP's can disagree (a webhook was lost, a bug, the PSP adjusted a fee). **Reconciliation** compares them:

1. Daily, download the PSP **settlement report** (and bank statements).
2. Match each PSP transaction to an internal payment by PSP reference or idempotency key, and compare amount, currency, status and fees.
3. Classify mismatches: missing internally, missing at PSP, amount differs, status differs, duplicate.
4. Auto-fix the safe cases (apply a missed event); route the rest to a **manual review queue** with an audit trail. Post adjustments to the ledger, never edit history.

This three-way match (internal ledger, PSP report, bank deposit) is the final safety net that makes a system provably correct.

### Step 14: Failure handling

| Failure | Handling |
| --- | --- |
| PSP times out | Mark `PROCESSING`/unknown, retry the **same idempotency key**, or query status; never create a new charge |
| PSP down | Circuit breaker (see [[backend/resilience-patterns]]); queue and retry, or route to a secondary PSP with new idempotency keys but only after confirming the first did not succeed |
| DB write fails after PSP success | Recovery job and webhook repair the state; reconciliation catches leftovers |
| Duplicate webhook | Event-id dedupe plus state-machine guard |
| Client double-click | Same idempotency key from the UI, or disable the button; server dedupes |
| Partial refund twice | Refund has its own idempotency key and a total-refunded check |

### Step 15: Security and fraud

TLS everywhere, secrets in a vault (see [[backend/api-security]]), tokenization, encryption at rest, least-privilege access to ledger tables, audit logs. Add fraud scoring (velocity limits, device and geo signals, 3-D Secure triggers) before authorization. Rate-limit checkout endpoints.

## Example

### Example 1: Idempotent charge endpoint (TypeScript with Postgres)

```ts
import { Pool } from "pg";
const db = new Pool({ connectionString: process.env.DATABASE_URL });

export async function createPayment(key: string, orderId: string, amountMinor: number, currency: string) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    // Unique constraint on idempotency_key makes duplicates a no-op.
    const ins = await c.query(
      `INSERT INTO payments(id, order_id, amount_minor, currency, status, idempotency_key)
       VALUES (gen_random_uuid(), $1, $2, $3, 'CREATED', $4)
       ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
      [orderId, amountMinor, currency, key]);
    if (ins.rowCount === 0) {
      await c.query("ROLLBACK");
      const existing = await db.query("SELECT * FROM payments WHERE idempotency_key=$1", [key]);
      return existing.rows[0];              // replay: return the stored result
    }
    await c.query("UPDATE payments SET status='PROCESSING' WHERE id=$1", [ins.rows[0].id]);
    await c.query("COMMIT");                // intent is durable BEFORE calling the PSP
    // then: call PSP with the same key, update status from the response/webhook
    return { id: ins.rows[0].id, status: "PROCESSING" };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
```

### Example 2: Posting a balanced ledger transaction (Python and SQL)

```python
def post(conn, business_key, entries):
    # entries: list of (account_id, signed_amount_minor); must sum to zero
    assert sum(a for _, a in entries) == 0, "unbalanced transaction"
    with conn.transaction():
        row = conn.execute(
            "INSERT INTO ledger_transactions(id, business_key) VALUES (gen_random_uuid(), %s) "
            "ON CONFLICT (business_key) DO NOTHING RETURNING id", (business_key,)).fetchone()
        if row is None:
            return  # already posted: idempotent
        for account, amount in entries:
            conn.execute("INSERT INTO ledger_entries(transaction_id, account_id, amount_minor) "
                         "VALUES (%s, %s, %s)", (row[0], account, amount))

post(conn, "pay_123:capture", [("psp_clearing", 10000), ("merchant_payable:17", -9000), ("platform_revenue", -1000)])
```

Complexity: constant work per entry; balance query is a sum over an indexed account column, or a cached running balance.

### Example 3: Retrying safely against a PSP (curl)

```bash
# Same Idempotency-Key on every retry: the PSP returns the first result, not a second charge.
curl https://api.example-psp.test/v1/charges \
  -H "Authorization: Bearer $PSP_SECRET_KEY" \
  -H "Idempotency-Key: 7c1b2d9e-order-1001-attempt-1" \
  -d amount=10000 -d currency=usd -d payment_method="$PM_TOKEN"
# First call: {"id":"ch_1","status":"succeeded"}
# Retry after a timeout: same body and id "ch_1" (no second charge)
```

## Pitfalls

- Using floating point for money. Use integer minor units plus a currency, and be careful with currencies that have 0 or 3 decimals.
- Updating balances in place without an entry history; you lose auditability and cannot find the cause of drift.
- Calling the PSP before persisting intent, so a crash leaves a charge you cannot trace.
- Generating a new idempotency key on each retry, which defeats the purpose. Key per logical operation, not per HTTP attempt.
- Treating a timeout as a failure and retrying with a new charge. Timeouts are unknown outcomes.
- Trusting webhooks without signature verification, or processing them synchronously and timing out so the PSP retries storms.
- Skipping reconciliation, so silent mismatches accumulate for months.
- Storing PAN or CVV yourself, which brings full PCI scope and breach liability.
- Assuming distributed "exactly once" delivery exists; design idempotent consumers.

> **Note:** "Exactly-once" money movement in practice means at-least-once delivery plus idempotent processing plus reconciliation. State this explicitly in interviews.

## Revision questions

<details>
<summary>How do you prevent double charging when the client retries?</summary>

Require a client-generated idempotency key per logical payment, store it with a unique constraint in the same transaction as the payment, replay the stored response for duplicates, reject reuse with a different body, and forward the key to the PSP.

</details>

<details>
<summary>Why a double-entry ledger instead of a balance column?</summary>

Every transaction posts balanced debits and credits that sum to zero, entries are immutable, and balances are derived. This gives an audit trail, detects errors (non-zero sums) and makes corrections explicit compensating entries rather than silent overwrites.

</details>

<details>
<summary>The PSP call timed out. What do you do?</summary>

The outcome is unknown. Keep the payment in a processing state, retry with the same idempotency key or query the PSP by reference, and also rely on the webhook and a recovery job for stuck payments. Never issue a new charge with a new key until the first is known to have failed.

</details>

<details>
<summary>What is the difference between authorization and capture, and why does it matter?</summary>

Authorization reserves funds and confirms the card is valid; capture actually claims the money. Splitting them supports variable final amounts (hotels, fuel, ride-hailing) and cancelling without a refund via a void. Authorizations expire, so capture must happen in time.

</details>

<details>
<summary>What is reconciliation and why is it necessary?</summary>

A scheduled comparison of your ledger against PSP settlement reports and bank statements to find missing, duplicate or mismatched transactions caused by lost webhooks, bugs or PSP adjustments. Differences are fixed via compensating ledger entries and manual review.

</details>

<details>
<summary>How do you publish a "payment captured" event reliably?</summary>

Use a transactional outbox: write the event row in the same database transaction as the state change and let a relay or CDC process publish it to the broker. Consumers deduplicate by event id.

</details>

## Related

- [[idempotency-exactly-once]] for idempotency keys and delivery semantics
- [[distributed-transactions]] for sagas, 2PC and the outbox
- [[backend/transactions-isolation]] for isolation levels and row locking
- [[dbms/acid-and-transactions]] for ACID fundamentals
- [[backend/resilience-patterns]] for retries and circuit breakers
- [[design-ticket-booking]] for payment holds during checkout
- [[backend/api-security]] for webhook signing and secrets
- [[design-notification-system]] for receipts and alerts
