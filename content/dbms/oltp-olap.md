---
title: "OLTP vs OLAP and data warehousing"
summary: "Transactional vs analytical workloads, row vs columnar storage, data warehouse modelling (star and snowflake schemas, facts, dimensions, SCDs), ETL vs ELT, data lakes, lakehouses and open table formats."
parent: null
order: 120
level: intermediate
tags: [dbms, olap, data-warehouse, columnar]
updated: 2026-12-08
sources:
  - https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/
  - https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf
  - https://parquet.apache.org/docs/
  - https://iceberg.apache.org/docs/latest/
  - https://docs.delta.io/latest/index.html
  - https://clickhouse.com/docs/en/concepts/why-clickhouse-is-so-fast
---

## TL;DR

**OLTP** (online transaction processing) systems run the business: many small, concurrent reads and writes on current data, optimised for latency and correctness (row stores, normalised schemas). **OLAP** (online analytical processing) systems analyse the business: few, large, read-heavy queries scanning many rows of a few columns over history (column stores, denormalised **star schemas**). Data flows from OLTP sources into a **warehouse**, **data lake** or **lakehouse** via **ETL** or **ELT** pipelines.

## Core idea

### Two workloads, two designs

| Dimension | OLTP | OLAP |
| --- | --- | --- |
| Purpose | Run operations (orders, payments, bookings) | Analyse, report, forecast |
| Query shape | Point lookups and small updates by key | Large scans, joins and aggregations over many rows |
| Rows touched per query | Few (1 to 100s) | Millions to billions |
| Columns touched | Most columns of a row | A handful of columns |
| Concurrency | Thousands of short transactions | Tens to hundreds of heavy queries |
| Data | Current state | Historical, integrated from many sources |
| Latency target | Milliseconds | Seconds to minutes |
| Write pattern | Continuous small inserts, updates, deletes | Batch or micro-batch loads, mostly append |
| Schema | Normalised (3NF), see [[functional-dependencies]] | Denormalised dimensional (star, snowflake) |
| Storage layout | Row-oriented | Column-oriented |
| Indexing | B+ tree, see [[indexing-structures]] | Zone maps, sort keys, bitmap, few or none |
| Consistency needs | Strong ACID, see [[acid-and-transactions]] | Snapshot-consistent reads, eventual freshness |
| Examples | PostgreSQL, MySQL, SQL Server, Oracle, DynamoDB | Snowflake, BigQuery, Redshift, ClickHouse, DuckDB, Databricks SQL |

Running heavy analytics on the OLTP database hurts customer-facing latency (lock and buffer-pool contention), which is the main reason for separating them.

### Other workload categories

- **HTAP** (hybrid transactional/analytical processing): one system serves both, normally by keeping a row store and a synchronised column replica (TiDB with TiFlash, SingleStore, SQL Server columnstore indexes, Oracle Database In-Memory, Postgres with extensions). Convenient, with workload isolation caveats.
- **OLTP-lite / operational analytics**: real-time dashboards on event streams (ClickHouse, Apache Druid, Apache Pinot).
- **Lookup/cache/serving layers** that expose precomputed aggregates.
- **Search and vector workloads** (see [[backend/search-engines]]) are distinct again.

### Row vs column storage

In a **row store**, all columns of a row sit together on a page: fetching or updating a whole row is one page read. In a **column store**, each column is stored contiguously in its own file or segment. An analytic query like `SELECT avg(price) FROM sales WHERE year = 2026` reads only the `price` and `year` columns, skipping the rest. See [[storage-and-pages]] for page layout.

```mermaid
flowchart LR
  subgraph Row["Row store pages"]
    R1["1 | Ann | 30 | NYC"]
    R2["2 | Bob | 25 | LA"]
  end
  subgraph Col["Column store files"]
    C1["id: 1 2 3 ..."]
    C2["name: Ann Bob ..."]
    C3["age: 30 25 ..."]
  end
```

Why columnar wins for analytics:

1. **Less I/O**: read only needed columns, often 10 to 100x fewer bytes.
2. **Compression**: same-typed, similar values compress extremely well. Techniques: **run-length encoding (RLE)** for sorted or repetitive columns, **dictionary encoding** (strings to small ints), **delta and frame-of-reference** for timestamps and ids, **bit-packing**, then general codecs (LZ4, Zstd). Compression ratios of 5 to 10x are typical, and queries can operate directly on compressed data.
3. **Vectorised execution**: process batches of values per CPU instruction (SIMD), see [[query-processing]].
4. **Zone maps / min-max statistics** per block let the engine skip blocks that cannot match a filter (partition pruning, data skipping).

Costs: row reconstruction (stitching columns back together) is expensive, so single-row point lookups and updates are slow; inserts are buffered in a write-optimised store and merged into columns (the C-Store/Vertica **delta store** idea, also seen in ClickHouse parts and Parquet files). Update-heavy workloads belong in OLTP.

**Parquet** (open columnar file format) stores data in **row groups** (about 128 MB), each containing **column chunks** split into **pages**, with footer metadata holding per-chunk min/max statistics. **ORC** is similar (Hive). **Apache Arrow** is the in-memory columnar format used to exchange data between engines.

### Dimensional modelling (Kimball)

The warehouse schema is designed around business processes using **facts** and **dimensions**.

- **Fact table**: one row per measurable event at a declared **grain** (the level of detail, e.g. one row per order line). Contains numeric **measures** (quantity, amount) and foreign keys to dimensions. Large, narrow, append-mostly. Declaring the grain first is the central discipline.
- **Dimension table**: descriptive context (who, what, where, when): customer, product, store, date. Wide, small relative to facts, denormalised, with a **surrogate key** (meaningless integer) rather than reusing business keys.

Fact table types:

| Type | Row represents | Example |
| --- | --- | --- |
| **Transaction fact** | One event | Sale line item |
| **Periodic snapshot** | State at regular intervals | Daily account balance |
| **Accumulating snapshot** | Lifecycle of a process, rows updated as milestones occur | Order: placed, shipped, delivered dates |
| **Factless fact** | Events or coverage with no numeric measures | Student attended class; promotion coverage |

Measure additivity: **additive** (sum across all dimensions, e.g. sales amount), **semi-additive** (sum across some dimensions, not time, e.g. account balance), **non-additive** (ratios, percentages; store numerator and denominator instead).

#### Star schema vs snowflake schema

A **star schema** has one central fact table directly joined to flat, denormalised dimension tables, forming a star. A **snowflake schema** normalises dimensions into sub-dimensions (product to category to department) to save space and enforce hierarchy. A **galaxy (fact constellation)** schema has several fact tables sharing **conformed dimensions** (the same date, customer dimension across facts).

```mermaid
erDiagram
  FACT_SALES }o--|| DIM_DATE : date_key
  FACT_SALES }o--|| DIM_PRODUCT : product_key
  FACT_SALES }o--|| DIM_CUSTOMER : customer_key
  FACT_SALES }o--|| DIM_STORE : store_key
  FACT_SALES {
    int date_key
    int product_key
    int customer_key
    int store_key
    int quantity
    decimal amount
  }
```

| Aspect | Star | Snowflake | Data vault |
| --- | --- | --- | --- |
| Dimension form | Denormalised, wide | Normalised into sub-tables | Hubs (business keys), links (relationships), satellites (history) |
| Joins per query | Few | More | Many (usually exposed through marts) |
| Query speed and simplicity | Best | Slightly slower, more complex | Needs presentation layer |
| Storage | More redundancy | Less | More tables, full history |
| Best for | BI and dashboards | Strict hierarchies, storage-sensitive | Agile integration and auditability of many sources |

#### Slowly changing dimensions (SCD)

Dimension attributes change (a customer moves city). Types:

- **Type 0**: never change (original value retained).
- **Type 1**: overwrite; no history. Simple; past reports change.
- **Type 2**: add a new row with `valid_from`, `valid_to`, `is_current`, and a new surrogate key; facts reference the version valid at event time. Full history; the most common for analytics.
- **Type 3**: add a column for the previous value (`prev_city`); limited history.
- **Type 4**: keep current in the main dimension and history in a separate table.
- **Type 6**: hybrid of 1, 2 and 3 (versioned rows plus current value attribute).

Other dimension patterns: **junk dimension** (combine low-cardinality flags), **degenerate dimension** (an identifier such as order number stored in the fact), **role-playing dimension** (date used as order date, ship date), **conformed dimension** (shared across facts) and **mini-dimension** (rapidly changing attributes split off).

### Data warehouse architecture

A **data warehouse** is a subject-oriented, integrated, time-variant, non-volatile store for analysis (Inmon's definition). Two classic philosophies: **Inmon** (build a normalised enterprise warehouse first, derive **data marts**) versus **Kimball** (build dimensional marts directly, glued by conformed dimensions). Layers commonly named in modern stacks:

```mermaid
flowchart LR
  S1["OLTP databases"] --> I["Ingestion<br/>CDC, batch, streams"]
  S2["SaaS APIs, files"] --> I
  S3["Event streams"] --> I
  I --> RAW["Raw / bronze"]
  RAW --> CLEAN["Cleaned / silver"]
  CLEAN --> MART["Marts / gold<br/>star schemas"]
  MART --> BI["BI, dashboards, ML"]
```

This staged design is often called a **medallion architecture** (bronze, silver, gold).

### ETL vs ELT

- **ETL (extract, transform, load)**: transform in a separate engine (Informatica, Talend, custom Spark) before loading the cleaned result into the warehouse. Needed when the target is limited or data must be masked before landing.
- **ELT (extract, load, transform)**: load raw data first and transform inside the warehouse using SQL (dbt, Dataform, stored procedures), exploiting elastic MPP compute. Dominant in cloud warehouses; keeps raw data for reprocessing.
- **Reverse ETL**: push warehouse results back to operational tools (CRM, ads).
- **CDC (change data capture)**: stream row-level changes from the source's WAL (Debezium, AWS DMS, Fivetran) instead of repeated full extracts; see [[recovery-and-wal]].
- **Batch vs streaming**: scheduled loads (hourly, daily) versus continuous micro-batch or event-by-event (Kafka, Flink, Spark Structured Streaming). Pipelines in practice: [[data-science/data-pipelines-etl]].

| Aspect | ETL | ELT |
| --- | --- | --- |
| Where transforms run | Dedicated middle tier | Inside warehouse or lakehouse |
| Raw data kept | Often discarded | Retained |
| Flexibility | Rigid, rebuild pipeline for changes | Re-run SQL over raw data |
| Fits | Strict governance, on-prem, small targets | Cloud MPP, schema-on-read exploration |

### Warehouse engine features

- **MPP (massively parallel processing)**: distribute data across nodes, each processes its slice in parallel (Redshift, Teradata, Greenplum, Snowflake virtual warehouses).
- **Separation of storage and compute**: data sits in cheap object storage; compute clusters scale up, down, or pause independently (Snowflake, BigQuery, Redshift RA3, Databricks).
- **Partitioning and clustering**: partition by date, cluster/sort by common filter columns to prune data.
- **Materialised views and aggregate tables**: precompute rollups for speed.
- **Cube operations**: **roll-up** (aggregate up a hierarchy, day to month), **drill-down**, **slice** (fix one dimension), **dice** (restrict several), **pivot**. SQL: `GROUP BY ROLLUP`, `CUBE`, `GROUPING SETS` (see [[advanced-sql]]). **ROLAP** queries relational tables, **MOLAP** precomputes multidimensional cubes, **HOLAP** mixes.

### Data lakes and lakehouses

A **data lake** stores raw data of any structure (CSV, JSON, logs, images, Parquet) in cheap object storage (S3, GCS, ADLS) and applies **schema-on-read**. Pros: cheap, flexible, ML-friendly. Cons: without management it becomes a **data swamp** with no ACID, schema enforcement or quality.

| Aspect | Data warehouse | Data lake | Lakehouse |
| --- | --- | --- | --- |
| Data | Structured, modelled | Any raw format | Any, with table layer |
| Schema | Schema-on-write | Schema-on-read | Both, enforced and evolvable |
| Storage | Proprietary or managed columnar | Object storage, open files | Object storage, open files plus metadata |
| Transactions | ACID | None | ACID via table format |
| Users | BI analysts | Data scientists, engineers | All |
| Cost | Higher per TB | Lowest | Low |
| Examples | Snowflake, Redshift, BigQuery | S3 plus Hive/Athena | Databricks, Iceberg on Snowflake/Trino, BigQuery BigLake |

A **lakehouse** adds a transactional metadata layer over files so the lake behaves like a warehouse. The **open table formats**:

- **Delta Lake** (Databricks): transaction log of JSON actions (`_delta_log`) plus checkpoints; ACID, time travel, `MERGE`.
- **Apache Iceberg**: tree of metadata files, manifest lists and manifests tracking data files with column statistics; hidden partitioning, schema and partition evolution, snapshot isolation, supported by Spark, Trino, Flink, Snowflake, BigQuery and others. As of late 2026 Iceberg is the most broadly supported engine-neutral format.
- **Apache Hudi**: record-level upserts and incremental pulls, copy-on-write or merge-on-read tables.

Features: **ACID** commits by atomically swapping a metadata pointer, **time travel** (query a past snapshot), **schema evolution**, **compaction** of small files, **MVCC** readers never blocked by writers. The ideas parallel the database concepts in [[concurrency-control]] and [[lsm-trees]] (immutable files plus compaction).

Also see **data mesh** (domain-owned data products rather than one central team) and **semantic layer / metrics layer** (single definition of business metrics) as organisational patterns, plus the older **Lambda** (batch plus speed layer) versus **Kappa** (single streaming pipeline) architectures. Product-level comparison: [[databases/columnar-analytics]].

## Explained simply

A shop has a till (OLTP) and a head-office analyst (OLAP). The till must record each sale in a second, correctly, even with ten customers queuing: it writes one slip at a time, with all the details of one sale on one slip (row store). The analyst wants to know total revenue by region for the last three years. Asking the till would freeze the queue. So every night (or continuously) copies of the slips go to the head office, where they are rearranged: a big list of sales with just numbers and codes (fact table), plus small reference lists for products, stores and dates (dimensions). Now the analyst stacks all the "amount" columns together and adds them without reading product descriptions (column store). The data lake is a warehouse-sized shed where all raw paperwork is dumped; a lakehouse adds an indexing clerk and a ledger so the shed behaves like an organised archive.

## Example

### 1. A star schema and an analytic query (ANSI SQL)

```sql
CREATE TABLE dim_date (
  date_key INT PRIMARY KEY,           -- 20261208
  full_date DATE, year INT, quarter INT, month INT, is_weekend BOOLEAN
);
CREATE TABLE dim_product (
  product_key INT PRIMARY KEY,        -- surrogate key
  sku TEXT, name TEXT, category TEXT, brand TEXT
);
CREATE TABLE fact_sales (
  date_key INT REFERENCES dim_date,
  product_key INT REFERENCES dim_product,
  store_key INT, customer_key INT,
  quantity INT, amount NUMERIC(12,2)  -- grain: one row per order line
);

SELECT d.year, d.quarter, p.category, SUM(f.amount) AS revenue
FROM fact_sales f
JOIN dim_date d    ON d.date_key = f.date_key
JOIN dim_product p ON p.product_key = f.product_key
WHERE d.year = 2026
GROUP BY ROLLUP (d.year, d.quarter, p.category)   -- subtotals by quarter and year
ORDER BY d.year, d.quarter, p.category;
```

The planner scans only `amount`, `date_key`, `product_key` columns of the fact table in a column store, joins to the small dimensions (hash joins, see [[query-processing]]) and aggregates.

### 2. SCD Type 2 update (customer changes city)

```sql
-- dim_customer(customer_key, customer_id, city, valid_from, valid_to, is_current)
BEGIN;
UPDATE dim_customer
   SET valid_to = CURRENT_DATE, is_current = FALSE
 WHERE customer_id = 'C-1001' AND is_current;

INSERT INTO dim_customer (customer_id, city, valid_from, valid_to, is_current)
VALUES ('C-1001', 'Berlin', CURRENT_DATE, DATE '9999-12-31', TRUE);  -- new surrogate key
COMMIT;
-- Old facts keep pointing at the old customer_key, so 2025 sales still report "Paris".
```

### 3. Querying Parquet directly with DuckDB (ELT-style exploration)

```bash
# duckdb is a single-binary embedded columnar engine
duckdb -c "
  SELECT category, SUM(amount) AS revenue
  FROM read_parquet('sales/year=2026/*.parquet')
  GROUP BY category ORDER BY revenue DESC LIMIT 5;"
# Reads only the 'category' and 'amount' column chunks and skips row groups
# whose min/max statistics rule out the year filter if one is added.
```

Illustrative storage maths: a 1 billion row table with 20 columns of 8 bytes is 160 GB as rows. An aggregation over 2 columns reads 16 GB in a column store before compression and perhaps 2 to 4 GB after, versus all 160 GB in a row store.

## Pitfalls

- **Running reports on the primary OLTP database**: causes lock, CPU and cache contention. Use a read replica at minimum, ideally a warehouse fed by CDC.
- **Undefined grain**: mixing line-item and order-level rows in one fact table makes sums wrong. Declare the grain first.
- **Using business keys as dimension keys**: breaks history (SCD2) and joins across sources. Use surrogate keys.
- **Summing non-additive measures**: averaging percentages or summing balances over time. Store components and compute at query time.
- **Updating a column store row by row**: columnar engines are built for batch appends; frequent single-row updates create small files or delta bloat. Batch and `MERGE`.
- **Small-file problem in lakes**: millions of tiny Parquet files slow planning and reads. Compact regularly.
- **Skipping data quality and lineage in ELT**: raw loads without tests produce confidently wrong dashboards. Add tests (dbt tests, expectations) per layer.
- **Over-normalising the warehouse** (copying 3NF into the analytics layer) causes many joins and slow queries.

> **Note:** "OLAP" is a workload, not a product. A well-indexed PostgreSQL or DuckDB can serve moderate analytics (millions of rows), and a distributed columnar engine can serve operational dashboards. Choose by data size, concurrency, freshness and query shape.

## Revision questions

<details>
<summary>What are the differences between OLTP and OLAP systems?</summary>

OLTP handles many short transactions that read or write a few rows of current data, needs ACID and millisecond latency, and uses normalised schemas with row storage and B+ tree indexes. OLAP runs few, heavy read queries that scan and aggregate large historical datasets, uses denormalised star schemas and columnar storage, and is fed in batches or streams from OLTP sources.

</details>

<details>
<summary>Why is columnar storage faster for analytics?</summary>

Queries touch a few columns, so the engine reads only those, cutting I/O. Same-type values compress well (RLE, dictionary, delta), reducing I/O further, and vectorised execution processes batches with SIMD. Per-block min/max statistics let it skip data. The cost is slow single-row lookups and updates because rows must be reassembled.

</details>

<details>
<summary>Explain star vs snowflake schemas and when you would choose each.</summary>

A star schema has a central fact table joined directly to denormalised dimensions: fewer joins, simpler and faster for BI. A snowflake normalises dimensions into sub-tables to save space and model hierarchies strictly, at the price of more joins. Prefer star by default, snowflake when dimension redundancy or hierarchy maintenance is a real problem.

</details>

<details>
<summary>What are slowly changing dimensions? Describe types 1, 2 and 3.</summary>

They handle dimension attributes that change over time. Type 1 overwrites the value (no history). Type 2 adds a new row with a new surrogate key and validity dates so facts keep the version current at event time (full history). Type 3 adds a column holding the previous value (limited history).

</details>

<details>
<summary>ETL versus ELT: which is more common now and why?</summary>

ELT, because cloud warehouses and lakehouses offer elastic, cheap compute and storage, so it is simpler to load raw data and transform with SQL in place (dbt), retaining raw data for reprocessing. ETL remains useful when data must be cleansed or masked before landing, or when the target cannot do heavy transforms.

</details>

<details>
<summary>What is a lakehouse and what problem do table formats like Iceberg and Delta solve?</summary>

A lakehouse combines a data lake's cheap open-file storage with warehouse features. Table formats add a transactional metadata layer over Parquet files, giving ACID commits, schema evolution, time travel and efficient file pruning. That fixes the data-swamp problems of plain lakes: no atomic writes, no consistent reads while writing, and no schema enforcement.

</details>

## Related

- [[storage-and-pages]] for row versus column page layouts
- [[indexing-structures]] for bitmap and other indexes that appear in warehouses
- [[query-processing]] for vectorised execution and join algorithms used in analytics
- [[distributed-databases]] for MPP and sharded analytics engines
- [[databases/columnar-analytics]] for ClickHouse, DuckDB, Snowflake and peers
- [[data-science/data-pipelines-etl]] for building ingestion and transformation pipelines
- [[backend/database-normalization]] for the normalised OLTP side of the contrast
- [[denormalization]] for when and how to deliberately duplicate data
