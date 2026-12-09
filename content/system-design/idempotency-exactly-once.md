---
title: "Idempotency, retries and exactly-once effects"
summary: "Why networks force duplicates, and how idempotency keys, dedupe tables, idempotent consumers, conditional writes, retries with backoff and jitter, and timeouts give exactly-once effects on top of at-least-once delivery."
parent: null
order: 90
level: advanced
tags: [system-design, idempotency, reliability, distributed-systems]
updated: 2026-12-09
sources:
  - https://docs.stripe.com/api/idempotent_requests
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
  - https://www.rfc-editor.org/rfc/rfc9110#name-idempotent-methods
  - https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
  - https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
  - https://sre.google/sre-book/addressing-cascading-failures/
---

## TL;DR

In a distributed system a caller that times out cannot know whether the work happened, so it must retry, and retries create duplicates. **Idempotency** means doing an operation twice has the same effect as doing it once. True exactly-once delivery is impossible over an unreliable network, but **at-least-once delivery plus idempotent processing** gives **exactly-once effects**. Retries themselves need exponential backoff, jitter, timeouts and budgets or they cause outages.

## Explained simply

### The problem, before any jargon

Your app asks a payment service to charge a customer 50 dollars. The request goes out, and then the connection drops before any answer comes back. What happened? There are three possibilities: the request never arrived, it arrived and the charge went through but the reply was lost, or it is still being processed. From the app's side these look identical. All you know is "no answer".

If you never try again, some customers are never charged (lost work). If you try again, some customers are charged twice (duplicates). Networks force this choice on every system that talks to another system, and no clever protocol removes it: you cannot guarantee a message is delivered exactly once over an unreliable network.

The way out is to stop trying to prevent duplicates from **arriving** and instead make duplicates **harmless** when they do. That property is called **idempotency**.

### The picture to keep in your head

Think of a lift button and a pizza app.

- You press the lift button for floor 5, nothing lights up, so you press again. The lift still goes to floor 5 once. Pressing twice has the same effect as pressing once: the operation is **idempotent**.
- A pizza app that places a new order on every tap of "Order" is not idempotent: three anxious taps, three pizzas.
- The fix for the pizza app is a **ticket number** created when you start the order. Every tap sends the same ticket number. The shop says "ticket 7781 is already paid, here is your receipt again". That ticket number is an **idempotency key**: a unique value the client generates once per logical operation and sends with every attempt, usually in an `Idempotency-Key` header.
- The shop's list of ticket numbers already handled is a **dedupe table** (deduplication table): the server saves each key with the result, so a repeat returns the saved result instead of redoing the work.

Three delivery promises come up constantly:

- **At-most-once**: send once and never retry. Duplicates are impossible, but work can be lost.
- **At-least-once**: retry until someone confirms. Nothing is lost, but duplicates happen.
- **Exactly-once effect**: at-least-once delivery combined with idempotent handling, so the visible result is as if it happened once. This is what payment systems and Kafka mean when they say "exactly-once".

Two related words: a **safe** operation changes nothing at all (an HTTP GET). An idempotent one may change state, but repeating it leaves the same final state (HTTP PUT and DELETE, or "set balance to 100"). "Add 10 to the balance", "send an email" and "charge a card" are not idempotent on their own.

### Step by step: one charge, a lost reply, and a retry

The account starts with a balance of 200. The client creates key `k-123` for "charge 50".

| Step | What happens | Key row in the server's table | Balance |
| --- | --- | --- | --- |
| 1 | Client sends charge 50 with key `k-123` | none yet | 200 |
| 2 | Server inserts the key with status `in_progress` and a hash (fingerprint) of the request body | `k-123, in_progress` | 200 |
| 3 | In the same database transaction, server deducts 50 and saves the response | `k-123, completed, {"charged": 50}` | 150 |
| 4 | The reply is lost on the way back; the client times out | unchanged | 150 |
| 5 | Client retries with the same key `k-123` | unchanged | 150 |
| 6 | Server's insert hits the existing key, finds `completed`, checks the body hash matches, and returns the saved response | unchanged | 150 |

The customer was charged once and the client finally got its answer. Three details make this safe:

1. **The key and the charge are saved in one transaction.** If they were in separate stores and the server crashed between them, the retry would find no key and charge again.
2. **The key is inserted atomically.** If two identical retries arrive at the same moment, only one insert succeeds. The other sees `in_progress` and gets `409 Conflict` (or waits), rather than both doing the work.
3. **A reused key with a different body is rejected.** Same key, different amount means a client bug, not a retry.

Keys are kept for a retention window (Stripe documents at least 24 hours) and then expire.

### Other ways to make an operation idempotent

- **Say the final state, not the change.** "Set seat 12 to user 7" can be repeated safely; "pick a seat for user 7" cannot.
- **Conditional writes.** `UPDATE ... WHERE version = 7` succeeds for only one of two duplicates.
- **Upserts.** `INSERT ... ON CONFLICT DO NOTHING` turns a duplicate insert into a no-op.
- **State machines.** An order may go from CREATED to PAID once; a second "paid" event finds it already PAID and is ignored.
- **Idempotent message consumers.** Message brokers usually deliver at-least-once, because a consumer can crash after doing the work but before acknowledging. The consumer records each message ID in a `processed_messages` table in the same transaction as its work; a redelivered message hits the unique constraint and is skipped.

### Retrying without causing an outage

Retries are only safe for idempotent (or keyed) operations, and even then they need limits, or a struggling service gets buried under its own clients.

- **Timeout first.** Without a timeout, a call can hang forever and the retry never starts.
- **Exponential backoff.** Wait longer each time: with a 100 ms base, the waits are capped at 100, 200, 400, 800 ms, up to a maximum such as 5 seconds.
- **Jitter.** Pick a random wait between 0 and that cap (**full jitter**), so thousands of clients that failed together do not all retry at the same instant (a **thundering herd**).
- **Retry only retryable errors.** Timeouts, 429 and 503 yes; 400, 401 and 404 never.
- **Retry at one layer only.** If service A calls B calls C, each with 3 attempts, a dead C receives up to 3 × 3 = 9 calls per original request.

### How to spot it

- An API that accepts an `Idempotency-Key` header, or a table keyed by request or message ID.
- Code that retries a POST or a payment call: ask whether it sends the same key every time.
- A consumer that writes its result and its "processed" marker in one transaction.
- Retry helpers with timeouts, exponential backoff, random jitter and a maximum attempt count.
- Anyone promising "exactly-once delivery": the accurate phrase is "at-least-once delivery with idempotent processing".

## Core idea

### The two generals in practice

A client sends "charge 50 dollars" and the connection drops. Three things might have happened: the request never arrived, it arrived and was processed but the response was lost, or it is still running. The client cannot tell them apart. Options:

- **At-most-once**: never retry. Lose work when requests fail.
- **At-least-once**: retry until acknowledged. Possible duplicates.
- **Exactly-once delivery**: not achievable in general (a consequence of the **Two Generals problem**, where two parties can never be certain a final message arrived).
- **Exactly-once effect (processing)**: at-least-once delivery combined with idempotent handling, so the visible result is as if it ran once. This is what real systems (Kafka transactions, Stripe, payments) mean by "exactly-once".

### Idempotent versus safe versus pure

- **Safe** methods do not change state (HTTP GET, HEAD, OPTIONS).
- **Idempotent** methods can change state but repeating them leaves the same final state: PUT, DELETE (HTTP spec, RFC 9110), `SET x = 5`, "mark order paid".
- **Not idempotent**: POST create, `x = x + 1`, "send an email", "charge a card".

Note that idempotent concerns the server state, not the response: a repeated DELETE may return 404 the second time, yet the state is the same.

### Making operations idempotent: the toolbox

1. **Natural idempotency.** Rephrase as absolute state: "set balance to X" or "assign seat 12 to user 7" instead of "add 10" or "pick a seat". Use PUT with a client-chosen ID instead of POST.
2. **Idempotency key.** The client generates a unique key (UUID, [[unique-id-generation]]) per logical operation and sends it in a header (`Idempotency-Key`, standardised in an IETF draft and popularised by Stripe). The server stores the key with the result; a repeated key returns the stored result instead of redoing the work.
3. **Dedupe table.** A table `processed_messages(message_id PRIMARY KEY)`. The consumer inserts the ID in the same transaction as its business change; a duplicate hits the unique constraint and is skipped.
4. **Conditional writes / optimistic concurrency.** `UPDATE ... WHERE version = 7` or DynamoDB condition expressions and compare-and-set. Only one of the duplicates succeeds.
5. **Upserts.** `INSERT ... ON CONFLICT DO NOTHING / UPDATE`, MERGE statements.
6. **State machines.** "Order may move CREATED to PAID once"; a second payment event finds state PAID and is ignored.
7. **Deterministic IDs.** Derive the ID from the content (UUID v5, hash of order ID plus step) so the same input always targets the same row.
8. **Downstream pass-through.** Pass your idempotency key to the payment provider, email service or other API, so the external effect is also deduplicated.

### Idempotency-key server flow

Key design points: the key is scoped (per user or API key), stores a hash of the request body (a same key with a different body is an error), and tracks status because two retries may arrive concurrently.

```mermaid
stateDiagram-v2
  [*] --> New: key not seen
  New --> InProgress: insert key atomically
  InProgress --> Completed: store response
  InProgress --> Failed: store error or release lock
  Completed --> Completed: replay stored response
  Failed --> InProgress: retry allowed
```

Steps: (1) atomically insert `(key, request_hash, status=in_progress)`; if the insert fails, read the row. (2) If completed and the hash matches, return the saved response. (3) If in progress, return `409 Conflict` or wait. (4) Otherwise do the work and, in the same transaction as the business change when possible, save the response. Keep keys for a retention window (Stripe documents at least 24 hours) and expire them.

The crucial detail is atomicity: if the side effect and the "done" record are in different stores, a crash between them re-creates the duplicate. Solutions: same database transaction, or the transactional outbox ([[distributed-transactions]]).

### Idempotent consumers (messaging)

Brokers deliver at-least-once by default (see [[messaging/delivery-guarantees]]). A consumer may crash after processing but before acknowledging, so the message returns. Patterns:

- **Dedupe by message ID** in the same transaction as the effect (inbox pattern).
- **Offset and effect together**: store the consumed offset in the same database transaction as the result.
- **Broker-level**: Kafka idempotent producers (sequence numbers per producer and partition) remove producer retry duplicates; Kafka transactions plus `read_committed` give exactly-once for consume-transform-produce inside Kafka ([[messaging/kafka-exactly-once]]). Effects outside Kafka (an HTTP call, an email) still need their own idempotency.
- **SQS FIFO** offers a deduplication ID within a 5-minute window; Standard queues are at-least-once.

### Retries done right

Retrying is only safe on idempotent operations (or keyed ones). Then control the retry itself:

- **Timeout first.** Every network call needs a timeout (connect and total). No timeout means threads pile up. Set it near the p99 latency of the dependency plus a margin, not 30 seconds by default.
- **Exponential backoff**: wait `base * 2^attempt` (100 ms, 200, 400, ...), capped at a maximum.
- **Jitter**: add randomness so thousands of clients do not retry in lockstep (**thundering herd**). Strategies from the AWS Architecture Blog: **full jitter** `sleep = random(0, min(cap, base * 2^n))`; **equal jitter** half fixed, half random; **decorrelated jitter** `sleep = min(cap, random(base, prev * 3))`. Full jitter performs well in their simulations.
- **Retry only retryable errors**: network errors, 429, 503, 504, deadlock/serialization failures. Never retry 400, 401, 404, or validation errors.
- **Limit attempts and use a retry budget**: allow retries up to, say, 10% of requests, so a failing dependency is not hit with 3x load. In layered services retries multiply (3 layers with 3 tries = 27 calls): retry at one layer only.
- **Respect `Retry-After`** headers.
- **Circuit breaker**: after repeated failures stop calling for a cooldown (see [[backend/resilience-patterns]]).
- **Deadlines propagate**: pass the remaining time budget downstream (gRPC deadlines) so work stops when the caller has given up.
- **Hedged requests**: send a second request after the p95 delay and take the first answer; only safe for idempotent reads and costs extra load.

### Types of delivery and processing semantics

| Semantics | Mechanism | Failure result | Use when |
| --- | --- | --- | --- |
| At-most-once | Send once, ack before processing | Lost work | Metrics, logs where loss is acceptable |
| At-least-once | Retry until ack, ack after processing | Duplicates | Default for reliable systems |
| Exactly-once delivery | Not achievable generally | n/a | Do not promise it |
| Effectively-once (exactly-once effect) | At-least-once + idempotent handler or transactional commit | One visible effect | Payments, orders, inventory |
| Transactional exactly-once (within one system) | Kafka transactions, database transactions | Atomic commit or abort | Stream processing inside Kafka |

## Example

### Idempotent payment endpoint (Python, PostgreSQL)

```python
import hashlib, json
import psycopg  # psycopg 3

def charge(conn, user_id, key, body):
    req_hash = hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
    with conn.transaction():
        row = conn.execute(
            """INSERT INTO idempotency_keys (user_id, key, request_hash, status)
               VALUES (%s, %s, %s, 'in_progress')
               ON CONFLICT (user_id, key) DO NOTHING
               RETURNING 1""", (user_id, key, req_hash)).fetchone()
        if row is None:  # key already exists
            saved = conn.execute(
                "SELECT request_hash, status, response FROM idempotency_keys "
                "WHERE user_id=%s AND key=%s FOR UPDATE", (user_id, key)).fetchone()
            if saved[0] != req_hash:
                return 422, {"error": "key reused with different body"}
            if saved[1] == "completed":
                return 200, saved[2]          # replay the stored response
            return 409, {"error": "request in progress"}
        # first time: do the work in the same transaction
        conn.execute("UPDATE accounts SET balance = balance - %s WHERE id = %s",
                     (body["amount"], user_id))
        resp = {"status": "charged", "amount": body["amount"]}
        conn.execute("UPDATE idempotency_keys SET status='completed', response=%s "
                     "WHERE user_id=%s AND key=%s", (json.dumps(resp), user_id, key))
        return 200, resp
```

Retrying with the same key returns the same JSON and the balance drops once.

### Retry with full jitter (TypeScript)

```ts
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 5, baseMs = 100, capMs = 5000): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const retryable = err.status === 429 || err.status === 503 || err.code === "ETIMEDOUT";
      if (!retryable || attempt + 1 >= maxAttempts) throw err;
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      const sleep = Math.random() * ceiling; // full jitter: uniform in [0, ceiling)
      await new Promise((r) => setTimeout(r, sleep));
    }
  }
}
// Use with a timeout per attempt, e.g. fetch(url, { signal: AbortSignal.timeout(2000) })
```

### Dedupe-table consumer

```sql
BEGIN;
INSERT INTO processed_messages (message_id) VALUES ($1);   -- fails on duplicate
UPDATE inventory SET qty = qty - 1 WHERE sku = $2;         -- business effect
COMMIT;                                                    -- both or neither
```

A duplicate raises a unique-violation error; the consumer catches it, rolls back and acknowledges the message.

## Pitfalls

- Recording the idempotency key after the side effect in a separate store: a crash in between allows a double effect.
- Ignoring concurrent duplicates. Two identical requests arriving together both pass a "check then insert" read; use an atomic insert or lock.
- Retrying non-idempotent calls blindly, or retrying at every layer, multiplying load (retry amplification).
- Backoff without jitter, which keeps clients synchronised.
- Missing or huge timeouts, so retries never start or threads are exhausted.
- Keys that never expire (unbounded storage) or expire too soon (retries after TTL double-charge).
- Key reuse with a different payload accepted silently; reject it.
- Treating Kafka "exactly-once" as covering external side effects such as emails or HTTP calls.

> **Note:** Do not say "exactly-once delivery" in an interview without qualification. Say "at-least-once delivery with idempotent processing, giving exactly-once effects".

## Revision questions

<details>
<summary>Why is exactly-once delivery impossible, and what do systems do instead?</summary>

A sender cannot distinguish a lost request from a lost acknowledgement, so it must either risk loss (at-most-once) or risk duplicates (at-least-once). Systems choose at-least-once and make the receiver idempotent via keys, dedupe tables or transactions, achieving exactly-once effects.

</details>

<details>
<summary>Design idempotency for a payments POST endpoint.</summary>

The client sends a unique Idempotency-Key. The server atomically inserts the key with a request hash and in-progress status, performs the charge and stores the response in one transaction, and returns the stored response for repeats. A different body with the same key gets an error, concurrent duplicates get 409 or wait, keys expire after a retention window, and the key is passed to the payment provider.

</details>

<details>
<summary>Which HTTP methods are idempotent, and does that mean the response is identical each time?</summary>

GET, HEAD, OPTIONS, PUT, DELETE (and TRACE) are idempotent per RFC 9110; POST and PATCH are not by default. Idempotency refers to the resulting server state, not the response: a second DELETE may return 404 while the state is unchanged.

</details>

<details>
<summary>Explain exponential backoff with jitter and why jitter matters.</summary>

Wait base times 2 to the attempt number, capped, between retries. Without randomness all clients that failed together retry together, producing synchronised spikes. Full jitter picks a uniform random delay between 0 and the capped exponential value, spreading load and letting the dependency recover.

</details>

<details>
<summary>A service calls B, which calls C, each with 3 retries. C is down. What happens, and how do you prevent it?</summary>

Retries multiply: up to 3 x 3 = 9 calls to C per original request, and B ties up threads waiting, which can cascade. Retry at one layer only, use retry budgets, timeouts that shrink with propagated deadlines, circuit breakers and load shedding.

</details>

<details>
<summary>How does an idempotent consumer handle a message redelivered after a crash?</summary>

It records the message ID (or offset) in the same transaction as the business effect. On redelivery the unique constraint or ID check detects the duplicate, the consumer skips the work and acknowledges. If the effect is external, it passes a deterministic idempotency key to that system.

</details>

## Related

- [[distributed-transactions]] for the outbox and sagas that need idempotent steps
- [[unique-id-generation]] for generating idempotency keys
- [[messaging/delivery-guarantees]] for broker delivery semantics
- [[messaging/kafka-exactly-once]] for Kafka idempotent producers and transactions
- [[backend/resilience-patterns]] for circuit breakers, bulkheads and timeouts
- [[backend/transactions-isolation]] for the database transactions used in dedupe
- [[design-payment-system]] for idempotency in a full design
- [[backend/rest-api-design]] for method semantics
