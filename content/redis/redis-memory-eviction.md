---
title: "Memory management and eviction"
summary: "How Redis uses RAM: maxmemory and every eviction policy, approximated LRU and LFU, internal encodings, finding big and hot keys, MEMORY USAGE, fragmentation, and sizing a cache so it degrades gracefully."
parent: null
order: 80
level: intermediate
tags: [redis, memory, eviction, lru, lfu]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/reference/eviction/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/
  - https://redis.io/docs/latest/commands/memory-usage/
  - https://redis.io/docs/latest/commands/object-freq/
  - https://valkey.io/topics/lru-cache/
---

## TL;DR

Redis keeps everything in RAM, so you must tell it how much it may use (`maxmemory`) and what to do at the limit (`maxmemory-policy`): refuse writes (`noeviction`) or evict keys using approximated LRU, LFU, random, or shortest-TTL choices, over all keys or only those with a TTL. Memory use depends on internal encodings, key sizes and fragmentation, not just raw data size. Big keys and hot keys are the usual operational problems, and `MEMORY USAGE`, `redis-cli --bigkeys` and `--memkeys` help find them (Redis 7.x / Valkey 8).

## Explained simply

### The problem, before any jargon

Redis keeps every key and value in RAM. That is why it answers in well under a millisecond, and it is also its main limit: a machine has only so much memory. If you keep writing, one of two bad things happens. Either the operating system runs out and kills the Redis process, or memory gets so tight that the machine starts using disk as fake RAM (swapping), and every request becomes slow.

So you must decide two things in advance: how much memory Redis may use, and what it should do when it reaches that amount. For a cache, the sensible answer is "throw away something that is probably not needed". For a queue or a lock, throwing data away would be a bug, so the answer is "refuse the write". This topic is about making that choice and keeping memory use predictable.

### The picture to keep in your head

Picture a desk of fixed size. Everything you are working on has to fit on it.

- The size of the desk is **`maxmemory`**, set in the config, for example `maxmemory 2gb`. The default on 64-bit builds is 0, meaning "no limit", which is how you end up with a killed process.
- The house rule for a full desk is the **eviction policy** (`maxmemory-policy`). **Eviction** means removing a live key to make room. With **`noeviction`** (the default), you refuse new paperwork: writes that need more memory get an `OOM` error, while reads and deletes still work.
- Throwing away the folder you have not touched for the longest time is **LRU** (least recently used). Throwing away the folder you touch least often over time is **LFU** (least frequently used). LFU is better when you sometimes flip through the archive once: that one-off look does not make old folders seem important.
- Some folders carry a "bin after Friday" sticker. That sticker is a **TTL** (time to live), set with `EXPIRE` or `SET ... EX`. Policies named `allkeys-*` may bin any folder; policies named `volatile-*` may only bin folders with a sticker.
- Binning a folder because its sticker date passed is **expiration**, a separate mechanism from eviction. Expiration happens whatever the memory situation; eviction only happens at the limit.
- Redis does not inspect every folder before binning one, because that would be slow. It picks a handful at random (**`maxmemory-samples`**, default 5) and bins the worst of those. This is **approximated LRU**, and it is nearly as good as checking everything.
- One binder so thick that carrying it blocks the desk for everyone is a **big key**. One binder that everyone keeps reaching for at once is a **hot key**.

Where the analogy breaks: the desk also holds things that are not your folders. Connection buffers, replication data and wasted gaps left by freed memory (**fragmentation**) all take space, so a real server needs headroom beyond `maxmemory`.

### Step by step: one write on a full desk

Setup: `maxmemory` fits exactly six keys of this size, policy `allkeys-lru`, `maxmemory-samples 5`. Each key remembers when it was last read or written (in seconds ago).

| Key | Last access |
| --- | --- |
| A | 600 s ago |
| B | 50 s ago |
| C | 400 s ago |
| D | 300 s ago |
| E | 10 s ago |
| F | 120 s ago |

A client runs `SET G ...`.

1. Redis checks: would this push memory over `maxmemory`? Yes.
2. The policy is not `noeviction`, so Redis samples 5 keys at random. Suppose it picks B, C, D, E and F.
3. Among those, the oldest access is C (400 s ago).
4. C is evicted, and a `DEL C` is sent to replicas so they stay in sync.
5. Memory is checked again. Now there is room, so `SET G` runs.

Notice that A (600 s ago) was the truly least recently used key, but it was not in the sample, so it survived. That is the cost of approximation. Redis softens it by keeping a small pool of good candidates between rounds, and with 10 samples the result is close to true LRU (at more CPU per eviction).

Now change one setting: policy `volatile-lru`, and none of A to F has a TTL. At step 2 there are no candidates at all, so Redis behaves like `noeviction` and `SET G` fails with `OOM command not allowed when used memory > 'maxmemory'`. This is a very common surprise: someone picks a `volatile-*` policy and forgets to set TTLs on cache writes.

### How LFU counts without storing big numbers

Each key has an 8-bit counter, so it can hold at most 255. New keys start at 5, so they are not evicted immediately. A hit does not always add 1: the higher the counter, the smaller the chance it goes up. With the default `lfu-log-factor` of 10, about 1 million hits are needed to reach 255. The counter also drops by 1 for each minute without access (`lfu-decay-time`, default 1), so a key that was popular last week does not stay protected forever.

### Why memory is more than your data

- Every key carries overhead, easily 50 to 100 bytes, before its value.
- Small collections use compact **encodings** (for example a hash with up to 128 short fields is stored as one flat **listpack**). Past the limits they convert to bigger, faster structures and memory jumps.
- `mem_fragmentation_ratio` (real memory used divided by memory Redis thinks it uses) around 1.0 to 1.5 is normal. Well above 1.5 means wasted gaps; below 1.0 means the machine is swapping.
- Saving to disk forks a child process. In write-heavy workloads, pages changed during the save are copied, so peak memory can approach double.

This is why a common rule is to set `maxmemory` to about 60 to 75 percent of RAM when persistence is on.

### How to spot it

- Writes failing with `OOM command not allowed`: you hit the limit under `noeviction` or a `volatile-*` policy with no TTL keys.
- `evicted_keys` rising in `INFO stats` on an instance that holds locks or queues: durable data is being thrown away; separate it from the cache.
- Latency spikes when a key is deleted or expires: a big key. Find it with `redis-cli --bigkeys` or `--memkeys`, delete with `UNLINK`, and split it.
- One shard or thread pegged while others idle: a hot key. Find it with `redis-cli --hotkeys` (needs an LFU policy).
- `MEMORY USAGE key` shows a key costing far more than its data: check `OBJECT ENCODING key`.

## Core idea

### Where memory goes

Total memory (`used_memory` in `INFO memory`) is roughly:

- **Dataset**: keys, values and per-object overhead (every key has a dictionary entry and an object header, easily 50-100 bytes before data).
- **Client buffers**: input/output buffers per connection, replication buffers, pub/sub and `MONITOR` output. A slow subscriber's output buffer can grow without bound unless limited by `client-output-buffer-limit`.
- **Replication backlog and AOF buffers** (see [[redis-persistence]] and [[redis-replication-sentinel]]).
- **Fragmentation**: the allocator (jemalloc by default) cannot always reuse freed gaps. `mem_fragmentation_ratio = used_memory_rss / used_memory`; a ratio around 1.0-1.5 is normal, well above 1.5 suggests fragmentation (consider `activedefrag yes`), and below 1.0 means the OS is swapping Redis, which is a latency disaster.
- **Copy-on-write during fork**: a background save or AOF rewrite forks a child; pages modified by the parent are duplicated, so peak RSS can reach up to roughly double in a write-heavy workload.

Rule of thumb: set `maxmemory` to leave headroom (commonly 60-75 percent of machine RAM when persistence is on) for buffers, fragmentation and fork copy-on-write.

### maxmemory and what happens at the limit

`maxmemory 2gb` (or `CONFIG SET maxmemory 2gb`) caps the dataset-related memory. By default (64-bit) `maxmemory` is 0, meaning unlimited until the OS kills the process. When a write command would push usage above the limit, Redis applies `maxmemory-policy`.

### Every eviction policy

| Policy | Candidate keys | How it picks the victim | Typical use |
| --- | --- | --- | --- |
| `noeviction` (default) | None | Refuses writes that would use more memory (errors `OOM command not allowed when used memory > 'maxmemory'`); reads and deletes still work | Primary datastore, queues, locks: data must never silently vanish |
| `allkeys-lru` | All keys | Approximated least recently used | General cache (most common choice) |
| `volatile-lru` | Only keys with a TTL | Approximated LRU among expiring keys | Mixed instance: persistent keys protected, cache keys expire |
| `allkeys-lfu` | All keys | Approximated least frequently used | Cache with stable popular set, scan-resistant |
| `volatile-lfu` | Only keys with a TTL | Approximated LFU among expiring keys | Same, mixed instance |
| `allkeys-random` | All keys | Random | Uniform access, or when CPU is precious |
| `volatile-random` | Only keys with a TTL | Random among expiring | Rare |
| `volatile-ttl` | Only keys with a TTL | Smallest remaining TTL first | When TTL expresses "value of the data" |

Notes:

- `volatile-*` policies behave like `noeviction` if no key has a TTL. A common surprise: you set `volatile-lru`, forget TTLs on cache writes, and get OOM errors.
- `allkeys-*` can evict anything, including keys you meant as durable. Do not mix durable data (locks, queues, [[redis-streams]]) with an `allkeys-*` cache on one instance; run separate instances or use `volatile-*`.
- Replicas do not evict on their own: they wait for the primary to send `DEL` commands. A replica can therefore use more memory than the primary under some conditions.

### Approximated LRU

True LRU needs a linked list updated on every access, which costs memory and CPU. Redis instead stores, in each object, a small **24-bit clock timestamp** of the last access. To evict, it **samples** `maxmemory-samples` keys (default 5) at random, and evicts the one with the oldest access time. It also keeps a small **eviction pool** of the best candidates across rounds to improve accuracy. With 10 samples, accuracy is close to true LRU; with 5 it is decent; raising the value costs CPU.

```mermaid
flowchart TD
  W["Write arrives"] --> Q{"used_memory > maxmemory?"}
  Q -->|no| OK["Execute command"]
  Q -->|yes| P{"policy = noeviction?"}
  P -->|yes| E["Return OOM error"]
  P -->|no| S["Sample N keys, pick worst candidate"]
  S --> D["Evict key, propagate DEL"]
  D --> Q
```

Eviction repeats until usage is under the limit again. Because of this loop, one large write can trigger many evictions and add latency.

### Approximated LFU (Redis 4.0+)

**LFU** (least frequently used) protects keys that are accessed often, even if not very recently, and resists one-time scans that would flush an LRU cache. Redis reuses the 24 bits: 16 bits for the last decrement time and 8 bits for a **logarithmic counter** (max 255).

- The counter increments **probabilistically**: the higher it is, the lower the probability that a hit increments it. `lfu-log-factor` (default 10) controls this: with 10, about 1 million hits are needed to saturate at 255.
- The counter **decays** over time: it is decremented by one for every `lfu-decay-time` minutes (default 1) without access.
- New keys start with a counter of 5 (`LFU_INIT_VAL`) so they are not evicted immediately.
- Inspect with `OBJECT FREQ key` (only when an LFU policy is active).

### Expiration vs eviction

These are different mechanisms. **Expiration** removes keys whose TTL elapsed: passively when a key is accessed, and actively by a background cycle that samples keys with TTLs (up to about 20 keys per cycle, repeating if more than 25 percent are expired, ten times per second). Expired-but-unvisited keys can linger and consume memory briefly. **Eviction** removes live keys because memory is full. TTL design for caches is covered in [[caching-patterns]].

### Lazy freeing

Deleting a huge key with `DEL` blocks the single command thread while memory is freed. Use `UNLINK` (reclaims memory in a background thread) instead. Config options like `lazyfree-lazy-eviction`, `lazyfree-lazy-expire` and `lazyfree-lazy-user-del` make eviction, expiry and `DEL` non-blocking; recent versions default several of these to `yes`, but verify with `CONFIG GET lazyfree-*` on your version.

### Memory encodings

Redis stores small collections in compact encodings and converts to full structures past thresholds. This is the single biggest memory lever.

| Type | Small encoding | Large encoding | Thresholds (defaults) |
| --- | --- | --- | --- |
| String | `int` (integers), `embstr` (up to 44 bytes, one allocation) | `raw` (separate allocation) | 44 bytes |
| List | `listpack` | `quicklist` (linked list of listpacks) | `list-max-listpack-size -2` (8 KB per node) |
| Hash | `listpack` (flat array of field/value) | `hashtable` | `hash-max-listpack-entries 128`, `hash-max-listpack-value 64` |
| Set | `intset` (all integers), then `listpack` (7.2+) | `hashtable` | `set-max-intset-entries 512`, `set-max-listpack-entries 128` |
| Sorted set | `listpack` | `skiplist` + hash table | `zset-max-listpack-entries 128`, `zset-max-listpack-value 64` |

Check with `OBJECT ENCODING key`. Listpack replaced the older `ziplist` in Redis 7.0 (config names changed from `*-ziplist-*`, with old names kept as aliases). Listpack lookups are O(N) but cache-friendly; for tiny collections they beat pointer-heavy structures in both memory and speed. A well-known trick: instead of 1 million small top-level keys, bucket them into hashes of up to ~100 fields so they stay as listpacks and save per-key overhead (benchmark first, and note it breaks per-field TTL unless using hash field expiration available in Redis 7.4+ and Valkey 9).

Also reduce memory by: shorter key names (only matters at scale), integer values where possible, compressing large values in the app, and using appropriate types (a bitmap or HyperLogLog, see [[redis-advanced-structures]], instead of a set of millions of members).

### Big keys

A **big key** is a single key holding a huge value or collection (a list with 10 million items, a 500 MB string). Problems: slow O(N) commands block the event loop for everyone (`LRANGE 0 -1`, `HGETALL`, `SMEMBERS`, `DEL`), uneven memory across [[redis-cluster]] shards, slow replication and `MIGRATE`, latency spikes on expiry. Fixes: split by sharding the key (`cart:42:part:7`), use `HSCAN`/`SSCAN`/`ZRANGE` with bounds, `UNLINK` instead of `DEL`, and set TTLs.

### Hot keys

A **hot key** receives disproportionate traffic (a viral product, a global counter). One key lives on one node and is served by one thread, so it caps throughput and, in cluster, overloads one shard. Fixes: client-side or [[backend/caching]] in-process cache with short TTL, replicate the key under N suffixes and read a random copy, use read replicas, split counters into shards and sum on read, or Redis client-side caching (server-assisted invalidation via `CLIENT TRACKING`, RESP3). Detect with `redis-cli --hotkeys` (requires an LFU policy), `MONITOR` briefly (costly, avoid in production) or your client/proxy metrics.

### Tools

- `MEMORY USAGE key [SAMPLES n]`: bytes for a key and its value, including overhead; samples nested elements for large aggregates.
- `MEMORY STATS`, `MEMORY DOCTOR`, `MEMORY PURGE` (asks jemalloc to release dirty pages), `INFO memory`, `INFO keyspace`.
- `redis-cli --bigkeys` (largest key per type by element count), `--memkeys` (by bytes, Redis 6+), `--hotkeys` (with LFU).
- `redis-cli --bigkeys` uses `SCAN`, so it is safe-ish on live systems; run it on a replica if possible and add `-i 0.1` to throttle.

## Example

### 1. Configure a cache and watch eviction

```bash
redis-cli CONFIG SET maxmemory 50mb
redis-cli CONFIG SET maxmemory-policy allkeys-lfu
redis-cli CONFIG SET maxmemory-samples 10

# Fill it with 200k keys of ~1 KB each (using redis-benchmark; illustrative)
redis-benchmark -t set -n 200000 -d 1024 -r 1000000 -q
redis-cli INFO stats | grep -E "evicted_keys|expired_keys"
# evicted_keys:145302      <- illustrative: grows once maxmemory is reached
redis-cli INFO memory | grep -E "^used_memory_human|^maxmemory_human|mem_fragmentation_ratio"
# used_memory_human:49.98M
# maxmemory_human:50.00M
# mem_fragmentation_ratio:1.12
```

### 2. Inspect encoding and size of a key

```bash
redis-cli HSET small a 1 b 2 c 3
redis-cli OBJECT ENCODING small
# "listpack"
redis-cli MEMORY USAGE small
# (integer) 80             <- illustrative

# Push a field larger than hash-max-listpack-value (64 bytes) -> converts
redis-cli HSET small big "$(head -c 100 /dev/zero | tr '\0' x)"
redis-cli OBJECT ENCODING small
# "hashtable"
```

### 3. Find big keys safely

```bash
redis-cli --bigkeys -i 0.05         # sleeps 50 ms per 100 SCAN steps to limit load
# [00.00%] Biggest list found so far 'queue:emails' with 1843021 items
# -------- summary -------
# Biggest list found 'queue:emails' with 1843021 items   <- illustrative
redis-cli --memkeys
# Biggest string found 'blob:report' has 52428800 bytes  <- illustrative

# Remove it without blocking the event loop
redis-cli UNLINK queue:emails
```

```python
# Safe incremental scan of a large hash instead of HGETALL
import redis
r = redis.Redis()
for field, value in r.hscan_iter("profile:big", count=500):
    process(field, value)   # O(1) per step, never blocks Redis for long
```

## Pitfalls

- **No `maxmemory` set on a cache.** Redis grows until the OS OOM killer ends it. Always set a limit and a policy.
- **`volatile-*` policy with no TTLs on writes.** Redis cannot evict anything and returns OOM errors. Ensure every cache write sets a TTL, or use `allkeys-*`.
- **Mixing durable data and cache data under `allkeys-lru`.** Locks, queues and session records can be evicted silently. Separate instances, or protect with `volatile-*` and TTL-less durable keys.
- **Setting `maxmemory` equal to machine RAM.** Fork copy-on-write, client buffers and fragmentation push RSS over the limit and the kernel kills or swaps Redis. Leave headroom.
- **Using `DEL`, `KEYS *`, `HGETALL`, `SMEMBERS` on big collections.** They block all clients. Use `UNLINK`, `SCAN` family and bounded ranges.
- **Trusting `INFO used_memory` for container limits.** The cgroup counts RSS, buffers and page cache; compare against `used_memory_rss`.
- **Ignoring output buffers.** Slow pub/sub consumers or replicas can inflate memory; set `client-output-buffer-limit`.
- **Tuning LRU/LFU blindly.** Measure hit ratio (`keyspace_hits` / `keyspace_misses`) before and after changing policy or `maxmemory-samples`.

> **Note:** Eviction removes keys silently from the application's view (a later read is just a miss). That is perfect for a cache and catastrophic for a primary store. Decide the instance's role first, then pick the policy.

## Revision questions

<details>
<summary>What does Redis do when it reaches maxmemory, and how do the policies differ?</summary>

It applies `maxmemory-policy`. `noeviction` rejects writes with an OOM error. `allkeys-*` and `volatile-*` evict keys (volatile only considers keys with a TTL) using LRU, LFU or random selection; `volatile-ttl` evicts the key closest to expiry. Eviction loops until memory is below the limit.

</details>

<details>
<summary>Is Redis LRU exact? How does it work?</summary>

No, it is approximated. Each object stores a coarse last-access clock; on eviction Redis samples `maxmemory-samples` random keys (default 5), maintains a small eviction pool of best candidates, and evicts the oldest. Larger sample sizes approach true LRU at higher CPU cost.

</details>

<details>
<summary>When would you choose LFU over LRU?</summary>

When there is a stable set of popular keys and occasional scans or bursts of one-off keys that would flush an LRU cache. LFU keeps a probabilistic frequency counter that decays over time, so frequently used keys survive even when not touched in the last few seconds.

</details>

<details>
<summary>How is expiration different from eviction?</summary>

Expiration removes keys whose TTL has elapsed (lazily on access and via a periodic active sampling cycle). Eviction removes valid keys because memory hit `maxmemory`. A cache usually relies on both.

</details>

<details>
<summary>Your Redis latency spikes every few minutes and one shard has twice the memory of the others. What do you investigate?</summary>

Look for big keys (`--bigkeys`/`--memkeys`, `MEMORY USAGE`) causing slow O(N) commands, large `DEL`s or expiry of huge keys (use `UNLINK`/lazy-free), and hot keys concentrating on one shard. Also check fork latency from background saves, `SLOWLOG`, and fragmentation. Fix by splitting keys, bounded scans and spreading load.

</details>

<details>
<summary>How can you reduce memory for millions of small objects?</summary>

Use compact encodings: store small objects as hashes within the listpack thresholds, use integers where possible, shorten keys, compress large values client-side, and choose probabilistic or bit-level structures (bitmaps, HyperLogLog) when exact sets are unnecessary.

</details>

## Related

- [[redis-data-structures]] for the types whose encodings are discussed here
- [[caching-patterns]] for TTL design and how eviction interacts with cache strategy
- [[cache-invalidation-stampede]] for hot keys and expiry storms
- [[redis-cluster]] for how big and hot keys unbalance shards
- [[redis-persistence]] for fork and copy-on-write memory costs
- [[backend/caching]] for the general caching overview
- [[redis-in-production]] for monitoring memory and fragmentation in practice
