---
title: "Kafka producers and consumers"
summary: "How Kafka clients really behave: partitioners and keys, acks, batching, the idempotent producer, consumer groups, every rebalance protocol and assignor, offset commit strategies, delivery semantics and lag."
parent: kafka
order: 10
level: advanced
tags: [kafka, producer, consumer, rebalancing]
updated: 2026-12-09
sources:
  - https://kafka.apache.org/documentation/#producerconfigs
  - https://kafka.apache.org/documentation/#consumerconfigs
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-848%3A+The+Next+Generation+of+the+Consumer+Rebalance+Protocol
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-429%3A+Kafka+Consumer+Incremental+Rebalance+Protocol
  - https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/
---

## TL;DR

A Kafka **producer** batches records per partition and sends them to the partition leader, with `acks`, retries and the **idempotent producer** controlling durability and duplicates. A **consumer** polls records, belongs to a **consumer group** that splits partitions among members, and records progress by **committing offsets**. When membership changes the group **rebalances**; choosing the right assignor, protocol and commit strategy decides whether you get at-most-once, at-least-once or effectively-once behaviour and how much lag you accumulate.

## Explained simply

### The problem, before any jargon

Kafka is a system that stores streams of messages (called **records**, such as "order o-1 was paid") so that one set of programs can write them and other programs can read them later. The programs that write are **producers**; the programs that read are **consumers**. The Kafka servers in the middle are **brokers**.

That sounds simple until things go wrong, which they always do at scale. A network reply gets lost, so the producer is unsure whether its record arrived and sends it again: now there may be a duplicate. A consumer crashes halfway through its work: when it restarts, where should it continue? You add a second consumer to keep up with traffic: how do the two avoid reading the same records? A server dies: was the record already copied somewhere safe?

This topic is about the settings and habits on the client side (producers and consumers) that answer those questions: speed versus safety on the way in, and "never lose" versus "never repeat" on the way out.

### The picture to keep in your head

Think of a post office with numbered mailboxes.

- A **topic** (say `orders`) is a row of mailboxes. Each mailbox is a **partition**: an append-only list where new records always go at the end. Each record gets a position number in its partition, its **offset** (0, 1, 2 and so on).
- The producer is a **mail clerk**. Each letter can carry a **key**, such as the order ID. A rule called the **partitioner** turns the key into a mailbox number, so every letter for `o-1` lands in the same mailbox, in order.
- The clerk does not run to the post office for every letter. Letters for the same mailbox go into one bag, a **batch**, sent when the bag is full or after a short wait (`linger.ms`). Fewer trips, much more throughput.
- The post office replies "got it" at a level the clerk chooses, called **acks**: `0` means do not wait for any reply, `1` means the main office (the **leader** broker for that partition) has it, and `all` means every up-to-date copy has it. Higher is slower but safer.
- Each clerk gets an ID card and numbers every bag. If the same bag arrives twice because the clerk retried, the post office says "already have that one" and drops it. This is the **idempotent producer** (idempotent means doing it twice has the same effect as doing it once).
- On the reading side is a team of readers, a **consumer group**, identified by a `group.id`. The team splits the mailboxes so each mailbox has exactly one reader on the team. Another team (another group) reads the same mailboxes independently.
- Each reader keeps a sticky note per mailbox: "next letter to read is number 5". Saving that note to Kafka is **committing the offset**.
- When a reader joins, leaves or crashes, the team redistributes mailboxes. This is a **rebalance**.

### Step by step: a crash, a rebalance and a duplicate

Topic `orders` has 3 partitions (P0, P1, P2). Group `billing` has two consumers, c1 and c2. The assignment gives c1 partitions P0 and P1, and c2 gets P2. The group uses the common pattern "process the record, then commit".

1. c2 asks for records from P2. It receives offsets 0 to 4.
2. It processes all five (for example, it writes invoices to a database), then commits offset **5**. The committed offset always means "the next record to read", not "the last one done".
3. Producers keep writing. P2 now holds offsets 0 to 7.
4. c2 fetches 5, 6 and 7. It processes 5 and 6 and writes their invoices, then crashes before committing. The committed offset for P2 is still 5.
5. c2 stops sending heartbeats (small "I am alive" messages). After the session timeout (45 seconds in modern clients), the group's coordinator declares it dead and starts a rebalance.
6. The rebalance moves P2 to c1. c1 reads the sticky note for P2: 5.
7. c1 processes 5, 6 and 7, then commits 8.

| Moment | P2 log end | Committed offset | Lag | Who owns P2 |
| --- | --- | --- | --- | --- |
| After step 2 | 5 | 5 | 0 | c2 |
| After step 4 (crash) | 8 | 5 | 3 | c2 (dead) |
| After step 7 | 8 | 8 | 0 | c1 |

Records 5 and 6 were processed twice. Nothing was lost, but there are duplicates. This is **at-least-once** delivery. It is the usual choice, and it only works safely if the handler is **idempotent**: for example, "insert invoice for order o-1 if it does not already exist". If c2 had committed *before* processing, the crash would have lost records instead of repeating them, which is **at-most-once**.

**Lag** in the table is the log end offset minus the committed offset: how many records the group is behind. Lag that keeps growing means consumers are slower than producers.

### Why rebalances matter so much

While partitions are being moved, the affected consumers stop reading. In the old **eager** style, every consumer gives up every partition and the whole group pauses, even if only one member left. **Cooperative** rebalancing moves only the partitions that must change owner, so everyone else keeps working. Kafka 4.0 made a newer protocol generally available where the broker computes the assignment and members adjust gradually. **Static membership** gives each consumer a fixed ID, so a quick restart during a deploy gets its old partitions back without any rebalance at all.

A common self-inflicted rebalance: a consumer that takes longer than `max.poll.interval.ms` (5 minutes by default) between requests for new records is assumed stuck and kicked out. Its partitions move, it rejoins, and the cycle repeats.

### Two limits to remember

- **Ordering is per partition only.** Records with the same key stay in order because they share a partition. There is no order across partitions.
- **Parallelism is capped by partitions.** With 3 partitions, a fourth consumer in the same group sits idle.

### How you will use this

- Set `acks=all` and keep idempotence on (both are defaults since Kafka 3.0) for anything you cannot afford to lose.
- Give records a key when order per entity matters (per order, per customer).
- Process first, commit after, and make handlers safe to run twice.
- Watch lag per partition. One partition far behind usually means a hot key or a slow consumer.
- Reduce rebalance pain with the cooperative assignor or the new protocol, plus static membership for rolling deploys.
- Raise `linger.ms` a little and enable compression when throughput matters more than a few milliseconds of latency.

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
