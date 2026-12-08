---
title: "Messaging fundamentals: queues, pub/sub and logs"
summary: "The three core messaging models (point-to-point queue, publish/subscribe, append-only log), what a broker does, push vs pull delivery, and when asynchronous messaging is worth its cost."
parent: null
order: 10
level: beginner
tags: [messaging, queues, pubsub, architecture]
updated: 2026-12-08
sources:
  - https://www.enterpriseintegrationpatterns.com/patterns/messaging/
  - https://kafka.apache.org/documentation/#intro_concepts_and_terms
  - https://www.rabbitmq.com/tutorials/amqp-concepts
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
  - https://nats.io/about/
---

## TL;DR

**Messaging** means programs talk by sending small self-contained **messages** through an intermediary called a **broker**, instead of calling each other directly and waiting. There are three basic shapes: a **queue** (each message handled by one consumer), **publish/subscribe** (each message copied to every interested subscriber) and a **log** (an append-only history that consumers read at their own pace and can replay). Everything else in this roadmap, from RabbitMQ to Kafka, is a variation or combination of these three.

## Core idea

This page gives you the vocabulary and the mental models. For a shorter, application-developer overview of async processing and retries, see [[backend/message-queues]]; this roadmap goes deeper into how brokers actually work.

### Synchronous vs asynchronous communication

In **synchronous** communication (an HTTP or gRPC call) the caller sends a request and **blocks** until the answer arrives. Both sides must be up at the same moment, and the caller's latency includes the callee's latency. In **asynchronous** messaging the sender hands the message to a broker and carries on. The receiver processes it later, maybe milliseconds later, maybe hours later if it was down.

What you gain:

- **Temporal decoupling**: producer and consumer do not need to be running at the same time.
- **Load levelling**: a spike of 50,000 messages becomes a backlog drained at the consumers' steady pace, instead of a crash.
- **Failure isolation**: a slow email provider no longer slows down sign-ups.
- **Fan-out**: one event can feed many independent consumers.
- **Independent scaling**: add consumers without touching the producer.

What you pay:

- **Eventual consistency**: the effect of a message is visible "soon", not "now".
- **No direct return value**: you need a correlation scheme or a callback if the sender wants a result (see [[messaging-patterns]]).
- **Operational weight**: a broker is another stateful system to run, monitor and secure.
- **Harder debugging**: a request is now a trail across services and queues. Delivery semantics (duplicates, reordering) become your problem; see [[delivery-guarantees]].

### Vocabulary

- **Message**: a unit of data plus **headers** (metadata like an id, a timestamp, a content type, routing info). The body is usually bytes in JSON, Avro or Protobuf.
- **Producer** (publisher, sender): creates messages. **Consumer** (subscriber, receiver): processes them.
- **Broker**: the server that stores and routes messages between producers and consumers. Some systems are **brokerless** (ZeroMQ) and send peer to peer; most production systems use a broker.
- **Destination**: the named place a message is sent to: a **queue**, a **topic**, a **subject** or a **stream**, depending on the product.
- **Acknowledgement (ack)**: the consumer telling the broker "I processed this, you may forget it."
- **Command vs event**: a **command** tells someone to do something ("SendEmail"); an **event** records that something happened ("OrderPlaced"). Commands have one intended receiver, events can have any number. See [[event-driven-architecture]].

### Model 1: point-to-point queue

A **queue** holds messages in order. Several consumers can attach to the same queue (**competing consumers**), but the broker gives each message to exactly one of them. When the consumer acks, the message is deleted. The queue is a **work buffer**.

```mermaid
flowchart LR
  P1["Producer A"] --> Q["Queue: image-resize"]
  P2["Producer B"] --> Q
  Q --> C1["Worker 1"]
  Q --> C2["Worker 2"]
  Q --> C3["Worker 3"]
```

Use it when: work must be done once (send this email, resize this image, charge this card). Examples: RabbitMQ queues, Amazon SQS, ActiveMQ queues.

### Model 2: publish/subscribe

In **publish/subscribe** (pub/sub) the producer publishes to a **topic** without knowing who listens. Every **subscription** gets its own copy of each message. Consumers inside one subscription can share the work, but different subscriptions each see everything.

```mermaid
flowchart LR
  P["Publisher"] --> T["Topic: order-placed"]
  T --> S1["Billing subscription"]
  T --> S2["Email subscription"]
  T --> S3["Analytics subscription"]
```

Use it when: several independent systems care about the same fact. Examples: Amazon SNS, Google Pub/Sub, RabbitMQ fanout and topic exchanges feeding one queue per subscriber, NATS subjects. Many classic pub/sub systems are **ephemeral**: a subscriber that is offline when the message is published misses it unless the system gives it a durable subscription (its own queue).

### Model 3: the log

A **log** is an append-only, ordered sequence of records stored on disk. Each record has an **offset** (its position). Producers append at the end. Consumers keep their own **cursor** (an offset) and read forward. Reading does not delete anything; records are removed by **retention** (age or size) or **compaction** (keep only the latest record per key).

```mermaid
flowchart LR
  P["Producer"] --> L["Log: offsets 0 1 2 3 4 5 6"]
  L --> A["Consumer group A at offset 4"]
  L --> B["Consumer group B at offset 6"]
  L --> R["New consumer replays from 0"]
```

Use it when: you want many consumers, replay (rebuild a cache or read model after a bug), very high throughput or stream processing. Examples: Apache Kafka, Redpanda, Amazon Kinesis, Redis Streams, NATS JetStream streams, Apache Pulsar. See [[kafka]].

### Queue vs pub/sub vs log

| | Queue | Pub/sub (classic) | Log |
| --- | --- | --- | --- |
| Who gets a message | One consumer | Every subscription | Every consumer group, independently |
| After consumption | Deleted on ack | Deleted per subscription | Stays until retention expires |
| Replay old data | No | No | Yes |
| Consumer state kept by | Broker (unacked set) | Broker | Consumer (offset), often stored in broker |
| Ordering | Per queue, weakens with competing consumers | Per subscription, usually | Per partition |
| Typical scaling unit | More consumers on the queue | More subscriptions | More partitions |
| Typical use | Job processing | Notifications, event fan-out | Event streaming, CDC, analytics |

The lines blur on purpose. RabbitMQ gives you pub/sub by binding one queue per subscriber to a fanout exchange. SQS plus SNS does the same. Kafka gives you queue-like behaviour inside a **consumer group**: partitions are divided among the group's members, so each record goes to one member of that group, while other groups still see it. Learn the three primitives and you can read any product's docs.

### Push vs pull delivery

- **Push**: the broker sends messages to consumers as they arrive (RabbitMQ `basic.consume`, NATS core). Low latency. The broker must avoid drowning a slow consumer, so push systems need flow control such as a **prefetch** limit, the number of unacked messages the broker will have outstanding per consumer.
- **Pull** (polling): the consumer asks for the next batch when it is ready (SQS `ReceiveMessage`, Kafka `poll`, JetStream pull consumers). The consumer controls its own pace, which gives natural **backpressure** (the receiver slowing the sender down by not asking for more). Costs an extra round trip, mitigated by **long polling** (the request waits on the server until something arrives or a timeout passes).

| | Push | Pull |
| --- | --- | --- |
| Latency | Lowest | Slightly higher (poll interval or long poll) |
| Backpressure | Needs explicit prefetch/credit | Built in |
| Batching | Harder | Easy: fetch N at once |
| Consumer scaling | Broker balances | Consumer decides rate |

### What a broker actually does

A broker is more than a pipe. It provides:

1. **Storage**: messages survive the producer (and, if persisted to disk, a broker restart).
2. **Routing**: from a destination name or key to one or more queues or partitions.
3. **Delivery tracking**: which messages were delivered, acked, or must be redelivered.
4. **Flow control**: limits, TTLs, max lengths, quotas.
5. **Security and tenancy**: authentication, per-destination permissions, virtual hosts or accounts.

### Messaging vs a database as a queue

Teams often start with a `jobs` table in PostgreSQL polled by workers (`SELECT ... FOR UPDATE SKIP LOCKED`). That is a legitimate choice at low volume, and it gives you transactional enqueue (insert the job in the same transaction as your business data). It becomes painful when you need fan-out, high throughput, long-polling efficiency or per-message TTLs. Know both options; [[choosing-a-broker]] helps decide.

## Explained simply

Think of a restaurant.

- The **queue** is the order ticket rail in the kitchen. Waiters (producers) clip tickets on it. Each cook (consumer) takes a ticket, cooks it and throws it away. No ticket is cooked twice, and if there are too many tickets you hire another cook.
- **Pub/sub** is the announcement "Table 5's order is ready" broadcast to every waiter, the manager and the dishwasher. Each decides separately what to do. If a waiter was on a break, in a simple setup they missed it, unless they have a personal notepad (a durable queue) where announcements are written for them.
- The **log** is the restaurant's order book kept for the year. Nobody tears out pages. The accountant reads it once a week, a new manager reads it from page one to learn the history, and each reader keeps a bookmark (the offset).

The broker is the staff member who runs the rail and the book so that cooks and waiters never have to talk to each other directly.

## Example

### Worked scenario: the sign-up flow

A user signs up. You must create the account, send a welcome email, add them to the analytics warehouse and notify the sales CRM.

Synchronous version: the API calls email, analytics and CRM one after another. If the CRM takes 4 seconds, sign-up takes 4+ seconds; if it is down, you must decide whether to fail the sign-up.

Asynchronous version:

```mermaid
sequenceDiagram
  participant U as User
  participant API
  participant DB
  participant B as Broker
  participant E as Email worker
  participant A as Analytics consumer
  U->>API: POST /signup
  API->>DB: insert user
  API->>B: publish UserSignedUp
  API-->>U: 201 Created
  B->>E: deliver event
  B->>A: deliver event
  E-->>B: ack
  A-->>B: ack
```

The user gets a response after the database write plus one publish. The email worker and analytics consumer process independently and can lag or be down without affecting sign-up. (How to make "write to DB and publish" atomic is the outbox pattern in [[messaging-patterns]].)

### Minimal queue in Python with RabbitMQ (pika)

```python
# producer.py  (pip install pika)
import os, json, pika

params = pika.URLParameters(os.environ["AMQP_URL"])   # e.g. amqp://localhost
conn = pika.BlockingConnection(params)
ch = conn.channel()
ch.queue_declare(queue="welcome-email", durable=True)   # survives broker restart

body = json.dumps({"user_id": 42, "email": "ada@example.com"})
ch.basic_publish(
    exchange="",                 # default exchange routes by queue name
    routing_key="welcome-email",
    body=body,
    properties=pika.BasicProperties(delivery_mode=2),  # persistent message
)
conn.close()
```

```python
# consumer.py
import os, json, pika

conn = pika.BlockingConnection(pika.URLParameters(os.environ["AMQP_URL"]))
ch = conn.channel()
ch.queue_declare(queue="welcome-email", durable=True)
ch.basic_qos(prefetch_count=10)          # pull-like flow control on a push API

def handle(ch, method, props, body):
    msg = json.loads(body)
    print("sending email to", msg["email"])   # real work goes here
    ch.basic_ack(delivery_tag=method.delivery_tag)  # tell broker we are done

ch.basic_consume(queue="welcome-email", on_message_callback=handle)
ch.start_consuming()
```

Expected output of the consumer after running the producer once:

```text
sending email to ada@example.com
```

Run a second consumer and publish many messages: each message prints in only one of the two terminals. That is the queue model.

### The same idea as a log

```bash
# Kafka CLI (Kafka 4.x); topic with 3 partitions
$ kafka-topics.sh --bootstrap-server $BOOTSTRAP --create --topic signups --partitions 3
$ kafka-console-consumer.sh --bootstrap-server $BOOTSTRAP --topic signups --from-beginning
```

`--from-beginning` replays everything still retained. Run it twice and you see the same records twice, because reading did not delete them. With a queue, the second read would find nothing.

## Pitfalls

- **Treating a queue as a database.** Brokers are optimised for moving messages, not for querying or long-term storage. Keep the source of truth in a database (or a log you deliberately designed as one).
- **Assuming exactly-once.** Every real system can deliver a message more than once or lose it under some failure. Design consumers to be idempotent; see [[delivery-guarantees]].
- **Assuming global ordering.** Ordering is only guaranteed within a narrow scope (one queue with one consumer, one partition, one message group). Competing consumers destroy order.
- **Unbounded queues.** A queue that grows forever is a delayed outage: memory or disk fills up. Set limits, alert on depth and age, and apply backpressure.
- **Using pub/sub where you need a durable work queue.** If a subscriber can be offline, give it its own durable queue or use a log, or it will miss messages.
- **Fat messages.** Putting a 50 MB file in a message hurts the broker. Send a reference and keep the file in object storage (the claim check pattern in [[messaging-patterns]]).
- **No schema discipline.** Producers and consumers deploy independently; an unversioned JSON change silently breaks consumers. Plan for evolution.
- **Messaging everything.** If the caller truly needs an immediate answer and the callee is reliable, a plain synchronous call is simpler.

> **Note:** "Queue", "topic" and "stream" mean different things in different products. In Kafka a topic is a log split into partitions; in SNS a topic is a pub/sub fan-out point with no storage; in RabbitMQ the pub/sub "topic" is an exchange type. Always check which of the three primitives a product's term maps to.

## Revision questions

<details>
<summary>What is the difference between a message queue and a publish/subscribe topic?</summary>

In a queue each message is delivered to exactly one of the competing consumers and deleted after the ack, so it models work distribution. In pub/sub each message is copied to every subscription, so it models broadcasting an event to many independent consumers. Products often combine them: one queue per subscriber bound to a fanout exchange or SNS topic.

</details>

<details>
<summary>How does a log (Kafka-style) differ from a classic queue?</summary>

A log is an append-only sequence where consumers track their own offset and reading does not remove data; records are deleted by retention or compaction. That enables replay, many independent consumer groups and sequential-disk throughput. A classic queue deletes a message after ack, so there is no replay and the broker tracks per-message state.

</details>

<details>
<summary>Push or pull: which gives better backpressure, and why?</summary>

Pull. The consumer only requests work when it has capacity, so a slow consumer simply asks less often. Push systems must emulate this with a prefetch or credit window so the broker stops sending when the consumer has too many unacked messages.

</details>

<details>
<summary>Name three problems asynchronous messaging introduces that a synchronous call does not have.</summary>

Duplicate and reordered delivery (you must make consumers idempotent), eventual consistency (the result is not visible immediately, and the sender gets no direct return value), and operational complexity including broker capacity, backlog monitoring, poison messages and distributed tracing across hops.

</details>

<details>
<summary>When would you choose a database table over a message broker for background jobs?</summary>

At modest volume, when you want the job insert to be in the same transaction as your business write and you want to avoid operating another system. Workers can claim rows with `SELECT ... FOR UPDATE SKIP LOCKED`. Move to a broker when you need fan-out, high throughput, efficient push delivery, TTL and dead-lettering features, or cross-service decoupling.

</details>

## Related

- [[backend/message-queues]] for the application-developer view of queues, retries and the outbox
- [[delivery-guarantees]] for at-least-once, exactly-once and ordering
- [[messaging-patterns]] for competing consumers, fan-out, outbox and sagas
- [[rabbitmq]] for the classic exchange and queue broker
- [[kafka]] for the log model in depth
- [[choosing-a-broker]] for picking a product
- [[event-driven-architecture]] for events, commands and choreography
- [[backend/resilience-patterns]] for retries, timeouts and circuit breakers
