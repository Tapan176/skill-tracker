---
title: "Apache Kafka architecture"
summary: "Kafka as a distributed, replicated commit log: topics, partitions, offsets, brokers, leaders and the ISR, KRaft controllers, retention versus compaction, and the other kinds of topics, consumers and clusters."
parent: null
order: 50
level: intermediate
tags: [kafka, streaming, log, messaging]
updated: 2026-12-09
sources:
  - https://kafka.apache.org/documentation/#design
  - https://kafka.apache.org/documentation/#replication
  - https://kafka.apache.org/documentation/#kraft
  - https://kafka.apache.org/documentation/#compaction
  - https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/
  - https://www.confluent.io/blog/apache-kafka-intro-how-kafka-works/
---

## TL;DR

**Apache Kafka** is a distributed **commit log**: producers append records to **topics**, each topic is split into ordered **partitions**, and every record gets a permanent **offset** (its position). Consumers do not delete records; they just track how far they have read, so many independent readers can replay the same data. Partitions are replicated across **brokers** (servers) with a leader and in-sync followers (the **ISR**), and since Kafka 4.0 cluster metadata is managed by **KRaft** (Raft-based controllers) with no ZooKeeper.

## Explained simply

### The problem, before any jargon

Picture an online shop. Every time someone places an order, several systems care: billing must charge the card, the warehouse must pack the box, analytics wants to count sales, and a fraud checker wants a look. The naive approach is for the order service to call each of them directly. That breaks quickly: if the warehouse is down, does the order fail? When a new team wants the data, the order service has to change. And if analytics had a bug last week, there is no way to "re-send" last week's orders.

A traditional message queue helps a bit: the order service drops a message in a queue and moves on. But in a classic queue a message is deleted once one consumer has handled it, so sharing it with four teams or replaying history is awkward.

**Apache Kafka** takes a different approach. It is a giant, durable **log**: an append-only list of events that it keeps for days (or forever), whether anyone has read them or not. Writers add to the end. Readers simply remember how far they got. Because nothing is deleted on read, any number of teams can read the same events independently, and anyone can rewind to re-read the past.

### The picture to keep in your head

Imagine a records office with a row of notebooks and a strict clerk.

- A **record** (message) is one line written in a notebook: an optional **key** (say, a customer ID), a **value** (the event itself, as bytes), a timestamp and optional **headers** (small labels).
- The clerk only ever writes on the next empty line and never erases. Every line has a line number, the **offset**. Offsets only grow.
- One subject, such as "orders", gets its own shelf of notebooks. The shelf is a **topic**; each notebook on it is a **partition**. One notebook would be a bottleneck, so a topic is split into several, which can be written and read in parallel. Order is perfect inside one notebook and **not promised across notebooks**.
- To decide which notebook a line goes into, the clerk hashes the key and takes the remainder by the number of notebooks. Same key, same notebook, so all of customer 42's events stay in order.
- Readers are **consumers**. Each one keeps a bookmark (its own offset) and reads forward at its own pace. A team that wants to share the work forms a **consumer group**: the notebooks are divided among the group's members, each notebook to exactly one member. Another team forms its own group and gets every line again, independently.
- The office building is a **broker** (one Kafka server). Several brokers together are a **cluster**.
- To survive a fire, each notebook is photocopied into other buildings. These copies are **replicas**, and how many there are is the **replication factor** (RF, usually 3). One copy is the **leader**, where all writing happens; the others are **followers** that keep copying from it. The copies that are fully caught up form the **ISR** (in-sync replicas).

### Step by step: three orders, two teams, one crash

Topic `orders` has 3 partitions and RF 3, spread over brokers 1, 2 and 3. Partition 1's leader is broker 2. The topic is set to `min.insync.replicas=2`, and the producer uses `acks=all` (meaning "only confirm once every in-sync copy has it").

1. The producer sends `user42: created`. Hashing the key `user42` picks partition 1, so the record goes to broker 2 and is written at **offset 0**.
2. Brokers 3 and 1 (followers) fetch it. Now all three ISR members have offset 0. The leader moves its **high watermark**, the "safely copied" line, past it, and confirms to the producer. Only now can consumers see the record.
3. `user42: paid` follows. Same key, same partition, so it becomes **partition 1, offset 1**, after "created", never before.
4. `user7: created` hashes to partition 0 and becomes **partition 0, offset 0**. Offset 0 appears twice, which is fine: offsets are only meaningful within one partition.
5. The **billing** group has two consumers. One gets partitions 0 and 1, the other partition 2. They charge cards and save their positions ("partition 1: next is offset 2").
6. The **analytics** group, a single consumer, reads all three partitions and gets the same three records. The brokers did no extra copying for the second team; it is just another bookmark.
7. Broker 2 crashes. Partition 1's ISR shrinks from {2, 3, 1} to {3, 1}. A **controller** picks broker 3, which has both records, as the new leader. No acknowledged record is lost.
8. Analytics finds a bug in last week's numbers. It moves its bookmark back and re-reads. Billing is unaffected.

| Partition | Offset | Key | Value |
| --- | --- | --- | --- |
| 0 | 0 | user7 | created |
| 1 | 0 | user42 | created |
| 1 | 1 | user42 | paid |

If a second broker died too, the ISR would drop to one copy, below `min.insync.replicas=2`, and Kafka would **refuse new writes** to that partition rather than accept data stored in only one place. That is the standard durable recipe: RF 3, minimum ISR 2, `acks=all`.

### Who runs the office: KRaft

Somebody has to track which brokers are alive, which topics exist and who leads each partition. That is the job of the **controllers**. Older Kafka relied on a separate system, ZooKeeper, for this. Modern Kafka uses **KRaft**: a small group of controller nodes (typically 3) that agree on changes using the Raft consensus method and store them in an internal log. Kafka 4.0 (March 2025) removed ZooKeeper completely, and as of December 2026 the current line is 4.2.

### When old lines get thrown away

Kafka does not delete on read; each topic has a cleanup policy:

- **delete** (the default): records older than the retention time (7 days by default) or beyond a size limit are dropped in whole chunks. Good for event streams.
- **compact**: Kafka keeps at least the latest record for each key and removes older ones in the background. Good for "current state" topics such as user profiles. Sending a key with an empty (null) value, a **tombstone**, eventually removes that key.

### Why partitions need some thought

Partitions are the unit of parallelism: a consumer group can have at most one busy member per partition, so 6 partitions means at most 6 parallel readers. But adding partitions later changes which partition each key hashes to, breaking per-key ordering across the change, so pick a count with headroom from the start. A single very busy key (one huge customer) creates one overloaded "hot" partition no matter how many you have.

### When you will meet this

- Event-driven systems where many services react to the same events (orders, payments, clicks).
- Streaming data pipelines and change data capture, feeding warehouses and search indexes.
- `kafka-topics.sh --describe` output showing `Leader`, `Replicas` and `Isr` per partition.
- Bugs where "events arrived out of order": usually related events had different keys and landed in different partitions.
- Consumer lag dashboards: the gap between the newest offset and a group's committed offset.
- Not a great fit for per-message retries, priorities or delays; classic brokers, or Kafka's newer **share groups** (production-ready in 4.2), cover that.

## Core idea

### Why a log, not a queue

A traditional queue (see [[rabbitmq]], [[amazon-sqs]]) removes a message once a consumer acknowledges it. Kafka instead stores records in an **append-only log** on disk and keeps them for a configured time or size, regardless of who read them. This one design decision gives Kafka its personality:

- **Replay**: a new consumer, or a fixed bug, can re-read history by moving its offset back.
- **Fan-out for free**: ten independent applications read the same topic without the broker doing extra work per reader.
- **Throughput**: writes are sequential appends and reads are sequential scans, which disks and the OS page cache handle extremely well. Kafka also uses zero-copy transfer (`sendfile`) to push data from the page cache to the network without copying through user space.
- **Ordering**, but only within a partition (more below).

The trade-off: there is no per-message acknowledgement, no per-message priority, no easy delayed delivery, and the unit of parallelism is the partition. For the broader messaging vocabulary see [[messaging-fundamentals]].

### Building blocks

- **Record** (message): a key (optional), a value (bytes), a timestamp, and optional **headers** (key/value metadata).
- **Topic**: a named stream of records, like a table name or a feed.
- **Partition**: one ordered, immutable sequence of records. A topic has N partitions. Each partition is the unit of ordering, replication and parallel consumption.
- **Offset**: a 64-bit integer, the position of a record inside one partition. Offsets are per partition; offset 5 in partition 0 and offset 5 in partition 1 are unrelated records.
- **Broker**: a Kafka server process. A **cluster** is several brokers (commonly 3 or more in production).
- **Producer** writes; **consumer** reads; a **consumer group** is a set of consumers that share a topic's partitions (details in [[kafka-producers-consumers]]).
- **Segment**: a partition on disk is a directory of segment files (default roll at 1 GiB or 7 days), each with an offset index and a time index. Retention deletes or compacts whole segments.

```mermaid
flowchart LR
  P1["Producer A"] --> T0
  P2["Producer B"] --> T1
  subgraph Topic orders
    T0["Partition 0: offsets 0,1,2,3"]
    T1["Partition 1: offsets 0,1,2"]
    T2["Partition 2: offsets 0,1"]
  end
  P2 --> T2
  T0 --> G1["Group billing: consumer 1"]
  T1 --> G1b["Group billing: consumer 2"]
  T2 --> G1b
  T0 --> G2["Group analytics: consumer 1"]
  T1 --> G2
  T2 --> G2
```

### How keys map to partitions

When a producer sends a record with a **key**, the default partitioner hashes the key (murmur2) modulo the number of partitions, so all records with the same key go to the same partition and stay in order. Records without a key are spread across partitions (sticky batching in modern clients, to fill batches efficiently). Consequences:

- Ordering is guaranteed per key (strictly: per partition), never across the whole topic.
- Adding partitions later changes the key-to-partition mapping for new records, which breaks per-key ordering across the change. Choose the partition count with headroom up front.
- A hot key (one customer producing 50% of traffic) makes a hot partition. See [[system-design/sharding-partitioning]] for the general problem.

### Replication and the ISR

Each partition has a replication factor (RF, usually 3). One replica is the **leader**; all reads and writes go through it (consumers may read from a nearby follower with the rack-aware fetch feature, KIP-392). The others are **followers** that continuously fetch from the leader, the same way a consumer does.

- **ISR (in-sync replicas)**: the set of replicas, including the leader, that are caught up with the leader. A follower falls out of the ISR if it lags beyond `replica.lag.time.max.ms` (default 30 s).
- **High watermark (HW)**: the highest offset replicated to all ISR members. Consumers can only read up to the HW, so they never see a record that could be lost on leader failover.
- **acks and min.insync.replicas**: a producer with `acks=all` waits until every ISR member has the record. If `min.insync.replicas=2` and the ISR shrinks to 1, writes are rejected rather than silently becoming less durable. The standard durable recipe is RF=3, `min.insync.replicas=2`, `acks=all`.
- **Leader election**: if the leader dies, the controller picks a new leader from the ISR. **Unclean leader election** (`unclean.leader.election.enable=true`) would allow an out-of-sync replica to lead, trading data loss for availability. It is off by default.
- **Leader epoch**: a counter bumped on each leader change; followers use it to truncate divergent logs safely.

```mermaid
sequenceDiagram
  participant P as Producer
  participant L as Leader B1
  participant F1 as Follower B2
  participant F2 as Follower B3
  P->>L: Produce record, acks=all
  L->>L: Append to log
  F1->>L: Fetch
  L-->>F1: Record
  F2->>L: Fetch
  L-->>F2: Record
  L->>L: Advance high watermark
  L-->>P: Ack
```

### KRaft: no more ZooKeeper

Older Kafka kept topic metadata, broker membership and controller election in **ZooKeeper**. **KRaft** (Kafka Raft) moves this into Kafka itself: a small quorum of **controller** nodes runs a Raft-style consensus protocol (see [[system-design/consensus-raft]]) over an internal log topic, `__cluster_metadata`. Brokers replicate that metadata log and apply it locally.

- Kafka 3.3 declared KRaft production-ready for new clusters; **Kafka 4.0 (March 2025) removed ZooKeeper entirely**. Kafka 4.x runs KRaft only, so you must migrate from ZooKeeper clusters (via 3.x bridge releases) before upgrading to 4.0. As of December 2026 the current line is 4.2 (released February 2026).
- A node has `process.roles` of `broker`, `controller`, or both (combined mode, fine for dev, discouraged for large production). A typical production setup is 3 dedicated controllers and N brokers.
- Benefits: faster controller failover, much higher partition limits per cluster, one system to operate and secure.
- Newer builds add **dynamic quorum** (add or remove controllers without restart) via KIP-853.

### Retention and compaction

Kafka does not delete on read. Cleanup is a topic policy (`cleanup.policy`):

| Policy | What it keeps | Typical use |
| --- | --- | --- |
| `delete` (default) | Records newer than `retention.ms` (default 7 days) or within `retention.bytes` per partition | Event streams, logs, clickstream |
| `compact` | At least the latest record per key; older values for the same key are removed in the background | Changelog of current state: user profiles, config, KTable backing topics |
| `compact,delete` | Latest per key, but also dropped after the retention time | Bounded state snapshots |

**Log compaction** details: a record with a key and a **null value** is a **tombstone**; it marks the key as deleted and is itself removed after `delete.retention.ms`. Compaction never touches the active segment and does not reorder offsets; offsets simply have gaps. Consumers reading a compacted topic from the beginning get the final state per key.

**Tiered storage** (KIP-405, production-ready since Kafka 3.9) offloads old segments to object storage (S3, GCS) so brokers keep only recent "hot" data locally, making long retention cheap.

### Kinds of things in Kafka

Because the brief of this roadmap is to know every variant, here are the categories you will meet.

**Topic types by cleanup policy:** delete-based event topics, compacted state topics, and internal topics such as `__consumer_offsets` (compacted, stores group commit positions), `__transaction_state` (transactions, see [[kafka-exactly-once]]), `__cluster_metadata` (KRaft), plus Connect and Streams internal topics (`connect-offsets`, `*-changelog`, `*-repartition`).

**Consumption models:**

| Model | How it works | Since |
| --- | --- | --- |
| Consumer group | Each partition goes to exactly one consumer in the group; parallelism capped by partition count | Always |
| Standalone assign | Consumer picks partitions manually, no group, no rebalancing | Always |
| Multiple groups | Each group gets every record independently (pub/sub) | Always |
| **Share groups** ("Kafka Queues", KIP-932) | Many consumers can read the same partition, records are acknowledged individually (accept, release, reject), with delivery counts and redelivery; queue semantics on a log | Early access in 4.0, preview in 4.1, production-ready in 4.2 per the release announcement |

**Cluster topologies:** single cluster across 3 availability zones (rack awareness places replicas in different zones); **stretch** clusters across regions (rare, latency sensitive); separate clusters linked with **MirrorMaker 2** (Kafka Connect based, active-passive or active-active with topic name prefixes), Confluent Cluster Linking, or similar; and managed offerings (see [[kafka-ecosystem]]).

**Delivery semantics available:** at-most-once, at-least-once (default), exactly-once within Kafka (transactions). See [[delivery-guarantees]].

### Capacity thinking

- Throughput scales with partitions, but each partition costs open file handles, memory and failover time. Rule of thumb: size partitions from target throughput divided by per-partition throughput (measure it, a single partition often sustains tens of MB/s), then consumer count as the upper bound for parallelism.
- Disk: `daily bytes in x retention days x replication factor`, plus headroom of 30 to 40 percent.
- Kafka relies on the OS page cache; give brokers RAM beyond the JVM heap (a 6 to 8 GB heap is common) and fast network.

## Example

### Create a topic and inspect it (Kafka 4.x, KRaft)

```bash
# Create a topic with 3 partitions, RF 3, durable defaults
bin/kafka-topics.sh --bootstrap-server localhost:9092 \
  --create --topic orders --partitions 3 --replication-factor 3 \
  --config min.insync.replicas=2 --config retention.ms=604800000

bin/kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic orders
```

Expected output (illustrative):

```text
Topic: orders  TopicId: Xk3...  PartitionCount: 3  ReplicationFactor: 3
  Topic: orders  Partition: 0  Leader: 1  Replicas: 1,2,3  Isr: 1,2,3
  Topic: orders  Partition: 1  Leader: 2  Replicas: 2,3,1  Isr: 2,3,1
  Topic: orders  Partition: 2  Leader: 3  Replicas: 3,1,2  Isr: 3,1,2
```

Read it as: partition 0 is led by broker 1, copies live on brokers 1, 2, 3, and all are in sync. If broker 1 stops, `Isr` for partition 0 becomes `2,3` and a new leader is elected from it.

### Produce and consume with keys

```bash
# Produce keyed records (key:value)
printf 'user42:created\nuser42:paid\nuser7:created\n' | \
  bin/kafka-console-producer.sh --bootstrap-server localhost:9092 \
  --topic orders --property parse.key=true --property key.separator=:

# Consume from the beginning, showing partition and offset
bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 \
  --topic orders --from-beginning \
  --property print.key=true --property print.partition=true --property print.offset=true
```

```text
Partition:1  Offset:0  user42  created
Partition:1  Offset:1  user42  paid
Partition:0  Offset:0  user7   created
```

Both `user42` records share a partition and arrive in order; `user7` landed elsewhere.

### A compacted topic for current state

```bash
bin/kafka-topics.sh --bootstrap-server localhost:9092 --create \
  --topic user-profile --partitions 3 --replication-factor 3 \
  --config cleanup.policy=compact --config min.cleanable.dirty.ratio=0.1
```

After writing `u1->{name:A}`, `u1->{name:B}`, `u1->null`, compaction eventually removes the first two records, keeps the tombstone for `delete.retention.ms`, then drops the key entirely.

### Worked sizing example (illustrative numbers)

Ingest 20 MB/s, retention 3 days, RF 3: `20 MB/s x 86400 x 3 x 3 = about 15.6 TB` raw, so about 20 TB with headroom spread across brokers. If one partition handles about 10 MB/s of producer throughput in your tests, you need at least 2 partitions for writes; pick 12 to allow up to 12 parallel consumers and future growth.

## Pitfalls

- Assuming topic-wide ordering. Only per-partition order exists; choose keys so related events share a partition.
- Too few partitions at the start and then raising them: this remaps keys and breaks per-key ordering. Too many partitions inflates recovery time and memory.
- RF=3 but `min.insync.replicas=1` and `acks=1`: a leader crash right after an ack loses data. Use `acks=all` with `min.insync.replicas=2`.
- Enabling unclean leader election for availability and then being surprised by lost or diverged data.
- Using Kafka as a work queue needing per-message retries, delays and priorities. A broker like [[rabbitmq]] or [[amazon-sqs]] (or share groups in 4.2+) fits better; see [[choosing-a-broker]].
- Hot keys and skewed partitions: one consumer saturates while the rest idle.
- Planning an upgrade to 4.0 from a ZooKeeper cluster without first migrating to KRaft on a 3.x release.
- Treating retention as a backup. Records disappear at the retention limit; it is not a database of record unless you size and compact for it.

> **Note:** The offset belongs to a partition, and committed offsets belong to a (consumer group, partition) pair. Replaying means resetting that pair's committed offset, for example `kafka-consumer-groups.sh --reset-offsets`.

## Revision questions

<details>
<summary>Why is Kafka described as a log and how does that differ from a traditional message queue?</summary>

Kafka appends records to a partitioned, immutable, replicated log and retains them by time or size, independent of consumption. Consumers track their own offsets, so many groups read the same data and can replay it. Classic queues delete a message after acknowledgement and are built for per-message routing and work distribution.

</details>

<details>
<summary>What ordering guarantee does Kafka give, and how do you get per-entity ordering?</summary>

Order is guaranteed only within one partition. Give related records the same key; the default partitioner hashes the key to a fixed partition, so all events for that entity are appended and consumed in order. Changing the partition count later breaks that mapping.

</details>

<details>
<summary>What are the ISR and high watermark, and how do acks=all and min.insync.replicas interact?</summary>

The ISR is the set of replicas caught up with the leader. The high watermark is the last offset present on all ISR members, and consumers can read only up to it. With `acks=all` the leader waits for the whole ISR; `min.insync.replicas` sets the minimum ISR size required to accept the write, otherwise the producer gets `NotEnoughReplicas`. RF=3, min ISR 2, acks=all tolerates one broker failure without data loss.

</details>

<details>
<summary>What did KRaft replace, and what changed in Kafka 4.0?</summary>

KRaft replaces ZooKeeper for metadata and controller election with a Raft quorum of controllers storing metadata in the `__cluster_metadata` log. Kafka 4.0 removed ZooKeeper support completely, so clusters must already be on KRaft. Benefits include faster failover and higher partition scalability.

</details>

<details>
<summary>Explain delete versus compact cleanup policies and when you would choose each.</summary>

`delete` drops segments older than the retention time or size, suited to event streams. `compact` keeps at least the newest record for each key and treats a null value as a tombstone, suited to changelog or current-state topics such as user profiles or Kafka Streams state. Both can be combined.

</details>

<details>
<summary>How do share groups differ from consumer groups?</summary>

In a consumer group each partition is assigned to one consumer, so parallelism is capped by partitions and acknowledgement is by offset. Share groups (KIP-932, production-ready in Kafka 4.2) let multiple consumers fetch from the same partition and acknowledge records individually, with redelivery and delivery counts, giving queue semantics without ordering guarantees.

</details>

## Related

- [[kafka-producers-consumers]] for acks, batching, consumer groups and rebalancing
- [[kafka-exactly-once]] for idempotence and transactions
- [[kafka-ecosystem]] for Connect, Streams and Schema Registry
- [[choosing-a-broker]] to compare Kafka with other brokers
- [[messaging-fundamentals]] and [[delivery-guarantees]]
- [[system-design/consensus-raft]] and [[system-design/replication]] for the theory behind KRaft and ISR
- [[backend/message-queues]] for the overview
