---
title: "Redis data structures"
summary: "The five core Redis types, strings, lists, hashes, sets and sorted sets: their commands, time complexity, internal encodings and the use cases each one fits."
parent: null
order: 20
level: beginner
tags: [redis, data-structures, commands]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/
  - https://redis.io/docs/latest/commands/
  - https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - https://redis.io/docs/latest/develop/reference/internals/
---

## TL;DR

Redis values are typed. The five core types are **strings** (also counters and bytes), **lists** (ordered, push/pop at the ends), **hashes** (field-value maps), **sets** (unique unordered members) and **sorted sets** (unique members ordered by a score). Each command has a documented time complexity; knowing it tells you which commands are safe on large keys and which will block the server.

## Explained simply

### The problem, before any jargon

Redis is a database that keeps everything in memory and stores data under **keys**: names like `user:1001` or `board`. In many simple key-value stores, the value is just a blob of text, and if you want "the top 10 players" or "add this job to the end of the queue", your program has to download the blob, change it, and upload it again. That is slow, and if two programs do it at the same time, one overwrites the other's change.

Redis avoids this by giving values a **type**. Each type comes with its own commands that run inside Redis, on the data where it lives: "add 100 points to grace", "take the next job off the queue", "which friends do these two people share?". Because Redis runs commands one after another on a single main thread, each command finishes completely before the next one starts, so there is no half-finished state for another client to see. The skill is to pick the type whose built-in commands match the question you will ask most often.

### The picture to keep in your head

Think of a **kitchen**, where every key is a labelled container on the shelf.

- A **string** is a **jar holding one thing**: a piece of text, a JSON blob, or a number. If it holds a number, `INCR` adds 1 to it inside the jar. Good for cached values, counters and simple locks.
- A **list** is a **stack of plates in a row**: you add plates at either end and take them from either end, quickly. Reaching for the plate in the middle means counting along the row. Good for queues and "the latest 100 items".
- A **hash** is a **recipe card** with named lines (flour: 200g, eggs: 2). One key holds many **fields**, each with a value. Good for objects such as a user profile.
- A **set** is a **bag of unique stickers**. Adding a sticker you already have does nothing, and "do I have the red one?" is instant. You can also compare two bags: what is in both (**intersection**), in either (**union**), in one but not the other (**difference**).
- A **sorted set** is a **scoreboard**. Every name (a **member**) has points (a **score**), and the board keeps itself in order, so "top 10" or "what rank is Ada?" is cheap.

The command names tell you the container: list commands start with `L` or `R` (left or right end), hash commands with `H`, set commands with `S`, sorted set commands with `Z`.

### Step by step: a small game backend

You run a quiz game. Each block shows commands and what Redis replies.

**1. A player profile (hash).**

```text
HSET user:1001 name "Ada" plan "pro" logins 0    -> 3      (three fields created)
HINCRBY user:1001 logins 1                        -> 1      (logins is now 1)
HGET user:1001 plan                               -> "pro"
```

One key holds the whole player. You change one field without touching the others.

**2. The leaderboard (sorted set).**

```text
ZADD board 1500 ada 1320 grace 1800 linus         -> 3
ZINCRBY board 100 grace                            -> "1420"
ZRANGE board 0 1 REV WITHSCORES                    -> linus 1800, ada 1500
ZREVRANK board grace                               -> 2
```

Trace of the board after each step:

| After | 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| `ZADD` | linus 1800 | ada 1500 | grace 1320 |
| `ZINCRBY grace 100` | linus 1800 | ada 1500 | grace 1420 |

`REV` means highest score first. Ranks count from 0, so grace in third place has rank 2.

**3. A queue of emails to send (list).**

```text
RPUSH queue:email job1 job2 job3                      -> 3   (added at the right end)
LMOVE queue:email processing:worker1 LEFT RIGHT       -> "job1"
```

`LMOVE` takes job1 off the left of the queue and puts it on a "processing" list in one step. When the worker finishes, it removes job1 from `processing:worker1`. If the worker crashes halfway, job1 is still sitting there and can be retried, instead of being lost.

**4. Mutual friends (sets).**

```text
SADD friends:ada grace linus ken        -> 3
SADD friends:linus ada ken dennis       -> 3
SINTER friends:ada friends:linus        -> ken
SISMEMBER friends:ada ken               -> 1   (yes)
```

**5. Failed-login counter (string).**

```text
SET login:fail:ada 0 EX 900 NX   -> OK   (create only if missing, expire in 900 s)
INCR login:fail:ada              -> 1
INCR login:fail:ada              -> 2
```

Even if two servers send `INCR` at the same moment, Redis applies them one after the other, so no increment is lost.

### Why the cost of each command matters

Every command in the Redis docs lists its **time complexity**, a way of saying how the work grows as the key gets bigger. Here **N** is the number of elements in the key.

- **O(1)** means the same small cost whatever the size: `INCR`, `HGET`, `SADD`, `SISMEMBER`, pushing or popping at the end of a list.
- **O(log N)** grows very slowly: a sorted set with a million members needs about 20 steps per `ZADD` or rank lookup, because it is stored as a **skip list** (a sorted linked list with express lanes) plus a hash table.
- **O(N)** reads or touches every element: `SMEMBERS`, `HGETALL`, `LRANGE key 0 -1`, `LINDEX` in the middle of a list.

Since one main thread runs everything, an O(N) command on a key with a million elements makes every other client wait. That is why big keys are read in batches with `SCAN`-style commands (`SSCAN`, `HSCAN`, `ZSCAN`).

### Small values are stored more compactly

Each type has a compact internal form for small values and switches to a heavier general form when the value grows. For example, a hash with up to 128 fields and short values is stored as one packed block (a **listpack**); past that it becomes a full hash table that uses more memory. This is why storing a user as one hash is much cheaper than one string key per field. `OBJECT ENCODING key` shows which form a key currently uses, and `MEMORY USAGE key` shows its size in bytes.

### How you will use this

- Cache a page or API response: string with an expiry (`SET key value EX 300`).
- Count things safely across many servers: `INCR` or `HINCRBY`.
- Store an object you update field by field: hash.
- Simple job queue with crash recovery: list with `LMOVE`.
- Tags, "who liked this", unique visitors at small scale, mutual friends: set.
- Leaderboards, jobs scheduled for a time (score = timestamp), "latest N" feeds: sorted set.
- Before running `SMEMBERS`, `HGETALL` or `LRANGE 0 -1`, ask how big the key could get.

## Core idea

### Choosing a type is choosing an access pattern

Redis does not make you design tables. You pick the structure whose commands match how you will read the data. The command names tell you the type: lists start with `L`/`R` (`LPUSH`, `RPOP`), hashes with `H`, sets with `S`, sorted sets with `Z`.

```mermaid
flowchart TD
  Q{"What do you need?"} --> A["One value or a counter"]
  Q --> B["Ordered sequence, push and pop"]
  Q --> C["Object with fields"]
  Q --> D["Unique membership, set algebra"]
  Q --> E["Ranking by score or time"]
  A --> S["String"]
  B --> L["List"]
  C --> H["Hash"]
  D --> ST["Set"]
  E --> Z["Sorted set"]
```

In complexity notation below, **N** is the number of elements in the key, **M** the number returned or touched.

### Strings

The simplest type: a binary-safe byte sequence up to 512 MB. It stores text, JSON blobs, serialized objects, numbers and raw bytes.

| Command | Purpose | Complexity |
| --- | --- | --- |
| `SET key v [EX s] [NX\|XX] [GET]` | Set value with options | O(1) |
| `GET key`, `GETDEL`, `GETEX` | Read (and delete or change TTL) | O(1) |
| `MSET` / `MGET` | Many keys in one round trip | O(K) for K keys |
| `INCR`, `INCRBY`, `DECR`, `INCRBYFLOAT` | Atomic numeric update | O(1) |
| `APPEND`, `STRLEN`, `GETRANGE` | Byte-level operations | O(1) / O(M) |

Strings holding integers are stored as native integers, and `INCR` is atomic, so it is the standard way to build counters and rate limiters without race conditions. `SET key v NX EX 30` ("set if not exists with expiry") is the building block of simple locks (see [[distributed-locks]]).

### Lists

A **list** is an ordered sequence of strings, implemented as a linked list of compact **listpack** nodes (called a **quicklist**). Pushing and popping at either end is O(1); accessing the middle is O(N).

| Command | Purpose | Complexity |
| --- | --- | --- |
| `LPUSH` / `RPUSH key v...` | Insert at head / tail | O(1) per element |
| `LPOP` / `RPOP key [count]` | Remove from head / tail | O(1) (O(M) with count) |
| `LRANGE key start stop` | Read a range (`0 -1` = all) | O(S+M) |
| `LLEN` | Length | O(1) |
| `LINDEX`, `LSET` | Access by index | O(N) |
| `LTRIM key start stop` | Keep only a range | O(M) removed |
| `LMOVE src dst LEFT\|RIGHT LEFT\|RIGHT` | Atomically pop from one list and push to another | O(1) |
| `BLPOP`, `BRPOP`, `BLMOVE`, `BLMPOP` | Blocking versions that wait for data | O(1) |

`LMOVE` (Redis 6.2, replacing `RPOPLPUSH`) is the basis of a reliable queue: move a job from `queue` to `processing` atomically, then remove it from `processing` when done. Blocking pops let workers wait without polling. Lists give no consumer groups or acknowledgements; for that see [[redis-streams]].

A common pattern is a **capped list**: `LPUSH recent:logs entry` followed by `LTRIM recent:logs 0 99` keeps the latest 100 entries.

### Hashes

A **hash** maps field names to string values inside one key, like a small dictionary or a row. It is ideal for objects.

| Command | Purpose | Complexity |
| --- | --- | --- |
| `HSET key f v [f v ...]` | Set fields (`HMSET` is deprecated) | O(1) per field |
| `HGET`, `HMGET` | Read one / several fields | O(1) / O(F) |
| `HGETALL` | Read everything | O(N) |
| `HDEL`, `HEXISTS`, `HLEN` | Remove, test, count | O(1) |
| `HINCRBY`, `HINCRBYFLOAT` | Atomic field counter | O(1) |
| `HSCAN` | Cursor-based iteration | O(1) per call |

Small hashes use the compact **listpack** encoding (up to `hash-max-listpack-entries`, default 128 fields, and `hash-max-listpack-value`, default 64 bytes); beyond that they convert to a **hash table**. Storing a user as one hash is much more memory-efficient than one string key per field. Redis 7.4 added per-field expiry commands (`HEXPIRE`, `HTTL`, `HGETEX` and others arrived in later releases), so check your version before relying on them.

Hashes are flat: values are strings, so no nested structures (use the JSON type from [[redis-advanced-structures]] for that).

### Sets

A **set** is an unordered collection of unique strings. Membership tests and adds are O(1).

| Command | Purpose | Complexity |
| --- | --- | --- |
| `SADD`, `SREM key m...` | Add / remove members | O(1) per member |
| `SISMEMBER`, `SMISMEMBER` | Membership test | O(1) |
| `SCARD` | Size | O(1) |
| `SMEMBERS` | All members | O(N) |
| `SRANDMEMBER`, `SPOP` | Random sample / pop | O(1) or O(count) |
| `SINTER`, `SUNION`, `SDIFF` (and `...STORE`) | Set algebra | O(N*M) worst case for SINTER, O(N) total for SUNION/SDIFF |
| `SINTERCARD` | Size of intersection with `LIMIT` | like SINTER |
| `SSCAN` | Cursor iteration | O(1) per call |

Sets that contain only integers in a modest size use the compact **intset** encoding; small string sets use a listpack in recent versions (Redis 7.2+). Typical uses: tags, unique visitors (exact, small scale), friend lists, "who liked this" and mutual friends via `SINTER user:1:friends user:2:friends`. For huge cardinalities where an approximation is fine, see HyperLogLog in [[redis-advanced-structures]].

### Sorted sets

A **sorted set** (`ZSET`) is a set where every member has a floating-point **score**; members are unique, scores need not be, and the set is always ordered by score then lexicographically. It is implemented with a **skip list** plus a hash table, so adds and rank lookups are O(log N).

| Command | Purpose | Complexity |
| --- | --- | --- |
| `ZADD key [NX\|XX] [GT\|LT] [CH] score member ...` | Add or update | O(log N) per member |
| `ZINCRBY key delta member` | Change a score | O(log N) |
| `ZSCORE`, `ZRANK`, `ZREVRANK` | Score / position of a member | O(1) / O(log N) |
| `ZRANGE key min max [BYSCORE\|BYLEX] [REV] [LIMIT off n] [WITHSCORES]` | Range query (unified in 6.2) | O(log N + M) |
| `ZCARD`, `ZCOUNT` | Size, count in score range | O(1) / O(log N) |
| `ZREM`, `ZREMRANGEBYSCORE`, `ZREMRANGEBYRANK` | Delete | O(log N + M) |
| `ZPOPMIN`, `ZPOPMAX`, `BZPOPMIN` | Pop extremes | O(log N) |
| `ZUNIONSTORE`, `ZINTERSTORE` | Combine sets with weights | O(N log N)-ish |

Classic uses: **leaderboards** (score = points), **priority or delayed queues** (score = run-at timestamp; poll with `ZRANGE ... BYSCORE`), **sliding-window rate limiting** (score = timestamp), time-ordered feeds, and autocomplete using lexicographic ranges. `ZADD ... GT` updates a score only if the new one is greater, handy for "high score" semantics.

### Summary: which type, when

| Type | Ordering | Uniqueness | Best for | Watch out |
| --- | --- | --- | --- | --- |
| String | n/a | n/a | Cache values, counters, locks | Big values block |
| List | Insertion | No | Queues, recent items | Index access O(N) |
| Hash | None | Per field | Objects, small records | Flat values only |
| Set | None | Yes | Membership, tags, set algebra | `SMEMBERS` on big sets |
| Sorted set | By score | Yes | Rankings, time indexes, delayed jobs | Memory heavier |

### Inspecting types and encodings

`TYPE key` tells you the type; `OBJECT ENCODING key` shows the internal representation (`int`, `embstr`, `raw`, `listpack`, `quicklist`, `hashtable`, `intset`, `skiplist`). Memory-saving encodings switch to heavier ones when thresholds in `redis.conf` are exceeded; `MEMORY USAGE key` reports the actual bytes (see [[redis-memory-eviction]]).

### Internal encodings by type

Each type has several internal representations. Small values use compact ones and convert to the general form when thresholds are exceeded, so the same type can differ widely in memory.

| Type | Compact encoding | General encoding | Converts when |
| --- | --- | --- | --- |
| String | `int` (64-bit integer), `embstr` (up to 44 bytes, one allocation) | `raw` | Value is not an integer, or is edited or longer than 44 bytes |
| List | `listpack` | `quicklist` (linked nodes of listpacks) | Exceeds `list-max-listpack-size` |
| Hash | `listpack` | `hashtable` | More than 128 fields or a value over 64 bytes |
| Set | `intset` (integers only), `listpack` (Redis 7.2+) | `hashtable` | More than 512 entries or a non-integer member |
| Sorted set | `listpack` | `skiplist` plus hash table | More than 128 members or a member over 64 bytes |

Example: `SET n 100` then `OBJECT ENCODING n` returns `int`; `APPEND n x` flips it to `raw`. Use this to explain surprising memory use, and keep objects small enough for the compact form. Other types (streams, bitmaps, HyperLogLog, geo, JSON) are in [[redis-advanced-structures]] and [[redis-streams]].

## Example

### Counters and expiry (string)

```text
127.0.0.1:6379> SET login:fail:alice 0 EX 900 NX
OK
127.0.0.1:6379> INCR login:fail:alice
(integer) 1
127.0.0.1:6379> INCR login:fail:alice
(integer) 2
127.0.0.1:6379> TTL login:fail:alice
(integer) 893
```

### A reliable job queue (list)

```text
127.0.0.1:6379> RPUSH queue:email job1 job2 job3
(integer) 3
127.0.0.1:6379> LMOVE queue:email processing:worker1 LEFT RIGHT
"job1"
127.0.0.1:6379> LRANGE processing:worker1 0 -1
1) "job1"
# worker finishes job1, then removes it from the processing list
127.0.0.1:6379> LREM processing:worker1 1 job1
(integer) 1
```

If the worker crashes, `processing:worker1` still holds the job, so a janitor can requeue it.

### A user profile (hash) and a leaderboard (sorted set)

```text
127.0.0.1:6379> HSET user:1001 name "Ada" plan "pro" logins 0
(integer) 3
127.0.0.1:6379> HINCRBY user:1001 logins 1
(integer) 1
127.0.0.1:6379> HGETALL user:1001
1) "name"
2) "Ada"
3) "plan"
4) "pro"
5) "logins"
6) "1"

127.0.0.1:6379> ZADD board 1500 ada 1320 grace 1800 linus
(integer) 3
127.0.0.1:6379> ZINCRBY board 100 grace
"1420"
127.0.0.1:6379> ZRANGE board 0 1 REV WITHSCORES
1) "linus"
2) "1800"
3) "ada"
4) "1500"
127.0.0.1:6379> ZREVRANK board grace
(integer) 2
```

### Set algebra: mutual friends (Python)

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

r.sadd("friends:ada", "grace", "linus", "ken")
r.sadd("friends:linus", "ada", "ken", "dennis")

print(r.sinter("friends:ada", "friends:linus"))   # {'ken'}  (mutual friends)
print(r.sismember("friends:ada", "ken"))          # True, O(1)
```

## Pitfalls

- **O(N) commands on big keys:** `SMEMBERS`, `HGETALL`, `LRANGE 0 -1`, `ZRANGE 0 -1` and `DEL` on a million-element key block the server. Use `SSCAN`/`HSCAN`/`ZSCAN`, bounded ranges and `UNLINK`.
- **Using a list as a set.** `LREM`, `LINDEX` and membership checks are O(N). If you need uniqueness or lookups, use a set or sorted set.
- **Hot single key.** One enormous list or sorted set lives on one node and one thread; in Cluster it cannot be split (see [[redis-cluster]]). Shard it by suffix (`board:2026-12`, `board:{shard}`).
- **Floating point scores.** Scores are 64-bit doubles; integers above 2^53 lose precision. Store large ids as members, not scores.
- **Encoding thresholds.** A hash that grows past 128 fields silently converts to a hash table and uses more memory; measure with `MEMORY USAGE`.
- **Race conditions from read-modify-write.** Do not `GET`, change in app, `SET`. Use atomic commands (`INCR`, `HINCRBY`, `ZINCRBY`) or [[redis-transactions-lua]].
- **Deleting by pattern.** There is no `DEL user:*`. Iterate with `SCAN MATCH` and `UNLINK` in batches.

> **Note:** Empty aggregate keys are removed automatically. If you pop the last element of a list, or remove the last member of a set, the key itself disappears, and `EXISTS` returns 0.

## Revision questions

<details>
<summary>Which Redis type would you use for a leaderboard, and what is the complexity of updating a score and fetching the top 10?</summary>

A sorted set. `ZADD` or `ZINCRBY` is O(log N) and `ZRANGE key 0 9 REV WITHSCORES` is O(log N + 10). Rank lookup with `ZREVRANK` is O(log N). It is backed by a skip list plus a hash table.

</details>

<details>
<summary>How do you build a reliable queue with lists, and what are its limits?</summary>

Use `LMOVE` (or `BLMOVE` to block) to atomically move a job from the pending list to a per-worker processing list, then remove it after success, so a crash leaves the job recoverable. Limits: no acknowledgement tracking, no consumer groups, and you must write the janitor yourself. Redis Streams solve those.

</details>

<details>
<summary>Why prefer a hash over many string keys for an object?</summary>

Small hashes use a compact listpack encoding, so they cost much less memory than separate keys, each of which carries per-key overhead. You can also read or update several fields in one command and expire or delete the object as one key.

</details>

<details>
<summary>Why is SMEMBERS or HGETALL on a large key dangerous, and what is the alternative?</summary>

They are O(N) and run on the single main thread, so a large key blocks all clients and may produce a huge reply buffer. Use `SSCAN`/`HSCAN`/`ZSCAN` to iterate in small batches, or redesign the data to avoid reading it all.

</details>

<details>
<summary>What is the difference between a set and a sorted set, and when would the extra cost of a sorted set be justified?</summary>

Both hold unique members, but a sorted set has a score per member and keeps order, at O(log N) cost per write and more memory. Use it when you need rank, range-by-score or top-N queries, such as rankings, time-ordered indexes and delayed job schedules.

</details>

<details>
<summary>What does SET key value NX EX 30 do and why is it atomic?</summary>

It sets the key only if it does not already exist and gives it a 30-second TTL in one command. Because commands run serially on the main thread, there is no window between the existence check and the write, which makes it the basis of simple locks and idempotency keys.

</details>

## Related

- [[redis-basics]] for the execution model and keys
- [[redis-advanced-structures]] for bitmaps, HyperLogLog, geo and JSON
- [[redis-streams]] for durable logs with consumer groups
- [[redis-transactions-lua]] for atomic multi-command operations
- [[redis-memory-eviction]] for encodings, big keys and memory limits
- [[redis-use-cases]] for session stores, rate limiters and leaderboards in full
- [[backend/nosql]] for key-value versus other NoSQL models
