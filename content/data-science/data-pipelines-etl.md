---
title: "Data pipelines and ETL"
summary: "How data moves from source systems to analysis: ETL versus ELT, batch versus streaming, warehouses, lakes and lakehouses, orchestration with Airflow, Dagster and Prefect, dbt transformations, data quality checks, and why Parquet matters."
parent: big-data-spark
order: 10
level: intermediate
tags: [data-science, data-engineering, etl, airflow, dbt, parquet]
updated: 2026-12-09
sources:
  - https://airflow.apache.org/docs/apache-airflow/stable/
  - https://docs.getdbt.com/docs/introduction
  - https://parquet.apache.org/docs/
  - https://docs.dagster.io/
  - https://docs.prefect.io/
---

## TL;DR

A **data pipeline** is an automated chain of steps that moves data from where it is produced (apps, databases, APIs) to where it is analysed (a warehouse, a lake, a model). **ETL** transforms data before loading it; **ELT** loads raw data first and transforms inside the warehouse, which is now the common pattern. Pipelines run in **batches** or as **streams**, are scheduled by an **orchestrator** such as Airflow, are shaped with SQL tools like **dbt**, are guarded by **data quality checks**, and store data in columnar formats like **Parquet**.

## Explained simply

### The problem, before any jargon

A company's data lives in many places: orders in a payments database, clicks in web logs, customer details in a sales tool, targets in a spreadsheet. An analyst who wants "revenue per customer per day" has to collect pieces from each, clean them (one system writes "EUR", another "eur"), remove duplicates and join them. Doing that by hand every morning is slow, error-prone and impossible to check later.

A **data pipeline** is that chore written as code: an automated chain of steps that moves data from where it is produced to where it is analysed, on a schedule, with checks, retries and alerts. Everything else on this page is about how to build that chain well.

### The picture to keep in your head

Think of a town's water system.

- The **sources** are rivers and wells: application databases, APIs, log files.
- **Extract** is the pump that draws water out of a source.
- **Load** fills a reservoir: writing the data into storage.
- **Transform** is the treatment plant: cleaning, fixing types, joining, aggregating.
- **ETL** (extract, transform, load) puts the treatment plant *before* the reservoir: data is cleaned on a separate machine and only clean data is stored.
- **ELT** (extract, load, transform) stores raw water first and treats it near the taps, inside the storage system, usually with SQL. You keep the raw copy, so you can change the recipe later without going back to the river. Modern cloud storage is cheap and powerful enough that ELT is now the common choice.
- **Batch** is a tanker lorry that arrives every night with a full load. **Streaming** is a continuous pipe, where each event (a click, a payment) flows through within seconds.
- The **orchestrator** is the control-room operator who starts each pump in the right order, retries when one stalls, and phones someone when a valve fails. Airflow, Dagster and Prefect are popular orchestrators.
- **Data quality checks** are sensors that shut the supply if the water tests dirty.

Storage comes in three styles. A **data warehouse** is a shelf of clean, labelled bottles: structured tables with fixed columns, fast to query with SQL (BigQuery, Snowflake). A **data lake** is a big cheap reservoir of raw files of any kind, which can turn murky (a "data swamp") without care. A **lakehouse** is a lake with a filtration and metering layer on top, giving it the reliability of a warehouse.

### Step by step: one small nightly batch

Six order rows arrive from a shop's export:

| order_id | customer | amount | currency | created_at |
| --- | --- | --- | --- | --- |
| 1 | ana | 19.99 | EUR | 2026-12-01 09:15 |
| 2 | BEN␣ | 5.00 | eur | 2026-12-01 11:02 |
| 3 | cleo | (empty) | EUR | 2026-12-02 08:30 |
| 2 | BEN␣ | 5.00 | eur | 2026-12-01 11:02 |
| 4 | dev | 42.50 | USD | 2026-12-02 14:45 |
| 5 | eli | −3.00 | EUR | 2026-12-03 10:00 |

(␣ marks a trailing space.) Walk it through:

1. **Extract**: read the export. 6 rows.
2. **Remove duplicates** on `order_id`. Order 2 appears twice, so 5 rows remain. This also makes the step **idempotent**: running it twice gives the same result, so a retry never doubles the revenue.
3. **Clean text**: strip and capitalise names ("BEN " becomes "Ben"), uppercase currencies ("eur" becomes "EUR").
4. **Apply a business rule**: amount must be present and positive. Order 3 (missing) and order 5 (negative) fail. Instead of deleting them silently, put them in a **quarantine** table for someone to look at. 3 rows remain: orders 1, 2 and 4.
5. **Convert currency** with a toy rate of 0.92: order 4 becomes 42.50 × 0.92 = 39.10 EUR.
6. **Add a partition key**: `order_date` from `created_at`.
7. **Load** into storage, one folder per date: `order_date=2026-12-01/` holds orders 1 and 2, `order_date=2026-12-02/` holds order 4.

A later query for 2 December opens only that one folder and finds order 4 at 39.10 EUR. Splitting files into folders by a column like this is called **partitioning**, and skipping the irrelevant folders is why it pays off.

If tomorrow's run fails at step 7, the orchestrator retries it. Because every step is idempotent, the retry is safe.

### Why the file format matters

The data in step 7 is saved as **Parquet**, not CSV. CSV stores each row as a line of text. Parquet is **columnar**: it stores all values of one column together, in binary, with their types. That gives three wins:

- A query that needs 2 of 50 columns reads only those 2.
- Similar values side by side compress very well. In the topic's own test, one million rows took about 34 MB as CSV and 11.5 MB as Parquet.
- Each file records the minimum and maximum of each column chunk, so engines can skip chunks that cannot match a filter.

### How the pieces fit together

- An orchestrator describes a pipeline as a **DAG** (directed acyclic graph): tasks as boxes, arrows for "must run before", and no loops. "Extract, then transform, then load" is the simplest DAG.
- **dbt** (data build tool) handles the transform step of ELT. You write plain `SELECT` statements; dbt turns each into a table in the warehouse, works out the order from their references to each other, and runs tests such as "this column is unique" or "never null".
- Many teams arrange tables in three layers, the **medallion** pattern: **bronze** (raw, as it arrived), **silver** (cleaned), **gold** (business-ready summaries for dashboards and models).
- **Incremental** loads copy only rows changed since the last run (using an `updated_at` column or the database's change log) instead of everything each time.

Start with batch. Move to streaming only when someone truly needs second-level freshness, such as fraud checks or live alerts, because streaming adds hard problems like late and out-of-order events.

### How you will use this

- As a data scientist you mostly *consume* pipeline output: the gold tables behind your analysis. Ask when they refresh and what checks they pass.
- A dashboard number that suddenly drops 90%: usually a broken upstream job, which a **volume** check would have caught.
- Building training data or features for a model: you are writing a pipeline, so make it idempotent and checked.
- Seeing `{{ ref('...') }}` in SQL files: that is a dbt project.
- Seeing Python files with `@dag` and `@task`: that is an Airflow pipeline.
- Huge CSV exports that are slow to read: convert them to partitioned Parquet.

## Core idea

### Why pipelines exist

Raw data is scattered and messy: a payments database, web logs, a CRM, spreadsheets. Analysts and models need it in one place, cleaned, consistently defined and fresh. A pipeline turns that daily chore into code that is scheduled, tested, monitored and versioned. Data scientists meet pipelines in two ways: consuming the tables they produce, and building feature and training pipelines themselves (see [[feature-engineering]] and [[mlops]]).

### ETL versus ELT

- **ETL** (extract, transform, load): pull data from sources, transform it on a separate processing server, then load the clean result into the destination. This was the standard when warehouses were expensive and could not afford heavy computing.
- **ELT** (extract, load, transform): load the raw data into the warehouse first, then transform it there with SQL. Cloud warehouses (BigQuery, Snowflake, Redshift, Databricks, DuckDB) scale compute cheaply, so it is simpler to keep the raw copy and reshape it in place.

| | ETL | ELT |
| --- | --- | --- |
| Transform happens | Before loading, in a separate engine | After loading, inside the warehouse |
| Raw data kept? | Often not | Yes, so you can re-transform |
| Typical tools | Custom Python, Spark, Informatica | Fivetran or Airbyte plus dbt |
| Good when | Data must be masked or reduced before it lands (privacy) | Warehouse is powerful and requirements change often |

```mermaid
flowchart LR
  subgraph ETL
    A1["Source"] --> B1["Transform<br/>external engine"] --> C1["Warehouse"]
  end
  subgraph ELT
    A2["Source"] --> B2["Load raw<br/>into warehouse"] --> C2["Transform<br/>with SQL"]
  end
```

The **extract** step can be a **full load** (copy everything each time) or **incremental** (only rows changed since the last run, using an `updated_at` column, an ID watermark or **change data capture (CDC)**, which reads a database's change log). Good pipelines are **idempotent**: running a step twice gives the same result, with no duplicated rows, so retries are safe.

### Batch versus streaming

- **Batch**: process a bounded chunk of data on a schedule (hourly, nightly). Simple, cheap, easy to re-run. Latency is minutes to hours.
- **Streaming**: process events continuously as they arrive, via a log such as **Apache Kafka** and engines such as Spark Structured Streaming or Apache Flink. Latency is seconds or less, but you must handle late and out-of-order events, state and exactly-once delivery. See [[backend/message-queues]] and [[big-data-spark]].
- **Micro-batch** sits between: very small batches every few seconds (Spark Structured Streaming's default model).

Start with batch. Move to streaming only when the business truly needs second-level freshness (fraud checks, live dashboards, alerting).

### Warehouses, lakes and lakehouses

| | Data warehouse | Data lake | Lakehouse |
| --- | --- | --- | --- |
| Stores | Structured, modelled tables | Any raw files (CSV, JSON, Parquet, images) | Files plus table layer |
| Schema | **Schema-on-write** (defined before load) | **Schema-on-read** (decided when queried) | Enforced, but flexible |
| Examples | BigQuery, Snowflake, Redshift | S3, GCS or ADLS buckets | Delta Lake, Apache Iceberg, Apache Hudi on object storage |
| Strength | Fast SQL, governance, ACID | Cheap, flexible | Both: cheap storage with ACID transactions, time travel |
| Risk | Cost, rigid | Becomes a "data swamp" | Operational complexity |

A **lakehouse** adds an open **table format** (Delta Lake, Iceberg, Hudi) on top of Parquet files in cheap object storage. The format keeps a metadata log, which gives **ACID transactions**, schema evolution and **time travel** (query the table as of last Tuesday), so one copy of data serves both BI and ML. Many teams organise tables in a **medallion architecture**: **bronze** (raw, as ingested), **silver** (cleaned and conformed), **gold** (aggregated, business-ready).

```mermaid
flowchart LR
  S["Sources<br/>apps, APIs, logs"] --> I["Ingest"]
  I --> B["Bronze<br/>raw"]
  B --> SV["Silver<br/>cleaned"]
  SV --> G["Gold<br/>marts"]
  G --> BI["Dashboards"]
  G --> ML["ML features"]
```

### File formats and Parquet

Storage format matters. **CSV** and **JSON** are row-oriented text: easy to read, but large, slow, and carry no types. **Apache Parquet** is a **columnar** binary format: values of each column are stored together. Benefits:

- **Column pruning**: a query that needs 2 of 50 columns reads only those columns.
- **Compression and encoding**: similar values side by side compress very well (dictionary and run-length encoding), typically several times smaller than CSV.
- **Types and schema** are stored in the file footer, with min/max **statistics** per chunk that let engines skip data (**predicate pushdown**).
- **Partitioning**: store files in folders such as `order_date=2026-12-02/` so queries filtering by date skip most files.

Other formats: **Avro** (row-based, good for streaming), **ORC** (columnar, common in Hive), and **Arrow** (in-memory columnar). Rule of thumb: land raw data as-is, store analytical data in Parquet or a table format built on it.

### Orchestration

An **orchestrator** runs your pipeline's tasks in the right order, on a schedule, with retries, alerting and a UI. The unit is a **DAG** (directed acyclic graph): tasks as nodes, dependencies as arrows, no cycles.

| Tool | Style | Notes |
| --- | --- | --- |
| **Apache Airflow** | Python DAG files, task-centric | The incumbent; Airflow 3 (2025) added a new task SDK and UI, DAG versioning and event-driven scheduling |
| **Dagster** | Asset-centric: you declare the tables or files you want and their dependencies | Strong lineage, testing and local development |
| **Prefect** | Python functions with `@flow` and `@task` decorators | Light; dynamic workflows with little boilerplate |
| Managed | Cloud Composer, MWAA, Dagster+, Prefect Cloud | Hosted versions |

A minimal Airflow 3 DAG using the TaskFlow API (it imports `dag` and `task` from `airflow.sdk`; this file parses without errors on Airflow 3.4):

```python
from datetime import datetime
from airflow.sdk import dag, task

@dag(schedule="@daily", start_date=datetime(2026, 12, 1), catchup=False)
def daily_orders():
    @task
    def extract() -> list[dict]:
        return [{"id": 1, "amount": 20.0}, {"id": 2, "amount": 5.0}]

    @task
    def transform(rows: list[dict]) -> float:
        return sum(r["amount"] for r in rows)

    @task(retries=2)                       # retry on failure, two more attempts
    def load(total: float) -> None:
        print(f"daily revenue = {total}")

    load(transform(extract()))             # calling tasks like functions defines the DAG edges

daily_orders()
```

Key concepts: the **schedule**, the **logical date** of each run, **retries**, **backfills** (re-running past dates), and `catchup` (automatically run missed intervals; off unless you want backfills). Pass only small values between tasks; large data goes to storage.

### dbt: transformation as code

**dbt** (data build tool) handles the T in ELT. You write `SELECT` statements in `.sql` files called **models**; dbt turns each into a table or view in the warehouse, works out the order from `{{ ref('other_model') }}` calls, and runs them. It adds software-engineering habits to SQL: version control, **tests** (`unique`, `not_null`, `accepted_values`, `relationships`), documentation, and lineage graphs. `dbt build` runs models and tests together in dependency order. Today dbt Core 1.x (1.12 as of this writing, with the DuckDB, BigQuery, Snowflake and many other adapters) is widely used, and a newer dbt 2 line has begun to roll out; model syntax is largely the same. See [[sql-for-data-science]] for the SQL itself.

### Data quality

"Garbage in, garbage out" applies doubly to pipelines, since bad data silently poisons dashboards and models. Typical **data quality** dimensions and checks:

- **Schema**: expected columns and types present.
- **Completeness**: null rates under a threshold.
- **Uniqueness**: primary keys not duplicated.
- **Validity**: values within allowed ranges or sets.
- **Freshness**: the newest row is recent enough.
- **Volume**: row count is within the normal range (a sudden 90% drop usually means a broken upstream job).
- **Consistency**: totals match across systems.

Place checks at boundaries (after ingestion and after each transformation) and decide on failure policy: **fail the run** for critical rules, or **quarantine** bad rows and continue with a warning. Tools: dbt tests, Great Expectations, Soda, Pandera, and cloud-native monitors. A **data contract** is an agreement with the producing team about the schema and semantics so breaking changes are caught upstream.

## Example

Examples 1 and 2 need `pip install pandas pyarrow` (tested with pandas 3.x and PyArrow). Example 3 needs `pip install dbt-duckdb` (tested with dbt-core 1.12 and dbt-duckdb 1.11).

### Example 1: a small batch ETL that lands partitioned Parquet

```python
import io, os
import pandas as pd

# --- Extract: raw order export with typical mess (duplicate, missing and negative amounts)
raw = """order_id,customer,amount,currency,created_at
1,ana,19.99,EUR,2026-12-01 09:15:00
2,BEN ,5.00,eur,2026-12-01 11:02:00
3,cleo,,EUR,2026-12-02 08:30:00
2,BEN ,5.00,eur,2026-12-01 11:02:00
4,dev,42.50,USD,2026-12-02 14:45:00
5,eli,-3.00,EUR,2026-12-03 10:00:00
"""
df = pd.read_csv(io.StringIO(raw), parse_dates=["created_at"])
print("extracted rows:", len(df))

# --- Transform
df = df.drop_duplicates(subset="order_id")                 # idempotent: re-running adds no duplicates
df["customer"] = df["customer"].str.strip().str.title()    # "BEN " -> "Ben"
df["currency"] = df["currency"].str.upper()
bad = df[df["amount"].isna() | (df["amount"] <= 0)]        # business rule: amount must be positive
df = df.drop(bad.index)                                    # in real life, write `bad` to a quarantine table
fx = {"EUR": 1.0, "USD": 0.92}                             # toy exchange rates
df["amount_eur"] = (df["amount"] * df["currency"].map(fx)).round(2)
df["order_date"] = df["created_at"].dt.date.astype(str)    # partition key
print("quarantined order ids:", bad["order_id"].tolist())

# --- Load: one folder per date, Parquet inside
df.to_parquet("warehouse/orders", partition_cols=["order_date"], index=False)
for root, _, files in sorted(os.walk("warehouse/orders")):
    for f in files:
        print(os.path.join(root, f))

# Partition pruning: this read only touches the 2026-12-02 folder
print(pd.read_parquet("warehouse/orders", filters=[("order_date", "=", "2026-12-02")])
        [["order_id", "customer", "amount_eur"]])
```

```text
extracted rows: 6
quarantined order ids: [3, 5]
warehouse/orders/order_date=2026-12-01/<random-id>-0.parquet
warehouse/orders/order_date=2026-12-02/<random-id>-0.parquet
   order_id customer  amount_eur
0         4      Dev        39.1
```

File names contain a generated id, so yours will differ. Rows 3 and 5 were quarantined, duplicate order 2 was dropped, and the USD order was converted (42.50 x 0.92 = 39.10). The final query reads only one date folder. For scale: one million random rows took about 34 MB as CSV and 11.5 MB as Parquet, and reading a single column was several times faster from Parquet.

### Example 2: data quality checks that fail the run

```python
import pandas as pd

def check_orders(df: pd.DataFrame) -> list[str]:
    """Return failure messages; an empty list means the batch passed."""
    failures = []
    expected = {"order_id", "customer", "amount", "created_at"}
    if missing := expected - set(df.columns):                   # schema check
        return [f"missing columns: {sorted(missing)}"]          # stop: later checks need these columns
    if len(df) == 0:
        failures.append("volume: batch is empty")
    if df["order_id"].duplicated().any():                       # uniqueness of the key
        failures.append(f"uniqueness: {df['order_id'].duplicated().sum()} duplicate order_id")
    null_rate = df["amount"].isna().mean()                      # completeness
    if null_rate > 0.05:
        failures.append(f"completeness: amount null rate {null_rate:.0%} > 5%")
    if (df["amount"].dropna() <= 0).any():                      # validity
        failures.append("validity: amount must be positive")
    if df["created_at"].max() < pd.Timestamp("2026-12-07"):     # freshness
        failures.append(f"freshness: newest row is {df['created_at'].max():%Y-%m-%d}")
    return failures

good = pd.DataFrame({"order_id": [1, 2, 3], "customer": list("abc"), "amount": [10.0, 5.5, 8.0],
                     "created_at": pd.to_datetime(["2026-12-07", "2026-12-07", "2026-12-08"])})
bad = pd.DataFrame({"order_id": [1, 1, 3, 4], "customer": list("abcd"), "amount": [10.0, None, -2.0, 8.0],
                    "created_at": pd.to_datetime(["2026-12-01"] * 4)})
for name, batch in [("good batch", good), ("bad batch", bad),
                    ("schema drift", good.drop(columns="amount"))]:
    problems = check_orders(batch)
    print(f"{name}: {'PASS' if not problems else 'FAIL'}")
    for p in problems:
        print("   -", p)
# In a pipeline you would `raise ValueError(problems)` so the orchestrator marks the task failed
```

```text
good batch: PASS
bad batch: FAIL
   - uniqueness: 1 duplicate order_id
   - completeness: amount null rate 25% > 5%
   - validity: amount must be positive
   - freshness: newest row is 2026-12-01
schema drift: FAIL
   - missing columns: ['amount']
```

Each rule maps to a quality dimension. The habit matters: every load runs checks, and a failure stops bad data before it reaches dashboards or models. Pandera, Great Expectations and dbt tests express the same checks declaratively.

### Example 3: a dbt project with tests (ELT in miniature)

```bash
pip install dbt-duckdb              # dbt Core plus the DuckDB adapter (a local, file-based warehouse)
mkdir -p shop/models shop/seeds && cd shop

# dbt_project.yml
printf 'name: shop\nversion: "1.0"\nprofile: shop\nmodel-paths: ["models"]\nseed-paths: ["seeds"]\n' > dbt_project.yml
# profiles.yml: where to connect (kept in the project folder for this demo)
printf 'shop:\n  target: dev\n  outputs:\n    dev:\n      type: duckdb\n      path: shop.duckdb\n      threads: 1\n' > profiles.yml

# "Load": a seed CSV stands in for raw data landed in the warehouse
printf 'order_id,customer,amount,status\n1,ana,19.99,paid\n2,ben,5.00,paid\n3,cleo,12.00,refunded\n4,dev,42.50,paid\n5,ana,7.25,paid\n' > seeds/raw_orders.csv
```

```sql
-- models/stg_orders.sql : staging layer, clean and filter the raw table
select order_id, upper(customer) as customer, amount
from {{ ref('raw_orders') }}          -- ref() builds the dependency graph
where status = 'paid'
```

```sql
-- models/customer_revenue.sql : a small "gold" mart built on the staging model
select customer, count(*) as orders, round(sum(amount), 2) as revenue
from {{ ref('stg_orders') }}
group by customer
```

```yaml
# models/schema.yml : tests that run on the built tables
version: 2
models:
  - name: stg_orders
    columns:
      - name: order_id
        data_tests: [unique, not_null]
  - name: customer_revenue
    columns:
      - name: customer
        data_tests: [unique, not_null]
```

```bash
dbt build --profiles-dir .          # seed, run models and run tests in dependency order
```

```text
Found 2 models, 1 seed, 4 data tests, 514 macros
1 of 7 OK loaded seed file main.raw_orders ........ [INSERT 5 in 0.08s]
2 of 7 OK created sql view model main.stg_orders .. [OK in 0.06s]
3 of 7 PASS not_null_stg_orders_order_id .......... [PASS in 0.07s]
4 of 7 PASS unique_stg_orders_order_id ............ [PASS in 0.03s]
5 of 7 OK created sql view model main.customer_revenue [OK in 0.03s]
6 of 7 PASS not_null_customer_revenue_customer .... [PASS in 0.03s]
7 of 7 PASS unique_customer_revenue_customer ...... [PASS in 0.03s]
Done. PASS=7 WARN=0 ERROR=0 SKIP=0 NO-OP=0 REUSED=0 TOTAL=7
```

(Timestamps and log formatting are trimmed.) The `customer_revenue` view holds DEV 1 order 42.5, ANA 2 orders 27.24 and BEN 1 order 5.0; the refunded order was filtered out in staging. In production an orchestrator such as Airflow or Dagster would run `dbt build` after ingestion, and a failed test would fail the run.

## Pitfalls

- **Non-idempotent loads.** Appending the same batch twice duplicates data after a retry. Design loads as overwrite-by-partition or `MERGE`/upsert on a key so reruns are safe.
- **Hidden logic in the extract step.** Transforming while extracting loses the raw record. Land raw data first (bronze), then transform in visible, tested steps.
- **Silent failures.** A job that "succeeds" with zero rows or half the data is worse than one that crashes. Add volume and freshness checks, and alert on both failures and anomalies.
- **Timezone and logical-date mistakes.** Scheduling by wall-clock time rather than the data interval causes gaps and duplicates. Store timestamps in UTC and process by the run's logical date, not `now()`.
- **Too many small files.** Writing thousands of tiny Parquet files makes reads slow. Compact files (target roughly 100 MB to 1 GB each), and choose partition columns of modest cardinality: partitioning by `user_id` is a mistake, partitioning by date is typical.
- **Passing big data between orchestrator tasks.** Airflow's task-to-task channel (XCom) is for small values. Write data to storage and pass the path.

> **Note:** The tool landscape moves fast (Airflow 3, dbt 2, new Iceberg and Delta releases), but the principles are stable: keep raw data, make steps idempotent, test data like you test code, and make the pipeline observable. Check each tool's current docs before copying version-specific syntax.

## Revision questions

<details>
<summary>What is the difference between ETL and ELT, and why has ELT become popular?</summary>

ETL transforms data in a separate engine before loading it into the destination; ELT loads raw data first and transforms it inside the destination with SQL. Cloud warehouses provide cheap, scalable compute and storage, so ELT keeps the raw data, allows changing transformations later and is simpler to operate. ETL still fits when sensitive data must be masked before it lands.

</details>

<details>
<summary>Compare a data warehouse, a data lake and a lakehouse.</summary>

A warehouse stores modelled, structured tables with schema-on-write, giving fast SQL and governance. A lake stores raw files of any type cheaply with schema-on-read, but can become unmanaged. A lakehouse puts a table format (Delta Lake, Iceberg, Hudi) on lake storage, adding ACID transactions, schema enforcement and time travel, so BI and ML share one copy.

</details>

<details>
<summary>Why is Parquet usually better than CSV for analytics?</summary>

Parquet stores data by column in a compressed binary format with types and statistics. Queries read only the columns they need (column pruning), skip chunks using statistics (predicate pushdown), and the files are much smaller. CSV is row-based text with no types, so everything is read and parsed.

</details>

<details>
<summary>What does it mean for a pipeline step to be idempotent, and how do you achieve it?</summary>

Running the step multiple times with the same input gives the same final state, so retries and backfills are safe. Achieve it by overwriting a partition instead of appending, using upserts or `MERGE` on a unique key, deduplicating on a business key, and using the run's logical date rather than the current time.

</details>

<details>
<summary>What is a DAG in an orchestrator like Airflow, and what do retries and backfills do?</summary>

A DAG is a directed acyclic graph of tasks whose arrows are dependencies, so the orchestrator knows the order and can run independent tasks in parallel. Retries re-run a failed task automatically a set number of times. A backfill runs the pipeline for past date intervals, for example after fixing a bug or adding a new table.

</details>

<details>
<summary>Name five data quality checks and where you would run them.</summary>

Schema match, null rate (completeness), key uniqueness, value ranges or allowed sets (validity), freshness, and row-count volume. Run them right after ingestion, to stop bad source data early, and after key transformations or in dbt tests, to catch logic errors before consumers see the tables. Decide per rule whether failure stops the run or quarantines rows.

</details>

## Related

- [[big-data-spark]] for distributed processing of large batch and streaming data
- [[sql-for-data-science]] for the SQL that dbt models are written in
- [[data-wrangling]] for cleaning data at small scale with pandas
- [[experiment-tracking]] for versioning the data your pipelines produce
- [[mlops]] for feature and training pipelines in production
- [[backend/message-queues]] for the event streams behind streaming pipelines
- [[devops/ci-cd-pipelines]] for testing and deploying pipeline code
