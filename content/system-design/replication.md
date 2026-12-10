---
title: "Replication strategies"
summary: "Keeping copies of data on several nodes: leader-follower, multi-leader and leaderless quorums (R+W>N), sync vs async, replication lag anomalies and their fixes, failover and split brain."
parent: null
order: 60
level: intermediate
tags: [system-design, replication, consistency, availability]
updated: 2026-12-09
sources:
  - https://dataintensive.net/
  - https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
  - https://www.postgresql.org/docs/current/high-availability.html
  - https://dev.mysql.com/doc/refman/8.4/en/replication.html
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - https://jepsen.io/consistency
---

## TL;DR

**Replication** keeps copies of the same data on multiple nodes to survive failures, serve reads nearby and scale reads. Three families: **leader-follower** (one node takes writes, followers copy them), **multi-leader** (several nodes take writes, conflicts must be resolved) and **leaderless** (any replica takes writes; correctness comes from **quorums** where R + W > N). Choices of synchronous or asynchronous copying trade durability and consistency against latency and availability. Asynchronous replication causes **replication lag**, which users see as stale or time-travelling reads.

## Explained simply

### The problem, before any jargon

If your data lives on one machine, that machine is a single point of failure. A dead disk loses the data, a reboot takes the site down, and every user in Australia waits for a round trip to a server in Virginia. The obvious fix is to keep **copies** of the same data on several machines. That is **replication**, and each machine holding a copy is a **replica** (also called a **node**).

Copies are easy when data never changes. The hard part is change. When a user edits their profile, every copy must eventually learn about it, and in the meantime some copies are newer than others. A replication strategy answers three questions: who is allowed to accept a change, how the change reaches the other copies, and what a reader sees while the copies disagree.

Replication is not the same as **sharding** (splitting data so each machine holds a different part). With replication, every replica holds the same data.

### The picture to keep in your head

Picture a school with a noticeboard in every building.

- In the simplest setup, only the main office may change notices. Its board is the **leader** (also called primary). The other buildings' boards are **followers** (replicas, secondaries). The office keeps a numbered list of every change it makes, the **replication log**, and sends it to each building, which applies the changes in the same order. This is **leader-follower** replication.
- The office can wait for a building to confirm "pinned it" before telling the teacher "done". That is **synchronous** replication: safe, but one slow building delays everyone. Or it can say "done" at once and send copies afterwards. That is **asynchronous** replication: fast, but if the office burns down before the copies go out, those changes are lost. Waiting for just one building and sending the rest later is **semi-synchronous**.
- A building's board that has not yet received the latest changes is behind. How far behind is the **replication lag**. If changes stop, every board eventually catches up, which is called **eventual consistency**.
- If the office closes, one building must take over as the new office. That is **failover**: noticing the failure, choosing a new leader (**election**), and telling everyone. If two buildings both believe they are the office and post different notices, you have **split brain**.
- In a **multi-leader** school, each building may change its own board and they exchange changes later. Two buildings can edit the same notice differently at the same time: a **write conflict** that someone must resolve.
- In a **leaderless** school, there is no office. You tell an update to several buildings and, when reading, ask several buildings. **N** is how many buildings keep each notice, **W** is how many must confirm a write, and **R** is how many you ask on a read. If **W + R > N**, the buildings you ask always include at least one that confirmed the latest write. That overlap is called a **quorum**.

Where the analogy breaks: real "buildings" can be slow without being dead, and a timeout cannot tell the difference. That is why failover sometimes promotes a new leader while the old one is still alive, and why split brain is a real risk.

### Step by step: a leaderless write and read with N = 3, W = 2, R = 2

The key `x` holds version 1 (value 4) on replicas 1, 2 and 3. Replica 3 is briefly down.

1. The client writes `x = 5` (version 2) to all three replicas.
2. Replicas 1 and 2 acknowledge. That is 2 confirmations, which meets W = 2, so the write succeeds. Replica 3 missed it.
3. Replica 3 comes back, still holding version 1.
4. A client reads `x`, asking R = 2 replicas. Suppose it asks replicas 2 and 3.
5. Replica 2 answers version 2 (value 5). Replica 3 answers version 1 (value 4).
6. The client keeps the higher version: value 5. Because 2 + 2 = 4 is greater than 3, at least one of the two replicas asked must have confirmed the write.
7. The coordinator writes version 2 back to replica 3. That is **read repair**.

| After step | Replica 1 | Replica 2 | Replica 3 | Read result |
| --- | --- | --- | --- | --- |
| Start | v1 = 4 | v1 = 4 | v1 = 4 (down) | |
| 2 | v2 = 5 | v2 = 5 | v1 = 4 | |
| 6 | v2 = 5 | v2 = 5 | v1 = 4 | 5 |
| 7 | v2 = 5 | v2 = 5 | v2 = 5 | |

Now change to W = 1, R = 1. Then 1 + 1 = 2 is not greater than 3, and a read that happens to ask only replica 3 returns the old value 4. Faster and more available, but stale reads become possible.

### Step by step: lag that a user can see

With an asynchronous leader and followers:

1. Ana changes her display name. The write goes to the leader, which says "ok".
2. She refreshes. The read goes to a follower that is 2 seconds behind. She sees her old name and thinks the save failed.

This is a **read-your-writes** violation. Fixes: read data the user just changed from the leader, or remember the log position of her write and only read from followers that have reached it. A second anomaly, **monotonic reads**, is when two refreshes hit different followers and a new comment appears, then vanishes. The fix is to pin each user to one replica.

### Why failover is dangerous

With asynchronous replication, the newest follower may still be missing the old leader's last acknowledged writes. Promoting it silently discards them. And if the old leader comes back still thinking it is in charge, both accept writes. Systems prevent this with **fencing** (storage rejects writes carrying an outdated leader token) and by requiring a majority vote to become leader, so only one side of a network split can win.

### How you will use this

- A single-region relational app: one leader, a synchronous or semi-synchronous standby for failover, async read replicas for scale.
- "I saved it but it did not change": suspect replication lag before suspecting the code.
- Cassandra and similar stores: pick consistency per request (`ONE`, `QUORUM`, `ALL`) knowing the W + R > N rule.
- Writes from several regions or offline devices: multi-leader, with a conflict plan (one home region per record, merge rules, or CRDTs) rather than "last write wins".
- In interviews, always say what happens to acknowledged writes when the leader dies.

## Core idea

### Why replicate

1. **Availability**: if one node dies, another serves.
2. **Durability**: data survives disk and machine loss.
3. **Read scalability**: spread reads over replicas.
4. **Latency**: put replicas near users in other regions.

Replication is not partitioning ([[sharding-partitioning]]): every replica holds the **same** data. The hard part is keeping replicas consistent when data changes, nodes fail and the network misbehaves.

### Leader-follower (primary-replica) replication

One replica is the **leader** (primary, master). All writes go to it. It appends changes to a **replication log** and sends them to **followers** (replicas, secondaries, standbys), which apply them in the same order. Reads can go to the leader or followers.

```mermaid
flowchart LR
  C["Client writes"] --> L["Leader"]
  L -->|"replication log"| F1["Follower 1"]
  L -->|"replication log"| F2["Follower 2"]
  R1["Client reads"] --> F1
  R2["Client reads"] --> F2
```

Used by PostgreSQL streaming replication, MySQL, MongoDB replica sets (primary and secondaries with elections), Redis replication, SQL Server Always On, Kafka partitions and many others.

#### What is in the log

| Method | What is shipped | Notes |
| --- | --- | --- |
| **Statement-based** | The SQL statements | Breaks with non-determinism (`NOW()`, `RAND()`, auto-increment order); mostly legacy |
| **Write-ahead log (WAL) shipping** | Low-level disk block changes | Exact physical replica; tied to storage engine version (PostgreSQL physical streaming replication) |
| **Logical (row-based) log** | Row-level change events | Version-flexible, enables replication across versions and into other systems, CDC (PostgreSQL logical replication, MySQL row-based binlog) |
| **Trigger or application based** | Custom | Flexible but more error-prone |

#### Synchronous vs asynchronous

- **Synchronous**: the leader waits for a follower to confirm before acknowledging the write to the client. Durable up to the number of synced nodes, but one slow or dead follower stalls writes.
- **Asynchronous**: the leader acknowledges immediately and ships changes in the background. Fast and tolerant of slow followers, but writes acknowledged to the client can be **lost** if the leader dies before they replicate.
- **Semi-synchronous**: wait for one follower (or a quorum) and replicate to the rest asynchronously. Common compromise (MySQL semi-sync, PostgreSQL `synchronous_commit` with `synchronous_standby_names`, MongoDB write concern `w: "majority"`).

| Mode | Write latency | Data loss on leader crash | Blocks if follower down |
| --- | --- | --- | --- |
| Async | Lowest | Possible (recent writes) | No |
| Semi-sync (1 follower) | One round trip | None if the synced follower survives | Mitigated by switching to another |
| Fully sync (all) | Highest | None | Yes |
| Quorum/majority | One round trip to majority | None for committed writes | No (while majority is up) |

Most production setups choose async for cross-region replicas and semi-sync or quorum within a region. Consensus-based systems (Raft, Paxos) are effectively quorum-synchronous with automatic leader election; see [[consensus-raft]].

#### Adding a follower

Take a consistent snapshot of the leader (tied to a log position), copy it to the new node, then stream all changes since that position until caught up. This is how new replicas are built without locking the leader.

### Replication lag and its anomalies

With async replication followers trail the leader by milliseconds normally, but seconds or minutes under load, a long query on the follower, or network trouble. This **replication lag** gives **eventual consistency**: if writes stop, followers converge. During lag, users can see strange behaviour. Three classic anomalies and their fixes:

#### 1. Read-your-writes violation

A user updates their profile (write to leader), refreshes (read from a lagging follower) and sees the old value.

Fixes (**read-your-writes** consistency):

- Read **your own recently modified data from the leader**: for example any data the user edited in the last minute, or any user-owned data (their profile) always from the leader.
- **Track the write position** (log sequence number, GTID, timestamp) in the session and serve reads only from followers that have caught up to it, or wait or fall back to the leader.
- Route to the same region or datacentre for cross-device consistency; this is harder when the user uses several devices.

#### 2. Monotonic reads violation

A user refreshes twice. The first read hits a fresh follower and shows a new comment; the second hits a lagging follower and the comment vanishes: **time moving backwards**.

Fix: **monotonic reads**: each user always reads from the same replica (hash the user id to choose it), or track the highest position seen and only read from replicas at or beyond it.

#### 3. Consistent prefix reads violation

Causally related writes arrive out of order on different shards: an observer sees the answer before the question. This is mostly a problem in sharded databases where partitions replicate independently. Fix: **consistent prefix reads**: write causally related data to the same partition, or use causal-tracking mechanisms.

```mermaid
sequenceDiagram
  participant U as User
  participant L as Leader
  participant F as Lagging follower
  U->>L: write profile name = Ana
  L-->>U: ok
  L-)F: replicate (delayed)
  U->>F: read profile
  F-->>U: old name (stale)
  F->>F: replication applied
  U->>F: read profile
  F-->>U: Ana
```

See [[consistency-models]] for the formal ladder (linearizable, sequential, causal, eventual) and [[backend/distributed-systems-cap]] for CAP and PACELC.

### Failover

When the leader fails, a follower must be **promoted**. Steps:

1. **Detect** failure, usually by missed heartbeats and a timeout. A short timeout causes false failovers (a GC pause or network blip); a long one prolongs the outage.
2. **Elect** a new leader: the most up-to-date follower is best (Raft, Sentinel, Patroni, MongoDB elections, or a human).
3. **Reconfigure** clients and followers to use the new leader; the old leader, if it returns, must **step down** and become a follower.

Problems:

- **Lost writes (async)**: the new leader may lack the old leader's last acknowledged writes. They are discarded, which can also violate external expectations (for example reused auto-increment ids that were already exposed elsewhere).
- **Split brain**: two nodes both believe they are leader and accept writes, diverging data. Prevent with **fencing** (STONITH, fencing tokens so storage rejects writes from the stale leader), quorum-based elections (a leader needs a majority, so only one side of a partition can have one), and leases. See [[consensus-raft]].
- **Cascading load**: promoting an overloaded replica or doing a thundering reconnect can crash the new leader.

Managed services (RDS Multi-AZ, Aurora, Cloud SQL HA, Atlas) automate this and typically fail over in tens of seconds to a few minutes. For Redis see [[redis/redis-replication-sentinel]]; for Postgres tooling see [[databases/postgresql]].

### Multi-leader replication

Several nodes accept writes and replicate to each other, typically one leader per datacentre or one per device (an offline-capable app, a collaborative editor).

```mermaid
flowchart LR
  A["Leader: Europe"] <-->|"async"| B["Leader: US"]
  B <-->|"async"| C["Leader: Asia"]
  A <-->|"async"| C
```

Benefits: local write latency in each region, tolerance of a datacentre outage and of inter-region network problems (each region keeps working), natural fit for offline clients.

Cost: **write conflicts**. Two leaders update the same row concurrently; each accepted it, so merging is required.

Conflict handling strategies:

| Strategy | Idea | Risk |
| --- | --- | --- |
| **Avoid** | Route all writes for a record through one leader (home region per user) | No conflicts, but a region failure needs re-homing |
| **Last write wins (LWW)** | Highest timestamp wins | Silent data loss; clocks skew ([[consistency-models]]) |
| **Merge values** | Union or custom merge (shopping cart as set) | Deletes need tombstones |
| **Application-level resolution** | Store siblings, let the app or user decide (Dynamo cart, CouchDB) | More code |
| **CRDTs** (conflict-free replicated data types) | Data structures whose merge is commutative, associative and idempotent (counters, sets, text) | Limited data models, metadata growth; see [[realtime/collaborative-editing]] |
| **Operational transformation** | Transform concurrent operations | Complex; used in some editors |

Other pitfalls: auto-increment keys, unique constraints and triggers behave badly across leaders, and topologies like circular or star ones can reorder or lose changes if a link fails. Use multi-leader only when you need multi-region writes or offline operation; it is notoriously subtle. Examples: MySQL group replication in multi-primary mode, PostgreSQL BDR/pglogical based tooling, CouchDB, Cosmos DB multi-region writes, DynamoDB global tables (last-writer-wins by default).

### Leaderless replication and quorums

In **leaderless** (Dynamo-style) systems, any replica accepts writes. The client, or a **coordinator** node, sends each write to N replicas and reads from several, using quorums to get consistency. Examples: Amazon Dynamo (paper), Cassandra, Riak, ScyllaDB, Voldemort.

Parameters: **N** replicas per key, **W** replicas that must acknowledge a write, **R** replicas queried on a read.

> **Quorum rule**: if **W + R > N**, every read set overlaps every write set in at least one replica, so a read sees the latest acknowledged write (assuming no concurrent write or failure mid-way and correct version comparison).

| N | W | R | Properties |
| --- | --- | --- | --- |
| 3 | 2 | 2 | Common default. Tolerates 1 node down for both reads and writes |
| 3 | 3 | 1 | Fast reads, writes fail if any node is down |
| 3 | 1 | 3 | Fast writes, reads need all |
| 3 | 1 | 1 | W+R = 2, not greater than 3: fast and available, but stale reads possible (eventual) |
| 5 | 3 | 3 | Tolerates 2 failures |

Tunable consistency: Cassandra offers consistency levels per request (`ONE`, `QUORUM`, `LOCAL_QUORUM`, `ALL`).

```mermaid
sequenceDiagram
  participant C as Client
  participant N1 as Replica 1
  participant N2 as Replica 2
  participant N3 as Replica 3
  C->>N1: write x=5 (v2)
  C->>N2: write x=5 (v2)
  C->>N3: write x=5 (v2)
  N1-->>C: ack
  N2-->>C: ack (W=2 reached)
  Note over N3: missed the write (down)
  C->>N2: read x
  C->>N3: read x
  N2-->>C: x=5 (v2)
  N3-->>C: x=4 (v1)
  C->>N3: read repair writes v2
```

#### Keeping replicas in sync

- **Read repair**: when a read finds a stale replica, the coordinator writes the newer value back.
- **Hinted handoff**: if a replica is down, another node stores the write as a hint and delivers it when the replica returns. With **sloppy quorums**, writes may be accepted by nodes outside the key's normal replica set during failures, improving availability but weakening the quorum guarantee.
- **Anti-entropy**: background process compares replicas (using **Merkle trees**, hash trees that quickly identify differing ranges) and repairs differences (Cassandra `nodetool repair`).

#### Detecting concurrency

Replicas must know whether one write supersedes another or they are concurrent. Last-write-wins uses timestamps (loses data under clock skew or ties). **Version vectors** (or vector clocks) track per-replica counters to detect true concurrency, producing siblings to merge. Cassandra uses per-cell timestamps (LWW); Riak and the original Dynamo used vector clocks.

#### Why quorums are not linearizability

Even with W + R > N, edge cases give stale or inconsistent reads: sloppy quorums, concurrent writes resolved by LWW and clock skew, a write that succeeded on fewer than W replicas (it is reported failed but may still appear later and is not rolled back), restoring from stale backups, and non-atomic read repair. Treat leaderless quorums as "usually strong, formally eventual" unless using lightweight transactions or consensus (Cassandra LWT uses Paxos).

### Choosing a replication strategy

| Need | Fit |
| --- | --- |
| Single region, strong consistency, relational | Leader-follower (sync or semi-sync) |
| Read scaling, tolerates slight staleness | Leader with async read replicas |
| Multi-region low-latency writes, tolerates conflicts | Multi-leader or leaderless with conflict resolution |
| Always-writable, partition tolerant, high availability | Leaderless quorums |
| Strong consistency with automatic failover | Consensus replication (Raft or Paxos): CockroachDB, etcd, Spanner, TiDB, MongoDB (with majority concern) |

## Example

### 1. PostgreSQL streaming replication (configuration sketch)

```bash
# On the primary: postgresql.conf
wal_level = replica
max_wal_senders = 10
synchronous_standby_names = 'ANY 1 (replica1, replica2)'   # quorum commit: wait for any 1
synchronous_commit = on

# On a new replica (PostgreSQL 12+): create it from a base backup of the primary
$ pg_basebackup -h primary.internal -U replicator -D /var/lib/postgresql/data -R
# -R writes standby.signal and primary_conninfo (connection password via $PGPASSFILE / env, not inline)

# Check lag on the primary
$ psql -c "SELECT client_addr, state, sync_state, replay_lag FROM pg_stat_replication;"
 client_addr |   state   | sync_state | replay_lag
-------------+-----------+------------+------------
 10.0.0.12   | streaming | quorum     | 00:00:00.004
 10.0.0.13   | streaming | quorum     | 00:00:00.011
```

With `ANY 1`, a commit waits for one of the two standbys, so a single follower being down does not block writes.

### 2. Read-your-writes with a position token (Python sketch)

```python
import time

class Router:
    def __init__(self, leader, followers):
        self.leader, self.followers = leader, followers
        self.last_write_lsn = {}              # user_id -> log position of their latest write

    def write(self, user_id, sql, args):
        lsn = self.leader.execute_returning_lsn(sql, args)
        self.last_write_lsn[user_id] = lsn
        return lsn

    def read(self, user_id, sql, args):
        needed = self.last_write_lsn.get(user_id, 0)
        for f in self.followers:
            if f.replayed_lsn() >= needed:    # follower has caught up to this user's last write
                return f.query(sql, args)
        return self.leader.query(sql, args)   # none caught up: fall back to leader
```

The session carries the log position of its last write. Followers are used only if they have replayed at least that far, which gives read-your-writes without sending all reads to the leader. (Real systems expose this as LSN in PostgreSQL, GTID in MySQL, causal consistency sessions with `afterClusterTime` in MongoDB.)

### 3. Quorum arithmetic (worked)

```text
N=5 replicas per key, W=3, R=3  (W+R=6 > 5)
 - Write succeeds when 3 of 5 acknowledge. Up to 2 nodes may be down.
 - Read asks 3; any 3-set intersects any 3-set of the writers in >= 1 node (since 3+3-5 = 1).
 - Latency is driven by the 3rd-fastest replica, not the slowest (hides stragglers).

Availability if each node is up 99% independently:
 P(at least 3 of 5 up) = 1 - P(<=2 up) ~ 0.99999 -> about 5 nines for quorum operations
vs. a single node at 99%.
```

(Independence is an optimistic assumption; correlated failures such as a shared rack, bad deploy or zone outage reduce this a lot.)

### 4. Failover decision sketch

```text
Leader heartbeats missed for 10 s -> 3 of 5 monitors agree (quorum) -> mark failed
Pick follower with highest log position (least data loss)
Fence the old leader (revoke its lease / block its storage) BEFORE promoting
Promote, repoint clients, reconfigure other followers, old leader rejoins as follower
```

## Pitfalls

- **Assuming async followers are current.** Reads from replicas may be stale. Decide per endpoint what staleness is acceptable and route accordingly.
- **Silent loss on failover.** Acknowledged-but-unreplicated writes vanish with async replication. Use semi-sync or quorum commit for data you cannot lose.
- **Split brain.** Automatic failover without fencing or quorum leads to two leaders. Test partitions deliberately.
- **Too-short failover timeouts.** GC pauses and network blips trigger needless failovers that cause outages themselves.
- **Last-write-wins in multi-leader or leaderless setups.** It discards concurrent writes and depends on synchronised clocks. Prefer merge, CRDTs or avoid conflicts by routing.
- **Mistaking W + R > N for strong consistency.** Sloppy quorums, clock-based conflict resolution and partial writes can still yield stale reads.
- **Replica capacity planning.** If failing over to a follower that is smaller or already saturated with reads, it cannot take full traffic. Size for N-1.
- **Replication is not backup.** A bad `DROP TABLE` or corruption replicates instantly. Keep point-in-time backups ([[backend/databases-relational]]).

> **Note:** "Strong consistency" claims depend on configuration. For example, MongoDB replica sets can lose acknowledged writes on failover unless write concern is `majority`, and Cassandra reads at `ONE` may be stale. Always state the exact settings behind a consistency claim.

## Revision questions

<details>
<summary>Explain leader-follower replication and the difference between sync and async replication.</summary>

All writes go to the leader, which ships a replication log to followers that apply changes in order. Synchronous replication waits for follower acknowledgement before confirming, giving durability but blocking if a follower stalls. Asynchronous confirms immediately, which is fast but can lose recent writes if the leader fails. Semi-sync or quorum commit is the usual compromise.

</details>

<details>
<summary>What is replication lag and which anomalies does it cause? How do you fix each?</summary>

Followers lag behind the leader in async systems. Read-your-writes is broken when a user cannot see their own update (read recent own data from the leader or use position tokens). Monotonic reads is broken when successive reads hit replicas of different freshness (pin a user to one replica or track positions). Consistent prefix reads is broken when causally related writes appear out of order across partitions (co-locate related data or use causal ordering).

</details>

<details>
<summary>In a Dynamo-style system with N=3, what do W=2, R=2 guarantee, and what do they not?</summary>

W + R = 4 > 3, so every read quorum overlaps every write quorum in at least one replica, and the system tolerates one replica down for both operations. It does not make the system linearizable: sloppy quorums, last-write-wins conflict resolution under clock skew, partially failed writes and concurrent writes can still produce stale or inconsistent reads.

</details>

<details>
<summary>What is split brain and how do you prevent it?</summary>

Two nodes both act as leader and accept conflicting writes, usually after a network partition or a false failure detection. Prevent it with majority-based leader election (only one partition can hold a majority), leases, and fencing so a deposed leader cannot write (fencing tokens checked by storage, or STONITH). Consensus protocols such as Raft embed these.

</details>

<details>
<summary>When would you choose multi-leader replication and how do you handle conflicts?</summary>

For multi-region deployments needing local write latency and resilience to inter-region outages, and for offline-capable clients. Handle conflicts by avoiding them (single home leader per record), merging (CRDTs, set unions), or application-level resolution; last-write-wins is simple but loses data. It adds significant complexity, so prefer single-leader unless required.

</details>

<details>
<summary>Walk through what happens when a leader crashes in an asynchronously replicated system.</summary>

Followers detect missed heartbeats after a timeout, an election picks the most up-to-date follower, clients are redirected and remaining followers re-attach. Writes the old leader acknowledged but had not replicated are lost, and if the old leader returns it must be fenced and demoted, discarding or reconciling its extra writes. Choosing the timeout balances false positives against outage length.

</details>

## Related

- [[consistency-models]] for linearizability, causal and eventual consistency
- [[consensus-raft]] for leader election and replicated logs with majorities
- [[sharding-partitioning]] for combining replication with partitioning
- [[backend/distributed-systems-cap]] for CAP and PACELC trade-offs
- [[redis/redis-replication-sentinel]] for replication and failover in Redis
- [[databases/postgresql]] for PostgreSQL replication in practice
- [[design-key-value-store]] for a Dynamo-style leaderless design
- [[backend/database-scaling]] for read replicas in the scaling path
