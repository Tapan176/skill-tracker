---
title: "Sharding and partitioning"
summary: "Splitting data across nodes: range, hash and directory partitioning, choosing a shard key, hot keys, resharding strategies, cross-shard queries and joins, and local vs global secondary indexes."
parent: null
order: 50
level: intermediate
tags: [system-design, sharding, partitioning, databases]
updated: 2026-12-08
sources:
  - https://dataintensive.net/
  - https://www.postgresql.org/docs/current/ddl-partitioning.html
  - https://docs.mongodb.com/manual/sharding/
  - https://vitess.io/docs/
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
  - https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
---

## TL;DR

**Partitioning** splits one large dataset into pieces; **sharding** is partitioning spread across multiple machines, so each node stores and serves only part of the data. This scales writes and storage beyond one machine. The decisions that matter: the **shard key** (what you split by), the **scheme** (range, hash or directory), how to handle **hot keys**, how to **reshard** without downtime, and what you lose: cheap joins, transactions and global secondary indexes across shards.

## Core idea

### Why shard

Replication ([[replication]]) copies the same data to more machines; it scales reads and availability but not write throughput or dataset size. When one primary can no longer hold the data or absorb the writes, you **partition**: each partition (shard) holds a subset and each is itself usually replicated.

Escalation order, from [[scalability-basics]] and [[backend/database-scaling]]: index and query tuning, bigger machine, caching, read replicas, and only then sharding. Sharding is expensive in complexity, so delay it until measured need.

Terms: **partition** (the logical slice), **shard** (a partition placed on a node or replica group), **shard key** or **partition key** (the attribute that decides placement), **hot spot** (a partition receiving disproportionate load), **skew** (uneven data or load), **resharding** or **rebalancing** (moving data when partitions or nodes change).

### Partitioning schemes

```mermaid
flowchart LR
  K["Key"] --> R["Range: A-F, G-M, N-Z"]
  K --> H["Hash: hash(key) mod or ring"]
  K --> D["Directory: lookup table key to shard"]
```

#### Range partitioning

Each shard owns a contiguous range of key values (user ids 1 to 1M on shard 1, 1M to 2M on shard 2; or dates).

- Pros: **range scans** are efficient (all orders for one day, all keys between A and C), data stays sorted, easy to reason about. Used by Google Bigtable, HBase, TiKV and CockroachDB (which split ranges automatically), MongoDB range sharding.
- Cons: **hot spots** when access follows the key. If the key is a timestamp or auto-increment id, all new writes land on the last shard. Fixes: prefix the key with a bucket (for example `(hour_of_day, user_id)` or `(sensor_id, timestamp)`), or use a hashed key.
- Ranges need **splits** (a partition grows or becomes hot, split it in two) and **merges**; good systems do this automatically.

#### Hash partitioning

Compute `hash(key)` and map the hash to a shard: by modulo (poor, see [[consistent-hashing]]), by hash ranges (each shard owns a range of hash values, as in Cassandra tokens, DynamoDB, Couchbase), or by fixed number of slots (Redis Cluster's 16,384 slots).

- Pros: spreads keys uniformly, avoiding sequential hot spots.
- Cons: **range queries are lost**: neighbouring keys scatter, so a range scan must ask every shard (**scatter-gather**). Some systems offer a compound key to keep both: a hashed **partition key** picks the shard, and sorted **clustering columns** order rows within it (Cassandra, DynamoDB's partition key plus sort key). That supports "all messages in chat X ordered by time" efficiently.

#### Directory (lookup) partitioning

A **directory service** stores an explicit mapping from key (or key range, or tenant) to shard.

- Pros: total flexibility: move one big tenant to its own shard, rebalance individual keys, mix schemes.
- Cons: the directory is another component to scale, cache and keep available; it can become a bottleneck or SPOF. Used for multi-tenant SaaS (tenant to shard map) and by systems like Vitess's topology and MongoDB's config servers.

#### Comparison

| Scheme | Range scan | Load spread | Rebalancing | Typical use |
| --- | --- | --- | --- | --- |
| Range | Efficient | Risk of hot spots | Split and merge ranges | Time series, ordered scans, Bigtable-like stores |
| Hash (slots or ring) | Poor (scatter-gather) | Good | Move slots or vnode ranges | Key-value lookups, Dynamo-like stores, caches |
| Directory | Depends | Tunable | Edit the map and migrate | Multi-tenant, custom placement |
| Hybrid (hash prefix plus sorted suffix) | Efficient within partition | Good | Per partition | Feeds, chats, event logs |

### Choosing the shard key

This is the most important and least reversible decision. Criteria:

1. **High cardinality**: many distinct values (user id), not few (country, boolean).
2. **Even distribution** of data and of traffic.
3. **Aligned with the dominant query**: most requests should hit exactly one shard. For a multi-tenant product, `tenant_id`; for a chat app, `conversation_id`; for a social product, `user_id`.
4. **Co-location**: data frequently accessed together shares the key (a user's posts and settings), enabling single-shard transactions and joins.
5. **Stable**: avoid keys whose values change (moving a row between shards on update).

Anti-examples: monotonically increasing ids with range sharding (write hot spot), `country` (a few huge shards), `created_at` (all writes to one shard), `is_active` (two shards).

### Hot keys and skew

Even with a good hash, real traffic is skewed: one celebrity account, one viral product, one tenant that is 40% of load.

Mitigations:

- **Key salting / splitting**: append a random suffix (0 to 9) to a hot key on writes, spreading it over 10 partitions; reads query all 10 and merge. Applied only to known-hot keys because it complicates reads.
- **Dedicated shard** for a known heavy tenant (directory scheme).
- **Caching** in front for read-hot keys ([[backend/caching]]); replicas with read-any.
- **Adaptive splitting**: the system splits a hot range automatically (DynamoDB adaptive capacity, Bigtable and CockroachDB load-based splitting). Splitting cannot divide a single key, though.
- **Aggregation**: batch counters locally and flush periodically rather than updating one counter row per event.

### Resharding

Data grows and nodes change, so partition placement must change without long downtime.

| Strategy | How | Notes |
| --- | --- | --- |
| **hash mod N** | Recompute everything | Moves nearly all data. Avoid. |
| **Fixed number of partitions** | Create many more partitions than nodes (for example 1,000 for 10 nodes); assign partitions to nodes; add a node by moving some whole partitions | Used by Elasticsearch, Couchbase, Riak, Kafka consumers, Redis Cluster. Choose the count up front (too few limits growth; too many adds overhead). |
| **Consistent hashing with vnodes** | Nodes take ring ranges from neighbours | Cassandra, Dynamo-style |
| **Dynamic splitting** | Ranges split when too big or hot | HBase, TiKV, CockroachDB, MongoDB chunks |
| **Double write and cutover (online migration)** | Create new shard layout, backfill, dual-write, verify, switch reads, then stop writes to old | Needed for homegrown sharding |

A safe online migration pattern:

```mermaid
sequenceDiagram
  participant App
  participant Old as Old shard layout
  participant New as New shard layout
  App->>Old: reads and writes
  Note over Old,New: 1. Backfill copies existing data
  App->>Old: write
  App->>New: dual write
  Note over Old,New: 2. Verify checksums, compare
  App->>New: switch reads
  Note over Old,New: 3. Stop writes to old, decommission
```

Throttle the copy to protect production, make the backfill idempotent, and keep rollback possible until verification passes. Systems like Vitess (MoveTables, Reshard) and MongoDB's balancer automate this. Many systems also automate **automatic rebalancing** but operators often prefer manual approval, because automatic moves during a failure or load spike can cause **cascading** trouble.

### Cross-shard queries and joins

Once data is split, queries that do not include the shard key must **scatter-gather**: send to all shards, merge results. Latency is the slowest shard (tail latency worsens with more shards) and cost scales with shard count.

- **Joins**: only cheap when both sides live on the same shard. Approaches: shard related tables by the same key (co-location), **replicate small reference tables** to every shard (country codes, plans), denormalise the needed fields into the main row, or join in the application (fetch ids then batch fetch). Large distributed joins (shuffle hash joins) are what analytic engines do, not OLTP databases.
- **Aggregates and sorting**: partial aggregation per shard then merge (sum of sums, top-K of top-Ks); global `ORDER BY ... LIMIT` needs each shard to return its top K.
- **Transactions**: single-shard transactions are normal. **Cross-shard** transactions need two-phase commit or consensus-based protocols (Spanner, CockroachDB, Vitess's 2PC), with higher latency and failure modes; or use sagas for application-level consistency. See [[distributed-transactions]] and [[backend/transactions-isolation]]. The best design keeps the transaction within one shard by choosing the shard key well.
- **Global uniqueness and ids**: auto-increment per shard collides; use globally unique ids ([[unique-id-generation]]).

### Secondary indexes

A **secondary index** lets you query by an attribute other than the shard key (find user by email when sharded by user id). Two designs:

```mermaid
flowchart TB
  subgraph local["Local index: document-partitioned"]
    L1["Shard 1: data + its own index"]
    L2["Shard 2: data + its own index"]
  end
  subgraph global["Global index: term-partitioned"]
    G["Index sharded by indexed value"] --> D1["points to data on any shard"]
  end
```

| Aspect | Local (document-partitioned) | Global (term-partitioned) |
| --- | --- | --- |
| Index lives | With each shard's own data | Separately partitioned by the indexed value |
| Write | One shard, cheap and consistent | May touch another shard (the index shard), often asynchronous |
| Read by indexed value | Scatter-gather across all shards | Single index partition, then fetch rows |
| Consistency | Immediately consistent with data | Often eventually consistent |
| Examples | MongoDB, Elasticsearch, Cassandra local indexes, Postgres partition-local indexes | DynamoDB global secondary indexes (eventually consistent), Spanner and CockroachDB global indexes (transactional) |

Pick **local** when reads usually include the shard key anyway, or when write simplicity matters; pick **global** when lookups by the secondary attribute are frequent and must be fast. A common manual pattern is a **lookup table** `email -> user_id` sharded by email, effectively a hand-built global index; maintain it with transactional outbox or events ([[backend/ddd-cqrs-event-sourcing]]).

### Partitioning inside one database

Partitioning within a single node is a related, lighter tool: PostgreSQL declarative partitioning (range, list, hash) splits a big table into child tables on one server. Benefits: **partition pruning** (queries scan only relevant partitions), cheap dropping of old data (`DROP` a month's partition instead of a huge `DELETE`), smaller indexes, parallel maintenance. It does not add machines; combine with sharding or foreign data wrappers if needed. See [[databases/postgres-scaling]].

### Managed and middleware solutions

Rather than building shard routing yourself, consider: **Vitess** (MySQL sharding layer, behind YouTube-scale and others), **Citus** (distributed PostgreSQL), **MongoDB sharded clusters**, **Cassandra/ScyllaDB**, **DynamoDB**, **CockroachDB, TiDB, Spanner and YugabyteDB** (distributed SQL with automatic range sharding; see [[databases/newsql-distributed-sql]]). Application-level sharding (a router library plus many databases) gives control but you own migrations, resharding, cross-shard queries and backups.

## Explained simply

A library with one filing cabinet runs out of room and the librarian is overworked. You buy more cabinets. How do you decide which book goes in which cabinet? By first letter of the title (range): easy to browse A to C, but "The" and "A" starts overload some cabinets. By a number computed from the title (hash): even spread, but browsing alphabetically now means checking every cabinet. By a card index telling you the cabinet for each book (directory): flexible, but you must maintain the index. If every question is "all books by this author" you should have filed by author. That choice, your shard key, is the one you cannot easily redo.

## Example

### 1. Hash routing with fixed logical partitions (Python)

```python
import zlib

LOGICAL_PARTITIONS = 1024             # fixed forever; plenty of headroom
# partition -> physical node, stored in a config store (the "directory")
placement = {p: f"db{p % 4}" for p in range(LOGICAL_PARTITIONS)}   # 4 nodes today

def partition_of(user_id: int) -> int:
    return zlib.crc32(str(user_id).encode()) % LOGICAL_PARTITIONS

def node_for(user_id: int) -> str:
    return placement[partition_of(user_id)]

print(node_for(42), node_for(43))

# add db4: reassign ~1/5 of partitions, copy only those partitions' data, update the map
for p in range(0, LOGICAL_PARTITIONS, 5):
    placement[p] = "db4"
```

Because the key space is split into 1,024 logical partitions first, adding a node moves whole partitions, never recomputing every key.

### 2. Compound key: hash for spread, sort for range (CQL)

```sql
-- Cassandra: partition key (chat_id) picks the shard; clustering key orders rows within it
CREATE TABLE messages (
  chat_id   uuid,
  sent_at   timeuuid,
  sender_id uuid,
  body      text,
  PRIMARY KEY ((chat_id), sent_at)
) WITH CLUSTERING ORDER BY (sent_at DESC);

-- Single-partition, ordered, fast:
SELECT * FROM messages WHERE chat_id = ? LIMIT 50;
```

For a chat that could grow without bound, add a time bucket to the partition key, `PRIMARY KEY ((chat_id, month), sent_at)`, so one partition never grows unbounded. See [[design-chat-system]].

### 3. Splitting a hot counter (TypeScript, Redis-style)

```typescript
const SPLITS = 16;

// write: spread increments over 16 sub-keys
async function incr(redis: any, key: string) {
  const slot = Math.floor(Math.random() * SPLITS);
  await redis.incr(`${key}:${slot}`);
}

// read: sum all sub-keys (one MGET; in Redis Cluster use hash tags to colocate)
async function read(redis: any, key: string): Promise<number> {
  const keys = Array.from({ length: SPLITS }, (_, i) => `${key}:${i}`);
  const vals: (string | null)[] = await redis.mget(keys);
  return vals.reduce((a, v) => a + Number(v ?? 0), 0);
}
```

Writes spread over 16 partitions; reads cost 16 lookups. Apply only to the few keys that need it.

### Worked estimate: how many shards?

```text
Data: 20 TB total now, growing 5 TB/year; comfortable per-shard size 1 TB (fast backup/restore)
Writes: 40,000 writes/s peak; a shard handles ~5,000 writes/s comfortably
By size : 20 TB / 1 TB = 20 shards now, 40 in 4 years
By writes: 40,000 / 5,000 = 8 shards
=> plan for 32 to 64 logical partitions' worth of growth; start with 24 shards
   (size-bound), each replicated 3x (72 nodes), and pick 1,024 logical partitions
   so shards can double without changing the hash function.
```

(All numbers illustrative; derive yours from load tests.)

## Pitfalls

- **Wrong shard key.** Changing it later means rewriting all data. Validate with real query logs before committing.
- **Sequential keys with range sharding.** Timestamps and auto-increment ids create a permanent hot shard. Hash or bucket them.
- **Scatter-gather on the hot path.** If a common query lacks the shard key, latency and cost multiply with shard count; add a global index or denormalised lookup.
- **Cross-shard transactions by accident.** Shard so that business transactions fit one shard; otherwise adopt sagas or a distributed SQL engine knowingly.
- **Hot keys ignored.** Hashing equalises key counts, not traffic. Monitor per-partition load and have a mitigation plan.
- **Too few or too many partitions.** Too few caps scaling; thousands per node add metadata and overhead. Pick a count that leaves headroom (for example 10 to 100x nodes).
- **Treating resharding as an afterthought.** Rehearse it before you need it; automate backfill, dual write, verification and rollback.
- **Per-shard auto-increment ids.** They collide and leak ordering. Use UUIDs or Snowflake-style ids.

> **Note:** The terms partition and shard are used loosely and differently by each system (MongoDB shard, Kafka partition, Cassandra token range, Elasticsearch primary shard, Postgres partition). Read what a system means by the word before reasoning about its guarantees.

## Revision questions

<details>
<summary>What is the difference between replication and sharding?</summary>

Replication keeps copies of the same data on multiple nodes for availability and read scaling. Sharding splits distinct subsets of data across nodes to scale storage and write throughput. Production systems combine them: each shard is replicated.

</details>

<details>
<summary>Compare range, hash and directory partitioning.</summary>

Range keeps ordered data contiguous (efficient range scans, risk of hot spots with monotonic keys). Hash spreads keys uniformly (good load balance, range queries need scatter-gather). Directory uses an explicit lookup of key or tenant to shard (maximally flexible, but the directory must be scaled and kept available). Hybrids hash a prefix and sort the rest.

</details>

<details>
<summary>How do you choose a good shard key?</summary>

High cardinality, evenly distributed data and traffic, aligned with the dominant access pattern so most queries hit one shard, co-locating data that is accessed or updated together, and stable over time. For example, `tenant_id` for multi-tenant SaaS or `conversation_id` for chat.

</details>

<details>
<summary>How would you reshard a live system with no downtime?</summary>

Prefer a design with many fixed logical partitions so you move whole partitions. For an actual migration: backfill data to the new layout, dual-write new changes, verify consistency, switch reads, then cut off the old layout while keeping rollback available. Throttle copying, make steps idempotent, and automate with tools such as Vitess or a database's balancer.

</details>

<details>
<summary>Local vs global secondary indexes: trade-offs?</summary>

Local indexes are stored with each shard, so writes are single-shard and consistent but queries by the indexed attribute must scatter-gather. Global indexes are partitioned by the indexed value so lookups hit one index partition, but writes may span shards and are often asynchronous, giving eventual consistency.

</details>

<details>
<summary>A celebrity account makes one shard hot even with hash partitioning. What can you do?</summary>

Cache reads and use replicas for read-any, split the hot key across several sub-keys with random suffixes (writes spread, reads aggregate), move the heavy tenant to a dedicated shard via a directory, and for counters use local batching. Hashing balances key count, not request rates, so monitor per-partition load.

</details>

## Related

- [[consistent-hashing]] for placement that survives node changes
- [[replication]] for replicating each shard
- [[backend/database-scaling]] for the escalation path before sharding
- [[distributed-transactions]] for transactions across shards
- [[unique-id-generation]] for globally unique ids with no central counter
- [[databases/postgres-scaling]] for partitioning and scaling PostgreSQL
- [[databases/mongodb-aggregation-scaling]] for MongoDB sharding
- [[design-key-value-store]] for a partitioned store design
