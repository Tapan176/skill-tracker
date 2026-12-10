---
title: "Message queues and async processing"
summary: "Moving slow or unreliable work out of the request path: queues vs logs (streams), RabbitMQ, Kafka and SQS, delivery guarantees, acknowledgements, retries with backoff, dead-letter queues, idempotent consumers and the outbox pattern."
parent: null
order: 70
level: advanced
tags: [backend]
updated: 2026-12-09
sources:
  - https://www.rabbitmq.com/tutorials/tutorial-two-python
  - https://www.rabbitmq.com/docs/reliability
  - https://www.rabbitmq.com/docs/quorum-queues
  - https://kafka.apache.org/documentation/#design
  - https://kafka.apache.org/documentation/#semantics
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
  - https://microservices.io/patterns/data/transactional-outbox.html
---

## TL;DR

A **message queue** lets one part of a system (the **producer**) hand off work to another (the **consumer**) without waiting for it to finish. This keeps requests fast, smooths out traffic spikes and lets services fail independently. Classic **queues** (RabbitMQ, SQS) deliver each message to one worker and delete it once acknowledged; **logs/streams** (Kafka) keep an ordered history that many consumer groups read at their own pace. In practice delivery is **at least once**, so consumers must be **idempotent**, retries need **backoff**, poison messages go to a **dead-letter queue**, and the **outbox pattern** keeps database writes and published events in sync.

## Explained simply

### The problem, before any jargon

A user clicks "Sign up". Your server saves the account and then sends a welcome email through an email provider. If the provider takes 3 seconds, the user waits 3 seconds. If the provider is down, the sign-up fails, even though the part the user cares about (their account) worked fine. Now imagine a sale where 10,000 orders arrive in one minute and each must call a slow warehouse system: the warehouse is flooded, and so is your server.

The common fix is to stop doing slow or unreliable work *while the user waits*. The server writes down "this needs doing" somewhere safe, replies straight away, and a separate program does the work shortly afterwards. That "somewhere safe" is a **message queue**, and doing work later rather than during the request is **asynchronous** processing.

### The picture to keep in your head

Think of a busy restaurant kitchen.

- The waiter takes an order and pins a ticket on the rail instead of standing in the kitchen until the dish is cooked. The waiter is the **producer**: the code that creates work. The ticket is a **message**: a small piece of data (usually JSON) describing what to do, plus an id.
- The rail is the **queue**, where messages wait. The system that owns the rail, stores tickets safely and hands them out is the **broker** (RabbitMQ, Kafka or Amazon SQS, for example).
- Cooks take tickets one at a time. Each cook is a **consumer** or **worker**. Several cooks share one rail and each ticket goes to exactly one of them; on a busy night you add cooks. That is the **competing consumers** pattern.
- A cook spikes the ticket only when the dish is plated. That spike is the **acknowledgement** (**ack**): "I finished this, you can forget it". If a cook drops the dish or walks out mid-order, the ticket goes back on the rail for someone else. That is **redelivery**.
- A ticket the kitchen simply cannot make ("dish not on the menu") goes into a separate tray for the manager instead of blocking the rail. That tray is the **dead-letter queue (DLQ)**, and the problem ticket is a **poison message**.
- The number of tickets waiting is the **backlog**. A long rail on a busy night is fine, as long as someone notices when it keeps growing.

Where the analogy changes: **Kafka** works less like a rail and more like a recorded order book that is never torn up. Messages are appended to an ordered **log** and kept for a set **retention** period (say 7 days) whether or not anyone read them. Each team (billing, analytics) is a **consumer group** with its own bookmark, called an **offset**, and can even rewind to replay old messages. A queue deletes a ticket once it is acked; a log keeps it.

### Step by step: one welcome email, with a crash

Setup: an API, a queue, a worker, and a database table `processed_messages` with a unique id column.

1. **User signs up.** The API saves the user and puts a message on the queue: `{"id": "msg-81", "type": "SendWelcomeEmail", "user": 42}`. It replies "Welcome!" to the user in milliseconds.
2. **Worker A receives msg-81.** The broker marks it as in flight. In SQS it becomes invisible to other workers for the **visibility timeout**, say 60 seconds.
3. **Worker A sends the email.** The email provider accepts it.
4. **Worker A crashes** before it acks. The broker cannot tell whether the work happened.
5. **Redelivery.** After the timeout (or, in RabbitMQ, when Worker A's connection drops), msg-81 is handed to Worker B.
6. **Worker B checks before acting.** It tries to insert `msg-81` into `processed_messages`. Had Worker A recorded it (in the same database transaction as its work), the insert would hit the unique constraint, Worker B would know it is a duplicate, skip the work and ack. Here Worker A crashed before recording, so the insert succeeds and Worker B sends the email again.
7. **Worker B acks.** The message is removed.

| Step | Message state | Emails sent |
| --- | --- | --- |
| 1 | queued | 0 |
| 2 to 3 | in flight with Worker A | 1 |
| 5 | queued again, then in flight with Worker B | 1 |
| 6 to 7 | acked and removed | 2 |

The lesson: the broker can promise the message will be delivered **at least once**, not exactly once. Duplicates will happen, so a consumer must be **idempotent**, meaning that processing the same message twice has the same effect as once. For email, the clean fix is to pass the message id as an **idempotency key** to the email provider so *it* drops the duplicate. For database work, record the message id in the same transaction as the work.

### When work fails: retries and the dead-letter queue

If the email provider returns "service unavailable", the worker does not ack and the message is retried. Retries should wait longer each time, such as 1, 2, 4 and 8 seconds, plus a small random extra (**jitter**) so a thousand workers do not all retry in the same instant. That is **exponential backoff**. Retry only temporary failures; a message with invalid data will never succeed. After a set number of attempts, the message moves to the DLQ, an alert fires, someone fixes the cause, and the messages are re-published (**redriven**).

### Saving and announcing together: the outbox

A service often has to update its database *and* publish an event such as "order created". Done as two separate steps, a crash between them leaves an order with no event, or an event for an order that was rolled back. The **transactional outbox** writes the event into an `outbox` table in the same database transaction as the order; a separate relay process then publishes the outbox rows to the broker.

### How you will use this

- Move slow or flaky work (emails, image resizing, calls to third parties) out of the request into a queue and a worker.
- Ack only after the work and any database commit succeed.
- Make every consumer idempotent: assume each message can arrive twice.
- Use capped exponential backoff with jitter, and a DLQ with an alert on its size.
- Watch backlog size, age of the oldest message and consumer lag.
- Pick a queue (RabbitMQ, SQS) for jobs that one worker should do once; pick a log (Kafka) when several teams need the same stream of events or you need replay.

## Core idea

### Why go asynchronous

In a **synchronous** call, the caller waits for the answer: the user clicks "Sign up", your API sends a welcome email via an email provider, and if that provider takes 3 seconds or is down, the sign-up is slow or fails. In **asynchronous** processing, the API saves the user, drops a "send welcome email" message onto a queue and responds immediately. A separate **worker** process picks the message up and sends the email, retrying if needed.

Benefits:

- **Lower latency** for users: slow work leaves the request path.
- **Decoupling**: the producer does not need to know who consumes the message or whether they are up right now.
- **Load levelling**: a burst of 10,000 orders becomes a backlog that workers drain at a steady rate instead of overwhelming a downstream system.
- **Fan-out**: one event ("order placed") can feed billing, email and analytics independently.

Costs: more moving parts to run and monitor, **eventual consistency** (the email is sent "soon", not "now"), harder debugging, and the delivery-guarantee problems described below.

### Vocabulary

- **Message**: a small piece of data (usually JSON, Avro or Protobuf) plus metadata such as an id and headers.
- **Broker**: the server that stores and routes messages (RabbitMQ, Kafka, SQS).
- **Queue**: a buffer where messages wait until a consumer takes them.
- **Topic**: a named channel that messages are published to; in Kafka, the main unit of organization.
- **Acknowledgement (ack)**: the consumer telling the broker "I have finished this message, you may forget it". A **nack** (negative ack) says "it failed".
- **Backlog / lag**: how many messages are waiting, or how far behind a consumer is.
- **Command vs event**: a command asks for something to happen ("SendEmail"); an event announces that something happened ("UserRegistered").

### Two models: queue vs log

```mermaid
flowchart LR
  subgraph Q["Queue model: RabbitMQ, SQS"]
    P1[Producer] --> QQ[(Queue)]
    QQ --> W1[Worker A]
    QQ --> W2[Worker B]
  end
  subgraph L["Log model: Kafka"]
    P2[Producer] --> T["Topic: partitions 0,1,2"]
    T --> G1["Group billing"]
    T --> G2["Group analytics"]
  end
```

In the **queue model**, workers *compete* for messages (the **competing consumers** pattern): each message goes to exactly one worker and is removed after it is acknowledged. Add workers to go faster.

In the **log model**, the broker appends messages to an ordered, durable **log** and keeps them for a configured **retention** period (for example 7 days) whether or not anyone read them. Each **consumer group** tracks its own **offset** (position in the log). Two groups each see every message; within a group, each **partition** is read by one member at a time. Consumers can **replay** by resetting their offset.

| | RabbitMQ | Apache Kafka | Amazon SQS |
| --- | --- | --- | --- |
| Model | Queue broker with flexible routing (exchanges) | Distributed, partitioned log | Managed queue service |
| After consumption | Message deleted on ack | Message kept until retention expires | Message deleted by consumer |
| Ordering | Per queue (with one consumer) | Per partition | Standard: best effort; FIFO queues: per message group |
| Replay | No (streams feature aside) | Yes, by offset | No |
| Throughput | High | Very high (designed for millions/sec across a cluster) | High, scales automatically |
| Ops effort | You run it (or use a managed service) | You run it (or Confluent, MSK and similar) | None, fully managed |
| Typical use | Task queues, RPC-ish work, complex routing | Event streaming, analytics pipelines, event sourcing | Simple background jobs on AWS |

Version notes: Kafka 4.0 (2025) removed ZooKeeper entirely; clusters now run in **KRaft** mode, where Kafka manages its own metadata. RabbitMQ 4.x recommends **quorum queues** (replicated with the Raft algorithm) over the old mirrored classic queues, which were removed in 4.0.

RabbitMQ routes messages through **exchanges**: a **direct** exchange routes by exact key, **topic** by pattern (`order.*`), **fanout** to every bound queue. Kafka assigns a message to a partition by hashing its **key**, so all messages with the same key (for example the same `order_id`) stay in order.

Simpler options exist too: Redis Streams, PostgreSQL-backed job queues (using `SELECT ... FOR UPDATE SKIP LOCKED`), Google Pub/Sub, NATS JetStream, and libraries like Celery, BullMQ or Sidekiq on top of a broker.

### Delivery guarantees

Networks and processes fail at the worst moments: a worker might send the email and then crash before acking. The broker then cannot know whether the work happened.

| Guarantee | Meaning | How you get it | Risk |
| --- | --- | --- | --- |
| **At most once** | Delivered 0 or 1 times | Ack before processing | Lost messages |
| **At least once** | Delivered 1 or more times | Ack after processing | Duplicates |
| **Exactly once** | Effect happens once | At-least-once delivery plus idempotent or transactional processing | Complexity |

Almost every real system uses **at least once** and makes consumers **idempotent**: processing the same message twice has the same effect as once. Kafka offers "exactly-once semantics" through idempotent producers and transactions, but only within Kafka (read-process-write between topics); once your consumer touches an external database or sends an email, idempotency is your job again.

Ways to be idempotent:

- **Natural idempotency**: "set status to paid" is safe to repeat; "add 10 to balance" is not.
- **Deduplication table**: store each processed message id with a unique constraint, in the same database transaction as the work. A duplicate hits the constraint and is skipped.
- **Idempotency keys** passed to external APIs (many payment APIs accept one) so they deduplicate too.

### Acks, visibility and retries

In RabbitMQ, an unacked message is redelivered if the consumer's connection closes. **Prefetch** (`basic_qos`) limits how many unacked messages a consumer holds at once. In SQS, a received message becomes invisible for the **visibility timeout**; if not deleted in time, it reappears for another consumer. Set this longer than your worst-case processing time.

When processing fails:

1. **Retry with exponential backoff**: wait 1 s, 2 s, 4 s, 8 s... plus random **jitter** so retries from many workers do not synchronize. Retry only **transient** errors (timeouts, 503s), not permanent ones (invalid data).
2. After N attempts, move the message to a **dead-letter queue (DLQ)**, a separate queue for messages that keep failing (**poison messages**). Alert on DLQ size, inspect, fix, and **redrive** (re-publish) them.

```mermaid
stateDiagram-v2
  [*] --> Queued
  Queued --> InFlight: delivered
  InFlight --> Done: ack
  InFlight --> Queued: nack or timeout
  InFlight --> DeadLetter: max attempts reached
  Done --> [*]
  DeadLetter --> Queued: redrive after fix
```

### The dual-write problem and the outbox pattern

A service often must update its database *and* publish an event ("order created"). Doing them as two separate steps is a **dual write**: if the process crashes between them, either the order exists with no event, or the event announces an order that was rolled back.

The **transactional outbox** fixes this: in the same database transaction as the business change, insert the event into an `outbox` table. A separate **relay** process reads unsent outbox rows and publishes them to the broker, marking them sent. Because the relay can crash after publishing but before marking, it is at least once again, so consumers stay idempotent. Tools like Debezium implement the relay with **change data capture** (reading the database's write-ahead log).

### Ordering and backpressure

Global ordering across a whole topic does not scale; ordering is usually guaranteed only per partition or per message group, so choose a key that groups messages that must stay in order (all events for one order). **Backpressure** means slowing producers when consumers fall behind; with a durable queue, the backlog absorbs bursts, but monitor **consumer lag** and **age of oldest message** so you notice when workers cannot keep up.

## Example

Examples 1 and 3 need only Python 3.12+. Example 2 needs RabbitMQ: `docker run --rm -p 5672:5672 rabbitmq:4` and `pip install pika`.

### 1. A worker pool with an in-process queue, retries and a DLQ

```python
# local_queue.py
import queue, random, threading, time

jobs: "queue.Queue[dict]" = queue.Queue()
dead_letters: list[dict] = []
MAX_ATTEMPTS = 3
random.seed(7)                                     # deterministic "random" failures for the demo

def send_email(job):
    if job["to"] == "bad@":                        # permanent failure: always fails
        raise ValueError("invalid address")
    if random.random() < 0.3:                      # transient failure, e.g. a timeout
        raise TimeoutError("smtp timeout")

def worker(name):
    while True:
        job = jobs.get()
        if job is None:                            # sentinel: shut down
            break
        try:
            send_email(job)
            print(f"{name} sent to {job['to']} (attempt {job['attempt']})")
        except Exception as exc:
            if job["attempt"] >= MAX_ATTEMPTS:
                dead_letters.append({**job, "error": str(exc)})
            else:
                delay = 0.01 * 2 ** job["attempt"]  # exponential backoff (tiny for the demo)
                time.sleep(delay)
                jobs.put({**job, "attempt": job["attempt"] + 1})
        finally:
            jobs.task_done()

for addr in ["a@", "b@", "c@", "bad@"]:
    jobs.put({"to": addr, "attempt": 1})
threads = [threading.Thread(target=worker, args=(f"w{i}",)) for i in range(2)]
for t in threads: t.start()
jobs.join()                                        # wait until every job (and retry) is done
for _ in threads: jobs.put(None)
print("DLQ:", [(d["to"], d["error"]) for d in dead_letters])
```

```text
w0 sent to a@ (attempt 1)
w1 sent to c@ (attempt 1)
w0 sent to b@ (attempt 3)
DLQ: [('bad@', 'invalid address')]
```

The exact worker names and attempt numbers depend on thread timing, but `bad@` always ends in the DLQ after 3 attempts. Note that `bad@` was retried even though the error was permanent; a real worker would send `ValueError` to the DLQ immediately.

### 2. RabbitMQ: durable queue, manual acks, prefetch

```python
# producer.py
import json, pika

conn = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
ch = conn.channel()
ch.queue_declare(queue="emails", durable=True,                 # queue survives broker restart
                 arguments={"x-queue-type": "quorum"})         # replicated queue type (RabbitMQ 4 default advice)
for i in range(3):
    body = json.dumps({"id": f"msg-{i}", "to": f"user{i}@example.com"})
    ch.basic_publish(exchange="", routing_key="emails", body=body,
                     properties=pika.BasicProperties(delivery_mode=pika.DeliveryMode.Persistent))
    print("published", body)
conn.close()
```

```python
# consumer.py
import json, pika

conn = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
ch = conn.channel()
ch.queue_declare(queue="emails", durable=True, arguments={"x-queue-type": "quorum"})
ch.basic_qos(prefetch_count=1)                 # at most 1 unacked message at a time per consumer

def handle(ch, method, properties, body):
    msg = json.loads(body)
    print("sending to", msg["to"])
    # ... do the work here ...
    ch.basic_ack(delivery_tag=method.delivery_tag)   # ack AFTER the work: at-least-once

ch.basic_consume(queue="emails", on_message_callback=handle)   # auto_ack defaults to False
print("waiting for messages, Ctrl+C to stop")
ch.start_consuming()
```

```bash
python producer.py
python consumer.py
```

```text
published {"id": "msg-0", "to": "user0@example.com"}
published {"id": "msg-1", "to": "user1@example.com"}
published {"id": "msg-2", "to": "user2@example.com"}
waiting for messages, Ctrl+C to stop
sending to user0@example.com
sending to user1@example.com
sending to user2@example.com
```

Run two consumers in two terminals and publish more messages: they share the work. Kill a consumer in the middle of a message (before the ack) and RabbitMQ redelivers that message to the other one.

### 3. Idempotent consumer plus transactional outbox (SQLite)

```python
# outbox.py
import json, sqlite3, uuid

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE orders (id TEXT PRIMARY KEY, total_cents INTEGER);
CREATE TABLE outbox (id TEXT PRIMARY KEY, topic TEXT, payload TEXT, sent INTEGER DEFAULT 0);
CREATE TABLE processed (message_id TEXT PRIMARY KEY);   -- consumer's dedup table
CREATE TABLE loyalty (customer TEXT PRIMARY KEY, points INTEGER);
INSERT INTO loyalty VALUES ('ada', 0);
""")

def place_order(total: int) -> None:
    order_id = str(uuid.uuid4())
    with db:  # one transaction: order row and event row commit together or not at all
        db.execute("INSERT INTO orders VALUES (?, ?)", (order_id, total))
        event = {"order_id": order_id, "customer": "ada", "total_cents": total}
        db.execute("INSERT INTO outbox (id, topic, payload) VALUES (?, 'order.placed', ?)",
                   (str(uuid.uuid4()), json.dumps(event)))

def relay() -> list[tuple[str, dict]]:
    rows = db.execute("SELECT id, payload FROM outbox WHERE sent = 0").fetchall()
    published = [(mid, json.loads(p)) for mid, p in rows]   # pretend: publish to the broker here
    with db:
        db.executemany("UPDATE outbox SET sent = 1 WHERE id = ?", [(mid,) for mid, _ in rows])
    return published

def consume(message_id: str, event: dict) -> str:
    try:
        with db:  # dedup insert and side effect in the SAME transaction
            db.execute("INSERT INTO processed VALUES (?)", (message_id,))
            db.execute("UPDATE loyalty SET points = points + ? WHERE customer = ?",
                       (event["total_cents"] // 100, event["customer"]))
        return "applied"
    except sqlite3.IntegrityError:            # primary key clash: we already processed it
        return "duplicate skipped"

place_order(4999)
messages = relay()
mid, event = messages[0]
print(consume(mid, event))
print(consume(mid, event))                    # broker redelivers the same message
print("points:", db.execute("SELECT points FROM loyalty").fetchone()[0])
```

```text
applied
duplicate skipped
points: 49
```

The order and its event are committed atomically, and the redelivered message does not double the loyalty points. With a real broker, the relay runs in a loop (or Debezium tails the database log), and the consumer's dedup table lives in the consumer's own database.

## Pitfalls

- **Acking before processing (or using auto-ack).** A crash after the ack loses the message. Ack only after the work and any database commit succeed.
- **Assuming exactly-once delivery.** Duplicates will happen (redeliveries, relay restarts, producer retries). Make every consumer idempotent with a dedup table, unique constraints or naturally idempotent operations.
- **Retrying forever with no backoff.** A poison message blocks the queue or burns CPU, and synchronized retries hammer a struggling dependency. Use capped exponential backoff with jitter and a dead-letter queue after N attempts.
- **No alerts on the DLQ or on lag.** A silently growing DLQ or consumer lag means users are not getting emails or orders are not shipping. Monitor queue depth, age of the oldest message and consumer lag (see [[observability]]).
- **Dual writes.** Writing to the database and publishing to the broker as two separate steps will eventually leave them inconsistent. Use the transactional outbox or change data capture.
- **Expecting global ordering.** Kafka orders only within a partition; SQS standard queues do not guarantee order. Choose a partition key (or FIFO message group id) that groups messages needing order, and design consumers to tolerate reordering where possible.
- **Visibility timeout shorter than processing time (SQS).** The message reappears and a second worker processes it in parallel. Set the timeout above the worst case, or extend it while working.
- **Huge messages.** Brokers have size limits (SQS: 1 MiB per message since August 2025, previously 256 KiB; Kafka's default broker limit is about 1 MB). Store large payloads in object storage and send a reference (the **claim check** pattern).

> **Note:** Design every consumer as if each message will arrive twice and some will arrive out of order. If processing a duplicate is harmless, most queueing problems become survivable.

## Revision questions

<details>
<summary>What is the main difference between a queue (RabbitMQ, SQS) and a log (Kafka)?</summary>

In a queue, each message is delivered to one competing consumer and removed after it is acknowledged. In a log, messages are appended and retained for a period regardless of consumption; each consumer group tracks its own offset, so several groups each see every message and can replay history.

</details>

<details>
<summary>Why do most systems choose at-least-once delivery, and what does that require from consumers?</summary>

At-most-once can silently lose messages, and true exactly-once across external systems is impractical. At-least-once never loses acknowledged work but can deliver duplicates, so consumers must be idempotent: processing the same message twice must have the same effect as once.

</details>

<details>
<summary>What would happen if a service saved an order to its database and then crashed just before publishing the "order placed" event?</summary>

The order exists but no other service learns about it: no email, no billing, no shipping. This is the dual-write problem. The transactional outbox fixes it by writing the event to an outbox table in the same transaction as the order, then publishing it from a relay.

</details>

<details>
<summary>What is a dead-letter queue and when should a message go there?</summary>

A separate queue where messages are moved after they fail processing a set number of times, or immediately on a permanent error such as invalid data. It stops poison messages from blocking or looping in the main queue and keeps them for inspection and later redrive.

</details>

<details>
<summary>How does Kafka preserve ordering for all events of one customer while still scaling across many consumers?</summary>

Producers use the customer id as the message key. Kafka hashes the key to choose a partition, so all of that customer's events land in the same partition in order. Within a consumer group each partition is read by only one consumer at a time, while different partitions are processed in parallel.

</details>

<details>
<summary>Practical task: write the SQL schema and the insert you would use to make a consumer idempotent.</summary>

```sql
CREATE TABLE processed_messages (
  message_id TEXT PRIMARY KEY,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- In the same transaction as the business update:
INSERT INTO processed_messages (message_id) VALUES ($1);
-- A unique violation means "already processed": roll back and ack the message.
```

</details>

## Related

- [[architecture-styles]]
- [[system-design]]
- [[transactions-isolation]]
- [[observability]]
- [[websockets-realtime]]
- [[nodejs/async-patterns]]
