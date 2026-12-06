---
title: "Big data with Spark"
summary: "When data outgrows pandas on one machine: how Apache Spark splits work across a cluster, why DataFrame operations are lazy, what partitions and shuffles are, and how to write PySpark (Spark 4.x) that runs fast instead of falling over."
parent: null
order: 130
level: advanced
tags: [spark]
updated: 2026-12-06
sources:
  - https://spark.apache.org/docs/latest/
  - https://spark.apache.org/docs/latest/api/python/index.html
  - https://spark.apache.org/docs/latest/sql-performance-tuning.html
  - https://spark.apache.org/docs/latest/cluster-overview.html
  - https://spark.apache.org/releases/spark-release-4.1.0.html
---

## TL;DR

**Apache Spark** is an engine that processes data too large or too slow for one machine by splitting it into **partitions** and working on them in parallel across many **executors**. In **PySpark** you write pandas-like **DataFrame** code, but it is **lazy**: transformations only build a plan, and nothing runs until an **action** (like `count` or `write`) asks for a result, which lets Spark's optimiser rearrange the work. Performance is mostly about avoiding unnecessary **shuffles** (moving data between machines), choosing file formats like Parquet, and never pulling big data back to your laptop with `toPandas()`.

## Core idea

### When do you need Spark?

pandas loads a whole dataset into one machine's memory and uses mostly one CPU core. Rough guide (2026):

| Data size | Good tools |
| --- | --- |
| Up to a few GB | pandas, Polars |
| Tens of GB on one big machine | Polars, DuckDB (out-of-core, multi-core, single machine) |
| Hundreds of GB to petabytes, or many users and jobs on shared data | **Spark** (or a cloud warehouse such as BigQuery, Snowflake) |

Spark adds overhead (a cluster, serialisation, a scheduler), so for small data it is slower than pandas. Reach for it when data genuinely does not fit, when your organisation's data lake already runs on it (Databricks, AWS EMR, Google Dataproc, Azure Synapse/Fabric), or for heavy distributed ETL and streaming.

### Architecture

```mermaid
flowchart TD
  D["Driver: your PySpark program + SparkSession"] --> CM["Cluster manager: YARN, Kubernetes, standalone"]
  CM --> E1["Executor 1: tasks on partitions"]
  CM --> E2["Executor 2: tasks on partitions"]
  CM --> E3["Executor N: tasks on partitions"]
  E1 -.->|shuffle| E2
  E2 -.->|shuffle| E3
  E1 --> S["Storage: S3, HDFS, ADLS, GCS (Parquet, Delta, Iceberg)"]
  E2 --> S
  E3 --> S
```

- The **driver** runs your program, holds the **SparkSession** (the entry point), builds query plans and schedules work.
- **Executors** are worker processes on cluster machines. Each runs **tasks**, one task per partition per stage, using its CPU cores and memory.
- The **cluster manager** allocates machines (Kubernetes, YARN, Spark standalone). In `local[*]` mode, driver and executors all live in one process on your laptop, which is perfect for learning.
- **Spark Connect** (since 3.4, much expanded in 4.x) lets a thin client talk to a remote Spark server over gRPC, so your notebook does not need to be the driver.

### DataFrames, partitions and lazy evaluation

A Spark **DataFrame** is a distributed table with a **schema** (column names and types). It is split into **partitions**: chunks of rows, each processed by one task. More partitions means more parallelism, up to the number of cores available; far too many tiny partitions adds scheduling overhead.

Operations come in two kinds:

| | Transformations | Actions |
| --- | --- | --- |
| What they do | Describe a new DataFrame | Trigger computation and return or write results |
| Examples | `select`, `filter`, `withColumn`, `groupBy().agg()`, `join`, `orderBy` | `show`, `count`, `collect`, `take`, `toPandas`, `write...` |
| Run immediately? | No: **lazy** | Yes |

**Lazy evaluation** means Spark records transformations into a **logical plan**. When an action runs, the **Catalyst optimiser** rewrites the plan: it pushes filters down to the file reader (**predicate pushdown**), reads only the needed columns (**column pruning**), reorders joins, and picks physical algorithms. The **Tungsten** engine then generates efficient code. You can see the result with `df.explain()`.

### Narrow vs wide transformations, and shuffles

- **Narrow** transformations (`filter`, `select`, `withColumn`) work within each partition independently. Cheap.
- **Wide** transformations (`groupBy`, `join`, `distinct`, `orderBy`, `repartition`) need rows with the same key to end up in the same partition. Spark must **shuffle**: write data to disk, send it across the network, and read it back. Shuffles are the main cost in most Spark jobs.

Spark splits a job into **stages** at shuffle boundaries; each stage is a set of parallel tasks.

```mermaid
flowchart LR
  R["read parquet (8 partitions)"] --> F["filter"]
  F --> W["withColumn"]
  W -->|"shuffle by key"| G["groupBy + agg"]
  G --> O["write"]
  subgraph Stage1["Stage 1: narrow, no data movement"]
    R
    F
    W
  end
  subgraph Stage2["Stage 2: after shuffle"]
    G
    O
  end
```

**Adaptive Query Execution (AQE)**, on by default since Spark 3.2, re-optimises at runtime using real statistics: it coalesces many small shuffle partitions into fewer, switches to broadcast joins when one side turns out small, and splits skewed partitions. `spark.sql.shuffle.partitions` (default 200) is the starting number of shuffle partitions that AQE then adjusts.

### Joins

| Join strategy | When | Cost |
| --- | --- | --- |
| **Broadcast hash join** | One side is small (default auto threshold 10 MB, configurable) | Copies the small table to every executor; no shuffle of the big one. Fast. |
| **Sort-merge join** | Both sides large | Shuffles and sorts both sides by key. Expensive but scalable. |

Hint a broadcast with `F.broadcast(small_df)`. **Data skew** (one key, such as a null or a huge customer, owning most rows) makes one task take forever; AQE's skew-join handling, salting keys or filtering nulls helps.

### Caching, file formats and writing

- `df.cache()` (or `persist`) keeps a DataFrame in memory after the first action, useful if you reuse it several times. It is lazy too, and wasteful if used once. Call `unpersist()` when done.
- **Parquet** is a columnar, compressed file format with column statistics, enabling column pruning and predicate pushdown. Prefer it (or table formats built on it: **Delta Lake**, **Apache Iceberg**) over CSV and JSON.
- `df.write.partitionBy("country")` creates one folder per value, so later queries filtering on that column skip other folders (**partition pruning**). Don't partition by a high-cardinality column like `user_id`: millions of tiny files.
- `repartition(n)` reshuffles to exactly n partitions; `coalesce(n)` merges partitions without a full shuffle (only to reduce).

### Spark 4.x notes

- Spark 4.0 (2025) made **ANSI SQL mode** the default: invalid casts and integer overflow now raise errors instead of silently returning null or wrapping around. Use `try_cast` and similar functions when you want null on failure.
- Spark 4 requires Java 17 or 21. PySpark 4.1 requires Python 3.10+.
- Spark 4.1 (released December 2025) added Spark Declarative Pipelines, a real-time mode for Structured Streaming, and made ML on Spark Connect generally available for Python.
- **pandas API on Spark** (`import pyspark.pandas as ps`) offers pandas syntax on Spark, handy for porting code.
- **Python UDFs** (user-defined functions) are slow because each row crosses between the JVM and Python. Prefer built-in functions in `pyspark.sql.functions`; if you need Python, use Arrow-backed pandas UDFs or the newer Arrow UDFs.

## Explained simply

Imagine you must count the words in every book of a huge library, alone. It would take years. Instead you hire 100 helpers (executors), give each a shelf (a partition), and they count in parallel. You (the driver) only coordinate.

Some questions need the helpers to exchange notes. "How many times does each word appear in the whole library?" requires all counts for "dragon" to end up with the same helper, so everyone sends their "d" words to one person, "e" words to another, and so on. That reshuffling of notes is a shuffle: it is slow because everyone stops and passes paper around, so good plans minimise it.

Laziness is like a good manager who doesn't send helpers running after every instruction. You say "only fantasy books", "only words longer than 5 letters", "count per word". The manager waits until you ask for the final answer, then notices that "only fantasy books" means 90% of shelves can be skipped entirely, and only then sends people to work.

## Example

Uses PySpark 4.x in local mode. Install with `pip install pyspark` (needs Java 17 or 21 installed and `JAVA_HOME` set). Each example runs as a plain Python script or in a notebook.

### 1. Simple: your first DataFrame, transformations and actions

```python
from pyspark.sql import SparkSession, functions as F

spark = (SparkSession.builder
         .appName("first-steps")
         .master("local[4]")                 # run locally with 4 worker threads
         .getOrCreate())

orders = spark.createDataFrame(
    [("alice", "books", 12.5), ("bob", "games", 30.0), ("alice", "games", 20.0),
     ("carol", "books", 8.0), ("bob", "books", 15.0)],
    schema="customer string, category string, amount double")   # explicit schema (DDL string)

orders.printSchema()

big_spenders = (orders
    .filter(F.col("amount") > 10)            # transformation: nothing runs yet
    .groupBy("customer")
    .agg(F.sum("amount").alias("total"), F.count("*").alias("n"))
    .orderBy(F.desc("total")))

big_spenders.show()                          # action: now Spark plans and executes
```

Expected output (Spark also prints some startup log lines first):

```
root
 |-- customer: string (nullable = true)
 |-- category: string (nullable = true)
 |-- amount: double (nullable = true)

+--------+-----+---+
|customer|total|  n|
+--------+-----+---+
|     bob| 45.0|  2|
|   alice| 32.5|  2|
+--------+-----+---+
```

Carol disappears because her only order (8.0) fails the filter. Until `.show()` ran, `big_spenders` was just a plan. The same query in SQL: `orders.createOrReplaceTempView("orders")` then `spark.sql("SELECT customer, SUM(amount) AS total ... GROUP BY customer")`; both compile to the same optimised plan.

### 2. Typical: partitions, shuffles and reading the plan

```python
from pyspark.sql import SparkSession, functions as F

spark = SparkSession.builder.master("local[4]").appName("partitions").getOrCreate()

df = spark.range(10_000_000).withColumn("key", F.col("id") % 5)   # 10M rows generated in parallel
print("input partitions:", df.rdd.getNumPartitions())

agg = (df.groupBy("key")                                # wide transformation -> shuffle
         .agg(F.count("*").alias("count"), F.sum("id").alias("sum_id"))
         .orderBy("key"))
agg.explain()                                           # print the physical plan (no execution)
agg.show()
print("output partitions:", agg.rdd.getNumPartitions())
```

Expected output (the plan is abridged and its IDs vary; with AQE the output partition count is usually 1):

```
input partitions: 4
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Sort [key ASC NULLS FIRST], true, 0
   +- Exchange rangepartitioning(key ASC NULLS FIRST, 200), ...
      +- HashAggregate(keys=[key], functions=[count(1), sum(id)])
         +- Exchange hashpartitioning(key, 200), ...
            +- HashAggregate(keys=[key], functions=[partial_count(1), partial_sum(id)])
               +- Project [id, (id % 5) AS key]
                  +- Range (0, 10000000, step=1, splits=4)

+---+-------+--------------+
|key|  count|        sum_id|
+---+-------+--------------+
|  0|2000000| 9999995000000|
|  1|2000000| 9999997000000|
|  2|2000000| 9999999000000|
|  3|2000000|10000001000000|
|  4|2000000|10000003000000|
+---+-------+--------------+

output partitions: 1
```

How to read the plan (bottom to top): Spark generates the range in 4 partitions, computes `key`, does a **partial aggregation** inside each partition (so only 5 small rows per partition get shuffled, not 10 million), then an `Exchange` (a shuffle) by key, the final aggregation, another exchange for the global sort, and the sort. Each `Exchange` is a stage boundary. The `200` is `spark.sql.shuffle.partitions`; AQE then coalesced the tiny result into one partition. Check the sums: the ids with `id % 5 == 0` are 0, 5, 10, ... 9,999,995, two million numbers summing to 9,999,995,000,000.

### 3. Real-world: Parquet, broadcast join, window function, partitioned write

A typical ETL job: read raw events, enrich with a small dimension table, find each country's top two categories by revenue, and write the result partitioned for downstream use.

```python
from pyspark.sql import SparkSession, functions as F
from pyspark.sql.window import Window

spark = SparkSession.builder.master("local[4]").appName("etl").getOrCreate()

# --- In real life these already exist in a data lake; we create them so the example is self-contained
events = spark.createDataFrame([
    (1, "2026-11-01 10:00:00", "books", 12.0), (1, "2026-11-02 18:30:00", "games", 40.0),
    (2, "2026-11-01 09:15:00", "books", 25.0), (2, "2026-11-03 21:00:00", "books", 10.0),
    (3, "2026-11-02 12:00:00", "music", 9.0),  (3, "2026-11-04 08:45:00", "games", 22.0),
    (4, "2026-11-05 14:20:00", "music", 30.0), (4, "2026-11-05 14:25:00", "books", 5.0),
], "user_id int, ts string, category string, amount double")
events = events.withColumn("ts", F.to_timestamp("ts"))               # store a real timestamp type
events.write.mode("overwrite").parquet("/tmp/lake/events")           # columnar, compressed
users = spark.createDataFrame([(1, "DE"), (2, "DE"), (3, "FR"), (4, "FR")], "user_id int, country string")

# --- The actual job
ev = (spark.read.parquet("/tmp/lake/events")
      .filter(F.col("ts") >= F.lit("2026-11-01").cast("timestamp")))   # simple column filter: pushed down into the Parquet scan

enriched = ev.join(F.broadcast(users), on="user_id", how="left")      # small table copied to executors: no big shuffle

revenue = enriched.groupBy("country", "category").agg(F.round(F.sum("amount"), 2).alias("revenue"))

w = Window.partitionBy("country").orderBy(F.desc("revenue"))         # rank within each country
top = (revenue.withColumn("rank", F.row_number().over(w))
              .filter(F.col("rank") <= 2)
              .orderBy("country", "rank"))
top.show()

(top.write.mode("overwrite")
    .partitionBy("country")                                          # one folder per country
    .parquet("/tmp/lake/top_categories"))

import os
print(sorted(d for d in os.listdir("/tmp/lake/top_categories") if d.startswith("country=")))
spark.stop()
```

Expected output:

```
+-------+--------+-------+----+
|country|category|revenue|rank|
+-------+--------+-------+----+
|     DE|   books|   47.0|   1|
|     DE|   games|   40.0|   2|
|     FR|   music|   39.0|   1|
|     FR|   games|   22.0|   2|
+-------+--------+-------+----+

['country=DE', 'country=FR']
```

What makes this production-shaped:

- **Parquet** input means a query that needs only two columns reads only those two, and the date filter can skip whole row groups.
- `F.broadcast(users)` avoids shuffling the (in reality huge) events table for the join.
- The **window function** ranks within each country without collecting anything to the driver.
- `partitionBy("country")` lets a later query like `spark.read.parquet(".../top_categories").filter("country = 'DE'")` open only the `country=DE` folder.
- In a real cluster the paths would be `s3a://...` or `abfss://...` and the job would be launched with `spark-submit` or a Databricks/EMR job definition.

## Pitfalls

- **Calling `collect()` or `toPandas()` on big data.** Both pull every row into the driver's memory and crash it. Aggregate or sample in Spark first (`limit`, `sample`), and only bring small results back.
- **Writing Python UDFs for things built-in functions can do.** Row-at-a-time Python UDFs are often 10x slower and block Catalyst optimisations. Check `pyspark.sql.functions` first; use pandas or Arrow UDFs when Python is unavoidable.
- **Thinking a transformation "ran".** Errors in a transformation (a bad cast, a missing column in some files) may only appear at the action, far from the line that caused them. Test on samples and call actions deliberately.
- **Too many or too few partitions.** Thousands of tiny partitions or output files waste time on scheduling and listing; a handful of huge ones leave cores idle and can run out of memory. Aim for partitions of roughly 100 MB to 1 GB, let AQE coalesce shuffles, and `coalesce` before writing small outputs.
- **Ignoring data skew.** If one task in a stage runs for an hour while the others finish in seconds, a hot key is concentrating data. Check key distributions, filter nulls before joins, enable or tune AQE skew handling, or salt the key.
- **Caching everything.** `cache()` on a DataFrame used once wastes memory and can evict useful data. Cache only what is reused, and unpersist afterwards.
- **Using CSV as the storage format.** No types, no column pruning, slow parsing. Convert raw CSV once to Parquet or a table format (Delta, Iceberg) and work from that.
- **Assuming Spark 3 behaviour in Spark 4.** With ANSI mode on by default, bad casts that used to return null now fail the job. Use `try_cast`, or clean the data first.

> **Note:** Spark is lazy and distributed: think in plans, not lines. Before optimising anything, run `explain()` and look at the Spark UI (http://localhost:4040 in local mode) to find the shuffles and slow stages.

## Revision questions

<details>
<summary>What is the difference between a transformation and an action in Spark? Give two examples of each.</summary>

Transformations (`filter`, `groupBy().agg()`) describe a new DataFrame lazily and run nothing. Actions (`count`, `show`, `write`) trigger the optimiser and actual execution, returning results or writing output.

</details>

<details>
<summary>Why is a groupBy more expensive than a filter?</summary>

A filter is narrow: each partition is processed independently. A groupBy is wide: rows with the same key must be moved to the same partition, which requires a shuffle (disk writes, network transfer, reads) and a new stage.

</details>

<details>
<summary>What does lazy evaluation let the Catalyst optimiser do?</summary>

Because it sees the whole chain of transformations before running, it can push filters down to the data source, read only needed columns, combine steps, reorder joins and choose join strategies, instead of executing each line naively.

</details>

<details>
<summary>What would happen if you called toPandas() on a 500 GB DataFrame?</summary>

Spark would try to send all 500 GB to the driver and build a pandas DataFrame in its memory. The driver would run out of memory and the job would fail (or the machine would swap to a crawl). Aggregate in Spark first and convert only the small result.

</details>

<details>
<summary>When is a broadcast join a good idea, and when is it dangerous?</summary>

When one side is small enough to fit comfortably in each executor's memory (megabytes to low hundreds of MB): it avoids shuffling the large side. It is dangerous when the "small" side is actually large, because copying it to every executor can exhaust memory.

</details>

<details>
<summary>Your job has 200 tasks in a stage; 199 finish in 10 seconds and one takes 40 minutes. What is the likely cause and two fixes?</summary>

Data skew: one key holds a huge share of the rows, so one partition is enormous. Fixes include enabling AQE skew-join handling, filtering or separately handling the hot key (often null), or salting the key (adding a random suffix, aggregating in two steps).

</details>

<details>
<summary>Practical task: extend example 3 to compute each country's total revenue per day and write it partitioned by date. Sketch the code.</summary>

```python
daily = (enriched.withColumn("date", F.to_date("ts"))
         .groupBy("country", "date").agg(F.sum("amount").alias("revenue")))
daily.write.mode("overwrite").partitionBy("date").parquet("/tmp/lake/daily_revenue")
```

You should get one `date=YYYY-MM-DD` folder per day present in the data (five folders, 2026-11-01 to 2026-11-05).

</details>

## Related

- [[pandas-dataframes]]
- [[sql-for-data-science]]
- [[data-wrangling]]
- [[mlops]]
- [[python/performance]]
- [[backend/sql-indexes-queries]]
