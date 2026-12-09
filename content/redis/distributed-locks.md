---
title: "Distributed locks with Redis"
summary: "Mutual exclusion across processes using Redis: SET NX PX, safe release with Lua, lock variants (reentrant, read-write, semaphore), Redlock and Kleppmann's critique, fencing tokens, and when to use ZooKeeper, etcd or database locks instead."
parent: null
order: 100
level: advanced
tags: [redis, distributed-systems, concurrency, locking]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/use/patterns/distributed-locks/
  - https://redis.io/docs/latest/commands/set/
  - https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
  - https://antirez.com/news/101
  - https://etcd.io/docs/latest/dev-guide/api_concurrency_reference_v3/
  - https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS
---

## TL;DR

A **distributed lock** makes sure only one process across many machines runs a critical section at a time. With one Redis node, the standard recipe is `SET lock:key <random-token> NX PX <ttl>` to acquire, and a Lua script that deletes the key only if the token still matches to release. This is "efficiency-grade" locking: good for avoiding duplicate work. It is not safe for correctness-critical mutual exclusion on its own, because pauses, clock issues and failover can let two holders run. For correctness, add **fencing tokens** checked by the protected resource, or use a consensus system or the database itself.

## Explained simply

### The problem, before any jargon

You run the same app on five servers. Every night at 02:00, each server wakes up and wants to send the "your invoice is ready" emails. Without coordination, every customer gets five emails. Inside one program you would use a **mutex** (a "only one thread at a time" switch the operating system enforces), but five servers share no memory, no clock and no operating system. Any of them can crash, freeze for a few seconds or lose the network at any moment.

A **distributed lock** is a shared "only one of you at a time" switch that lives somewhere all servers can reach. Here that place is Redis. The hard part is not taking the lock; it is what happens when the holder dies or stalls while holding it.

### The picture to keep in your head

Think of a meeting room with a door sign.

- Hanging the sign "in use" is **acquiring** the lock. The room is the **critical section**: the work only one process may do at a time.
- The sign has your name on it, so you never take down someone else's sign by mistake. That name is the **token**: a unique random value (a UUID) you generate each time you take the lock.
- The sign removes itself after a set time, in case you leave without taking it down. That timer is the **TTL** (time to live), and a lock with a TTL is called a **lease**.
- If your meeting runs long, you go out and reset the timer. That is **renewal**, and a background thread that does it for you is often called a **watchdog**.

Where the analogy shows the real danger: you fall asleep inside the room. Your timer runs out, the sign disappears, someone else hangs theirs and walks in, then you wake up and carry on working. Now two people are in the room and neither knows. A better sign cannot fix this, because you were asleep and could not notice. What fixes it is the filing cabinet inside (the **protected resource**, such as a database) remembering a number: "the latest meeting is number 34". When you wake up holding number 33, the cabinet refuses you. That number is a **fencing token**.

### Step by step: two servers and one lock

Server A and server B both want `lock:invoice:42`. The TTL is 30,000 ms.

1. A sends `SET lock:invoice:42 tokA NX PX 30000`. `NX` means "only set it if the key does not exist", `PX 30000` means "delete it automatically after 30,000 ms". The key did not exist, so Redis answers OK. A holds the lock.
2. B sends `SET lock:invoice:42 tokB NX PX 30000`. The key exists, so Redis answers nil. B did not get the lock and waits or gives up.
3. A finishes its work after 4 seconds and releases. It must not just delete the key; it runs a tiny script: "if the value is still `tokA`, delete it, else do nothing". The value is `tokA`, so the key is deleted.
4. B tries again and gets the lock.

Why one command and not two: the old style was `SETNX` (set if missing) followed by `EXPIRE` (add a timer). If the client crashes between those two commands, the key exists forever with no timer, and nobody can ever take the lock again. A single `SET ... NX PX` does both atomically.

Why the release checks the token: suppose A's work took 35 seconds instead of 4.

| Time (s) | What happens | Value of the key |
| --- | --- | --- |
| 0 | A acquires with `tokA` | `tokA` |
| 30 | TTL expires, Redis deletes the key | (none) |
| 31 | B acquires with `tokB` | `tokB` |
| 35 | A finishes and releases | ? |

With a plain `DEL`, A would delete B's lock at second 35, and a third server could walk in alongside B. With the token check, A's script sees `tokB`, not `tokA`, and does nothing. The check and the delete happen inside one Lua script because Redis runs one command or script at a time, so nobody can sneak in between "check" and "delete".

### Why the TTL is a trade-off

- Too short, and the lease expires while honest work is still running, so two holders overlap.
- Too long, and a crashed holder blocks everyone for that whole time.

The usual answer is a moderate TTL plus renewal: the Java client Redisson uses a 30 second lease and its watchdog extends it every 10 seconds while the work continues. If the process freezes, renewal stops too and the lock expires, which is correct for everyone else but does nothing to stop the frozen process from acting when it wakes.

### Efficiency locks versus correctness locks

Ask what happens if the lock fails once.

- **Efficiency**: two servers occasionally both send the email or both rebuild a cache entry. Annoying, wasted work, nothing corrupted. A single Redis node lock is a good fit.
- **Correctness**: two servers both write a bank balance and one overwrites the other. Data is now wrong. A Redis lock alone is not enough, because pauses, clock jumps and Redis failover (a replica that never received the lock key being promoted) can all produce two holders.

For correctness, the resource must check a fencing token. With Redis you can produce one by running `INCR` on a counter key in the same script that takes the lock, so each grant gets the next number. The database then only accepts a write if the token is higher than the last one it stored.

### Redlock in one paragraph

**Redlock** is a scheme from the Redis docs that takes the lock on a majority (3 of 5) of independent Redis servers within the TTL, so losing one server does not lose the lock. Martin Kleppmann argued in 2016 that it still depends on timing assumptions and gives no fencing token, so it is not safe for correctness; Redis's creator replied that the timing model is realistic. The practical takeaway: if correctness depends on the lock, use fencing with a consensus system (ZooKeeper, etcd) or the database's own locking.

### When you will meet this

- Cron jobs or schedulers running on several instances that must fire once.
- Stopping a "cache stampede", where many requests try to rebuild the same expired cache entry at once.
- Limiting how many workers call a fragile external API (a lock that allows N holders, called a **semaphore**).
- Code review red flags: `SETNX` then `EXPIRE`, a lock with no TTL, release by plain `DEL`, a constant token like the hostname, or a lock "protecting" money with no version or fencing check in the database.
- Often the best answer is no lock at all: an idempotent operation (safe to run twice), a unique constraint, or an `UPDATE ... WHERE version = ?` check.

## Core idea

### Why locks are needed and why they are hard

Inside one process, a mutex works because the operating system guarantees it. Across machines there is no shared memory and no shared clock, and any machine can pause or die. A **lock service** (here Redis) has to answer "who holds the lock?" while dealing with:

- **Crashes**: the holder dies without releasing. Solution: a **lease**, meaning a lock with an automatic expiry (TTL).
- **Pauses**: the holder is alive but stalled (a long garbage-collection pause, a VM freeze, page faults, a slow network) past its lease. Another process takes the lock, the first wakes up and still thinks it holds it. Two holders now.
- **Lock service failure**: if Redis fails over to a replica that never received the lock key (replication is asynchronous, see [[redis-replication-sentinel]]), a second client can acquire it.

Two purposes of locking, from Martin Kleppmann's framing:

1. **Efficiency**: the lock avoids doing the same work twice (sending an email twice, recomputing a cache entry). If it fails occasionally, you waste some money or time.
2. **Correctness**: the lock prevents corruption (two writers overwriting each other's state). If it fails, data is wrong.

A single-node Redis lock suits efficiency. Correctness needs fencing or a stronger system.

### The basic recipe (single Redis instance)

**Acquire**: one atomic command.

```
SET lock:invoice:42 <random-token> NX PX 30000
```

- `NX`: set only if the key does not exist (so only one client succeeds).
- `PX 30000`: expire after 30,000 ms, so a crashed holder cannot block forever.
- The **token** is a unique random value (UUID) identifying this holder.

The old two-step `SETNX` then `EXPIRE` is wrong: a crash between the two leaves a lock that never expires. Always use the single `SET` with `NX` and `PX` (or `EX`).

**Release**: only if you still own it. A plain `DEL` is dangerous: if your lease expired and another client took the lock, your `DEL` would delete their lock. So check the token and delete atomically with a Lua script (see [[redis-transactions-lua]]):

```lua
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
```

The check and delete must be one atomic step, which is exactly what a script gives you, since Redis runs commands one at a time.

### Lifecycle of a lock

```mermaid
stateDiagram-v2
  [*] --> Free
  Free --> Held: "SET NX PX succeeds"
  Held --> Held: "renew (PEXPIRE if token matches)"
  Held --> Free: "release (token matches)"
  Held --> Free: "TTL expires"
  Held --> Free: "holder crash, TTL expires"
```

### Choosing the TTL and renewing

- TTL too short: the lease expires while work is still running (two holders).
- TTL too long: a crashed holder blocks everyone for that long.
- **Renewal / watchdog**: a background thread extends the TTL (`PEXPIRE` guarded by a token check in Lua) every TTL/3 while work continues. Redisson (Java) calls this the **watchdog** (default lock lease 30 s, renewed every 10 s). If the process is paused, renewal stops and the lock expires, which is the correct behavior but does not protect the paused client from waking up and acting.

### Lock variants

Locks come in several kinds; Redis can implement all of them, usually through a client library.

| Variant | What it means | Redis implementation | When to use |
| --- | --- | --- | --- |
| **Simple mutex** | One holder, non reentrant | `SET NX PX` + Lua release | Cron job runs once, cache refresh |
| **Reentrant lock** | Same owner can lock again without deadlock | Hash `lock:key` with owner id and hold count `HINCRBY`, TTL | Recursive code paths (Redisson `RLock`) |
| **Read-write lock** | Many readers or one writer | Hash/set of reader ids plus a writer field | Read-mostly shared resources |
| **Semaphore / counting lock** | Up to N holders | Sorted set of holder tokens scored by expiry; or counter | Limit concurrency (max 5 workers on an API) |
| **Fair (queued) lock** | FIFO order for waiters | List or sorted set of waiters; `BLPOP` or pub/sub wake | Avoid starvation |
| **Lease with watchdog** | Auto-extending lock | Background renewal | Variable-length work |
| **Multi-node quorum (Redlock)** | Majority of independent nodes | See below | Stronger availability than single node |
| **Try-lock vs blocking lock** | Return immediately vs wait with timeout | Loop with backoff or pub/sub notification | Choose by use case |

A **spin lock** polls `SET NX` in a loop with backoff and jitter; a **blocking** version subscribes to a release channel (Redisson does this via pub/sub) to avoid polling.

Semaphore sketch using a sorted set (score = expiry timestamp): remove expired entries with `ZREMRANGEBYSCORE`, count with `ZCARD`, add yourself with `ZADD` if the count is under N, all in one Lua script.

### Redlock: the multi-node algorithm

The Redis docs describe **Redlock**, a lock across N independent Redis masters (N = 5 typically, no replication between them):

1. Record start time.
2. Try `SET resource token NX PX ttl` on all N nodes sequentially, with a small per-node timeout.
3. The lock is acquired if a **majority** (N/2 + 1) succeeded and the elapsed time is less than the TTL. The **validity time** is the TTL minus elapsed time minus a clock drift allowance.
4. If it failed, release on all nodes (token-checked) and retry after a random delay.

```mermaid
flowchart TD
  C["Client"] --> A["Redis A"]
  C --> B["Redis B"]
  C --> D["Redis C"]
  C --> E["Redis D"]
  C --> F["Redis E"]
  A --> Q{"Majority 3 of 5<br/>within TTL?"}
  B --> Q
  D --> Q
  E --> Q
  F --> Q
  Q -->|yes| OK["Lock held for validity time"]
  Q -->|no| FAIL["Unlock all, retry later"]
```

### The Redlock critique

In 2016 Martin Kleppmann published "How to do distributed locking", arguing Redlock is neither fish nor fowl: too heavy for efficiency locks (a single node suffices) and not safe enough for correctness locks. His points:

1. **Process pauses**: a client can acquire the lock, stall (GC pause), the lease expires, a second client acquires it, and the first resumes and writes to the resource believing it still holds the lock. No lock service can prevent this; only the resource can, by rejecting stale holders with **fencing tokens**.
2. **Timing assumptions**: Redlock assumes bounded network delay, bounded process pauses and bounded clock drift. Clock jumps (NTP step, a manual change) can expire a lock early on a node. Safe algorithms should not depend on timing for safety, only for liveness.
3. **No fencing token**: Redlock gives no monotonically increasing number per acquisition.

Salvatore Sanfilippo (antirez, Redis creator) replied in "Is Redlock safe?", arguing the system model is acceptable in practice: clients can check the validity time after finishing the work, unbounded pauses between check and use are an issue for any lock, and loosely synchronized clocks are fine. The honest summary: the disagreement is about the system model. If you need strict safety under arbitrary pauses, use fencing with a consensus-backed lock (ZooKeeper, etcd) or your database's concurrency control; if you need "mostly one runner", a single Redis node lock is simpler and Redlock adds modest benefit. Also note: Redlock needs 5 independent masters, which many deployments (a managed single primary with replica) do not have.

### Fencing tokens

A **fencing token** is a number that increases with every lock grant. The client includes it with every request to the protected resource, and the resource remembers the highest token seen and rejects lower ones.

```mermaid
sequenceDiagram
  participant C1 as Client 1
  participant C2 as Client 2
  participant L as Lock service
  participant S as Storage
  C1->>L: acquire
  L-->>C1: token 33
  Note over C1: long GC pause
  C2->>L: acquire after expiry
  L-->>C2: token 34
  C2->>S: write with token 34
  S-->>C2: ok
  C1->>S: write with token 33
  S-->>C1: rejected, 33 less than 34
```

With Redis, you can produce a token by `INCR lock:key:fence` in the same Lua script that acquires the lock. The big catch: the storage system must check the token (a database column `last_fence` updated with `WHERE last_fence < :token`, an object store with conditional writes). If the resource cannot check, a lock of any kind cannot make the section safe.

### Alternatives to a Redis lock

| Option | How it provides exclusion | Pros | Cons |
| --- | --- | --- | --- |
| **Redis single node lock** | Lease with TTL | Fast, simple | Not safe under pause or failover |
| **Redlock** | Quorum of 5 Redis nodes | Survives a node loss | Timing assumptions, contested safety, cost |
| **ZooKeeper** | Ephemeral sequential znodes with sessions; zxid or sequence acts as a token | Consensus (ZAB), watches | Operate a ZooKeeper ensemble; session timeouts still pause-sensitive |
| **etcd** | Lease plus revision-based lock (`concurrency.Mutex`); revision acts as a fencing token | Raft consensus, linearizable | Ops cost, latency |
| **Consul sessions** | Session-bound KV lock | Integrated with service discovery | Weaker guarantees if misconfigured |
| **Database row lock** | `SELECT ... FOR UPDATE`, `SKIP LOCKED` | Same transaction as your data; no extra system | Holds a connection |
| **PostgreSQL advisory lock** | `pg_advisory_lock(key)` (session) / `pg_advisory_xact_lock` | Auto released when session or transaction ends | Tied to a single database |
| **Optimistic concurrency** | Version column, `UPDATE ... WHERE version = ?` | No lock at all; scales | Retries on conflict |
| **Idempotency + queue** | Single consumer per partition or idempotent operations | Avoids locks by design | Design effort, see [[system-design/idempotency-exactly-once]] |

The best lock is often no lock: make the operation idempotent, partition work so one worker owns each key (a queue with per-key ordering), or use optimistic concurrency in the database. See [[backend/distributed-systems-cap]] and [[system-design/consensus-raft]] for why consensus-backed systems offer stronger guarantees.

### Redis Cluster and failover specifics

In Redis Cluster ([[redis-cluster]]) a lock key lives on one shard; if that primary fails and a replica is promoted without the lock key (asynchronous replication), another client can acquire the same lock. `WAIT 1 100` after acquiring reduces but does not eliminate the window. This is precisely the scenario Redlock tries to address with independent masters.

## Example

### 1. Safe acquire and release (Python, redis-py)

```python
import time, uuid
import redis

r = redis.Redis.from_url("redis://localhost:6379/0", decode_responses=True)

RELEASE = r.register_script("""
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
""")
EXTEND = r.register_script("""
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('PEXPIRE', KEYS[1], ARGV[2])
end
return 0
""")

class RedisLock:
    def __init__(self, name, ttl_ms=30000):
        self.key, self.ttl, self.token = f"lock:{name}", ttl_ms, str(uuid.uuid4())

    def acquire(self, wait_s=5.0):
        deadline = time.monotonic() + wait_s
        while time.monotonic() < deadline:
            if r.set(self.key, self.token, nx=True, px=self.ttl):
                return True
            time.sleep(0.05 + 0.05 * (hash(self.token) % 3))  # small backoff
        return False

    def extend(self):
        return bool(EXTEND(keys=[self.key], args=[self.token, self.ttl]))

    def release(self):
        return bool(RELEASE(keys=[self.key], args=[self.token]))

lock = RedisLock("nightly-report")
if lock.acquire():
    try:
        pass  # do work; call lock.extend() periodically for long jobs
    finally:
        lock.release()
```

Expected: two processes running this at once, only one enters; if the first crashes, the second enters within 30 s. Note `time.monotonic()` for local deadlines, not wall clock.

### 2. Lock with a fencing token (Lua)

```lua
-- KEYS[1] = lock key, KEYS[2] = fence counter
-- ARGV[1] = token, ARGV[2] = ttl in ms
if redis.call("SET", KEYS[1], ARGV[1], "NX", "PX", ARGV[2]) then
  return redis.call("INCR", KEYS[2])   -- fence number, returned on success
end
return 0                               -- not acquired
```

```sql
-- The protected resource enforces the fence
UPDATE accounts
SET balance = :new_balance, last_fence = :fence
WHERE id = :id AND last_fence < :fence;
-- 0 rows affected means a newer holder already wrote: abort
```

### 3. A lock via Redisson (Java) and a worked failure

```java
RLock lock = redisson.getLock("order:42");
// wait up to 5 s to get it; an explicit 30 s lease disables the watchdog (omit it to auto-renew)
if (lock.tryLock(5, 30, TimeUnit.SECONDS)) {
    try { process(); } finally { if (lock.isHeldByCurrentThread()) lock.unlock(); }
}
```

Worked failure (illustrative numbers): TTL 10 s. Client A acquires at t=0, pauses for 12 s due to a VM migration. At t=10 the key expires, client B acquires and writes at t=11. At t=12 client A resumes and writes. Without fencing, A's stale write wins. With fencing tokens (A=33, B=34) the database rejects A.

## Pitfalls

- Using `SETNX` followed by `EXPIRE`, or `SET` without `NX`, or no TTL: lost lock or permanent deadlock.
- Releasing with plain `DEL`, deleting somebody else's lock after your lease expired.
- Using a constant token (such as the hostname or "1") instead of a unique random token per acquisition.
- Assuming the TTL is long enough; no work can be guaranteed to finish within it. Renew, or design for lock loss (idempotent operations).
- Using a Redis lock for correctness without a fencing check on the protected resource.
- Locking across a Redis failover or replica read: replicas may not have the key yet (asynchronous replication).
- Building Redlock yourself; use a maintained client (Redisson for Java, redsync for Go, node-redlock for Node) and read the critique first.
- Holding the lock across slow network calls, which blows the TTL and increases contention; keep critical sections short.

> **Note:** If a lock failure would corrupt data, treat the lock as a performance optimization and put the real safety in the data store: unique constraints, conditional writes, version checks or fencing tokens.

## Revision questions

<details>
<summary>How do you implement a basic distributed lock in Redis, and why is each part there?</summary>

Acquire with `SET key token NX PX ttl`: `NX` gives mutual exclusion, `PX` ensures a crashed holder's lock eventually expires, the random token identifies the owner. Release with a Lua script that deletes only if the stored value equals the token, so you never delete another client's lock after your lease expired.

</details>

<details>
<summary>Why is `SETNX` then `EXPIRE` wrong?</summary>

They are two commands; if the client crashes between them, the key has no expiry and the lock is held forever. `SET key value NX PX ttl` is atomic and sets the expiry in the same step.

</details>

<details>
<summary>What is a fencing token and why can't a lock service alone make a critical section safe?</summary>

A fencing token is a monotonically increasing number issued with each lock grant; the protected resource rejects requests carrying a lower number than one it has seen. A paused client can wake up after its lease expired and act as if it still held the lock; only the resource, by checking the token, can reject that stale write.

</details>

<details>
<summary>Summarize the Redlock debate between Kleppmann and Sanfilippo.</summary>

Redlock acquires a majority of 5 independent Redis nodes within the TTL. Kleppmann argued it depends on timing assumptions (bounded pauses, delays and clock drift) and provides no fencing token, so it is unsafe for correctness and unnecessary for efficiency. Sanfilippo argued the timing model is realistic and clients can verify validity time. Practical conclusion: use fencing or consensus systems when correctness depends on the lock.

</details>

<details>
<summary>When would you choose ZooKeeper, etcd, a database lock or no lock instead of Redis?</summary>

ZooKeeper or etcd when you need a consensus-backed, linearizable lock with sequence numbers usable as fencing tokens (leader election, config coordination). A database row or advisory lock when the protected data is already in that database. No lock when the work can be made idempotent, partitioned per key through a queue, or guarded by optimistic version checks.

</details>

<details>
<summary>How would you build a lock that allows at most N concurrent holders?</summary>

A semaphore: keep a sorted set of holder tokens scored by expiry time. A Lua script removes expired members, checks `ZCARD` is below N, and `ZADD`s the new token atomically. Release removes the token with `ZREM`. TTL scoring handles crashed holders.

</details>

## Related

- [[redis-transactions-lua]] for the atomic scripts used to release and renew locks
- [[redis-replication-sentinel]] for the failover window that threatens single-node locks
- [[cache-invalidation-stampede]] for lock-based stampede protection
- [[system-design/idempotency-exactly-once]] for avoiding locks with idempotent operations
- [[system-design/consensus-raft]] for how etcd-style consensus gives stronger guarantees
- [[backend/distributed-systems-cap]] for the consistency trade-offs behind lock safety
- [[backend/transactions-isolation]] for database-level locking and optimistic concurrency
- [[redis-use-cases]] for other coordination patterns built on Redis
