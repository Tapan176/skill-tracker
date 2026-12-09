---
title: "Redis basics"
summary: "What Redis is and how it works: an in-memory data structure server with a single-threaded command loop, I/O threads, keys and expiry, the RESP wire protocol, and the Redis versus Valkey licensing split."
parent: null
order: 10
level: beginner
tags: [redis, in-memory, valkey, fundamentals]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/get-started/
  - https://redis.io/docs/latest/develop/reference/protocol-spec/
  - https://redis.io/docs/latest/commands/expire/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/
  - https://valkey.io/
  - https://redis.io/blog/agplv3/
---

## TL;DR

**Redis** (REmote DIctionary Server) is an in-memory data store that holds rich data structures (strings, lists, hashes, sets, sorted sets and more) under string keys and serves them over a simple text protocol. Commands execute one at a time on a single main thread, which makes each command atomic and keeps latency in the sub-millisecond range. It is used as a cache, session store, queue, counter and leaderboard engine. **Valkey** is the Linux Foundation fork created after Redis changed its license in 2024.

## Core idea

### What Redis is

Most databases store rows on disk and use memory as a cache. Redis flips that: the **dataset lives in RAM**, and disk is only used for optional durability (see [[redis-persistence]]). Reads and writes therefore avoid disk seeks entirely, and a single Redis node commonly serves on the order of 100,000 operations per second or more, depending on hardware, command mix and network.

Redis is often called a **data structure server** rather than a plain key-value store. The key is always a binary-safe string, but the value can be one of many types, and each type has commands that operate on it server-side. Instead of reading a list into your app, modifying it and writing it back, you send `RPUSH jobs job42` and Redis does the work atomically.

Typical roles:

| Role | Why Redis fits |
| --- | --- |
| Cache | Sub-millisecond reads, per-key TTL, eviction policies (see [[backend/caching]]) |
| Session store | Fast lookup by session id, automatic expiry |
| Rate limiter, counters | Atomic `INCR` |
| Leaderboard | Sorted sets keep scores ordered |
| Queue / event log | Lists and [[redis-streams]] |
| Pub/Sub messaging | [[redis-pubsub]] |

What Redis is **not**: it is not a general replacement for a relational database. There are no joins, no ad hoc SQL, and the dataset must fit in memory (or you must shard it, see [[redis-cluster]]).

### The execution model: one main thread

Redis processes commands on **one main thread** using an **event loop**. The loop uses OS multiplexing (`epoll` on Linux, `kqueue` on BSD and macOS) to watch thousands of client sockets, reads whichever have data, runs each command to completion, and writes replies.

```mermaid
flowchart LR
  C1[Client 1] --> L
  C2[Client 2] --> L
  C3[Client 3] --> L
  L["Event loop (epoll)"] --> P["Parse command"]
  P --> E["Execute on main thread"]
  E --> W["Write reply"]
  W --> C1
```

Why is a single thread fast?

- **No locking.** Because only one command runs at a time, data structures need no mutexes. Every command is **atomic** with respect to other commands.
- **Memory speed.** Most commands touch a few bytes in RAM and finish in microseconds.
- **Efficient data structures.** Redis picks compact encodings for small values (for example a **listpack** for small hashes and lists).

The trade-off: a **slow command blocks everyone**. `KEYS *` on 50 million keys, a huge `SORT`, or a long Lua script (see [[redis-transactions-lua]]) stalls all other clients until it returns. This is the single most important operational fact about Redis.

### I/O threads

Since **Redis 6.0**, the main thread can offload socket reads, writes and protocol parsing to **I/O threads** (`io-threads` in the config). Command execution is still serialized on the main thread, so the atomicity guarantee remains. I/O threading helps when the bottleneck is network and syscall overhead with many clients. It is off by default. Redis 8 reworked the I/O threading implementation for better scaling, and Valkey 8 has its own redesigned I/O threading; check the docs of the version you run before tuning.

Background work also uses extra threads or processes: lazy freeing (`UNLINK`, `lazyfree-*` options), closing files, and a **forked child process** for RDB snapshots and AOF rewrites.

### Keys and namespaces

A **key** is a binary-safe string up to 512 MB (keep them short and readable in practice). Redis has no tables, so teams use a naming convention with colons:

```text
user:1001:profile
session:9f2c...
cart:42:items
```

Rules of thumb:

- Be consistent: `object-type:id:field`.
- Avoid very long keys (they cost memory and hashing time) and avoid huge values (multi-MB values cause latency spikes).
- Use **hash tags** `{...}` only when you need keys on the same cluster slot (see [[redis-cluster]]).

Redis standalone also has numbered **logical databases** (`SELECT 0` to `SELECT 15` by default). They share the same process and memory; Cluster supports only database 0, so most teams avoid them.

### Expiry (TTL)

Any key can have a **time to live**. When it elapses, the key disappears.

- `EXPIRE key seconds`, `PEXPIRE key ms`, `EXPIREAT key unix-ts`
- `TTL key` / `PTTL key` return remaining time; `-1` means no expiry, `-2` means the key does not exist.
- `PERSIST key` removes the TTL.
- `SET key value EX 60` sets value and TTL atomically. Plain `SET` on an existing key **clears** its TTL unless you pass `KEEPTTL`.
- Since Redis 7.0, `EXPIRE` accepts `NX`, `XX`, `GT`, `LT` conditions (for example "only extend, never shorten").

Redis expires keys in two ways:

1. **Lazy (passive):** when a client accesses a key, Redis checks its expiry and deletes it if past due.
2. **Active:** a background cycle runs about 10 times per second, samples keys that have a TTL, and deletes expired ones; if more than 25% of the sample was expired, it repeats.

So an expired key may linger in memory briefly but is never returned to a client. If memory fills up, a separate **eviction** policy applies (see [[redis-memory-eviction]]).

### The RESP protocol

Clients talk to Redis using **RESP** (REdis Serialization Protocol) over TCP, default port **6379**. It is deliberately simple, so you can even use `telnet` or `nc`. RESP2 types are identified by the first byte:

| Prefix | Type | Example |
| --- | --- | --- |
| `+` | Simple string | `+OK\r\n` |
| `-` | Error | `-ERR unknown command\r\n` |
| `:` | Integer | `:42\r\n` |
| `$` | Bulk string (length-prefixed) | `$5\r\nhello\r\n` |
| `*` | Array | `*2\r\n$3\r\nfoo\r\n$3\r\nbar\r\n` |

A client sends every command as an array of bulk strings. `SET name Ada` on the wire is:

```text
*3\r\n$3\r\nSET\r\n$4\r\nname\r\n$3\r\nAda\r\n
```

**RESP3** (opt in with `HELLO 3`, available since Redis 6.0) adds richer types: maps, sets, doubles, booleans, null, and out-of-band **push** messages, which lets one connection receive Pub/Sub or client-side-caching invalidations alongside normal replies. Most client libraries negotiate this for you.

Because the protocol is request/response, a naive client pays one **network round trip** per command. Batching with **pipelining** fixes this (see [[redis-transactions-lua]]).

### Redis, Valkey and licensing

- Up to **Redis 7.2**, Redis was BSD-3 licensed.
- In **March 2024**, Redis Ltd. moved later versions (starting with 7.4) to a dual **RSALv2 / SSPLv1** source-available license, which is not OSI-approved open source. Cloud vendors could no longer offer it as a managed service on the old terms.
- Within days the Linux Foundation, with contributors from AWS, Google Cloud, Oracle, Ericsson and others, announced **Valkey**, a BSD-licensed fork of Redis 7.2.4. Valkey 7.2 was the first release; **Valkey 8.0** (September 2024) brought a redesigned I/O threading model and other performance work.
- In **May 2025**, Redis 8 added **AGPLv3** as a third license option, so Redis 8 is again available under an OSI-approved license (alongside RSALv2 and SSPLv1). Redis 8 also folded formerly separate modules (JSON, search, time series, probabilistic structures) into the core distribution.

For learning purposes the core commands are identical on Redis 7.x/8 and Valkey 7.2/8. They diverge in newer features, so when you pick a managed service or a Docker image, check which engine and version you actually get. AWS ElastiCache, for example, offers both Redis OSS and Valkey engines.

### Deployment topologies

Redis can run in four shapes. Pick the simplest that meets your availability and size needs.

| Topology | What it is | Failover | Scales | Use when |
| --- | --- | --- | --- | --- |
| **Standalone** | One instance | None; restart or restore | Vertical only | Dev, cache you can rebuild |
| **Primary-replica** | One writer, async copies for reads and backup | Manual promotion | Reads | Read-heavy, simple HA by hand |
| **Sentinel** | Replication plus monitors that elect a new primary | Automatic | Reads | One dataset that fits one machine, needs HA |
| **Cluster** | Keys sharded over 16384 hash slots across primaries, each with replicas | Automatic per shard | Reads and writes, memory | Dataset or throughput beyond one node |

Managed services (ElastiCache, Azure Cache, Redis Cloud, Memorystore) offer these same modes. Details: [[redis-replication-sentinel]] and [[redis-cluster]].

## Explained simply

Think of Redis as a very fast, very smart whiteboard in the middle of a busy office. Everyone (your app servers) walks up and writes or reads small notes by name. Only one person is allowed to touch the whiteboard at a time, which sounds slow, but each action takes a microsecond, so the queue moves quickly and nobody can scribble over someone else's half-finished edit. The whiteboard is erased if the power fails unless you also photograph it regularly (snapshots) or keep a diary of every change (the append-only file).

The danger: if someone asks the whiteboard keeper to do a huge job, like "list every note in the building", everyone else waits.

## Example

### Start Redis and talk to it with `redis-cli`

```bash
# Run a throwaway Redis 7 server in Docker (use valkey/valkey for Valkey)
docker run --rm -d --name redis-demo -p 6379:6379 redis:7

# Open the interactive client
docker exec -it redis-demo redis-cli
```

```text
127.0.0.1:6379> PING
PONG
127.0.0.1:6379> SET greeting "hello"
OK
127.0.0.1:6379> GET greeting
"hello"
127.0.0.1:6379> SET session:abc "user-1001" EX 30
OK
127.0.0.1:6379> TTL session:abc
(integer) 28
127.0.0.1:6379> EXISTS greeting session:abc nope
(integer) 2
127.0.0.1:6379> INCR page:views
(integer) 1
127.0.0.1:6379> INCRBY page:views 10
(integer) 11
127.0.0.1:6379> TYPE page:views
string
127.0.0.1:6379> DEL greeting
(integer) 1
127.0.0.1:6379> TTL greeting
(integer) -2
```

Notes: `INCR` on a missing key treats it as `0` and creates it. `EXISTS` with several keys returns how many exist. `-2` from `TTL` means the key is gone.

### Watch the protocol on the wire

```bash
# printf builds the raw RESP bytes; nc sends them to the server
printf '*3\r\n$3\r\nSET\r\n$4\r\nname\r\n$3\r\nAda\r\n*2\r\n$3\r\nGET\r\n$4\r\nname\r\n' | nc localhost 6379
```

```text
+OK
$3
Ada
```

The first reply is a simple string `+OK`; the second is a bulk string of length 3.

### Use it from code (Python, redis-py)

```python
import os
import redis

# decode_responses=True returns str instead of bytes
r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

r.set("greeting", "hello", ex=60)        # SET with 60 s TTL
print(r.get("greeting"))                 # hello
print(r.ttl("greeting"))                 # about 60
r.incr("page:views")                     # atomic counter
```

### Inspect and measure

```bash
redis-cli INFO server | head -5       # version, mode, OS
redis-cli INFO memory | grep used_memory_human
redis-cli --latency                   # continuously sample round-trip latency
redis-benchmark -q -t set,get -n 100000 -c 50   # quick local throughput check
```

Treat `redis-benchmark` numbers as a sanity check for your own machine, not as a universal figure.

## Pitfalls

- **Running `KEYS *` in production.** It is O(N) and blocks the single thread. Use `SCAN` with a cursor instead (details in [[redis-in-production]]).
- **Assuming Redis is durable by default.** With no persistence configured, a restart loses everything; even with persistence, there are loss windows (see [[redis-persistence]]).
- **Forgetting that `SET` removes a TTL.** Re-writing a cached value with a plain `SET` makes it immortal; pass `EX` again or `KEEPTTL`.
- **Storing giant values or giant collections.** A 100 MB string or a 10-million-member set makes every access and deletion slow. Prefer `UNLINK` over `DEL` for big keys, and split data.
- **Using Redis as the only copy of important data** without understanding replication lag and failover loss windows ([[redis-replication-sentinel]]).
- **Exposing port 6379 to the internet.** Redis historically trusted its network. Bind to private interfaces, require authentication and ACLs, and use TLS.
- **Treating a single thread as a limitation on CPU use.** One Redis process uses one core for commands; scale by running more shards, not by expecting multi-core command execution.
- **Mixing up license and compatibility.** Redis 8 and Valkey have diverging features; do not assume a module or command exists on both.

> **Note:** "Single-threaded" describes command execution only. Redis uses background threads and forked child processes for I/O, lazy freeing, RDB and AOF rewrites. The practical consequence is the same: one slow command delays all other clients.

## Revision questions

<details>
<summary>Why is Redis fast even though command execution is single-threaded?</summary>

Data lives in RAM, commands are mostly O(1) or O(log N) on compact structures, and a single thread avoids lock contention and context switches. An epoll-based event loop multiplexes thousands of connections on that one thread. The cost is that any slow command blocks every other client.

</details>

<details>
<summary>What do I/O threads change in Redis 6 and later, and what do they not change?</summary>

They offload socket reads, writes and protocol parsing to extra threads, which helps with many clients and large payloads. Command execution is still serialized on the main thread, so commands remain atomic and no locking is needed in data structures.

</details>

<details>
<summary>How does Redis expire keys, and can you read an expired key?</summary>

Two mechanisms: lazy expiry (checked on access) and an active background cycle that samples keys with TTLs and deletes expired ones. A client never receives an expired key, but the key may occupy memory briefly until it is actually removed.

</details>

<details>
<summary>What does RESP look like, and why does it matter?</summary>

RESP is a length-prefixed text protocol: commands are arrays of bulk strings (`*3\r\n$3\r\nSET...`) and replies start with a type byte (`+`, `-`, `:`, `$`, `*`). It is easy to implement and debug with `nc`, and RESP3 adds maps, sets, doubles and push messages. Since each request waits for its reply, pipelining is needed to avoid round-trip latency.

</details>

<details>
<summary>What happened with the Redis license, and what is Valkey?</summary>

Redis was BSD licensed through 7.2. In March 2024 newer versions moved to RSALv2/SSPLv1, and the Linux Foundation forked Redis 7.2.4 as BSD-licensed Valkey. In 2025 Redis 8 added AGPLv3 as an additional license option. The core commands remain largely compatible, but newer features diverge between the two.

</details>

<details>
<summary>What happens to a key's TTL when you run a plain SET on it?</summary>

The TTL is discarded and the key becomes persistent. To keep it, use `SET key value KEEPTTL` (Redis 6.0+) or set `EX` again.

</details>

## Related

- [[redis-data-structures]] for the value types and their commands
- [[redis-persistence]] for how data survives restarts
- [[redis-transactions-lua]] for pipelining and atomic multi-step operations
- [[redis-memory-eviction]] for what happens when memory runs out
- [[backend/caching]] for cache-aside, TTL design and invalidation
- [[backend/nosql]] for where key-value stores sit among NoSQL databases
