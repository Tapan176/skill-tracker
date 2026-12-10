---
title: "Distributed SQL: CockroachDB, Spanner and YugabyteDB"
summary: "NewSQL databases keep SQL and ACID transactions while scaling horizontally: ranges replicated with Raft or Paxos, distributed transactions, TrueTime vs hybrid clocks, geo-partitioning, and the latency price of strong consistency."
parent: null
order: 120
level: advanced
tags: [databases, distributed-sql, cockroachdb, spanner]
updated: 2026-12-09
sources:
  - https://research.google/pubs/spanner-googles-globally-distributed-database-2/
  - https://www.cockroachlabs.com/docs/stable/architecture/overview
  - https://docs.yugabyte.com/preview/architecture/
  - https://docs.pingcap.com/tidb/stable/tidb-architecture
  - https://raft.github.io/raft.pdf
  - https://cloud.google.com/spanner/docs/true-time-external-consistency
---

## TL;DR

**Distributed SQL** (also called **NewSQL**) databases give you a relational model, SQL and ACID transactions on a cluster that scales out by adding nodes and survives node or even region loss. Data is split into **ranges** (shards), each replicated with a consensus protocol (Raft or Paxos), and transactions that span ranges commit via a distributed protocol. You gain horizontal write scale and automatic failover; you pay in latency (consensus round trips, cross-region writes) and operational complexity. For most apps a single PostgreSQL or MySQL primary is still the better answer.

## Explained simply

### The problem, before any jargon

A classic relational database such as PostgreSQL or MySQL runs all its writes on one machine, the **primary**. You can buy a bigger machine, and you can add read-only copies (**replicas**), but every insert and update still goes through that single primary. For most applications that is plenty. For a few, it is not: the write volume outgrows the largest machine, or the business needs the database to keep working when a whole data centre or region goes offline.

The traditional escape routes both hurt. You can split the data across several independent databases yourself (**manual sharding**), and then cross-shard transactions, joins and re-splitting become your code's problem. Or you can move to a NoSQL store that scales writes but gives up SQL joins or multi-row transactions. **Distributed SQL** (also called **NewSQL**) tries to have both: ordinary SQL and all-or-nothing **ACID transactions**, on a cluster that grows by adding machines and heals itself when some fail. Main examples: Google **Spanner**, **CockroachDB**, **YugabyteDB** and **TiDB**. The price is extra latency and complexity.

### The picture to keep in your head

Think of a company ledger so big it no longer fits in one book.

- You split it into volumes by account number: accounts 1 to 999 in volume A, 1,000 to 1,999 in volume B. Each volume is a **range** (CockroachDB's word; YugabyteDB says **tablet**, TiDB says **region**). Volumes that grow too big or too busy are **split** in two automatically.
- So a fire cannot destroy a volume, three copies of each are kept in three different buildings. These are its **replicas**, and the three copies form a **replication group**.
- A change only becomes official when a majority of copies, 2 of 3, have written it down. That majority is the **quorum**, and the method the copies use to agree on the order of changes is a **consensus protocol** (**Raft** in CockroachDB, YugabyteDB and TiDB; **Paxos** in Spanner).
- One copy of each volume is the chief clerk, the **leader** (or **leaseholder**), which receives requests and sends them to the others. If its building burns down, the surviving copies elect a new chief within seconds, and nothing that was official is lost.
- A transfer between accounts in two different volumes needs both changes or neither. A coordinator writes a pending note (an **intent**) in each volume, then marks one replicated "transaction record" page as committed, after which both notes become permanent. This is a version of **two-phase commit (2PC)**.
- Finally, the buildings must agree which transfer came first. Spanner gives every building GPS and atomic clocks (**TrueTime**) and waits out a few milliseconds of uncertainty. CockroachDB and YugabyteDB use ordinary clocks plus a counter (a **hybrid logical clock**). TiDB uses a central ticket dispenser (a **timestamp oracle**).

Where the analogy breaks: the buildings are connected by networks with real travel time, and that travel time, not computation, dominates how long a write takes.

### Step by step: moving 10 between two accounts

`UPDATE` account 1 (in range A) to subtract 10 and account 2 (in range B) to add 10, in one transaction. Each range has 3 replicas. First, all replicas are in three zones of one region, about 1 ms apart.

1. The client connects to **any** node; it speaks the normal PostgreSQL or MySQL protocol.
2. That node's SQL layer finds that account 1 lives in range A (leader on node 1) and account 2 in range B (leader on node 2).
3. It sends "write intent: balance minus 10" to A's leader. The leader copies it to one follower; with 2 of 3 copies written, the intent is durable. About 1 ms.
4. Same for "balance plus 10" on range B. About 1 ms (it can overlap with step 3).
5. The coordinator marks the transaction record as committed, again replicated to a quorum. About 1 ms.
6. The client gets "COMMIT OK". The pending intents are cleaned up into normal values in the background.

Total: a few milliseconds, in line with the topic's estimate of 2 to 5 ms for one region.

Now put the three replicas in three regions: us (leader), eu 80 ms away, and ap 150 ms away.

| Writer location | Reach the leader | Leader gets a second vote | Rough commit time |
| --- | --- | --- | --- |
| us | about 0 ms | from eu, 80 ms | about 80 ms |
| ap | 150 ms | from eu, 80 ms | about 230 ms |

The quorum always waits for the **second-fastest** copy, because the leader itself is one of the two votes. If the transaction sends 10 statements one after another, each may pay a trip to the leader, so an interactive transaction from ap could take over a second. That is the price of surviving the loss of a whole region.

### How the systems cut that cost

- **Geo-partitioning** (`REGIONAL BY ROW` in CockroachDB, tablespaces in YugabyteDB, placement rules in Spanner and TiDB) keeps each user's rows and their leader in that user's region, so most writes stay local.
- **Follower reads** read from the nearest copy at a timestamp a few seconds old: fast, slightly stale, never inconsistent.
- **Global tables** suit read-mostly reference data: fast reads everywhere, slow writes.
- **Survival goals** let you choose: surviving a zone failure is cheap; surviving a region failure needs at least 3 regions and slower writes.
- **Fewer round trips**: batch statements or use single-statement transactions.

### Two habits these databases force on you

**Retry transactions.** Many of these systems default to **serializable** isolation: the result must equal some one-at-a-time order of transactions. When two transactions conflict, one is aborted with error code `40001` and your application must re-run the whole transaction, ideally with a short random delay.

**Avoid hot ranges.** Keys that always increase, such as auto-increment IDs or timestamps, send every new row to the last range, so one leader does all the work while the rest sit idle. Use random UUIDs, hash-sharded indexes or keys that start with a tenant or region.

One limit no setting removes: during a network split, the side without a majority stops accepting writes (consistency is chosen over availability).

### When you will meet this

- A team says "Postgres can't keep up with our writes" or "we must survive losing a region": distributed SQL is a candidate, after checking that a well-tuned single primary really is not enough (it handles tens of thousands of simple transactions per second).
- Random `40001` serialization errors under load: missing retry logic.
- One node at high CPU while others idle during bulk inserts: a hot range from sequential keys.
- Writes from one continent are several times slower than from another: leaders live far from those users; consider geo-partitioning.
- An app ported from Postgres or MySQL fails on an extension, trigger or locking detail: compatibility is high but not complete; test before migrating.
- A node shuts itself down complaining about clock offset: its clock drifted past the configured limit (500 ms by default in CockroachDB).

## Core idea

### The problem NewSQL tries to solve

Classic relational databases scale **up** (bigger machine) and scale reads **out** (replicas), but writes go to one primary. Past that point teams choose between:

1. **Manual sharding** of Postgres or MySQL (application-level or via Vitess, Citus): works, but cross-shard transactions, joins, schema changes and resharding become your problem.
2. **NoSQL** (Cassandra, DynamoDB): scales writes, but drops joins, ad-hoc SQL or multi-row ACID (partially restored in DynamoDB transactions).
3. **NewSQL**: keep SQL and ACID, make the database do sharding, replication, rebalancing and failover. The term was coined around 2011; Google **Spanner** (2012 paper) is the archetype, and CockroachDB, YugabyteDB and TiDB are the open-source descendants.

### Building blocks

```mermaid
flowchart TB
  C["Client (SQL over Postgres or MySQL wire protocol)"] --> N1["Any node: SQL layer"]
  N1 --> TX["Transaction coordinator"]
  TX --> R1["Range A: leader on node 1"]
  TX --> R2["Range B: leader on node 2"]
  R1 --> F1["Replicas on nodes 2 and 3"]
  R2 --> F2["Replicas on nodes 1 and 3"]
```

- **Range / tablet / region**: a contiguous slice of the key space (typically 64 to 512 MB, depending on product). Tables and indexes are stored in an ordered key-value store, and the key space is cut into ranges. Ranges **split** when large or hot and **merge** when small. The term differs: CockroachDB says range, YugabyteDB says tablet, TiDB says region, Spanner says split.
- **Replication group**: each range has typically 3 or 5 replicas, kept in sync by a consensus protocol. Writes need a **majority quorum**: 2 of 3 or 3 of 5.
- **Leader / leaseholder**: one replica coordinates reads and writes for the range. If it dies, the others elect a new one in seconds without data loss.
- **SQL layer on top**: parses, plans and executes distributed queries, pushing filters and aggregations down to ranges.
- **Rebalancer**: moves replicas to even out load and disk, and to satisfy placement rules.

### Consensus: Raft and Paxos

**Consensus** lets a set of machines agree on a sequence of log entries even if some fail. **Raft** (CockroachDB, YugabyteDB, TiKV) elects a leader per group; the leader appends an entry, sends it to followers, and the entry is **committed** once a majority has persisted it. **Multi-Paxos** (Spanner) is functionally similar. The cost: every write waits for a majority round trip. In one region (about 1 ms between zones) that is a few milliseconds; across continents (80 to 150 ms) it is the dominant latency. See [[backend/distributed-systems-cap]] for CAP and the trade-offs behind this.

### Distributed transactions

When a transaction touches several ranges, the database must make all-or-nothing commits across different consensus groups. The common building block is **two-phase commit (2PC)** layered over the replicated ranges, so the usual 2PC weakness (coordinator crash blocking participants) is solved because the coordinator state itself is replicated.

- **Spanner**: 2PC across Paxos groups, with locks (pessimistic) for read-write transactions and lock-free snapshot reads.
- **CockroachDB**: a parallel-commit variant of 2PC, writing "intents" (provisional values) and a transaction record; optimistic-ish with timestamp pushes and retries.
- **YugabyteDB**: transaction status tablet plus provisional records.
- **TiDB**: Percolator-style 2PC with a global timestamp oracle.

### Time and ordering: TrueTime vs HLC vs TSO

To order transactions and serve consistent snapshots without a single bottleneck, systems need a notion of time:

| Approach | Used by | How it works | Consequence |
| --- | --- | --- | --- |
| **TrueTime** | Spanner | GPS receivers and atomic clocks in each datacenter give an interval `[earliest, latest]` with known error bound (a few ms). A transaction does a **commit wait**: it delays commit until its timestamp is surely in the past everywhere. | **External consistency** (strict serializability) with no central oracle; needs special hardware |
| **Hybrid logical clock (HLC)** | CockroachDB, YugabyteDB | Timestamp combines physical clock and a logical counter. Max allowed clock offset (default 500 ms in CockroachDB) is configured. Reads that hit an uncertainty window restart at a later timestamp. | Commodity hardware; serializable, with a rare "causal reverse" anomaly possible without TrueTime |
| **Timestamp oracle (TSO)** | TiDB (PD service), also Percolator | A central, replicated service hands out strictly increasing timestamps in batches. | Simple and strong; one logical bottleneck and a cross-region round trip for remote clients |

**Consistency vocabulary** you must be able to define: **serializable** means the result equals some serial order of transactions; **strict serializability / external consistency** additionally means that order respects real time (if T1 finishes before T2 starts, T1 is ordered first); **snapshot isolation** lets each transaction read a consistent snapshot and has write skew anomalies. See [[backend/transactions-isolation]].

### The products

#### Google Spanner (and Cloud Spanner)

Created at Google for AdWords and Play; offered as Cloud Spanner with a Google SQL dialect and a PostgreSQL dialect. Uses TrueTime and Paxos, delivers external consistency, automatic sharding, multi-region configurations with a 99.999% availability SLA, and ties compute **nodes or processing units** to throughput. It also supports interleaved tables (child rows stored physically with parents), change streams, full-text and vector search features, and a graph feature (as of late 2026, check docs for current feature set). Managed only; it is proprietary.

#### CockroachDB

Open-core database (the license changed in 2024: the core is under the CockroachDB Software License, free for small use, enterprise features paid; check current terms). Speaks the **PostgreSQL wire protocol** with high but incomplete SQL compatibility. **Serializable** is the default and, until recently, the only isolation level; newer releases added **read committed** (and snapshot-style options) for compatibility with apps expecting lower isolation. Key features: **multi-region SQL abstractions** (`REGIONAL BY TABLE`, `REGIONAL BY ROW`, `GLOBAL` tables), **follower reads** (slightly stale reads from the nearest replica), **survival goals** (`SURVIVE ZONE FAILURE` or `SURVIVE REGION FAILURE`), online schema changes, and CockroachDB Cloud (serverless and dedicated).

#### YugabyteDB

Open-source (Apache 2.0 core). Two layers: **DocDB** (a distributed document store built on a customised RocksDB, with Raft per tablet) and a query layer: **YSQL**, which reuses the actual PostgreSQL query layer for very high Postgres compatibility (including many extensions and features like stored procedures), and **YCQL**, a Cassandra-compatible API. Supports xCluster async replication between clusters and geo-partitioned tables via tablespaces.

#### TiDB

Open-source, **MySQL-compatible**. Separates stateless SQL servers (TiDB), a placement driver (PD, which also is the TSO), the row store **TiKV** (Raft, RocksDB) and the optional columnar replica **TiFlash**, giving **HTAP** (hybrid transactional and analytical processing) in one cluster. See [[columnar-analytics]] for why columnar helps analytics.

#### Others to recognise

- **Amazon Aurora DSQL** (AWS, generally available in 2025): serverless, PostgreSQL-compatible, active-active across regions, uses optimistic concurrency control (conflicting transactions abort at commit and must retry) with strong consistency.
- **Amazon Aurora** (non-distributed-SQL): one writer with shared distributed storage; Aurora Limitless Database adds sharded writes.
- **Azure Cosmos DB for NoSQL / PostgreSQL (Citus)**, **Vitess** (sharding layer for MySQL, used by PlanetScale), **Citus** (Postgres extension): sharded SQL but not full distributed transactions in the same sense.
- **FoundationDB** (ordered key-value with strict serializable transactions; basis for layers), **FaunaDB** (Calvin-inspired deterministic transactions), **Google AlloyDB** (Postgres-compatible, not distributed writes).

### Geography: where the replicas live

```mermaid
flowchart LR
  subgraph EU["Region eu-west"]
    E1["Replica"]
  end
  subgraph US["Region us-east"]
    U1["Replica leader"]
  end
  subgraph AP["Region ap-south"]
    A1["Replica"]
  end
  U1 --- E1
  U1 --- A1
  E1 --- A1
```

With leaders in us-east, a write from Europe pays: client to leader (about 80 ms) plus leader to nearest follower for quorum (about 80 ms, since EU or AP replica is the second vote), roughly 160 ms illustrative round trip. Techniques to cut this:

- **Regional tables / geo-partitioning**: pin rows to the region of the user (`REGIONAL BY ROW` in CockroachDB, tablespaces in YugabyteDB, placement policies in Spanner and TiDB). Writes stay local; quorum is within the region or nearby zones.
- **Follower reads / stale reads**: read from the nearest replica at a timestamp a few seconds in the past; no cross-region round trip, bounded staleness.
- **Global tables** (read-mostly reference data): fast reads everywhere, slow writes.
- **Survival goals**: survive zone loss (cheap, 3 zones in one region) versus region loss (needs at least 3 regions, higher write latency).

## Example

### 1. CockroachDB: multi-region table and survival goal

```sql
-- Declare regions on the database, then a survival goal
ALTER DATABASE shop SET PRIMARY REGION "us-east1";
ALTER DATABASE shop ADD REGION "europe-west1";
ALTER DATABASE shop ADD REGION "asia-south1";
ALTER DATABASE shop SURVIVE REGION FAILURE;   -- needs 3 or more regions

-- Each row lives in the region of its owner; writes by EU users stay in the EU
ALTER TABLE users SET LOCALITY REGIONAL BY ROW;

-- Read-mostly lookup data replicated everywhere with fast local reads
ALTER TABLE countries SET LOCALITY GLOBAL;

-- Slightly stale read served by the nearest replica (bounded staleness)
SELECT * FROM users AS OF SYSTEM TIME follower_read_timestamp() WHERE id = 42;
```

### 2. Client-side retries are mandatory

Under serializable isolation, concurrent transactions may conflict, and the database aborts one with SQLSTATE `40001` (serialization failure). Your code must retry the whole transaction.

```python
import psycopg  # pip install "psycopg[binary]"
import os, time, random

def run_tx(conn_str, work, max_retries=5):
    for attempt in range(max_retries):
        with psycopg.connect(conn_str) as conn:
            try:
                with conn.transaction():
                    return work(conn)           # whole transaction body, re-run on retry
            except psycopg.errors.SerializationFailure:
                time.sleep((2 ** attempt) * 0.05 + random.random() * 0.05)  # backoff + jitter
    raise RuntimeError("transaction kept conflicting")

def transfer(conn):
    conn.execute("UPDATE accounts SET balance = balance - 10 WHERE id = 1")
    conn.execute("UPDATE accounts SET balance = balance + 10 WHERE id = 2")

run_tx(os.environ["DATABASE_URL"], transfer)   # connection string from the environment
```

### 3. Worked latency estimate (illustrative numbers)

Cluster of 3 zones in one region (1 ms RTT between zones) vs 3 regions (us 0, eu 80 ms, ap 150 ms from us):

| Setup | Write commit latency | Survives |
| --- | --- | --- |
| 3 zones, 1 region | about 2 to 5 ms (one quorum round) | One zone failure |
| 3 regions, leader in us | about 80 ms (second-fastest replica is eu) | One whole region failure |
| Same, writer in ap | about 150 ms to leader plus 80 ms quorum = about 230 ms | One whole region failure |

Multiply by the number of sequential statements in an interactive transaction, since each statement may need a round trip to the leader. Fewer round trips (batch statements, use stored procedures or single-statement transactions) is the main tuning lever.

## Comparison

| | Spanner | CockroachDB | YugabyteDB | TiDB | Aurora DSQL |
| --- | --- | --- | --- | --- | --- |
| Wire / SQL | GoogleSQL or PostgreSQL dialect | PostgreSQL | PostgreSQL (YSQL), Cassandra (YCQL) | MySQL | PostgreSQL |
| Consensus | Paxos | Raft | Raft | Raft | Proprietary, multi-region |
| Clock | TrueTime | HLC | HLC | TSO (PD) | Time-sync based (AWS) |
| Default isolation | Serializable (external consistency) | Serializable (read committed available) | Snapshot (serializable also offered) | Snapshot-style (repeatable read) | Snapshot-style with optimistic aborts |
| Hosting | Google Cloud only | Self-hosted or cloud | Self-hosted or cloud | Self-hosted or cloud | AWS only |
| Standout | Global scale, TrueTime | Multi-region SQL, survival goals | Highest Postgres compatibility | HTAP with TiFlash | Serverless, active-active |

(Isolation defaults and features change between releases; verify against the current docs of the exact version you deploy.)

## Pitfalls

- Choosing distributed SQL for data that fits on one Postgres server. A single primary does tens of thousands of simple transactions per second; the distributed system will be slower per query and costlier to run.
- Ignoring retry logic. Serializable systems abort conflicting transactions; without retries you get random user-visible errors under load.
- Hot ranges: monotonically increasing primary keys (auto-increment, timestamps) funnel all inserts to the last range. Use UUIDs, hash-sharded indexes, or composite keys that distribute writes.
- Assuming Postgres or MySQL compatibility is complete. Check unsupported features: some extensions, certain locking behaviours (`SELECT FOR UPDATE` semantics), triggers, large objects, sequences performance.
- Cross-region chatty transactions: an interactive transaction with 10 statements at 80 ms each is nearly a second. Keep the data a transaction touches in one region.
- Misjudging clock requirements: HLC-based systems rely on bounded clock skew; a node whose clock drifts beyond the maximum offset will shut itself down to protect correctness. Use NTP or chrony and cloud time services.
- Treating "global" as free: write latency is bounded below by the speed of light between quorum members. No product removes that.
- Underestimating licensing and cost: CockroachDB and Spanner pricing and licences differ greatly from open Postgres; review before committing.

> **Note:** CAP theorem framing: during a network partition these systems choose consistency over availability (CP). The minority side of a partition cannot make progress. High availability comes from replicas in independent failure domains, not from violating consistency.

## Revision questions

<details>
<summary>How do NewSQL systems provide ACID transactions across shards?</summary>

Data is split into ranges, each replicated through Raft or Paxos. A transaction touching several ranges runs a two-phase commit variant across them; since the coordinator state and each participant are themselves replicated, a crash does not block the transaction forever. Timestamps (TrueTime, HLC or TSO) order transactions and provide consistent snapshots.

</details>

<details>
<summary>What is TrueTime and how is it different from a hybrid logical clock?</summary>

TrueTime exposes current time as an interval with a bounded uncertainty, from GPS and atomic clocks. Spanner commit-waits out the uncertainty so commit timestamps respect real-time order (external consistency). An HLC uses ordinary clocks plus a logical counter and a configured maximum offset; it needs no special hardware but handles uncertainty by restarting reads and cannot offer the same strict real-time guarantee in all cases.

</details>

<details>
<summary>Why might a write in a multi-region cluster take 200 ms, and how would you reduce it?</summary>

Writes need a majority quorum, and the leader may be on another continent, so latency is client-to-leader plus leader-to-quorum round trips. Reduce it by pinning data near its users (geo-partitioning, regional-by-row), moving leaders, choosing zone-level instead of region-level survival where acceptable, batching statements into fewer round trips, and using follower reads for stale-tolerant queries.

</details>

<details>
<summary>What is a hot spot in a distributed SQL database and how do you avoid it?</summary>

Sequential keys (auto-increment ids, timestamps) make all inserts land in the last range, so one leader does all the work while others idle. Avoid by using random UUIDs, hash-sharded indexes, or key prefixes (tenant, region) that spread writes; also let automatic range splitting handle load-based splits.

</details>

<details>
<summary>When would you not use CockroachDB, Spanner or YugabyteDB?</summary>

When one PostgreSQL or MySQL primary with read replicas suffices, when the application cannot handle transaction retries, when low single-digit-millisecond latency per statement is required across a chatty workload, when budget or licence terms rule it out, or when the data model fits a simpler partitioned store (DynamoDB, Cassandra) with a known access pattern.

</details>

<details>
<summary>How does Raft stay correct when a leader fails?</summary>

Followers time out without heartbeats and start an election with a higher term; a candidate needs votes from a majority and only wins if its log is at least as up to date as the voters'. Entries committed by a majority are present in any future majority, so no committed data is lost; uncommitted entries on the old leader may be overwritten.

</details>

## Related

- [[choosing-a-database]] for deciding if you need this at all
- [[postgres-scaling]] for the single-primary alternative with replicas, partitioning and Citus
- [[mysql]] for the engine TiDB and Vitess stay compatible with
- [[dynamodb]] for the NoSQL route to global scale
- [[cassandra]] for tunable consistency instead of quorum transactions
- [[backend/distributed-systems-cap]] for CAP, consensus and clocks
- [[backend/transactions-isolation]] for serializable vs snapshot isolation
- [[backend/database-scaling]] for sharding and replication fundamentals
