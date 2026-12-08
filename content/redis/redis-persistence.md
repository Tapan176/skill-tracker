---
title: "Persistence: RDB and AOF"
summary: "How Redis survives restarts: RDB point-in-time snapshots, the append-only file with its fsync policies, AOF rewrite, the hybrid format and the durability versus performance trade-offs."
parent: null
order: 50
level: intermediate
tags: [redis, persistence, rdb, aof, durability]
updated: 2026-12-08
sources:
  - https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/config-file/
  - https://redis.io/docs/latest/commands/waitaof/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/admin/
---

## TL;DR

Redis keeps data in RAM, so durability is opt-in. **RDB** writes compact point-in-time snapshots by forking a child process: fast restarts, small files, but you lose everything since the last snapshot. **AOF** (append-only file) logs every write command: with `appendfsync everysec` you lose at most about one second, with `always` almost nothing at a throughput cost. Most production setups enable both (or AOF with the RDB preamble) and also rely on replication and backups.

## Core idea

### Why persistence is a choice

On restart a Redis with persistence disabled starts empty. That is correct for a pure cache, where the source of truth lives elsewhere (see [[backend/caching]]). For anything you cannot cheaply rebuild (sessions, queues, counters) you choose a **durability** level: how much acknowledged data may vanish on a crash. The trade is always latency and throughput versus loss window.

| Mode | What is stored | Loss window | Restart speed | Disk usage |
| --- | --- | --- | --- | --- |
| None | Nothing | Everything | Instant (empty) | None |
| RDB only | Periodic snapshots | Since last snapshot (minutes) | Fast | Small |
| AOF `everysec` | Every write, fsync each second | About 1 s | Slower (replay) | Larger |
| AOF `always` | Every write, fsync each write | Near zero | Slower | Larger, slowest writes |
| RDB + AOF | Both | AOF's window | AOF used on load | Both |

### RDB snapshots

An **RDB** file (`dump.rdb`) is a compact binary image of the whole dataset at one moment.

How `BGSAVE` works:

1. The main process calls `fork()`. The child gets a copy-on-write view of memory at that instant.
2. The child serialises the dataset to a temporary file, then atomically renames it over `dump.rdb`.
3. The parent keeps serving clients. When the parent modifies a memory page the OS copies that page (**copy-on-write**, COW), so memory use can grow during a save in proportion to the write rate (worst case close to 2x the dataset).

Triggers: `save <seconds> <changes>` rules in config (Redis 7 defaults are `3600 1 300 100 60 10000`, meaning save if 1 change in an hour, 100 in five minutes or 10,000 in a minute), manual `BGSAVE`, on `SHUTDOWN`, and when a replica does a full sync (see [[redis-replication-sentinel]]). `SAVE` is the synchronous version and blocks the server; avoid it in production.

Pros: compact, great for backups and disaster recovery (copy the file to object storage), fast to load, minimal runtime overhead. Cons: you lose up to the interval of writes; `fork()` on a large heap can pause the main thread for milliseconds to over a second (page-table copy, worse on virtual machines and with large datasets), visible as latency spikes in `INFO` field `latest_fork_usec`.

### AOF: the append-only log

With `appendonly yes`, Redis appends each write command (in RESP form) to a log in an in-memory buffer, then writes and **fsyncs** it. On restart Redis **replays** the log to rebuild the dataset. The `appendfsync` setting decides how often data is forced to physical disk:

| Policy | Behaviour | Typical loss on crash | Cost |
| --- | --- | --- | --- |
| `always` | fsync after every write, batched per event-loop iteration before replies are sent | Last command at most | Slow; limited by disk fsync latency |
| `everysec` (default) | fsync once per second in a background thread | About 1 second (can be up to ~2 s if fsync is stalled) | Near RDB-level speed |
| `no` | Never fsync; the OS flushes (often every 30 s on Linux) | Tens of seconds | Fastest |

A subtle point: `write()` hands data to the OS page cache; only `fsync` guarantees it reaches the device. A process crash with `no` or `everysec` loses less than a power loss, because the OS still holds the written bytes after the Redis process dies.

### Multi-part AOF and rewrite

An AOF grows without bound (a counter incremented a million times logs a million commands). **AOF rewrite** (`BGREWRITEAOF`) creates a compact new AOF describing the current state with the minimum commands. Redis runs it automatically when the file doubles (`auto-aof-rewrite-percentage 100`) and exceeds `auto-aof-rewrite-min-size 64mb`.

Since **Redis 7.0** the AOF is **multi-part**, stored in a directory (`appendonlydir`):

- one **base** file (an RDB or AOF snapshot of the state at rewrite time),
- one or more **incremental** files with commands since then,
- a **manifest** listing them.

This removes the old need to buffer writes in memory during rewrite and to hold the whole file during the swap.

### Hybrid persistence (RDB preamble)

`aof-use-rdb-preamble yes` (default since Redis 5.0) makes the rewrite's base part an **RDB** image followed by the incremental AOF commands. Loading is fast (RDB part) while the log keeps recent changes (AOF part). It is the usual choice when you enable AOF.

```mermaid
flowchart LR
  W["Client write"] --> M["Memory"]
  W --> B["AOF buffer"]
  B -->|write| OS["OS page cache"]
  OS -->|"fsync (always/everysec)"| D[("AOF on disk")]
  M -->|"fork and snapshot"| R[("RDB file")]
  D -->|"BGREWRITEAOF"| N[("New base + incr files")]
```

### Corruption, startup and loading

If the AOF is truncated by a crash, `aof-load-truncated yes` (default) loads up to the last valid command and logs a warning. `redis-check-aof --fix` repairs files. On startup, if AOF is enabled Redis loads the **AOF** (as it is more complete) and ignores the RDB. Loading time scales with dataset size; Redis answers `LOADING` errors until done.

### Operational details

- **Disk errors:** with `stop-writes-on-bgsave-error yes` Redis refuses writes if the last background save failed, to warn you. Monitor `rdb_last_bgsave_status` and `aof_last_write_status`.
- **Memory:** forked children use COW; leave headroom. Disable **transparent huge pages**, which inflate COW copies and latency, as Redis warns at startup. Set `vm.overcommit_memory = 1` so `fork` does not fail on low free memory.
- **Disk IO contention:** AOF rewrite and fsync compete; `no-appendfsync-on-rewrite` trades safety for latency during rewrites.
- **Containers and managed services:** persistent volumes must be mounted at the Redis `dir`; managed services (see [[redis-in-production]]) typically offer snapshots and AOF with limits.
- **Durability beyond one machine:** `WAIT numreplicas timeout` blocks until replicas acknowledge a write; `WAITAOF numlocal numreplicas timeout` (Redis 7.2+) blocks until the write is fsynced to the AOF locally and/or on replicas, giving a real durability barrier.

### Choosing a setup

| Use case | Suggested setup |
| --- | --- |
| Pure cache | No persistence (maybe RDB on replica for warm restarts) |
| Cache that is costly to refill | RDB every few minutes, replicas |
| Sessions, queues, counters | AOF `everysec` with RDB preamble, replica, backups |
| Primary data store | AOF `always` or `everysec` plus `WAITAOF`/`WAIT`, replicas in separate zones, tested restores; consider if a durable database is the better fit |

## Explained simply

An **RDB** snapshot is taking a **photograph** of your whiteboard every few minutes: tidy, small and quick to reload, but anything written after the last photo is lost if the board is wiped. **AOF** is a **diary**: every time someone writes on the board, a clerk notes it down. If the board is wiped you replay the diary. A careful clerk puts each note in a safe immediately (`always`, slow); a relaxed one files the notes once a second (`everysec`); a lazy one just leaves them on the desk and trusts the office cleaner (`no`). From time to time the clerk rewrites the diary as a short summary of the current state so it does not fill the building.

## Example

### A balanced config

```text
# redis.conf (Redis 7.x)
dir /var/lib/redis
save 3600 1 300 100 60 10000      # RDB rules
appendonly yes                     # enable AOF
appendfsync everysec               # fsync once per second
aof-use-rdb-preamble yes           # hybrid base file
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
stop-writes-on-bgsave-error yes
```

### Taking and checking a snapshot

```text
127.0.0.1:6379> BGSAVE
Background saving started
127.0.0.1:6379> INFO persistence
# Persistence
loading:0
rdb_changes_since_last_save:0
rdb_bgsave_in_progress:0
rdb_last_save_time:1733650000
rdb_last_bgsave_status:ok
aof_enabled:1
aof_rewrite_in_progress:0
aof_last_bgrewrite_status:ok
aof_last_write_status:ok
127.0.0.1:6379> INFO stats
...
latest_fork_usec:1840
```

`latest_fork_usec` (illustrative value) is how long the last `fork()` blocked the main thread, in microseconds.

### A durable write with WAITAOF

```text
127.0.0.1:6379> SET order:42 paid
OK
127.0.0.1:6379> WAITAOF 1 1 100
1) (integer) 1
2) (integer) 1
```

Reply: number of local fsyncs and replica acknowledgements, both reached within 100 ms. If the counts are lower than requested, treat the write as not yet durable.

### Backing up

```bash
# Copy a consistent RDB; do not copy a file while it is being written
redis-cli --rdb /backups/dump-$(date +%F).rdb   # streams an RDB from a running server
# Restore: stop Redis, place the file as dump.rdb in `dir`, disable appendonly (or provide AOF), start
```

## Pitfalls

- **Assuming `appendonly no` plus restart keeps your data.** Without RDB rules or AOF, restart means empty. Even RDB may be stale.
- **Believing `everysec` is lossless.** You can lose roughly a second, and more if the disk stalls. Use `always`, `WAITAOF` or replication-plus-ack for stricter needs, and know the cost.
- **Copying files from a live disk without a consistent snapshot.** Use `BGSAVE`, `--rdb`, or storage snapshots at a quiet moment; in Redis 7 copy the whole `appendonlydir`.
- **Too little memory headroom for fork and COW.** A heavy write load during `BGSAVE` can trigger OOM kills. Reserve memory (commonly 30 to 50% slack on write-heavy instances) and watch `INFO memory`.
- **Huge heaps with slow forks.** Latency spikes on `fork()`; use smaller shards ([[redis-cluster]]), dedicated replicas for snapshots or off-peak schedules.
- **Not testing restores.** A backup you have never loaded is a hope. Rehearse restore time too; loading 100 GB takes a while.
- **Enabling both persistence modes and expecting RDB to win.** With AOF on, the AOF is loaded at startup.
- **Forgetting replicas are asynchronous.** Persistence on the primary does not protect against failover losing acknowledged writes (see [[redis-replication-sentinel]]).

> **Note:** When switching a running server from RDB-only to AOF, use `CONFIG SET appendonly yes` so Redis builds the first AOF from the data in memory. Editing the config and restarting with AOF enabled but no AOF files can start with an empty dataset, because the AOF is preferred over the RDB at load time.

## Revision questions

<details>
<summary>Explain the difference between RDB and AOF, and the failure each is vulnerable to.</summary>

RDB is a periodic compact point-in-time snapshot made by a forked child; it loads fast and is great for backups but loses all writes since the last snapshot and can cause fork pauses. AOF logs each write command and replays it on restart; durability depends on `appendfsync` (`always`, `everysec`, `no`), but files are larger, loading is slower and the log needs rewriting.

</details>

<details>
<summary>What are the appendfsync options and which would you pick for a session store?</summary>

`always` fsyncs on every write (safest, slowest), `everysec` fsyncs once a second (default, loses about a second at worst), `no` leaves flushing to the OS. For sessions, `everysec` with replicas is a common compromise, because losing a second of session writes is acceptable and throughput stays near in-memory speed.

</details>

<details>
<summary>How does copy-on-write affect memory during BGSAVE or AOF rewrite?</summary>

The forked child shares memory pages with the parent. When the parent writes to a page the OS copies it, so memory grows with the write rate and number of touched pages, potentially approaching twice the dataset. Keep headroom, disable transparent huge pages and monitor `latest_fork_usec` and memory.

</details>

<details>
<summary>What is the AOF rewrite and what changed in Redis 7?</summary>

A rewrite compacts the log into the minimal commands that recreate current state, triggered automatically by growth thresholds or `BGREWRITEAOF`. In Redis 7.0 the AOF became multi-part (base file plus incremental files plus manifest in `appendonlydir`), and with the RDB preamble the base is an RDB image, making rewrites cheaper and loading faster.

</details>

<details>
<summary>How can you make a Redis write durable before acknowledging it to the user?</summary>

Use `appendfsync always`, or issue `WAITAOF numlocal numreplicas timeout` (Redis 7.2+) after the write to wait until it is fsynced locally and on replicas; `WAIT` only confirms replica receipt in memory. Even then, understand failover scenarios, and consider whether a transactional database should be the system of record.

</details>

## Related

- [[redis-replication-sentinel]] for replication, `WAIT` and failover data-loss windows
- [[redis-basics]] for the in-memory model that makes persistence optional
- [[redis-memory-eviction]] for memory limits that interact with fork headroom
- [[redis-in-production]] for backups, monitoring and managed offerings
- [[dbms/recovery-and-wal]] for the write-ahead logging ideas AOF resembles
- [[backend/caching]] for when no persistence at all is the right answer
