---
title: "RabbitMQ and AMQP 0-9-1"
summary: "How RabbitMQ routes messages: connections and channels, exchanges (direct, topic, fanout, headers), bindings, routing keys and queues, with working producer and consumer code in Python and Node."
parent: null
order: 20
level: intermediate
tags: [messaging, rabbitmq, amqp, broker]
updated: 2026-12-09
sources:
  - https://www.rabbitmq.com/tutorials/amqp-concepts
  - https://www.rabbitmq.com/docs/exchanges
  - https://www.rabbitmq.com/docs/queues
  - https://www.rabbitmq.com/docs/channels
  - https://www.rabbitmq.com/tutorials/tutorial-four-python
  - https://pika.readthedocs.io/en/stable/
  - https://amqp-node.github.io/amqplib/
---

## TL;DR

**RabbitMQ** is an open-source message broker that implements **AMQP 0-9-1** (and, since 4.0, AMQP 1.0 natively, plus MQTT and STOMP). Producers never write to queues directly: they publish to an **exchange**, which uses **bindings** and a **routing key** to copy the message into zero or more **queues**, from which consumers read. The four exchange types (direct, topic, fanout, headers) give you point-to-point, publish/subscribe and content-based routing from one model.

## Explained simply

### The problem, before any jargon

Suppose your shop's Orders service needs to tell Billing and Audit that an invoice was paid. If Orders sends directly to each, it must know who they are, and adding a new listener means changing Orders. You would rather have a middle layer: Orders says "an invoice was paid" and the middle layer decides who gets a copy.

**RabbitMQ** is that middle layer, called a **message broker**. Its distinctive idea is that producers never put messages straight into a queue. They hand each message to an **exchange**, which is a router, and routing rules decide which queues get a copy. This is why one system can do work queues, broadcast and filtered subscriptions without changing the producer.

### The picture to keep in your head

Think of a post office.

- The **producer** is a person dropping a letter at the **counter**. The counter is the **exchange**. It never keeps mail; it only sorts.
- The address label on the letter is the **routing key**, a string such as `invoice.paid`.
- The counter clerk has a book of **sorting rules**, called **bindings**: "labels matching `invoice.*` go to the billing mailbox; everything goes to the archive mailbox".
- A **mailbox** is a **queue**: an ordered buffer that holds letters until the owner collects them.
- A **consumer** is the owner who collects mail and signs for it. That signature is an **ack** (acknowledgement). Only after the ack does the post office throw the letter away.
- The road to the post office is a **connection** (a long-lived TCP link). **Channels** are lanes on that road, so many deliveries happen at once without building a new road each time.

Where it breaks: if no rule matches, the letter is simply dropped (unless you ask for it back with the `mandatory` flag, or set an **alternate exchange**, a catch-all counter).

### Step by step: one message through a topic exchange

Setup: a **topic exchange** called `events`, and a queue `eu-orders` bound with the pattern `order.eu.*`. In a topic exchange, keys are dot-separated words. In patterns, `*` matches exactly one word and `#` matches zero or more.

The producer publishes three messages:

| Routing key | Matches `order.eu.*`? | Why | Lands in `eu-orders`? |
| --- | --- | --- | --- |
| `order.eu.created` | yes | three words, middle is `eu` | yes |
| `order.us.created` | no | second word is `us` | no |
| `order.eu.paid` | yes | three words, middle is `eu` | yes |

Walk through the first one:

1. The producer publishes to exchange `events` with key `order.eu.created`.
2. The exchange compares the key with every binding it has.
3. `order.eu.*` matches, so the message is copied into `eu-orders`.
4. RabbitMQ pushes the message to the consumer, up to the **prefetch** limit (the maximum number of delivered-but-unacked messages, for example 20).
5. The consumer processes it and sends an ack. Now the message is removed.

The consumer prints `order.eu.created o-1` and `order.eu.paid o-1`. The US message was never delivered to this queue at all.

### The four exchange types

- **Direct**: the routing key must exactly equal the binding key. Use it for targeted routing such as `error` versus `warning`.
- **Fanout**: ignores the key and copies to every bound queue. Use it for broadcast.
- **Topic**: wildcard matching as above. Use it for event buses with filtering.
- **Headers**: matches on message header values rather than the key. Rarely needed.

There is also the **default exchange**, a nameless direct exchange where every queue is bound under its own name. Publishing to `""` with key `jobs` lands in queue `jobs`, which makes RabbitMQ behave like a simple queue server.

### What keeps messages from vanishing

A restart should not wipe your data, so three things must line up. The queue must be **durable** (its definition survives a restart), the message must be **persistent** (`delivery_mode=2`, written to disk), and the consumer must use **manual acks**. With auto-ack, the broker considers the message done the moment it is sent, so a consumer crash loses it. Newer replicated **quorum queues** are the recommended choice for important data; see [[rabbitmq-reliability]].

### How to spot it

- "Producer publishes to an exchange, queue is bound with a key": that is AMQP 0-9-1, RabbitMQ's classic protocol.
- A message was published but nobody got it: no binding matched, or the queue was never declared before publishing.
- `PRECONDITION_FAILED` on startup: you redeclared a queue with different arguments than it already has.
- One consumer drowning while others idle: prefetch is unset or too high.
- Errors about channels closing: one connection per process, one channel per thread or task, never share a channel across threads.

## Core idea

### Where RabbitMQ fits

RabbitMQ is a **smart broker**: it owns routing, per-message delivery state and redelivery, and pushes messages to consumers. It is a **queue** system more than a log (see [[messaging-fundamentals]]): messages are removed after acknowledgement, and there is no replay on classic or quorum queues. The newer **streams** feature adds an append-only log inside RabbitMQ ([[rabbitmq-reliability]]). Versions: RabbitMQ 4.x is the current major line (4.0 in late 2024; check the release notes for the latest 4.x). It runs on Erlang/OTP, and each release supports a specific range of Erlang versions.

### The pieces

```mermaid
flowchart LR
  P["Producer"] -->|"routing key: invoice.paid"| X["Exchange"]
  X -->|"binding"| Q1["Queue: billing"]
  X -->|"binding"| Q2["Queue: audit"]
  Q1 --> C1["Consumer"]
  Q2 --> C2["Consumer"]
```

- **Connection**: a long-lived TCP (optionally TLS) connection from your app to the broker. Opening one is expensive (handshake, auth). Use one per process.
- **Channel**: a lightweight virtual connection multiplexed inside one connection. Almost all operations (declare, publish, consume, ack) happen on a channel. Rule of thumb: one channel per thread or task; **never share a channel across threads** without care, since channels are not thread safe in most clients. Errors usually close the channel, not the connection.
- **Virtual host (vhost)**: a namespace inside a broker for isolation; users get permissions per vhost. Default is `/`.
- **Exchange**: a named router that receives messages from producers. It stores nothing.
- **Queue**: an ordered buffer that holds messages until consumers ack them.
- **Binding**: a rule linking an exchange to a queue (with an optional binding key or arguments).
- **Routing key**: a string the producer attaches to a message; the exchange compares it to binding keys.
- **Message**: a body (bytes) plus **properties** (`content_type`, `delivery_mode`, `message_id`, `correlation_id`, `reply_to`, `expiration`, `priority`, `headers`).
- **Consumer**: a subscription on a queue. The broker pushes messages to it with `basic.deliver`.
- **Default exchange**: a nameless direct exchange where every queue is auto-bound with a binding key equal to its name. Publishing to exchange `""` with routing key `jobs` lands directly in queue `jobs`. This makes RabbitMQ look like a simple queue server.

### Exchange types

**Direct** exchange: delivers to queues whose binding key **exactly equals** the routing key. Use for targeted routing such as `error`, `warning`.

**Fanout** exchange: ignores the routing key and copies the message to **every bound queue**. Use for broadcast.

**Topic** exchange: routing keys are dot-separated words (`order.eu.created`); binding keys may use wildcards: `*` matches exactly one word, `#` matches zero or more words. Binding `order.*.created` matches `order.eu.created` but not `order.created` or `order.eu.paid.late`. Binding `order.#` matches all of them. Use for flexible pub/sub with filtering.

**Headers** exchange: routes on message header values instead of the routing key, with `x-match` of `all` or `any`. Use when routing depends on multiple attributes that do not fit a key; it is rarely needed and slower to reason about.

| Exchange | Matching rule | Typical use |
| --- | --- | --- |
| Default (`""`) | Routing key equals queue name | Simple work queues |
| Direct | Key equals binding key | Per-type routing, RPC |
| Fanout | Always (all bound queues) | Broadcast, cache invalidation |
| Topic | Wildcard pattern on dotted key | Event buses, log routing |
| Headers | Header attribute match | Multi-attribute routing |

There are also plugin exchanges (consistent-hash for sharding by key, delayed-message) and the internal **dead-letter exchange** mechanism covered in [[rabbitmq-reliability]].

If no queue matches, the message is silently dropped unless you publish with the **mandatory** flag (the broker returns it via `basic.return`) or configure an **alternate exchange**.

### Queues

Queue properties to know:

- **Type**: **classic** (the original), **quorum** (replicated, Raft-based, the recommended default for important data), **stream** (append-only log). Classic mirrored queues were deprecated and removed in 4.0, so replication now means quorum queues or streams. Choose the type at declaration with `x-queue-type`; it cannot be changed later.
- **durable**: the queue definition survives a broker restart. **exclusive**: only usable by the declaring connection and deleted when it closes. **auto-delete**: removed once its last consumer leaves.
- **Persistent messages**: `delivery_mode=2` writes messages to disk. Durable queue plus persistent message is the minimum for surviving a restart. Quorum queues always persist.
- **Declaring is idempotent** if arguments are identical; mismatched arguments cause a `PRECONDITION_FAILED` channel error. Both producer and consumer typically declare what they need on startup.

### Delivery model

RabbitMQ pushes messages to consumers up to the **prefetch** limit of unacknowledged messages, then waits for acks. Acks and redelivery are the heart of its at-least-once guarantee ([[delivery-guarantees]]). Messages from one queue go round-robin across its consumers, so ordering holds for a single consumer but not across several. A requeued (nacked) message may be re-delivered out of order relative to others.

### Protocols and clients

AMQP 0-9-1 is the classic protocol, with client libraries in every language (**pika** and **aio-pika** for Python, **amqplib** for Node, **RabbitMQ.Client** for .NET, the official Java and Go clients, **Spring AMQP**). RabbitMQ 4.0 made **AMQP 1.0** a core protocol, with newer clients targeting it. It also speaks MQTT (IoT, see [[realtime/mqtt-iot]]) and STOMP. This page uses 0-9-1, which remains the most widely deployed.

### Management and tooling

The **management plugin** gives a web UI and HTTP API on port 15672 (queue depths, rates, connections). CLI tools: `rabbitmqctl` (node and user control), `rabbitmq-diagnostics`, `rabbitmq-queues`, and `rabbitmqadmin`. Clients connect on 5672 (5671 for TLS).

## Example

### Start a broker and publish with Python (pika)

```bash
# Run a local broker with the management UI (RabbitMQ 4.x image)
$ docker run -d --name rmq -p 5672:5672 -p 15672:15672 rabbitmq:4-management
$ docker logs rmq 2>&1 | grep "Server startup complete"
Server startup complete; 4 plugins started.
```

The image creates a default user intended for local development only; change or delete it for anything beyond your laptop, and read credentials from an environment variable such as `$AMQP_URL`.

```python
# topic_publisher.py   (pip install pika)
import os, pika

conn = pika.BlockingConnection(pika.URLParameters(os.environ["AMQP_URL"]))
ch = conn.channel()
ch.exchange_declare(exchange="events", exchange_type="topic", durable=True)

for key, body in [("order.eu.created", "o-1"), ("order.us.created", "o-2"),
                  ("order.eu.paid", "o-1")]:
    ch.basic_publish(exchange="events", routing_key=key, body=body,
                     properties=pika.BasicProperties(delivery_mode=2))
    print("published", key)
conn.close()
```

```python
# topic_consumer.py: receives only EU events
import os, pika

conn = pika.BlockingConnection(pika.URLParameters(os.environ["AMQP_URL"]))
ch = conn.channel()
ch.exchange_declare(exchange="events", exchange_type="topic", durable=True)
ch.queue_declare(queue="eu-orders", durable=True)
ch.queue_bind(queue="eu-orders", exchange="events", routing_key="order.eu.*")

def on_msg(ch, method, props, body):
    print(method.routing_key, body.decode())
    ch.basic_ack(method.delivery_tag)

ch.basic_qos(prefetch_count=20)
ch.basic_consume(queue="eu-orders", on_message_callback=on_msg)
ch.start_consuming()
```

Expected consumer output (the US event is filtered out by the binding):

```text
order.eu.created o-1
order.eu.paid o-1
```

### The same flow in Node (amqplib)

```ts
import amqp from "amqplib";

const conn = await amqp.connect(process.env.AMQP_URL!);
const ch = await conn.createChannel();

await ch.assertExchange("events", "topic", { durable: true });
const { queue } = await ch.assertQueue("eu-orders", { durable: true });
await ch.bindQueue(queue, "events", "order.eu.*");

await ch.prefetch(20);                       // limit unacked messages
await ch.consume(queue, (msg) => {
  if (!msg) return;                          // consumer cancelled by broker
  console.log(msg.fields.routingKey, msg.content.toString());
  ch.ack(msg);
});

ch.publish("events", "order.eu.created", Buffer.from("o-3"), { persistent: true });
```

### Choosing an exchange: decision flow

```mermaid
flowchart TD
  A["Need routing?"] -->|"no, one queue"| B["Default exchange"]
  A -->|"yes"| C["Same message to every queue?"]
  C -->|"yes"| D["Fanout"]
  C -->|"no"| E["Match on exact key?"]
  E -->|"yes"| F["Direct"]
  E -->|"patterns"| G["Topic"]
  E -->|"several attributes"| H["Headers"]
```

## Pitfalls

- **Publishing to an exchange with no matching binding.** The message disappears silently. Use `mandatory=True`, an alternate exchange, or declare and bind queues before publishing.
- **Exchange declared but not durable, or message not persistent.** A restart wipes them. Durable queue plus `delivery_mode=2` is the minimum, and for real safety use quorum queues and publisher confirms.
- **Auto-ack by default in some snippets.** `no_ack=True` / `noAck: true` means a crash loses in-flight messages. Use manual acks.
- **No prefetch limit.** The broker pushes everything it has to one consumer, causing huge memory use and unfair distribution. Set a sensible `basic_qos`.
- **Sharing a channel across threads or opening a connection per message.** Both cause errors or exhaust file descriptors. One connection per process, channels per task.
- **Redeclaring a queue with different arguments.** Produces `PRECONDITION_FAILED` and closes the channel; delete the queue or use a policy.
- **Single-node classic queues for critical data.** Node loss means unavailability or loss. Use quorum queues on a cluster.
- **Topic wildcard confusion.** `*` is exactly one word, `#` is zero or more; `order.#` also matches `order`.

> **Note:** RabbitMQ is a queue-oriented broker. It removes messages after acks and does not keep history on classic/quorum queues. If you need replay or many independent consumer groups reading the same history, look at RabbitMQ streams or [[kafka]].

## Revision questions

<details>
<summary>Why do producers publish to exchanges rather than directly to queues in RabbitMQ?</summary>

The exchange decouples producers from queue topology. The producer knows only an exchange name and routing key; bindings decide which queues receive the message, so you can add subscribers, change routing or add a dead-letter path without touching producers. (The default exchange is a convenience that routes by queue name.)

</details>

<details>
<summary>Explain the difference between direct, topic, fanout and headers exchanges.</summary>

Direct matches the routing key exactly to a binding key. Fanout copies to all bound queues regardless of key. Topic matches dotted keys against patterns with `*` (one word) and `#` (zero or more words). Headers matches on message header attributes with all/any semantics instead of the routing key.

</details>

<details>
<summary>What is the difference between a connection and a channel, and why does it matter?</summary>

A connection is a TCP (and TLS) link that is costly to establish; a channel is a lightweight virtual connection multiplexed over it. Apps keep one long-lived connection and open channels per thread or task. Opening a connection per operation wastes resources, and sharing a channel between threads is unsafe because clients serialise frames per channel.

</details>

<details>
<summary>A message was published successfully but nobody receives it. What do you check?</summary>

Whether any queue is bound to the exchange with a matching key or pattern (unroutable messages are dropped unless mandatory or an alternate exchange is set), whether the queue was declared before publishing, vhost and permissions, whether the consumer has hit its prefetch limit with unacked messages, and the management UI's message rates and the queue's consumers.

</details>

<details>
<summary>What makes a message survive a broker restart?</summary>

Publishing it as persistent (`delivery_mode=2`) to a durable queue (quorum queues are always durable and persistent). For end-to-end safety also use publisher confirms so the producer knows the broker took responsibility, and replicate with quorum queues to survive node loss.

</details>

## Related

- [[rabbitmq-reliability]] for acks, confirms, DLX, quorum queues, streams and operations
- [[messaging-fundamentals]] for the queue and pub/sub concepts behind exchanges
- [[messaging-patterns]] for competing consumers, request-reply and outbox on RabbitMQ
- [[delivery-guarantees]] for acks, redelivery and idempotency
- [[amazon-mq]] for managed RabbitMQ on AWS
- [[choosing-a-broker]] for comparing RabbitMQ with SQS, Kafka and NATS
- [[backend/message-queues]] for the application-level overview
