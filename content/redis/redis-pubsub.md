---
title: "Redis Pub/Sub"
summary: "Fire-and-forget messaging over channels in Redis: SUBSCRIBE, PSUBSCRIBE, sharded Pub/Sub in Redis 7, delivery limits, slow-subscriber buffers and keyspace notifications."
parent: null
order: 30
level: intermediate
tags: [redis, pubsub, messaging, keyspace-notifications]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/interact/pubsub/
  - https://redis.io/docs/latest/develop/pubsub/keyspace-notifications/
  - https://redis.io/docs/latest/commands/ssubscribe/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/config-file/
---

## TL;DR

**Pub/Sub** lets publishers send a message to a named **channel** and delivers it instantly to every client currently subscribed to that channel. There is no storage, no acknowledgement and no replay: a subscriber that is offline or slow simply misses messages (**at-most-once** delivery). It suits live notifications, cache-invalidation broadcasts and chat fan-out; use [[redis-streams]] or a real broker when you cannot lose messages.

## Explained simply

### The problem, before any jargon

Imagine ten programs that all need to know the moment something happens: a settings change, a new chat message, a cache entry that is now stale. Without a shared mechanism, the program that notices the event would need a list of every other program and would have to call each one. Add an eleventh program and you must update that list.

**Publish/subscribe** (Pub/Sub) solves this by putting a middleman between them. The program with news does not know who is interested. It just says the news aloud on a named topic. Anyone who has said "I am interested in that topic" hears it.

Redis has this built in. It is very fast and very simple, with one big catch: Redis does **not remember** anything. If you are not listening at the exact moment, you never hear it.

### The picture to keep in your head

Pub/Sub is a **radio broadcast**.

- The **channel** is the frequency. It is just a name (a string like `alerts` or `news.sports`). You do not create it first. Using the name is enough.
- The **publisher** is the station speaking. The command is `PUBLISH channel message`.
- A **subscriber** is a radio tuned to that frequency. The command is `SUBSCRIBE channel`.
- Everyone tuned in at that moment hears the message at the same time (**fan-out**: one message, many copies).
- The station records nothing. If your radio is off, or you were disconnected for a minute, you simply missed it. This delivery style is called **at-most-once**: a message arrives zero times or one time, never repeated, never retried.
- The station does not know who listened, except that `PUBLISH` tells it how many radios received the message. If it says `0`, the message went nowhere and is gone.

A **pattern subscription** (`PSUBSCRIBE news.*`) is a radio that picks up every station whose name starts with `news.`.

The opposite of a radio is a **voicemail box**: messages wait until you collect them. That is what [[redis/redis-streams]] or a message queue gives you. Pub/Sub is not that.

### Step by step: two terminals

Terminal A (subscriber), in `redis-cli`:

1. Type `SUBSCRIBE alerts`. Redis answers with three lines saying you are subscribed (count 1). The terminal now just waits.

Terminal B (publisher):

2. Type `PUBLISH alerts "disk almost full"`. Redis replies `(integer) 1`: one subscriber got it.
3. Terminal A immediately prints `message`, `alerts`, `disk almost full`.
4. Type `PUBLISH other "no subscribers"`. Redis replies `(integer) 0`. Nobody was listening to `other`. The message is gone for good.
5. Close terminal A, then `PUBLISH alerts "hello?"` again. Reply `0`. Reopen A and subscribe: it prints nothing. The missed message is not coming back.

That is the entire mental model.

### Two things that go wrong in practice

**Slow subscribers.** Redis does not slow down publishers. If a subscriber reads slower than messages arrive, Redis stacks the waiting messages in that client's **output buffer** (memory inside the server). To protect itself, Redis closes the connection if the buffer passes 32 MB, or stays above 8 MB for 60 seconds (the default limit as documented, `client-output-buffer-limit pubsub 32mb 8mb 60`). The slow client loses messages and must reconnect.

**A subscribing connection is special.** With the older protocol (RESP2), once a connection has subscribed it can only run subscribe, unsubscribe, `PING` and `QUIT`. So your app keeps one dedicated connection for listening and another for normal commands. (The newer RESP3 lifts this.)

### The safe pattern: notify, then reload

Because messages can be lost, do not put important data inside them. Use the message as a **hint**:

1. The program that changes a setting writes it to a durable place (a Redis hash, a database), then publishes `changed` on `config.flags`.
2. Every subscriber, on seeing the hint, re-reads the durable data.
3. On startup and after every reconnect, subscribers reload anyway.

If a hint is lost, the next hint (or the next reload) fixes things. Nothing is permanently wrong.

### Two extras you will see in the docs

- **Sharded Pub/Sub** (Redis 7.0 and later): in a Redis Cluster, a normal `PUBLISH` is copied to every node, which does not scale. `SPUBLISH` and `SSUBSCRIBE` send a channel's messages only inside the one shard that owns it. Use these at high volume on a cluster.
- **Keyspace notifications**: Redis can itself publish events like "key `session:42` expired" on special channels. They are off by default (they cost CPU) and, being Pub/Sub, they are lost if your listener is down. The `expired` event also fires when Redis actually deletes the key, which can be slightly after the time-to-live ran out.

### How you will use this

- Broadcasting "config changed" or "invalidate this cache" to many app servers.
- Backplane for a chat or WebSocket fleet: each server subscribes to rooms it has users in (see [[realtime/scaling-websockets]]).
- Live notifications where missing one is acceptable.
- If you catch yourself asking "what if the consumer is offline?" or "how do I retry?", you have outgrown Pub/Sub. Use Streams or a real queue.

## Core idea

### Publishers, channels, subscribers

A **channel** is just a name (a string); it does not need to be created and it is not a key in the keyspace. Any client can publish to any channel.

| Command | Purpose | Complexity |
| --- | --- | --- |
| `SUBSCRIBE ch [ch...]` | Listen to channels | O(N) for N channels |
| `UNSUBSCRIBE [ch...]` | Stop listening | O(N) |
| `PUBLISH ch message` | Send; returns the number of receivers | O(N+M): N subscribers on the channel, M matching patterns |
| `PSUBSCRIBE pattern` | Listen by glob pattern (`news.*`, `user:?:events`) | O(N) |
| `PUNSUBSCRIBE` | Stop pattern subscription | O(N+M) |
| `PUBSUB CHANNELS\|NUMSUB\|NUMPAT` | Introspection | varies |

```mermaid
flowchart LR
  P1[Publisher A] -->|PUBLISH news hi| R["Redis: no storage"]
  P2[Publisher B] -->|PUBLISH news.sports goal| R
  R --> S1["Subscriber 1: SUBSCRIBE news"]
  R --> S2["Subscriber 2: PSUBSCRIBE news.*"]
  R --> S3["Subscriber 3: both"]
```

If a message matches both a channel subscription and a pattern subscription of the same client, the client receives it twice (one `message`, one `pmessage`).

### Delivery semantics: at-most-once, no memory

Redis pushes the message to each subscriber's socket output buffer at publish time and then forgets it. Consequences:

- **Offline subscriber:** the message is lost. There is no backlog and no `since` parameter.
- **Disconnect and reconnect:** everything published in the gap is lost; the client must resubscribe and, if it needs consistency, reload state from the source of truth.
- **No ack, no retry, no consumer groups.** Several subscribers of the same channel each get their own copy (fan-out), so you cannot load-balance work across them.
- **Not persisted.** Pub/Sub messages are not written to the AOF/RDB and are not stored in memory after delivery. They are forwarded to replicas and in Cluster to other nodes, but not saved.

Compare options:

| Need | Use |
| --- | --- |
| Live broadcast, loss acceptable | Pub/Sub |
| Work queue with acks and retries | Streams, or a broker (see [[messaging/messaging-patterns]]) |
| Replay, history | Streams, Kafka |
| Request/response | Not Pub/Sub |

### Protocol behaviour and client handling

In RESP2 a connection in **subscribed mode** may only issue `SUBSCRIBE`, `PSUBSCRIBE`, `UNSUBSCRIBE`, `PUNSUBSCRIBE`, `PING` and `QUIT`, so clients use a **dedicated connection** for subscribing and a different one for normal commands. RESP3 (`HELLO 3`) delivers messages as out-of-band **push** frames, which allows mixing pub/sub and commands on one connection. Libraries differ in how they expose this, so read their docs.

Messages arrive as arrays such as `["message", "news", "hello"]` or `["pmessage", "news.*", "news.sports", "goal"]`.

### Slow subscribers and the output buffer

Redis does not apply back-pressure to publishers. If a subscriber reads slower than the publish rate, its **client output buffer** grows in server memory. The default limit is `client-output-buffer-limit pubsub 32mb 8mb 60`: the connection is closed if the buffer exceeds 32 MB, or stays above 8 MB for 60 seconds. Slow consumers therefore get disconnected instead of exhausting memory; clients must reconnect and recover state. Watch `INFO clients` and `CLIENT LIST` (`omem` field) for large buffers.

### Pub/Sub in Redis Cluster and sharded Pub/Sub

In classic Pub/Sub on Redis Cluster, a `PUBLISH` to any node is **broadcast to every node** over the cluster bus, and subscribers on any node receive it. That is simple but does not scale with more shards because all nodes process all messages.

**Sharded Pub/Sub** (Redis 7.0+) fixes this with `SSUBSCRIBE`, `SUNSUBSCRIBE` and `SPUBLISH`. A shard channel is mapped to a **hash slot** like a key (`CRC16(channel) mod 16384`), and the message is propagated only within the **shard** (the primary and its replicas) that owns the slot. Clients must connect to a node owning the slot, and hash tags work (`ssubscribe {room42}.chat`). In Cluster, prefer sharded Pub/Sub at high volume; details of slots are in [[redis-cluster]].

| Feature | Classic | Sharded (7.0+) |
| --- | --- | --- |
| Commands | `SUBSCRIBE`, `PUBLISH` | `SSUBSCRIBE`, `SPUBLISH` |
| Cluster propagation | All nodes | Only owning shard |
| Pattern subscribe | Yes | No |
| Scaling with shards | Poor | Good |

### Keyspace notifications

Redis can publish events when keys change, using Pub/Sub as the transport. It is **disabled by default** because it costs CPU. Enable with `CONFIG SET notify-keyspace-events KEA` (flags: `K` keyspace channel, `E` keyevent channel, `g` generic like `DEL` and `EXPIRE`, `$` strings, `l` lists, `x` expired events, `e` evicted events, `A` alias for most classes).

Two channel families exist for database 0:

- `__keyspace@0__:mykey` carries the event name (for example `expired`, `set`).
- `__keyevent@0__:expired` carries the key name.

Uses: reacting to `expired` events (session timeout hooks), cache invalidation logging, debugging. Caveats:

- It is Pub/Sub, so it is **at-most-once**: if the listener is down, events are lost.
- The `expired` event is emitted when the key is actually **deleted** (by lazy or active expiry), not exactly at the TTL instant, so it can be late on a busy server.
- Events fire per node and are not forwarded in Cluster the way you might expect; subscribe to every node.
- At large scale a flood of notifications is itself a load problem. For reliable "run this at time T" use a sorted set scheduler or a stream (see [[redis-use-cases]]).

## Example

### Two terminals

```text
# Terminal A (subscriber)
127.0.0.1:6379> SUBSCRIBE alerts
1) "subscribe"
2) "alerts"
3) (integer) 1
1) "message"
2) "alerts"
3) "disk almost full"

# Terminal B (publisher)
127.0.0.1:6379> PUBLISH alerts "disk almost full"
(integer) 1
127.0.0.1:6379> PUBLISH alerts "nobody listening to this one?"
(integer) 1
127.0.0.1:6379> PUBLISH other "no subscribers"
(integer) 0
```

`PUBLISH` returns how many clients received the message; `0` means it went nowhere and is gone.

### Python subscriber with reconnect-safe state reload

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

def load_state():
    # Source of truth: re-read after (re)connecting, because messages may have been missed
    return r.hgetall("config:flags")

state = load_state()
ps = r.pubsub(ignore_subscribe_messages=True)
ps.psubscribe("config.*")           # pattern subscription

for msg in ps.listen():             # blocks; run in its own thread or process
    # msg: {'type': 'pmessage', 'pattern': 'config.*', 'channel': 'config.flags', 'data': 'changed'}
    if msg["type"] == "pmessage":
        state = load_state()        # treat the message as a hint, not as the data
```

The pattern here is **notify then reload**: the message says "something changed" and the subscriber re-reads durable data, so a lost message is harmless once the next one arrives and the reload covers it.

### Expired-key notifications

```text
127.0.0.1:6379> CONFIG SET notify-keyspace-events Ex
OK
127.0.0.1:6379> PSUBSCRIBE __keyevent@0__:expired
...
# elsewhere
127.0.0.1:6379> SET session:42 data EX 2
OK
# after about 2 seconds the subscriber sees:
1) "pmessage"
2) "__keyevent@0__:expired"
3) "__keyevent@0__:expired"
4) "session:42"
```

Only the key name is delivered, not the value, which is already gone.

### Sharded Pub/Sub

```text
127.0.0.1:7000> SSUBSCRIBE {room42}.chat
127.0.0.1:7000> SPUBLISH {room42}.chat "hello"
```

## Pitfalls

- **Treating Pub/Sub as a queue.** Offline consumers lose messages and there are no acks. Use Streams or a broker for reliability.
- **One connection for both subscribing and commands under RESP2.** The connection enters subscribed mode and rejects other commands. Use separate connections or RESP3.
- **Ignoring slow subscribers.** Output buffer limits disconnect them; make sure clients reconnect and reload state, and keep message payloads small.
- **Publishing large payloads at high rate.** Fan-out multiplies the cost: one publish to 1,000 subscribers writes 1,000 copies.
- **Enabling all keyspace notifications "just in case".** `KEA` on a hot server generates huge traffic; enable only the flags you need.
- **Relying on `expired` events for exact timers.** They are delayed until the key is reclaimed, and lost if the listener is offline.
- **Classic Pub/Sub on a large Cluster.** Every message hits every node; migrate to sharded Pub/Sub.
- **Assuming per-subscriber ordering across channels.** Ordering is per publisher per channel connection, not across channels.

> **Note:** Pub/Sub messages are not persisted and not guaranteed. After any reconnect, treat the subscriber as stale and re-synchronise from the source of truth before trusting further events.

## Revision questions

<details>
<summary>What delivery guarantee does Redis Pub/Sub give, and what do you do when you need more?</summary>

At-most-once with no persistence: a message goes only to clients subscribed at publish time and is not stored or retried. If you need durability, replay or acknowledgements, use Redis Streams with consumer groups or a message broker such as Kafka or RabbitMQ.

</details>

<details>
<summary>What happens when a subscriber cannot keep up with the publisher?</summary>

Redis queues messages in that client's output buffer. When it exceeds the pubsub limit (default hard 32 MB, or 8 MB sustained for 60 s) Redis closes the connection, so the subscriber loses messages and must reconnect and resync. Redis does not slow down publishers.

</details>

<details>
<summary>How do SUBSCRIBE, PSUBSCRIBE and SSUBSCRIBE differ?</summary>

`SUBSCRIBE` listens to exact channel names, `PSUBSCRIBE` to glob patterns (extra matching cost, and a message may be delivered twice if both match), and `SSUBSCRIBE` (Redis 7.0+) to sharded channels that are mapped to hash slots and propagated only within the owning shard, which scales in Cluster.

</details>

<details>
<summary>How do keyspace notifications work and when are they unreliable?</summary>

When enabled via `notify-keyspace-events`, Redis publishes events such as `set`, `del` and `expired` on `__keyspace@db__:key` and `__keyevent@db__:event` channels. They use Pub/Sub, so they are lost when the listener is offline, `expired` fires only when the key is actually removed (maybe after its TTL), and they are per node.

</details>

<details>
<summary>Why does a Pub/Sub connection need special handling in client code?</summary>

Under RESP2 a subscribed connection can only run (un)subscribe, `PING` and `QUIT`, so applications use a dedicated subscriber connection separate from the command pool. RESP3 push messages remove that restriction.

</details>

## Related

- [[redis-streams]] for durable, replayable messaging with consumer groups
- [[redis-cluster]] for hash slots and how Pub/Sub propagates
- [[redis-use-cases]] for notify-then-reload and real-time patterns
- [[backend/websockets-realtime]] for pushing Pub/Sub messages out to browsers
- [[messaging/delivery-guarantees]] for at-most-once, at-least-once and exactly-once
- [[backend/message-queues]] for queue semantics Pub/Sub lacks
