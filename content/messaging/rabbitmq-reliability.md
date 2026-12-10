---
title: "RabbitMQ reliability and operations"
summary: "Making RabbitMQ safe and observable: consumer acks and prefetch, publisher confirms, durability, dead-lettering and TTL, quorum queues, streams, clustering and what to monitor."
parent: rabbitmq
order: 10
level: advanced
tags: [messaging, rabbitmq, reliability, operations]
updated: 2026-12-09
sources:
  - https://www.rabbitmq.com/docs/reliability
  - https://www.rabbitmq.com/docs/confirms
  - https://www.rabbitmq.com/docs/quorum-queues
  - https://www.rabbitmq.com/docs/dlx
  - https://www.rabbitmq.com/docs/streams
  - https://www.rabbitmq.com/docs/clustering
  - https://www.rabbitmq.com/docs/monitoring
  - https://www.rabbitmq.com/docs/prometheus
---

## TL;DR

Reliable RabbitMQ needs four things working together: **publisher confirms** (so producers know the broker took the message), **durable replicated storage** (quorum queues, persistent messages), **manual consumer acks with a sane prefetch** (so work is not lost or hoarded) and a **dead-letter path** for failures. Then you operate it: three or five nodes, watch queue depth and unacked counts, respect memory and disk alarms, and decide between quorum queues (queues) and streams (logs).

## Explained simply

### The problem, before any jargon

A message can be lost in three separate places. Between the sender and the broker, the sender might think it was delivered when it was not. Inside the broker, a restart or a dead machine might wipe it. Between the broker and the receiver, a worker might crash halfway through the job after the broker already forgot the message. Reliability in RabbitMQ means closing all three gaps, because fixing two of three still loses data. After that comes operations: watching the broker so a slow consumer does not quietly fill the disk.

### The picture to keep in your head

You are sending a valuable parcel.

- **Tracking at the sender**: you do not leave the counter until staff stamp "received". That stamp is a **publisher confirm**. Without it, `publish` returning only means "I handed it to the network".
- **A vault with copies**: the parcel is stored in a fireproof room and copies are kept in two other buildings. That is a **persistent message on a quorum queue**: it is written to disk on a majority of replicas before the confirm is sent.
- **Sign on delivery**: the courier carries only a few parcels at a time (the **prefetch** limit) and the parcel stays on the books until the recipient signs (the **ack**). If the courier's van breaks down, the parcel returns to the shelf and goes out again.
- **The problem shelf**: if a recipient keeps refusing a parcel, after several tries it goes to the **dead-letter queue** instead of circulating forever.

Where it breaks: a quorum queue protects against a machine dying, not against a bug. If your consumer acks messages it never processed, they are gone.

### Step by step: one message that fails twice

Setup: a quorum queue `invoices` with `x-delivery-limit` of 5 and a dead-letter exchange. The consumer has prefetch 10.

1. The producer publishes with `delivery_mode=2` and publisher confirms on. The broker writes it on a majority of the 3 replicas (2 of 3) and sends `basic.ack` back. Only now does the producer treat it as sent.
2. The broker delivers the message to the consumer. Its delivery count is 1.
3. The consumer hits a temporary error and does `nack` with `requeue=true`. The message goes back on the queue.
4. Delivery 2 also fails the same way. Count is 2.
5. Delivery 3 succeeds. The consumer calls `ack`. The broker deletes the message.

Now a different message with bad data: the consumer sees it is permanently invalid and calls `nack` with `requeue=false`. The message goes straight to the **dead-letter exchange (DLX)**. And if a message were requeued until its count passed 5, the delivery limit would dead-letter it automatically, so a poison message cannot loop forever.

### How the pieces fit

- **Publisher confirms** are not transactions. If a confirm times out, you may resend, which can create duplicates, so consumers must be idempotent (safe to run twice on the same message).
- **Prefetch** trades fairness for throughput. Prefetch 1 means one in flight at a time (fair for long, uneven jobs, but a round trip per message). 10 to 100 suits short jobs. A huge value lets one consumer hoard messages, and all of them are redelivered together if it crashes.
- **Consumer timeout**: by default RabbitMQ closes a channel that holds an unacked message for over 30 minutes. Long jobs must ack earlier or the timeout must be raised on purpose.
- **Dead-letter triggers**: a reject with `requeue=false`, a TTL expiry, a queue overflowing its max length, or a quorum queue delivery limit.
- **Delayed retry** trick: send failures to a retry queue with a 30 second TTL whose dead-letter exchange points back at the main queue. After 30 seconds the message "expires" back into the main queue.

### Quorum queues, streams and clusters

A **quorum queue** keeps copies on several nodes using the Raft algorithm: a leader copies each message to followers and counts it committed once a majority has it. With 3 replicas it survives 1 failure; with 5 it survives 2. That is why clusters use an odd size, since 2 nodes have no majority after one fails. A **stream** is different: an append-only log that consumers read without deleting, so many readers can replay history. Use quorum queues for work distribution and streams for replay and large fan-out.

### How to spot it

- A producer that never checks a confirm: a hidden loss path.
- `no_ack=True` or `noAck: true` in a consumer: crash loses in-flight work.
- Consumers repeatedly reprocessing one message: a requeue loop; add a delivery limit or DLX.
- Publishers suddenly blocked: a memory or disk alarm fired, usually because queues grew while consumers lagged.
- Metrics to alert on: `messages_ready` growing steadily, consumer count dropping to 0, publish rate staying above ack rate, any resource alarm, dead-letter queue depth.

## Core idea

### The two ends of reliability

```mermaid
sequenceDiagram
  participant P as Producer
  participant B as Broker
  participant C as Consumer
  P->>B: publish, persistent
  B-->>P: confirm after durable and replicated
  B->>C: deliver
  C->>B: ack after processing
  Note over B: message removed only on ack
```

Reliability has two independent halves. A message can be lost between producer and broker (no confirm), inside the broker (not durable, node failure) or between broker and consumer (auto-ack, crash). You must close each gap.

### Publisher confirms

By default `basic.publish` is fire-and-forget: the broker sends no reply. With **publisher confirms** (a channel mode switched on with `confirm.select`), the broker sends `basic.ack` once it has taken responsibility for the message, or `basic.nack` if it cannot. For a quorum queue that means the message is written to disk on a majority of replicas. For unroutable messages the confirm arrives after the exchange finds no queue (and a `basic.return` first if `mandatory` is set).

Strategies:

1. **Synchronous per message**: publish, wait for the confirm. Safest, slowest (a round trip per message).
2. **Batch**: publish N messages then wait for all confirms.
3. **Asynchronous**: keep a map of in-flight sequence numbers, handle confirm callbacks, resend on nack or timeout. Best throughput.

Confirms are **not** transactions. (AMQP `tx` transactions exist but are much slower and not recommended.) Confirms give at-least-once publishing: after a timeout you may resend, creating duplicates, so consumers need dedup ([[delivery-guarantees]]).

### Consumer acknowledgements and prefetch

- **Manual ack** (`basic.ack`) after the work is done. `basic.nack`/`basic.reject` with `requeue=false` sends the message to the dead-letter exchange (or drops it if none) and with `requeue=true` puts it back at its original position where possible.
- Unacked messages from a closed channel or dead connection are requeued automatically. A consumer **delivery acknowledgement timeout** (default 30 minutes in 3.8.15+ and 4.x) closes a channel that holds an unacked message too long, so long-running jobs must ack earlier or raise `consumer_timeout`.
- **Prefetch** (`basic.qos`, also called QoS) caps unacked messages per consumer (per-channel scope is the default in 0-9-1 clients). Choosing it:
  - `1`: fair dispatch for long, uneven jobs; lowest throughput due to the round trip per message.
  - `10` to `100`: typical for short jobs.
  - Very large or unlimited: one consumer hoards messages, starving others and inflating memory.

A rough formula: `prefetch ≈ throughput_per_consumer × round_trip_time` for fast handlers, bounded by how much work you can afford to redo after a crash.

### Durability

For a message to survive a node restart you need **all** of: a **durable** queue (or a quorum queue or stream, which are always durable), a **persistent** message (`delivery_mode=2`) and a durable exchange (so the binding structure is recovered). Classic queue persistence writes through the message store and is flushed in batches, so without confirms there is a small window of loss even for persistent messages. Quorum queues fsync via the Raft log before confirming.

### Dead-lettering and TTL

A **dead-letter exchange (DLX)** receives messages that are:

1. rejected or nacked with `requeue=false`,
2. expired by **TTL**,
3. dropped because the queue exceeded `max-length` or `max-length-bytes` with `overflow=drop-head`,
4. over a quorum queue's `delivery-limit` (the poison message guard).

Configure with a **policy** (preferred; changeable at runtime) rather than queue arguments:

```bash
$ rabbitmqctl set_policy dlx-orders "^orders\." \
    '{"dead-letter-exchange":"dlx","dead-letter-routing-key":"orders.dead"}' \
    --apply-to queues
```

Dead-lettered messages get `x-death` headers recording the reason, count and original queue, which is useful for retry counters. **TTL** options: per-queue `x-message-ttl`; per-message `expiration` property (string of milliseconds; with classic queues an expired message is only removed once it reaches the head of the queue, so mixed TTLs can leave dead messages in the middle); and queue TTL `x-expires` that deletes unused queues.

A **delayed retry** pattern uses a retry queue with `x-message-ttl: 30000` whose dead-letter exchange routes back to the main queue. After the TTL, the message "expires" into the main queue again. Quorum queues provide **at-least-once dead-lettering** (an opt-in setting, with a trade-off in memory) so a DLX move is not lost on failures.

```mermaid
flowchart LR
  P["Producer"] --> MQ["Main queue"]
  MQ --> W["Worker"]
  W -->|"nack requeue false"| DLX["Dead-letter exchange"]
  DLX --> RQ["Retry queue, TTL 30 s"]
  RQ -->|"expires"| MQ
  DLX --> DQ["Dead-letter queue after N tries"]
```

### Quorum queues

**Quorum queues** are the replicated queue type built on the **Raft** consensus algorithm (a leader replicates a log to followers and commits once a majority acknowledges; see [[system-design/consensus-raft]]). Properties:

- Replicated across the cluster (default 3 members) with automatic leader election. They tolerate loss of a minority of replicas: with 3 members, 1 failure; with 5, 2.
- Data safety is the focus: messages are written to disk and fsynced before confirm. Throughput is lower than a non-replicated classic queue and uses more disk and memory.
- **Poison message handling**: `x-delivery-limit` (a default limit of 20 in 4.x) dead-letters or drops a message redelivered too many times. Returned deliveries count via `x-delivery-count`.
- Always durable, not exclusive, no non-durable mode. Limited priority support (two levels in 4.x).
- **Replaces classic mirrored queues**, which were removed in RabbitMQ 4.0.
- Choose an **odd** cluster size; a 2-node cluster has no majority after one failure.
- Since 4.x quorum queues also support a "single active consumer" mode for strict ordering with failover, and consumer priorities.

Classic queues (now "classic queues v2" storage) are still fine for transient, high-throughput, non-critical data on a single node.

### Streams

A **stream** is an append-only, replicated log inside RabbitMQ (introduced in 3.9). Consumers read non-destructively from any **offset**, and many consumers can read the same data, with retention by size or age. Streams target fan-out to large numbers of consumers, replay and very high throughput (millions of messages a second in vendor tests, hardware dependent). Use the native **stream protocol** (port 5552) for best performance, or AMQP 0-9-1 with `x-stream-offset` and mandatory prefetch. Pick streams when you need Kafka-like replay without running Kafka; pick quorum queues for classic work distribution ([[choosing-a-broker]]).

| | Classic queue | Quorum queue | Stream |
| --- | --- | --- | --- |
| Replication | None (mirroring removed in 4.0) | Raft, majority | Replicated log |
| Message removal | On ack | On ack | By retention, not by ack |
| Replay | No | No | Yes |
| Typical use | Transient, non-critical | Default for durable work queues | Event log, large fan-out |
| Throughput | High | Moderate | Very high |

### Clustering and high availability

A **cluster** is several nodes sharing metadata (users, vhosts, exchanges, queue definitions, bindings). Metadata is stored in a Raft-based store: **Mnesia** historically, with **Khepri** introduced in 4.0 and becoming the default in later 4.x releases (check your version's release notes). Queue contents are *not* automatically shared: each queue type decides its own replication.

Practical guidance:

- Run **3 or 5 nodes** (odd), spread across availability zones, on the same low-latency network (LAN). Clusters across WANs are not supported for this use; use **federation** or the **Shovel** plugin to link brokers across regions.
- Clients should know several node addresses (or use a load balancer or DNS) and use **automatic connection recovery**; they must re-declare topology and resume consumers after failover.
- **Network partitions**: configure partition handling (`pause_minority` is recommended for most clusters); with quorum queues and Khepri, a minority partition simply cannot make progress.
- Rolling upgrades are supported between adjacent feature releases; enable feature flags after all nodes are upgraded.
- Blue-green deploys between versions and mirrored-to-quorum migration are covered in the official upgrade docs.

### Resource alarms and flow control

RabbitMQ protects itself:

- **Memory alarm**: when memory use passes `vm_memory_high_watermark` (0.4 of RAM in older releases; newer 4.x releases raised the default, so check your version), the broker blocks publishing connections.
- **Disk alarm**: when free disk drops below `disk_free_limit`, publishers are blocked.
- **Credit-based flow control** slows fast publishers inside the broker, visible as connections in `flow` state.

Blocked or flowing connections are a sign that consumers are too slow. Size disks for the worst-case backlog, not average.

### Monitoring

Enable the **management plugin** (UI and HTTP API, port 15672, suitable for humans) and the **Prometheus plugin** (port 15692, metrics for dashboards; Grafana dashboards are published by the RabbitMQ team). Watch:

| Metric | Meaning | Alert when |
| --- | --- | --- |
| `messages_ready` | Waiting for a consumer | Growing steadily |
| `messages_unacknowledged` | Delivered but unacked | Near prefetch times consumers, or stuck |
| Consumer count | Consumers per queue | Drops to 0 |
| Publish vs deliver/ack rate | Inflow vs outflow | Inflow persistently above outflow |
| Memory and disk alarms | Resource protection tripped | Any alarm |
| Connections in `blocked`/`flow` | Back-pressured publishers | Sustained |
| Quorum queue leader/follower lag | Replication health | Followers far behind |
| File descriptors / sockets used | Connection limits | Above 80% |

Also set up health checks (`rabbitmq-diagnostics check_running`, `check_local_alarms`), log shipping and alerts on DLQ depth.

## Example

### Reliable publisher with confirms (Python, pika)

```python
import os, pika

conn = pika.BlockingConnection(pika.URLParameters(os.environ["AMQP_URL"]))
ch = conn.channel()
ch.confirm_delivery()                                  # enable publisher confirms
ch.queue_declare(
    queue="invoices", durable=True,
    arguments={"x-queue-type": "quorum", "x-delivery-limit": 5,
               "x-dead-letter-exchange": "dlx", "x-dead-letter-routing-key": "invoices.dead"},
)

try:
    ch.basic_publish(
        exchange="", routing_key="invoices", body=b'{"id":"inv-1"}',
        properties=pika.BasicProperties(delivery_mode=2, message_id="inv-1"),
        mandatory=True,                                # raise if unroutable
    )
    print("confirmed by broker")                       # reached only after a confirm
except pika.exceptions.UnroutableError:
    print("returned: no queue matched")
except pika.exceptions.NackError:
    print("broker refused: retry or alert")
```

Expected output: `confirmed by broker`. With `BlockingConnection`, `confirm_delivery()` makes each publish synchronous; for throughput use an async client or batch publishes.

### Consumer with manual ack and bounded retry (Node, amqplib)

```ts
import amqp from "amqplib";

const conn = await amqp.connect(process.env.AMQP_URL!);
const ch = await conn.createChannel();
await ch.prefetch(10);

await ch.consume("invoices", async (msg) => {
  if (!msg) return;
  try {
    await processInvoice(JSON.parse(msg.content.toString()));  // idempotent!
    ch.ack(msg);
  } catch (err) {
    const permanent = err instanceof ValidationError;
    // requeue=false sends to the DLX; quorum delivery-limit bounds transient retries
    ch.nack(msg, false, !permanent);
  }
});
```

For transient errors the code requeues, and the quorum queue's `x-delivery-limit` (5 above) eventually dead-letters the message so it cannot loop forever.

### Sizing a quorum queue cluster (worked numbers, illustrative)

A 3-node cluster with a 3-replica quorum queue survives 1 node loss. At 2,000 msg/s of 2 KB messages you write about 4 MB/s per replica to disk. If consumers stop for 1 hour the backlog is 7.2 million messages, about 14 GB per replica before overhead, so provision disk accordingly and alert long before the disk alarm.

## Pitfalls

- **Treating `basic.publish` returning as success.** Without confirms, a returned call proves nothing. Enable confirms.
- **Requeue loops.** `nack(requeue=true)` on a deterministic failure spins forever. Use a delivery limit or DLX.
- **Even-sized clusters or two-node clusters.** No majority after a single failure. Use 3 or 5.
- **Huge prefetch with slow work.** Hoarded messages are redelivered together on a crash and starve other consumers.
- **Long jobs hitting `consumer_timeout`.** The channel is closed and messages redelivered. Ack earlier, split work, or raise the timeout deliberately.
- **Queues growing silently.** Memory alarms then stall all publishers, including unrelated services on the same broker. Set `max-length` or TTLs and alert on depth and age.
- **Relying on mirrored queue docs.** Mirroring was removed in 4.0; migrate to quorum queues.
- **No reconnect logic.** Node failures drop connections; clients must reconnect, re-declare topology and resume consuming.

> **Note:** A quorum queue protects against *node* loss, not against *logic* errors. A bad consumer that acks everything, or an operator who deletes the queue, still loses data. Keep the source of truth elsewhere for critical flows, and use the outbox ([[messaging-patterns]]).

## Revision questions

<details>
<summary>How do you make sure a message is not lost on the way to RabbitMQ and while it sits in the broker?</summary>

Enable publisher confirms and wait for them (resending on nack or timeout), publish persistent messages to a durable replicated queue, ideally a quorum queue (written to disk on a majority before the confirm). Use mandatory or an alternate exchange so unroutable messages are detected.

</details>

<details>
<summary>What does prefetch do and how do you choose a value?</summary>

Prefetch limits unacknowledged messages delivered to a consumer. Too low underuses the consumer because of the ack round trip; too high lets one consumer hoard messages and inflates memory and redelivery after a crash. Use 1 for long uneven jobs, tens to hundreds for short ones, and tune against measured throughput and the cost of redoing unacked work.

</details>

<details>
<summary>How do quorum queues differ from classic queues and from streams?</summary>

Quorum queues replicate with Raft, need a majority, fsync before confirm and are the recommended durable work queue; classic queues are unreplicated (mirroring was removed in 4.0) and faster for non-critical data. Streams are append-only logs with non-destructive reads, offsets and retention, intended for replay and high fan-out rather than ack-removal.

</details>

<details>
<summary>How do you build a retry-with-delay and dead-letter flow in RabbitMQ?</summary>

On failure, nack with requeue false so the message dead-letters to a retry exchange and queue that has a message TTL. When the TTL expires the retry queue dead-letters it back to the main exchange. Track attempts via the `x-death` header (or use a quorum queue delivery limit) and after N attempts route to a final dead-letter queue for inspection.

</details>

<details>
<summary>Why run three nodes and not two, and what happens in a partition?</summary>

Raft-based features (quorum queues, the metadata store) need a majority. With two nodes, losing one leaves no majority, so progress stops; three nodes tolerate one failure. In a partition only the side with a majority can continue, which protects consistency; configure `pause_minority` and make clients reconnect.

</details>

<details>
<summary>Which broker metrics would you alert on?</summary>

Ready and unacknowledged message counts (and age), consumer count falling to zero, publish rate persistently above ack rate, memory and disk alarms, blocked or flow-controlled connections, dead-letter queue depth, file descriptor usage and quorum queue replication lag.

</details>

## Related

- [[rabbitmq]] for exchanges, queues and the basic model
- [[delivery-guarantees]] for at-least-once, idempotency and DLQs in general
- [[messaging-patterns]] for outbox, retry and saga patterns
- [[system-design/consensus-raft]] for the Raft algorithm behind quorum queues
- [[amazon-mq]] for managed RabbitMQ clusters on AWS
- [[choosing-a-broker]] for quorum queues vs streams vs Kafka
- [[backend/resilience-patterns]] for retries and circuit breakers around consumers
- [[devops/monitoring-alerting]] for alerting practice
