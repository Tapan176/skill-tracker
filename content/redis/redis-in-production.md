---
title: "Redis in production"
summary: "Running Redis for real: managed options (ElastiCache, MemoryDB, Redis Cloud, Memorystore), deployment topologies, security (ACLs, TLS), monitoring with INFO, SLOWLOG and latency tools, KEYS vs SCAN, client pooling, and Redis vs Memcached."
parent: null
order: 120
level: advanced
tags: [redis, operations, security, monitoring]
updated: 2026-12-08
sources:
  - https://redis.io/docs/latest/operate/oss_and_stack/management/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/
  - https://redis.io/docs/latest/commands/info/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/
  - https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html
  - https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html
---

## TL;DR

Production Redis is mostly about four things: choosing where it runs (managed service versus self-hosted, and which topology), locking it down (private network, TLS, ACL users, no default user), watching it (memory, hit ratio, latency, slow commands, replication lag) and using it safely from clients (connection pooling, timeouts, `SCAN` not `KEYS`, no big keys). Know when Memcached or a database is the better tool. Facts here are as of December 2026; check your provider's documentation for current versions and limits.

## Core idea

### Deployment options

| Option | What it is | Notes |
| --- | --- | --- |
| **Self-hosted** (VM, bare metal, Kubernetes) | You run Redis/Valkey, Sentinel or Cluster | Full control and tuning; you own patching, backups, failover |
| **Amazon ElastiCache** | AWS managed in-memory cache; engines Redis OSS, Valkey and Memcached; node-based clusters or Serverless | Multi-AZ replicas with automatic failover, backups to S3, in-VPC. Primarily a cache: persistence and failover are asynchronous like open-source Redis |
| **Amazon MemoryDB** | AWS Redis-compatible (and Valkey-compatible) **durable** database | Writes go to a **multi-AZ transaction log** before acknowledging, so committed data survives failover; higher write latency than ElastiCache; use as a primary database |
| **Redis Cloud / Redis Software** | Vendor-run service and self-managed enterprise | Active-Active (CRDT) geo replication, tiering to flash, modules |
| **Google Memorystore** (Redis, Valkey, Cluster) | GCP managed | In VPC, HA tiers |
| **Azure Managed Redis / Azure Cache for Redis** | Azure managed | Microsoft has announced Azure Cache for Redis retirement in favor of Azure Managed Redis; check current dates |
| **Upstash** and similar serverless | HTTP-friendly, pay per request | Useful for edge and serverless functions where long-lived TCP is awkward |
| **Valkey** | Linux Foundation fork of Redis 7.2.4 (March 2024, after Redis moved to source-available licenses); offered by AWS, Google and others | API-compatible for most commands; verify module and version needs |

Licensing context (verify before choosing): Redis 7.4 to 7.x moved to RSALv2/SSPLv1 dual license in 2024; Redis 8 (2025) added AGPLv3 as an additional option and integrated former Redis Stack modules (JSON, search and query, time series, probabilistic structures, vector sets) into the core.

**Topology choice**, building on [[redis-replication-sentinel]] and [[redis-cluster]]:

```mermaid
flowchart TD
  S{"Data size and write rate?"} -->|"fits one node, simple"| A{"Need HA?"}
  S -->|"exceeds one node's memory or throughput"| CL["Cluster mode: shard with hash slots"]
  A -->|no| SA["Standalone: dev, disposable cache"]
  A -->|yes| H["Primary + replicas + automatic failover (Sentinel or managed Multi-AZ)"]
  CL --> D{"Need durability?"}
  H --> D
  D -->|"cache only"| E["ElastiCache or Valkey"]
  D -->|"primary database"| F["MemoryDB or AOF with fsync policy"]
```

### Security

Redis was designed for trusted networks; its default is an unauthenticated server (protected mode only blocks remote clients when no password is set and it is bound to all interfaces). Many incidents are open Redis servers on the internet.

1. **Network isolation**: bind to private interfaces, put it in a private subnet/VPC, security groups allow only app servers, never expose 6379 publicly.
2. **ACLs (Redis 6+)**: define users with command, key and channel permissions. Disable or lock down the `default` user.

```
ACL SETUSER app on >$APP_PASSWORD ~app:* &events:* +@read +@write +@connection -@dangerous
ACL SETUSER readonly on >$RO_PASSWORD ~* +@read +ping
ACL SETUSER default off
ACL LIST
ACL LOG            # shows denied commands and failed auths
```

   `~app:*` limits key patterns, `&` limits Pub/Sub channels, `+@read` allows a command category, `-@dangerous` removes `FLUSHALL`, `KEYS`, `CONFIG` and similar. Store passwords in a secrets manager ([[devops/secrets-management]]), not in code.
3. **TLS**: enable `tls-port`, certificates and optionally client certificate auth (`tls-auth-clients`); managed services expose "encryption in transit". Encrypt replication and cluster bus too (`tls-replication yes`, `tls-cluster yes`).
4. **Rename or disable dangerous commands**: prefer ACL categories over the older `rename-command`.
5. **Encryption at rest**: provided by managed services (disk and backups); in self-hosted, use encrypted volumes.
6. **Lua and modules**: restrict `EVAL`/`FUNCTION` and `MODULE LOAD` to trusted users; historical Lua sandbox escape CVEs are a reminder to patch promptly.
7. **Patch management**: follow Redis/Valkey security advisories, especially for scripting and parser bugs.

### Monitoring

The key sources:

| Source | What it gives you |
| --- | --- |
| `INFO` (sections: server, clients, memory, persistence, stats, replication, cpu, keyspace, commandstats) | Core metrics |
| `SLOWLOG GET 10` | Recent commands slower than `slowlog-log-slower-than` (default 10,000 microseconds); excludes network and queue time |
| `LATENCY DOCTOR`, `LATENCY LATEST`, `latency-monitor-threshold` | Event-based latency spikes (fork, AOF fsync, expire cycle) |
| `redis-cli --latency`, `--latency-history`, `--intrinsic-latency` | Measure round-trip and system baseline |
| `MEMORY USAGE key`, `MEMORY STATS`, `MEMORY DOCTOR`, `--bigkeys`, `--memkeys` | Memory diagnosis |
| `CLIENT LIST`, `CLIENT KILL` | Connection debugging |
| `MONITOR` | Streams every command; severe overhead, use for seconds only |
| `redis_exporter` + Prometheus + Grafana, or CloudWatch (ElastiCache/MemoryDB) | Dashboards and alerts; see [[devops/prometheus-grafana]] and [[devops/monitoring-alerting]] |

Metrics worth alerting on:

- **Memory**: `used_memory` vs `maxmemory`, `mem_fragmentation_ratio` (persistently above about 1.5 suggests fragmentation; below 1.0 means swapping), `evicted_keys` rising (cache too small), `expired_keys`.
- **Hit ratio**: `keyspace_hits / (keyspace_hits + keyspace_misses)`; a falling ratio signals a bad key design, eviction or a stampede ([[cache-invalidation-stampede]]).
- **Latency**: p99 command latency, SLOWLOG entries, `instantaneous_ops_per_sec`.
- **Connections**: `connected_clients`, `blocked_clients`, `rejected_connections` (hit `maxclients`).
- **Persistence**: `rdb_last_bgsave_status`, `aof_last_write_status`, fork time (`latest_fork_usec`), see [[redis-persistence]].
- **Replication**: `master_link_status`, `master_repl_offset` minus replica offset (lag), replication backlog size.
- **CPU**: one core pegged means the single command thread is saturated (I/O threads help only network read and write); scale out or fix slow commands ([[redis-basics]]).

Common causes of latency spikes: slow O(N) commands on big collections, `KEYS`, big-key deletion (use `UNLINK`), `fork` for RDB/AOF rewrite (worse with huge memory and transparent huge pages enabled), AOF `fsync` on slow disks, swapping, expiry storms, and noisy virtual machine neighbors.

### KEYS vs SCAN

`KEYS pattern` walks the entire keyspace in one blocking command: O(N) on a single-threaded server, so on millions of keys it freezes every client. `SCAN cursor [MATCH pattern] [COUNT n] [TYPE t]` iterates incrementally with a **cursor**; each call is cheap and the server stays responsive.

- Start with cursor `0`; continue with the returned cursor; stop when it returns `0`.
- `COUNT` is a hint (default 10), not a limit; `MATCH` filters after the batch is read, so a sparse pattern returns many empty pages.
- **Guarantees**: elements present for the whole iteration are returned; an element may be returned more than once (deduplicate); elements added or removed during the scan may or may not be returned.
- Related: `SSCAN`, `HSCAN`, `ZSCAN` for big collections instead of `SMEMBERS`/`HGETALL`/`ZRANGE 0 -1`; `UNLINK` instead of `DEL` for big values; in Cluster, scan each primary.
- Better: avoid scans by indexing keys of interest in a set.

### Client connection practices

- **Reuse connections**: opening a TCP (and TLS) connection per request is expensive. Use a **connection pool** or a single multiplexed connection. Node.js (`ioredis`, `node-redis`) and Lettuce (Java) multiplex many commands over one connection (pipelining), so a pool of one or a few is typical; blocking commands (`BLPOP`, `XREAD BLOCK`), transactions with `WATCH` and Pub/Sub subscriptions need dedicated connections. Jedis and redis-py use pools whose size you must set.
- **Pool sizing**: cap total connections across all app instances below `maxclients` (default 10,000), and remember serverless functions can explode connection counts (use a proxy or an HTTP-based client).
- **Timeouts**: set connect, read and command timeouts; no timeout means threads hang during failover.
- **Retries** with exponential backoff and jitter, but only for idempotent commands; see [[backend/resilience-patterns]].
- **Pipelining** to cut round trips ([[redis-transactions-lua]]); cluster-aware clients to follow `MOVED`/`ASK`; Sentinel-aware clients to find the new primary.
- **Fail open or closed**: decide per use case what happens when Redis is down: a cache should fall back to the database (with protection against the herd); a rate limiter might fail open; a lock might fail closed.
- **Key hygiene**: namespaced keys (`app:env:entity:id`), TTLs on everything cache-like, small values (keep under roughly 100 KB; avoid multi-MB values), no unbounded collections.
- **Sizing**: capacity plan for peak memory including replication buffers, copy-on-write during fork (worst case near double) and fragmentation; leave 20 to 30% headroom.

### Redis vs Memcached

| Aspect | Redis / Valkey | Memcached |
| --- | --- | --- |
| Data types | Strings, hashes, lists, sets, sorted sets, streams, bitmaps, HLL, geo, JSON (Redis 8 and modules) | Strings (opaque blobs) |
| Persistence | RDB, AOF | None |
| Replication / HA | Primary-replica, Sentinel, Cluster | None built in (clients shard; managed services add replicas for some engines) |
| Threading | Single command thread plus I/O threads | Multi-threaded, scales across cores for simple gets and sets |
| Memory efficiency for simple key-value | Good, some per-key overhead | Slab allocator, very predictable |
| Eviction | Many policies (LRU, LFU, TTL, random) | LRU |
| Extras | Pub/Sub, Lua, transactions, streams, modules | Simple CAS, no scripting |
| Best for | Cache plus rich features (sessions, queues, rate limits, leaderboards) | Pure large-scale, simple, multi-threaded object cache |

Pick Memcached only when you need a plain cache and its multi-threaded simplicity matters; otherwise Redis/Valkey covers more use cases with one system to operate. See [[backend/caching]] and [[caching-patterns]].

### Operations checklist

Backups (RDB snapshots copied off host; test restores), maintenance windows and rolling upgrades with replicas first, game-day failover tests, `maxmemory` plus an explicit eviction policy, `min-replicas-to-write` where durability matters, disabling transparent huge pages on Linux, `vm.overcommit_memory=1`, adequate `tcp-backlog`, and a runbook for "memory full", "replica lag" and "latency spike".

## Explained simply

Running Redis in production is like running a very fast, very small warehouse. You decide whether to rent one (managed service) or build your own. You put a lock on the door (private network, TLS, ACL users) because by default the door is open. You install gauges (INFO, SLOWLOG) to see when the shelves fill up or one worker is stuck. You teach staff not to do slow things that stop the whole line (`KEYS` makes everyone wait while one person counts every item; `SCAN` counts a little at a time). And you give each customer a numbered ticket (connection pool) instead of letting everybody run through the door at once.

## Example

### 1. Inspecting a live instance

```bash
redis-cli -u "$REDIS_URL" INFO memory | grep -E "used_memory_human|maxmemory_human|mem_fragmentation_ratio"
# used_memory_human:1.82G
# maxmemory_human:4.00G
# mem_fragmentation_ratio:1.12

redis-cli -u "$REDIS_URL" INFO stats | grep -E "keyspace_hits|keyspace_misses|evicted_keys"
# keyspace_hits:9123456
# keyspace_misses:412345        -> hit ratio about 95.7%
# evicted_keys:0

redis-cli -u "$REDIS_URL" SLOWLOG GET 2
# 1) 1) (integer) 14   2) (integer) 1733650000   3) (integer) 48210   <- microseconds
#    4) 1) "SMEMBERS" 2) "followers:1"                                   <- a big collection
redis-cli -u "$REDIS_URL" --bigkeys        # sampling scan of the largest key per type
redis-cli -u "$REDIS_URL" --hotkeys        # needs an LFU maxmemory-policy
redis-cli -u "$REDIS_URL" --latency-history -i 5
```

(Example output is illustrative.)

### 2. SCAN instead of KEYS (Python)

```python
import redis
r = redis.Redis.from_url("redis://localhost:6379/0")

# BAD: blocks the server while it walks every key
# keys = r.keys("sess:*")

# GOOD: incremental cursor, safe on production
stale = []
for key in r.scan_iter(match="sess:*", count=500):   # count is a hint
    if r.ttl(key) == -1:          # key exists but has no expiry
        stale.append(key)
for i in range(0, len(stale), 500):
    r.unlink(*stale[i:i + 500])   # non-blocking delete in batches
```

Complexity: each `SCAN` call is O(1) amortized per returned element; a full iteration is O(N) in total but spread across many short calls.

### 3. A connection pool with timeouts (Node.js, ioredis) and a TLS + ACL URL

```ts
import Redis from "ioredis";

// rediss:// means TLS; credentials come from environment variables
const redis = new Redis(process.env.REDIS_URL!, {
  connectTimeout: 2000,        // ms to establish connection
  commandTimeout: 500,         // fail fast instead of hanging during failover
  maxRetriesPerRequest: 2,
  retryStrategy: (times) => Math.min(times * 100, 2000) + Math.random() * 100, // backoff + jitter
  enableAutoPipelining: true,  // batches commands issued in the same tick
});

redis.on("error", (e) => console.error("redis error", e.message));
// ioredis multiplexes commands over this one connection.
// Use a separate `redis.duplicate()` connection for Pub/Sub subscribers or blocking commands.
```

## Pitfalls

- Running `KEYS *`, `FLUSHALL`, `SMEMBERS` on million-member sets or `DEL` of a huge key on a production primary; use `SCAN`, ACL restrictions and `UNLINK`.
- Exposing port 6379 to the internet or leaving the `default` user without a password; scanners find these within minutes.
- Treating ElastiCache or a cache-tier Redis as a durable database; asynchronous replication loses recent writes on failover. Use MemoryDB or tune AOF and `WAIT` if you need durability, and still keep the system of record elsewhere.
- No `maxmemory` or an unsuitable `maxmemory-policy`: either the host OOMs or writes fail with `noeviction` ([[redis-memory-eviction]]).
- Sizing memory at exactly the dataset size and forgetting fork copy-on-write, replication buffers and fragmentation.
- Pool exhaustion or per-request connections in serverless, causing connection storms on deploys and failovers.
- No client timeouts: threads block for minutes during a failover and cascade into app outages.
- Leaving `MONITOR` running or a `redis-cli --bigkeys` scan during peak traffic.

> **Note:** Version details change: Redis 8 bundles features that used to need Redis Stack, Valkey has its own release line, and managed services lag the open-source releases. Check the engine versions and parameter groups your provider supports before relying on a feature.

## Revision questions

<details>
<summary>Why is KEYS dangerous in production and what do you use instead?</summary>

`KEYS` is O(N) over the whole keyspace and runs on the single command thread, blocking every other client until it finishes. Use `SCAN` (or `SSCAN`/`HSCAN`/`ZSCAN`) with a cursor: it does a small amount of work per call. Remember that it may return duplicates and gives no snapshot guarantee for keys changed during iteration.

</details>

<details>
<summary>How do you secure a Redis deployment?</summary>

Private network and security groups only; disable or password the default user and define least-privilege ACL users (command categories, key patterns, channels); enable TLS (including replication and cluster bus); store credentials in a secrets manager; remove dangerous commands via ACL; keep patched; and use encrypted storage and backups.

</details>

<details>
<summary>What is the difference between ElastiCache and MemoryDB?</summary>

ElastiCache is a managed cache: replicas and snapshots exist, but replication is asynchronous so failover can lose recent writes. MemoryDB is a durable database that writes each update to a multi-AZ transaction log before acknowledging, so acknowledged writes survive failover, at the cost of higher write latency and price.

</details>

<details>
<summary>Which metrics would you put on a Redis dashboard and alert on?</summary>

Memory used vs maxmemory and fragmentation ratio; evicted keys; hit ratio; p99 latency and slow log counts; ops per second and CPU; connected, blocked and rejected clients; persistence status and fork time; replication link status and lag; and key count and expirations.

</details>

<details>
<summary>How should an application manage Redis connections?</summary>

Reuse connections through a pool or a multiplexed connection, size pools so all instances combined stay below `maxclients`, use dedicated connections for blocking commands, `WATCH` and subscriptions, set connect and command timeouts, retry idempotent commands with backoff and jitter, and decide whether to fail open or closed when Redis is unavailable.

</details>

<details>
<summary>When would you choose Memcached over Redis?</summary>

When you only need a simple, very large, multi-threaded key-value cache and want the simplest operational profile. Redis wins when you need data structures, persistence, replication, scripting, pub/sub or streams, which covers most modern use cases.

</details>

## Related

- [[redis-replication-sentinel]] and [[redis-cluster]] for topologies and failover
- [[redis-persistence]] for durability settings and fork behaviour
- [[redis-memory-eviction]] for maxmemory, big keys and hot keys
- [[redis-use-cases]] for what you will be running on it
- [[backend/caching]] for the backend view of caching
- [[backend/observability]] for the wider monitoring approach
- [[devops/secrets-management]] for storing Redis credentials safely
- [[devops/prometheus-grafana]] for dashboards and alerting
