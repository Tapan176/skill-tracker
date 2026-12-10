---
title: "Transactions, pipelining and Lua scripting"
summary: "How Redis groups commands: MULTI/EXEC and WATCH optimistic locking, pipelining to cut round trips, and Lua scripts and Functions for atomic server-side logic, with the exact atomicity guarantees and limits."
parent: null
order: 40
level: intermediate
tags: [redis, transactions, lua, pipelining]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/using-commands/transactions/
  - https://redis.io/docs/latest/develop/using-commands/pipelining/
  - https://redis.io/docs/latest/develop/programmability/eval-intro/
  - https://redis.io/docs/latest/develop/programmability/functions-intro/
  - https://redis.io/docs/latest/commands/watch/
---

## TL;DR

Redis offers three tools to combine commands. **Pipelining** sends many commands without waiting for replies, saving network round trips but giving no atomicity. **Transactions** (`MULTI`/`EXEC`) queue commands and run them back to back with no interleaving, but have **no rollback**; `WATCH` adds optimistic locking. **Lua scripts** (`EVAL`) and **Functions** (Redis 7) run custom logic atomically on the server, which is the right tool for read-compute-write operations like rate limiters and safe lock release.

## Explained simply

### The problem, before any jargon

Redis is a very fast in-memory data store. A program (the **client**) talks to it over the network by sending **commands** such as `GET balance` or `INCR counter`, one at a time, and waiting for each reply. Two separate problems show up quickly:

1. **Waiting is slow.** Redis handles a command in microseconds, but each send-and-wait over the network (a **round trip**) might take 0.5 ms. At 0.5 ms each, 1,000 commands sent one by one spend 1,000 x 0.5 ms = 500 ms, half a second, just waiting.
2. **Other clients get in between your commands.** Redis runs one command at a time, but many clients share it. If you read a value, decide something in your program, and then write a new value, another client may change the value in the gap. Your write then wipes out theirs (a **lost update**).

Redis gives you three tools for this. **Pipelining** fixes the waiting. **Transactions** (`MULTI`/`EXEC`, plus `WATCH`) and **Lua scripts** fix the getting-in-between, in different ways.

### The picture to keep in your head

Think of a busy shop with a single cashier (Redis runs commands one at a time).

- **Pipelining** is handing over your **whole shopping list at once** instead of walking up for each item. It saves trips, but the cashier may serve other shoppers' items between yours. Fast, not protected.
- A **transaction** is **reserving the till for one batch**: you say `MULTI` (start the list), name your items (each is answered `QUEUED`), then `EXEC` (ring them all up now). While your batch rings up, nobody else is served. That is **isolation**. But if item 2 turns out to be faulty, items 1 and 3 are still bought: Redis has **no rollback** (no undoing earlier parts when a later part fails).
- **`WATCH`** is **noting the price tag before you queue**. If the price changes before your batch is rung up, the cashier refuses the whole batch and you start again. This is **optimistic locking**: you do not block anyone, you just detect that someone changed the thing and retry.
- A **Lua script** is a **personal shopper inside the shop**. You send instructions once; the shopper looks at the shelf, decides, and acts, and the cashier serves nobody else until the shopper is done. That makes the whole read-decide-write **atomic** in Redis's sense: no other client can interleave.

### Step by step: two withdrawals from one balance

The key `balance` holds 100. Client A wants to withdraw 10, client B wants to withdraw 30. The correct final balance is 60.

**Plain commands, no protection:**

| Time | Client A | Client B | `balance` in Redis |
| --- | --- | --- | --- |
| 1 | `GET balance` gets 100 | | 100 |
| 2 | | `GET balance` gets 100 | 100 |
| 3 | | `SET balance 70` | 70 |
| 4 | `SET balance 90` | | 90 |

Final balance 90: B's withdrawal vanished. A decided using a value that was out of date by the time it wrote.

**With `WATCH`:**

1. A sends `WATCH balance`, then `GET balance` and receives 100.
2. B changes the balance to 70 (with `DECRBY balance 30`).
3. A sends `MULTI`, `SET balance 90`, `EXEC`.
4. Because a watched key changed after `WATCH`, `EXEC` returns nil and **nothing runs**.
5. A starts over: `WATCH`, `GET` (now 70), `MULTI`, `SET balance 60`, `EXEC`. This time it succeeds. Final balance 60.

**With a Lua script:** A sends one command that runs on the server: read `balance`, check it is at least 10, write `balance - 10`. Nothing can run in the middle, so there is no conflict to detect and no retry loop, in a single round trip.

### Why `MULTI` alone does not solve it

A transaction's replies only come back at `EXEC`. So inside `MULTI` you cannot read the balance and choose what to write based on it; you can only queue fixed commands. That is exactly why `WATCH` (decide in your program, retry on conflict) and Lua (decide on the server) exist.

And remember the rollback point with a real case: `SET name Ada`, then `MULTI`, `SET a 1`, `INCR name`, `SET b 2`, `EXEC`. The `INCR` fails because "Ada" is not a number, but `a` and `b` are both still set. There is one exception: if a command is broken before it runs (unknown command, wrong number of arguments), Redis refuses the whole `EXEC` and nothing happens.

### Rules for scripts, in plain words

- Inside a script you call Redis with `redis.call('GET', KEYS[1])`. Pass every key name in **`KEYS`** and every other value in **`ARGV`**, so Redis (and Redis Cluster, which splits keys across machines) knows which keys the script touches.
- A script stops everyone else while it runs, so keep it short. If a script runs longer than a threshold (5,000 ms by default), Redis starts answering other clients with `BUSY` errors.
- Scripts can be cached on the server and called by a fingerprint (`EVALSHA`), but that cache is lost on restart. Since Redis 7, **Functions** let you load named scripts that are saved and copied to replicas like data, called with `FCALL`.
- Lua does not roll back either: if a script writes one key and then hits an error, the first write stays. Check first, write last.

### Which tool when

- Many independent commands, speed is all you need: pipeline.
- Several writes that must not be interleaved, no decisions in between: `MULTI`/`EXEC`.
- Read, decide, write, with little contention: `WATCH` plus `MULTI`/`EXEC`, and retry.
- Read, decide, write, under heavy traffic or where a crash between steps matters: Lua script or Function.
- A single counter or field change: just use the one built-in command (`INCR`, `HINCRBY`); it is already atomic.

### When you will meet this

- Bulk-loading thousands of keys: client libraries offer a `pipeline()` object.
- Rate limiters, where `INCR` and `EXPIRE` must happen together, or a crash in between leaves a counter that never expires.
- Releasing a distributed lock only if you still own it ("if the value is my token, delete it").
- A Redis Cluster error about keys in different slots when using `MULTI`, `WATCH` or a script with several keys.
- Logs showing `BUSY` errors, usually a slow script blocking the server.

## Core idea

### Round trips and pipelining

Each command in a plain client costs one **round trip time (RTT)**: send, wait, receive. On a network with 0.5 ms RTT, 1,000 sequential commands spend half a second just waiting, even though Redis needs microseconds per command. **Pipelining** lets the client write many commands to the socket at once and then read all the replies in order.

```mermaid
sequenceDiagram
  participant C as Client
  participant R as Redis
  Note over C,R: Without pipelining
  C->>R: SET a 1
  R-->>C: OK
  C->>R: SET b 2
  R-->>C: OK
  Note over C,R: With pipelining
  C->>R: SET a 1, SET b 2, INCR c
  R-->>C: OK, OK, 1
```

Important properties:

- Pipelining is a **client and protocol optimisation**. Redis still executes commands one at a time and other clients' commands **can interleave** between yours. It is not atomic.
- It reduces syscalls on the server too, so throughput often rises by an order of magnitude on high-latency links.
- The server buffers replies in memory until the batch is done, so send batches of a few thousand commands, not millions.
- If one command errors, the others still run; you inspect each reply.

### MULTI / EXEC transactions

A **transaction** wraps commands so they are executed **sequentially and in isolation**: no other client's command runs in the middle of `EXEC`.

```text
MULTI              # start queuing; replies "QUEUED" for each command
SET a 1
INCR counter
EXEC               # run everything; returns an array of replies
```

`DISCARD` aborts the queue. The guarantees (and non-guarantees):

- **Isolation: yes.** The queued block runs as one uninterrupted unit.
- **Atomic "all or nothing" with rollback: no.** Redis does not roll back. There are two error classes:
  - **Queue-time errors** (wrong syntax, unknown command, out of memory): since Redis 2.6.5 the whole `EXEC` is **refused** (`EXECABORT`) and nothing runs.
  - **Runtime errors** (for example `INCR` on a string that is not a number): the failing command returns an error, but **the other commands still execute**. Redis considers these programming errors, and avoids rollback for speed and simplicity.
- **Durability** is whatever your persistence setting provides; a crash mid-`EXEC` with AOF can leave a partial transaction in the log, which `redis-check-aof` can repair.
- Replicas receive the transaction wrapped in `MULTI`/`EXEC`, so it also applies atomically there.
- **You cannot read a value and branch on it inside** a transaction, because replies arrive only at `EXEC`. This is why `WATCH` and Lua exist.

### WATCH: optimistic locking

`WATCH key...` marks keys before `MULTI`. If any watched key is modified by another client (or expires or is evicted) before `EXEC`, `EXEC` returns a null reply and the transaction **does not run**. The client retries. This is **check-and-set (CAS)**, a form of **optimistic locking**: no lock is held, you detect conflicts and retry.

```mermaid
sequenceDiagram
  participant A as Client A
  participant R as Redis
  participant B as Client B
  A->>R: WATCH balance
  A->>R: GET balance
  R-->>A: 100
  B->>R: DECRBY balance 30
  A->>R: MULTI
  A->>R: SET balance 90
  A->>R: EXEC
  R-->>A: nil (aborted, retry)
```

`UNWATCH` clears the watches; `EXEC` and `DISCARD` do it automatically. WATCH works but under heavy contention retries pile up, and in Cluster all watched keys must share a hash slot. Simple cases such as increments should use `INCR`-style commands instead.

### Lua scripting with EVAL

`EVAL script numkeys key... arg...` runs a **Lua** script inside Redis. The whole script executes atomically: no other command runs until it finishes. Inside the script you call Redis with `redis.call('GET', KEYS[1])`; errors raise exceptions (use `redis.pcall` to catch them). Because the script can read, branch and write in a single atomic step, it replaces most `WATCH` loops.

Rules:

- Pass every key the script touches in **`KEYS`** and other values in **`ARGV`**. Redis Cluster uses `KEYS` to route to the right node, and all keys must hash to the same slot. Constructing key names inside the script breaks Cluster and replication assumptions.
- **Scripts block the server.** Anything slow stalls every client. After `busy-reply-threshold` (formerly `lua-time-limit`, default 5000 ms) Redis starts replying `BUSY` to other clients, and only `SCRIPT KILL` (if the script has not written) or `SHUTDOWN NOSAVE` can stop it.
- Scripts must be **deterministic** in older versions; since Redis 5.0 scripts are replicated by their **effects** (the write commands they performed), so non-determinism like `TIME` or random is allowed.
- `EVALSHA sha1 numkeys ...` runs a cached script by its SHA1 digest to save bandwidth; load with `SCRIPT LOAD`. The cache is **not persistent** across restarts or failover, so clients fall back to `EVAL` on `NOSCRIPT`.
- Redis 7 lets a script start with a shebang such as `#!lua flags=no-writes` to declare behaviour (for example read-only, allowing it on replicas).
- Redis embeds Lua 5.1 with a restricted library set (no file or network access, no global variables).

### Functions (Redis 7.0+)

**Functions** are the successor to ad hoc scripts. You register a named library once with `FUNCTION LOAD`, it is **persisted and replicated** with the dataset (unlike the script cache), and clients call it with `FCALL name numkeys ...` (`FCALL_RO` for read-only). This avoids the `NOSCRIPT` problem and treats server-side logic as deployed code with names and versions.

```lua
#!lua name=mylib
redis.register_function('unlock', function(keys, args)
  if redis.call('GET', keys[1]) == args[1] then
    return redis.call('DEL', keys[1])
  end
  return 0
end)
```

### Comparison

| Tool | Atomic with other clients? | Can branch on reads? | Round trips | Rollback | Typical use |
| --- | --- | --- | --- | --- | --- |
| Pipeline | No | No | 1 per batch | n/a | Bulk loads, many independent commands |
| MULTI/EXEC | Isolated | No | 1 (plus queueing) | No | Update several keys together |
| WATCH + MULTI | Isolated, CAS | Yes, client side | 2+ with retries | No | Optimistic read-modify-write |
| EVAL / FUNCTION | Yes | Yes, server side | 1 | No (script stops at error, earlier writes stay) | Rate limiters, safe unlock, compare-and-set |

Redis has **no rollback anywhere**: a Lua script that writes two keys and then errors leaves the first write in place. Validate before writing.

## Example

### Pipelining in Python

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

pipe = r.pipeline(transaction=False)      # plain pipeline: no MULTI/EXEC
for i in range(1000):
    pipe.set(f"item:{i}", i)
results = pipe.execute()                  # one round trip burst; list of 1000 replies
print(len(results), results[0])           # 1000 True
```

With `transaction=True` (the redis-py default) the same pipeline is wrapped in `MULTI`/`EXEC`.

### Optimistic locking with WATCH

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

def withdraw(key, amount):
    with r.pipeline() as pipe:
        while True:
            try:
                pipe.watch(key)                     # fail EXEC if key changes
                balance = int(pipe.get(key) or 0)   # immediate read
                if balance < amount:
                    pipe.unwatch()
                    return False
                pipe.multi()                        # start queuing
                pipe.set(key, balance - amount)
                pipe.execute()                      # raises WatchError on conflict
                return True
            except redis.WatchError:
                continue                            # someone changed it; retry
```

### Atomic fixed-window rate limiter in Lua

```python
import os
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

LUA = """
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])   -- start the window on first hit
end
if current > tonumber(ARGV[2]) then
  return 0                                  -- over the limit
end
return 1
"""
limiter = r.register_script(LUA)             # uses EVALSHA with EVAL fallback

allowed = limiter(keys=["rl:user:1001"], args=[60, 100])  # 100 requests per 60 s
print("allowed" if allowed else "rejected")
```

Without Lua, `INCR` followed by a separate `EXPIRE` could leave a key without a TTL if the client crashes in between; the script closes that gap. Token-bucket variants are covered in [[redis-use-cases]].

### Transaction error behaviour

```text
127.0.0.1:6379> SET name Ada
OK
127.0.0.1:6379> MULTI
OK
127.0.0.1:6379(TX)> SET a 1
QUEUED
127.0.0.1:6379(TX)> INCR name
QUEUED
127.0.0.1:6379(TX)> SET b 2
QUEUED
127.0.0.1:6379(TX)> EXEC
1) OK
2) (error) ERR value is not an integer or out of range
3) OK
```

`a` and `b` were both set despite the middle failure: no rollback.

## Pitfalls

- **Thinking MULTI/EXEC rolls back.** It does not. Validate inputs before queuing, and design commands so partial runs are acceptable.
- **Calling a pipeline atomic.** Without `MULTI`, other clients interleave. Even with `MULTI`, you cannot read-then-decide inside it.
- **Long or heavy Lua scripts.** They block the whole server. Keep scripts short, O(1) or O(log N), and never loop over unbounded data.
- **Hard-coding key names in scripts.** Pass keys via `KEYS`; otherwise Cluster routing, `EVALSHA` caching and replicas misbehave.
- **Relying on the script cache.** It is lost on restart or failover. Handle `NOSCRIPT` (client libraries do) or move to Functions.
- **Cross-slot keys in Cluster.** `MULTI`, `WATCH` and scripts need all keys in one slot; use hash tags like `{user:1001}:cart`.
- **Huge pipelines.** A million queued replies consume server memory; chunk batches.
- **Unbounded WATCH retry loops.** Under contention they starve; cap retries or switch to a Lua script.

> **Note:** "Atomic" in Redis means other clients cannot interleave, not that the operation is all-or-nothing. A crash, an OOM error or a runtime error in the middle can leave a partial result, and asynchronous replication can drop an acknowledged transaction on failover (see [[redis-replication-sentinel]]).

## Revision questions

<details>
<summary>Does Redis support rollback in MULTI/EXEC, and what happens when a command in a transaction fails?</summary>

No rollback. If a command fails at queue time (syntax error) the whole `EXEC` is refused. If it fails at runtime (for example `INCR` on a non-number) only that command returns an error and all other queued commands still execute. Isolation is guaranteed: no other client runs commands in the middle.

</details>

<details>
<summary>How does WATCH implement optimistic locking, and when would you prefer a Lua script?</summary>

`WATCH` marks keys; if any is modified before `EXEC`, `EXEC` returns nil and nothing runs, so the client re-reads and retries (check-and-set). Under contention retries multiply and each costs round trips; a Lua script performs the read, decision and write in one atomic server-side step with a single round trip.

</details>

<details>
<summary>What is the difference between pipelining and a transaction?</summary>

Pipelining batches commands on the wire to save round trips and offers no isolation; commands from other clients may interleave. A transaction (`MULTI`/`EXEC`) guarantees the queued commands run contiguously without interleaving, though without rollback. They combine: transactions are normally sent pipelined.

</details>

<details>
<summary>Why must Lua scripts receive keys through KEYS and why should they be short?</summary>

Redis Cluster and replication need to know which keys a script touches to route it and check slots, so keys must be declared in `KEYS`. Scripts run atomically on the single main thread, so any long script blocks all clients; past the `busy-reply-threshold` (5 seconds by default) others get `BUSY` errors.

</details>

<details>
<summary>What are Redis Functions and how do they improve on EVAL?</summary>

Functions (Redis 7.0+) are named libraries loaded with `FUNCTION LOAD`, called with `FCALL`. They are stored in the dataset and replicated and persisted, so they survive restarts and failover, unlike the in-memory script cache that causes `NOSCRIPT` errors. They also give better naming, versioning and deployment.

</details>

<details>
<summary>Why is INCR followed by EXPIRE not safe for a rate limiter, and how do you fix it?</summary>

They are two commands; if the client dies between them the counter has no TTL and the user is blocked forever. Wrap them in a Lua script or Function (or `MULTI`/`EXEC`, or use `SET key 0 EX 60 NX` first) so the TTL is always set along with creation.

</details>

## Related

- [[redis-data-structures]] for the atomic single commands (`INCR`, `HINCRBY`, `ZADD`) you should prefer first
- [[redis-use-cases]] for token buckets, sessions and queues using Lua
- [[distributed-locks]] for safe lock release with a Lua script
- [[redis-cluster]] for slot rules that constrain multi-key operations
- [[redis-persistence]] for what a crash during EXEC can leave behind
- [[backend/transactions-isolation]] for ACID transactions in relational databases
- [[redis-basics]] for why a single thread makes this model possible
