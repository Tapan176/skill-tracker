---
title: "Distributed databases"
summary: "Spreading a database across machines: fragmentation and sharding, replication models, distributed query processing, two-phase and three-phase commit, Paxos/Raft, consistency trade-offs, and NewSQL systems like Spanner and CockroachDB."
parent: null
order: 110
level: advanced
tags: [dbms, distributed, replication, two-phase-commit]
updated: 2026-12-08
sources:
  - https://research.google.com/archive/spanner-osdi2012.pdf
  - https://www.cockroachlabs.com/docs/stable/architecture/overview
  - https://www.postgresql.org/docs/current/high-availability.html
  - https://raft.github.io/raft.pdf
  - https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
---

## TL;DR

A **distributed database** stores data on several machines to get more capacity (**scale-out**), higher availability and lower latency near users. The price is complexity: you must decide how to split data (**fragmentation**, **sharding**), copy it (**replication**), run queries across nodes, and make multi-node transactions atomic (**two-phase commit**) while the network can fail (**CAP**, **PACELC**). **NewSQL** systems such as Spanner and CockroachDB combine SQL and ACID with automatic sharding and consensus-based replication.

## Core idea

### Why distribute?

- **Scale beyond one machine**: data size or throughput exceeds a single server (**horizontal scaling**), which is cheaper than ever-bigger hardware (**vertical scaling**) and has a ceiling.
- **Availability**: survive node, rack or data-centre failure.
- **Latency**: keep data near users (geo-distribution).
- **Compliance**: keep certain data in a region (data residency).

The cost: network partitions, partial failures, clock skew, and the impossibility of having everything. Start with [[backend/database-scaling]] and [[system-design/replication]] for the overview; this topic is the database-internals view.

### Transparency goals

A distributed DBMS tries to hide distribution from users: **location transparency** (you do not know which node holds a row), **fragmentation transparency** (you query one logical table), **replication transparency** (you do not manage copies), and **failure transparency**. In practice leaks appear in latency, hot shards and cross-shard limitations.

### Data distribution: fragmentation

**Fragmentation** (partitioning) splits a table into pieces. The textbook kinds:

| Kind | What is split | Example | Reconstruct by |
| --- | --- | --- | --- |
| **Horizontal** | Rows | Customers from Europe on node A, Asia on node B | UNION of fragments |
| **Vertical** | Columns | `id, name` on node A; `id, large_blob` on node B | JOIN on the key |
| **Hybrid (mixed)** | Both | Horizontal first, then vertical within each | Union plus join |
| **Derived horizontal** | Rows of child table follow the parent | `orders` placed with their `customer` | Union |

Correctness rules: **completeness** (every row in some fragment), **reconstruction** (the original can be rebuilt), and **disjointness** (for horizontal, no row in two fragments unless replicated deliberately).

#### Sharding strategies (modern horizontal partitioning)

A **shard** is one horizontal partition hosted on its own node or replica group. The **shard key** (partition key) decides placement. Deeper treatment: [[system-design/sharding-partitioning]] and [[system-design/consistent-hashing]].

- **Range partitioning**: key ranges per shard (`a-f`, `g-m`). Efficient range scans; risk of **hot spots** with monotonic keys such as timestamps. Used by Spanner, CockroachDB, HBase, TiDB (regions).
- **Hash partitioning**: `hash(key) mod N`. Even distribution; range queries must hit all shards. Changing N moves most keys unless using **consistent hashing** or many fixed virtual buckets (Redis Cluster 16384 slots, Cassandra vnodes).
- **Directory-based (lookup)**: a mapping service says where each key lives. Flexible, but the directory is a bottleneck and a single point of failure unless replicated.
- **List partitioning**: explicit values per partition (country, tenant).
- **Composite**: hash then range, e.g. Cassandra partition key (hash) plus clustering key (sorted).
- **Geo-partitioning**: pin rows to regions by a column (CockroachDB `REGIONAL BY ROW`, Spanner placement).

Resharding (splitting a hot shard, adding nodes) must move data online; range-based systems split ranges automatically.

### Replication

**Replication** keeps copies (**replicas**) of the same data on several nodes for availability and read scaling.

```mermaid
flowchart LR
  C["Client"] -->|writes| L["Leader"]
  L -->|WAL stream| F1["Follower 1"]
  L -->|WAL stream| F2["Follower 2"]
  C -.->|reads| F1
  C -.->|reads| F2
```

#### Replication topologies

| Model | How it works | Pros | Cons | Examples |
| --- | --- | --- | --- | --- |
| **Single-leader (primary-replica)** | One node accepts writes; followers apply its log | Simple, no write conflicts | Leader is write bottleneck; failover needed | PostgreSQL streaming replication, MySQL, MongoDB replica sets |
| **Multi-leader** | Several nodes accept writes and sync with each other | Local writes in each region, tolerates partitions | Write conflicts need resolution (last-write-wins, CRDTs, custom) | MySQL group replication multi-primary, CouchDB, BDR/pglogical setups |
| **Leaderless (quorum)** | Client writes to W replicas, reads from R of N; R + W > N gives overlap | No failover, high availability | Stale reads possible, conflict handling (vector clocks), read repair | Cassandra, DynamoDB (Dynamo paper), Riak |
| **Consensus-replicated (per shard)** | Each shard is a Paxos/Raft group with a leader | Strong consistency plus auto failover | Cross-region latency for each commit | Spanner, CockroachDB, TiDB, etcd |
| **Shared-storage** | Compute nodes share a replicated storage layer | Fast replica creation, elastic | Needs special storage layer | Amazon Aurora, Neon |

#### Synchronous vs asynchronous

- **Synchronous**: the leader waits for at least one follower to confirm before acknowledging the commit. No data loss on leader failure (RPO = 0), higher write latency, and availability drops if the follower is unreachable.
- **Asynchronous**: the leader acknowledges immediately; followers lag. Fast, but a failover can lose recent commits, and readers on followers see **replication lag** (stale reads, breaking read-your-writes).
- **Semi-synchronous**: wait for one of several followers (MySQL semi-sync, PostgreSQL `synchronous_standby_names = 'ANY 1 (...)'`).

#### Log shipping forms

**Physical** (byte-level WAL; replicas are identical, same major version), **logical** (row changes or SQL-level; allows selective tables and cross-version), **statement-based** (replays SQL, non-deterministic functions cause divergence, mostly legacy in MySQL) and **trigger/CDC-based**. Consistency guarantees for readers: **read-your-writes**, **monotonic reads**, **consistent prefix**; see [[system-design/consistency-models]].

### CAP and PACELC

**CAP**: under a network **partition** you can keep either **consistency** (every read sees the latest write) or **availability** (every request gets a non-error answer), not both. See [[backend/distributed-systems-cap]]. **PACELC** extends it: if there is a **P**artition choose **A** or **C**; **E**lse (normal operation) choose **L**atency or **C**onsistency. Examples: Dynamo/Cassandra are PA/EL; Spanner and CockroachDB are PC/EC; MongoDB defaults lean PC/EC with tunable concerns.

### Distributed query processing

A query over fragmented data needs a **distributed execution plan** that minimises data moved over the network, usually the dominant cost.

1. **Localisation**: use fragmentation metadata to **prune** shards (a predicate on the shard key touches one shard, a **single-shard** query).
2. **Push down** filters, projections and partial aggregates to the data nodes.
3. **Scatter-gather**: send sub-queries to all relevant shards, collect and merge results (final sort, limit, aggregation combiner).
4. **Distributed joins**:
   - **Co-located join**: both tables share the shard key, so matching rows already sit together; no data movement. Design schemas for this (`orders` sharded by `customer_id` along with `customers`).
   - **Broadcast join**: copy the small table to every node holding the big one.
   - **Shuffle (repartition) join**: re-hash both inputs on the join key and send rows to the owning node (MapReduce-style); expensive.
   - **Semi-join reduction**: send only the join keys of one side to prune the other before shipping rows.
5. **Global aggregation**: compute partial aggregates per shard (`sum`, `count`; average needs sum and count), then combine.

Local optimisation (see [[query-processing]]) still applies inside each node. Secondary indexes are either **local** (each shard indexes its own rows; queries on the secondary key must scatter) or **global** (partitioned by the indexed value; reads are targeted but writes touch two shards and need a distributed transaction or async maintenance).

### Distributed transactions and atomic commit

A transaction touching several nodes must either commit everywhere or abort everywhere (**atomic commit**), see [[acid-and-transactions]]. Isolation across nodes also needs a global ordering (timestamps or distributed locks), see [[concurrency-control]].

#### Two-phase commit (2PC)

A **coordinator** drives **participants** (resource managers):

1. **Phase 1, prepare (voting)**: coordinator sends `PREPARE`. Each participant makes its changes durable in its WAL, holds its locks and replies `YES` (it can commit and promises not to unilaterally abort) or `NO`.
2. **Phase 2, commit/abort**: if all voted `YES`, the coordinator durably logs the decision `COMMIT` and tells everyone; otherwise it sends `ABORT`. Participants apply the decision, release locks and acknowledge.

```mermaid
sequenceDiagram
  participant C as Coordinator
  participant A as Participant A
  participant B as Participant B
  C->>A: PREPARE
  C->>B: PREPARE
  A-->>C: YES
  B-->>C: YES
  Note over C: log COMMIT durably
  C->>A: COMMIT
  C->>B: COMMIT
  A-->>C: ACK
  B-->>C: ACK
```

The fatal weakness is **blocking**: once a participant has voted YES it is **in doubt** and must keep its locks until it hears the decision. If the coordinator crashes after collecting votes, participants are stuck until it recovers (or they run a termination protocol, which cannot always decide). 2PC also costs two round trips plus several forced log writes per commit. Used for XA transactions (`PREPARE TRANSACTION` in PostgreSQL, MySQL XA, Java JTA), and inside NewSQL systems per transaction.

**Optimisations**: **presumed abort** and **presumed commit** reduce logging; **read-only participants** skip phase 2; **one-phase commit** if only one participant; **group commit**.

#### Three-phase commit (3PC)

Adds a **pre-commit** phase between voting and commit so that no participant commits before all know the outcome is commit, making the protocol **non-blocking** under crash failures with timeouts. It assumes bounded message delay and no partitions, so it breaks in real networks and is rarely used. Modern systems instead make the coordinator itself fault-tolerant by running it on a consensus group.

#### Consensus-based commit

**Paxos** and **Raft** replicate a log across a majority so a single decision survives minority failures. Spanner runs 2PC across Paxos groups: each participant is itself replicated, so a participant crash does not block, and the coordinator is a replicated state machine. Also **Paxos Commit** (Gray and Lamport). See [[system-design/consensus-raft]].

#### Sagas and eventual approaches

When 2PC is too heavy (microservices with separate databases) use **sagas**: a sequence of local transactions with **compensating actions** undoing earlier steps on failure. No isolation between steps, so anomalies are possible. See [[system-design/distributed-transactions]] and [[system-design/idempotency-exactly-once]].

### Timestamps and global ordering

To order transactions across nodes without a single clock:

- **Lamport clocks** and **vector clocks** give logical ordering and detect concurrency.
- **Hybrid logical clocks (HLC)** (CockroachDB, YugabyteDB, MongoDB) combine physical time with a logical counter.
- **TrueTime** (Spanner): GPS and atomic-clock-backed API returning a time interval `[earliest, latest]`; a transaction waits out the uncertainty (**commit wait**, a few milliseconds) before committing, giving **external consistency** (linearizability for transactions).
- **Timestamp oracle** (TiDB's Placement Driver, Percolator): a central service hands out monotonic timestamps.
- **Snapshot isolation** with distributed MVCC: reads at a timestamp see a consistent snapshot; see [[isolation-anomalies]].

### NewSQL and distributed SQL

**NewSQL** means relational, SQL and ACID databases that scale out like NoSQL.

| System | Origin | Key ideas |
| --- | --- | --- |
| **Google Spanner** | Google, 2012 paper | TrueTime, Paxos groups per split, 2PC across groups, external consistency; also Cloud Spanner service |
| **CockroachDB** | Spanner-inspired | Range sharding, Raft per range, HLC, serializable isolation by default, Postgres wire protocol |
| **TiDB** | PingCAP | MySQL protocol, TiKV (RocksDB plus Raft), Percolator-style transactions, TiFlash columnar replicas for HTAP |
| **YugabyteDB** | Yugabyte | PostgreSQL query layer over DocDB (Raft), hybrid time |
| **Amazon Aurora DSQL** | AWS (announced 2024) | Serverless, multi-region active-active, PostgreSQL-compatible; check current docs for supported features |
| **Vitess** | YouTube/PlanetScale | Sharding middleware over MySQL, not an integrated engine |
| **Citus** | Microsoft | PostgreSQL extension for sharding and distributed queries |

Trade-offs: higher single-statement latency than a single node (consensus round trips, commit wait), cross-region commits cost at least one WAN round trip, and not every PostgreSQL or MySQL feature is supported. Details of these products are in [[databases/newsql-distributed-sql]]. By contrast **NoSQL** stores usually give up joins and multi-row transactions for scale and availability (see [[backend/nosql]]).

### Failure handling

- **Failure detection**: heartbeats and timeouts; cannot distinguish a slow node from a dead one (phi-accrual detectors in Cassandra reduce false positives).
- **Leader election** via Raft or Paxos, or external coordination (etcd, ZooKeeper, Patroni for PostgreSQL).
- **Split brain**: two nodes both think they are leader. Prevented with quorum, leases and **fencing tokens**.
- **Anti-entropy**: Merkle trees compare replicas and repair differences (Cassandra repair, Dynamo).
- **Hinted handoff**: a coordinator stores writes for a down replica and replays them later.
- **Read repair**: fix stale replicas upon read.
- **Online rebalancing** after adding nodes.

## Explained simply

Imagine a chain of libraries. **Fragmentation** is deciding which books go to which branch (by author surname, by subject). **Replication** is keeping photocopies of popular books in several branches so a fire at one does not lose the book. A query like "all books by Tolkien" is quick if you know the branch (shard key), but "all books published in 1999" means phoning every branch. A **distributed transaction** is like moving a book from branch A to B with both catalogues updated: with two-phase commit the head librarian asks both branches "are you ready?" and only when both say yes does anybody update their card catalogue. If the head librarian faints between asking and announcing, the branches must hold their cards locked and wait, which is the blocking problem. Consensus groups fix that by making the "head librarian" a committee that can vote in a replacement.

## Example

### 1. Two-phase commit in PostgreSQL (manual XA-style)

```sql
-- On node A (requires max_prepared_transactions > 0)
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
PREPARE TRANSACTION 'tx-42-A';        -- durable, locks held, vote = YES

-- On node B
BEGIN;
UPDATE accounts SET balance = balance + 100 WHERE id = 9;
PREPARE TRANSACTION 'tx-42-B';

-- Coordinator (application) saw both succeed, so it commits both
-- On A:  COMMIT PREPARED 'tx-42-A';
-- On B:  COMMIT PREPARED 'tx-42-B';
-- If either PREPARE had failed:  ROLLBACK PREPARED 'tx-42-A'; and so on
-- Check in-doubt transactions left by a crashed coordinator:
SELECT gid, prepared FROM pg_prepared_xacts;
```

Forgotten prepared transactions hold locks and block vacuum indefinitely, so monitor `pg_prepared_xacts`.

### 2. Quorum arithmetic (leaderless replication)

With N = 3 replicas: W = 2 and R = 2 gives R + W = 4 > 3, so every read quorum overlaps every write quorum in at least one replica holding the latest version. W = 1, R = 1 is fast but can return stale data. With N = 5, W = 3, R = 3 tolerates 2 node failures for both reads and writes. In Cassandra CQL, `CONSISTENCY QUORUM;` sets both to a majority (`floor(N/2) + 1`).

### 3. Choosing a shard key in CockroachDB-style SQL

```sql
-- Avoid a hot spot: a sequential id sends all inserts to one range.
CREATE TABLE events (
  id         UUID DEFAULT gen_random_uuid(),
  tenant_id  INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  payload    JSONB,
  PRIMARY KEY (tenant_id, id)       -- tenant_id first: co-locates a tenant's data, spreads tenants
);
-- Single-shard query (fast): prunes to the ranges holding tenant 7
SELECT count(*) FROM events WHERE tenant_id = 7 AND created_at > now() - interval '1 day';
-- Cross-shard query: scatter-gather over every range
SELECT count(*) FROM events WHERE created_at > now() - interval '1 day';
```

## Pitfalls

- **Hot shards**: monotonic keys (timestamps, auto-increment) under range partitioning, or one giant tenant. Use hashed or composite keys, and watch load per shard.
- **Cross-shard transactions and joins by accident**: they work but are slow; model data so common operations stay within one shard.
- **Treating async replicas as consistent**: reading from a follower right after a write can return stale data; route read-your-writes traffic to the leader or use session consistency.
- **Failing over without fencing**: the old leader may resurrect and accept writes (split brain). Use leases, fencing tokens and STONITH.
- **Assuming 2PC is a free lunch**: it blocks on coordinator failure, holds locks across network round trips and raises tail latency.
- **Ignoring clock skew**: last-write-wins with unsynchronised clocks silently drops writes; prefer logical or hybrid clocks.
- **Resharding late**: moving terabytes under load is painful; choose a shard key and an over-partitioned bucket count early.
- **Global secondary indexes without a plan**: they turn a single-row write into a distributed transaction.

> **Note:** CAP is about behaviour during a network partition, not a permanent choice of two out of three. Most of the time the day-to-day trade-off is latency versus consistency (PACELC), and many systems let you tune it per query.

## Revision questions

<details>
<summary>What are the types of fragmentation and the three correctness rules?</summary>

Horizontal (rows), vertical (columns), hybrid, and derived horizontal fragmentation. The rules are completeness (all data is in some fragment), reconstruction (the original relation can be rebuilt by union or join) and disjointness (horizontal fragments do not overlap, apart from deliberate replication).

</details>

<details>
<summary>Explain two-phase commit, its failure modes, and how modern systems avoid its blocking problem.</summary>

The coordinator asks all participants to prepare (they force-log and vote); if all vote yes it durably logs commit and tells everyone to commit, otherwise abort. A participant that voted yes is in doubt and holds locks until the coordinator's decision arrives, so a coordinator crash blocks it. Modern systems replicate the coordinator and each participant with Paxos or Raft (Spanner, CockroachDB), so any single node loss does not stall the transaction.

</details>

<details>
<summary>Compare single-leader, multi-leader and leaderless replication.</summary>

Single-leader has one writer so no conflicts, but writes are bottlenecked and failover is needed. Multi-leader allows writes in several places (good for multi-region) at the price of conflict resolution. Leaderless (Dynamo-style) sends writes to W of N replicas and reads from R with R + W > N for overlap, giving high availability and tunable consistency, with read repair, hinted handoff and possible stale reads.

</details>

<details>
<summary>How do range, hash and directory sharding differ and what are the trade-offs?</summary>

Range keeps adjacent keys together, so range scans are efficient but sequential keys create hot spots. Hash spreads load evenly but range queries must hit all shards, and resizing needs consistent hashing or virtual buckets. Directory lookups are flexible but add a lookup hop and a critical metadata service.

</details>

<details>
<summary>How does a distributed database execute a join between two sharded tables?</summary>

Best case is a co-located join where both tables are sharded on the join key, so each node joins locally. Otherwise a broadcast join copies the small table to all nodes, or a shuffle join repartitions both sides on the join key. The optimiser chooses by estimated network cost, with filters and partial aggregates pushed down to shards first.

</details>

<details>
<summary>What does PACELC add to CAP, and where do Spanner and Cassandra sit?</summary>

CAP only describes behaviour during partitions. PACELC adds that in normal operation you still trade latency against consistency. Cassandra (default) is PA/EL: available during partitions and low latency otherwise, with tunable consistency. Spanner is PC/EC: consistent during partitions and paying commit latency (consensus and commit wait) for external consistency.

</details>

## Related

- [[backend/database-scaling]] for the practical scaling ladder (replicas, partitioning, sharding)
- [[backend/distributed-systems-cap]] for CAP and consistency fundamentals
- [[system-design/sharding-partitioning]] for shard-key design in system design interviews
- [[system-design/replication]] for replication patterns at architecture level
- [[system-design/consensus-raft]] for how consensus works
- [[system-design/distributed-transactions]] for sagas and 2PC in microservices
- [[databases/newsql-distributed-sql]] for product-level NewSQL comparisons
- [[acid-and-transactions]] for the single-node guarantees that distribution must preserve
