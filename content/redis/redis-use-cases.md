---
title: "Redis use cases: sessions, rate limiting, queues and leaderboards"
summary: "The patterns Redis is used for in real systems, with code: session stores, every rate-limiting algorithm (fixed, sliding log, sliding counter, token and leaky bucket), job queues (lists, streams, BullMQ), leaderboards, counters, dedup and presence."
parent: null
order: 110
level: intermediate
tags: [redis, patterns, rate-limiting, queues]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/use/patterns/
  - https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - https://redis.io/glossary/rate-limiting/
  - https://docs.bullmq.io/
  - https://redis.io/docs/latest/commands/blmove/
  - https://redis.io/docs/latest/develop/data-types/streams/
---

## TL;DR

Redis is an in-memory data structure server, so its common jobs map to its structures: **strings with TTL** for sessions and counters, **hashes** for objects, **sorted sets** for leaderboards and sliding windows, **lists and streams** for queues, **Lua scripts** for atomic multi-step logic like token buckets. This topic walks through the main patterns with code, and lists every rate-limiting algorithm and queue style so you can pick the right one.

## Explained simply

### The problem, before any jargon

A real web app runs on several servers at once, behind a load balancer. Any request can land on any server. That breaks a lot of simple ideas. If server A remembers that you are logged in, server B does not know. If each server counts your API calls separately, a limit of 100 per minute quietly becomes 100 per minute *per server*. If two servers both read a total of 41, add one and write 42, one visit is lost. And if an email has to be sent after signup, someone has to hold that job until a worker is free, even if a server crashes.

All of these need one shared, very fast place to keep small pieces of state, with operations that cannot be interrupted halfway. **Redis** is that place: a server that keeps data in memory (so reads and writes take well under a millisecond) and offers ready-made data structures. Most of its everyday jobs are just picking the right structure.

### The picture to keep in your head

Think of Redis as a staff room with a few special noticeboards that every server can use.

- **Sticky notes with a self-destruct timer.** A value can carry a **TTL** (time to live): after that many seconds Redis deletes it. Logged-in **sessions** live here: a random **session id** in your browser cookie points to a note such as `sess:<id>` holding your user id and roles. Every request pushes the timer back; walk away for 30 minutes and the note vanishes.
- **A tally counter that only clicks.** `INCR` adds one and returns the new total in a single step that nobody can interrupt. Redis runs commands one at a time, so a single command is **atomic**: no lost updates.
- **A scoreboard that sorts itself.** A **sorted set** keeps members ordered by a number (the **score**). Updating a score or asking "what rank is alice?" stays fast even with millions of members. This is the **leaderboard** pattern.
- **A spindle of job slips.** Producers push jobs onto a **list** or a **stream**, and **workers** take them off. That is a **job queue**.
- **A bouncer with a bucket of wristbands.** This is **rate limiting**: capping how many requests a client may make in a period. Several algorithms exist; the most common is the **token bucket**, explained below.
- **A sealed instruction card.** When a job needs several steps (read, compute, write) without anyone sneaking in between, you send Redis a small **Lua script**, and it runs the whole thing as one atomic step.

### Step by step: a token bucket with capacity 10 and refill 5 per second

The bucket holds at most 10 tokens (the **capacity**) and gains 5 per second (the **rate**), never going above 10. Each request takes one token. No token, no entry: the server answers `429 Too Many Requests`. The state per user is just two numbers in a hash: tokens left and the time of the last update.

1. **Time 0 ms, first request.** No state yet, so the bucket starts full: 10. Take one: **9 left**, allowed.
2. **Requests 2 to 10, all within a few milliseconds.** Almost no time has passed, so almost nothing refills. Each takes one: 8, 7, ... down to **0 left**. All allowed. This is a **burst**: the bucket lets 10 requests through at once.
3. **Requests 11 and 12, still at about 0 ms.** 0 tokens, so both are **rejected**. This matches the example's output: calls 0 to 9 allowed, 10 and 11 refused.
4. **Request at 400 ms.** Refill first: 0.4 s × 5 per second = **2 tokens**. Take one: **1 left**, allowed.
5. **Request at 600 ms.** Refill: 0.2 s × 5 = 1 token, so 1 + 1 = 2. Take one: **1 left**, allowed.
6. **Nothing for 5 seconds.** Refill would be 25 tokens, but the bucket is capped at 10, so it is full again.

| Time | Tokens before | Refill | Take | Tokens after | Result |
| --- | --- | --- | --- | --- | --- |
| 0 ms (×10) | 10 → 1 | 0 | 1 each | 9 → 0 | allowed |
| 0 ms (×2) | 0 | 0 | none | 0 | rejected |
| 400 ms | 0 | +2 | 1 | 1 | allowed |
| 600 ms | 1 | +1 | 1 | 1 | allowed |

The "refill, check, take, save" steps run inside one Lua script. If they were separate commands, two servers could both read "1 token left" and both let a request through.

### The other rate limiters in one sentence each

- **Fixed window**: one counter per minute (`INCR`, then expire it). Simple, but 100 requests at 12:00:59 and 100 at 12:01:00 put 200 through in two seconds against a limit of 100 per minute.
- **Sliding window log**: store a timestamp per request in a sorted set, delete ones older than the window, count the rest. Exact, but memory grows with every request, so keep it for small limits such as 5 login attempts per 15 minutes.
- **Sliding window counter**: keep this window's and the previous window's counts, and weight the previous one by how much of it still overlaps. Two numbers, close to exact.
- **Leaky bucket**: requests leave at a steady rate, smoothing traffic rather than allowing bursts.
- **Concurrency limiter**: caps how many requests are *in progress* at once, not how many start per second.

### Queues and why handlers must be safe to repeat

The simplest queue is `LPUSH` to add a job and `BRPOP` to wait for and take one. Its weakness: if the worker crashes after taking the job, the job is gone. Safer designs move the job to a "processing" list (`BLMOVE`) or use **streams** with acknowledgements, so unfinished jobs are handed to another worker. That gives **at-least-once** delivery: a job may run twice, so the handler must be **idempotent** (running it twice has the same effect as once). In practice most teams use a library built on these pieces, such as **BullMQ** for Node.js, which adds retries with backoff (about 1 s, 2 s, 4 s, 8 s in this topic's example) and a "failed" set for jobs that never succeed.

### Leaderboards in four commands

`ZADD board 1500 alice` sets a score. `ZINCRBY board 100 bob` adds points. `ZREVRANGE board 0 9 WITHSCORES` gives the top 10, highest first. `ZREVRANK board alice` gives her position, counting from 0, so `1` means second place.

### How you will use this

- Store sessions as `sess:<random id>` with a TTL, and issue a new id after login.
- Count with `INCR` or `HINCRBY`, never with a separate read and write.
- Protect an API with a token bucket in a Lua script, and return `429` with a `Retry-After` header.
- Use a sorted set for any "top N" or "rank of X" question.
- Use a queue library on Redis for background jobs, and make every job handler idempotent.
- Deduplicate events with `SET seen:<event-id> 1 NX EX 86400`, which succeeds only the first time.

## Core idea

You should already know the structures from [[redis-data-structures]] and the atomicity tools from [[redis-transactions-lua]]. The rule of thumb: pick the structure whose commands do the work for you, and make multi-step logic atomic with a Lua script or a single command.

### Pattern 1: session store

A **session** is the server-side state tied to a logged-in user (user id, roles, CSRF token), found through a **session id** held in a cookie. Keeping sessions in Redis lets any app server handle any request (stateless servers), and TTL cleans up abandoned sessions.

- Key: `sess:<random-128-bit-id>`; value: a **hash** (`HSET`) or a JSON string.
- Use `EXPIRE` on every access for a **sliding** idle timeout, plus an absolute lifetime field to force re-login.
- Generate ids with a cryptographically secure random source; never use sequential ids.
- Session fixation defence: issue a new id after login.
- Index by user (`SADD user:7:sessions <id>`) to support "log out everywhere".
- Persistence matters: with no persistence ([[redis-persistence]]) a restart logs everyone out; enable AOF or accept it. See [[backend/auth]] for session versus token design.

Alternatives: signed stateless tokens (JWT) avoid the lookup but cannot be revoked easily; a database table is durable but slower on every request.

### Pattern 2: counters and analytics

`INCR key` is atomic, so thousands of clients can count without locks.

| Need | Structure | Commands |
| --- | --- | --- |
| Page views, API calls | String counter | `INCR`, `INCRBY`, `EXPIRE` |
| Per-day, per-item stats | Hash | `HINCRBY stats:2026-12-08 page:/home 1` |
| Unique visitors (approximate) | HyperLogLog | `PFADD`, `PFCOUNT` (12 KB, ~0.81% error) |
| Unique visitors (exact, small) | Set | `SADD`, `SCARD` |
| Daily active users by id | Bitmap | `SETBIT`, `BITCOUNT` |
| Top N items | Sorted set | `ZINCRBY`, `ZREVRANGE` |

See [[redis-advanced-structures]] for bitmaps and HyperLogLog. Beware read-modify-write in application code (`GET` then `SET`) which loses updates; use `INCR`.

### Pattern 3: rate limiting

A **rate limiter** restricts how many requests a client can make in a period (see [[backend/rate-limiting]] for policy and [[system-design/design-rate-limiter]] for the architecture). Redis fits because all app servers share one counter and operations are atomic. Algorithms, all in detail:

#### Fixed window counter

Divide time into windows (one minute). Key `rl:user:7:<minute>`; `INCR`, and on first increment set `EXPIRE`. Reject if above the limit.
- Pros: one key, O(1), trivial.
- Cons: **boundary burst**: 100 requests at 12:00:59 and 100 at 12:01:00 means 200 in two seconds with a limit of 100 per minute.
- Use when: coarse quotas (per day) where bursts are acceptable.

#### Sliding window log

Store a timestamp per request in a sorted set (score = timestamp). On each request: `ZREMRANGEBYSCORE key 0 (now - window)`, `ZCARD`, and if under the limit `ZADD` the new one.
- Pros: exact, no boundary problem.
- Cons: memory is O(requests in window) per client; 10,000 requests per hour means 10,000 members.
- Use when: low limits where exactness matters (login attempts: 5 per 15 minutes).

#### Sliding window counter

Keep counters for the current and previous fixed windows and weight the previous by how much of it overlaps: `estimate = prev * (1 - elapsed/window) + current`.
- Pros: two counters, O(1), smooths the boundary problem; an approximation (Cloudflare reported it is accurate to a very small error on real traffic).
- Cons: assumes evenly distributed requests in the previous window.
- Use when: high-volume APIs wanting cheap and close-to-exact.

#### Token bucket

A bucket holds up to `capacity` tokens and refills at `rate` per second; each request consumes one. Permits **bursts** up to the capacity while enforcing a long-run average. Stored as a hash `{tokens, last_refill}` and updated in Lua so refill and consume are atomic. Used by many public APIs (and AWS API Gateway throttling uses this model).
- Pros: bursts allowed, small state, intuitive.
- Cons: two numbers to tune.

#### Leaky bucket

Requests enter a queue (bucket) and are processed at a constant rate; overflow is dropped. As a **meter**, it is equivalent to the token bucket with different framing; as a **queue**, it smooths output to a steady rate (good for protecting a downstream service). In Redis the queue form is a list drained by a worker, or a timestamp of the "next allowed slot" (**GCRA**, generic cell rate algorithm, which uses one value per client and is the basis of the `redis-cell` module).
- Use when: you must shape traffic evenly, not just cap it.

#### Concurrency limiter

Limits simultaneous in-flight requests rather than rate: `INCR` on start, `DECR` on finish, plus a TTL safety net; or a semaphore via sorted set ([[distributed-locks]]).

| Algorithm | State per client | Accuracy | Burst behavior | Complexity |
| --- | --- | --- | --- | --- |
| Fixed window | 1 counter | Boundary burst up to 2x | Allows bursts at edges | O(1) |
| Sliding log | N timestamps | Exact | None above limit | O(log N) |
| Sliding counter | 2 counters | Close approximation | Smooth | O(1) |
| Token bucket | 2 numbers | Exact on average | Burst up to capacity | O(1) |
| Leaky bucket / GCRA | 1 to 2 numbers | Exact on average | Smoothed, no bursts | O(1) |
| Concurrency | 1 counter | Exact | n/a | O(1) |

```mermaid
flowchart TD
  REQ["Request"] --> LUA["Lua script: refill tokens, then try consume"]
  LUA --> D{"Tokens left?"}
  D -->|yes| OK["Allow, 200"]
  D -->|no| NO["Reject, 429 + Retry-After"]
```

Return `429 Too Many Requests` with a `Retry-After` header. Always run the check in one script; separate `GET` and `SET` calls race.

### Pattern 4: job queues

A **queue** hands work from **producers** to **workers**. Redis offers several building blocks:

| Approach | How | Reliability | Notes |
| --- | --- | --- | --- |
| **List with `LPUSH` + `BRPOP`** | Producer pushes; worker blocks on pop | Job lost if the worker crashes after the pop | Simplest, at-most-once |
| **Reliable list: `BLMOVE` / `BRPOPLPUSH`** | Atomically move job to a per-worker "processing" list; remove on success; a reaper requeues stale items | At-least-once | Manual reaper needed |
| **Streams with consumer groups** | `XADD`, `XREADGROUP`, `XACK`, `XAUTOCLAIM` | At-least-once, per-message ack, replay | See [[redis-streams]] |
| **Pub/Sub** | Fan-out broadcast | None (fire and forget) | Not a queue; see [[redis-pubsub]] |
| **Sorted-set delay queue** | Score = run-at timestamp; poll `ZRANGEBYSCORE` | Depends on implementation | Scheduled and retry jobs |
| **Library: BullMQ / Sidekiq / RQ / Celery** | Built on lists, sorted sets, streams and Lua | At-least-once with retries, backoff, rate limits, repeatable jobs, priorities | Production default |

**BullMQ** (Node.js) is the maintained successor of Bull. A **Queue** adds jobs; a **Worker** processes them with configurable concurrency; features include delayed jobs, retries with backoff, priorities, repeatable (cron) jobs, rate limiting, **flows** (parent-child jobs) and a stalled-job checker that returns jobs from crashed workers. Because delivery is at-least-once, handlers must be **idempotent** ([[system-design/idempotency-exactly-once]]). For heavy durability, ordering across partitions or replay at scale you may need a broker like Kafka or RabbitMQ; see [[backend/message-queues]].

```mermaid
flowchart LR
  P["Producer API"] -->|"add job"| Q[("Redis queue")]
  Q --> W1["Worker 1"]
  Q --> W2["Worker 2"]
  W1 -->|"fail: retry with backoff"| Q
  W1 -->|"success"| DONE["Completed set"]
  W2 -->|"max retries"| DLQ["Failed set (dead letter)"]
```

### Pattern 5: leaderboards

A **sorted set** keeps members ordered by a numeric score, with O(log N) updates and rank lookups.

- `ZADD board 1500 alice`, `ZINCRBY board 50 alice`
- `ZREVRANGE board 0 9 WITHSCORES` for top 10 (or `ZRANGE ... REV` in Redis 6.2+)
- `ZREVRANK board alice` for rank (0-based), `ZSCORE`
- Around me: get rank r, then `ZREVRANGE board r-5 r+5`
- Time-boxed boards: one key per day or week (`board:2026-W50`) with TTL, or `ZUNIONSTORE` to merge
- Ties: sorted sets break equal scores lexicographically by member; to break ties by time encode `score * 2^k + (MAX - timestamp)` or keep a combined score
- Scale: one key lives on one shard ([[redis-cluster]]); a single board with tens of millions of members fits in memory but a very hot board is a hot key ([[cache-invalidation-stampede]]); shard by region or season and merge top-K. See [[system-design/design-typeahead-leaderboard]].

### Pattern 6: more everyday uses

- **Caching** with TTL: see [[caching-patterns]].
- **Distributed locks**: see [[distributed-locks]].
- **Deduplication**: `SET seen:<event-id> 1 NX EX 86400` returns null on duplicates; or a Bloom filter for huge sets.
- **Presence / online users**: `SET online:<user> 1 EX 60` heartbeat; or a sorted set scored by last-seen timestamp.
- **Real-time messaging**: pub/sub or streams ([[redis-pubsub]]).
- **Geospatial "nearby"**: `GEOSEARCH` ([[redis-advanced-structures]]).
- **Feature flags and config**: hash plus pub/sub change notification.
- **Idempotency keys** for APIs: `SET idem:<key> <response> NX EX 86400`.
- **Vector search / AI**: Redis 8 includes vector sets and a query engine for semantic caching and RAG retrieval (check the version you run).

## Example

### 1. Token bucket in Lua, called from Python

```python
import time, redis
r = redis.Redis.from_url("redis://localhost:6379/0", decode_responses=True)

TOKEN_BUCKET = r.register_script("""
local key      = KEYS[1]
local capacity = tonumber(ARGV[1])
local rate     = tonumber(ARGV[2])   -- tokens per second
local now_ms   = tonumber(ARGV[3])
local cost     = tonumber(ARGV[4])

local data   = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts     = tonumber(data[2]) or now_ms

-- refill since last call
local elapsed = math.max(0, now_ms - ts) / 1000
tokens = math.min(capacity, tokens + elapsed * rate)

local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end
redis.call('HSET', key, 'tokens', tokens, 'ts', now_ms)
redis.call('PEXPIRE', key, math.ceil(capacity / rate * 1000) * 2)
return {allowed, math.floor(tokens)}
""")

def allow(user_id, capacity=10, rate=5, cost=1):
    now_ms = int(time.time() * 1000)   # use Redis TIME inside the script for strictness
    allowed, left = TOKEN_BUCKET(keys=[f"rl:{user_id}"], args=[capacity, rate, now_ms, cost])
    return bool(allowed), left

for i in range(12):
    print(i, allow("u7"))
# 0..9 -> (True, 9) ... (True, 0); 10, 11 -> (False, 0) until tokens refill (5 per second)
```

Note: passing the clock from the client lets skewed app servers disagree; for strict behavior read `redis.call('TIME')` inside the script (allowed in scripts on Redis 5+ with effects replication, the default since Redis 5).

### 2. Sliding window log (redis-cli) and a leaderboard

```bash
# Sliding window: limit 3 requests per 60 s, one client
redis-cli ZREMRANGEBYSCORE rl:u7 0 1733650000000        # drop entries older than now-60s
redis-cli ZCARD rl:u7                                    # (integer) 2  -> under limit
redis-cli ZADD rl:u7 1733650060000 req-8f3a              # record this request

# Leaderboard
redis-cli ZADD board 1500 alice 1200 bob 1800 carol
redis-cli ZINCRBY board 100 bob                          # "1300"
redis-cli ZREVRANGE board 0 2 WITHSCORES
# 1) "carol" 2) "1800" 3) "alice" 4) "1500" 5) "bob" 6) "1300"
redis-cli ZREVRANK board alice                           # (integer) 1  (0-based, second place)
```

In production put the three sliding-window commands in a Lua script so they run atomically.

### 3. A BullMQ queue and worker (TypeScript)

```ts
import { Queue, Worker } from "bullmq";

const connection = { host: process.env.REDIS_HOST!, port: 6379 };

const emailQueue = new Queue("emails", { connection });

// Producer: retry up to 5 times with exponential backoff, keep failures for inspection
await emailQueue.add(
  "welcome",
  { userId: 7 },
  { attempts: 5, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: 1000 },
);

// Worker: concurrency 10; handler must be idempotent (at-least-once delivery)
new Worker(
  "emails",
  async (job) => {
    await sendWelcomeEmail(job.data.userId); // throws on failure -> retried
  },
  { connection, concurrency: 10 },
);
```

Expected: a failing handler is retried after about 1 s, 2 s, 4 s, 8 s, then the job lands in the failed set.

## Pitfalls

- Read-modify-write counters (`GET` then `SET`) lose updates; use `INCR`/`HINCRBY` or Lua.
- `INCR` followed by a separate `EXPIRE` can leave a counter with no TTL if the client dies in between; use a script or `SET key 0 EX n NX` first, or `EXPIRE ... NX` (Redis 7+).
- A session store without persistence or replication logs everyone out on restart; plan for it.
- `BRPOP` queues lose a job when a worker crashes after popping; use `BLMOVE`, streams or a library.
- Queue workers see jobs at least once: make handlers idempotent and keep jobs small (store ids, not payloads).
- Rate limiting by IP alone breaks behind NAT and proxies, and by user id alone ignores unauthenticated abuse; combine keys and read the real client IP carefully.
- Unbounded sorted sets or lists (no trimming, no TTL) grow until `maxmemory` evictions or OOM; see [[redis-memory-eviction]].
- In Redis Cluster, multi-key scripts need all keys in one slot; use hash tags like `{user:7}` ([[redis-cluster]]).

> **Note:** If Redis is also your cache with `allkeys-lru` eviction, sessions, queues and rate-limit state can be evicted under memory pressure. Use a separate instance (or `noeviction` or volatile policies) for data you cannot lose.

## Revision questions

<details>
<summary>Compare fixed window, sliding window log, sliding window counter and token bucket rate limiting.</summary>

Fixed window is one counter per window but allows up to 2x the limit across a window boundary. Sliding log stores every timestamp: exact but O(requests) memory. Sliding counter weights the previous and current window counters: O(1) memory and a close approximation. Token bucket refills at a steady rate and allows bursts up to capacity, with two numbers of state. All should run atomically in Lua.

</details>

<details>
<summary>Why implement the token bucket in a Lua script rather than with GET and SET from the app?</summary>

Refill, compare and consume are multiple steps; concurrent requests interleave between a GET and SET and can both consume the last token. A script executes atomically on the single-threaded server, so the whole check is race-free and costs one round trip.

</details>

<details>
<summary>How would you build a reliable job queue on Redis without a library?</summary>

Use a Stream with a consumer group: workers `XREADGROUP`, process, then `XACK`; entries not acked stay in the pending list and a reaper uses `XAUTOCLAIM` to reassign stuck jobs, with a retry counter and a dead-letter stream after N attempts. A list version uses `BLMOVE` into a processing list with a reaper. Either way delivery is at-least-once, so handlers must be idempotent.

</details>

<details>
<summary>How do you design a leaderboard with ties, "rank around me" and millions of users?</summary>

Sorted set with `ZADD`/`ZINCRBY`. Rank via `ZREVRANK`, neighbors via `ZREVRANGE rank-k rank+k`. Break ties by encoding time into the score. Millions of members is fine on one node (O(log N) operations), but for very hot or huge boards shard by season or region and merge top-K, or cache the top-N result for a second or two.

</details>

<details>
<summary>What is the difference between token bucket and leaky bucket?</summary>

Token bucket accumulates permission and lets bursts through up to its capacity, enforcing an average rate. Leaky bucket (as a queue) emits work at a constant rate and drops overflow, smoothing traffic. As a meter they are mathematically equivalent; the difference is whether bursts pass immediately or are spaced out.

</details>

<details>
<summary>When would you not use Redis for a queue?</summary>

When you need strong durability guarantees (Redis can lose recent writes on failover or with weak fsync), very large backlogs that exceed memory, multi-consumer replay of long histories, or complex routing. Then use Kafka, RabbitMQ, SQS or a database-backed queue; see message-queues.

</details>

## Related

- [[redis-data-structures]] for the structures behind each pattern
- [[redis-transactions-lua]] for atomic scripts and pipelines
- [[redis-streams]] for consumer-group queues
- [[backend/rate-limiting]] for policy, headers and client behaviour
- [[system-design/design-rate-limiter]] for the system design case study
- [[system-design/design-typeahead-leaderboard]] for leaderboards at scale
- [[backend/message-queues]] for when to choose a dedicated broker
- [[distributed-locks]] and [[caching-patterns]] for the other major Redis use cases
