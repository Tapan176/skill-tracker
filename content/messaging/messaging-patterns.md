---
title: "Messaging patterns"
summary: "Reusable designs built on queues and topics: competing consumers, fan-out, request-reply, priority and delayed messages, claim check, transactional outbox and inbox, and saga messaging."
parent: messaging-fundamentals
order: 20
level: intermediate
tags: [messaging, patterns, outbox, saga]
updated: 2026-12-08
sources:
  - https://www.enterpriseintegrationpatterns.com/patterns/messaging/
  - https://microservices.io/patterns/data/transactional-outbox.html
  - https://microservices.io/patterns/data/saga.html
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check
  - https://www.rabbitmq.com/tutorials/tutorial-six-python
  - https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
---

## TL;DR

Most real messaging designs reuse a small set of patterns: **competing consumers** to scale work, **fan-out** to broadcast events, **request-reply** to get an answer back over a queue, **priority** and **delayed** messages for scheduling, **claim check** for large payloads, the **transactional outbox** and **inbox** to make database writes and message publishing consistent, and **sagas** to coordinate multi-service workflows without distributed transactions.

## Core idea

### Competing consumers

Several consumer instances read from the same queue and the broker gives each message to one of them. Throughput scales by adding instances. It also gives availability: if one dies, its unacked messages are redelivered to others.

```mermaid
flowchart LR
  P["Producers"] --> Q["Queue: jobs"]
  Q --> W1["Worker 1"]
  Q --> W2["Worker 2"]
  Q --> W3["Worker 3"]
```

Requirements: tasks must be independent, handlers idempotent (see [[delivery-guarantees]]), and you accept that **ordering is lost** across workers. Tune **prefetch** so one worker does not hoard a batch of slow jobs while others sit idle: with prefetch 1 the broker hands a job only after the previous is acked, which balances uneven job lengths ("fair dispatch"). In Kafka the same pattern is a consumer group, limited by the partition count.

### Fan-out (publish/subscribe)

One message goes to many independent consumers, each with its own queue so each can lag, fail and scale separately.

- RabbitMQ: a **fanout** or **topic exchange** with one queue per subscriber ([[rabbitmq]]).
- AWS: SNS topic with an SQS queue per subscriber ([[sns-eventbridge]]).
- Kafka: one consumer group per subscriber ([[kafka]]).

Combine with competing consumers: each subscriber's queue is itself worked by several instances. **Content-based routing** or **filtering** (topic routing keys, SNS filter policies, EventBridge rules) lets a subscriber receive only the subset it wants.

### Request-reply

Messaging is one-way, but sometimes the sender needs an answer (RPC over a queue). The requester sends a message with two headers: **reply-to** (a queue the responder should answer on) and a **correlation id** (to match the reply to the request). The responder publishes the result to the reply-to queue with the same correlation id.

```mermaid
sequenceDiagram
  participant C as Client
  participant RQ as Request queue
  participant S as Server
  participant PQ as Reply queue
  C->>RQ: request, reply_to=PQ, correlation_id=abc
  RQ->>S: deliver
  S->>PQ: response, correlation_id=abc
  PQ->>C: deliver and match abc
```

Use an exclusive, auto-deleted reply queue per client (RabbitMQ also supports direct reply-to, a pseudo-queue that avoids declaring one). NATS has request-reply built in with temporary inboxes ([[nats-jetstream]]). Always set a **timeout** on the client, because the reply may never come. If both sides are services you control and latency matters, plain HTTP or gRPC is usually simpler; use request-reply when you need broker buffering, load balancing across responders or protocol decoupling.

### Priority queues

Some messages should overtake others. Options:

- **Native priority**: RabbitMQ classic queues support `x-max-priority` (keep it small, 1 to 5, since each level has its own internal structure; quorum queues in 4.x support only a coarse high/normal distinction). ActiveMQ supports 0-9. SQS and Kafka have no per-message priority.
- **Separate queues per priority** (`jobs-high`, `jobs-low`) with workers that poll high first or a weighted split. Simple, predictable, works on every broker.

Beware **starvation**: a constant stream of high priority work can block low priority work forever; enforce a minimum share for low priority.

### Delayed and scheduled messages

Deliver a message later, for example "send reminder in 24 hours" or "retry in 30 seconds".

| Broker | Mechanism |
| --- | --- |
| SQS | `DelaySeconds` per queue or per message, up to 15 minutes; longer needs a scheduler |
| RabbitMQ | TTL plus dead-letter exchange trick, or the delayed-message-exchange plugin (limited, not recommended for large volumes) |
| Kafka | No native delay; use delay topics, a scheduler consuming and re-emitting, or timers in a stream processor |
| EventBridge | **Scheduler** for one-off and recurring schedules |
| NATS JetStream | Newer server releases add scheduled delivery; verify in the current docs before relying on it |

For long or numerous delays, store the due time in a database and have a poller enqueue what is due; it is easier to inspect and cancel.

### Claim check

Large payloads (images, documents, big JSON) hurt brokers: SQS had a 256 KiB message limit for years (raised to 1 MiB in 2025), Kafka defaults to roughly 1 MB per record, RabbitMQ prefers small messages. With a **claim check**, the producer uploads the payload to object storage (S3, GCS, Azure Blob) and sends only a small message with a reference (the "claim ticket"). The consumer fetches the payload using the reference.

```mermaid
flowchart LR
  P["Producer"] -->|"1 upload payload"| S3[("Object storage")]
  P -->|"2 send key and metadata"| Q["Queue"]
  Q -->|"3 deliver reference"| C["Consumer"]
  C -->|"4 fetch payload"| S3
```

Gotchas: clean up objects (lifecycle rules), secure access (pre-signed URLs with short expiry), and remember the payload write and the message send are two separate operations (upload first, then send; orphaned objects are cheaper than dangling references).

### The dual-write problem and the transactional outbox

A common requirement: update the database **and** publish an event. Doing both in code is a **dual write**, and it cannot be made atomic: if the DB commit succeeds and the publish fails (or the process dies between them), the system is inconsistent. Reversing the order has the mirror problem.

The **transactional outbox** solves it. In the same local database transaction as the business change, insert the event into an `outbox` table. A separate **relay** reads unpublished rows and publishes them to the broker, then marks them sent (or deletes them). Because the business row and the outbox row commit together, the event is recorded if and only if the change is.

```mermaid
flowchart LR
  A["Service"] -->|"one DB transaction"| DB[("Orders table plus Outbox table")]
  DB --> R["Relay: poller or CDC"]
  R --> B["Broker"]
  B --> C["Consumers"]
```

Two ways to build the relay:

1. **Polling publisher**: a loop does `SELECT ... FROM outbox WHERE sent_at IS NULL ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 100`, publishes, then marks rows sent. Simple, adds latency of the poll interval and load on the database.
2. **Change data capture (CDC)**: a tool such as **Debezium** tails the database's write-ahead log and streams outbox inserts to Kafka. Low latency, no polling, more infrastructure ([[kafka-ecosystem]]).

The relay can crash after publishing but before marking the row sent, so the outbox gives **at-least-once** publishing. Consumers must deduplicate.

### The inbox pattern

The mirror image on the consumer side. Each incoming message's id is inserted into an `inbox` (processed messages) table in the same transaction as the handler's database changes, protected by a unique constraint. A redelivery violates the constraint and is skipped. Outbox on the sender plus inbox on the receiver gives **effectively-once** processing end to end, between two databases and a broker.

### Saga messaging

A **saga** is a long-running business transaction made of local transactions in several services, each followed by a **compensating action** (an undo, e.g. "refund payment") if a later step fails. Messages carry the steps.

- **Choreography**: each service reacts to events and emits the next one; no central coordinator. `OrderPlaced` leads to payment, which emits `PaymentCaptured`, which leads to inventory, which emits `StockReserved` and so on. Simple for few steps; hard to see the whole flow as it grows.
- **Orchestration**: a coordinator (the saga orchestrator, or a workflow engine such as Temporal, AWS Step Functions) sends commands and listens for replies, tracks state, and issues compensations. Easier to reason about and monitor; the orchestrator is a new component.

```mermaid
sequenceDiagram
  participant O as Orchestrator
  participant P as Payment
  participant I as Inventory
  O->>P: ChargeCard
  P-->>O: Charged
  O->>I: ReserveStock
  I-->>O: OutOfStock
  O->>P: RefundCard
  P-->>O: Refunded
  Note over O: saga ends as failed with compensation
```

Sagas give **eventual consistency**, not isolation: other requests can see intermediate states, so design for it (for example "pending" statuses). Every step and compensation must be idempotent and retryable. See [[backend/ddd-cqrs-event-sourcing]] and [[system-design/distributed-transactions]] for the surrounding theory, and [[event-driven-architecture]] for choreography vs orchestration at system scale.

### Pattern summary

| Problem | Pattern | Key mechanism |
| --- | --- | --- |
| Process more work than one worker can | Competing consumers | One queue, many workers, prefetch |
| Many systems need the same event | Fan-out | Exchange or topic plus queue per subscriber |
| Need an answer over a queue | Request-reply | reply-to plus correlation id |
| Urgent work first | Priority | Native priority or separate queues |
| Do it later | Delayed message | Delay seconds, TTL plus DLX, scheduler |
| Message too big | Claim check | Payload in object storage |
| DB write plus publish must agree | Transactional outbox | Outbox table plus relay or CDC |
| Handle duplicates safely | Inbox | Unique processed-id in same transaction |
| Multi-service business flow | Saga | Local transactions plus compensations |

## Explained simply

A company mailroom. **Competing consumers** are several clerks taking letters from one pile. **Fan-out** is a photocopier that sends a copy of the memo to each department's tray. **Request-reply** is writing "reply to desk 7, reference ABC" on a letter. **Claim check** is leaving your big package at the front desk and sending a ticket number instead. The **outbox** is writing "also mail this letter" in the same ledger entry as the sale itself; a clerk later reads the ledger and mails whatever is marked. A **saga** is booking flight, hotel and car one by one, and cancelling the earlier ones if a later one fails.

## Example

### Outbox with polling relay (Python, PostgreSQL, RabbitMQ)

```sql
CREATE TABLE outbox (
  id          BIGSERIAL PRIMARY KEY,
  event_id    UUID NOT NULL UNIQUE,      -- also the consumer's dedup key
  topic       TEXT NOT NULL,
  payload     JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at     TIMESTAMPTZ
);
CREATE INDEX outbox_unsent ON outbox (id) WHERE sent_at IS NULL;
```

```python
import json, os, uuid, psycopg, pika

def place_order(conn, order):
    with conn.transaction():                       # one atomic commit
        conn.execute("INSERT INTO orders(id, total) VALUES (%s, %s)",
                     (order["id"], order["total"]))
        conn.execute(
            "INSERT INTO outbox(event_id, topic, payload) VALUES (%s, %s, %s)",
            (uuid.uuid4(), "order.placed", json.dumps(order)),
        )

def relay_once(conn, ch):
    with conn.transaction():
        rows = conn.execute(
            "SELECT id, event_id, topic, payload FROM outbox "
            "WHERE sent_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED"
        ).fetchall()
        for id_, event_id, topic, payload in rows:
            ch.basic_publish(
                exchange="events", routing_key=topic,
                body=json.dumps(payload),
                properties=pika.BasicProperties(message_id=str(event_id), delivery_mode=2),
            )
        # In production enable publisher confirms and check them before this UPDATE.
        if rows:
            conn.execute("UPDATE outbox SET sent_at = now() WHERE id = ANY(%s)",
                         ([r[0] for r in rows],))
```

If the relay dies after publishing but before the `UPDATE` commits, the rows are published again on restart. That is why the event carries `event_id` for the consumer's inbox. `FOR UPDATE SKIP LOCKED` lets several relay instances run without publishing the same rows concurrently, though strict ordering then needs one relay per ordering key.

### Request-reply with RabbitMQ (Node, amqplib)

```ts
import amqp from "amqplib";
import { randomUUID } from "node:crypto";

const conn = await amqp.connect(process.env.AMQP_URL!);
const ch = await conn.createChannel();
const { queue: replyQ } = await ch.assertQueue("", { exclusive: true }); // server-named

const correlationId = randomUUID();
const reply = new Promise<string>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout")), 5000);   // always time out
  ch.consume(replyQ, (m) => {
    if (m?.properties.correlationId === correlationId) {
      clearTimeout(timer);
      resolve(m.content.toString());
    }
  }, { noAck: true });
});

ch.sendToQueue("rpc.square", Buffer.from("7"), { correlationId, replyTo: replyQ });
console.log("result:", await reply);   // result: 49 (if a server is running)
```

### Claim check (Python, S3-style storage)

```python
import boto3, json, uuid
s3 = boto3.client("s3"); sqs = boto3.client("sqs")

def send_large(queue_url, bucket, data: bytes):
    key = f"claims/{uuid.uuid4()}"
    s3.put_object(Bucket=bucket, Key=key, Body=data)          # 1. upload first
    sqs.send_message(QueueUrl=queue_url,                       # 2. then send pointer
                     MessageBody=json.dumps({"bucket": bucket, "key": key, "size": len(data)}))
```

## Pitfalls

- **Dual writes without an outbox.** "Save then publish in a try block" will eventually lose or duplicate an event. Use the outbox or CDC.
- **Outbox table growth.** Delete or archive sent rows, or the polling query slows down.
- **Relay ordering.** Multiple concurrent relays can publish out of order; partition relays by aggregate id if order matters.
- **Competing consumers with order requirements.** Add a partition key or message group so one key goes to one worker.
- **Reply queues that leak.** One non-exclusive reply queue per request fills the broker; reuse one per client and match by correlation id.
- **Priorities that starve.** Always reserve capacity for low priority work.
- **Sagas without idempotent compensation.** A retry of "refund" must not refund twice, and "undo" may arrive before the thing it undoes.
- **Orphaned claim-check objects.** Use lifecycle expiry on the bucket so failed sends do not accumulate storage.

> **Note:** The outbox and inbox give effectively-once processing only when each side's database write and its message bookkeeping share one local transaction. They do not give distributed ACID transactions; sagas accept eventual consistency instead.

## Revision questions

<details>
<summary>What is the dual-write problem and how does the transactional outbox solve it?</summary>

Updating a database and publishing to a broker are two independent operations that cannot be committed atomically, so a crash between them leaves the system inconsistent. The outbox inserts the event into a table in the same local transaction as the business change; a relay (poller or CDC such as Debezium) later publishes it. The event exists if and only if the change committed, with at-least-once publishing.

</details>

<details>
<summary>Your relay can publish the same outbox row twice. How do consumers cope?</summary>

By being idempotent: each event carries a stable event id, and the consumer records processed ids in an inbox table with a unique constraint in the same transaction as its own writes. A duplicate violates the constraint and is skipped, then acked.

</details>

<details>
<summary>How does request-reply work over a message queue and what must you protect against?</summary>

The requester sends a message with reply-to (the queue to answer on) and a correlation id; the responder replies to that queue with the same correlation id. The requester matches replies by id. Protect with a client timeout, per-client (not per-request) reply queues, and handling of late or duplicate replies.

</details>

<details>
<summary>Choreography or orchestration for a saga: how do you decide?</summary>

Choreography (services react to each other's events) suits short flows with few participants and avoids a central component, but the overall flow becomes implicit and hard to monitor. Orchestration uses a coordinator with explicit state and compensations, which is easier to reason about, test and observe for longer or branching workflows, at the cost of another component and some coupling to it.

</details>

<details>
<summary>When would you use the claim check pattern, and what is its main risk?</summary>

When payloads exceed or strain broker limits or throughput, such as images or large documents. Store the payload in object storage and send a reference. Risks are orphaned objects, the extra hop and non-atomic upload plus send, and securing access to the stored object.

</details>

## Related

- [[messaging-fundamentals]] for the underlying queue, pub/sub and log models
- [[delivery-guarantees]] for idempotency, retries and DLQs these patterns rely on
- [[rabbitmq]] for exchanges that implement fan-out and routing
- [[sns-eventbridge]] for AWS fan-out and filtering
- [[kafka-ecosystem]] for Debezium and CDC-based outboxes
- [[event-driven-architecture]] for choreography, orchestration and event design
- [[system-design/distributed-transactions]] for 2PC, sagas and their trade-offs
- [[backend/ddd-cqrs-event-sourcing]] for domain events and event sourcing
