---
title: "Columnar analytics: ClickHouse, BigQuery and DuckDB"
summary: "How column-oriented engines make analytical queries fast: column storage, compression, vectorized execution, ClickHouse MergeTree variants, BigQuery slots, DuckDB in-process, plus Parquet, Snowflake, Druid and when not to use them."
parent: null
order: 110
level: intermediate
tags: [databases, olap, clickhouse, duckdb]
updated: 2026-12-09
sources:
  - https://clickhouse.com/docs/engines/table-engines/mergetree-family/mergetree
  - https://cloud.google.com/bigquery/docs/storage_overview
  - https://duckdb.org/docs/stable/
  - https://parquet.apache.org/docs/
  - https://research.google/pubs/dremel-interactive-analysis-of-web-scale-datasets-2/
  - https://www.cidrdb.org/cidr2005/papers/P19.pdf
---

## TL;DR

**OLAP** (online analytical processing) queries scan millions or billions of rows but touch only a few columns, for example "revenue per country per day". **Columnar** engines store each column contiguously, compress it heavily and process it in batches (**vectorized execution**), so such queries run orders of magnitude faster than on a row store like PostgreSQL. The price is slow single-row updates and point lookups. ClickHouse (self-run or cloud server), BigQuery (serverless warehouse) and DuckDB (embedded, in-process) are the three engines to know.

## Explained simply

### The problem, before any jargon

Databases get two very different kinds of question. An online shop asks "load order 4711" or "save this payment": tiny, about one record, needed in milliseconds, thousands of times a second. That is **OLTP** (online transaction processing), and ordinary databases like PostgreSQL and MySQL are built for it.

The finance team asks "revenue per country per month for the last two years": one big question that has to look at millions or billions of records, but only at two or three of their fields. That is **OLAP** (online analytical processing). Run it on the shop's normal database and it crawls, because that database is laid out for the first kind of question. **Columnar** engines (ClickHouse, BigQuery, DuckDB and others) are laid out for the second kind, and answer it many times faster.

### The picture to keep in your head

Imagine a spreadsheet of one million sales, with 50 columns, printed on paper.

- A **row store** is a stack of one million pages. Each page is one sale with all 50 fields. To total the "amount" field you must flip through every page, reading 49 fields you do not care about on each one. Great for "show me everything about sale 4711" (one page); terrible for totals.
- A **column store** is 50 notebooks, one per column. The "amount" notebook lists a million amounts, one after another. To total the amounts you open that one notebook and read straight down.
- Because each notebook holds one kind of value, it can be written very compactly. If the "country" notebook says "DE" 5,000 times in a row, you write "DE × 5000". That trick is **run-length encoding**. Replacing long repeated words like "Germany" with small codes is **dictionary encoding**. Together these are **compression**, and a 10× shrink is common.
- Instead of adding amounts one at a time, the reader adds them a thousand at a time with one sweep. That is **vectorized execution**: processing batches of values per step, which modern CPUs do very efficiently.
- On the cover of each notebook section, someone wrote the smallest and largest value inside. If you only want sales after 1 January and a section's largest date is in December, you skip that section without opening it. Those cover notes are **zone maps** (min/max per block), and skipping is called **pruning**.

Where the analogy shows the cost: to see everything about sale 4711 you must open all 50 notebooks, and to add one new sale you must write a line in all 50. So column stores are slow at single-record reads and updates, and prefer new data in big batches.

### Step by step: one revenue query, two layouts

Query: `SELECT country, SUM(amount) FROM sales GROUP BY country` on a table of 1,000,000 rows and 50 columns. Assume each value takes 8 bytes (a simplification).

1. **Row store reads.** It must read every row in full: 1,000,000 × 50 × 8 bytes = **400 MB**.
2. **Column store reads.** Only the `country` and `amount` columns: 1,000,000 × 2 × 8 bytes = **16 MB**. That is 2/50 of the data, a 25× saving before anything else.
3. **Compression.** With a 10× compression ratio (common, but it depends on the data), those two columns are about **1.6 MB** on disk.
4. **Processing.** The engine loads, say, 1,024 amounts and 1,024 country codes at a time and adds each batch into per-country totals in a tight loop, instead of one call per row.
5. **Pruning.** Add `WHERE ts >= '2026-12-01'`. If the data is stored roughly in time order, most blocks have a maximum `ts` before December and are skipped outright.

Here is what dictionary plus run-length encoding does to a tiny, sorted `country` column:

| Stage | What is stored |
| --- | --- |
| Raw | DE, DE, DE, DE, US, US, US, FR |
| Dictionary (DE=0, US=1, FR=2) | 0, 0, 0, 0, 1, 1, 1, 2 |
| Run-length | (0, 4), (1, 3), (2, 1) |

Eight strings became three small pairs. On a million rows sorted by country, the gain is enormous.

### The three engines in one paragraph each

**ClickHouse** is an open-source columnar database server you run yourself or rent as ClickHouse Cloud, popular for events, logs and real-time dashboards. Its main table type, **MergeTree**, writes each insert as a sorted, immutable chunk (a **part**) and merges small parts into bigger ones in the background. It keeps one index entry per **granule** of 8,192 rows, so the index is tiny and lives in memory. Because each insert makes a part, you insert in batches, not row by row.

**BigQuery** is Google Cloud's serverless warehouse: you never see servers, you just run SQL. Storage and compute are separate, and work is spread across thousands of workers. With on-demand pricing you pay per TiB of data scanned (as of December 2026), so `SELECT *` is expensive and selecting two columns from a few date partitions is cheap. The topic works out an example: reading 3 of 40 columns for 7 of 365 days of a 10 TiB table scans about 14 GiB.

**DuckDB** is a library you import into Python, like SQLite but columnar. There is no server: it reads Parquet and CSV files straight off disk, uses all your CPU cores, and suits notebooks, local analysis and pipeline steps. It allows only one writing process, so it is not a shared server for a team.

One more name: **Parquet** is an open columnar *file* format, with blocks of rows and per-column min/max statistics. Almost every analytics engine reads it, which makes it the common storage layer for data lakes.

### Where columnar fits, and where it does not

Columnar engines usually sit *beside* the main database, not instead of it. The shop keeps orders in PostgreSQL (the system of record, fast single-row updates), and a pipeline copies changes into ClickHouse or BigQuery for analysis. Updates and deletes in a column store are possible but slow and batch-oriented, and warehouses do not enforce relationships between tables the way a transactional database does.

### When you will meet this

- Dashboards, reports or ad-hoc questions that sum or count over millions of rows.
- Event, log or clickstream data that arrives constantly and is rarely changed.
- A BigQuery bill that depends on how many bytes your queries scan.
- Exploring a folder of Parquet or CSV files on a laptop (DuckDB).
- A slow analytics query on PostgreSQL that is really an OLAP job in the wrong place.
- The wrong direction too: if you need "update order 4711 now", a column store is the wrong tool.

## Core idea

### OLTP vs OLAP

Two very different workloads hit databases:

- **OLTP** (online transaction processing): many small reads and writes of single rows, such as "load order 4711" or "insert a payment". Latency in milliseconds, strong consistency, many concurrent users. This is PostgreSQL, MySQL, DynamoDB territory.
- **OLAP** (online analytical processing): few queries, each scanning huge ranges, aggregating (`SUM`, `COUNT`, `AVG`, `GROUP BY`) and joining. Latency in seconds is fine; throughput of scanned bytes matters. Typical consumers are dashboards, reports, ad-hoc analysis and machine learning feature extraction.

A **data warehouse** is a database (or service) tuned for OLAP, usually fed from OLTP systems and event streams by an ETL/ELT pipeline. A **data lake** is cheap object storage holding raw files; a **lakehouse** layers table semantics (Iceberg, Delta Lake, Hudi) on top of those files so engines can query them like tables.

### Row store vs column store

A **row store** keeps all fields of one row together on disk. Reading one whole row is a single contiguous read, which is perfect for OLTP. A **column store** keeps all values of one column together.

```mermaid
flowchart TB
  subgraph Row["Row layout on disk"]
    R1["id=1 | country=DE | amount=20 | ts=..."]
    R2["id=2 | country=US | amount=35 | ts=..."]
  end
  subgraph Col["Column layout on disk"]
    C1["id: 1, 2, 3, ..."]
    C2["country: DE, US, DE, ..."]
    C3["amount: 20, 35, 12, ..."]
  end
```

For `SELECT country, SUM(amount) FROM sales GROUP BY country` on a 50-column table, a row store must read every byte of every row from disk (all 50 columns), while a column store reads only the `country` and `amount` files, about 2/50 of the data. That alone is a 25x I/O saving (50 divided by 2) before any compression.

### Why columns compress so well

Values in a column share a type and often a narrow range, so they compress far better than mixed row data. Columnar engines pick **encodings** per column chunk, then apply a general codec such as LZ4 or ZSTD on top:

| Encoding | What it does | Good for |
| --- | --- | --- |
| **Dictionary** | Replaces repeated strings by small integer codes | Low-cardinality columns such as country, status |
| **Run-length (RLE)** | Stores `(value, count)` pairs | Sorted or repeated values |
| **Delta / delta-of-delta** | Stores differences between neighbours | Timestamps, monotonically increasing ids |
| **Bit-packing / frame of reference** | Uses only as many bits as the value range needs | Small integers |
| **Gorilla / XOR** | Stores XOR of consecutive floats | Metrics, sensor data |

Ten-fold compression is common, so a 1 TB row-store table may shrink to roughly 100 GB or less (illustrative; it depends heavily on data).

### Vectorized execution

Classic databases use the **Volcano** (iterator) model: each operator pulls one row at a time from its child. The function-call overhead per row dominates. Columnar engines instead process **vectors** (batches of say 1,024 to 65,536 values) per call. Benefits: fewer calls, tight loops that stay in CPU cache, and **SIMD** (single instruction, multiple data) instructions that add or compare 4 to 16 values in one CPU instruction. An alternative design, **query compilation** (used in HyPer and Umbra, and partly in Snowflake and Redshift), generates machine code per query. ClickHouse and DuckDB are vectorized; both approaches beat row-at-a-time by a wide margin.

### Pruning: not reading data at all

- **Sparse primary index / sort order**: data is sorted by a key so a range filter skips whole blocks.
- **Zone maps (min/max per block)**: each block records its min and max, so `WHERE ts > X` skips blocks whose max is below X. Parquet row groups, DuckDB row groups and BigQuery blocks all do this.
- **Partitioning**: data is split by a coarse key (usually date); a filter on that key reads only matching partitions.
- **Skip indexes and bloom filters**: probabilistic structures that say "this block definitely does not contain value V".

### ClickHouse

**ClickHouse** is an open-source (Apache 2.0) column-oriented database that you run yourself or consume as ClickHouse Cloud. It is built for real-time analytics on append-heavy data (events, logs, metrics, clickstream). Its storage is organised around **table engines**; the workhorse family is **MergeTree**.

How **MergeTree** works:

1. Every `INSERT` writes a new immutable **part** (a directory of per-column files), sorted by the table's `ORDER BY` key.
2. A background process **merges** small parts into bigger ones, keeping them sorted (the LSM-tree idea).
3. A **sparse primary index** stores one entry per **granule** (8,192 rows by default), not per row, so it is tiny and always in memory.
4. `PARTITION BY` (commonly `toYYYYMM(ts)`) groups parts so old data can be dropped or moved by partition cheaply.
5. `TTL` rules delete or move old rows or columns automatically.

Because inserts create parts, you should insert in **batches** (thousands to hundreds of thousands of rows) or use async inserts; row-by-row inserts create too many parts ("too many parts" error).

MergeTree family variants (each is a "type" with a different merge-time behaviour):

| Engine | Behaviour at merge time | Use when |
| --- | --- | --- |
| `MergeTree` | Just keeps data sorted | Default: events, logs |
| `ReplacingMergeTree` | Keeps the last row (by version column) for each sorting key | Deduplication, latest-state tables (eventual: duplicates may exist until merged, use `FINAL` or `argMax`) |
| `SummingMergeTree` | Sums numeric columns of rows with the same key | Simple counters per key |
| `AggregatingMergeTree` | Merges partial aggregate states (`AggregateFunction` columns) | Incremental rollups fed by materialized views |
| `CollapsingMergeTree` / `VersionedCollapsingMergeTree` | Cancels pairs of rows with `sign` = +1 / -1 | Mutable data modelled as state changes |
| `Replicated*MergeTree` | Same as above plus replication via ClickHouse Keeper | Production clusters (HA) |
| `Distributed` | Not storage: a view across shards | Query many shards as one table |

Other ClickHouse tools worth knowing: **materialized views** (an insert trigger that transforms and writes rows to another table, used for pre-aggregation), **projections** (an alternative sort order or pre-aggregate stored inside the table), and the `LowCardinality(String)` type (dictionary encoding). ClickHouse supports `UPDATE`/`DELETE` as asynchronous **mutations** that rewrite parts, so use them rarely (newer versions also have lightweight deletes and updates, but the design is still append-first).

### BigQuery

**BigQuery** is Google Cloud's serverless data warehouse. You do not manage servers: you load or federate data and run SQL.

- **Storage**: tables live in **Capacitor**, a columnar format, on Google's distributed file system (Colossus). Storage and compute are **separated**, so each scales independently.
- **Compute**: queries run on **slots** (units of CPU and memory) with a **Dremel**-style tree: a root server splits the query, thousands of leaf workers scan column shards in parallel, and intermediate nodes aggregate. Data moves between stages through an in-memory shuffle tier.
- **Pricing models** (as of December 2026, check current pricing): **on-demand** charges per TiB of data scanned by the query; capacity pricing (**editions**: Standard, Enterprise, Enterprise Plus) charges for slot-hours, with autoscaling. Storage is billed per GiB per month, cheaper for data not modified for 90 days.
- **Cost control**: because on-demand cost is bytes scanned, `SELECT *` is expensive in a column store, while selecting two columns is cheap. Use **partitioned** tables (by ingestion time, date/timestamp column or integer range) and **clustered** tables (sorted by up to four columns) so filters prune blocks. Set `maximum_bytes_billed` and use dry runs to preview scan size.
- **Other features**: nested and repeated fields (`STRUCT`, `ARRAY`) so denormalised data avoids joins, streaming inserts and the Storage Write API, BigQuery ML (train models in SQL), BI Engine (in-memory acceleration) and Iceberg/BigLake external tables.

### DuckDB

**DuckDB** is an **in-process** (embedded) analytical database: a library like SQLite, but columnar and vectorized. There is no server; you `import duckdb` in Python, or use the CLI, and query files directly. It is MIT licensed, single-node, and has a stable 1.x line (as of December 2026, check the release notes for the latest version).

- Reads Parquet, CSV, JSON and (via extensions) Iceberg, Delta, S3/HTTP and Postgres/SQLite directly: `SELECT * FROM 'data/*.parquet'`.
- Larger-than-memory processing via spilling to disk, and parallelism across all CPU cores.
- Great for local data exploration, data-science notebooks, CI tests and as a transform engine inside pipelines (dbt-duckdb). A single laptop can scan tens of gigabytes comfortably.
- Not a multi-user server: one writer process at a time, no built-in replication. MotherDuck offers a managed, shared variant.

### The wider family

| Type | Examples | Notes |
| --- | --- | --- |
| Self-managed columnar server | ClickHouse, Apache Doris, StarRocks | Fast joins (Doris, StarRocks), high ingest |
| Serverless warehouse | BigQuery, Snowflake (separate storage and virtual warehouses), Amazon Redshift (and Redshift Serverless), Azure Synapse / Fabric | Pay per scan or per compute time |
| Embedded engine | DuckDB, chDB (embedded ClickHouse), DataFusion | No server, library only |
| Real-time OLAP (sub-second at high concurrency) | Apache Druid, Apache Pinot, ClickHouse | Streaming ingest from Kafka, user-facing analytics |
| Columnar file format | Parquet, ORC, Arrow (in-memory) | The storage layer under lakes and lakehouses |
| Postgres-based columnar | Citus columnar, TimescaleDB compression, pg_duckdb | Analytics inside an existing Postgres |
| Lakehouse table formats | Apache Iceberg, Delta Lake, Hudi | ACID snapshots over Parquet files, shared by many engines |

**Parquet** deserves a mention: it is the de-facto open columnar file format. A file has **row groups** (for example 128 MB), each holding **column chunks** split into **pages**, with min/max statistics in the footer. That layout is called **PAX**-style: rows are grouped for locality, and within a group each column is contiguous.

## Example

### 1. DuckDB over Parquet files, no server

```python
import duckdb  # pip install duckdb

con = duckdb.connect()  # in-memory database
# Query files directly; the glob reads many Parquet files in parallel.
df = con.sql("""
    SELECT country, date_trunc('month', ts) AS month, SUM(amount) AS revenue
    FROM read_parquet('data/sales/*.parquet')
    WHERE ts >= DATE '2026-01-01'          -- row-group min/max pruning
    GROUP BY country, month
    ORDER BY revenue DESC
    LIMIT 5
""").df()
print(df)
# Expected shape (illustrative):
#   country      month  revenue
# 0      US 2026-03-01  1204500.0
# 1      DE 2026-03-01   804200.0
```

Only the `country`, `ts` and `amount` column chunks are read from the files.

### 2. ClickHouse events table with a rollup

```sql
CREATE TABLE events
(
    ts        DateTime,
    user_id   UInt64,
    country   LowCardinality(String),   -- dictionary encoded
    event     LowCardinality(String),
    value     Float64
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(ts)               -- drop whole months cheaply
ORDER BY (event, country, ts)           -- sparse primary index follows this order
TTL ts + INTERVAL 12 MONTH;             -- auto-delete old rows

-- Pre-aggregated hourly table kept up to date by a materialized view
CREATE TABLE events_hourly
(
    hour DateTime, country LowCardinality(String), event LowCardinality(String),
    cnt  AggregateFunction(count), total AggregateFunction(sum, Float64)
)
ENGINE = AggregatingMergeTree ORDER BY (event, country, hour);

CREATE MATERIALIZED VIEW events_hourly_mv TO events_hourly AS
SELECT toStartOfHour(ts) AS hour, country, event,
       countState() AS cnt, sumState(value) AS total
FROM events GROUP BY hour, country, event;

-- Query the rollup: -Merge combinators finish the partial states
SELECT hour, countMerge(cnt) AS n, sumMerge(total) AS s
FROM events_hourly WHERE event = 'purchase' GROUP BY hour ORDER BY hour;
```

Why the `ORDER BY` order matters: put low-cardinality columns that you filter on first (`event`, `country`) and the time column last, so the sparse index can skip granules for the common filter `WHERE event = 'purchase' AND country = 'DE'`.

### 3. BigQuery cost-aware query

```sql
-- Partitioned by day and clustered; creating it:
CREATE TABLE shop.orders
PARTITION BY DATE(created_at)
CLUSTER BY country, status AS
SELECT * FROM shop.orders_raw;

-- Scans only the 7 partitions and the two selected columns, not the whole table
SELECT country, SUM(total) AS revenue
FROM shop.orders
WHERE DATE(created_at) BETWEEN '2026-12-01' AND '2026-12-07'
  AND status = 'paid'
GROUP BY country;
```

With `bq query --dry_run` you see "will process N bytes" before paying. Worked numbers (illustrative): a 10 TiB table, query reads 3 of 40 equal-size columns for 7 of 365 daily partitions, so about 10 TiB x 3/40 x 7/365 = roughly 14 GiB scanned, instead of 10 TiB with `SELECT *` and no filter.

## Comparison

| | ClickHouse | BigQuery | DuckDB | Postgres (row store) |
| --- | --- | --- | --- | --- |
| Deployment | Server / cluster / cloud | Fully managed serverless | Embedded library | Server |
| Scale | Billions to trillions of rows, many nodes | Petabytes | Up to disk of one machine | Millions to low billions of rows with care |
| Latency | Milliseconds to seconds | Seconds (startup overhead) | Milliseconds to seconds locally | ms for point queries |
| Concurrency | High (user-facing dashboards) | High, slot-limited | Low (single process) | High for OLTP |
| Updates / deletes | Mutations, append-first | DML supported, batch-oriented | Supported, single writer | Native, fast |
| Joins | Improving, big joins costly | Strong | Strong | Strong |
| Cost model | Your hardware or cloud units | Per TiB scanned or per slot-hour | Free | Your hardware |

## Pitfalls

- Using a columnar engine for OLTP: single-row `UPDATE` and point lookups by id are slow or awkward. Keep the system of record in Postgres or MySQL and replicate (CDC) into the warehouse.
- Row-by-row inserts into ClickHouse create a part per insert; batch them (at least thousands of rows per insert, ideally once per second or less) or enable async inserts.
- Choosing a bad ClickHouse `ORDER BY`. It cannot be changed after the fact without rebuilding the table, and it decides pruning. Put columns you filter by first, low cardinality before high.
- Assuming `ReplacingMergeTree` deduplicates immediately. Duplicates remain until a background merge; queries that need exact latest state need `FINAL`, `argMax`, or a design that tolerates duplicates.
- Running `SELECT *` or unfiltered scans on BigQuery on-demand pricing; every column and partition scanned is billed. Partition and cluster, and enforce byte limits.
- Over-partitioning (for example partitioning ClickHouse by user id creates millions of tiny parts). Aim for tens to hundreds of partitions, not thousands.
- Expecting DuckDB to be a shared multi-user server. It has one writer process; use MotherDuck, or put results in a server database.
- Treating a warehouse as a transactional source of truth: eventually consistent ingestion, no foreign key enforcement, and cross-table transactions are limited.

> **Note:** "Columnar" describes storage layout, not a data model. All the engines here speak SQL and look relational; the difference is the physical layout and execution engine, and therefore what they are good at.

## Revision questions

<details>
<summary>Why is a column store faster than a row store for analytical queries?</summary>

Analytical queries touch few columns of many rows. A column store reads only those columns (less I/O), compresses each column well because values are similar (dictionary, RLE, delta), and processes values in batches with SIMD (vectorized execution). A row store must read whole rows and handle them one at a time.

</details>

<details>
<summary>Explain how ClickHouse MergeTree stores and queries data. What is a granule?</summary>

Each insert writes an immutable sorted part with one file per column. Background merges combine parts. A sparse primary index has one entry per granule (8,192 rows by default), so it is small enough to stay in RAM; a query uses the index to pick the granules whose key range can match the filter and reads only those from the needed column files. Partitions and TTLs manage lifecycle.

</details>

<details>
<summary>What is the difference between ReplacingMergeTree, SummingMergeTree and AggregatingMergeTree?</summary>

All collapse rows with the same sorting key during background merges, but differently. Replacing keeps one row (the latest by version). Summing adds numeric columns. Aggregating merges stored partial aggregate states (for example `sumState`), which allows incremental rollups of functions like uniq or quantiles. Because merging is asynchronous, queries still need to aggregate or use `FINAL` to be exact.

</details>

<details>
<summary>How do you reduce cost and latency of queries on BigQuery?</summary>

Select only needed columns, filter on the partition column so partitions are pruned, cluster on common filter columns, avoid `SELECT *`, use materialized views or summary tables for repeated aggregates, check dry-run byte estimates, set maximum bytes billed, and consider capacity (slot) pricing if on-demand scans are large and steady.

</details>

<details>
<summary>When would you choose DuckDB over a server warehouse?</summary>

When data fits on one machine (up to hundreds of GB on disk), the user is one analyst or one pipeline step, and you want zero infrastructure: notebooks, local exploration of Parquet or CSV, CI tests, or embedding analytics in an application. Choose a server or serverless warehouse for many concurrent users, shared governance, and data beyond one node.

</details>

<details>
<summary>What is Parquet and why does it matter even if you never run a warehouse?</summary>

Parquet is an open columnar file format with row groups, column chunks, encodings, compression and min/max statistics. Because many engines (Spark, DuckDB, BigQuery, Snowflake, ClickHouse, pandas) read it, it is the common storage layer for data lakes and lakehouse table formats such as Iceberg and Delta Lake.

</details>

## Related

- [[choosing-a-database]] for where analytics engines fit among all database kinds
- [[time-series-databases]] for append-heavy metrics, a close cousin of columnar storage
- [[postgres-scaling]] for how far a row store can be pushed before moving analytics out
- [[elasticsearch-opensearch]] for search and log analytics, an alternative for some event workloads
- [[backend/database-scaling]] for replication and sharding concepts
- [[backend/sql-indexes-queries]] for row-store indexing contrasted with pruning here
- [[data-science/data-pipelines-etl]] for how data reaches a warehouse
- [[data-science/big-data-spark]] for distributed batch processing over Parquet
