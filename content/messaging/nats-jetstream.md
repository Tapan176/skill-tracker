---
title: "NATS and JetStream"
summary: "A lightweight messaging system: core NATS subjects, wildcards, request-reply and queue groups, then JetStream for persistence with streams, push and pull consumers, acks, key-value and object stores, and clustering."
parent: null
order: 60
level: intermediate
tags: [nats, jetstream, messaging, pubsub]
updated: 2026-12-09
sources:
  - https://docs.nats.io/nats-concepts/what-is-nats
  - https://docs.nats.io/nats-concepts/subjects
  - https://docs.nats.io/nats-concepts/jetstream
  - https://docs.nats.io/nats-concepts/jetstream/consumers
  - https://docs.nats.io/nats-concepts/jetstream/key-value-store
  - https://docs.nats.io/running-a-nats-service/configuration/clustering/jetstream_clustering
---

## TL;DR

**NATS** is a small, very fast messaging server written in Go. **Core NATS** is fire-and-forget publish/subscribe over hierarchical subjects with wildcards, request-reply and queue groups; it keeps nothing, so a subscriber that is offline misses messages (at-most-once). **JetStream** is the built-in persistence layer: it stores messages in **streams**, and **consumers** track delivery with acknowledgements, giving at-least-once delivery and, with deduplication, effectively-once publishing. JetStream also provides a key-value store and an object store built on streams.

## Explained simply

### The problem, before any jargon

Services in a system need to tell each other things: "an order was created", "what is the price of sku-1?", "please resize this image". Calling each other directly over HTTP ties them together: the caller must know the receiver's address, and if the receiver is down, the call fails. A **messaging system** sits in the middle. Senders hand messages to it, receivers ask it for messages, and neither needs to know where the other runs.

**NATS** is one such system: a single small, very fast server program. On its own (called **core NATS**) it is like live radio: messages go to whoever is listening right now and are not kept. That is perfect for quick questions and live updates, but if the billing service is restarting when "order created" goes out, billing never hears it. **JetStream** is the part of the same server that writes messages down so they can be read later, retried after failures and replayed.

### The picture to keep in your head

Picture a hallway with a loudspeaker, and later a notebook beside it.

- A **subject** is the channel name you shout on, a dotted string from general to specific: `orders.eu.created`. Publishing means shouting a message on a subject.
- Subscribing means standing in the hallway listening for certain subjects. Listeners can use **wildcards**: `*` matches exactly one word (`orders.*.created` hears `orders.eu.created`), and `>` matches one or more words at the end (`orders.>` hears everything under `orders`).
- A **queue group** is a team of workers who all listen under the same team name. Each message goes to only *one* member of the team, which spreads the work. Adding a worker is just starting another listener with the same team name.
- **Request-reply** is asking a question and waiting for one answer: the asker includes a private return address (an "inbox" subject), and the responder shouts the answer there.
- In core NATS, if nobody is in the hallway, the message is simply lost. This is **at-most-once** delivery: zero or one copies arrive.

JetStream adds the notebook:

- A **stream** is the notebook. It writes down every message on the subjects it watches (stream `ORDERS` watches `orders.>`) and numbers each one with a **sequence number**: 1, 2, 3...
- A **consumer** is a reader with a bookmark into the stream. Several consumers can read the same stream independently (billing, analytics, audit), each with its own bookmark. A **durable** consumer has a name and keeps its bookmark when its program restarts.
- An **ack** (acknowledgement) is the reader ticking an item: "done with this one". If no tick arrives within the **ack wait** time (30 seconds by default), the stream offers the message again. This makes delivery **at-least-once**: every message arrives, but sometimes twice, so the handling code must be safe to run twice (**idempotent**).

### Step by step: one order through billing

Setup: stream `ORDERS` on `orders.>`, durable consumer `billing` reading `orders.*.created`, with `ack_wait` 30 seconds, `max_deliver` 5 and explicit acks.

1. The order service publishes `{"id":42}` to `orders.eu.created` with the header `Nats-Msg-Id: order-42-created`. The stream stores it as sequence 1 and replies with an ack saying `ORDERS 1`. The publisher now knows the message is safely stored.
2. The publisher's network blips and it is not sure the first publish worked, so it sends the same message again with the same id. The stream remembers ids for its **duplicate window** (2 minutes by default), recognises `order-42-created` and does not store a second copy.
3. The billing worker pulls a batch and receives sequence 1 (delivery attempt 1). It starts charging the card and crashes before acking.
4. 30 seconds pass with no ack. JetStream makes sequence 1 available again.
5. The restarted worker, or a second worker sharing the `billing` consumer, receives it (attempt 2). Because the charge code checks "was order 42 already charged?", a half-finished first attempt does not cause a double charge.
6. This time the payment provider is down. The worker sends a **nak** with a 5 second delay ("not now, try again later").
7. Attempt 3 succeeds and the worker sends an ack. The `billing` bookmark moves past sequence 1.
8. Meanwhile the analytics consumer read the same sequence 1 at its own pace. Billing's acks do not affect it.

| Step | Event | Delivery attempt | Outcome |
| --- | --- | --- | --- |
| 1 | Publish with id | | Stored as seq 1 |
| 2 | Retry publish, same id | | Duplicate dropped |
| 3 | Worker crashes | 1 | No ack |
| 4-5 | Ack wait expires, redelivered | 2 | Payment provider down, nak with 5 s delay |
| 7 | Redelivered | 3 | Ack, done |

If a message failed five times (`max_deliver` 5), JetStream would stop redelivering it and publish an advisory event. You can listen for that event to move the message aside as a **dead letter** for a human to inspect.

### When messages leave the notebook

Each stream has a **retention policy**, which decides when stored messages are deleted:

- **limits** (the default): keep messages until a limit is hit, such as 7 days or a maximum size. Readers can replay history, like a log.
- **interest**: delete a message once every existing consumer has acked it.
- **workqueue**: delete a message as soon as one consumer acks it, so each task is done once, like a classic job queue.

### Push or pull

A **pull consumer** asks for messages in batches when it is ready, so a slow worker is never flooded; this is the recommended choice for workers. A **push consumer** has the server send messages as they arrive, which is simple for low-latency streaming but easier to overwhelm. The setting `max_ack_pending` caps how many unacked messages a consumer may have out at once, which is the main brake against overload.

### Extras built on streams

JetStream reuses streams for a **key-value store** (keep only the latest message per key, with revision numbers for safe "update only if unchanged" writes) and an **object store** for larger files split into chunks. In a cluster, each stream can be copied to 3 servers using the Raft agreement protocol, so losing one server loses nothing.

### How you will use this

- Live updates, quick service-to-service questions, telemetry where a lost message is fine: core NATS.
- Anything that must not be lost (orders, payments, jobs): publish to a JetStream stream and check the publish ack.
- Retrying publishes safely: set a message id so duplicates are dropped.
- Workers: durable pull consumers with explicit acks, `max_deliver` and idempotent handlers.
- Long-running work: send "in progress" signals or raise `ack_wait`, or the message is redelivered while still being processed.
- Clustering: use 3 or 5 servers and replicas, never 2.

## Core idea

### Core NATS

A **NATS server** (`nats-server`, a single static binary) accepts client connections. Clients publish messages to a **subject**, a dot-separated string such as `orders.eu.created`. Subscribers register interest in a subject and the server routes matching messages to them. Messages are tiny payloads (default maximum 1 MB, configurable up to 64 MB, though keeping messages small is advised) plus optional headers.

Core NATS characteristics:

- **At-most-once** delivery. If no subscriber is connected, the message is dropped. If a subscriber is slow, the server may disconnect it as a "slow consumer" rather than buffer without limit.
- **No broker-side state per message**, no disk, no queues to declare. Subjects are created simply by using them.
- **Location transparency**: clients connect to any server in a cluster; the cluster routes interest.

#### Subjects and wildcards

Subjects are tokens separated by `.`. Two wildcards work in subscriptions (not in publishes):

| Wildcard | Meaning | Example subscription | Matches | Does not match |
| --- | --- | --- | --- | --- |
| `*` | Exactly one token | `orders.*.created` | `orders.eu.created` | `orders.created`, `orders.eu.west.created` |
| `>` | One or more trailing tokens (only at the end) | `orders.>` | `orders.eu`, `orders.eu.created.v2` | `orders` |

Design subjects as a hierarchy from general to specific (`<domain>.<region>.<entity>.<event>`), because wildcards match on token positions. Names reserved for the system start with `$` (for example `$JS.API.>` is JetStream's API, `$SYS.>` is system events). Subject names are case sensitive and should avoid spaces and wildcard characters.

#### Messaging patterns in core NATS

```mermaid
flowchart LR
  P["Publisher"] -->|"orders.eu.created"| S(("NATS server"))
  S --> A["Sub: orders.>"]
  S --> B["Sub: orders.*.created"]
  S --> C["Queue group workers: 1 of N"]
```

1. **Publish/subscribe (fan-out)**: every matching subscriber gets a copy.
2. **Queue groups (load balancing)**: subscribers that share a **queue group name** form a group, and each message goes to exactly one member, chosen by the server. Scaling is just starting more subscribers with the same queue name; no rebalancing protocol or partitions.
3. **Request-reply**: the requester publishes with a unique **reply subject** (an auto-generated "inbox", for example `_INBOX.abc123`) and subscribes to it; the responder publishes the answer to that subject. Clients wrap this in a `request()` call with a timeout. If nobody is listening, NATS can return a fast **no responders** (503) status instead of waiting for the timeout. Combined with queue groups, this is a simple load-balanced RPC.
4. **Scatter-gather**: one request, many responders, collect the first N replies or all within a time window.

Because of these patterns NATS is often used as a service mesh-like control plane, for microservice RPC, IoT telemetry and edge messaging. See [[messaging-patterns]] for the general forms.

### JetStream: persistence

JetStream is enabled per server (`-js` flag or config) and is part of the same binary. Its main objects:

- **Stream**: a named, replicated, append-only message store that captures messages published to a set of subjects (for example stream `ORDERS` with subjects `orders.>`). A stream has a **retention policy**, a **storage** backend (`file` or `memory`) and **replicas** (1, 3 or 5).
- **Consumer**: a view onto a stream with its own cursor and acknowledgement tracking. Many consumers can read the same stream independently, like consumer groups in [[kafka]] but with per-message acks.
- **Account / domain**: JetStream resources are scoped to accounts (NATS's multi-tenancy unit); domains separate JetStream clusters, for example hub and leaf deployments.

```mermaid
flowchart LR
  PUB["Publisher"] -->|"orders.eu.created"| ST[("Stream ORDERS<br/>subjects orders.>")]
  ST --> C1["Consumer billing<br/>durable pull"]
  ST --> C2["Consumer analytics<br/>durable push, deliver all"]
  ST --> C3["Consumer audit<br/>ephemeral"]
```

#### Stream retention policies

| Policy | Messages are removed when | Behaves like | Use for |
| --- | --- | --- | --- |
| `limits` (default) | A limit is hit: max age, max bytes, max messages, max messages per subject | A log (Kafka-style) | Event history, replay, many independent readers |
| `interest` | All currently defined consumers have acked the message | Pub/sub with durability for known subscribers | Fan-out where messages are useless without readers |
| `workqueue` | A consumer acks the message (each message consumed once; consumers must have non-overlapping filters) | A queue (RabbitMQ or SQS style) | Task distribution |

Other stream options: `discard` policy when full (`old` removes oldest, `new` rejects new), `duplicate_window` (default 2 minutes) for publish deduplication, `max_msgs_per_subject` (set to 1 to keep only the latest value per subject, the basis of the KV store), and stream **mirrors** and **sources** to replicate or aggregate streams across clusters.

#### Publishing with acknowledgement

With JetStream a publish is a request: the server writes to the stream (replicated by Raft if `replicas > 1`) and replies with an ack containing the stream name and **sequence number**. If you send a `Nats-Msg-Id` header, the server drops duplicates within the duplicate window, so retried publishes are not stored twice. That is "exactly-once publishing" within the window; end-to-end exactly-once still needs idempotent consumers (see [[delivery-guarantees]]).

#### Consumers: all the kinds

A consumer defines which messages, from where, how delivered and how acknowledged.

**Push versus pull delivery**

| Kind | How messages arrive | Flow control | Best for |
| --- | --- | --- | --- |
| **Push consumer** | Server pushes to a delivery subject that your client subscribes to (optionally in a queue group) | Server-side flow control and idle heartbeats; you can still be overwhelmed | Simple streaming, low latency, fan-out |
| **Pull consumer** | Client asks for batches (`fetch(batch, expires)` or continuous `consume`) | Client controls rate by how much it requests | Scalable workers, backpressure, horizontal scaling (preferred for new designs) |

**Durable versus ephemeral**

- **Durable consumer** has a name; its state (delivered and acked positions) survives client disconnects and server restarts. Resume where you stopped.
- **Ephemeral consumer** is removed after a period with no active client (inactive threshold). Use for ad hoc readers or tailing.

**Delivery start policies** (`deliver_policy`): `all` (from the first message), `last` (last message), `new` (only future messages), `by_start_sequence`, `by_start_time`, `last_per_subject` (latest message of each matching subject, great for state snapshots).

**Ack policies**

| Policy | Meaning |
| --- | --- |
| `explicit` (default for pull) | Each message must be acked individually |
| `all` | Acking message N implicitly acks everything up to N (cumulative, like a Kafka offset) |
| `none` | No acks; at-most-once delivery from the stream |

**Ack types** the client can send: `Ack` (done), `Nak` (redeliver now, optionally with delay), `InProgress` (extend the ack wait, like a heartbeat for long work), `Term` (never redeliver, poison message), and `AckSync` (wait for server confirmation). If no ack arrives within `ack_wait` (default 30 seconds), the message is redelivered, up to `max_deliver` attempts. Use `backoff` for increasing redelivery delays. Exhausted messages produce an advisory event on `$JS.EVENT.ADVISORY.CONSUMER.MAX_DELIVERIES.<stream>.<consumer>`, which you can subscribe to in order to build a **dead-letter** workflow (NATS has no built-in DLQ topic; you build one from advisories).

Other consumer settings: `filter_subject(s)` to read a subset of the stream, `max_ack_pending` (cap on unacked messages, the key backpressure knob), `replay_policy` (`instant` or `original` timing), `rate_limit`, `inactive_threshold`, and `priority_groups` for pinned or overflow pull consumers (nats-server 2.11 and later).

**Ordered consumer**: a lightweight ephemeral push consumer used by client libraries for in-order reads, which recreates itself automatically if it detects a gap.

#### Key-Value store and Object store

JetStream builds higher-level features out of streams:

- **KV store**: a bucket where each key is a subject in a stream with `max_msgs_per_subject=1` (or more for history). Operations: `put`, `get`, `create` (only if absent), `update` (compare-and-set by revision), `delete`, `purge`, `watch` (stream of changes) and `history`. Supports **TTL** per bucket (and, since 2.11, per key). Good for configuration, feature flags, leader election, small shared state. It is not a general database: no queries, values are limited in size.
- **Object store**: stores large blobs by chunking them into stream messages (default chunk 128 KB), with metadata and watching. Fine for artifacts, config bundles and ML models, not for huge media libraries.

#### Clustering and high availability

- **Core NATS cluster**: servers connected in a full mesh by routes. A **leaf node** connects a remote server or edge location to a hub, and **gateways** link separate clusters into a **super-cluster** across regions. Accounts isolate tenants.
- **JetStream clustering**: uses **Raft** (see [[system-design/consensus-raft]]). A meta group (cluster-wide) tracks stream and consumer assignments; each stream with `replicas: 3` has its own Raft group, and each consumer state is also replicated. Writes commit when a quorum of replicas has them. Use odd replica counts (3 is typical, 5 for very high availability); a cluster of 3 servers tolerates one failure.
- **Placement**: tags and cluster hints control where a stream lives; mirrors replicate streams across clusters asynchronously for DR or locality.

### Comparison: core NATS, JetStream and neighbours

| Aspect | Core NATS | JetStream | Kafka | RabbitMQ |
| --- | --- | --- | --- | --- |
| Persistence | None | File or memory, replicated | Disk log | Disk queues (and streams) |
| Delivery | At-most-once | At-least-once, dedupe on publish | At-least-once, EOS in Kafka loop | At-least-once with acks |
| Ordering | Per publisher per subject | Per stream (single Raft log) and per filtered consumer | Per partition | Per queue |
| Replay | No | Yes (deliver policies) | Yes | Streams only |
| Routing | Subject wildcards | Subject wildcards into streams | Topic and key | Exchanges and bindings |
| Scaling readers | Queue groups | Pull consumers, many consumers | Partitions bound readers | Competing consumers |
| Ops footprint | One tiny binary | Same binary | Brokers plus KRaft controllers | Erlang node cluster |

See [[choosing-a-broker]] for a full decision flow.

## Example

### 1. Core NATS with the CLI

```bash
# start a server with JetStream enabled (data in ./nats-data)
nats-server -js -sd ./nats-data &

# terminal A: a queue-group worker (two of these share the load)
nats sub "orders.*.created" --queue workers
# terminal B: publish
nats pub orders.eu.created '{"id":42}'
# terminal A prints:
# [#1] Received on "orders.eu.created"
# {"id":42}

# request-reply
nats reply svc.price '{"price": 9.99}' &
nats request svc.price 'sku-1'
# Sending request on "svc.price"
# {"price": 9.99}
```

### 2. JetStream stream and durable pull consumer (TypeScript, nats.js v2)

```ts
import { connect, AckPolicy, DeliverPolicy, RetentionPolicy, StorageType } from "nats";

const nc = await connect({ servers: process.env.NATS_URL });
const jsm = await nc.jetstreamManager();

await jsm.streams.add({
  name: "ORDERS",
  subjects: ["orders.>"],
  retention: RetentionPolicy.Limits,
  storage: StorageType.File,
  num_replicas: 3,                       // needs a 3-node cluster
  max_age: 7 * 24 * 3600 * 1e9,          // nanoseconds: keep 7 days
  duplicate_window: 120 * 1e9,
});

await jsm.consumers.add("ORDERS", {
  durable_name: "billing",
  ack_policy: AckPolicy.Explicit,
  deliver_policy: DeliverPolicy.All,
  filter_subject: "orders.*.created",
  ack_wait: 30 * 1e9,
  max_deliver: 5,
  max_ack_pending: 100,
});

const js = nc.jetstream();
// publish with a dedupe id: a retry with the same id inside the window is dropped
const ack = await js.publish("orders.eu.created", JSON.stringify({ id: 42 }), { msgID: "order-42-created" });
console.log(ack.stream, ack.seq); // ORDERS 1

const consumer = await js.consumers.get("ORDERS", "billing");
const msgs = await consumer.consume({ max_messages: 50 });
for await (const m of msgs) {
  try {
    await handle(JSON.parse(m.string()));   // idempotent business logic
    m.ack();
  } catch (e) {
    m.nak(5000);                            // retry in 5 seconds
  }
}
```

### 3. KV store as a lock and config holder (Python, nats-py)

```python
import asyncio, os, nats
from nats.js.errors import KeyWrongLastSequenceError, KeyNotFoundError

async def main():
    nc = await nats.connect(os.environ["NATS_URL"])
    js = nc.jetstream()
    kv = await js.create_key_value(bucket="CONFIG", history=5, ttl=3600)

    await kv.put("feature.checkout_v2", b"on")
    entry = await kv.get("feature.checkout_v2")
    print(entry.value, entry.revision)       # b'on' 1

    # optimistic concurrency: update only if the revision is still what we read
    try:
        await kv.update("feature.checkout_v2", b"off", last=entry.revision)
    except KeyWrongLastSequenceError:
        print("someone else changed it first")

    # create succeeds only if the key does not exist: a simple lock/leader claim
    try:
        await kv.create("leader", b"node-1")
    except Exception:
        print("another node is leader")

asyncio.run(main())
```

## Pitfalls

- **Expecting core NATS to be durable.** Without JetStream, offline subscribers lose messages. If a message matters, publish to a JetStream stream and use `js.publish` (the ack proves it was stored).
- **Overlapping stream subjects.** Two streams cannot capture the same subject. Plan subject namespaces before creating streams.
- **Workqueue streams with overlapping consumers.** In `workqueue` retention, consumers need non-overlapping `filter_subject`s, or the server rejects them. Use limits retention if several independent readers need the same data.
- **Unbounded redelivery.** Without `max_deliver` a poison message loops forever. Set it, add a backoff list, and subscribe to the max-deliveries advisory to park messages.
- **Long processing without `InProgress`.** If work outlasts `ack_wait`, the message is redelivered while still being processed, causing duplicates. Send `InProgress` or raise `ack_wait`.
- **Wildcards in publish subjects and sloppy subject design.** Publishes must use concrete subjects; flat or random subjects make permissions and routing hard. Use a stable hierarchy.
- **Even replica counts or two-node clusters.** Raft needs a majority; 2 nodes cannot tolerate a failure. Use 3 or 5.
- **Treating KV as a database.** There are no secondary indexes or queries, values should stay small and history is bounded. Use it for configuration and coordination.

> **Note:** NATS and JetStream capabilities depend on the server version (2.10 and 2.11 added per-message TTL, priority groups and other features; later 2.x releases continue to add features). Check the release notes for your server and client library versions before depending on a newer feature.

## Revision questions

<details>
<summary>What is the difference between core NATS and JetStream?</summary>

Core NATS is in-memory, fire-and-forget routing with at-most-once delivery: no subscriber means the message is dropped. JetStream, built into the same server, persists messages into replicated streams, tracks consumer positions and acks, supports replay and redelivery, and gives at-least-once delivery with publish deduplication.

</details>

<details>
<summary>How do subject wildcards and queue groups work in NATS?</summary>

`*` matches exactly one token and `>` matches one or more trailing tokens, only in subscriptions. Subscribers sharing a queue group name receive each message on a single, server-chosen member, which gives load balancing without partitions or rebalancing. Subscribers outside any queue group still receive their own copy.

</details>

<details>
<summary>Compare push and pull consumers, and durable and ephemeral ones.</summary>

Push consumers have the server deliver to a subject, which is simple and low latency but gives the server control over rate. Pull consumers have the client request batches, which gives natural backpressure and horizontal scaling, so they are preferred for workers. Durable consumers have a name and persisted state that survives disconnects; ephemeral ones are deleted after inactivity and suit temporary readers.

</details>

<details>
<summary>Explain JetStream retention policies and which to pick for a task queue.</summary>

`limits` keeps messages until age, size or count limits (log-like, many independent readers, replay). `interest` deletes a message once all existing consumers have acked it. `workqueue` deletes a message once any consumer acks it, so each message is processed once. For a task queue choose `workqueue` with non-overlapping consumer filters; for event history choose `limits`.

</details>

<details>
<summary>How does JetStream achieve exactly-once publishing, and what remains at-least-once?</summary>

Publishers set a unique `Nats-Msg-Id`; the server drops repeats inside the stream's `duplicate_window`, so a retried publish is stored once and the ack returns the same sequence. Consumption is still at-least-once because an ack can be lost or `ack_wait` can expire, so handlers must be idempotent. Double ack (`AckSync`) narrows but does not remove the window.

</details>

<details>
<summary>How is a JetStream stream made highly available?</summary>

Set `replicas` to 3 (or 5). Each stream forms a Raft group across servers; a write is acknowledged once a quorum has it, and a leader election happens if the leader fails. Consumer state is replicated too. Clusters need an odd number of nodes, and mirrors or sources replicate asynchronously across clusters or regions.

</details>

## Related

- [[messaging-fundamentals]] for queues, pub/sub and logs as the underlying models
- [[delivery-guarantees]] for acks, redelivery, idempotent consumers and dead letters
- [[messaging-patterns]] for request-reply, competing consumers and fan-out
- [[kafka]] to compare JetStream's stream model with a partitioned log
- [[rabbitmq]] to compare subject routing with exchanges and bindings
- [[choosing-a-broker]] for when NATS fits and when it does not
- [[system-design/consensus-raft]] for the Raft algorithm behind JetStream replication
