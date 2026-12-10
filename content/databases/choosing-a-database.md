---
title: "Choosing a database"
summary: "A decision guide for picking a database by data model, access pattern, consistency need, scale and operational cost, with a comparison of every engine family in this roadmap."
parent: null
order: 10
level: beginner
tags: [databases, architecture, decision]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/
  - https://docs.aws.amazon.com/whitepapers/latest/choosing-the-right-database/
  - https://martin.kleppmann.com/2017/03/27/designing-data-intensive-applications.html
  - https://www.mongodb.com/docs/manual/
  - https://cassandra.apache.org/doc/latest/
---

## TL;DR

Pick a database by asking five questions: what is the shape of the data, how will it be read and written, how strong must consistency be, how much will it grow, and who will operate it. For most products the answer is **PostgreSQL**; reach for something else only when a specific workload (search, huge write volume, graph traversal, analytics, embedded use) clearly needs it.

## Explained simply

### The problem, before any jargon

Almost every app needs to remember things after it restarts: users, orders, messages, readings from sensors. The software that does this safely is a **database**: it stores data **durably** (it survives crashes and power cuts) and lets many people read and change it at once without corrupting it.

The difficulty is that there are dozens of database products, each built for a different kind of job, and their websites all claim to be fast and scalable. Pick by fashion and you can end up with a store that cannot answer your most common question, or one that loses a payment, or one your team cannot back up. The skill is to describe the job first and only then name a product. For most ordinary products the answer turns out to be the same boring, capable default: **PostgreSQL**.

### The picture to keep in your head

Think of databases as different kinds of storage containers in an office. You pick one by how you will need to fetch things later, not by which looks newest.

- A **relational database** (PostgreSQL, MySQL) is a filing cabinet of labelled folders that point at each other: a customer folder, an orders folder that names the customer. Each folder has a fixed set of fields, the **schema**. You can ask complicated questions across folders (a **join**), in a query language called **SQL**. It can also do several changes as one all-or-nothing unit, a **transaction**. The guarantees that make that safe are called **ACID**: all or nothing (atomic), rules always hold (consistent), parallel work does not interfere (isolated), and committed data survives a crash (durable).
- **SQLite** is a pocket notebook: the same filing idea, but it lives in one file inside your app, with no separate server to run.
- A **document store** (MongoDB) is a box of self-contained envelopes. Everything about one order, nested lines included, sits in one envelope. Great when you always fetch the whole envelope; clumsy when you want to compare across many envelopes.
- A **key-value store** (Redis, DynamoDB) is a coat check: hand over a ticket (the **key**), get the coat back instantly. You cannot ask "which coats are blue?".
- A **wide-column store** (Cassandra) is a huge row of coat checks across many buildings, built to take in enormous numbers of coats per second. You design one rack per question you will ask.
- A **search engine** (Elasticsearch, OpenSearch) is the index at the back of a book: it finds which pages mention a word and ranks them.
- A **column store** for analytics (ClickHouse, BigQuery) is a spreadsheet you read one column at a time, so totalling a billion rows is fast; editing one row is slow.
- A **graph database** (Neo4j) is a map of who knows whom, made for "friends of friends of friends".
- Others in the same office: **time-series** stores for timestamped readings, **vector** stores for finding "similar meaning" in AI search, and **distributed SQL** (CockroachDB, Spanner) that is a filing cabinet spread over several cities while still keeping ACID.

### Step by step: choosing for an online shop

A small team is building a shop: users, products, orders, payments, keyword search for products, and a weekly sales report. Walk through the five questions.

1. **What shape is the data?** Users, products and orders reference each other (an order has a user and several products). That is related, table-shaped data: points to relational.
2. **How is it read and written?** Many small reads and writes of a few rows each (view a product, place an order), plus keyword search, plus a weekly report that scans everything. Small reads and writes of a few rows are called **OLTP** (online transaction processing); big scans and totals are **OLAP** (online analytical processing).
3. **How correct must it be?** Placing an order must reduce stock, record the payment and create the order all together or not at all. That is a transaction across several tables: points to ACID. A product's view counter, by contrast, can be a little out of date.
4. **How big will it get?** Even thousands of orders a day is tiny for one modern server, which handles terabytes and tens of thousands of writes per second.
5. **Who will run it?** A small team that already knows SQL, using a managed cloud service for backups and failover.

| Need | First choice | Upgrade only if measured need appears |
| --- | --- | --- |
| Orders, payments, stock | PostgreSQL | (none for a long time) |
| Product keyword search | PostgreSQL full-text search | Elasticsearch or OpenSearch when ranking or filters outgrow it |
| Sessions and cart cache | Redis | |
| Weekly report | Run on a read-only copy (replica) | A data warehouse later |

Result: one main database plus a cache. Every extra store you add must be kept in sync, can fail on its own, and needs someone on call.

### A second case: when the default does not fit

50,000 sensors each send a reading every 10 seconds. That is 50,000 / 10 = 5,000 writes per second, or 5,000 x 86,400 = about 432 million rows per day. Nobody updates old rows; questions are "average of sensor X over the last hour" and dashboards; old data gets summarised and deleted. Here the shape (timestamped, append-only) and the pattern (time-window aggregates, retention) point to a **time-series** store such as TimescaleDB or ClickHouse rather than a plain table.

### Strong or eventual: the consistency question

**Strong consistency** means that once a write succeeds, every later read sees it. **Eventual consistency** means copies of the data catch up shortly, so a read may briefly see old data. Money, stock and bookings usually need strong; like counters and feeds can usually live with eventual. Most single-server relational databases are strong by default; some distributed stores let you choose per request.

### Using several databases at once

Real systems often combine stores: one **system of record** (the single source of truth, usually relational), a cache, a search index, and an analytics warehouse. The cache and search index are copies that can be rebuilt from the system of record, never the other way round. This is called **polyglot persistence**. It is a fine end state, but add each store only when a measured need appears.

### How you will use this

- In design interviews, state the workload (shape, access pattern, consistency, scale, operations) before naming any product.
- Default to PostgreSQL for business data, and justify every departure with a specific need.
- Reach for an extension of your existing database first (full-text search, JSON columns, pgvector) before adding a new system.
- Treat "NoSQL" as too vague to answer: ask which family and which workload.
- Warning signs: choosing a store to avoid designing a schema, using a cache as the only copy of data, or never having tested a restore from backup.

## Core idea

A **database** is software that stores data durably and lets you query and change it safely. Different engines make different trade-offs, so there is no best database, only a best fit. The skill interviewers test is naming the workload first and the product second.

### The five questions

1. **Data model.** Is the data tables with relationships (relational), nested documents, key-value pairs, wide rows, a graph of connections, a time series, or vectors?
2. **Access pattern.** Read-heavy or write-heavy? Point lookups by key, range scans, joins, ad-hoc analytics, full-text search? Is the query set known in advance?
3. **Consistency and transactions.** Do you need **ACID** transactions (atomic, consistent, isolated, durable) across several rows or tables, such as moving money? Or is eventual consistency acceptable, such as a like counter?
4. **Scale.** Data size, writes per second, number of regions. A single modern server handles terabytes and tens of thousands of writes per second, which is more than most products ever need.
5. **Operations and cost.** Managed or self-hosted? Does the team know it? How are backups, upgrades, failover and monitoring handled? A familiar engine often beats a theoretically better one.

### Database families

#### Relational (SQL) OLTP: PostgreSQL, MySQL, SQL Server, Oracle

Data lives in tables with a fixed **schema**, linked by keys, queried with SQL, protected by ACID transactions. Strong for business data with relationships (users, orders, payments). Scaling writes beyond one node is the hard part. See [[postgresql]] and [[mysql]].

#### Embedded relational: SQLite

A library, not a server: the database is one file inside your process. No network, no ops. Great for mobile, desktop, edge, tests and small sites. See [[sqlite]].

#### Document stores: MongoDB, Couchbase, Firestore

Store JSON-like documents; one document can hold nested data that would be several tables in SQL. Flexible schema, natural fit for aggregates read together. Joins and multi-document transactions are weaker or costlier. See [[mongodb]].

#### Key-value stores: Redis, Valkey, DynamoDB (also wide-column), etcd

Get and set by key, very fast. Used for caches, sessions, queues, counters, leaderboards. Limited query ability. See [[redis/redis-basics]] and [[dynamodb]].

#### Wide-column stores: Cassandra, ScyllaDB, HBase, Bigtable

Rows grouped by a **partition key** and spread over many nodes, optimised for massive write throughput and predictable key-based reads. You design tables per query. No joins. See [[cassandra]].

#### Search engines: Elasticsearch, OpenSearch, Solr, Typesense

Build **inverted indexes** for full-text search, ranking, facets and log analytics. Usually a secondary copy of data, not the source of truth. See [[elasticsearch-opensearch]].

#### Graph databases: Neo4j, Amazon Neptune, ArangoDB

Store nodes and edges and make multi-hop traversal cheap (friends of friends, fraud rings, recommendations). See [[graph-databases]].

#### Time-series databases: TimescaleDB, InfluxDB, Prometheus, ClickHouse for metrics

Optimised for append-heavy timestamped data, downsampling and retention. See [[time-series-databases]].

#### Columnar analytics (OLAP): ClickHouse, BigQuery, Snowflake, Redshift, DuckDB

Store data by column so scans and aggregations over billions of rows are fast. Poor at single-row updates. See [[columnar-analytics]].

#### NewSQL and distributed SQL: CockroachDB, YugabyteDB, Google Spanner, TiDB

SQL and ACID across many nodes and regions, at the price of higher latency per transaction and more complexity. See [[newsql-distributed-sql]].

#### Vector databases: pgvector, Pinecone, Qdrant, Milvus, Weaviate

Store embeddings and answer nearest-neighbour queries for semantic search and RAG. See [[vector-databases-overview]].

```mermaid
flowchart TD
  A["Need durable data storage"] --> B{"Single file, one app, no server?"}
  B -->|yes| S["SQLite"]
  B -->|no| C{"Multi-row ACID transactions on related data?"}
  C -->|yes| D{"Beyond one primary node writes or multi-region?"}
  D -->|no| P["PostgreSQL or MySQL"]
  D -->|yes| N["Distributed SQL or sharded Postgres"]
  C -->|no| E{"Dominant workload?"}
  E -->|"key lookups, huge scale"| K["DynamoDB or Cassandra"]
  E -->|"flexible documents"| M["MongoDB"]
  E -->|"full-text search"| ES["Elasticsearch or OpenSearch"]
  E -->|"graph traversal"| G["Graph database"]
  E -->|"metrics over time"| T["Time-series DB"]
  E -->|"big aggregations"| O["Columnar OLAP"]
```

### Consistency models in one paragraph

**Strong consistency** means a read after a write sees that write. **Eventual consistency** means replicas converge if writes stop, but a read may briefly return old data. The **CAP theorem** says that during a network partition a system must choose between consistency and availability; see [[backend/distributed-systems-cap]]. Most single-node relational databases are strongly consistent; Dynamo-style systems let you tune it per request.

### Polyglot persistence

Real systems often use several stores: PostgreSQL as the **system of record** (the source of truth), Redis as a cache, Elasticsearch for search, a warehouse for analytics. Each extra store adds sync lag, failure modes and on-call burden, so add one only when a measured need exists.

## Example

### Worked scenario 1: an online shop

Requirements: users, products, orders, payments; order creation must be atomic; reports weekly; product search by keyword.

- Orders, payments, inventory: PostgreSQL (ACID, joins, constraints).
- Product search: start with PostgreSQL full-text search (see [[postgres-indexes-and-json]]); add Elasticsearch only if relevance or facets outgrow it.
- Session and cart cache: Redis.
- Weekly reports: read replica first; a warehouse later.

### Worked scenario 2: IoT telemetry

50,000 devices each send a reading every 10 seconds: 5,000 writes per second, about 430 million rows per day (illustrative). Queries are "average of device X over the last hour" and dashboards. A time-series store (TimescaleDB or ClickHouse) with retention and downsampling fits better than a plain table with one huge B-tree index.

### Worked scenario 3: a decision checklist as code

A tiny helper that encodes the first-pass heuristic (a learning aid, not a rule):

```python
def suggest(workload: dict) -> str:
    if workload.get("embedded"):
        return "SQLite"
    if workload.get("vectors"):
        return "pgvector first; dedicated vector DB if >100M vectors"
    if workload.get("full_text_search") and workload.get("ranking_critical"):
        return "Elasticsearch/OpenSearch (plus the primary DB)"
    if workload.get("graph_traversal_depth", 0) >= 3:
        return "Graph DB"
    if workload.get("writes_per_sec", 0) > 200_000 and not workload.get("joins"):
        return "Cassandra/ScyllaDB/DynamoDB"
    if workload.get("analytics_scan_rows", 0) > 1_000_000_000:
        return "Columnar OLAP (ClickHouse/BigQuery/Snowflake)"
    if workload.get("multi_region_strong_consistency"):
        return "Distributed SQL (Spanner/CockroachDB/YugabyteDB)"
    return "PostgreSQL"

print(suggest({"writes_per_sec": 2000, "joins": True}))
# PostgreSQL
```

### Comparison table

| Engine family | Model | Consistency (typical) | Scale-out writes | Joins | Best at | Weak at |
| --- | --- | --- | --- | --- | --- | --- |
| PostgreSQL / MySQL | Relational | Strong, ACID | Hard (sharding) | Yes | General business data | Massive write fan-out |
| SQLite | Relational, embedded | Strong, single writer | No | Yes | Local, edge, tests | Many concurrent writers |
| MongoDB | Document | Tunable, ACID per doc and multi-doc | Sharding | Limited (lookup) | Aggregates, flexible schema | Complex relational queries |
| Redis / Valkey | Key-value, in-memory | Strong on one node | Cluster | No | Cache, counters, queues | Large datasets on disk |
| DynamoDB | Key-value / wide | Eventual or strong per read | Automatic | No | Predictable key access at any scale | Ad-hoc queries |
| Cassandra | Wide-column | Tunable | Linear | No | Write-heavy, multi-DC | Updates, ad-hoc queries |
| Elasticsearch / OpenSearch | Inverted index | Near-real-time | Sharding | Limited | Search, logs | Transactions |
| Neo4j | Graph | ACID | Limited | Traversals | Relationship queries | Bulk analytics |
| TimescaleDB / InfluxDB | Time series | Strong | Varies | Yes / limited | Metrics, IoT | General OLTP |
| ClickHouse / BigQuery | Columnar | Eventual/batch | Yes | Yes (heavy) | Scans and aggregates | Single-row updates |
| CockroachDB / Spanner | Distributed SQL | Strong | Yes | Yes | Global ACID | Latency, cost |
| pgvector / Qdrant | Vector | Varies | Varies | Varies | Similarity search | General queries |

## Pitfalls

- **Choosing by hype or résumé.** "We will need MongoDB-scale" for a product with 10 GB of data. Measure first; one Postgres node goes very far.
- **Ignoring the team.** A database nobody can operate (backup, restore, upgrade, tune) is a liability. Managed services reduce but do not remove this.
- **Picking NoSQL to avoid schema design.** The schema still exists, now implicitly in application code, and you lose constraints.
- **Using the cache or search index as the source of truth.** Redis and Elasticsearch can be rebuilt from the primary store; the reverse is risky.
- **Too many databases too early.** Every store adds sync pipelines, failure modes and cost. Prefer extensions (pgvector, Postgres FTS, JSONB) until they hurt.
- **Optimising for scale you do not have while ignoring correctness.** Losing money-related consistency is worse than slow queries.
- **Skipping restore tests.** A backup that was never restored is a hope, not a backup.
- **Forgetting data gravity.** Moving a 5 TB database later is a project; choose with the five-year shape in mind.

> **Note:** "NoSQL" is a negative definition covering unrelated systems. Never answer "should we use NoSQL?" without naming which family and which workload.

## Revision questions

<details>
<summary>How would you choose a database for a new SaaS product?</summary>

Start from the workload: relational data with transactions and reporting points to PostgreSQL. Check data model, access patterns, consistency needs, expected scale and team skills. Default to PostgreSQL and add specialised stores (Redis, search, warehouse) only when a measured requirement appears.

</details>

<details>
<summary>When would you pick Cassandra or DynamoDB over PostgreSQL?</summary>

When write throughput or data size exceeds what a single primary plus replicas can handle, access is mostly by known key, you need multi-region availability, and you can live without joins and ad-hoc queries. You must design tables per query up front.

</details>

<details>
<summary>What does OLTP versus OLAP mean and why does it matter for choice?</summary>

OLTP handles many small transactions touching a few rows (row stores like PostgreSQL). OLAP runs large scans and aggregations over many rows (column stores like ClickHouse, BigQuery). Running heavy analytics on the OLTP primary hurts latency, so analytics usually moves to a replica or a warehouse.

</details>

<details>
<summary>Explain polyglot persistence and its cost.</summary>

Using different databases for different jobs, such as Postgres for records, Redis for cache and Elasticsearch for search. The benefit is fit for purpose; the cost is data synchronisation, extra failure modes, more operations and eventual consistency between copies.

</details>

<details>
<summary>Is a vector database always required for RAG?</summary>

No. pgvector inside PostgreSQL handles millions of vectors with HNSW or IVFFlat indexes and keeps vectors next to relational data and transactions. Dedicated vector databases help at very large scale or with specialised filtering and operations needs.

</details>

## Related

- [[postgresql]] for the default choice
- [[mysql]] and [[sqlite]] for the other relational options
- [[mongodb]] and [[dynamodb]] for document and key-value stores
- [[newsql-distributed-sql]] for global ACID
- [[backend/databases-relational]] for the backend overview
- [[backend/nosql]] for NoSQL categories
- [[backend/distributed-systems-cap]] for consistency trade-offs
