---
title: "Apache Cassandra and wide-column stores"
summary: "How Cassandra spreads data over a ring, why you model tables per query, how partition and clustering keys work, tunable consistency, the LSM write path, compaction strategies, tombstones, and how ScyllaDB and Bigtable-style stores differ."
parent: null
order: 60
level: advanced
tags: [cassandra, nosql, wide-column, distributed]
updated: 2026-12-09
sources:
  - https://cassandra.apache.org/doc/latest/
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/overview.html
  - https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/
  - https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
  - https://docs.scylladb.com/
---

## TL;DR

**Apache Cassandra** is a distributed database built for huge write volumes, linear horizontal scaling and no single point of failure. Every node is equal; data is placed on a hash **ring** by **partition key**; you pick how many replicas must answer each request (**tunable consistency**). The price: you must design tables around your queries, joins and ad-hoc filtering are not available, and deletes create **tombstones** that need care.

## Explained simply

### The problem, before any jargon

Imagine an app that records a reading from millions of sensors every few seconds, or stores every chat message ever sent. That is far more writes than one machine can absorb, and the app must keep working when a server, or a whole data centre, goes down. A classic single-server SQL database hits a wall: you can buy a bigger machine for a while, but there is always one machine at the centre, and when it fails, everything waits.

**Apache Cassandra** is built for this situation. It spreads data across many ordinary machines (called **nodes**), keeps several copies of every piece of data, and has no master node that everyone depends on. Adding machines adds capacity roughly in proportion. The price is that it gives up flexible querying: no joins, no searching on arbitrary columns, and you must design your tables around the exact questions your app will ask.

### The picture to keep in your head

Picture a library run by librarians standing in a circle, with no head librarian.

- Each **book** is a group of related rows, called a **partition**. Every partition has a **partition key**, for example "sensor 42 on 9 December".
- The key is turned into a number by a hash function. That number is the **token**, and the circle of possible numbers is the **ring**. Each librarian (node) owns some stretches of the circle, so the token decides who keeps the book.
- The library keeps several copies of each book on neighbouring librarians. The number of copies is the **replication factor (RF)**, commonly 3.
- You can ask any librarian for a book. Whoever you ask becomes the **coordinator** for that request and phones the librarians who hold the copies.
- Each time you ask, you choose how many copies must answer before you trust the result. That choice is the **consistency level**: `ONE` is fast but might return an old edition; `QUORUM` means a majority (2 of 3); `ALL` means every copy. Being able to pick per request is called **tunable consistency**.
- Inside each book the pages are kept in a fixed order, for example newest reading first. The columns that decide that order are the **clustering columns**. Together, partition key plus clustering columns form the **primary key**.
- There is no catalogue that lets you search books by any topic. So the library keeps one shelf per question people ask ("orders by customer", "orders by product per day"), with the same facts copied onto each. That is **query-first modelling**, and the copying is deliberate **denormalisation**.

Where the analogy breaks: real librarians would notice a book is missing. Cassandra replicas can quietly drift apart and need scheduled **repair** jobs to compare and fix copies.

### Step by step: one write and one read with a node down

Setup: RF = 3, so each partition lives on three nodes. Call the three replicas for our key A, B and C. Node C is down.

1. The app writes a reading for partition `(sensor 42, 2026-12-09)` at consistency `QUORUM`. Majority of 3 is floor(3/2) + 1 = **2**.
2. The driver hashes the partition key, gets the token, and sends the write to node A, which coordinates.
3. A forwards the write to A, B and C. A and B acknowledge. C is down, so A keeps a note to deliver later (a **hint**).
4. Two acknowledgements meet `QUORUM`, so the write succeeds. The app keeps running despite a dead node.
5. Now the app reads the same partition at `QUORUM`. The coordinator asks two replicas, say A and C (C has come back but has not yet received its hint).
6. A returns the new value; C returns the older one. Each value carries a **timestamp**, and the newest timestamp wins (**last-write-wins**). The coordinator returns A's value and fixes C on the spot (**read repair**).

| Write level | Read level | W + R | Greater than RF = 3? | Read sees latest write? |
| --- | --- | --- | --- | --- |
| QUORUM (2) | QUORUM (2) | 4 | Yes | Always |
| ONE (1) | ONE (1) | 2 | No | Not guaranteed |
| ALL (3) | ONE (1) | 4 | Yes | Always, but writes fail if any replica is down |

The rule in the table is **R + W > RF**: if the set of replicas that took the write and the set that answered the read must overlap, at least one reader holds the newest value.

### Why writes are so fast

Cassandra never edits data in place. Each write is appended to a **commit log** on disk (for crash safety) and added to a sorted in-memory table, the **memtable**. When the memtable fills up, it is written out as an immutable file called an **SSTable**. A background process called **compaction** later merges SSTables so reads do not have to open too many files. Appending is cheap, which is why writes are quick. Reads cost more, because they may need to merge the memtable with several SSTables; a small per-file filter (a **Bloom filter**) quickly says "this key is definitely not in this file" to skip most of them.

### Why deletes are tricky

Because files are never edited, deleting a row writes a marker called a **tombstone** that says "this is gone". Tombstones are only purged by compaction after a grace period (`gc_grace_seconds`, ten days by default), which gives repair time to copy the marker to every replica. If a replica missed the delete and the tombstone vanishes first, the old data comes back to life (a **zombie**). Setting a column to null and data expiring via TTL also create tombstones, so tables used like queues (insert, then delete) slowly choke on them.

### How to size a partition

The partition key decides both where data lives and how big each book gets. A key of just `sensor_id` makes one book that grows forever. Adding the day (`(sensor_id, day)`) caps each book at one day of readings, a trick called **bucketing**. Rough guidance: keep partitions under about 100 MB and 100,000 rows. Also avoid a **hot partition**, one key that receives most of the traffic, because only its three replicas can serve it no matter how many nodes you add.

### How to spot it

- A design starts from a list of queries, and each query gets its own table with the data duplicated.
- Tables have a primary key like `PRIMARY KEY ((sensor_id, day), ts)`: double parentheses mark a composite partition key, and the rest are clustering columns.
- Every request carries a consistency level such as `LOCAL_QUORUM`.
- Someone mentions `nodetool repair`, tombstone warnings, or compaction strategies (STCS, LCS, TWCS).
- The workload is heavy writes, time-ordered data, or several regions that must keep serving through outages.
- A query uses `ALLOW FILTERING`: that is a warning sign, since it scans instead of reading one partition.

## Core idea

### What "wide-column" means

A **wide-column store** keeps data in tables of rows, but each row can hold a very large and variable set of columns, and rows with the same **partition key** are stored together and sorted on disk. The lineage is Google **Bigtable** (2006) for the data model plus Amazon **Dynamo** (2007) for the distribution model (consistent hashing, replication, tunable consistency, gossip). Cassandra, born at Facebook and an Apache project since 2009, combines both. Do not confuse it with a **column-oriented** analytics store (see [[databases/columnar-analytics]]): Cassandra is still row-oriented for storage; "wide" refers to partitions holding many cells.

Main members of the family (as of December 2026):

| System | Origin | Notes |
| --- | --- | --- |
| Apache Cassandra | Facebook, Apache since 2009 | Java, CQL query language, current line is 5.x (5.0 released 2024) |
| ScyllaDB | 2015 | C++ rewrite, Cassandra and DynamoDB compatible APIs, shard-per-core design |
| Google Bigtable | Google | Managed, single-row transactions, HBase-style API |
| Apache HBase | Hadoop ecosystem | Built on HDFS, strongly consistent per row |
| Azure Cosmos DB for Apache Cassandra, Amazon Keyspaces | Cloud vendors | Cassandra-compatible managed APIs |

### The ring and partitioning

Each node owns slices of a hash space. The **partitioner** (default `Murmur3Partitioner`) hashes the partition key to a 64-bit **token**; the node(s) owning that token range store the row. With **virtual nodes (vnodes)** each physical node owns many small ranges (default 16 tokens per node in recent versions, historically 256), which makes adding and removing nodes spread load evenly. See [[system-design/consistent-hashing]] for the general technique.

```mermaid
flowchart LR
  C["Client"] --> N1["Node A (coordinator)"]
  N1 -->|"hash(key) = token"| R["Replicas for token"]
  R --> N2["Node B"]
  R --> N3["Node C"]
  R --> N4["Node D"]
```

Any node can be the **coordinator** for a request: it hashes the key, finds the replicas and forwards the work. Drivers are **token-aware** and send the request straight to a replica to save a hop.

### Replication

A **keyspace** (roughly a database) declares a **replication strategy**. Use `NetworkTopologyStrategy` in practice: you give a replication factor per data centre, and Cassandra places replicas on different racks.

```sql
CREATE KEYSPACE shop WITH replication =
  {'class': 'NetworkTopologyStrategy', 'dc1': 3, 'dc2': 3};
```

With **RF = 3** in each data centre, every row lives on three nodes per DC. A **snitch** tells Cassandra the DC and rack of each node. **Gossip** is the peer-to-peer protocol nodes use to exchange cluster state and failure suspicion, so there is no master and no leader.

### Primary key: partition key plus clustering columns

The **primary key** has two parts and this is the most important concept in Cassandra:

- **Partition key**: decides which nodes store the row. All rows with the same partition key form a **partition**. Queries must supply the full partition key (with equality) to be efficient.
- **Clustering columns**: decide the sort order of rows inside a partition. They enable efficient range queries inside one partition.

```sql
CREATE TABLE readings_by_sensor (
  sensor_id  text,
  day        date,
  ts         timestamp,
  value      double,
  PRIMARY KEY ((sensor_id, day), ts)
) WITH CLUSTERING ORDER BY (ts DESC);
```

Here `(sensor_id, day)` is a **composite partition key** and `ts` is the clustering column. Each sensor-day is one partition, sorted newest first. Adding `day` to the key is **bucketing**: it stops one sensor from creating a partition that grows forever.

Partition sizing rules of thumb (guidance, not hard limits): keep partitions under roughly 100 MB and under about 100,000 rows; avoid a few huge partitions and avoid millions of tiny ones that you must fan out across. A **hot partition** (one key getting most traffic) overloads its replicas no matter how big the cluster is.

### Query-first data modelling

In a relational database you model entities, normalise, and write any query later. In Cassandra you list your queries first and create **one table per query pattern**. Data is deliberately duplicated (**denormalisation**).

Example queries for a shop: "orders for a customer, newest first" and "orders for a product on a day". That gives two tables with the same facts:

```sql
CREATE TABLE orders_by_customer (
  customer_id uuid, order_ts timestamp, order_id uuid, total decimal,
  PRIMARY KEY (customer_id, order_ts, order_id)
) WITH CLUSTERING ORDER BY (order_ts DESC, order_id ASC);

CREATE TABLE orders_by_product_day (
  product_id uuid, day date, order_ts timestamp, order_id uuid, customer_id uuid,
  PRIMARY KEY ((product_id, day), order_ts, order_id)
);
```

The application writes to both (often in a **logged batch** for atomicity across tables, which is slower and meant for consistency, not speed). Rules that follow:

- No joins, no `GROUP BY` across partitions in the normal path, no subqueries.
- `WHERE` must use the partition key with `=` (or `IN` on a small list), then clustering columns left to right, with a range allowed only on the last restricted one.
- `ALLOW FILTERING` makes Cassandra scan and filter; treat it as a bug in production queries.
- **Secondary indexes** exist, but classic ones are weak at high cardinality. Cassandra 5.0 introduced **Storage-Attached Indexes (SAI)**, which are the recommended index type and handle many more cases, including numeric ranges and vector search. Still prefer a query table when the query is a core access path.

### Data types worth knowing

Collections (`list`, `set`, `map`), **user-defined types**, `frozen<>` values stored as one blob, `counter` columns (increment-only, special rules), `timeuuid` (time-ordered unique id, good clustering key) and, in 5.0, a `vector` type for embeddings used with SAI (see [[databases/vector-databases-overview]]).

### Tunable consistency

Each read and write names a **consistency level (CL)**: how many replicas must acknowledge before success is returned.

| CL | Meaning | Use |
| --- | --- | --- |
| `ANY` | Any node, even a hint stored for later (writes only) | Rarely; weakest durability |
| `ONE` / `TWO` / `THREE` | That many replicas | Low latency, may read stale |
| `QUORUM` | Majority of all replicas: `floor(RF/2) + 1` | Default strong-ish choice |
| `LOCAL_ONE` | One replica in the coordinator's DC | Multi-DC low latency |
| `LOCAL_QUORUM` | Majority within the local DC | Most common production setting for multi-DC |
| `EACH_QUORUM` | Majority in every DC (writes) | Cross-DC durability, high latency |
| `ALL` | Every replica | Strongest, fails if one is down |
| `SERIAL` / `LOCAL_SERIAL` | Linearizable read for lightweight transactions | Read after a conditional write |

The rule for read-your-writes: **R + W > RF**. With RF = 3, writing at `QUORUM` (2) and reading at `QUORUM` (2) gives 4 > 3, so every read overlaps at least one replica holding the latest write. Writing `ONE` and reading `ONE` gives 2 < 3 and can return stale data. This is the practical face of the CAP theorem (see [[backend/distributed-systems-cap]]): Cassandra is usually described as **AP**, choosing availability and offering consistency as a dial.

When replicas disagree, the newest **timestamp** wins (**last-write-wins**, cell by cell). Clocks therefore matter: use NTP and avoid client-side timestamps from unsynchronised machines.

**Repair mechanisms** that heal divergence: **hinted handoff** (coordinator stores writes for a down node and replays them, for a limited window), **read repair** (fix replicas that returned stale data during a read), and **anti-entropy repair** (`nodetool repair`, compares **Merkle trees** between replicas). You must schedule full repairs regularly, within `gc_grace_seconds`, or deleted data can come back.

**Lightweight transactions (LWT)** such as `INSERT ... IF NOT EXISTS` and `UPDATE ... IF col = x` use a Paxos-based protocol for compare-and-set on one partition. They cost roughly four round trips, so use them sparingly (unique usernames, leader claims). Cassandra is adding general multi-partition transactions through the Accord protocol (CEP-15); check the release notes for its status in your version.

### Write path and storage engine

Cassandra uses an **LSM-tree** (log-structured merge tree) design, so writes never update in place. See [[dbms/lsm-trees]] for the general structure.

```mermaid
flowchart TD
  W["Write"] --> CL["Commit log (append, durable)"]
  W --> MT["Memtable (in memory, sorted)"]
  MT -->|"flush when full"| SS["SSTable (immutable file on disk)"]
  SS --> CP["Compaction merges SSTables"]
  R["Read"] --> MT
  R --> BF["Bloom filter per SSTable"]
  BF --> SS
```

1. The write is appended to the **commit log** (sequential, fast) and inserted in an in-memory **memtable**.
2. When the memtable is full it is flushed to an immutable **SSTable** (sorted string table) file. The commit log segment can then be discarded.
3. A **read** merges the memtable with every SSTable that might hold the partition. A **Bloom filter** per SSTable cheaply rules out files; partition index and key caches speed up the rest.
4. **Compaction** merges SSTables in the background to bound the number of files per read and to drop obsolete data.

Because there is no read-before-write on the normal path, writes are very fast. Reads cost more as the number of SSTables per partition grows, which is why compaction strategy matters.

### Compaction strategies

| Strategy | How it works | Best for | Downside |
| --- | --- | --- | --- |
| **STCS** (SizeTiered) | Merges SSTables of similar size | Write-heavy, general default in older versions | Needs up to 50% free disk for big merges; reads touch many files |
| **LCS** (Leveled) | Fixed-size SSTables in levels, each level 10x the last, non-overlapping within a level | Read-heavy, update-heavy data wanting predictable read latency | High write amplification |
| **TWCS** (TimeWindow) | Groups SSTables by time window, compacts within window, drops whole expired windows | Time-series with TTL and no updates | Bad if data is updated or deleted out of order |
| **UCS** (Unified, 5.0) | One configurable strategy that can behave tiered or leveled via a scaling parameter | New clusters wanting one tunable approach | Newer, less field history than the others |

### Tombstones and deletes

Because SSTables are immutable, a delete writes a marker called a **tombstone**. Reads must scan tombstones, and they are only purged by compaction after `gc_grace_seconds` (default 864000, ten days), which gives repair time to spread the tombstone to all replicas. If a replica missed the delete and the tombstone is purged before repair, the old data reappears (a **zombie**).

Tombstone sources people miss: explicit `DELETE`, setting a column to `null` (it writes a tombstone), TTL expiry, overwriting a whole collection, and queue-like tables where you insert and delete rows in the same partition. Reads that scan many tombstones log warnings at `tombstone_warn_threshold` (default 1000) and abort at `tombstone_failure_threshold` (default 100000).

### ScyllaDB and other differences

**ScyllaDB** reimplements the Cassandra model in C++ on the Seastar framework with a **shard-per-core** architecture: each CPU core owns a slice of data and its own memory, with no shared locks and no JVM garbage collection. It speaks CQL and the DynamoDB API and aims for lower tail latency and fewer nodes for the same load. Cassandra advantages: Apache governance, large ecosystem, many managed offerings. Choose on measured workload, not slogans. **Bigtable/HBase** differ in being strongly consistent per row with a master and tablet servers, not a leaderless ring.

## Example

### 1. Quorum arithmetic

```text
RF = 3 in one DC. Write at QUORUM = 2 acks. Replica C is down.
write -> A ack, B ack -> success (C gets a hint)
read at QUORUM = 2 -> asks A,B (or A,C) -> at least one has the new value
read at ONE after write at ONE can hit a replica that has not received the write yet.
```

### 2. Modelling a messaging inbox

Requirement: show the latest 50 messages in a conversation, and page back.

```sql
CREATE TABLE messages_by_conversation (
  conversation_id uuid,
  bucket          int,          -- e.g. month number, bounds partition size
  msg_id          timeuuid,
  sender          text,
  body            text,
  PRIMARY KEY ((conversation_id, bucket), msg_id)
) WITH CLUSTERING ORDER BY (msg_id DESC);

INSERT INTO messages_by_conversation (conversation_id, bucket, msg_id, sender, body)
VALUES (?, 202612, now(), 'alice', 'hello');

SELECT * FROM messages_by_conversation
WHERE conversation_id = ? AND bucket = 202612 LIMIT 50;
```

The read touches one partition and returns rows already sorted newest first. When the page is not full, query the previous bucket.

### 3. Python driver with consistency and a prepared statement

```python
from cassandra.cluster import Cluster
from cassandra import ConsistencyLevel
from cassandra.query import SimpleStatement

cluster = Cluster(["cass1.internal"])  # contact points, driver discovers the rest
session = cluster.connect("shop")
stmt = session.prepare(
    "SELECT order_id, total FROM orders_by_customer WHERE customer_id = ? LIMIT 20"
)
stmt.consistency_level = ConsistencyLevel.LOCAL_QUORUM
rows = session.execute(stmt, [customer_uuid])
for r in rows:
    print(r.order_id, r.total)
```

Complexity note: a partition-key read is O(log n) in rows within the partition plus a bounded number of SSTable lookups; it does not depend on cluster size.

## Pitfalls

- **Modelling like SQL.** Normalised tables plus `ALLOW FILTERING` turn into cluster-wide scans. Start from queries and duplicate data.
- **Unbounded partitions.** A partition keyed only by `user_id` that receives events forever will grow to gigabytes; add a time bucket to the key.
- **Hot partitions.** A single popular key, a "global counters" row, or monotonically increasing partition keys concentrate load on a few replicas.
- **Delete-heavy or queue patterns.** Tombstones accumulate and reads slow down or fail. Use TTL with TWCS or a different store (see [[messaging/messaging-fundamentals]]).
- **Skipping repair.** Without regular repair inside `gc_grace_seconds`, deleted data can resurrect and replicas drift.
- **Wrong consistency pairing.** `ONE` writes with `ONE` reads are not read-your-writes. Use `LOCAL_QUORUM` for both in most multi-DC setups.
- **Overusing LWT and logged batches.** Both are slower; a batch spanning many partitions stresses the coordinator.
- **Large `IN` lists and large collections.** Both push work to one coordinator or one partition.

> **Note:** Cassandra gives no foreign keys, no joins and no multi-row ACID transactions by default. If your domain needs those, a relational or distributed SQL database (see [[databases/newsql-distributed-sql]]) is usually the better fit; Cassandra shines for high-volume writes, time-series-like access and multi-region availability.

## Revision questions

<details>
<summary>What is the difference between the partition key and clustering columns in Cassandra?</summary>

The partition key is hashed to a token that decides which replica nodes store the row, so it controls distribution and must be supplied with equality in queries. Clustering columns decide the on-disk sort order of rows within a partition and enable efficient range and ordered reads inside it.

</details>

<details>
<summary>With RF = 3, how do you guarantee a read sees the latest successful write?</summary>

Make the read replica set and write replica set overlap: R + W > RF. For example write at QUORUM (2) and read at QUORUM (2), or write at ALL and read at ONE. Overlap guarantees at least one replica answering the read holds the newest timestamped value.

</details>

<details>
<summary>Why does Cassandra recommend one table per query, and what is the cost?</summary>

Reads are efficient only along the primary key, and there are no joins, so each access pattern needs a table whose key matches it. The cost is data duplication, more write work to keep copies in sync, and the application owning that consistency (often through batches).

</details>

<details>
<summary>What is a tombstone and why can it cause problems?</summary>

A tombstone is a deletion marker written because SSTables are immutable. Reads must scan and merge them, so many tombstones in a partition slow queries and can hit warn and failure thresholds. They are purged only after gc_grace_seconds and compaction; if repair has not spread them to all replicas by then, deleted data can come back.

</details>

<details>
<summary>Compare STCS, LCS and TWCS. When would you choose each?</summary>

STCS merges similar-sized files: good for write-heavy loads but reads touch many files and it needs spare disk. LCS keeps non-overlapping files per level: predictable read latency for read-heavy, update-heavy data at the cost of write amplification. TWCS groups by time window and drops whole expired windows: ideal for TTL time-series with no updates.

</details>

<details>
<summary>How does ScyllaDB differ from Cassandra?</summary>

It keeps the data model, CQL and replication ideas but is written in C++ with a shard-per-core design (no JVM, no shared locks between cores), aiming for better latency and node efficiency. It is a different codebase and operational surface, so verify feature parity and test your workload.

</details>

## Related

- [[databases/choosing-a-database]] for deciding when a wide-column store is appropriate
- [[databases/dynamodb]] for the managed Dynamo-style cousin with a similar key model
- [[databases/time-series-databases]] for the time-series use case Cassandra is often used for
- [[dbms/lsm-trees]] for the storage engine structure behind memtables and SSTables
- [[system-design/consistent-hashing]] and [[system-design/replication]] for the distribution foundations
- [[backend/nosql]] for the overview of NoSQL families
- [[backend/distributed-systems-cap]] for the CAP trade-offs behind tunable consistency
