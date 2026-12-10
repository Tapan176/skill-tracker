---
title: "Redis Streams"
summary: "An append-only log type in Redis with auto-generated IDs, blocking reads, consumer groups, acknowledgements and a pending entries list for at-least-once processing, plus trimming and how Streams differ from Kafka."
parent: redis-data-structures
order: 20
level: intermediate
tags: [redis, streams, messaging, consumer-groups]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/streams/
  - https://redis.io/docs/latest/commands/xreadgroup/
  - https://redis.io/docs/latest/commands/xautoclaim/
  - https://redis.io/docs/latest/commands/xtrim/
  - https://kafka.apache.org/documentation/
---

## TL;DR

A Redis **Stream** is an append-only log of entries, each with a time-ordered ID and a set of field-value pairs. Producers `XADD`; consumers read with `XREAD` or, for load-balanced processing, join a **consumer group** with `XREADGROUP`, then `XACK` each message. Unacknowledged messages stay in a **pending entries list** so crashed consumers can be recovered. Streams give at-least-once delivery inside Redis, but they are bounded by memory and are not a Kafka replacement.

## Explained simply

### The problem, before any jargon

Suppose your shop app needs to hand "new order" jobs to a team of workers. You have a few needs:

1. **Jobs must not vanish.** If a worker crashes halfway, the job must not be lost.
2. **Each job should go to one worker**, not to all of them, or you would bill the customer five times.
3. **You want to look back.** What orders came in in the last hour? Where did this worker stop?

A Redis list can hold jobs, but once a job is popped it is gone, and there is no record of who took it. Pub/Sub ([[redis-pubsub]]) forgets everything. A **Redis Stream** is built for exactly this: a log that keeps its entries, tracks who took which one, and lets another worker pick up the pieces after a crash.

### The picture to keep in your head

A stream is a **notebook where lines are only ever added at the bottom**. You never erase a line by reading it.

- Each line is an **entry**. It has an **ID** that Redis creates for you, shaped like `1733650000123-0` (milliseconds since 1970, a dash, then a counter for entries in the same millisecond). IDs only go up. The line also holds a few **field-value pairs**, like `customer ada total 19.5`.
- `XADD orders * customer ada total 19.5` writes a new line at the bottom (`*` means "make the ID for me").
- A **consumer group** is a team sharing the notebook's tasks. The notebook keeps one bookmark for the team (the `last-delivered-id`) and each new line is handed to exactly one teammate.
- A **consumer** is one teammate (a worker with a name like `worker-1`).
- The **pending entries list (PEL)** is a sticky-note board: "task 456 is held by worker-2, taken 84 seconds ago, taken once". A line sits on the board from the moment it is handed out until the teammate crosses it off with `XACK` (acknowledge).
- If a teammate disappears, others look at the board, spot a task untouched for too long, and take it over (`XCLAIM`, or `XAUTOCLAIM` to find and take in one step).
- Old pages can be torn out (**trimming**), but the notebook does not check whether the team has finished them first.

Where the picture breaks: the whole notebook lives in RAM, so it is for minutes to days of traffic, not years.

### Step by step: one order through a group

Setup: stream `orders`, group `billing`, workers `w1` and `w2`.

1. `XGROUP CREATE orders billing 0 MKSTREAM` creates the group. The `0` means "start from the very beginning". (`$` would mean "only new entries from now", which skips what is already there.)
2. A producer runs `XADD orders * customer ada total 19.5`. Say it gets ID `100-0`. Then another gets `101-0`.
3. `w1` runs `XREADGROUP GROUP billing w1 COUNT 1 BLOCK 5000 STREAMS orders >`. The `>` means "entries nobody in this group has been given yet". `w1` gets `100-0`. The sticky-note board now says: `100-0` held by `w1`.
4. `w2` runs the same with its own name and gets `101-0`. The board shows both.
5. `w1` finishes and runs `XACK orders billing 100-0`. The board now shows only `101-0`.
6. `w2` crashes before acknowledging. `101-0` stays on the board.
7. A healthy worker runs `XAUTOCLAIM orders billing w1 60000 0-0`: "take anything idle for more than 60,000 ms". It receives `101-0`, handles it, and acknowledges.

Result: every order handled, even though a worker died. The price: an entry can be handled **twice** (say `w2` finished the work but crashed just before `XACK`). That is called **at-least-once** delivery. So handlers must be **idempotent**: doing the same job twice must be harmless, for example by using the entry ID as a "already done" key.

### Reading without a group

`XREAD` is the plain version: "give me every entry after this ID". Every reader gets every entry, and Redis keeps no state for the reader. Use it for fan-out or for tailing a log. `BLOCK 0` waits forever for new entries instead of polling. Use `XREADGROUP` when you want to split the work.

### Keeping memory under control

Entries stay until you remove them, and they live in RAM. So you trim:

- `XADD orders MAXLEN ~ 100000 * ...` keeps about 100,000 entries. The `~` means "approximately": Redis removes whole internal blocks, which is much cheaper than exact trimming.
- `MINID` trims entries older than a given ID, which gives time-based retention.

Warning: trimming ignores the pending board. If you trim too hard, you can delete jobs nobody has finished. Size retention generously and watch `XINFO GROUPS` (pending count and lag).

### Poison messages

A job that always crashes the handler will be claimed again and again. The PEL records a **delivery count** for each entry. A common rule: after, say, 5 deliveries, copy it to a "dead letter" stream for a human to inspect, then `XACK` it so it stops circulating.

### How you will use this

- A job queue where losing work is not acceptable but you do not want to run Kafka.
- A reliable backplane for events that clients may need to resume from a given ID (see [[realtime/scaling-websockets]]).
- Choosing tools: Pub/Sub for throwaway broadcasts, Streams for moderate, replayable, acknowledged flows that fit in RAM, Kafka ([[messaging/kafka]]) for huge volume or long retention.
- Operations checks: a growing pending count or large idle times means workers are stuck or not acknowledging.

## Core idea

### The data model

A stream is a key holding an ordered log. Each **entry** has:

- an **ID** in the form `<millisecondsTime>-<sequence>`, for example `1733650000123-0`. With `XADD key *` Redis generates it from the server clock and guarantees it is strictly increasing even if the clock goes backwards.
- one or more **field-value pairs** (like a small hash).

Entries are stored in a **radix tree** of compact macro-nodes, so appending is O(1) and range access by ID is O(log N). Unlike a list, entries are never destroyed by reading them; they stay until you trim or delete them. Unlike Pub/Sub (see [[redis-pubsub]]), messages are **persisted** with the dataset (subject to [[redis-persistence]]) and can be read later.

| Command | Purpose | Complexity |
| --- | --- | --- |
| `XADD key [NOMKSTREAM] [MAXLEN\|MINID [=\|~] n] *\|id f v ...` | Append, optionally trim | O(1) (plus trimming cost) |
| `XLEN` | Number of entries | O(1) |
| `XRANGE` / `XREVRANGE key start end [COUNT n]` | Read by ID range (`-` and `+` are min and max) | O(log N + M) |
| `XREAD [COUNT n] [BLOCK ms] STREAMS key... id...` | Read new entries; `$` means "only new" | O(M) |
| `XDEL`, `XTRIM` | Remove entries | O(1) per entry / O(M) |
| `XINFO STREAM\|GROUPS\|CONSUMERS` | Introspection | varies |

`XREAD ... BLOCK 0` waits forever for new data, so consumers do not need to poll.

### Consumer groups

Plain `XREAD` gives **every** reader **every** entry (fan-out), so it does not split work. A **consumer group** solves work distribution:

1. `XGROUP CREATE mystream mygroup $ MKSTREAM` creates a group. `$` means "start from new messages"; `0` means "start from the beginning".
2. Each worker calls `XREADGROUP GROUP mygroup consumer-1 COUNT 10 BLOCK 5000 STREAMS mystream >`. The special ID `>` means "give me entries never delivered to anyone in this group".
3. Redis tracks the group's `last-delivered-id` and assigns each new entry to **exactly one** consumer.
4. After processing, the worker calls `XACK mystream mygroup <id>`.

Between steps 3 and 4 the entry sits in the group's **pending entries list (PEL)**, recording the entry ID, the consumer it was given to, the delivery time and the delivery count. If a consumer dies without acknowledging, the entry stays pending.

```mermaid
sequenceDiagram
  participant P as Producer
  participant S as Stream
  participant C1 as Consumer 1
  participant C2 as Consumer 2
  P->>S: XADD orders * ...
  C1->>S: XREADGROUP GROUP g c1 STREAMS orders ">"
  S-->>C1: entry 1-0 (added to PEL)
  C2->>S: XREADGROUP GROUP g c2 STREAMS orders ">"
  S-->>C2: entry 2-0 (added to PEL)
  C1->>S: XACK orders g 1-0
  Note over S: PEL now holds only 2-0
  C2--xS: crashes before XACK
```

### Recovering from failures

Pending entries are how Streams achieve **at-least-once** delivery.

- `XPENDING key group` summarises the PEL; with `[IDLE ms] start end count [consumer]` it lists individual entries and their idle time.
- `XCLAIM key group consumer min-idle-time id...` transfers ownership of entries idle longer than a threshold to another consumer.
- `XAUTOCLAIM key group consumer min-idle-time start [COUNT n]` (Redis 6.2+) scans the PEL and claims idle entries in one step. It is the usual recovery loop: run it periodically from healthy workers.
- Reading with a real ID (for example `0`) instead of `>` returns the consumer's **own** pending entries, so a restarting worker can finish what it had started.

Because an entry may be processed, crash before `XACK` and be delivered again, handlers must be **idempotent** (processing twice is harmless), for example by using the entry ID as a dedupe key. The delivery counter in the PEL lets you detect **poison messages**: after N attempts, move the entry to a dead-letter stream and `XACK` it.

### Trimming and memory

Streams grow forever unless trimmed, and they live in RAM.

- `XADD key MAXLEN ~ 100000 * ...` caps the stream at roughly 100,000 entries. The `~` makes trimming **approximate**: Redis removes whole radix-tree nodes only, which is much cheaper than exact trimming. Use `=` for exact length.
- `MINID ~ <id>` trims entries older than an ID, which is a time-based retention (use a timestamp-derived ID).
- `XTRIM` does the same outside of `XADD`. `LIMIT` caps the work per call when using `~`.

Trimming does not look at consumer groups: it will happily delete entries nobody has read or acknowledged. Recent Redis releases (8.2) added commands that make deletion aware of consumer groups (`XDELEX`, `XACKDEL`), so check your version; on older versions, size the retention generously and monitor lag.

`XINFO GROUPS` shows each group's pending count and (since Redis 7.0) `lag`, the number of entries not yet delivered.

### Streams versus Kafka and other options

| Aspect | Redis Streams | Apache Kafka | Redis Pub/Sub | Redis List queue |
| --- | --- | --- | --- | --- |
| Storage | RAM (plus AOF/RDB) | Disk, segmented log | None | RAM |
| Retention | Trim by length or ID | Time or size, TB scale | None | Until popped |
| Replay | Yes, any ID | Yes, any offset | No | No |
| Consumer groups | Yes, with PEL | Yes, offsets per partition | No | No |
| Ordering | Per stream | Per partition | Per channel | Per list |
| Partitioning | Manual (multiple keys) | Built in | Manual | Manual |
| Delivery | At-least-once | At-least or exactly-once (transactions) | At-most-once | At-least-once with LMOVE pattern |
| Durability | Async replication, fsync policy | Replicated log (ISR) | None | Same as Redis |
| Best for | Small to medium event flows, job queues, already using Redis | High-volume event backbone, long retention, stream processing | Ephemeral notifications | Simple queues |

Rules of thumb: choose Streams when the volume fits comfortably in RAM, the retention is minutes to days, and you want low latency without new infrastructure. Choose Kafka (see [[messaging/kafka]]) for high throughput, long retention, many independent consumer groups, partition-level scaling and the ecosystem (Connect, Streams). Streams have no native partitions: to scale one logical stream across a Redis Cluster you create several keys (`orders:{0}`..`orders:{N}`) and hash producers across them, losing global ordering. Redis replication is asynchronous, so a failover can lose recent entries (see [[redis-replication-sentinel]]); Kafka's replicated log with `acks=all` is stronger.

## Example

### Producing and reading

```text
127.0.0.1:6379> XADD orders * customer ada total 19.5
"1733650000123-0"
127.0.0.1:6379> XADD orders MAXLEN ~ 100000 * customer linus total 7
"1733650000456-0"
127.0.0.1:6379> XLEN orders
(integer) 2
127.0.0.1:6379> XRANGE orders - + COUNT 1
1) 1) "1733650000123-0"
   2) 1) "customer"
      2) "ada"
      3) "total"
      4) "19.5"
127.0.0.1:6379> XREAD COUNT 10 BLOCK 5000 STREAMS orders $
(nil)
```

The last call waits 5 seconds for new entries and returns `(nil)` when none arrive.

### A consumer group worker (Python)

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
STREAM, GROUP, ME = "orders", "billing", "worker-1"

# Create the group once; MKSTREAM creates the stream if missing
try:
    r.xgroup_create(STREAM, GROUP, id="0", mkstream=True)
except redis.ResponseError as e:
    if "BUSYGROUP" not in str(e):      # group already exists is fine
        raise

def handle(fields):
    print("processing", fields)        # must be idempotent

while True:
    # '>' = entries never delivered to this group
    resp = r.xreadgroup(GROUP, ME, {STREAM: ">"}, count=10, block=5000)
    for _stream, entries in resp:
        for entry_id, fields in entries:
            handle(fields)
            r.xack(STREAM, GROUP, entry_id)   # remove from the PEL

    # Periodically take over entries idle for more than 60 s
    next_id, claimed, _deleted = r.xautoclaim(STREAM, GROUP, ME, min_idle_time=60_000, start_id="0-0", count=10)
    for entry_id, fields in claimed:
        handle(fields)
        r.xack(STREAM, GROUP, entry_id)
```

### Inspecting the pending list

```text
127.0.0.1:6379> XPENDING orders billing
1) (integer) 1
2) "1733650000456-0"
3) "1733650000456-0"
4) 1) 1) "worker-2"
      2) "1"
127.0.0.1:6379> XPENDING orders billing - + 10
1) 1) "1733650000456-0"
   2) "worker-2"
   3) (integer) 84231
   4) (integer) 1
```

The entry `...456-0` has been pending for 84,231 ms and delivered once: a candidate for `XAUTOCLAIM`.

## Pitfalls

- **Forgetting to ack.** The PEL grows without bound and memory with it. Always `XACK` after successful handling, and alert on pending counts and idle times.
- **No retry cap.** A message that always fails is re-claimed forever. Check the delivery count, then move to a dead-letter stream.
- **Non-idempotent handlers.** Delivery is at-least-once; a claimed entry may already have been half-processed.
- **Unbounded streams.** Without `MAXLEN`/`MINID`, a stream is a memory leak. Conversely, trimming does not consider unacked entries, so too aggressive retention loses unprocessed work.
- **Using `$` when you mean `0`.** Creating a group at `$` skips everything already in the stream.
- **Expecting global order across consumers.** Within a group, different consumers process in parallel; ordering holds per delivery, not per completion. Partition by key into multiple streams if you need per-key order.
- **Assuming durability.** Streams are in RAM with asynchronous replication; with `appendfsync everysec` you can lose about a second of writes and more on failover (see [[redis-persistence]]).
- **Deleting a stream's last entry does not delete the stream**, nor its groups; the key persists until `DEL`.

> **Note:** Redis Streams are modelled on log ideas from Kafka but are a different system: no partitions, memory-bound retention, and consumer groups tracked per stream key. If you need replayable history measured in weeks or terabytes, use a log built for it.

## Revision questions

<details>
<summary>How does a consumer group guarantee that each message is processed by one consumer, and what happens if that consumer crashes?</summary>

The group tracks a `last-delivered-id`; `XREADGROUP ... >` hands each new entry to one consumer and records it in the pending entries list (PEL) with owner, delivery time and count. If the consumer crashes before `XACK`, the entry stays in the PEL; another worker finds it via `XPENDING` and takes it with `XCLAIM` or `XAUTOCLAIM` after a minimum idle time, so it is processed again (at-least-once).

</details>

<details>
<summary>What delivery guarantee do Redis Streams provide, and how do you make consumers safe?</summary>

At-least-once. Entries can be delivered more than once after a crash or claim, so consumers must be idempotent, for example by deduplicating on the entry ID or business key, and should cap retries via the delivery count with a dead-letter stream.

</details>

<details>
<summary>What does MAXLEN ~ do and why use it?</summary>

It trims the stream to approximately the given length, removing only whole internal nodes, which is much cheaper than exact trimming (`=`). The stream may exceed the cap by up to a node's worth of entries. It keeps memory bounded with negligible per-write cost.

</details>

<details>
<summary>When would you choose Redis Streams over Kafka, and when not?</summary>

Streams fit moderate volumes, short retention, low latency and teams already running Redis. Kafka is better for huge throughput, disk-based long retention, partitioned scaling, strong replication guarantees, exactly-once pipelines and a broad ecosystem. Streams have no partitions and are bounded by RAM.

</details>

<details>
<summary>What is the difference between XREAD and XREADGROUP?</summary>

`XREAD` gives every reader all entries after a given ID with no state kept on the server (fan-out). `XREADGROUP` reads on behalf of a consumer group: the server tracks delivery, assigns each entry to one consumer, and maintains the pending list for acknowledgements.

</details>

<details>
<summary>Compare Streams with Pub/Sub and with a list-based queue.</summary>

Pub/Sub is fire-and-forget with no history, so offline subscribers miss messages. A list queue deletes items when popped, lacking replay, consumer groups or per-message tracking unless you hand-build it with `LMOVE`. Streams retain entries, support replay by ID, multiple groups and acknowledgements.

</details>

## Related

- [[redis-data-structures]] for lists and other types used for simpler queues
- [[redis-pubsub]] for ephemeral broadcast messaging
- [[redis-persistence]] for how stream data survives restarts
- [[redis-replication-sentinel]] for failover and data-loss windows
- [[redis-use-cases]] for job queues and event pipelines
- [[messaging/kafka]] for the log-based broker Streams are compared with
- [[messaging/delivery-guarantees]] for at-least-once and idempotency
