---
title: "Kafka transactions and exactly-once"
summary: "How Kafka gets exactly-once inside Kafka: idempotent producers, transactions, read_committed consumers, the consume-transform-produce loop, EOS in Kafka Streams, and why the guarantee stops at the edge of the cluster."
parent: kafka
order: 20
level: advanced
tags: [kafka, exactly-once, transactions, streaming]
updated: 2026-12-09
sources:
  - https://kafka.apache.org/documentation/#semantics
  - https://kafka.apache.org/documentation/#producerconfigs_transactional.id
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-98+-+Exactly+Once+Delivery+and+Transactional+Messaging
  - https://cwiki.apache.org/confluence/display/KAFKA/KIP-890%3A+Transactions+Server-Side+Defense
  - https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/
---

## TL;DR

Kafka offers three layers of "exactly once". The **idempotent producer** removes duplicates caused by producer retries within one partition. **Transactions** make a batch of writes to several partitions, plus the consumer offsets that produced them, commit or abort atomically. A consumer with `isolation.level=read_committed` then sees only committed data. This is true exactly-once only for the loop *read from Kafka, process, write to Kafka*. The moment a side effect leaves Kafka (a database write, an HTTP call, an email) you are back to at-least-once plus idempotency.

## Explained simply

### The problem, before any jargon

**Kafka** is a system that stores streams of messages (called **records**) in append-only logs. Programs that write records are **producers**; programs that read them are **consumers**; the servers that store them are **brokers**. A stream is a **topic**, split into **partitions** so many machines can share the load. Each record in a partition gets a position number called its **offset** (0, 1, 2, ...). A consumer remembers how far it has read by **committing** an offset: "next time, start at 43".

Now picture a payments pipeline: read each order, add tax, write the result to another topic. Money is involved, so every order must produce exactly one result. Never zero (lost), never two (double-charged). Networks and machines make that hard in three places:

1. A producer sends a record, the broker stores it, but the "got it" reply is lost. The producer retries and the broker stores it **again**.
2. A consumer processes records 40 to 42, writes the results, then crashes **before** committing "next is 43". On restart it reads from 40 again and writes the results a second time.
3. A worker freezes for 30 seconds (a long garbage-collection pause, a network hiccup). The system assumes it is dead and starts a replacement. Then the old one wakes up and keeps writing. Two workers now produce the same output. The frozen-then-revived one is called a **zombie**.

Kafka's **exactly-once** features fix each of these, as long as both the input and the output are Kafka topics.

### The picture to keep in your head

Think of a clerk copying lines from an inbox ledger into an outbox ledger, with a bookmark in the inbox saying "done up to here".

- **Numbered lines stop retry duplicates.** The clerk numbers every line they send to each ledger: 0, 1, 2. If the ledger keeper receives line 3 twice, they notice the number and keep one copy. This is the **idempotent producer**: the broker gives the producer an ID (the **PID**) and tracks a **sequence number** per partition, so a resent batch is recognised and dropped. "Idempotent" means doing it twice has the same effect as doing it once.
- **One sealed envelope stops half-done work.** Instead of writing directly in the ledgers, the clerk writes the copied lines *and* the new bookmark position on one sheet. Only when the clerk seals it does everything count at once. If interrupted, the unsealed sheet is ignored and the work restarts from the old bookmark. That sheet is a **transaction**; sealing it is a **commit**, throwing it away is an **abort**.
- **A name badge with a version number stops zombies.** Each clerk wears a badge with a fixed name, the **`transactional.id`**, plus a counter, the **epoch**. When a new clerk starts with the same badge name, the counter goes up, and ledger keepers refuse anything signed with the old number. The zombie is **fenced** out.
- **Readers who skip unsealed work.** Readers downstream are told to ignore anything not yet sealed, and anything thrown away. That is a consumer with **`isolation.level=read_committed`**.

A broker acting as the **transaction coordinator** keeps the official record of every transaction's state, and when one commits it writes a small **commit marker** into each partition involved so readers know where it ends.

Where the picture breaks: aborted records are not erased. They stay in the log, and `read_committed` readers simply skip them.

### Step by step: a crash in the middle

Input partition `orders-0` holds records at offsets 40, 41, 42. The last committed offset is 40. The app adds tax and writes each result to `orders-enriched`.

**Without transactions** (plain producer, offsets committed after writing):

| Step | What happens | Output topic | Committed offset |
| --- | --- | --- | --- |
| 1 | Read 40, 41, 42 | | 40 |
| 2 | Write 3 results | 3 records | 40 |
| 3 | Crash before committing | 3 records | 40 |
| 4 | Restart, read 40, 41, 42 again, write again | **6 records** | 40 |
| 5 | Commit | 6 records | 43 |

Three orders were taxed twice.

**With transactions** (stable `transactional.id`, offsets sent inside the transaction):

| Step | What happens | What a `read_committed` reader sees | Committed offset |
| --- | --- | --- | --- |
| 1 | `begin_transaction`, read 40 to 42 | nothing new | 40 |
| 2 | Write 3 results **inside** the transaction | nothing (not committed) | 40 |
| 3 | Crash before `commit_transaction` | nothing | 40 |
| 4 | New instance calls `init_transactions` with the same ID: epoch goes up, the open transaction is aborted | nothing (3 records marked aborted) | 40 |
| 5 | Read 40 to 42 again, write 3 results, send offset 43 in the same transaction | nothing yet | 40 |
| 6 | Commit: markers written, offset becomes 43 | **3 records** | 43 |

The output records and the bookmark moved together or not at all. If the old instance now wakes up and tries to write, its epoch is out of date and the broker rejects it with `ProducerFencedException`.

### What each setting buys you

- **`enable.idempotence=true`** (the default since Kafka 3.0, with `acks=all`): no duplicates from retries, but only within one producer session. A restarted producer gets a new PID, so the broker cannot spot a resend from before the restart.
- **`transactional.id`**: atomic writes across partitions, offsets included, plus zombie fencing. Keep it stable per instance.
- **`isolation.level=read_committed`** on consumers: hide open and aborted transactions. The cost is that one slow open transaction holds back everything after it in that partition, so keep transactions short. They time out after `transaction.timeout.ms`, 60 seconds by default.
- **Kafka Streams** with `processing.guarantee=exactly_once_v2` does this whole loop for you.

### Where the guarantee stops

Exactly-once covers Kafka in, Kafka out. If processing an order also sends an email, calls a payment API or writes to PostgreSQL, a crash after that side effect but before the commit will repeat it. For those, make the external operation idempotent (for example a unique key built from topic, partition and offset so a repeat is ignored), or store the consumer's offset in the same database transaction as the data.

### When you will meet this

- Stream processing with money, inventory or counters, where a duplicate is a real bug.
- `ProducerFencedException` in logs: another instance with the same `transactional.id` took over, usually correct behaviour.
- Consumers that suddenly stall on one partition: a hanging open transaction holding back `read_committed` readers.
- A design review that says "Kafka gives us exactly-once" while the consumer writes to a database: it does not cover that step.
- Interview questions on delivery guarantees: at-most-once, at-least-once, and exactly-once *processing effect*.

## Core idea

### The problem: three ways to get duplicates or loss

Recall from [[delivery-guarantees]] that a sender cannot tell "request lost" from "reply lost". In Kafka there are three separate places where this bites:

1. **Producer retry duplicates.** The producer sends a batch, the broker writes it, the ack is lost, the producer retries, the broker writes the batch again. The log now holds the record twice.
2. **Consumer reprocessing.** A consumer processes a record, crashes before committing its **offset** (its position in the partition), restarts, and processes the record again.
3. **Zombie instances.** An application instance is paused (long GC pause, network partition), the group decides it is dead and starts a replacement, then the old instance wakes up and keeps writing. Two instances now write the same output ("**zombie**" is the old one).

Kafka's exactly-once features address each one in turn.

### Layer 1: the idempotent producer

An **idempotent** operation can be repeated with the same effect as doing it once. With `enable.idempotence=true` the broker assigns the producer a **producer ID (PID)** and a **producer epoch**. For every partition the producer keeps a **sequence number** that increases by one per record. The broker remembers the last sequence numbers it accepted for each (PID, partition) and handles each incoming batch like this:

- Sequence equals expected next: append.
- Sequence is lower than expected (already seen): drop it silently, return success. This is a retry duplicate.
- Sequence is higher than expected (a gap): reject with `OutOfOrderSequenceException`, because something was lost.

```mermaid
sequenceDiagram
  participant P as Producer PID 7
  participant B as Broker
  P->>B: batch seq 0-4
  B-->>P: ack lost in network
  P->>B: retry batch seq 0-4
  B-->>P: ack, duplicate dropped
  P->>B: batch seq 5-9
  B-->>P: ack
```

Facts to know:

- Since Kafka 3.0 the producer default is `enable.idempotence=true` and `acks=all`. Earlier versions defaulted to off, so old clients and old configs may differ.
- It requires `acks=all`, `retries > 0` and `max.in.flight.requests.per.connection <= 5`. Within that limit the broker still preserves per-partition order even across retries, because it can reorder-check by sequence number.
- The guarantee is **per producer session and per partition**. If the producer process restarts it gets a new PID, so the broker cannot recognise a re-send from the new session as a duplicate. That is the gap transactions fill.
- Brokers keep only a window of recent sequence state per PID (the last five batches per partition), which is why the in-flight limit is five.

### Layer 2: transactions

A **transaction** lets a producer write to multiple partitions and topics so that either all the writes become visible or none do. You enable it by setting a stable `transactional.id` (a string you choose, unique per logical producer instance, for example `payments-processor-3`).

The moving parts:

- **Transaction coordinator**: a broker thread. Each `transactional.id` maps by hash to a partition of the internal topic `__transaction_state`; the leader of that partition is its coordinator.
- **Transaction log** (`__transaction_state`): replicated internal topic recording the state of each transaction (Ongoing, PrepareCommit, PrepareAbort, CompleteCommit, CompleteAbort, Empty).
- **Producer epoch**: each time a producer calls `initTransactions()` with the same `transactional.id`, the coordinator bumps the epoch. Writes with an older epoch are rejected with `ProducerFencedException`. This is **fencing**, and it is how zombies are stopped.
- **Control records**: special **commit markers** or **abort markers** written into every partition touched by the transaction. They are invisible to normal consumers but tell `read_committed` consumers where the transaction ended.
- **Last Stable Offset (LSO)**: the offset of the first still-open transaction in a partition. A `read_committed` consumer is never given records at or beyond the LSO.

The life cycle of one transaction:

```mermaid
sequenceDiagram
  participant P as Producer
  participant C as Coordinator
  participant T1 as Partition A
  participant T2 as Partition B
  P->>C: InitProducerId with transactional.id
  C-->>P: PID and bumped epoch
  P->>C: AddPartitionsToTxn A and B
  P->>T1: produce records
  P->>T2: produce records
  P->>C: EndTxn commit
  C->>C: write PrepareCommit to log
  C->>T1: write commit marker
  C->>T2: write commit marker
  C->>C: write CompleteCommit
  C-->>P: committed
```

The commit is a two-phase style protocol where the single decision point is writing `PrepareCommit` to the replicated transaction log. After that, the coordinator will finish writing the markers even if it fails over, so the transaction cannot end half committed.

Transaction states:

```mermaid
stateDiagram-v2
  [*] --> Empty
  Empty --> Ongoing: first partition added
  Ongoing --> PrepareCommit: EndTxn commit
  Ongoing --> PrepareAbort: EndTxn abort or timeout
  PrepareCommit --> CompleteCommit: markers written
  PrepareAbort --> CompleteAbort: markers written
  CompleteCommit --> Empty
  CompleteAbort --> Empty
```

### Layer 3: read_committed consumers

The consumer config `isolation.level` has two values:

| Setting | What the consumer sees | Latency | Use when |
| --- | --- | --- | --- |
| `read_uncommitted` (default) | Every record, including those of open and aborted transactions | Lowest | No transactions upstream, or you accept seeing aborted data |
| `read_committed` | Only non-transactional records and committed transactional records, up to the LSO | Higher: a slow open transaction blocks everything behind it in that partition | Reading the output of transactional producers |

Aborted records are still physically in the log. The broker returns an **aborted-transactions index** with fetch responses and the client library filters them out. The cost of `read_committed` is that one long-running transaction holds back the LSO, so all consumers of that partition stall behind it. Keep transactions short and set `transaction.timeout.ms` (default 60 seconds, capped by the broker's `transaction.max.timeout.ms`, default 15 minutes) sensibly.

### The consume-transform-produce loop

The headline use case: read from topic A, compute, write to topic B, and never lose or double-count a record even on crash. The trick is to make the **consumer offset commit part of the transaction**. The producer calls `sendOffsetsToTransaction(offsets, groupMetadata)`, which writes the offsets to the internal `__consumer_offsets` topic *inside* the same transaction as the output records.

So either (output records visible AND offsets advanced) or (neither). On crash the next instance resumes from the old offsets and the aborted output is ignored by `read_committed` readers. Consumers in this loop must set `enable.auto.commit=false` and `isolation.level=read_committed` (so a downstream stage reads only committed upstream data).

```mermaid
flowchart LR
  A["Topic input"] --> W["App: poll, transform"]
  W -->|"begin txn"| X["Transactional producer"]
  X --> B["Topic output"]
  X -->|"send offsets in txn"| O["__consumer_offsets"]
  X -->|"commit"| M["Commit markers"]
```

### Zombie fencing in practice

With a classic consumer group, partitions can move between instances after a rebalance. If each instance used its own random `transactional.id`, an old instance could not be fenced. Two approaches:

- **Static mapping (legacy)**: derive `transactional.id` from the input partition (`app-topicA-3`), so whoever owns partition 3 always uses the same ID and fences the previous owner. This needs one producer per input partition.
- **Group metadata (since Kafka 2.5, KIP-447)**: pass `consumer.groupMetadata()` to `sendOffsetsToTransaction`. The coordinator then fences using the consumer group generation as well, so one producer per application instance is enough. This is what the current client libraries and Kafka Streams use.

Kafka 4.0 also shipped KIP-890 "transactions server-side defense" (transaction protocol version 2), where the broker itself guards against a delayed or duplicate message from an old transaction being appended to a newer one, closing a rare hanging-transaction edge case. If you run Kafka 4.x brokers with current clients you get this automatically; check your version's release notes for exactly what is enabled.

### Exactly-once in Kafka Streams

**Kafka Streams** (see [[kafka-ecosystem]]) packages all of the above. Set `processing.guarantee` to `exactly_once_v2` (the modern value, available since Kafka 3.0; the older `exactly_once` and `exactly_once_beta` are deprecated or removed). Streams then does the loop for you: it reads input, updates **state stores** (local RocksDB tables), writes to output topics and to the store's **changelog topic** (the Kafka topic that backs the state store for recovery), and commits offsets, all in one transaction per commit interval. With EOS the default `commit.interval.ms` drops to 100 ms, so many small transactions occur; tune it as a latency versus overhead trade-off. `exactly_once_v2` uses one producer per stream thread rather than per task, which is why it scales better than the original version. It requires brokers 2.5 or newer.

### Where the guarantee ends

Kafka's exactly-once is a property of a closed system: state changes that are all expressed as Kafka writes. It does not cover:

- **External side effects**: sending an email, calling a payment API, inserting into PostgreSQL. A crash after the side effect but before the transaction commit repeats it. Make those operations idempotent (an idempotency key, an upsert keyed by (topic, partition, offset)) or use the **outbox** pattern from [[messaging-patterns]].
- **Sink connectors**: some Kafka Connect sinks achieve effective exactly-once by writing offsets atomically with data in the target store or by deterministic file naming; many do not. Source connectors can use exactly-once support since Kafka 3.3 (KIP-618) when the connector implements it.
- **Consumers that are not transactional**: a plain consumer that reads and writes to a database is at-least-once unless it stores the offset in the same database transaction.
- **Producers outside the loop**: a web request that calls `send()` without a stable `transactional.id` gets only per-session idempotence.

The honest summary used by practitioners: exactly-once *delivery* is impossible over an unreliable network, but exactly-once *processing effect* is achievable when the processing and the state change are atomic.

### Types of guarantee compared

| Configuration | Duplicates? | Loss? | Order within partition | Notes |
| --- | --- | --- | --- | --- |
| `acks=0`, no retries | No dups | Possible | Kept | Fire and forget, at-most-once |
| `acks=1`, retries, no idempotence | Possible | Possible on leader failure | Can break with in-flight over 1 | Legacy default |
| `acks=all`, idempotent producer | No producer-retry dups (one session, one partition) | No for acknowledged writes (with `min.insync.replicas` 2) | Kept | Default since 3.0, at-least-once across restarts |
| Transactional producer + `read_committed` | None in Kafka-to-Kafka flow | No | Kept per partition | Exactly-once for the loop |
| Consumer commits offset after external write | Possible | No | Kept | At-least-once, needs idempotent sink |
| Consumer commits offset before processing | No | Possible on crash | Kept | At-most-once |

## Example

### Python: consume-transform-produce with confluent-kafka

```python
import json
import os
from confluent_kafka import Consumer, Producer, KafkaException, TopicPartition

BOOTSTRAP = os.environ["KAFKA_BOOTSTRAP"]  # e.g. broker1:9092

consumer = Consumer({
    "bootstrap.servers": BOOTSTRAP,
    "group.id": "enricher",
    "enable.auto.commit": False,          # offsets go through the transaction
    "isolation.level": "read_committed",  # skip aborted upstream data
    "auto.offset.reset": "earliest",
})
producer = Producer({
    "bootstrap.servers": BOOTSTRAP,
    "transactional.id": "enricher-instance-1",  # stable per instance
    "transaction.timeout.ms": 60000,
})

consumer.subscribe(["orders"])
producer.init_transactions()  # fences older instances with the same id

while True:
    msgs = consumer.consume(num_messages=100, timeout=1.0)
    if not msgs:
        continue
    producer.begin_transaction()
    try:
        offsets = {}
        for m in msgs:
            if m.error():
                raise KafkaException(m.error())
            order = json.loads(m.value())
            order["tax"] = round(order["amount"] * 0.2, 2)
            producer.produce("orders-enriched", key=m.key(), value=json.dumps(order))
            # commit position is the NEXT offset to read
            offsets[(m.topic(), m.partition())] = m.offset() + 1
        tps = [TopicPartition(t, p, o) for (t, p), o in offsets.items()]
        producer.send_offsets_to_transaction(tps, consumer.consumer_group_metadata())
        producer.commit_transaction()
    except Exception:
        producer.abort_transaction()  # output discarded, offsets not advanced
        # a real app would also seek the consumer back to the last committed offsets
        raise
```

Complexity note: per batch, the cost is one extra round trip pair (AddPartitions/AddOffsets plus EndTxn) and the marker writes, so use batches of tens to thousands of records rather than one transaction per record.

### TypeScript: transactional producer in kafkajs

```ts
import { Kafka, logLevel } from "kafkajs";

const kafka = new Kafka({
  brokers: [process.env.KAFKA_BOOTSTRAP!],
  clientId: "ledger",
  logLevel: logLevel.WARN,
});

const producer = kafka.producer({
  transactionalId: "ledger-writer-1", // stable id enables transactions
  maxInFlightRequests: 1,             // kafkajs requires this for transactions
  idempotent: true,
});

async function transfer(from: string, to: string, cents: number) {
  await producer.connect();
  const tx = await producer.transaction();
  try {
    // two partitions, possibly: debit and credit land together or not at all
    await tx.send({ topic: "ledger", messages: [
      { key: from, value: JSON.stringify({ acct: from, delta: -cents }) },
      { key: to,   value: JSON.stringify({ acct: to,   delta:  cents }) },
    ]});
    await tx.commit();
  } catch (e) {
    await tx.abort(); // neither entry becomes visible to read_committed readers
    throw e;
  }
}
```

A downstream consumer must set `readUncommitted: false` (the kafkajs default) to hide aborted entries; the Java client's equivalent is `isolation.level=read_committed`.

### Observing the effect (illustrative)

```bash
# inspect transaction state for a transactional id
kafka-transactions.sh --bootstrap-server $KAFKA_BOOTSTRAP describe --transactional-id enricher-instance-1
# TransactionalId     Coordinator  ProducerId  ProducerEpoch  TransactionState  ...
# enricher-instance-1 2            4021        3              Ongoing           ...

# list hanging transactions that block the LSO
kafka-transactions.sh --bootstrap-server $KAFKA_BOOTSTRAP find-hanging --broker-id 2
```

Output columns vary by version; the point is that a high `ProducerEpoch` shows how many times the ID has been taken over (fenced).

## Pitfalls

- **Treating exactly-once as end to end.** It holds only inside Kafka. Writes to a database, search index or API need idempotency keys or an outbox; otherwise a crash between side effect and commit duplicates them.
- **Random or shared `transactional.id`.** A new random ID per start gives no fencing; the same ID in two live instances makes them fence each other in a loop (`ProducerFencedException`). Use one stable ID per instance (or per input partition in legacy designs).
- **Forgetting `read_committed` downstream.** Default consumers read aborted records. The whole point is lost if any stage in the pipeline reads `read_uncommitted`.
- **Long transactions.** An open transaction freezes the LSO, so `read_committed` consumers stall on that partition. Commit often; do not hold a transaction across slow external calls.
- **Mixing auto-commit with transactions.** Auto commit writes offsets outside the transaction and breaks atomicity. Disable it and use `sendOffsetsToTransaction`.
- **Ignoring `ProducerFencedException` and `InvalidProducerEpochException`.** These mean you are a zombie; the correct reaction is to close the producer and stop, not retry. Other errors (for example `KafkaException` with abortable state) require `abortTransaction()` then retry.
- **Low `transaction.timeout.ms` with slow processing.** The coordinator aborts the transaction on timeout and the next commit fails. Size the timeout above the worst-case batch time, within the broker cap.
- **Assuming EOS is free.** Expect extra latency (commit markers, `read_committed` waiting for the LSO) and some throughput loss; measure for your workload rather than trusting a rule of thumb.

> **Note:** Idempotent producer alone (the default since Kafka 3.0) already removes the most common duplicate source, retries, at almost no cost. Add transactions only when you need atomic multi-partition writes or the read-process-write loop.

## Revision questions

<details>
<summary>How does the idempotent producer prevent duplicates, and what are its limits?</summary>

The broker assigns the producer a PID and the producer attaches a per-partition sequence number to every batch. The broker tracks the last accepted sequence per (PID, partition) and drops batches it has already seen, so a retried batch after a lost ack is written once. Limits: it covers one producer session and one partition only. After a restart the producer gets a new PID, so cross-session duplicates and atomicity across partitions need transactions.

</details>

<details>
<summary>What is the role of transactional.id and the producer epoch?</summary>

`transactional.id` is a stable identity that survives restarts. When a producer calls `initTransactions()` the coordinator bumps the epoch for that ID and aborts any open transaction of the previous incarnation. Any write with an older epoch is rejected with `ProducerFencedException`, so a zombie instance cannot corrupt output.

</details>

<details>
<summary>Explain how a consume-transform-produce loop achieves exactly-once.</summary>

The app disables auto commit and wraps each batch in a transaction: it produces output records and calls `sendOffsetsToTransaction` with the consumed offsets and group metadata, then commits. Output records and the offset advance become visible atomically via commit markers. If it crashes, the open transaction is aborted, offsets stay old, the work is redone, and `read_committed` readers never saw the aborted output. Net effect: each input record affects the output exactly once.

</details>

<details>
<summary>What does isolation.level=read_committed do, and what does it cost?</summary>

The consumer only receives records below the Last Stable Offset and skips records of aborted transactions using the aborted-transaction index. The cost is added latency, because an open transaction on a partition blocks delivery of all later records on that partition until it completes or times out.

</details>

<details>
<summary>Why can't Kafka give exactly-once when the consumer writes to PostgreSQL?</summary>

The database write and the Kafka offset commit are two separate systems with no shared transaction. A crash between them either repeats the write (commit offset after) or loses it (commit offset before). Fix it by storing the offset in the same database transaction as the data, or by making the write idempotent (unique key on topic, partition, offset or a business key) so replays are harmless.

</details>

<details>
<summary>What does processing.guarantee=exactly_once_v2 do in Kafka Streams?</summary>

It makes Streams wrap input offset commits, state store changelog writes and output records in one Kafka transaction per commit interval, using one transactional producer per stream thread. After a crash, state is rebuilt from the changelog consistent with the committed offsets, so each input record updates state and output once. It needs brokers 2.5 or newer, and external side effects remain outside the guarantee.

</details>

## Related

- [[kafka]] for topics, partitions, replication and the commit log model this builds on
- [[kafka-producers-consumers]] for acks, batching, the idempotent producer basics and offset commits
- [[kafka-ecosystem]] for Kafka Streams, Connect and where exactly-once support lives in each
- [[delivery-guarantees]] for the general at-most, at-least and exactly-once framework
- [[messaging-patterns]] for the transactional outbox and inbox patterns used at the Kafka boundary
- [[system-design/idempotency-exactly-once]] for idempotency keys in APIs and services
- [[event-driven-architecture]] for how these guarantees shape event-driven designs
