---
title: "Cache invalidation, stampedes, penetration and avalanche"
summary: "Keeping caches correct and surviving their failure modes: every invalidation strategy, CDC-driven deletes, and the stampede, penetration, avalanche, breakdown and hot-key problems with their fixes (locks, XFetch, Bloom filters, TTL jitter)."
parent: caching-patterns
order: 10
level: advanced
tags: [redis, caching, reliability, performance]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/use/patterns/
  - https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/
  - https://www.vldb.org/pvldb/vol8/p886-vattani.pdf
  - https://debezium.io/documentation/reference/stable/
  - https://aws.amazon.com/builders-library/caching-challenges-and-strategies/
  - https://redis.io/docs/latest/develop/reference/client-side-caching/
---

## TL;DR

A cache is a second copy of your data, so it can be wrong (**invalidation**) and it can fail in four classic ways under load: **stampede** (one hot key expires and everyone hits the database), **penetration** (requests for keys that never exist bypass the cache), **avalanche** (many keys expire or the cache dies at once) and **hot keys** (one key overloads one cache node). Each has a standard fix: single-flight locks or probabilistic early recompute, Bloom filters and negative caching, TTL jitter plus redundancy, and key replication or local caching.

## Explained simply

### The problem, before any jargon

A cache such as Redis keeps a fast copy of data that really lives somewhere slower, usually a database. Most of the time that is a pure win: thousands of reads per second are answered from memory and the database barely notices. But a copy brings two kinds of trouble.

First, the copy can be **wrong**. Someone changes a price in the database, and the cache keeps serving the old price. Getting rid of stale copies is called **invalidation**, and it is famously hard because the database and the cache are two separate systems with no shared transaction.

Second, the cache can stop protecting the database at the worst possible moment. Your database may be sized for 50 queries a second because the cache normally absorbs the other 5,000. If the cache suddenly stops absorbing them, even for half a second, the database is flooded, slows down, and the outage spreads. This page names the four classic ways that happens and the standard fix for each.

### The picture to keep in your head

Picture a busy bakery.

- The display shelf by the till is the **cache**. The kitchen at the back is the **database**: it has the truth but is slow and has limited staff.
- Each tray on the shelf has a "best before" label. That is the **TTL** (time to live): how many seconds a cached value is kept before Redis deletes it on its own. When the label runs out, the tray is gone and the next customer is a **miss**: someone has to ask the kitchen.
- When the recipe changes, someone must pull the old tray off the shelf. That is **invalidation**. The simplest version is "change the recipe, then throw away the tray" (update the database, then `DEL` the key).

Now the four ways the bakery gets overwhelmed:

- **Stampede**: the croissant tray empties, and all 200 customers in the queue walk into the kitchen at once to ask for croissants. One popular key expires and every concurrent request misses together. (Also called a *thundering herd* or *dog-piling*.)
- **Penetration**: customers keep asking for a cake the bakery has never made. The shelf can never stock it, so every request goes to the kitchen. In software: requests for IDs that do not exist, often from a bug, a scanner or an attacker.
- **Avalanche**: every tray was baked at 6 am with the same 12-hour label, so at 6 pm the whole shelf spoils at once. Or the shelf collapses (the cache restarts empty). Either way, everything goes to the kitchen.
- **Hot key**: one item is so popular that the single counter selling it is swamped, even though the other counters are idle. In Redis a key lives on one server, so adding servers does not help.

### Step by step: a stampede, then the fix

Suppose the product page for a flash sale reads the key `product:42`. It gets **500 requests per second**, and rebuilding the value from the database takes **200 ms**.

1. **Normal state.** All 500 requests per second hit the cache. The database sees nothing for this key.
2. **The TTL ends at 12:00:00.** Redis deletes the key.
3. **Without protection.** The first request misses and starts a 200 ms database query. While it runs, the key is still empty, so every request that arrives in those 200 ms also misses and starts its *own* identical query: 500 × 0.2 = **100 duplicate queries** for one value. If the database slows down under that load, the window gets longer and even more requests pile in.
4. **With a lock.** The first request that misses runs `SET lock:product:42 <token> NX PX 5000`. `NX` means "only set it if it does not exist", so exactly one request wins. `PX 5000` makes the lock expire after 5 seconds in case the winner crashes.
5. **The winner** queries the database once and writes the new value back to the cache.
6. **The losers** either wait briefly and read the cache again, or, better, are served the slightly old value that was kept for exactly this purpose. Result: **1 database query instead of 100**, and nobody waits.

That "serve the old value while one worker refreshes it" idea is **stale-while-revalidate**. It needs two expiry times: a **soft TTL** stored inside the value ("after this, it should be refreshed") and a longer **hard TTL** on the Redis key ("after this, it is really gone").

### The other fixes in plain words

- **Early refresh (XFetch).** Instead of everyone waiting for the label to run out, each request rolls a die that makes refreshing slightly more likely as expiry approaches, and more likely still if the value is slow to rebuild. In practice one request refreshes a little before expiry, with no lock at all.
- **Negative caching** for penetration: remember "this ID does not exist" for 30 to 60 seconds, so repeats stop at the cache.
- **Bloom filter** for penetration: a compact set of every valid ID that can answer "definitely not here" or "probably here", and never wrongly says "not here" for an ID you added. Requests for "definitely not" IDs get a 404 without touching the cache or the database. Redis 8 includes these commands (`BF.ADD`, `BF.EXISTS`).
- **TTL jitter** for avalanche: add a random extra to each TTL. If 10,000 keys are loaded together with a base TTL of 3,600 seconds plus a random 0 to 20% extra, their expiries spread across 720 seconds, about 14 a second instead of 10,000 in the same instant. Add replicas, persistence and warm-up so a restart does not start cold.
- **Hot keys**: keep a tiny in-process copy for 1 to 5 seconds, or store several copies of the key and read a random one.

### Keeping the copy correct

Deleting the key after writing the database is the usual default, with a TTL as a safety net in case a delete is ever missed. Bigger systems use **change data capture (CDC)**: a tool such as Debezium reads the database's own change log and emits an event for every changed row, and a consumer deletes the matching cache keys. That covers every writer, including batch jobs that forgot about the cache. **Versioned keys** (`product:42:v17`) avoid races by giving each new value a new name.

### How to spot it

- Database load spikes at regular intervals, matching your TTLs: likely an avalanche from equal TTLs.
- A spike of identical slow queries right after one popular key expires: a stampede.
- A high miss rate on IDs that return 404: penetration.
- One Redis node at 100% CPU while others idle: a hot key.
- Users see old data after an update until some minutes pass: an invalidation gap, bounded by your TTL.

## Core idea

This topic assumes you know the basic read and write patterns from [[caching-patterns]] and the eviction mechanics from [[redis-memory-eviction]]. Here we focus on two questions: how does a cached value become correct again, and what happens when the cache stops absorbing load.

### Part 1: invalidation strategies

**Invalidation** means removing or replacing a cached value because the source of truth changed. The core difficulty: the database and the cache are two systems with no shared transaction, so there is always a window where they disagree. You choose how big that window is and what it costs.

#### 1. TTL only (expiry-based)

Every entry gets a **TTL** (time to live) and nobody invalidates explicitly. Staleness is bounded by the TTL. Use when slight staleness is fine (exchange rates, trending lists, public profile pages). It is also the safety net under every other strategy: always set a TTL even if you also invalidate by event, because events get lost.

#### 2. Delete on write (cache-aside invalidation)

The writer updates the database, then runs `DEL key`. The next reader misses and reloads. Prefer delete over set: if two writers race, a "set" can leave the older value in the cache, while a "delete" at worst causes an extra miss.

There is still a classic race with concurrent readers:

```mermaid
sequenceDiagram
  participant R as Reader
  participant W as Writer
  participant C as Cache
  participant D as DB
  R->>C: GET k (miss)
  R->>D: read k = old
  W->>D: write k = new
  W->>C: DEL k
  R->>C: SET k = old
  Note over C: Stale value stays until TTL
```

It needs a reader to be slow (read the DB before the write, set the cache after the delete), which is rare but real. Mitigations: a short TTL, **delayed double delete** (delete again after a second or so), or versioned writes (below).

#### 3. Write-through and update on write

The writer updates the cache with the new value as part of the write. This avoids the miss after a write but increases the race risk (two writers can finish in a different order in the cache than in the database). Safe only when writes to a key are serialized, or when you attach a version and refuse to overwrite a newer one (a compare-and-set in a Lua script, see [[redis-transactions-lua]]).

#### 4. Versioned keys (never invalidate, just change the name)

Put a **version** or **generation number** in the key: `product:42:v17`. A write bumps the version (stored in the database or a small Redis counter), so readers naturally look up a new key and the old entry just expires. This removes the race above because old and new values never share a key. The cost: one extra lookup for the current version, and orphaned entries wasting memory until TTL.

A variant is **namespace invalidation**: keys are `catalog:{ns}:product:42` where `ns` is a counter; incrementing `ns` invalidates the whole group in O(1).

#### 5. Tag or group invalidation

Entries are registered under tags (a Redis Set per tag: `SADD tag:category:7 product:1 product:2`). Invalidating a tag deletes all members. Good for "everything that shows category 7", but the tag sets themselves need cleanup and can be large.

#### 6. Event-driven invalidation

The writer publishes an event ("product 42 changed") to a queue, a stream ([[redis-streams]]) or pub/sub ([[redis-pubsub]]); consumers delete the key. Decouples services, but the event can be lost or delayed, and Pub/Sub is fire-and-forget, so use a durable stream or queue if you need reliability.

#### 7. CDC-driven invalidation

**Change data capture (CDC)** reads the database's own change log (PostgreSQL WAL, MySQL binlog) and turns each row change into an event. Tools such as **Debezium** publish these events to Kafka; a consumer maps "row changed" to the cache keys that depend on it and deletes them.

```mermaid
flowchart LR
  APP["App writes"] --> DB[("Database")]
  DB -->|"WAL or binlog"| CDC["Debezium"]
  CDC --> K["Kafka topic"]
  K --> INV["Invalidator consumer"]
  INV -->|"DEL keys"| R[("Redis")]
```

Why it is attractive: the application code that writes to the database does not need to remember to invalidate; every writer (including batch jobs, migrations and other services) is covered, because the database log is the single source of changes. Costs: extra infrastructure, a lag of milliseconds to seconds, and the mapping from rows to cache keys must be maintained. This is the most robust strategy for large systems with many writers.

#### 8. Client-side caching and server-assisted invalidation

Redis 6+ supports **client-side caching** with the `CLIENT TRACKING` command: the server remembers which keys a client read and sends it an **invalidation message** when they change, so the client can keep its own in-process copy safely. It cuts network round trips for hot keys but costs server memory for the tracking table. See the Redis client-side caching reference.

#### 9. Stale-while-revalidate

Serve the expired value immediately and refresh it in the background. Users never wait, and staleness is bounded by how fast the refresh completes. It borrows its name from the HTTP `Cache-Control: stale-while-revalidate` directive.

### Choosing an invalidation strategy

| Strategy | Staleness window | Complexity | Handles unknown writers? | Best for |
| --- | --- | --- | --- | --- |
| TTL only | Up to the TTL | Very low | Yes | Tolerant data |
| Delete on write | Tiny, with a rare race | Low | No (writers must cooperate) | Typical web apps |
| Update on write | Tiny, higher race risk | Medium | No | Few writers per key |
| Versioned keys | None for readers of the new version | Medium | No | Immutable-ish objects, config |
| Tag invalidation | Tiny | Medium | No | Grouped content |
| Event-driven | Event latency | Medium | No | Several services |
| CDC-driven | Log lag | High | Yes | Many writers, large systems |
| Client tracking | Message latency | Medium | Yes (server tracks) | Hot read-mostly keys |

### Part 2: the four failure modes

People often mix these up. A quick separation:

| Problem | What happens | Typical trigger | Main defence |
| --- | --- | --- | --- |
| **Stampede** (also cache breakdown) | One hot key expires, many concurrent misses hit the DB | Popular key TTL ends | Lock, single-flight, early recompute |
| **Penetration** | Requests for data that does not exist always miss | Bugs, scanners, attackers | Negative cache, Bloom filter, validation |
| **Avalanche** | Many keys expire together, or the cache is down | Bulk warm-up with equal TTL, restart | TTL jitter, redundancy, load shedding |
| **Hot key** | One key gets so much traffic one node saturates | Viral content, a flash sale | Local cache, replicate the key |

Some Chinese-language engineering literature uses "breakdown" for the single hot-key expiry case and "stampede" or "avalanche" for the many-keys case; English sources use "stampede", "thundering herd" and "dog-piling" for the single-key case. The mechanisms and defences below are what matter.

#### Stampede defence 1: mutex lock (single flight)

The first request that misses takes a short lock; others either wait and re-read the cache, or serve a stale copy. In Redis the lock is `SET lock:key token NX PX 5000`. **Single flight** is the same idea inside one process (only one in-flight load per key, others await the same promise); combine it with the distributed lock so only one process cluster-wide recomputes. Lock-safety details (tokens, safe release) are in [[distributed-locks]].

#### Stampede defence 2: stale-while-revalidate with a soft TTL

Store the value with two expiries: a **soft TTL** (logical, kept inside the value) and a **hard TTL** (the real Redis TTL, longer). After the soft TTL, the first reader gets the stale value and triggers one background refresh; everyone else keeps getting the stale value. Nobody waits.

#### Stampede defence 3: probabilistic early recompute (XFetch)

The paper "Optimal Probabilistic Cache Stampede Prevention" (Vattani, Chierichetti, Lowenstein, VLDB 2015) proposes **XFetch**: each reader independently decides to refresh a bit before the expiry, with probability growing as expiry nears. The rule: recompute early if

`now - delta * beta * ln(rand()) >= expiry`

where `delta` is how long the last recomputation took, `beta` (default 1.0) tunes eagerness and `rand()` is uniform in (0, 1]. Since `ln(rand())` is negative, the left side is `now` plus a random positive amount scaled by `delta`; expensive computations (large `delta`) start refreshing earlier. No locks, no coordination, and in expectation one request refreshes shortly before expiry.

#### Stampede defence 4: background refresh or warming

A scheduled job recomputes the top N hot keys before expiry (**refresh-ahead**). Simple and deterministic for known hot keys (home page, leaderboards); useless for long-tail keys.

#### Penetration defences

**Cache penetration** happens when the requested key does not exist in the database either, so the cache can never be filled by a normal miss and every request goes to the database. A few such requests are harmless; a scanner enumerating random IDs is a denial of service.

1. **Input validation**: reject IDs of the wrong shape or range before touching any store.
2. **Negative caching**: cache "not found" with a short TTL (30 to 60 s), as a sentinel value like `__NULL__`. Cheap, but random IDs fill memory with junk entries.
3. **Bloom filter**: keep a **Bloom filter** (a compact probabilistic set: "definitely not present" or "probably present", never a false negative for added items) of all valid IDs. If the filter says "definitely not", return 404 without touching cache or database. False positives just fall through to the normal path. Redis 8 includes Bloom filter commands (`BF.ADD`, `BF.EXISTS`, `BF.RESERVE`) in the core distribution; earlier you needed the RedisBloom module (part of Redis Stack). See [[system-design/probabilistic-data-structures]] for how they work and how to size them.
4. **Rate limiting and auth** on abusive callers; see [[backend/rate-limiting]].

#### Avalanche defences

**Cache avalanche** is a large-scale simultaneous loss of cache effectiveness: either many keys share an expiry (loaded together with the same TTL) or the cache itself restarts empty (a cold cache). The database then receives all traffic at once and may fail, which keeps the cache empty, a feedback loop.

1. **TTL jitter**: `ttl = base + random(0, base * 0.2)` so keys loaded together spread their expiry.
2. **Redundancy**: replicas with failover ([[redis-replication-sentinel]]) or a cluster ([[redis-cluster]]) so one node loss is partial.
3. **Persistence** ([[redis-persistence]]) so a restart reloads data instead of starting cold.
4. **Warm-up** before taking traffic after a deploy.
5. **Load shedding and circuit breakers**: when the database is overloaded, fail fast or serve degraded data instead of queueing; see [[backend/resilience-patterns]].
6. **Multi-level cache**: a small in-process cache in front of Redis absorbs bursts when Redis is slow.

#### Hot key defences

A **hot key** is one key (or slot) receiving disproportionate traffic. Since a key lives on one shard, adding nodes does not help. Options:

1. **Local in-process cache** with a very short TTL (1 to 5 s) in front of Redis, optionally using `CLIENT TRACKING` for invalidation.
2. **Key replication / sharding the key**: store N copies `hot:item:{0..N-1}` and read a random one; write all N.
3. **Read from replicas** (accepting replication lag).
4. **Detect them**: `redis-cli --hotkeys` (needs an LFU `maxmemory-policy`), `MONITOR` for short samples only, or client-side counters. Details in [[redis-in-production]].

### Choosing among the stampede defences

| Technique | Needs lock/coordination | Serves stale? | Extra cost | Best when |
| --- | --- | --- | --- | --- |
| Mutex + wait | Yes | No (waiters block) | Lock round trips | Recompute is quick, strict freshness |
| Mutex + serve stale | Yes | Yes | Two TTLs | Most production systems |
| Soft TTL / SWR | Light (one refresher) | Yes | Complexity | User-facing latency matters |
| XFetch | No | No | Needs recompute time `delta` stored | Many instances, no lock infra |
| Refresh-ahead job | No | No | Background jobs | Known small hot set |

## Example

### 1. Single-flight lock plus stale fallback (Python, redis-py)

```python
import json, random, time, uuid
import redis

r = redis.Redis.from_url("redis://localhost:6379/0", decode_responses=True)

RELEASE = r.register_script("""
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
""")

def get_product(pid, load_from_db, soft_ttl=60, hard_ttl=600):
    key = f"product:{pid}"
    raw = r.get(key)
    now = time.time()
    if raw:
        entry = json.loads(raw)
        if now < entry["soft_expiry"]:
            return entry["value"]           # fresh hit
        # soft-expired: try to be the single refresher
        token = str(uuid.uuid4())
        if r.set(f"lock:{key}", token, nx=True, px=5000):
            try:
                return _store(key, load_from_db(pid), soft_ttl, hard_ttl)
            finally:
                RELEASE(keys=[f"lock:{key}"], args=[token])
        return entry["value"]               # others serve stale
    # cold miss: take the lock or briefly wait for the winner
    token = str(uuid.uuid4())
    if r.set(f"lock:{key}", token, nx=True, px=5000):
        try:
            return _store(key, load_from_db(pid), soft_ttl, hard_ttl)
        finally:
            RELEASE(keys=[f"lock:{key}"], args=[token])
    for _ in range(20):                     # wait up to ~1 s
        time.sleep(0.05)
        raw = r.get(key)
        if raw:
            return json.loads(raw)["value"]
    return load_from_db(pid)                # last resort

def _store(key, value, soft_ttl, hard_ttl):
    jitter = random.uniform(0, 0.2 * soft_ttl)   # avalanche protection
    entry = {"value": value, "soft_expiry": time.time() + soft_ttl + jitter}
    r.set(key, json.dumps(entry), ex=hard_ttl)
    return value
```

Behaviour: 500 concurrent requests for an expired key produce one database call; the rest get the stale value (or wait about a second on a true cold miss).

### 2. XFetch probabilistic early refresh (TypeScript, ioredis)

```ts
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL!);

type Entry<T> = { value: T; delta: number; expiry: number }; // delta in ms

export async function xfetch<T>(
  key: string,
  ttlMs: number,
  recompute: () => Promise<T>,
  beta = 1.0,
): Promise<T> {
  const raw = await redis.get(key);
  if (raw) {
    const e = JSON.parse(raw) as Entry<T>;
    // ln(rand) is negative, so this adds a random positive amount
    const early = Date.now() - e.delta * beta * Math.log(1 - Math.random());
    if (early < e.expiry) return e.value; // keep using the cached value
  }
  const t0 = Date.now();
  const value = await recompute();
  const delta = Date.now() - t0; // how long recompute took
  const entry: Entry<T> = { value, delta, expiry: Date.now() + ttlMs };
  // physical TTL slightly longer than logical expiry
  await redis.set(key, JSON.stringify(entry), "PX", Math.ceil(ttlMs * 1.2));
  return value;
}
```

Reading: if recompute takes 800 ms (`delta`), requests start refreshing with growing probability in roughly the last second before expiry, so on average one request refreshes just before the key would have expired and the others keep serving the old value.

### 3. Bloom filter in front of the cache (redis-cli, Redis 8 or Redis Stack)

```bash
# Reserve: 1% false positive rate, capacity 1,000,000 items
redis-cli BF.RESERVE valid:product_ids 0.01 1000000
# OK

# Load every valid ID (bulk)
redis-cli BF.MADD valid:product_ids 1 2 3 42
# 1) (integer) 1 ...

# Request path: check before cache and DB
redis-cli BF.EXISTS valid:product_ids 42      # (integer) 1  -> continue normally
redis-cli BF.EXISTS valid:product_ids 999999  # (integer) 0  -> definitely absent, return 404
```

Rule: only filter with IDs you add on creation; Bloom filters cannot delete (a Cuckoo filter can). Rebuild periodically if rows are deleted.

## Pitfalls

- Setting the cache after a slow database read can resurrect stale data; use delete-on-write plus a TTL, versioning, or compare-and-set.
- Locks without a TTL deadlock the system when the holder crashes; locks with a TTL shorter than the recompute let two workers run. Use a safe-release token ([[distributed-locks]]).
- Waiters that spin without a timeout turn a stampede into a thread-pool exhaustion; cap the wait and fall back.
- Negative caching with a long TTL makes newly created records invisible; use short TTLs or delete the sentinel on create.
- A Bloom filter that is never rebuilt or updated on insert returns false "definitely absent" for new records only if you forgot to add them; add to the filter before the row becomes visible.
- Equal TTLs on bulk loaded data, a deploy that flushes the cache, or a restart without persistence all cause avalanches; jitter and warm up.
- Treating a hot key as a capacity problem: adding Redis Cluster nodes does not help because one key maps to one slot.
- `MONITOR` and `KEYS` for diagnosis on a production instance hurt performance; sample briefly or use `--hotkeys` and `SCAN`.

> **Note:** Always set a TTL, even with perfect event-driven invalidation. Events get dropped, consumers fall behind, and humans edit rows manually. The TTL turns a permanent inconsistency into a temporary one.

## Revision questions

<details>
<summary>What is a cache stampede and how do you prevent it?</summary>

When a popular key expires, many concurrent requests miss simultaneously and all recompute from the database. Prevent it with a single-flight or Redis lock (`SET NX PX`) so one request recomputes, serving stale data to others (stale-while-revalidate), probabilistic early recompute (XFetch), TTL jitter, or a scheduled refresh-ahead job for known hot keys.

</details>

<details>
<summary>Why is "delete the cache entry after writing the database" preferred over "update the cache entry"?</summary>

With two concurrent writers, the cache updates can land in the opposite order to the database writes, leaving an older value cached. A delete cannot store a wrong value; the worst case is one extra miss. A small race remains where a slow reader refills the old value after the delete, which a TTL, delayed double delete or versioned keys limit.

</details>

<details>
<summary>How does a Bloom filter stop cache penetration, and what are its limits?</summary>

It stores all valid keys in a compact bit array and answers "definitely not present" or "probably present". Requests for IDs the filter rejects are answered without touching cache or database. Limits: false positives (tunable) still reach the database, standard filters cannot delete items, and the filter must be updated before new rows become readable.

</details>

<details>
<summary>What is the difference between a cache stampede and a cache avalanche?</summary>

A stampede is many concurrent requests for the same expired key. An avalanche is many different keys expiring together (same TTL) or the whole cache going down or cold, so overall load on the database spikes. Defences differ: locks and early recompute for stampedes; TTL jitter, replicas, persistence, warm-up and load shedding for avalanches.

</details>

<details>
<summary>Explain XFetch and when you would choose it over a lock.</summary>

XFetch refreshes a value early with probability that rises as expiry nears: recompute if `now - delta * beta * ln(rand()) >= expiry`, where `delta` is the last recompute time. No coordination is needed, and costly recomputations start earlier. Choose it when you cannot or do not want distributed locks, for example many stateless instances and an idempotent, moderately cheap recompute.

</details>

<details>
<summary>How would you use CDC for cache invalidation, and what are the trade-offs?</summary>

Run a CDC tool such as Debezium to stream database log changes into Kafka, and a consumer that maps changed rows to cache keys and deletes them. It covers every writer without app changes and is replayable. Trade-offs: infrastructure to run, seconds of lag, and maintaining the row-to-key mapping.

</details>

## Related

- [[caching-patterns]] for cache-aside, write-through and write-behind in depth
- [[backend/caching]] for the backend overview of caching layers
- [[redis-memory-eviction]] for eviction policies and hot or big keys
- [[distributed-locks]] for safe locking used in stampede prevention
- [[system-design/probabilistic-data-structures]] for Bloom filters, Cuckoo filters and sizing
- [[redis-streams]] for durable event-driven invalidation
- [[backend/resilience-patterns]] for circuit breakers and load shedding
- [[redis-in-production]] for finding hot keys and monitoring hit ratio
