---
title: "MongoDB aggregation, replica sets and sharding"
summary: "The aggregation pipeline and its stages, how replica sets elect a primary, read and write concerns, and how sharded clusters distribute data with shard keys (ranged, hashed, zoned)."
parent: mongodb
order: 10
level: advanced
tags: [mongodb, aggregation, replication, sharding]
updated: 2026-12-08
sources:
  - https://www.mongodb.com/docs/manual/core/aggregation-pipeline/
  - https://www.mongodb.com/docs/manual/replication/
  - https://www.mongodb.com/docs/manual/core/replica-set-elections/
  - https://www.mongodb.com/docs/manual/reference/write-concern/
  - https://www.mongodb.com/docs/manual/sharding/
  - https://www.mongodb.com/docs/manual/core/sharding-shard-key/
---

## TL;DR

The **aggregation pipeline** transforms documents through ordered **stages** (`$match`, `$group`, `$lookup`, ...). A **replica set** keeps copies of the data on several nodes with automatic failover via elections, and **write/read concerns** tune the durability and visibility you get. **Sharding** splits a collection across replica sets using a **shard key**; choosing that key (cardinality, frequency, monotonicity) is the highest-stakes decision.

## Core idea

### The aggregation pipeline

An **aggregation pipeline** is an array of stages. Each stage receives the documents output by the previous stage and emits new ones, like a Unix pipe. It is MongoDB's answer to SQL `WHERE` + `GROUP BY` + `JOIN` + window functions.

```mermaid
flowchart LR
  C[(orders)] --> M["$match: status paid"]
  M --> L["$lookup: customers"]
  L --> G["$group: by country, sum total"]
  G --> S["$sort: revenue desc"]
  S --> P["$limit 5"]
```

Stages worth knowing:

| Stage | Purpose | SQL analogy |
| --- | --- | --- |
| `$match` | Filter documents (can use indexes if early) | `WHERE` / `HAVING` |
| `$project` / `$addFields` / `$set` | Reshape, compute fields | `SELECT` expressions |
| `$group` | Aggregate by key with accumulators (`$sum`, `$avg`, `$min`, `$max`, `$push`, `$addToSet`, `$first`, `$last`) | `GROUP BY` |
| `$sort`, `$limit`, `$skip` | Order and page | `ORDER BY`, `LIMIT`, `OFFSET` |
| `$unwind` | One output document per array element | lateral flatten / unnest |
| `$lookup` | Left outer join with another collection (same database) | `LEFT JOIN` |
| `$facet` | Several sub-pipelines on the same input | multiple queries |
| `$bucket`, `$bucketAuto` | Histogram-like grouping | `CASE` + `GROUP BY` |
| `$setWindowFields` | Window functions (since 5.0) | `OVER (PARTITION BY ...)` |
| `$count`, `$sortByCount` | Convenience counters | `COUNT(*)` |
| `$out`, `$merge` | Write results to a collection (`$merge` can upsert/merge incrementally) | `INSERT ... SELECT` |
| `$graphLookup` | Recursive traversal of a self-referencing collection | recursive CTE |
| `$geoNear`, `$search`, `$vectorSearch` | Geo, Atlas full-text, Atlas vector search (must be first stage) | specialised |

### Pipeline performance rules

1. **Put `$match` and `$sort` first** so they use indexes. The optimiser reorders some stages (for example moving a `$match` before a `$project`), but do not rely on it.
2. **Reduce early**: `$match` and `$project` to shrink documents before `$group` or `$lookup`.
3. **Memory limit**: blocking stages (`$group`, `$sort`) are limited to 100 MB per stage unless you pass `allowDiskUse: true` (in recent versions disk use is on by default for the server).
4. `$lookup` needs an index on the foreign field, otherwise it scans per input document. On sharded clusters the "from" collection support has grown over versions; check your version.
5. Use `explain()` on aggregates to confirm index use.

### Replica sets

A **replica set** is a group of `mongod` processes holding the same data: one **primary** accepting all writes, and one or more **secondaries** replicating from it. Replication uses the **oplog** (`local.oplog.rs`), a capped collection of idempotent operations. Secondaries tail the oplog and apply it in order.

```mermaid
flowchart LR
  App["Application driver"] -->|writes| P["Primary"]
  P -->|oplog| S1["Secondary 1"]
  P -->|oplog| S2["Secondary 2"]
  S1 <-->|heartbeats| S2
  P <-->|heartbeats| S1
```

Member types: **arbiter** (votes but holds no data; avoid it in modern deployments because it weakens `majority` guarantees), **hidden** (replicates but is invisible to clients, used for backups and analytics), **delayed** (a hidden member lagging by a fixed time, a safety net against bad deploys), and **priority 0** (never becomes primary).

**Elections.** Members exchange heartbeats every 2 seconds. If a secondary cannot reach the primary for the **election timeout** (default 10 seconds, `electionTimeoutMillis`), it calls an election. MongoDB uses a **Raft-like protocol** (protocol version 1): candidates request votes for a new **term**, and a candidate needs votes from a **majority** of voting members. Hence use an odd number of voters (3, 5, 7; max 7 voting members, up to 50 members total). With 3 voting nodes you survive 1 failure; with 2 nodes, a failure leaves no majority and the set goes read-only. See [[system-design/consensus-raft]] for the underlying idea.

During failover, the driver's **retryable writes** (default on in modern drivers) automatically retry once after a new primary is elected, using a transaction number to avoid applying the write twice. A write acknowledged only by the old primary but not replicated may be **rolled back** when that node rejoins; this is why `w: "majority"` matters.

### Write concern, read concern, read preference

Three knobs control the consistency and durability trade-off.

**Write concern** (`w`, `j`, `wtimeout`) says how many nodes must acknowledge a write:

| Value | Meaning | Risk |
| --- | --- | --- |
| `w: 0` | Fire and forget | Silent loss |
| `w: 1` | Primary acknowledged (in memory) | Rollback after failover |
| `w: "majority"` | Majority of voting data-bearing members | Survives failover; slower |
| `w: <n>` or tag set | Specific count or data centre | Custom durability |
| `j: true` | Also wait for the journal to be flushed on the node(s) | Durable against node crash |

Since MongoDB 5.0 the implicit default is `w: "majority"` (with exceptions such as when arbiters make a majority unreachable). Check your version's docs.

**Read concern** says what data a read may see:

| Level | Meaning |
| --- | --- |
| `local` | Latest data on that node, may later be rolled back (default for reads outside transactions on primary) |
| `available` | Like local, may return orphaned documents on shards; fastest |
| `majority` | Data acknowledged by a majority; will not be rolled back |
| `linearizable` | Reflects all majority-acknowledged writes before the read began; primary only; slow |
| `snapshot` | Consistent snapshot, used in transactions |

**Read preference** chooses *which node* serves a read: `primary` (default), `primaryPreferred`, `secondary`, `secondaryPreferred`, `nearest`. Reading from secondaries gives scale for read-heavy workloads at the price of **replication lag** (stale reads). **Causal consistency** sessions can give read-your-writes across nodes.

Together, `w: "majority"` + `readConcern: "majority"` avoids lost writes and phantom data after failover; for strong "read your own write" on the primary, the default is typically sufficient.

### Sharding

When data or throughput outgrows one replica set, **sharding** partitions a collection horizontally across **shards** (each shard is itself a replica set). General theory: [[system-design/sharding-partitioning]].

Components of a **sharded cluster**:

- **Shards**: replica sets holding subsets of data.
- **mongos**: stateless query routers; applications connect to these.
- **Config servers**: a replica set storing cluster metadata (which chunk range lives on which shard).

```mermaid
flowchart TD
  A["Application"] --> R1["mongos"]
  A --> R2["mongos"]
  R1 --> CFG[("Config servers (replica set)")]
  R2 --> CFG
  R1 --> S1["Shard A (replica set)"]
  R1 --> S2["Shard B (replica set)"]
  R2 --> S2
  R2 --> S3["Shard C (replica set)"]
```

Data is divided into **chunks**: contiguous ranges of **shard key** values (default max around 128 MB in current versions). A **balancer** moves chunks between shards to even out data. A **targeted query** includes the shard key and goes to one shard; a **scatter-gather** (broadcast) query without it hits every shard.

### Choosing a shard key

The shard key is a field (or compound of fields) present in every document. Since 4.4 you can refine it by appending a suffix field, and since 5.0 you can **reshard** a collection online with `reshardCollection`, but this is a heavy operation, so still choose carefully. Evaluate by:

- **Cardinality**: many distinct values, so data can split into many chunks. A key like `country` (200 values) caps scaling.
- **Frequency**: no single value dominates (a **jumbo chunk** that cannot be split).
- **Monotonic change**: keys that always increase (`ObjectId`, timestamp) send all inserts to the newest chunk, creating a **hot shard**.
- **Query isolation**: the key should appear in your most common queries so they target one shard.

Strategies:

| Strategy | How | Pros | Cons | Use when |
| --- | --- | --- | --- | --- |
| **Ranged** | Contiguous ranges of key values | Efficient range queries, targeted | Hot spots on monotonic keys | Non-monotonic, range-queried key |
| **Hashed** | Hash of the key value | Even distribution, good for monotonic keys | Range queries scatter-gather | Insert-heavy, equality lookups |
| **Compound** | Several fields, e.g. `{ tenantId: 1, _id: 1 }` | Isolation per tenant plus high cardinality | Needs prefix in queries | Multi-tenant apps |
| **Zoned** | Tag shard ranges to specific shards or regions | Data locality, residency rules, tiering | Operational complexity | Geo-pinning, hot/cold tiers |

Unique indexes on a sharded collection must include the shard key as a prefix.

## Explained simply

Aggregation is an assembly line: raw orders enter, each station filters, reshapes or totals them, and a summary leaves. The order of stations matters; throw away what you do not need first.

A replica set is a team where one person (primary) takes all the notes and the others copy them. If the note-taker disappears, the rest vote and a new one is chosen, but only if more than half of the team is still there to vote. "Majority write concern" means you only consider a note safe when more than half the team has copied it.

Sharding is splitting a huge phone book into volumes by surname ranges (ranged), or by a hash so volumes fill evenly (hashed). The shard key decides which volume you open; if you ask without the surname you must check every volume.

## Example

### 1. Top 3 countries by revenue

```javascript
db.orders.aggregate([
  { $match: { status: "paid", createdAt: { $gte: ISODate("2026-01-01") } } }, // uses index on status+createdAt
  { $lookup: { from: "customers", localField: "customerId", foreignField: "_id", as: "cust" } },
  { $unwind: "$cust" },
  { $group: { _id: "$cust.country", revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
  { $sort: { revenue: -1 } },
  { $limit: 3 }
]);
// Output (illustrative):
// { _id: "US", revenue: 183000, orders: 940 }
// { _id: "DE", revenue: 97000,  orders: 510 }
// { _id: "IN", revenue: 71000,  orders: 802 }
```

### 2. Initiating a 3-node replica set and a majority write

```javascript
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "db1.example.internal:27017", priority: 2 },
    { _id: 1, host: "db2.example.internal:27017" },
    { _id: 2, host: "db3.example.internal:27017" }
  ]
});
rs.status().members.map(m => [m.name, m.stateStr]); // PRIMARY, SECONDARY, SECONDARY

db.payments.insertOne(
  { orderId: 1001, amount: 49.9 },
  { writeConcern: { w: "majority", j: true, wtimeout: 5000 } } // survives failover
);
```

### 3. Sharding a collection with a hashed key vs a compound key

```javascript
sh.enableSharding("shop");

// Insert-heavy event log: avoid hot shard from monotonic _id
sh.shardCollection("shop.events", { userId: "hashed" });

// Multi-tenant orders: tenant isolation plus good cardinality
sh.shardCollection("shop.orders", { tenantId: 1, orderId: 1 });

// Query with the shard key prefix is targeted to one shard; check:
db.orders.find({ tenantId: "acme", orderId: 5 }).explain().queryPlanner.winningPlan.stage; // SINGLE_SHARD
```

### Comparing scaling options

| Need | Tool |
| --- | --- |
| High availability, read scale-out | Replica set + secondary reads |
| Dataset or write rate exceeds one machine | Sharding |
| Regional data residency | Zoned sharding |
| Offline analytics | Hidden secondary or Atlas analytics node |

## Pitfalls

- **Two-node replica sets (or an arbiter instead of a data node).** One failure loses the majority or weakens `majority` durability. Use three data-bearing voters.
- **Reading from secondaries without accepting staleness.** Lag breaks read-your-writes; use causal sessions or read from primary.
- **`$lookup` as a habit.** It is a join without relational planner sophistication; heavy use suggests re-modelling ([[mongodb]]).
- **Monotonic ranged shard key.** `ObjectId`, timestamp or auto-increment as a ranged key sends every insert to one shard.
- **Low-cardinality shard key.** Cannot split chunks past the number of distinct values, causing jumbo chunks.
- **Scatter-gather everywhere.** Queries lacking the shard key hit all shards and scale latency with shard count.
- **Sharding too early.** It adds routers, config servers and operational burden. Scale vertically and add indexes first.
- **Unbounded `$group` with `$push`.** Pushing all documents into one array can exceed the 16 MiB document limit.

> **Note:** Defaults changed across versions (implicit write concern majority in 5.0+, resharding in 5.0+, `allowDiskUse` behaviour, chunk size). Always verify against the docs for the version you run, and prefer MongoDB 7.0 or 8.0 for new deployments.

## Revision questions

<details>
<summary>How does a MongoDB replica set elect a new primary?</summary>

Secondaries heartbeat the primary; if none is heard within the election timeout (default 10s), an eligible secondary becomes a candidate, increments the term, and requests votes. It wins with votes from a majority of voting members and a sufficiently up-to-date oplog. This is a Raft-like protocol, so you need a majority of voters reachable.

</details>

<details>
<summary>What is the difference between write concern and read concern?</summary>

Write concern defines how many replicas must acknowledge a write (and optionally journal it) before the client gets success. Read concern defines the consistency and isolation of the data returned (local, majority, linearizable, snapshot). Using majority for both avoids returning or relying on data that could be rolled back after failover.

</details>

<details>
<summary>What makes a good shard key?</summary>

High cardinality, even frequency distribution, non-monotonic values, and presence in the common queries so that they target a single shard. Hashed keys fix monotonic inserts but lose range queries. Compound keys such as tenant plus id combine isolation and cardinality.

</details>

<details>
<summary>Why can sharding on a timestamp or ObjectId be harmful?</summary>

Values increase monotonically, so all new inserts fall in the highest chunk on one shard, creating a write hot spot while the balancer scrambles to migrate chunks. Use a hashed shard key or a compound key that begins with a well-distributed field.

</details>

<details>
<summary>What is the difference between $match placed early versus late in a pipeline?</summary>

An early `$match` (and `$sort`) can use indexes and reduces the number of documents flowing through expensive stages like `$group` and `$lookup`. Late `$match` operates on in-memory documents with no index. The optimiser can hoist some matches but cannot hoist those that depend on computed fields.

</details>

<details>
<summary>A write returned success then vanished after a failover. How?</summary>

It was acknowledged with `w: 1` by the old primary only. After the primary failed, a secondary without that oplog entry was elected, and when the old primary rejoined it rolled the unreplicated write back. Using `w: "majority"` prevents this because a majority-acknowledged write exists on the future primary.

</details>

## Related

- [[mongodb]] for documents, schema patterns and indexes
- [[system-design/sharding-partitioning]] for general partitioning strategies
- [[system-design/replication]] for leader-follower replication in general
- [[system-design/consensus-raft]] for the election algorithm family
- [[system-design/consistency-models]] for linearizability and causal consistency
- [[backend/database-scaling]] for the wider scaling playbook
- [[databases/cassandra]] for a leaderless alternative to primary-secondary
