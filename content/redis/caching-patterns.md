---
title: "Caching patterns in depth"
summary: "Every read and write caching strategy compared: cache-aside, read-through, write-through, write-around, write-behind, refresh-ahead, plus TTL design, negative caching, multi-level caches and client-side caching, with Redis code."
parent: null
order: 90
level: intermediate
tags: [redis, caching, patterns, ttl, architecture]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/caching-patterns.html
  - https://redis.io/docs/latest/develop/use/client-side-caching/
  - https://redis.io/docs/latest/commands/set/
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside
  - https://www.rfc-editor.org/rfc/rfc9111
---

## TL;DR

A caching pattern answers two questions: who loads data into the cache (the application or the cache layer), and when writes reach the cache and the database (together, or one later). The main patterns are **cache-aside**, **read-through**, **write-through**, **write-around**, **write-behind** and **refresh-ahead**. Add disciplined TTLs, negative caching and layered caches (in-process, Redis, CDN) and you get big speedups with bounded staleness. This topic goes deeper than [[backend/caching]]; invalidation and failure modes are in [[cache-invalidation-stampede]].

## Explained simply

### The problem, before any jargon

Your shop's product page needs data from the database: name, price, description. The query takes 20 ms, and the same product is viewed thousands of times a minute. Almost every query returns exactly the same answer as the one before it. You are paying the database to repeat itself, and under a traffic spike it slows down for everyone.

A **cache** is a fast store (here Redis, answering in well under a millisecond inside a datacenter) that keeps copies of answers you computed recently. The catch is that a copy can go out of date. So every caching design has to settle two questions:

1. **Who puts data into the cache, and when?** Your application on a miss, the cache itself, or a background job.
2. **When someone changes the data, which gets updated first, the cache or the database, and does the other follow now or later?**

The named "patterns" are just the common answers to those two questions.

### The picture to keep in your head

A restaurant with a shelf of ready-made salads next to the counter.

- The **kitchen** is the database, the **source of truth**: the place that owns the correct data.
- The **shelf** is the cache. Taking a salad from it is a **hit**; finding it empty is a **miss**. The share of requests that are hits is the **hit ratio**.
- The date label on each salad is the **TTL** (time to live): after it, the salad is thrown away automatically, whatever else happens.
- How old a shelf salad may be compared to what the kitchen would make now is **staleness**. That is a product decision ("prices may be 30 seconds old"), not a bug.

The read patterns:

- **Cache-aside**: the waiter checks the shelf; if it is empty, the waiter asks the kitchen and puts a copy on the shelf. Your application code does the loading.
- **Read-through**: the shelf is smart and calls the kitchen itself on a miss. A cache library does the loading, and can make ten waiters asking for the same missing salad share one kitchen order.
- **Refresh-ahead**: staff restock the popular salad just before its label expires, so nobody ever finds it missing.

The write patterns:

- **Write-through**: when the recipe changes, the chef updates the kitchen and the shelf together, and only then says "done".
- **Write-around**: the chef updates the kitchen only and throws away the shelf copy; the next waiter refills it.
- **Write-behind**: the waiter jots changes on a pad, says "done" at once, and passes the pad to the kitchen in batches later. Fast, but if the pad is lost, so are the changes.

### Step by step: cache-aside with delete on write

Key `product:7`, TTL 600 seconds. The database row has price 20.

| Time | Event | Redis `product:7` | Database price |
| --- | --- | --- | --- |
| 0 s | Reader A: `GET product:7` returns nothing (miss) | (none) | 20 |
| 0 s | A queries the database, gets price 20 | (none) | 20 |
| 0 s | A runs `SET product:7 {price:20} EX 600` | price 20 | 20 |
| 5 s | Reader B: `GET` hits, price 20, no database query | price 20 | 20 |
| 60 s | Admin updates the database to price 25 | price 20 | 25 |
| 60 s | Admin's code runs `DEL product:7` | (none) | 25 |
| 61 s | Reader C misses, loads 25, sets it again | price 25 | 25 |

Three details matter here.

1. `SET ... EX 600` stores the value and its TTL in one command. Doing `SET` then `EXPIRE` separately risks a crash in between, leaving a key that never expires.
2. On update the code **deletes** the key rather than writing the new value into it. If two updates race, they can reach the cache in the opposite order from the database and leave the older price cached. Deleting avoids that ordering problem.
3. Deleting still leaves a small gap. If a slow reader loaded price 20 just before the update and writes it to Redis just after the `DEL`, the old price is cached again. The TTL is what guarantees it will not stay wrong for more than 600 seconds. **Always set a TTL**, even when you also invalidate.

### Picking a TTL

- Start from the business: how stale may this be? A price, seconds. A description, minutes or hours. An avatar, a day.
- Add **jitter**: a random extra amount (the example in this topic uses 600 seconds plus 0 to 120) so thousands of keys written together do not all expire in the same second and flood the database.
- **Negative caching**: when a product does not exist, store a marker such as `__NULL__` for 30 to 60 seconds. Otherwise every request for a missing id goes to the database, because "nothing in Redis" looks the same as "not cached yet".

### Layers of cache

Caches stack. An **in-process** cache inside each app server answers in nanoseconds but every server holds its own copy, so keep its TTL short (1 to 10 seconds). **Redis** is shared by all servers and is the usual main layer. A **CDN** or browser cache sits in front of everything for whole HTTP responses. Each layer absorbs traffic before it reaches the next.

### Choosing in one line each

- Most read-heavy data: cache-aside with a TTL and delete on write. Start here.
- You need the cache to be right immediately after a write: add write-through.
- Data written once and rarely read (logs, uploads): write-around.
- Very hot, expensive keys like a home page summary: refresh-ahead.
- Counters and "last seen" times where losing a few seconds of updates is acceptable: write-behind. Never for money.

### How to spot problems

- Users see an old value long after an update: missing invalidation, or a TTL far longer than the business tolerates.
- Database load spikes at regular intervals: many keys sharing the same TTL with no jitter.
- Redis memory full of keys with no expiry: a `SET` without `EX` somewhere.
- One user sees another user's data: the cache key is missing the user or tenant id.
- Repeated database queries for ids that do not exist: no negative caching.

## Core idea

### Vocabulary

- **Source of truth (SoT)**: the system that owns the correct data, usually the database.
- **Hit / miss**, **hit ratio**: see [[backend/caching]].
- **Read path** versus **write path**: caches behave differently on each, and patterns are combinations.
- **Staleness**: how long the cache may differ from the SoT. Your product requirement, not a bug.
- **Consistency window**: the time between a database commit and the cache reflecting it.

### Read patterns

#### 1. Cache-aside (lazy loading)

The application owns the logic: check the cache; on a miss read the database, **then populate the cache**; return.

```mermaid
sequenceDiagram
  participant App
  participant Cache as Redis
  participant DB
  App->>Cache: GET product:7
  Cache-->>App: miss
  App->>DB: SELECT product 7
  DB-->>App: row
  App->>Cache: SET product:7 with TTL
  App-->>App: return row
```

- **Pros**: only requested data is cached; a cache outage degrades to slower but correct database reads; simple and the most common pattern.
- **Cons**: first request after a miss is slow (**cold start**); data can go stale; duplicated loading logic in every caller; concurrent misses cause stampedes (see [[cache-invalidation-stampede]]).
- **Use when**: read-heavy data with tolerable staleness, the default choice.

#### 2. Read-through

The application only talks to the cache layer; the **cache provider itself** loads from the database on a miss (a loader/callback). Examples: Caffeine `LoadingCache`, Guava, Hazelcast MapLoader, AWS DAX in front of DynamoDB, Redis Enterprise and Redis Gears-style integrations, Spring `@Cacheable` (framework-level equivalent).

- **Pros**: no duplicated loader code; the cache can **coalesce** concurrent loads of the same key into one database call (single-flight).
- **Cons**: needs cache software that supports loaders (plain open-source Redis does not load by itself; you wrap it in a library); the cache must know the data model.
- **Use when**: you want a clean abstraction or built-in request coalescing.

In practice, many teams build "read-through" in a repository class wrapping cache-aside. Functionally the same from the caller's view.

#### 3. Refresh-ahead (refresh-behind-read)

The cache **proactively reloads** an entry shortly before it expires, if it has been recently used, so readers never see a miss on hot keys.

- **Pros**: predictable low latency; no miss penalty for hot data.
- **Cons**: wasted loads for entries that will not be read again; harder to implement; a prediction heuristic is needed (for example, if remaining TTL is under 20 percent and the key was just read, trigger a background refresh).
- **Use when**: expensive, hot, predictable keys such as a home-page aggregate. A probabilistic variant (XFetch) is in [[cache-invalidation-stampede]].

### Write patterns

#### 4. Write-through

On every write, the application (or cache layer) writes to the cache **and** the database **synchronously**, as one logical operation. The write is acknowledged after both succeed.

- **Pros**: the cache always has fresh data for keys that were written, so reads hit; simple mental model.
- **Cons**: write latency is the sum of both; you cache data that may never be read (fills with cold items; mitigate with TTL); the two writes are not atomic across systems, so failure between them leaves a mismatch (write the database first, then the cache, and handle errors).
- **Use when**: read-after-write consistency matters and the read ratio is high; often paired with cache-aside for cold reads.

#### 5. Write-around

Writes go **straight to the database**, bypassing the cache; the cache is filled only on later reads (cache-aside). The writer typically also **invalidates** (deletes) the cached key.

- **Pros**: avoids polluting the cache with write-once data (logs, uploads).
- **Cons**: the first read after a write is a miss; without invalidation reads are stale.
- **Use when**: data is written often but read rarely, or reads are unpredictable.

#### 6. Write-behind (write-back)

The write is applied to the cache and acknowledged immediately; the cache layer **asynchronously flushes** to the database later, often **batched** and coalesced (ten updates to a counter become one write).

```mermaid
flowchart LR
  A["App write"] --> C["Cache (Redis)"]
  C -->|"ack immediately"| A
  C --> Q["Queue or stream"]
  Q -->|"batch, async"| DB[(Database)]
```

- **Pros**: very low write latency, absorbs spikes, reduces database write load via batching.
- **Cons**: **data-loss risk**: if the cache node dies before flush, acknowledged writes vanish (mitigate with AOF persistence and a durable queue such as Redis Streams, see [[redis-streams]], [[redis-persistence]]); the database is temporarily stale for other readers; ordering and idempotency of flushes must be handled; harder to debug.
- **Use when**: write-heavy, loss-tolerant or reconstructable data: view counters, "last seen", analytics events, leaderboards.

### Choosing among them

| Pattern | Who loads/writes | Read latency | Write latency | Staleness | Data-loss risk | Complexity | Typical fit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cache-aside | App on read | Miss is slow | Unchanged (DB only) | Until TTL or invalidate | None | Low | Default read-heavy |
| Read-through | Cache layer on read | Miss is slow | Unchanged | Until TTL or invalidate | None | Medium | Libraries with loaders, coalescing |
| Refresh-ahead | Cache in background | Mostly hits | Unchanged | Bounded | None | High | Hot expensive keys |
| Write-through | App writes both, sync | Fast (hot) | Slower (two writes) | Minimal | Low | Medium | Read-after-write |
| Write-around | DB only; fill on read | First read misses | Unchanged | Until TTL or invalidate | None | Low | Write-once, rarely read |
| Write-behind | Cache then async DB | Fast | Very fast | DB lags cache | Yes if cache dies | High | Counters, bursts |

Real systems combine them, for example cache-aside for reads with write-through or write-around+invalidate for writes.

### TTL design

A **TTL** (time to live) is your safety net: even if invalidation fails, staleness is bounded. Choosing it:

- Start from the **business tolerance**: how stale may this be? Price: seconds. Product description: minutes to hours. Avatar image: a day.
- Distinguish **volatility**: immutable data (a versioned asset) can have very long or no TTL, since the key itself is versioned (`product:7:v42`).
- Add **jitter** (random +/- 10-20 percent) so keys written together do not expire together (avalanche; see [[cache-invalidation-stampede]]).
- Use **sliding expiration** (refresh the TTL on read, with `EXPIRE` or `GETEX key EX 60`) for sessions; use **absolute** TTL when freshness matters more than keeping a key alive.
- Pair a **soft TTL** (logical, stored inside the value, triggers background refresh) with a longer **hard TTL** (Redis `EX`, key disappears) to serve stale data while recomputing (stale-while-revalidate).
- Set TTLs in Redis atomically with the write: `SET key value EX 300`, never `SET` then `EXPIRE` (a crash between them leaves an immortal key).

### Negative caching

Cache the fact that something **does not exist** (a 404, an empty result) using a **sentinel value** with a short TTL (say 30-60 seconds), so repeated lookups for missing ids do not hammer the database. Store an explicit marker such as the string `__NULL__` or an empty JSON, because a Redis `GET` returning `nil` is ambiguous with "not cached". Keep the TTL short so a newly created record appears quickly, or delete the negative entry on create. For malicious floods of random missing keys, add a Bloom filter ([[cache-invalidation-stampede]]).

### Multi-level caches

Layer caches so each absorbs a different slice of traffic:

| Level | Latency (order of magnitude) | Scope | Invalidation difficulty |
| --- | --- | --- | --- |
| L1: in-process (Caffeine, `lru_cache`, Go `ristretto`) | tens to hundreds of ns | One process | Hard (every instance must be told) |
| L2: Redis/Valkey | roughly 0.2-1 ms in a datacenter | All app instances | Medium (one place) |
| L3: CDN / HTTP cache | depends on distance | Edge region | Purge APIs, `Cache-Control` |
| Database buffer pool | microseconds | DB | Automatic |

Use short L1 TTLs (1-10 seconds) so staleness stays bounded without cross-instance coordination, or broadcast invalidations over [[redis-pubsub]]. **Client-side caching** (Redis 6+, RESP3 `CLIENT TRACKING`) makes Redis itself notify clients when a key they cached changes, giving L1 caches server-assisted invalidation; many client libraries (Lettuce, redis-py, Jedis in newer releases) support it. See [[redis-basics]] for protocol background.

### HTTP and CDN caching (a third family)

Not Redis, but part of the "types" picture: **browser cache**, **shared proxy cache** and **CDN** are governed by `Cache-Control` (`max-age`, `s-maxage`, `no-store`, `no-cache`, `private`, `public`, `stale-while-revalidate`, `immutable`), `ETag`/`If-None-Match` revalidation and `Vary` (RFC 9111). Rule: version static asset URLs and cache forever; cache API responses briefly or revalidate.

## Example

### 1. Cache-aside with jittered TTL, negative caching and a tolerant fallback

```python
import json, random
import redis

r = redis.Redis(decode_responses=True)
NULL = "__NULL__"

def get_product(pid: int, db) -> dict | None:
    key = f"product:{pid}"
    try:
        cached = r.get(key)
    except redis.RedisError:
        cached = None                      # cache down: fall back to DB, do not fail the request
    if cached == NULL:
        return None                        # negative cache hit
    if cached is not None:
        return json.loads(cached)

    row = db.fetch_product(pid)            # source of truth
    try:
        if row is None:
            r.set(key, NULL, ex=60)        # short TTL for "does not exist"
        else:
            ttl = 600 + random.randint(0, 120)   # base 10 min + jitter
            r.set(key, json.dumps(row), ex=ttl)  # value and TTL set atomically
    except redis.RedisError:
        pass
    return row

def update_product(pid: int, fields: dict, db):
    db.update_product(pid, fields)         # DB first
    r.delete(f"product:{pid}")             # write-around + invalidate; next read repopulates
```

Why delete rather than overwrite the cache on update? Overwriting races with a concurrent reader that loaded the old row before the update and writes it afterwards; deletion plus a TTL shrinks, but does not remove, that race (see [[cache-invalidation-stampede]]).

### 2. Write-through (TypeScript)

```ts
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL!);

export async function saveProfile(userId: string, profile: Profile, db: Db) {
  await db.upsertProfile(userId, profile);                // 1. commit to the source of truth
  await redis.set(`profile:${userId}`, JSON.stringify(profile), "EX", 3600); // 2. refresh cache
}
// If step 2 fails the DB is still right; the stale key is bounded by its old TTL.
```

### 3. Write-behind counter with Redis and a periodic flush

```python
# Hot path: O(1) in memory, no DB write
r.hincrby("views:pending", f"post:{post_id}", 1)

# Flusher (every 5 s): atomically take the batch, then apply it to the DB
batch = r.eval(
    "local d = redis.call('HGETALL', KEYS[1]); redis.call('DEL', KEYS[1]); return d",
    1, "views:pending")
pairs = dict(zip(batch[::2], batch[1::2]))
db.bulk_add_views(pairs)    # UPDATE posts SET views = views + n; must be idempotent or loss-tolerant
```

Expected behaviour: thousands of increments per second become one database statement per flush. If Redis crashes between flushes you lose at most the un-flushed window (and less with AOF `everysec`, see [[redis-persistence]]). A script keeps `HGETALL`+`DEL` atomic ([[redis-transactions-lua]]).

## Pitfalls

- **Treating cache-aside as consistent.** Between a commit and invalidation, readers see old data; a slow reader can even re-insert old data after you deleted it. Always have a TTL.
- **`SET` then `EXPIRE` as two commands.** A crash between them creates keys that never expire. Use `SET key v EX n`.
- **Caching `nil` ambiguously.** Without a sentinel, missing rows are never cached and the database takes the load.
- **Write-behind without a durability story.** Acknowledged writes vanish if the node fails; combine with AOF, a stream/queue and idempotent flushes, or do not use it for money.
- **Updating the cache on write instead of deleting** in multi-writer systems. Two concurrent updates can land in the cache in the opposite order from the database.
- **Caching per-user data under a shared key** (missing user id or tenant in the key) leaks data between users. Include every varying input in the key.
- **Uniform TTLs.** Everything expires at once after a deploy or warm-up. Add jitter.
- **Caching large, low-reuse objects** wastes memory and evicts valuable keys; check hit ratio per key prefix.

> **Note:** There is no universally best pattern. Start with cache-aside plus TTL and delete-on-write; add write-through, refresh-ahead or write-behind only for a measured problem, because each adds failure modes.

## Revision questions

<details>
<summary>Compare cache-aside and read-through. When does the difference matter?</summary>

In cache-aside the application checks the cache and loads and populates it on a miss; in read-through the cache layer performs the load via a configured loader. The visible difference is where the loader code lives and whether the cache can coalesce concurrent loads. Plain Redis supports only cache-aside natively; read-through needs a library or a managed layer such as DAX.

</details>

<details>
<summary>What is the difference between write-through, write-around and write-behind?</summary>

Write-through writes cache and database synchronously, so the cache is fresh but writes are slower. Write-around writes only to the database (usually invalidating the key) and fills the cache on the next read. Write-behind writes the cache and flushes to the database asynchronously, giving the fastest writes but a risk of losing unflushed data.

</details>

<details>
<summary>Why prefer deleting a cache key on update over overwriting it?</summary>

Overwriting can race: a reader that fetched the old row before the update might write it into the cache after your new value, leaving stale data until TTL. Deleting forces the next reader to load the current row. It is not perfectly safe either (a slow reader can still repopulate with old data), which is why TTLs and versioned keys or CDC-based invalidation exist.

</details>

<details>
<summary>How do you choose a TTL and what is negative caching?</summary>

Derive TTL from acceptable staleness and data volatility, add jitter to avoid synchronised expiry, set it atomically with the write, and use a longer hard TTL plus a soft TTL for stale-while-revalidate where useful. Negative caching stores a sentinel for "not found" with a short TTL so repeated lookups of missing items do not reach the database.

</details>

<details>
<summary>Design a two-level cache for a read-heavy product API.</summary>

L1 is an in-process cache (for example Caffeine) with a 1-5 second TTL and a size bound; L2 is Redis with minutes of TTL plus jitter; the database is the source of truth. Reads check L1, then L2, then the database, back-filling each level. Writes delete the Redis key and optionally publish an invalidation message to flush L1 on other instances, or rely on the short L1 TTL. Client-side caching with `CLIENT TRACKING` can automate L1 invalidation.

</details>

## Related

- [[backend/caching]] for the introductory overview this topic extends
- [[cache-invalidation-stampede]] for invalidation, stampedes, penetration and avalanche
- [[redis-memory-eviction]] for how eviction and maxmemory shape a cache
- [[redis-use-cases]] for sessions, counters and rate limiting
- [[redis-streams]] for a durable queue behind write-behind
- [[redis-persistence]] for durability when using Redis as a write buffer
- [[system-design/cdn-and-edge]] for the CDN layer
- [[distributed-locks]] for single-flight loading across processes
