---
title: "Caching"
summary: "Keeping copies of expensive results close to where they are needed: cache layers, cache-aside vs write-through, TTLs, eviction, invalidation, stampedes and using Redis as a shared cache."
parent: null
order: 40
level: intermediate
tags: [backend]
updated: 2026-12-06
sources:
  - https://redis.io/docs/latest/develop/use/client-side-caching/
  - https://redis.io/docs/latest/commands/set/
  - https://redis.io/docs/latest/develop/reference/eviction/
  - https://redis-py.readthedocs.io/en/stable/
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching
  - https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/caching-patterns.html
---

## TL;DR

A **cache** is a fast, temporary copy of data that is slow or expensive to produce. You check the cache first, and only go to the database (or API, or computation) on a miss. Caching can cut latency and load dramatically, but every cache can serve **stale** data, so you must decide how data gets in (cache-aside, write-through), how long it stays (TTL, eviction) and how it gets removed when the source changes (invalidation).

## Core idea

### Why caching works

Two facts make caching worthwhile:

1. **Speed gaps are huge.** Reading from local memory takes around 100 nanoseconds; a round trip to Redis on the same network is typically well under a millisecond; a database query that joins tables and hits disk can take tens of milliseconds; a call to a third-party API can take hundreds.
2. **Access is skewed.** A small fraction of keys (the home page, popular products, the current user's profile) gets most of the reads. This is often called the **hot set**.

Key vocabulary:

- **Hit**: the data was in the cache. **Miss**: it was not, so you fetched from the **source of truth** (the system that owns the real data, usually your database).
- **Hit ratio**: hits divided by total lookups. A cache with a 20% hit ratio is mostly overhead.
- **Stale data**: a cached value that no longer matches the source.
- **TTL (time to live)**: how long an entry may stay before it expires automatically.
- **Eviction**: removing entries when the cache is full, according to a **policy** such as **LRU** (least recently used) or **LFU** (least frequently used).

### Where caches live

A single request can pass through many caches. Each layer is closer to the user and cheaper to hit, but harder to invalidate.

```mermaid
flowchart LR
  U[Browser cache] --> C["CDN edge cache"]
  C --> R["Reverse proxy cache"]
  R --> A["App: in-process cache"]
  A --> D["Distributed cache: Redis"]
  D --> DB[(Database)]
  DB --> Q["DB buffer pool"]
```

| Layer | Example | Shared between servers? | Typical use |
| --- | --- | --- | --- |
| Browser | HTTP `Cache-Control` | No (one user) | Static assets, API responses for one user |
| CDN | Cloudflare, CloudFront, Fastly | Yes, per region | Images, JS, public pages |
| In-process | Python `functools.lru_cache`, Go map, Caffeine (Java) | No, per process | Config, tiny hot lookups |
| Distributed | Redis, Valkey, Memcached | Yes | Sessions, query results, rate limits |
| Database | PostgreSQL shared buffers | Yes | Automatic; you mostly tune its size |

**In-process** caches are fastest (no network) but every server has its own copy, so they disagree after an update and waste memory. **Distributed** caches add a network hop but give all servers one shared view.

A note on Redis: in 2024 Redis changed its license, and the Linux Foundation forked the last open-source version as **Valkey**. Redis 8 (2025) added AGPLv3 as a license option again. For caching purposes the commands in this page work the same on Redis and Valkey.

### Write and read patterns

| Pattern | How reads work | How writes work | Pros | Cons |
| --- | --- | --- | --- | --- |
| **Cache-aside** (lazy loading) | App checks cache; on miss reads DB and fills cache | App writes DB, then deletes (or updates) the cache key | Simple, only caches what is used, cache outage is survivable | First read is always a miss; window for stale data |
| **Read-through** | Cache library loads from DB on miss itself | Same as cache-aside | Cleaner app code | Needs a cache that knows your loader |
| **Write-through** | Read from cache | Write goes to cache and DB synchronously | Cache always fresh for written keys | Every write slower; caches data nobody reads |
| **Write-behind** (write-back) | Read from cache | Write to cache; flushed to DB later, asynchronously | Very fast writes, batching | Data loss if cache dies before flush; complex |
| **Refresh-ahead** | Read from cache | Cache refreshes popular keys before they expire | Low latency for hot keys | Wasted work on keys nobody reads again |

**Cache-aside** is the default choice for most web backends, and it is what the examples below use.

```mermaid
sequenceDiagram
  participant App
  participant Cache as Redis
  participant DB as Database
  App->>Cache: GET product:42
  Cache-->>App: nil (miss)
  App->>DB: SELECT ... WHERE id = 42
  DB-->>App: row
  App->>Cache: SET product:42 value EX 300
  Note over App,Cache: Later, on update
  App->>DB: UPDATE products ...
  App->>Cache: DEL product:42
```

### Invalidation: the hard part

There is a well-known joke that the two hard problems in computer science are cache invalidation, naming things and off-by-one errors. The difficulty is real: the cache and the database are two separate systems, and no single operation updates both atomically. Strategies:

- **TTL only**: accept up to N seconds of staleness. Simple and often good enough (prices refreshed every 60 s).
- **Delete on write**: after updating the database, delete the cache key so the next read reloads it. Prefer *delete* over *set*: if two writers race, setting can leave the older value in the cache, while deleting just causes one extra miss.
- **Versioned keys**: include a version in the key (`user:7:v3`). Bumping the version makes old entries unreachable; they expire on their own.
- **Event-driven**: publish a "product 42 changed" event (or use **change data capture**, which streams database changes) and let a consumer delete keys. Useful when many services cache the same data.

Always set a TTL even when you also invalidate explicitly. It is your safety net for bugs and missed events.

### Cache stampede

When a hot key expires, hundreds of concurrent requests miss at the same moment and all hit the database together. This is a **cache stampede** (also called **thundering herd** or **dog-piling**). Mitigations:

- **Locking / single flight**: only the first request recomputes; others wait briefly or serve the stale value. In Redis, `SET lock:key 1 NX EX 10` acquires a short lock only if nobody holds it.
- **TTL jitter**: add randomness (300 s plus or minus 10%) so keys written together do not expire together.
- **Stale-while-revalidate**: keep serving the old value while one worker refreshes it.

### Eviction policies in Redis

When Redis reaches `maxmemory` it applies `maxmemory-policy`. For a pure cache, `allkeys-lru` or `allkeys-lfu` is usual. The default `noeviction` makes writes fail with an error when memory is full, which suits data you cannot lose but is a surprise in a cache. `volatile-*` policies only evict keys that have a TTL.

### What not to cache

Cache data that is read often, expensive to compute and tolerant of slight staleness. Be careful with: per-user data under shared keys (data leaks between users), anything needing strong consistency (account balances, inventory at checkout), and very large values (network and memory cost).

## Explained simply

Think of a busy café. The coffee beans are stored in the back room (the database). Walking to the back room for every order is slow, so the barista keeps a small jar of beans on the counter (the cache). Most orders are served from the jar. When the jar is empty (a miss), the barista fetches more from the back room and refills it.

But what if the café switches to a new bean? The jar still holds the old beans (stale data). The barista can either empty the jar whenever the beans change (invalidation) or simply throw the jar out every morning (TTL). And if the jar empties at the exact moment twenty customers order, you do not want twenty baristas running to the back room at once (stampede); one goes, and the others wait a moment.

## Example

These examples use Python 3.12+ and `redis-py` 5.x or later (`pip install redis`). Start Redis or Valkey locally with Docker: `docker run --rm -p 6379:6379 redis:8` (or `valkey/valkey:8`).

### 1. In-process cache with a TTL (no Redis needed)

```python
# ttl_cache.py
import time

class TTLCache:
    def __init__(self, ttl_seconds: float):
        self.ttl = ttl_seconds
        self.store: dict[str, tuple[float, object]] = {}   # key -> (expires_at, value)

    def get(self, key):
        item = self.store.get(key)
        if item is None:
            return None
        expires_at, value = item
        if time.monotonic() > expires_at:   # monotonic clock is not affected by clock changes
            del self.store[key]
            return None
        return value

    def set(self, key, value):
        self.store[key] = (time.monotonic() + self.ttl, value)

def slow_square(n):
    time.sleep(0.5)                          # pretend this is a slow query
    return n * n

cache = TTLCache(ttl_seconds=1)
for attempt in range(3):
    start = time.perf_counter()
    value = cache.get("sq:9")
    if value is None:
        value = slow_square(9)
        cache.set("sq:9", value)
    print(f"attempt {attempt}: {value} in {time.perf_counter() - start:.2f}s")
    if attempt == 1:
        time.sleep(1.1)                      # let the entry expire
```

```text
attempt 0: 81 in 0.50s
attempt 1: 81 in 0.00s
attempt 2: 81 in 0.50s
```

Miss, hit, then a miss again after expiry. This is fine for one process; with ten servers you would have ten separate caches.

### 2. Cache-aside with Redis and delete-on-write

```python
# cache_aside.py
import json, random, time
import redis

r = redis.Redis(host="localhost", port=6379, decode_responses=True)  # return str, not bytes
FAKE_DB = {42: {"id": 42, "name": "Desk lamp", "price_cents": 2599}}

def db_get_product(pid: int) -> dict:
    time.sleep(0.2)                                   # simulate a slow query
    return dict(FAKE_DB[pid])

def get_product(pid: int) -> tuple[dict, str]:
    key = f"product:{pid}"                            # namespaced key: type:id
    cached = r.get(key)
    if cached is not None:
        return json.loads(cached), "hit"
    product = db_get_product(pid)
    ttl = 300 + random.randint(-30, 30)               # jitter so keys do not expire together
    r.set(key, json.dumps(product), ex=ttl)           # EX = expiry in seconds
    return product, "miss"

def update_price(pid: int, cents: int) -> None:
    FAKE_DB[pid]["price_cents"] = cents               # 1. write the source of truth
    r.delete(f"product:{pid}")                        # 2. invalidate; next read reloads

r.delete("product:42")                                # clean start
print(get_product(42))
print(get_product(42))
update_price(42, 1999)
print(get_product(42))
print("ttl left:", r.ttl("product:42") > 0)
```

```text
({'id': 42, 'name': 'Desk lamp', 'price_cents': 2599}, 'miss')
({'id': 42, 'name': 'Desk lamp', 'price_cents': 2599}, 'hit')
({'id': 42, 'name': 'Desk lamp', 'price_cents': 1999}, 'miss')
ttl left: True
```

Note the order in `update_price`: database first, then delete. If you deleted first, another request could re-fill the cache with the old value before the database write lands.

### 3. Preventing a stampede with a Redis lock

```python
# stampede.py
import json, threading, time
import redis

r = redis.Redis(decode_responses=True)
db_calls = 0

def expensive_report() -> dict:
    global db_calls
    db_calls += 1
    time.sleep(0.5)                                  # a heavy aggregate query
    return {"total_orders": 1234}

def get_report() -> dict:
    key, lock_key = "report:daily", "lock:report:daily"
    for _ in range(50):                              # retry for up to ~2.5 s
        cached = r.get(key)
        if cached:
            return json.loads(cached)
        # NX = only set if not exists; EX = auto-release if this worker crashes
        if r.set(lock_key, "1", nx=True, ex=10):
            try:
                data = expensive_report()
                r.set(key, json.dumps(data), ex=60)
                return data
            finally:
                r.delete(lock_key)
        time.sleep(0.05)                             # someone else is rebuilding; wait and re-check
    return expensive_report()                        # fallback if lock holder is very slow

r.delete("report:daily", "lock:report:daily")
threads = [threading.Thread(target=get_report) for _ in range(20)]
for t in threads: t.start()
for t in threads: t.join()
print("requests: 20, db calls:", db_calls)
```

```text
requests: 20, db calls: 1
```

Without the lock, all 20 threads would miss together and run the heavy query 20 times. Production libraries add a unique lock token so a worker only deletes its own lock; for a cache rebuild, the simple version above is usually acceptable.

## Pitfalls

- **No TTL on cache keys.** One missed invalidation means stale data forever and memory that grows until eviction. Always set an expiry, even with explicit invalidation.
- **Updating the cache instead of deleting it on writes.** Two concurrent writers can leave the older value in the cache. Delete the key after writing the database and let the next read repopulate.
- **Caching per-user data under a shared key.** `GET /me` cached as `me` shows one user's data to everyone. Include the user or tenant id in the key, and mark personal HTTP responses `Cache-Control: private`.
- **Treating the cache as the source of truth.** Caches evict and restart. If losing Redis loses business data, it is a database, so configure persistence and replication accordingly, or keep the data elsewhere.
- **Forgetting `maxmemory-policy`.** With the default `noeviction`, a full Redis rejects writes and your app errors. For a cache, set `allkeys-lru` or `allkeys-lfu`.
- **Synchronized expiry and stampedes.** Keys created by a batch job all expire together. Add TTL jitter and single-flight locking for expensive keys.
- **Caching too early.** A cache hides slow queries instead of fixing them and adds a consistency problem. First add the right index or fix the N+1, then cache what is still slow.
- **Unbounded in-process caches.** A plain dict that never evicts is a memory leak. Use a size limit (`functools.lru_cache(maxsize=...)`) plus a TTL.

> **Note:** Every cache trades freshness for speed. Before adding one, write down how stale the data is allowed to be, and make sure every key has a TTL that matches that answer.

## Revision questions

<details>
<summary>Explain cache-aside step by step for a read and for a write.</summary>

Read: check the cache; on a hit return it; on a miss read the database, store the result in the cache with a TTL, then return it. Write: update the database first, then delete the cache key so the next read reloads fresh data.

</details>

<details>
<summary>Why is deleting a key on write usually safer than setting the new value?</summary>

With two concurrent writers, the cache set operations can arrive in a different order from the database writes, leaving the older value cached until the TTL expires. Deleting avoids that ordering problem: the worst case is one extra cache miss.

</details>

<details>
<summary>What is a cache stampede, and what are two ways to prevent it?</summary>

When a popular key expires, many requests miss at once and all hit the database together, possibly overloading it. Prevent it with a lock or single-flight so only one request recomputes, with TTL jitter so keys do not expire together, or by serving stale data while one worker refreshes.

</details>

<details>
<summary>What would happen if Redis used as a cache filled up with the default `noeviction` policy?</summary>

Commands that need more memory, such as `SET`, would return an out-of-memory error instead of storing the value. If the app does not handle the error, requests fail. For a cache you normally set `maxmemory-policy allkeys-lru` (or `allkeys-lfu`) so old keys are evicted instead.

</details>

<details>
<summary>When would an in-process cache be a better choice than Redis, and what is its main drawback?</summary>

For small, rarely changing, very hot data such as configuration or feature flags, where avoiding a network hop matters. The drawback is that each process has its own copy, so after an update servers can disagree until their TTLs expire, and memory is duplicated across processes.

</details>

<details>
<summary>Practical task: write the Redis CLI commands to cache `user:7` as a JSON string for 120 seconds, check its remaining lifetime, and remove it.</summary>

```bash
redis-cli SET user:7 '{"id":7,"name":"Ada"}' EX 120
redis-cli TTL user:7      # e.g. (integer) 118
redis-cli DEL user:7      # (integer) 1
```

</details>

## Related

- [[system-design]]
- [[http-fundamentals]]
- [[sql-indexes-queries]]
- [[nosql]]
- [[observability]]
- [[api-security]]
