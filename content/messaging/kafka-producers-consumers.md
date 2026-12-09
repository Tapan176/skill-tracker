---
title: "Kafka producers and consumers"
summary: "How Kafka clients really behave: partitioners and keys, acks, batching, the idempotent producer, consumer groups, every rebalance protocol and assignor, offset commit strategies, delivery semantics and lag."
parent: kafka
order: 10
level: advanced
tags: [kafka, producer, consumer, rebalancing]
updated: 2026-12-08
sources:
  - https://kafka.apache.org/documentation/#producerconfigs
  - https://kafka.apache.org/documentation/#consumerconfigs
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-848%3A+The+Next+Generation+of+the+Consumer+Rebalance+Protocol
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-429%3A+Kafka+Consumer+Incremental+Rebalance+Protocol
  - https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/
---

## TL;DR

A Kafka **producer** batches records per partition and sends them to the partition leader, with `acks`, retries and the **idempotent producer** controlling durability and duplicates. A **consumer** polls records, belongs to a **consumer group** that splits partitions among members, and records progress by **committing offsets**. When membership changes the group **rebalances**; choosing the right assignor, protocol and commit strategy decides whether you get at-most-once, at-least-once or effectively-once behaviour and how much lag you accumulate.

## Core idea

For the cluster side (partitions, ISR, replication) see [[kafka]]. This note is about the client side.

### Producer pipeline

```mermaid
flowchart LR
  A["send(record)"] --> B["Serializer"]
  B --> C["Partitioner"]
  C --> D["Per-partition batch in accumulator"]
  D --> E["Sender thread"]
  E --> F["Leader broker"]
  F --> G["Ack or error and retry"]
```

1. **Serialize** key and value to bytes (String, Avro, Protobuf, JSON; see [[kafka-ecosystem]]).
2. **Partition**: choose a partition (below).
3. **Accumulate** into a per-partition batch in a memory buffer (`buffer.memory`, default 32 MiB). `send()` is asynchronous and returns a Future.
4. **Send**: a background thread ships ready batches to each leader. Several in-flight requests per connection are allowed (`max.in.flight.requests.per.connection`, default 5).
5. **Ack**: the leader responds according to `acks`.

### Partitioner types

| Partitioner | Behaviour | Use when |
| --- | --- | --- |
| Default with key | murmur2(key) mod partition count | Per-key ordering |
| Default without key | "Sticky": fill one batch for a partition, then switch (Kafka 3.3+ adaptive) | Even load, best batching |
| Round-robin (`RoundRobinPartitioner`) | Rotate every record | Uniform spread but small batches |
| Explicit partition | Set partition in `ProducerRecord` | You compute placement yourself |
| Custom `Partitioner` | Your class: e.g. route VIP tenants to dedicated partitions, avoid hot keys by salting | Skewed keys, special routing |

Salting a hot key (`customer42#0..#7`) spreads load but gives up ordering across the salts.

### acks, retries, timeouts

| `acks` | Meaning | Risk |
| --- | --- | --- |
| `0` | Do not wait | Fastest, loses data silently |
| `1` | Leader wrote it locally | Lost if leader dies before followers copy |
| `all` / `-1` | All in-sync replicas have it (and at least `min.insync.replicas`) | Highest latency, safest. Default since Kafka 3.0 (with idempotence on) |

Retries are governed by `delivery.timeout.ms` (default 120 s), the overall upper bound for send plus retries, rather than a retry count. `request.timeout.ms` bounds each attempt.

### Batching and compression

- `batch.size` (default 16 KiB): max bytes per partition batch.
- `linger.ms` (default 5 ms in Kafka 4.0+, previously 0): how long to wait for more records before sending. Raising it trades a little latency for far better throughput and compression.
- `compression.type`: `none`, `gzip`, `snappy`, `lz4`, `zstd`. Compression is per batch, so bigger batches compress better. `zstd` and `lz4` are common defaults for choice.
- `max.request.size` and the broker's `message.max.bytes` cap record size (about 1 MiB by default). Put large blobs in object storage and send a reference (the claim-check pattern in [[messaging-patterns]]).

### The idempotent producer

Retries can duplicate a record: the leader wrote it but the ack was lost, so the client re-sends. With `enable.idempotence=true` (default since Kafka 3.0), the broker assigns the producer a **producer ID (PID)**, and each record batch carries a per-partition **sequence number**. The leader accepts a sequence only if it is exactly the next expected one, silently dropping duplicates and rejecting gaps. This gives exactly-once, in-order writes **per partition per producer session**. It does not cover restarts with a new PID or multi-partition atomicity; that is what transactions add in [[kafka-exactly-once]].

### Consumer groups

A **consumer group** (`group.id`) is a set of consumers cooperating on a topic: each partition is assigned to exactly one member of the group at a time, so max useful consumers equals partition count. Different groups are independent and each sees all records.

Key pieces:

- **Group coordinator**: a broker (chosen by hashing `group.id` to a partition of `__consumer_offsets`) that tracks membership and committed offsets.
- **Poll loop**: `poll()` fetches records and doubles as a liveness signal. If more than `max.poll.interval.ms` (default 5 min) passes between polls, the consumer is considered stuck and is removed.
- **Heartbeat**: a background thread (classic protocol) sends heartbeats every `heartbeat.interval.ms` (3 s); missing them for `session.timeout.ms` (45 s in modern clients) evicts the member.
- **Fetch tuning**: `fetch.min.bytes`, `fetch.max.wait.ms`, `max.poll.records` (default 500), `max.partition.fetch.bytes`.
- **`auto.offset.reset`**: `earliest`, `latest` (default) or `none`, used when the group has no committed offset or it is out of range.

### Rebalancing: protocols and assignors

A **rebalance** redistributes partitions when members join, leave or crash, or when topic partitions change.

**Rebalance protocols**

| Protocol | How it works | Notes |
| --- | --- | --- |
| Classic eager ("stop the world") | All members revoke all partitions, rejoin, a group leader computes the assignment, everyone receives it | Whole group pauses; simple but disruptive |
| Classic cooperative incremental (KIP-429) | Only partitions that must move are revoked, in two rounds; others keep processing | Use `CooperativeStickyAssignor` |
| **New consumer protocol (KIP-848)** | Server-side coordinator computes assignment, members heartbeat and reconcile incrementally, no global sync barrier. GA in Kafka 4.0 | `group.protocol=consumer`; assignors are server-side (`uniform`, `range`) |
| Static membership (KIP-345) | Set `group.instance.id`; a restart within `session.timeout.ms` keeps its partitions with no rebalance | Great for rolling deploys of stateful consumers |

**Assignors (classic protocol)**

| Assignor | Strategy |
| --- | --- |
| `RangeAssignor` | Per topic, contiguous ranges of partitions per consumer; can skew when many topics co-partitioned |
| `RoundRobinAssignor` | Deal partitions one by one across consumers |
| `StickyAssignor` | Balanced, and keeps as many previous assignments as possible |
| `CooperativeStickyAssignor` | Sticky plus incremental cooperative rebalancing (the recommended classic choice) |

**Rebalance storms** come from consumers exceeding `max.poll.interval.ms`, flapping pods, or GC pauses. Mitigate with static membership, cooperative or KIP-848 protocol, smaller `max.poll.records`, and moving slow work off the poll thread carefully (pausing partitions while processing).

### Offset commits

Committed offset = the position of the **next** record to read. Commit strategies:

| Strategy | How | Semantics |
| --- | --- | --- |
| Auto commit | `enable.auto.commit=true`, every `auto.commit.interval.ms` (5 s) during `poll()` | Can lose or duplicate on crash; fine for non-critical |
| Manual sync | `commitSync()` after processing a batch | At-least-once; blocks |
| Manual async | `commitAsync()` with callback | Faster; later commits may overtake failed earlier ones; do a final `commitSync()` on shutdown |
| Per-record or per-partition offsets | `commitSync(Map<TopicPartition, OffsetAndMetadata>)` | Fine-grained control |
| Commit before processing | Commit, then process | At-most-once (crash loses the record) |
| Process, then commit | Default pattern | At-least-once (crash reprocesses); make the handler idempotent |
| Offsets in the same DB transaction | Store offset in your DB with the result, `seek()` on assignment | Effectively-once into that DB |
| Transactional (consume-transform-produce) | `sendOffsetsToTransaction` | Exactly-once within Kafka, see [[kafka-exactly-once]] |

Manage rebalances with a `ConsumerRebalanceListener`: commit in `onPartitionsRevoked` so the next owner resumes cleanly.

### Lag

**Consumer lag** per partition = log end offset minus committed offset. Growing lag means consumers are slower than producers. Watch it with `kafka-consumer-groups.sh --describe`, JMX `records-lag-max`, or exporters such as Burrow or kafka-lag-exporter, and alert on **trend and time lag**, not just absolute offsets. Fix by scaling consumers (up to partition count), speeding processing, batching DB writes, or adding partitions.

## Explained simply

The producer is a mail clerk who does not run to the post office for every letter. They collect letters addressed to the same city into one bag (a batch), and leave when the bag is full or after a short wait (`linger.ms`). The post office replies "got it" either immediately, after the main office has it, or after all branch offices have it (`acks`). Each bag has a serial number from this clerk, so if the clerk sends the same bag twice by accident the post office says "already have it".

The consumer group is a team of readers dividing a set of mailboxes (partitions). Each mailbox has exactly one reader on the team. Each reader keeps a sticky note saying "I have read up to here" (the committed offset). If a reader goes home sick, the team redistributes mailboxes (rebalance). A good team only moves the orphaned mailboxes (cooperative); a bad one makes everyone stop and redo the whole assignment (eager). If a replacement reader reads the sticky note of the old one, they continue from there.

## Example

### Python producer (confluent-kafka) with durable settings

```python
from confluent_kafka import Producer
import json, os

p = Producer({
    "bootstrap.servers": os.environ["KAFKA_BOOTSTRAP"],
    "enable.idempotence": True,   # dedupe retries, implies acks=all
    "acks": "all",
    "linger.ms": 20,              # wait up to 20 ms to build bigger batches
    "compression.type": "zstd",
})

def on_delivery(err, msg):
    if err:
        print("FAILED", err)      # handle: log, dead-letter, alert
    else:
        print(f"ok {msg.topic()}[{msg.partition()}]@{msg.offset()}")

for i in range(3):
    evt = {"order_id": "o-1", "step": i}
    p.produce("orders", key="o-1", value=json.dumps(evt), on_delivery=on_delivery)
p.flush()   # block until all callbacks fire
```

Expected output (illustrative): `ok orders[1]@0`, `ok orders[1]@1`, `ok orders[1]@2`. Same key, same partition, increasing offsets.

### TypeScript consumer (kafkajs) with process-then-commit

```ts
import { Kafka } from "kafkajs";

const kafka = new Kafka({ clientId: "billing", brokers: [process.env.KAFKA_BOOTSTRAP!] });
const consumer = kafka.consumer({ groupId: "billing" });

await consumer.connect();
await consumer.subscribe({ topic: "orders", fromBeginning: false });

await consumer.run({
  autoCommit: false, // we commit manually after the work is durable
  eachMessage: async ({ topic, partition, message }) => {
    await handleIdempotently(message.key?.toString(), message.value?.toString()); // dedupe on key/id
    // commit the NEXT offset
    await consumer.commitOffsets([
      { topic, partition, offset: (BigInt(message.offset) + 1n).toString() },
    ]);
  },
});
```

If the process dies between `handleIdempotently` and the commit, the record is redelivered, which is why the handler must be idempotent (see [[system-design/idempotency-exactly-once]]).

### Inspect lag

```bash
bin/kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group billing
```

```text
GROUP    TOPIC   PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG  CONSUMER-ID
billing  orders  0          1200            1200            0    c1-...
billing  orders  1          800             1500            700  c2-...
```

Partition 1 is 700 records behind: either c2 is slow, or its partition is hotter. Resetting to replay (stop consumers first):

```bash
bin/kafka-consumer-groups.sh --bootstrap-server localhost:9092 --group billing \
  --topic orders --reset-offsets --to-datetime 2026-12-01T00:00:00.000 --execute
```

## Pitfalls

- Doing slow work inside the poll loop without tuning: exceeding `max.poll.interval.ms` kicks the consumer out and triggers a rebalance, duplicating work.
- Auto-commit with asynchronous processing: offsets may be committed before the work finishes, losing records on a crash.
- Assuming `acks=all` alone is durable: without `min.insync.replicas=2` and RF 3, `all` may mean just one replica.
- Setting `max.in.flight.requests.per.connection` above 5 with idempotence off, or relying on retries without idempotence: reordering and duplicates.
- More consumers than partitions: extras sit idle. Plan partitions for peak parallelism.
- Committing the record offset instead of offset+1, causing one reprocessed record on every restart.
- Using the eager assignor with large, stateful consumers so every deploy pauses the whole group.
- Ignoring poison messages: one undeserializable record blocks a partition forever. Send to a dead-letter topic and move on.

> **Note:** A consumer group's offsets are stored in the internal compacted topic `__consumer_offsets`. Offsets for an idle group expire after `offsets.retention.minutes` (7 days by default), after which `auto.offset.reset` applies again.

## Revision questions

<details>
<summary>What does enable.idempotence do and what are its limits?</summary>

The broker assigns a producer ID and the producer attaches a per-partition sequence number to every batch, so the leader drops duplicates caused by retries and detects gaps. It guarantees no duplicates and in-order writes per partition within one producer session. It does not cover multi-partition atomicity or a restarted producer with a new ID; transactions handle those.

</details>

<details>
<summary>Explain the difference between eager and cooperative rebalancing, and what KIP-848 changes.</summary>

Eager rebalancing revokes every partition from every member before reassigning, pausing the whole group. Cooperative (KIP-429) moves only the partitions that must change owner over two rounds. KIP-848 (GA in Kafka 4.0) moves assignment computation to the broker-side coordinator with incremental reconciliation, removing the group-wide synchronization barrier and the client-side leader.

</details>

<details>
<summary>How do you achieve at-least-once versus at-most-once consumption?</summary>

At-least-once: process the record then commit its offset; a crash between the two redelivers it, so handlers must be idempotent. At-most-once: commit first then process; a crash after the commit loses the record. Exactly-once requires transactions in Kafka or storing offsets atomically with the output in the target system.

</details>

<details>
<summary>A consumer group's lag keeps growing. How do you investigate?</summary>

Check per-partition lag to see whether it is global or skewed (hot key). Look at processing time per record, downstream latency, rebalance frequency and poll-interval timeouts. Fix by optimizing the handler, batching writes, adding consumers up to the partition count, increasing partitions (with key remapping care), or fixing rebalance storms.

</details>

<details>
<summary>When would you use static group membership?</summary>

When consumers hold expensive local state or rolling restarts cause repeated rebalances. With a stable `group.instance.id`, a member that returns within `session.timeout.ms` regains its partitions without triggering a rebalance.

</details>

<details>
<summary>How does the default partitioner pick a partition, and how can that hurt you?</summary>

With a key it hashes it with murmur2 modulo the partition count, otherwise it uses sticky batching. Skewed keys create hot partitions, and increasing the partition count later remaps keys, breaking per-key ordering. Custom partitioners or salted keys mitigate skew at the cost of ordering.

</details>

## Related

- [[kafka]] for partitions, replication and the ISR
- [[kafka-exactly-once]] for transactions and read_committed
- [[kafka-ecosystem]] for serializers and schema registries
- [[delivery-guarantees]] and [[system-design/idempotency-exactly-once]]
- [[messaging-patterns]] for dead-letter queues and claim check
- [[event-driven-architecture]] for consumer design in larger systems
