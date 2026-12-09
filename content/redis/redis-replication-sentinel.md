---
title: "Replication and Sentinel"
summary: "Redis asynchronous primary-replica replication, PSYNC partial resync, the WAIT command, and how Sentinel monitors and fails over, including the split-brain and data-loss windows you must plan for."
parent: null
order: 60
level: advanced
tags: [redis, replication, sentinel, high-availability, failover]
updated: 2026-12-08
sources:
  - https://redis.io/docs/latest/operate/oss_and_stack/management/replication/
  - https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/
  - https://redis.io/docs/latest/commands/wait/
  - https://redis.io/docs/latest/commands/psync/
  - https://valkey.io/topics/sentinel/
---

## TL;DR

Redis replication copies a **primary** (master) to one or more **replicas** asynchronously: the primary acknowledges writes before replicas have them. Replicas give read scale-out and a failover target. **Sentinel** is a separate set of monitor processes that detect a dead primary by quorum, elect a leader, promote the best replica and tell clients where the new primary is. Because replication is asynchronous, a failover can lose acknowledged writes; `WAIT` and `min-replicas-to-write` shrink but do not eliminate that window.

## Core idea

### Asynchronous primary-replica replication

Configure a replica with `REPLICAOF host port` (config or command; the older name `SLAVEOF` is deprecated). The replica connects, receives the dataset, then receives a continuous stream of every write command the primary executes.

Key properties:

- **Asynchronous by default.** The primary replies `OK` to the client immediately and ships the command to replicas afterwards, so replicas lag by some milliseconds.
- **Replicas are read-only** by default (`replica-read-only yes`) and can serve reads, which may return **stale** data.
- **Chaining:** replicas can have their own replicas (replica trees) to reduce primary load.
- **Non-blocking on the primary side:** the primary keeps serving while replicas sync.
- Replicas persist or not independently of the primary; a common pattern is to enable RDB/AOF only on replicas so the primary is not slowed (see [[redis-persistence]]). If the primary restarts empty and its replicas follow it, they all become empty, so persistence or an orchestrator is needed.
- Replication also transmits expiry: the primary sends explicit `DEL` when a key expires, so replicas do not expire keys independently (they hide logically expired keys from reads).

### Synchronisation: full resync and PSYNC

When a replica connects it sends `PSYNC <replid> <offset>`. Two identifiers make this work:

- the **replication ID**, a random id for a dataset history, and
- the **replication offset**, a byte counter of the replication stream.

The primary keeps a **replication backlog** (`repl-backlog-size`, default 1 MB, a circular buffer of recent writes).

```mermaid
flowchart TD
  A["Replica sends PSYNC replid offset"] --> B{"Same history and offset in backlog?"}
  B -->|yes| C["Partial resync: send only missing commands"]
  B -->|no| D["Full resync"]
  D --> E["Primary forks and creates RDB"]
  E --> F["Send RDB to replica (disk or diskless)"]
  F --> G["Buffer new writes meanwhile"]
  G --> H["Replica loads RDB then applies buffered writes"]
  C --> I["Streaming live commands"]
  H --> I
```

- **Partial resynchronisation** (PSYNC2, Redis 4.0+) lets a replica that briefly disconnected, or that was just promoted, catch up from the backlog without a full copy.
- **Full resynchronisation** requires an RDB snapshot: the primary forks, writes the RDB (to disk, or **diskless** straight to the replica socket, `repl-diskless-sync yes` is the default since Redis 7.0), buffers writes during the transfer and sends them afterwards. This costs CPU, memory (fork COW) and network. Size the backlog for the longest disconnection you want to tolerate with a partial resync, for example `repl-backlog-size 256mb` on busy instances.
- If the replica's output buffer limit (`client-output-buffer-limit replica`) is exceeded during sync, the link drops and the sync restarts: a loop that needs larger limits.

### Consistency and the WAIT command

Because replication is asynchronous, an acknowledged write can disappear if the primary crashes before the write reaches replicas. Mitigations:

| Mechanism | Effect | Limits |
| --- | --- | --- |
| `WAIT numreplicas timeout` | Blocks the client until at least N replicas have **acknowledged receiving** all earlier writes of this connection, or the timeout fires. Returns the number of replicas that acked. | Replicas ack in memory, not on disk. Does not make the system strongly consistent: a failover may still elect a replica that was not among the acknowledgers. |
| `WAITAOF numlocal numreplicas timeout` (7.2+) | Waits for fsync to AOF locally and/or on replicas | Requires AOF enabled |
| `min-replicas-to-write N` and `min-replicas-max-lag S` | Primary refuses writes if fewer than N replicas are connected with lag at most S seconds | Reduces the loss window, sacrifices availability |

Even with `WAIT`, Redis is **not a CP system**; it offers best-effort consistency with a bounded loss window. Compare consistency models in [[system-design/consistency-models]] and replication fundamentals in [[system-design/replication]].

### Sentinel: automatic failover

Replication alone does not heal: if the primary dies, nothing promotes a replica. **Redis Sentinel** is a distributed system of Sentinel processes (run **at least three**, on separate failure domains) that provides:

1. **Monitoring** of primaries and replicas.
2. **Notification** (hooks and Pub/Sub events).
3. **Automatic failover:** promote a replica and reconfigure the others.
4. **Service discovery:** clients ask Sentinels for the current primary address.

How failure detection works:

- Each Sentinel pings the primary. If there is no valid reply within `down-after-milliseconds` (default 30,000 ms), that Sentinel marks it **SDOWN** (subjectively down).
- It asks other Sentinels. When at least **quorum** Sentinels agree, the primary is **ODOWN** (objectively down). Quorum only decides failure detection.
- The failover needs a **majority of all Sentinels** to authorise it: Sentinels hold a **leader election** (Raft-like, using a monotonically increasing **configuration epoch**) and the winner executes the failover.
- The leader selects the best replica by: not too disconnected, lowest `replica-priority`, largest **replication offset** (most data), then smallest run ID. It sends `REPLICAOF NO ONE` to the chosen replica, waits for it to become primary, then points the other replicas at it (`parallel-syncs` controls how many resync at once, default 1).
- The new configuration, tagged with a higher epoch, spreads to all Sentinels; the highest epoch wins, so the old primary, when it returns, is turned into a replica.

```mermaid
sequenceDiagram
  participant S1 as Sentinel 1
  participant S2 as Sentinel 2
  participant S3 as Sentinel 3
  participant P as Primary
  participant R as Replica
  S1->>P: PING (no reply)
  Note over S1: marks SDOWN
  S1->>S2: is primary down?
  S2-->>S1: yes
  Note over S1: quorum reached, ODOWN
  S1->>S2: request vote (new epoch)
  S2-->>S1: vote granted
  S1->>R: REPLICAOF NO ONE
  S1->>S3: new primary announced
```

Clients must be **Sentinel-aware**: they connect to Sentinels, call `SENTINEL get-master-addr-by-name mymaster`, and reconnect on `+switch-master` events (most libraries such as redis-py, ioredis and Lettuce support this). Sentinel does **not** shard data: for datasets exceeding one node use [[redis-cluster]], which has its own built-in failover.

### Failure modes and data-loss windows

| Scenario | What happens | Data at risk |
| --- | --- | --- |
| Primary crashes, replica lagged | Failover promotes replica missing last writes | Unreplicated writes (typically ms to seconds) |
| Network partition: primary isolated with some clients | Majority side elects new primary; old primary still accepts writes from clients on its side until it learns | Writes to the old primary are discarded when it rejoins as replica |
| Sentinel loses quorum or majority | No failover happens | Availability only |
| Flapping | `down-after-milliseconds` too low causes needless failovers | Brief unavailability, loss |

The split-brain risk can be bounded with `min-replicas-to-write 1` and `min-replicas-max-lag 10`: an isolated primary without replicas stops accepting writes after the lag threshold. Ensure Sentinels are not co-located with only one side of a partition: the classic two-Sentinel-on-the-primary-box setup fails exactly when you need it.

### Terminology and Valkey

Older docs say master and slave; current Redis and Valkey docs use **primary** and **replica** (`SENTINEL MASTERS` and `sentinel monitor mymaster` still use "master" in names). Sentinel exists in both Redis and Valkey with the same model.

## Explained simply

The primary is a **chef** who shouts every order to a **line of apprentices** (replicas) who copy it down. The chef never waits for them to finish writing, so if the chef collapses, the last few orders may exist only in the chef's head. `WAIT` is the chef asking "did at least two of you hear that?" before telling the customer the order is confirmed. **Sentinels** are the restaurant's **night-watch committee**: if three guards agree the chef has stopped responding, they hold a vote, appoint the apprentice who wrote down the most orders as the new chef, and tell all the waiters (clients) who the chef is now. Two guards in the same room are no good: if the room floods, there is no committee.

## Example

### Set up a replica

```text
# On the replica
127.0.0.1:6380> REPLICAOF 127.0.0.1 6379
OK
127.0.0.1:6380> INFO replication
# Replication
role:slave
master_host:127.0.0.1
master_port:6379
master_link_status:up
master_last_io_seconds_ago:0
slave_repl_offset:2860
```

(`role:slave` is the literal INFO field value in many versions even though docs say replica.)

### Primary view and WAIT

```text
127.0.0.1:6379> INFO replication
# Replication
role:master
connected_slaves:1
slave0:ip=127.0.0.1,port=6380,state=online,offset=2860,lag=0
master_replid:8c1f...
master_repl_offset:2860
repl_backlog_size:1048576
127.0.0.1:6379> SET invoice:7 paid
OK
127.0.0.1:6379> WAIT 1 100
(integer) 1
```

`WAIT 1 100` returned 1: one replica acknowledged within 100 ms. If it returned 0 you should treat the write as at risk.

### A minimal sentinel.conf (three instances use the same file shape)

```text
port 26379
sentinel monitor mymaster 10.0.0.10 6379 2      # name, primary address, quorum
sentinel down-after-milliseconds mymaster 5000  # SDOWN after 5 s of silence
sentinel failover-timeout mymaster 60000
sentinel parallel-syncs mymaster 1
sentinel auth-pass mymaster $REDIS_PASSWORD     # use an env substitution in your deployment tooling
```

With 3 Sentinels and quorum 2, failure detection needs two agreeing, and failover needs a majority (2 of 3).

### Client discovery (Python)

```python
import os
from redis.sentinel import Sentinel

sentinel = Sentinel(
    [("10.0.0.21", 26379), ("10.0.0.22", 26379), ("10.0.0.23", 26379)],
    socket_timeout=0.5,
    password=os.environ["REDIS_PASSWORD"],
)
primary = sentinel.master_for("mymaster", socket_timeout=0.5)   # follows failovers
replica = sentinel.slave_for("mymaster", socket_timeout=0.5)    # read-only, may be stale

primary.set("greeting", "hello")
print(replica.get("greeting"))   # may print None right after the write because of lag
```

## Pitfalls

- **Treating replicas as consistent read copies.** Reads from replicas can be stale; read-your-writes needs the primary or `WAIT`.
- **Running one or two Sentinels.** You need at least three, in independent failure domains, with quorum no higher than a majority.
- **Believing `WAIT` makes writes durable or linearizable.** It confirms in-memory receipt by replicas at that moment; a failover can still promote a node without the write.
- **Undersized replication backlog.** A short network blip then forces a costly full resync (fork, RDB, network). Size `repl-backlog-size` for outage length times write rate.
- **Persistence off on the primary with automatic restart.** A restarted empty primary can wipe all replicas that resync from it. Keep persistence enabled or prevent auto-restart without data.
- **`down-after-milliseconds` too low.** GC pauses, fork stalls or slow commands trigger false failovers; too high delays recovery.
- **Clients with hard-coded primary addresses.** After failover they keep writing to a demoted node (which rejects writes or discards them). Use Sentinel-aware clients and test failover.
- **Expecting Sentinel to scale writes or memory.** It is high availability only; use Cluster to shard.

> **Note:** Failover is a probabilistic recovery tool, not a guarantee. Always rehearse it (`SENTINEL FAILOVER mymaster` in a test environment), measure client reconnection time, and design applications to be idempotent across the window where acknowledged writes can be lost.

## Revision questions

<details>
<summary>Why can a Redis failover lose acknowledged writes, and how do you reduce the risk?</summary>

Replication is asynchronous: the primary acks the client before replicas receive the command. If it dies in that gap, the promoted replica lacks the write. Reduce it with `WAIT` (or `WAITAOF`) on critical writes, `min-replicas-to-write` plus `min-replicas-max-lag` so an isolated primary stops accepting writes, small replication lag, and idempotent application logic. It cannot be eliminated.

</details>

<details>
<summary>Explain PSYNC and when a full resync happens.</summary>

A replica sends its replication ID and offset. If the primary recognises the history and still has the missing bytes in the replication backlog, it sends only those (partial resync). Otherwise (unknown ID, offset outside the backlog, brand new replica) it does a full resync: fork, produce an RDB, ship it, then stream buffered writes. A larger backlog avoids full resyncs after brief disconnections.

</details>

<details>
<summary>What is the difference between SDOWN and ODOWN, and between quorum and majority in Sentinel?</summary>

SDOWN is a single Sentinel's opinion that the primary is unreachable; ODOWN is reached when at least `quorum` Sentinels agree. Quorum only governs failure detection. To actually start a failover, a Sentinel must be elected leader by a majority of all configured Sentinels using an epoch-based vote.

</details>

<details>
<summary>How does Sentinel choose which replica to promote?</summary>

It excludes replicas disconnected from the primary for too long, then prefers the lowest `replica-priority` (0 means never promote), then the replica with the highest replication offset (most data), then the lexicographically smaller run ID.

</details>

<details>
<summary>Describe a split-brain scenario with Sentinel and how to limit damage.</summary>

If the primary and some clients are partitioned from the Sentinels' majority, the majority promotes a replica while the old primary keeps accepting writes from its isolated clients. When the partition heals, the old primary becomes a replica and discards those writes. Set `min-replicas-to-write` and `min-replicas-max-lag` so the isolated primary stops accepting writes after a short period, and place Sentinels so a majority is reachable by most clients.

</details>

<details>
<summary>When would you use Sentinel versus Redis Cluster?</summary>

Sentinel provides high availability for a single dataset on one primary (replicas for failover and reads). Cluster shards data across many primaries by hash slot and has built-in failover. Use Sentinel when the data fits in one node and you need simplicity and multi-key operations; use Cluster when you need to scale memory or write throughput beyond one node.

</details>

## Related

- [[redis-persistence]] for RDB and AOF, the basis of full resync and durability
- [[redis-cluster]] for sharding with built-in replication and failover
- [[redis-in-production]] for managed HA, monitoring and client configuration
- [[system-design/replication]] for leader-follower replication concepts
- [[system-design/consensus-raft]] for leader election ideas Sentinel borrows
- [[system-design/consistency-models]] for what asynchronous replication does and does not guarantee
- [[backend/distributed-systems-cap]] for the availability versus consistency trade-off
