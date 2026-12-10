---
title: "NoSQL databases"
summary: "The four main NoSQL families (key-value, document, wide-column and graph), how each stores and queries data, modelling around access patterns, CAP and eventual consistency, and how to choose between them and PostgreSQL. Examples with Redis, MongoDB and Cassandra."
parent: databases-relational
order: 30
level: intermediate
tags: [database]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/
  - https://www.mongodb.com/docs/manual/core/data-modeling-introduction/
  - https://www.mongodb.com/docs/manual/core/transactions/
  - https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/index.html
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
  - https://neo4j.com/docs/cypher-manual/current/introduction/
  - https://www.postgresql.org/docs/current/datatype-json.html
---

## TL;DR

**NoSQL** ("not only SQL") is a family of databases that drop the relational table model for something shaped around specific access patterns: **key-value** stores (Redis, DynamoDB) look up a value by key extremely fast; **document** stores (MongoDB) keep nested JSON-like records; **wide-column** stores (Cassandra) spread huge write-heavy datasets across many machines by partition key; **graph** databases (Neo4j) follow relationships. They trade joins, flexible queries and sometimes strong consistency for scale, speed or flexibility. Model data around the queries you will run, and keep PostgreSQL as the default unless one of these strengths is a clear, real need.

## Explained simply

### The problem, before any jargon

A relational database such as PostgreSQL stores data in tables with fixed columns and lets you ask almost any question with SQL, joining tables together as needed. That flexibility has costs that start to hurt in a few situations:

- You need answers in well under a millisecond, millions of times a minute (login sessions, rate limits, caches).
- You write billions of rows a day, more than one machine can hold, possibly across several continents.
- Every record has a different shape (a laptop has RAM and CPU fields, a shirt has size and colour).
- Your questions are about chains of relationships ("friends of friends who like this post"), which in SQL means joining a table to itself again and again.

**NoSQL** ("not only SQL") is the name for databases that give up some of SQL's flexibility to be very good at one of these jobs. The catch, and the single most important idea on this page: with these databases you decide your questions *first*, then shape the data to answer them.

### The picture to keep in your head

Four ways to store things in a building.

- A **key-value store** (Redis, DynamoDB) is a coat check. You hand in a coat, get ticket 42, and later say "42" to get it back instantly. The **key** is the ticket, the **value** is the coat. The attendant never looks inside, so you cannot ask "show me every red coat".
- A **document store** (MongoDB) is a folder per order. Everything about order 981 (customer number, items, shipping address) sits in one folder, a **document**: a JSON-like record with nested fields. Folders sit in drawers called **collections**, and two folders may contain different kinds of pages.
- A **wide-column store** (Cassandra) is a giant post office with one pigeonhole per customer. The thing that picks the pigeonhole is the **partition key**; everything in one pigeonhole is a **partition** and lives on the same machines. Inside, letters are kept sorted by a **clustering column**, such as date. Filing mail is extremely fast, but "all letters from Tuesday, any customer" means opening every pigeonhole.
- A **graph database** (Neo4j) is a corkboard of photos joined by strings: "Asha FOLLOWS Ben", "Ben LIKES Post 7". The photos are **nodes**, the strings are **relationships**. "Who is two strings from Asha?" is answered by following strings, not by searching everything.

How do these scale to huge sizes? By **horizontal scaling**: adding machines instead of buying a bigger one. Data is split across machines by key (**partitioning** or **sharding**), and each piece is copied to several machines (**replication**) so one failure loses nothing.

### Step by step: designing for one question in Cassandra

The question: "show user 42's latest activity, newest first".

1. **Pick the partition key from the question.** The question always names one user, so `user_id` is the partition key. All of user 42's activity lands in one partition.
2. **Pick the sort order from the question.** "Newest first" means clustering by `created_at` descending.
   ```sql
   PRIMARY KEY ((user_id), created_at)
   ) WITH CLUSTERING ORDER BY (created_at DESC);
   ```
3. **Insert four events**: user 42 logs in at 10:00, views product 7 at 10:05, buys order 981 at 10:07; user 7 logs in at 09:00.

| Partition | Rows, in stored order |
| --- | --- |
| user_id 42 | 10:07 purchase, 10:05 view, 10:00 login |
| user_id 7 | 09:00 login |

4. **Ask the question.** `SELECT ... WHERE user_id = 42 LIMIT 2` goes to one partition, already sorted, and returns the 10:07 purchase and the 10:05 view. Fast at any scale.
5. **Ask a different question.** `SELECT * ... WHERE kind = 'purchase'` names no partition. Cassandra refuses it with an error suggesting `ALLOW FILTERING`, because it would have to scan every machine.
6. **The NoSQL answer** is not to force it, but to add a second table, for example `purchases_by_day`, and write each purchase into both tables. Duplicating data on purpose like this is **denormalisation**, and it is normal here.
7. **Plan for growth.** A very active user's partition keeps growing. Adding a time bucket, `PRIMARY KEY ((user_id, month), created_at)`, keeps each partition small.

Compare with PostgreSQL: one `activity` table and an index would answer both questions, and any future one. That is exactly the flexibility you trade away.

### Embed or reference: the document store decision

In MongoDB, order 981 can **embed** its items and address, because they are always read with the order and belong only to it. One read returns everything, and a single-document write is always atomic (all or nothing). But the order should **reference** the customer by `customerId` instead of copying the whole customer, because the customer is shared by many orders and changes independently. Never embed something that grows forever, such as all of a user's events: a MongoDB document is capped at 16 MB.

### Consistency: why reads can be stale

With copies on several machines, a read might hit a copy that has not received the latest write yet. **Eventual consistency** means all copies agree once writes stop, but not instantly. The **CAP theorem** says that when the network splits machines apart (a **partition** in the network sense), a database must either refuse some requests to stay correct (**consistency**) or answer with possibly stale data (**availability**). Most NoSQL systems let you choose per request. In Cassandra, if reads and writes both use `QUORUM` (a majority of the copies), every read overlaps with the latest write, so you get up-to-date answers at the cost of a little speed.

### Picking one

- Lookup by key, very fast, often expiring after a while (sessions, counters, locks): Redis or Valkey. Treat it as a cache, not your only copy of important data, unless you configured and tested its persistence.
- Self-contained records read and written whole, with varying shape: MongoDB or DynamoDB.
- Huge write volume, time series, several regions: Cassandra or ScyllaDB.
- Questions that hop across many relationships: Neo4j.
- Joins, ad-hoc questions, transactions across many records, or you cannot list your queries yet: PostgreSQL, which also stores flexible JSON in `jsonb` columns.

### How to spot it

- Someone says "we need NoSQL to scale" for an app one PostgreSQL server could handle: push back.
- A design document lists access patterns before tables: that is NoSQL thinking done right.
- A query needs `ALLOW FILTERING` or scans a whole collection: a table or index is missing for that question.
- Most traffic hits one partition key (by country, by today's date): a **hot partition**; choose a key with many distinct values, such as user ID.
- Reads right after writes sometimes show old data: check the consistency setting.

## Core idea

### Why NoSQL exists

Relational databases (see [[databases-relational]]) are excellent general-purpose tools, but some workloads strain them:

- **Massive scale**: billions of writes a day, spread across data centres, more than one server can hold.
- **Very low latency**: sub-millisecond lookups for sessions, rate limits, caches.
- **Changing or nested shapes**: product catalogues where every category has different attributes.
- **Relationship-heavy questions**: "friends of friends who like X", which become many self-joins in SQL.

NoSQL databases emerged in the late 2000s (inspired by Google's Bigtable and Amazon's Dynamo papers) to serve these cases. Most achieve scale through **horizontal scaling**: adding more machines instead of a bigger one. Two techniques make that possible:

- **Partitioning** (or **sharding**): splitting data across nodes by a **partition key**, usually by hashing it. All data with the same key lives together.
- **Replication**: keeping copies of each partition on several nodes for availability and read capacity.

The price: operations that need data from many partitions (joins, arbitrary filters, global transactions) become slow or unavailable, so you **design the data model around your queries**.

### The four families

| Family | Data model | Typical query | Examples | Great for | Weak at |
| --- | --- | --- | --- | --- | --- |
| **Key-value** | Key maps to an opaque value (or a typed structure) | `GET user:42` | Redis, Valkey, DynamoDB, etcd | Caches, sessions, counters, rate limits, locks, leaderboards | Querying by anything but the key |
| **Document** | JSON-like documents with nested fields and arrays, grouped in collections | `find({status: "paid"})` | MongoDB, Couchbase, Firestore | Aggregates read and written as a unit, varied schemas | Many-to-many relations, cross-document joins |
| **Wide-column** | Rows grouped into partitions by key, sorted by clustering columns inside | `WHERE user_id = ? ORDER BY ts DESC` | Apache Cassandra, ScyllaDB, HBase, Bigtable | Huge write volumes, time series, multi-region | Ad-hoc queries, aggregations, joins |
| **Graph** | Nodes and relationships, both with properties | `(a)-[:FOLLOWS*2]->(b)` | Neo4j, Amazon Neptune, Memgraph | Recommendations, fraud rings, network paths | Bulk analytics on simple tabular data |

```mermaid
flowchart TB
    subgraph KV["Key-value"]
        K1["session:abc"] --> V1["user 42, role admin"]
    end
    subgraph DOC["Document"]
        D1["order 981: customer, items array, address"]
    end
    subgraph WC["Wide-column"]
        P1["partition user 42"] --> R1["ts 10:02, view"]
        P1 --> R2["ts 10:01, login"]
    end
    subgraph G["Graph"]
        N1((Asha)) -->|FOLLOWS| N2((Ben))
        N2 -->|LIKES| N3((Post 7))
    end
```

### Key-value stores

A **key-value store** is a giant dictionary. You `SET` and `GET` by key; the store does not look inside the value. **Redis** keeps everything in memory (with optional persistence to disk) and adds rich **data structures**: strings, hashes, lists, sets, **sorted sets** (members ordered by a score), streams, and more. Operations are atomic, and keys can have a **TTL** (time to live) after which they expire automatically. Valkey is a community fork of Redis created in 2024 with the same commands.

**Amazon DynamoDB** is a managed key-value and document store: each item has a **partition key** and optional **sort key**, giving predictable single-digit-millisecond access at any scale, provided you model access patterns up front.

### Document stores

A **document** is a self-contained, JSON-like record (MongoDB stores **BSON**, a binary JSON with extra types such as dates and `ObjectId`). Documents live in **collections**, and different documents can have different fields: the schema is **flexible** (the application, or an optional validator, enforces it).

The key modelling decision is **embed versus reference**:

- **Embed** related data that is read together and owned by the parent: an order's line items and shipping address inside the order document. One read gets everything; one write updates it atomically (single-document writes are always atomic).
- **Reference** data that is shared, large, or grows without bound: store `customerId` in the order rather than embedding the whole customer, and do not embed a user's millions of events.

MongoDB supports secondary indexes, an **aggregation pipeline** for grouping and joining (`$lookup`), and multi-document ACID transactions (since 4.0 on replica sets and 4.2 on sharded clusters), though leaning on them heavily suggests the data might fit a relational model better.

### Wide-column stores

**Apache Cassandra** (and the compatible ScyllaDB) stores tables whose **primary key** has two parts:

- The **partition key** decides which nodes store the row (by hashing it). All rows with the same partition key form one **partition**, stored together.
- **Clustering columns** decide the sort order of rows *inside* a partition.

Queries must specify the partition key; you can then range-scan within the partition by clustering column. There are no joins, so you **denormalise**: one table per query, duplicating data as needed. Writes are extremely fast (appended to a commit log and an in-memory table, later flushed to immutable files called SSTables), and every node is equal (no single leader), so clusters span regions and survive node failures.

Cassandra lets you choose a **consistency level** per query: `ONE` (fastest, may read stale data), `QUORUM` (a majority of replicas), `ALL`. If reads and writes both use `QUORUM`, every read overlaps with the latest write, giving strong consistency for that data.

### Graph databases

A **graph database** stores **nodes** (entities) and **relationships** (typed, directed edges) as first-class data, each with properties. Following a relationship is a pointer hop, not a join, so multi-hop queries stay fast as data grows. Neo4j uses the **Cypher** query language, and ISO published **GQL**, a standard graph query language based on similar ideas, in 2024:

```text
// Who do Asha's follows follow, that Asha does not already follow?
MATCH (a:User {name: 'Asha'})-[:FOLLOWS]->(:User)-[:FOLLOWS]->(rec:User)
WHERE rec <> a AND NOT (a)-[:FOLLOWS]->(rec)
RETURN rec.name, count(*) AS mutuals ORDER BY mutuals DESC LIMIT 5;
```

### Consistency, CAP and BASE

In a distributed database, a **network partition** (some nodes cannot reach others) will eventually happen. The **CAP theorem** says that during a partition a system must choose between:

- **Consistency** (every read sees the latest write, or gets an error), or
- **Availability** (every request gets a non-error answer, possibly stale).

The "P" is not optional in practice, so the real choice is C or A *during a partition*. The **PACELC** extension adds: **E**lse, in normal operation, you trade **L**atency against **C**onsistency (waiting for more replicas is slower).

**Eventual consistency** means that if writes stop, all replicas converge to the same value eventually, but reads in between may be stale. Many NoSQL systems describe themselves as **BASE** (Basically Available, Soft state, Eventually consistent) in contrast to ACID. In practice, most modern systems are tunable: DynamoDB offers eventually or strongly consistent reads, Cassandra has per-query consistency levels, and MongoDB has read and write concerns.

| System (default setup) | Leaning during a partition | Notes |
| --- | --- | --- |
| PostgreSQL primary + replicas | Consistency on the primary | Replicas may lag; failover is a separate process |
| MongoDB replica set | Consistency (one primary accepts writes) | Majority write concern for durability |
| Cassandra | Availability, tunable | `QUORUM` reads and writes for strong consistency |
| DynamoDB | Availability, tunable | Strongly consistent reads optional, cost more |
| Redis single node | Not distributed | Redis Cluster and replicas add trade-offs (async replication can lose acknowledged writes on failover) |

### Choosing: a practical guide

```mermaid
flowchart TD
    A[New data to store] --> B{"Need joins, ad-hoc queries, strong transactions?"}
    B -->|yes| PG["PostgreSQL (with jsonb for flexible parts)"]
    B -->|no| C{"Main access pattern?"}
    C -->|"lookup by key, sub-ms, expiring"| R["Redis or Valkey"]
    C -->|"self-contained aggregates, varied shape"| M[MongoDB or DynamoDB]
    C -->|"huge write volume, time series, multi-region"| CS["Cassandra or ScyllaDB"]
    C -->|"many-hop relationships"| N[Neo4j]
```

Many systems use **polyglot persistence**: PostgreSQL as the source of truth, Redis as a cache and for rate limiting, maybe a search engine (OpenSearch, Elasticsearch) for full-text search. Remember PostgreSQL alone covers many "NoSQL" needs: `jsonb` columns with GIN indexes for flexible documents, `UNLOGGED` tables or Redis for ephemeral data, and partitioning for large tables. Each new database adds operational cost: backups, upgrades, monitoring and expertise.

## Example

Run the servers with Docker. Images: `redis:8`, `mongo:8`, `cassandra:5`.

### 1. Redis: sessions, counters, locks and a leaderboard

```bash
docker run -d --name redis -p 6379:6379 redis:8
docker exec -it redis redis-cli          # interactive prompt; type the commands below
```

```text
SET session:abc123 '{"userId":42,"role":"admin"}' EX 3600
GET session:abc123
TTL session:abc123
INCR page:home:views
INCR page:home:views
SET lock:job:7 worker-1 NX EX 30
SET lock:job:7 worker-2 NX EX 30
ZADD leaderboard 3200 asha 4100 ben 2750 chen
ZREVRANGE leaderboard 0 1 WITHSCORES
ZINCRBY leaderboard 1000 chen
ZREVRANK leaderboard chen
```

What each line does: a session expiring in an hour (`EX 3600`), its remaining lifetime, an atomic page-view counter, a simple lock (`NX` = only set if the key does not exist, so only one worker gets it; `EX 30` releases it automatically if the worker crashes), and a sorted-set leaderboard.

Expected output:

```text
OK
"{\"userId\":42,\"role\":\"admin\"}"
(integer) 3600
(integer) 1
(integer) 2
OK
(nil)
(integer) 3
1) "ben"
2) "4100"
3) "asha"
4) "3200"
"3750"
(integer) 1
```

Worker 2's `SET ... NX` returned `(nil)`: the lock was taken. After adding 1000 points Chen ranks second (`ZREVRANK` is zero-based, highest score first). Each command is a single atomic operation, so a thousand app servers can increment the same counter safely.

### 2. MongoDB: embedding, querying and indexing documents

```bash
docker run -d --name mongo -p 27017:27017 mongo:8
docker exec -it mongo mongosh shop        # opens the "shop" database
```

```js
// One order = one document. Items and address are embedded: always read with the order.
db.orders.insertMany([
  { _id: 981, customerId: 42, status: "paid", createdAt: ISODate("2026-12-01T10:00:00Z"),
    shipTo: { city: "Pune", country: "IN" },
    items: [ { sku: "MUG", qty: 2, priceCents: 1250 }, { sku: "PEN", qty: 5, priceCents: 199 } ] },
  { _id: 982, customerId: 42, status: "new", createdAt: ISODate("2026-12-03T09:30:00Z"),
    shipTo: { city: "Pune", country: "IN" },
    items: [ { sku: "NOTEBOOK", qty: 1, priceCents: 600 } ] },
  { _id: 983, customerId: 7, status: "paid", createdAt: ISODate("2026-12-02T15:00:00Z"),
    shipTo: { city: "Berlin", country: "DE" }, giftWrap: true,      // extra field: allowed
    items: [ { sku: "MUG", qty: 1, priceCents: 1250 } ] }
])

// Query into nested fields and arrays with dot notation; second argument is a projection.
db.orders.find({ "shipTo.country": "IN", "items.sku": "MUG" }, { _id: 1, status: 1 })

// Index the fields of the most common query: a customer's orders, newest first.
db.orders.createIndex({ customerId: 1, createdAt: -1 })

// Aggregation pipeline: revenue per SKU from paid orders.
db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },                                   // one document per line item
  { $group: { _id: "$items.sku",
              revenueCents: { $sum: { $multiply: ["$items.qty", "$items.priceCents"] } } } },
  { $sort: { revenueCents: -1 } }
])
```

Expected output:

```text
{ acknowledged: true, insertedIds: { '0': 981, '1': 982, '2': 983 } }
[ { _id: 981, status: 'paid' } ]
customerId_1_createdAt_-1
[
  { _id: 'MUG', revenueCents: 3750 },
  { _id: 'PEN', revenueCents: 995 }
]
```

The whole order, with its items, came from a single document read: no joins. Notice document 983 has a `giftWrap` field the others lack. Use a **schema validator** (`db.createCollection("orders", { validator: { $jsonSchema: {...} } })`) in real projects so flexibility does not become chaos.

### 3. Cassandra: one table per query, partitioned for scale

Design question: "show a user's latest activity, newest first". In Cassandra you design the table for exactly that query.

```bash
docker run -d --name cass -p 9042:9042 cassandra:5
# wait about a minute for startup, then:
docker exec -it cass cqlsh
```

```sql
CREATE KEYSPACE app WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};
-- In production use NetworkTopologyStrategy with replication_factor 3 per data centre.
USE app;

CREATE TABLE activity_by_user (
  user_id    bigint,
  created_at timestamp,
  kind       text,
  detail     text,
  PRIMARY KEY ((user_id), created_at)          -- partition key: user_id; clustering: created_at
) WITH CLUSTERING ORDER BY (created_at DESC);  -- rows stored newest first inside a partition

INSERT INTO activity_by_user (user_id, created_at, kind, detail) VALUES (42, '2026-12-06 10:00:00+0000', 'login', 'web');
INSERT INTO activity_by_user (user_id, created_at, kind, detail) VALUES (42, '2026-12-06 10:05:00+0000', 'view', 'product 7');
INSERT INTO activity_by_user (user_id, created_at, kind, detail) VALUES (42, '2026-12-06 10:07:00+0000', 'purchase', 'order 981');
INSERT INTO activity_by_user (user_id, created_at, kind, detail) VALUES (7,  '2026-12-06 09:00:00+0000', 'login', 'ios');

-- Efficient: one partition, already sorted.
SELECT created_at, kind, detail FROM activity_by_user WHERE user_id = 42 LIMIT 2;

-- Not allowed: no partition key, would need to scan every node.
SELECT * FROM activity_by_user WHERE kind = 'purchase';
```

Expected output:

```text
 created_at                      | kind     | detail
---------------------------------+----------+-----------
 2026-12-06 10:07:00.000000+0000 | purchase | order 981
 2026-12-06 10:05:00.000000+0000 |     view | product 7

(2 rows)
InvalidRequest: Error from server: code=2200 [Invalid query] message="Cannot execute this query as it might involve data filtering and thus may have unpredictable performance. If you want to execute this query despite the performance unpredictability, use ALLOW FILTERING"
```

The rejection is the point: Cassandra refuses queries that cannot be answered from one partition. To answer "all purchases", you would write each purchase into a second table such as `purchases_by_day` (partitioned by day) at the same time, deliberately duplicating data. Also note that a partition grows forever here; for very active users, add a time bucket to the partition key, such as `PRIMARY KEY ((user_id, month), created_at)`, to keep partitions reasonably small (a common guideline is tens of megabytes at most).

## Pitfalls

- **Choosing NoSQL "for scale" you do not have.** A single PostgreSQL server handles a lot of traffic. Adopting Cassandra or MongoDB for a small app adds complexity without benefit. Start relational unless an access pattern clearly needs something else.
- **Modelling NoSQL like relational tables.** Normalising into many collections and joining in application code gives you the downsides of both. In document and wide-column stores, list your queries first and shape data (embed, duplicate) to answer each with one read.
- **Unbounded documents or partitions.** Embedding every comment in a post, or one Cassandra partition per user forever, eventually hits size limits (MongoDB documents max 16 MB) and slow reads. Reference unbounded data and bucket partitions by time.
- **Bad partition keys (hot partitions).** Partitioning by `country` or `date` sends most traffic to a few nodes. Choose high-cardinality keys that spread load evenly, such as user ID.
- **Ignoring consistency settings.** Reading from a replica right after writing can return stale data. Know your database's defaults (read and write concerns, consistency levels) and pick stronger settings where correctness matters.
- **Treating Redis as a durable primary database by default.** It is in memory; depending on persistence settings (RDB snapshots, AOF) a crash can lose recent writes, and asynchronous replication can lose acknowledged writes on failover. Keep the source of truth elsewhere unless you configured and tested durability.
- **No schema at all.** "Schemaless" really means the schema lives in your code. Add validators, version your document shapes, and write migrations for old documents.
- **Using `ALLOW FILTERING` or collection scans in production.** They work in development and time out at scale. Add a table or an index designed for the query.

> **Note:** In relational databases you model the data and then write any query you like. In NoSQL you list the queries first and model the data to serve them. If you cannot list the queries yet, that is a strong sign to start with PostgreSQL.

## Revision questions

<details>
<summary>Name the four NoSQL families with one example database and one good use case each.</summary>

Key-value: Redis, for sessions, caching and rate limiting. Document: MongoDB, for product catalogues or orders stored as self-contained aggregates. Wide-column: Cassandra, for high-volume time series such as activity feeds or IoT readings. Graph: Neo4j, for recommendations or fraud detection that follow relationships.

</details>

<details>
<summary>In MongoDB, when do you embed related data and when do you reference it?</summary>

Embed data that belongs to the parent, is read with it, and is bounded in size, such as an order's line items. Reference data that is shared by many parents, changes independently, or can grow without limit, such as a customer referenced by many orders or a user's event history.

</details>

<details>
<summary>What does the CAP theorem actually say, and what does PACELC add?</summary>

During a network partition, a distributed system must choose between consistency (every read sees the latest write or errors) and availability (every request gets a response, possibly stale). PACELC adds that, even without a partition, there is a trade-off between latency and consistency, because waiting for more replicas takes longer.

</details>

<details>
<summary>Why does Cassandra reject a query without the partition key, and how do you serve that query instead?</summary>

Without the partition key it cannot know which nodes hold matching rows, so it would have to scan the entire cluster, with unpredictable performance. You create another table partitioned by the attribute you query on and write to both tables (denormalisation).

</details>

<details>
<summary>What would happen if you partitioned an orders table in a distributed database by order status?</summary>

There are only a few status values, so nearly all orders, and all the write traffic for new orders, would land in one or two partitions (hot partitions) while other nodes sit idle. The cluster could not scale. A high-cardinality key such as customer ID or order ID spreads load evenly.

</details>

<details>
<summary>Practical: using Redis, implement a fixed-window rate limit of 100 requests per minute per user. Which commands?</summary>

For each request, compute a key like `rate:42:202612061005` (user plus current minute), run `INCR` on it, and if the result is 1, also `EXPIRE` it for 60 seconds. If the returned count is above 100, reject with HTTP `429`. Wrap `INCR` and `EXPIRE` in a `MULTI`/`EXEC` transaction or a Lua script so the expiry is never forgotten.

</details>

## Related

- [[databases-relational]]
- [[transactions-isolation]]
- [[caching]]
- [[system-design]]
- [[message-queues]]
- [[data-science/big-data-spark]]
