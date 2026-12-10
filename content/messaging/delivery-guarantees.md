---
title: "Delivery guarantees and ordering"
summary: "At-most-once, at-least-once and exactly-once delivery, how acks and redelivery work, where ordering holds and breaks, idempotent consumers, poison messages, dead-letter queues, retries and backpressure."
parent: messaging-fundamentals
order: 10
level: intermediate
tags: [messaging, reliability, idempotency, ordering]
updated: 2026-12-09
sources:
  - https://kafka.apache.org/documentation/#semantics
  - https://www.rabbitmq.com/docs/confirms
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
  - https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
  - https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/
---

## TL;DR

Networks and processes fail, so a sender can never be sure whether a message arrived. Brokers therefore pick between **at-most-once** (may lose, never duplicates), **at-least-once** (never loses, may duplicate) and **exactly-once** (the effect happens once, achievable only within a controlled boundary). In practice you run at-least-once delivery and make consumers **idempotent**, order only where the broker guarantees it, and send repeatedly failing messages to a **dead-letter queue**.

## Explained simply

### The problem, before any jargon

A program (the **producer**) sends a message through a **broker** (the middleman server that holds messages) to another program (the **consumer**). Now ask: how many times does the consumer see the message? You would like "exactly once". But computers and networks fail at awkward moments, and there is one situation nobody can fully escape: the consumer does the work, then crashes before telling the broker it is finished. The broker cannot tell "the consumer never got it" from "the consumer did the work but the confirmation was lost". Whatever it does next is a gamble.

That gamble gives three standard options, called **delivery guarantees**. Understanding them explains why almost every messaging system asks you to write consumers that can safely see the same message twice.

### The picture to keep in your head

You mail a parcel and ask for a signed receipt. The receipt never comes back. You cannot tell whether the parcel was lost or only the receipt was. You have three choices.

- **Never resend** (**at-most-once**). The parcel arrives zero or one times. If it was lost, it stays lost. Fine for things like metrics, where missing one reading does not matter.
- **Resend until you get a receipt** (**at-least-once**). The parcel arrives one or more times. Nothing is lost, but the recipient may get two. This is the default for almost all business messaging.
- **Ask the recipient to keep a list of parcel numbers and throw away repeats.** The effect happens once even though the parcel may arrive twice. This is **exactly-once processing** (also called effectively-once). The recipient's list is what makes it work, and a consumer built this way is **idempotent**: doing the same thing twice has the same result as doing it once.

An **ack** (acknowledgement) is the signed receipt: the consumer telling the broker "this one is handled". Different systems spell it differently: RabbitMQ `basic.ack`, Kafka committing an **offset** (a bookmark meaning "everything before here is done"), SQS deleting the message.

Where the analogy breaks: true exactly-once *delivery* between two arbitrary systems is impossible (the unsolvable receipt problem above). Products that advertise it only guarantee it inside their own boundary, for example Kafka plus its own transactions.

### Step by step: the crash that creates a duplicate

Take a consumer that adds money to a bank balance when it receives a message `M` with id `msg-7` and amount 100. The starting balance is 500.

1. Broker delivers `M` to the consumer.
2. The consumer writes to the database: balance becomes 600.
3. The consumer crashes before sending the ack.
4. The broker never saw an ack, so after a timeout it delivers `M` again.
5. A naive consumer adds 100 again: balance 700. Wrong.

Now the fix, an **inbox** (dedup) table. The consumer, in one database transaction, does two things: insert `msg-7` into a `processed_messages` table (with a unique key), and update the balance.

1. First delivery: the insert succeeds, the balance becomes 600, the transaction commits. The consumer crashes before acking.
2. Redelivery: the insert of `msg-7` hits the unique key and does nothing, so the consumer knows it is a duplicate, skips the update and just acks.
3. Balance stays at 600.

Because the dedup row and the balance change commit together, they cannot disagree. The id must come from the **producer** (or from business data such as an order id), not from the broker, because a producer retry creates a new broker-level message with a different broker id.

### Ordering, and why it costs parallelism

**Ordering** means consumers see messages in the order they were sent. Guarantees are always limited to a scope:

- Kafka orders within a **partition** (one lane of the topic).
- SQS FIFO orders within a **message group id**.
- SQS standard queues give no ordering promise.

The reason: if two workers take messages 1 and 2 at the same time, message 2 may finish first. So order needs one reader at a time per ordering key. The trick used everywhere is to order *within a key* (all events of `order-17`) and run different keys in parallel. A very busy key (a "hot key") then limits throughput to one consumer. If you cannot guarantee order, put a version number in each event and ignore anything older than what you have applied.

### Retries, poison messages and dead-letter queues

- **Retry only temporary failures** (timeouts, 503 errors). Do not retry permanent ones (corrupt data) ever.
- Wait longer after each failure: **exponential backoff**, such as 200 ms, 400 ms, 800 ms. Add **jitter** (a random amount) so many failed clients do not all retry at the same instant and overload the recovering service.
- A **poison message** is one that always fails, for example malformed JSON. If it is retried forever it can block the queue. After a maximum number of attempts, move it to a **dead-letter queue (DLQ)**, a side queue where engineers inspect it, fix the cause and **redrive** (replay) it. Treat the DLQ like a pager: alert when it is not empty.
- **Backpressure** is slowing producers down when consumers cannot keep up, for example with a maximum queue length or a limit on unacked messages per consumer. Without it, queues grow until memory or disk runs out.

### How to spot it

- Your handler does something that must not happen twice (charge a card, send an email, add to a balance): make it idempotent, with a dedup table, a conditional update (`WHERE version = ...`) or an idempotency key sent to the other service.
- You ack first and process afterwards: you have chosen at-most-once and will lose messages on a crash.
- You see "the same message processed twice" in logs: a visibility timeout (SQS) or ack timeout was shorter than the processing time, or a crash happened between work and ack ([[amazon-sqs]]).
- Someone says "we have exactly-once": ask "between which two systems, and what about side effects outside them?" See [[kafka-exactly-once]].
- Messages arrive out of order after a retry: a retried message comes after later ones, so use sequence numbers or per-key serial processing.

## Core idea

### Why delivery is hard

A consumer receives a message, does some work (writes to a database, calls an API) and then acknowledges. A crash can happen between any two of these steps.

```mermaid
sequenceDiagram
  participant B as Broker
  participant C as Consumer
  participant D as Database
  B->>C: deliver message M
  C->>D: write result
  Note over C: crash here means M was processed but not acked
  C-->>B: ack M
  Note over B: no ack arrives so M is redelivered
```

If the consumer crashes after the write but before the ack, the broker (which never saw the ack) redelivers M. The write happens twice. If you ack first and crash before the write, the work is lost. There is no ordering of "do work" and "ack" that is safe against both. That is the root of every guarantee below. The same problem exists on the publish side: if the producer sends and the network drops the broker's confirmation, the producer cannot know whether to resend.

### The three guarantees

| Guarantee | Meaning | How it is built | Failure mode | Typical use |
| --- | --- | --- | --- | --- |
| **At-most-once** | Delivered zero or one times | Ack (or commit the offset) before processing; no retries on publish | Message lost if the consumer crashes after ack | Metrics, telemetry, best-effort notifications |
| **At-least-once** | Delivered one or more times | Ack after processing; retry on timeout | Duplicates | Default for almost all business messaging |
| **Exactly-once** | The processing effect happens once | At-least-once plus deduplication or transactions inside one system | Only holds inside the boundary | Stream processing in Kafka, SQS FIFO dedup, DB-backed consumers |

**Exactly-once delivery** across arbitrary systems is impossible (it reduces to the Two Generals problem). What products sell as "exactly-once" is **exactly-once processing** or **effectively-once**: duplicates may be delivered, but they are detected and discarded, or their effects are made atomic with the offset commit. Examples: Kafka's idempotent producer plus transactions ([[kafka-exactly-once]]), SQS FIFO's five-minute deduplication window ([[amazon-sqs]]). Once your consumer calls an external API or sends an email, the broker can no longer help; you need idempotency.

### Acknowledgements

An **ack** tells the broker a message was handled. The details differ per system:

- **RabbitMQ**: consumer sends `basic.ack` per delivery tag, or `basic.nack`/`basic.reject` with `requeue` true or false. If the channel closes without an ack, unacked messages are requeued. With **auto-ack** the broker considers a message handled the moment it is sent: at-most-once. See [[rabbitmq-reliability]].
- **SQS**: there is no explicit ack. You **delete** the message. If you do not delete it before the **visibility timeout** expires, it becomes visible again and is redelivered. See [[amazon-sqs]].
- **Kafka**: you **commit an offset**, meaning "everything before this is done". Commit after processing for at-least-once, before for at-most-once. See [[kafka-producers-consumers]].
- **NATS JetStream**: `Ack`, `Nak`, `InProgress`, `Term`, with an `AckWait` timer. See [[nats-jetstream]].

The producer side has its own ack: **publisher confirms** (RabbitMQ), `acks=all` (Kafka), the `SendMessage` response (SQS). Without waiting for these, a "send" may silently vanish.

### Redelivery and retries

When a message fails or an ack never arrives, the broker redelivers it, either immediately, after a timeout, or after a delay you configure. Retries need care:

- **Immediate requeue loops**: a failing message goes to the head of the queue, fails again, repeat. The consumer burns CPU and blocks later messages.
- **Exponential backoff with jitter**: wait `base * 2^attempt` plus random jitter, up to a cap. Jitter prevents all failed messages from retrying in lockstep (a thundering herd).
- **Retry topics or delay queues**: publish the failed message to a delayed queue (`retry-30s`, `retry-5m`) that feeds back into the main queue. Brokers without per-message delay (RabbitMQ, Kafka) emulate it with TTL queues or separate topics; SQS has native `DelaySeconds` and a settable visibility timeout.
- **Max attempts**: after N tries, stop and dead-letter.

Separate **transient** failures (timeout, 503, deadlock; retry) from **permanent** ones (malformed payload, validation error; dead-letter immediately).

### Ordering

**Ordering** means consumers see messages in the order they were produced. Guarantees are always scoped:

| System | Ordering scope | What breaks it |
| --- | --- | --- |
| RabbitMQ classic/quorum queue | Per queue, per publishing channel, for a single consumer | Multiple consumers, requeue after nack, priorities |
| Kafka | Per partition | Different partitions, retries without idempotence when `max.in.flight` is above 1 (safe with idempotent producer up to 5) |
| SQS standard | Best effort only | Always |
| SQS FIFO | Per **message group id** | Different groups; a failed message blocks only its group |
| NATS JetStream | Per stream, per consumer in sequence | Multiple pull workers with out-of-order acks |
| SNS standard | None; SNS FIFO per message group | |

Two ideas explain all of these:

1. **Ordering needs a single sequential reader per ordering key.** If two workers take messages 1 and 2 concurrently, 2 may finish first.
2. **Parallelism and ordering trade off.** The trick used by Kafka partitions and SQS message groups is to order only *within a key* (all events for `order-17`) and parallelise *across* keys.

```mermaid
flowchart LR
  P["Producer"] -->|"key = order-17"| P1["Partition 1: events of order-17 in order"]
  P -->|"key = order-42"| P2["Partition 2: events of order-42 in order"]
  P1 --> W1["Worker 1"]
  P2 --> W2["Worker 2"]
```

If you cannot guarantee order, make the consumer tolerant: carry a **version or sequence number** in each event and ignore anything older than what you have already applied ("last write wins" by version, not by arrival).

### Idempotent consumers

An operation is **idempotent** if applying it twice has the same effect as once. Since at-least-once means duplicates, every consumer should be idempotent. Techniques:

1. **Naturally idempotent operations**: "set status to shipped" instead of "increment counter".
2. **Deduplication table**: record each processed `message_id` in the same database transaction as the business effect, with a unique constraint. A duplicate insert fails, so you skip the work. This is the **inbox pattern** ([[messaging-patterns]]).
3. **Conditional writes**: `UPDATE ... WHERE version = :expected`.
4. **Idempotency keys on outbound calls**: pass a stable key (the message id) to the payment provider so retries do not charge twice. See [[system-design/idempotency-exactly-once]].

The id must be assigned by the **producer** (or derived from business data), not by the broker, because a producer retry creates a new broker-level message with a different broker id but the same logical event.

### Poison messages and dead-letter queues

A **poison message** is one that always fails: corrupt JSON, a reference to a deleted row, a bug triggered by one payload. Without handling, it is redelivered forever and can block a queue (head-of-line blocking) or a partition.

A **dead-letter queue (DLQ)** is a side queue where messages go after exceeding a retry limit, being rejected, expiring or overflowing the queue. Engineers inspect them, fix the bug or data, and **redrive** (replay) them into the main queue.

- RabbitMQ: dead-letter exchange (DLX) and quorum-queue `delivery-limit`.
- SQS: `RedrivePolicy` with `maxReceiveCount`, plus a console/API redrive.
- Kafka: no built-in DLQ; consumers (or Kafka Connect, Spring) publish to a `*.DLT` topic themselves.
- JetStream: `MaxDeliver` plus advisories you subscribe to.

Operate a DLQ like a pager, not a graveyard: alert when it is non-empty, store the failure reason and original headers, and set retention longer than your on-call response time (SQS: DLQ retention counts from the original enqueue timestamp, so keep it long).

### Backpressure and flow control

**Backpressure** is any mechanism that slows producers when consumers or the broker cannot keep up. Without it, queues grow until memory or disk runs out.

- **Bounded queues**: max length or max bytes with an overflow policy (RabbitMQ `reject-publish` blocks producers; `drop-head` discards the oldest).
- **Prefetch / in-flight limits**: cap unacked messages per consumer.
- **Pull-based consumption**: consumers fetch only what they can process.
- **Broker protection**: RabbitMQ raises memory and disk alarms that block publishing connections; Kafka relies on quotas and `buffer.memory`/`max.block.ms` on the producer.
- **Autoscale on queue depth or age** (the age of the oldest message is often the better signal than depth).

## Example

### Idempotent consumer with a dedup table (Python, PostgreSQL)

```python
import psycopg  # pip install "psycopg[binary]"

def handle(msg, conn):
    """msg has a producer-assigned msg['id']; returns True to ack."""
    with conn.transaction():
        # The unique primary key makes a duplicate insert a no-op.
        cur = conn.execute(
            "INSERT INTO processed_messages(id) VALUES (%s) ON CONFLICT DO NOTHING",
            (msg["id"],),
        )
        if cur.rowcount == 0:
            return True            # duplicate: already processed, just ack
        conn.execute(
            "UPDATE accounts SET balance = balance + %s WHERE id = %s",
            (msg["amount"], msg["account_id"]),
        )
    return True                    # commit happened; now safe to ack
```

The dedup row and the balance update commit atomically. If the consumer crashes before the ack, the redelivery hits `ON CONFLICT` and is skipped. Complexity note: one extra indexed insert per message; purge old ids after the longest possible redelivery window.

### Retry with exponential backoff and jitter (TypeScript)

```ts
// Delay in ms for attempt n (0-based): "full jitter" strategy
function backoff(attempt: number, baseMs = 200, capMs = 30_000): number {
  const exp = Math.min(capMs, baseMs * 2 ** attempt);
  return Math.floor(Math.random() * exp); // uniform in [0, exp)
}

async function processWithRetry(msg: Msg, maxAttempts = 5): Promise<"ok" | "dead"> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await handle(msg);
      return "ok";
    } catch (err) {
      if (isPermanent(err)) break;               // do not retry bad input
      await new Promise(r => setTimeout(r, backoff(attempt)));
    }
  }
  await publishToDlq(msg);                       // park it for humans
  return "dead";
}
```

Sleeping inside a consumer holds the message and its prefetch slot. For long delays prefer a delay queue or a broker-level delayed redelivery instead of sleeping.

### Worked numbers: visibility timeout and duplicates (illustrative)

An SQS standard queue has a 30 s visibility timeout. A consumer receives a message at t=0 and a slow downstream call makes it take 45 s. At t=30 the message reappears and a second consumer starts the same work. Both finish; the same business action ran twice. Fixes: set the timeout above the p99 processing time (or extend it with `ChangeMessageVisibility` while working) and still make the handler idempotent.

## Pitfalls

- **Acking before the work is durable.** Auto-ack and "commit offset first" convert at-least-once into at-most-once and lose data on a crash.
- **Believing a vendor's "exactly-once" covers your side effects.** Emails, HTTP calls and writes to other databases sit outside the broker's transaction boundary.
- **Using the broker's message id as the dedup key.** Producer retries produce a new broker id; use a producer-generated business id.
- **Infinite requeue.** `nack` with `requeue=true` on a poison message loops forever. Use a retry limit and a DLQ.
- **Assuming order survives retries.** A retried message arrives after later ones. Use sequence numbers or per-key serial processing.
- **Hot keys.** Ordering by key sends all of a busy key to one partition or group, capping its throughput at one consumer.
- **An unmonitored DLQ.** Messages sit there until retention deletes them and the data is gone.
- **Dedup windows shorter than redelivery windows.** SQS FIFO dedups for only 5 minutes; a retry after 10 minutes is accepted as new.

> **Note:** Whenever someone says "we use exactly-once", ask "between which two systems, and what happens to side effects outside them?" The answer is almost always "within the broker plus a transactional sink".

## Revision questions

<details>
<summary>Why is exactly-once delivery considered impossible, and what do systems offer instead?</summary>

A sender cannot distinguish a lost message from a lost acknowledgement, so it must either resend (risking duplicates) or not (risking loss). Systems instead provide exactly-once processing: at-least-once delivery combined with deduplication (idempotent producer, dedup ids) or atomic commit of the output and the input offset in one transaction, valid only inside a controlled boundary.

</details>

<details>
<summary>Your consumer writes to a database and then acks. It crashes between the two. What happens and how do you make it safe?</summary>

The broker redelivers, so the write is attempted twice. Make the handler idempotent: store the producer-assigned message id with a unique constraint in the same transaction as the write (inbox/dedup table), or use a naturally idempotent or conditional update, then ack.

</details>

<details>
<summary>How do Kafka and SQS FIFO give ordering while still allowing parallelism?</summary>

They scope ordering to a key. Kafka orders within a partition and routes the same key to the same partition; SQS FIFO orders within a message group id. Different keys or groups are processed in parallel by different consumers, while one consumer at a time handles each key so order is preserved.

</details>

<details>
<summary>What is a poison message and how do you handle it?</summary>

A message that deterministically fails processing. Without limits it is redelivered endlessly and may block a queue or partition. Cap attempts (maxReceiveCount, delivery-limit, MaxDeliver), classify permanent vs transient errors, route to a dead-letter queue with the failure reason, alert, then fix and redrive.

</details>

<details>
<summary>Why add jitter to exponential backoff?</summary>

Without jitter, all clients that failed together retry at the same instants and re-overload the recovering service in synchronized waves. Randomising each delay spreads retries out and improves recovery.

</details>

<details>
<summary>What does backpressure mean in a messaging system, and name two mechanisms.</summary>

Slowing or blocking producers when consumers or the broker cannot keep up so queues do not grow without bound. Mechanisms include bounded queue length with reject-publish, prefetch limits on consumers, pull-based fetching, broker memory and disk alarms, and producer-side buffer limits.

</details>

## Related

- [[messaging-fundamentals]] for the queue, pub/sub and log models
- [[messaging-patterns]] for the outbox, inbox and saga patterns that build on these guarantees
- [[rabbitmq-reliability]] for acks, confirms and quorum queues
- [[kafka-exactly-once]] for idempotent producers and transactions
- [[amazon-sqs]] for visibility timeouts, FIFO and redrive
- [[system-design/idempotency-exactly-once]] for the system-design view of idempotency
- [[backend/resilience-patterns]] for retries, timeouts and circuit breakers
- [[backend/message-queues]] for the application-level overview
