---
title: "Time-series databases"
summary: "Databases specialised for timestamped data: the time-series workload, TimescaleDB hypertables, InfluxDB, the Prometheus TSDB, compression, cardinality, downsampling and retention, and how to pick between them."
parent: null
order: 100
level: intermediate
tags: [time-series, timescaledb, influxdb, prometheus]
updated: 2026-12-09
sources:
  - https://docs.timescale.com/
  - https://docs.influxdata.com/
  - https://prometheus.io/docs/prometheus/latest/storage/
  - https://prometheus.io/docs/practices/naming/
  - https://www.vldb.org/pvldb/vol8/p1816-teller.pdf
  - https://victoriametrics.com/
---

## TL;DR

A **time-series database (TSDB)** stores measurements tagged with a timestamp (metrics, sensor readings, prices, events) and is tuned for append-heavy writes, queries over time ranges, aggregation into time buckets, strong compression, and automatic expiry of old data. Main options: **TimescaleDB** (Postgres extension), **InfluxDB**, the **Prometheus** TSDB (monitoring), plus VictoriaMetrics, QuestDB and ClickHouse.

## Explained simply

### The problem, before any jargon

Some data is a never-ending stream of "at this moment, this was the value": the CPU load of a server every 10 seconds, the temperature from a sensor every minute, a stock price on every trade. This data has a distinctive shape. New points arrive in time order and are almost never edited. Questions are about time ranges ("CPU for the last hour", "average per 5 minutes over 30 days"). Recent data is looked at closely, while old data matters only as a summary. And there is a lot of it: 10,000 devices sending one point every 10 seconds is 1,000 points per second, or 86.4 million points a day.

An ordinary database copes badly. Its indexes grow heavy under constant inserts, and deleting old rows with `DELETE` is slow and leaves clutter behind. A **time-series database (TSDB)** is built around the shape of this data.

### The picture to keep in your head

Imagine a diary where each page is one day and you jot down the temperature every minute.

- Looking up "last Tuesday afternoon" is easy because the pages are in date order. This is **partitioning by time**: the database keeps data in time-based pieces (TimescaleDB calls them **chunks**), so a query for one afternoon touches only that piece.
- Entries are so regular that you can write them in shorthand: "same as before, plus 15 seconds". That is **compression**.
- After a year, you replace each old page with one line: "average 18, high 24, low 11". That is **downsampling**: swapping detailed points for summaries.
- After five years you throw out the oldest binder whole, instead of erasing it line by line. That is **retention**: automatic expiry of old data, done by dropping whole pieces, which is fast.

Some vocabulary: a **data point** is a timestamp plus a value. A **series** is the ordered points for one identity (CPU of host web1). **Tags** or **labels** are indexed name-value pairs that identify a series (`host=web1`). **Cardinality** is the number of distinct series.

### Step by step: why time data compresses so well

Suppose a sensor reports every 15 seconds, and the timestamps (in seconds) are 1000, 1015, 1030, 1045, 1061.

1. Store the first timestamp in full: 1000.
2. Store the **deltas** (difference from the previous one): 15, 15, 15, 16.
3. Store the **delta of delta** (difference between consecutive deltas): 0, 0, 1.
4. Regular data produces mostly zeros, and a zero can be stored in a single bit. This is the idea from Facebook's Gorilla paper.

Values get a similar trick: successive readings often share most of their bits, so XOR-ing each with the previous one gives mostly zeros. Prometheus averages roughly 1 to 2 bytes per sample in practice, against 16 bytes raw for a timestamp-value pair. Your own ratio depends on how regular your data is.

A storage estimate to try on paper: 1,000 points per second is 86.4 million per day. At 16 bytes each that is about 1.4 GB a day. At about 2 bytes each it is about 173 MB a day, or about 5 GB for 30 days.

### Downsampling without lying

When you replace raw points by summaries, keep several: min, max, sum and count. Do not store only the average, because an average of averages is wrong. Example: hour A has two readings, 8 and 12 (average 10). Hour B has one reading, 20 (average 20). The average of the two averages is 15, but the true average of all three readings is (8 + 12 + 20) / 3 = 13.33. If you stored sum (40) and count (3), you can divide later and get it right. The same applies to percentiles, which need histograms rather than rollups.

### The big danger: cardinality

Every unique combination of labels is its own series, with its own index entry and memory. Put something unbounded in a label, such as `user_id` or a URL containing ids, and a million users makes a million series. That is **cardinality explosion**, and it can exhaust memory in Prometheus. Labels should have a small set of possible values (method, status class, region). Unbounded ids belong in logs or traces.

### Which tool, in one sentence each

- **Prometheus**: monitoring. It pulls (scrapes) metrics, stores them on local disk (15 days by default), and is queried with PromQL. For long-term storage, add Thanos, Mimir or VictoriaMetrics.
- **TimescaleDB**: an extension to PostgreSQL. You keep SQL and joins, and a **hypertable** is automatically split into chunks by time. **Continuous aggregates** keep rollups up to date.
- **InfluxDB**: a purpose-built TSDB with measurements, tags, fields and a timestamp. Version 3 is rewritten in Rust and handles high cardinality better. Editions have been changing, so check the docs.
- **ClickHouse and QuestDB**: fast column-oriented databases that work well for very large analytics.

### How to spot it

- The table has a timestamp on every row, grows constantly and is rarely updated.
- Queries nearly always say "between time A and time B" and group by time buckets.
- Old data can be summarised or dropped.
- Monitoring and dashboards: start with Prometheus plus Grafana.
- Need to join sensor data with business tables: TimescaleDB or plain PostgreSQL with partitioning.
- Memory climbing in a metrics system: look for an id sneaking into a label.

## Core idea

### The time-series workload

Time-series data has a distinctive shape:

- **Append-mostly**: new points arrive in time order; old points are almost never updated.
- **Time-range queries**: "CPU of host A for the last hour", "average per 5 minutes for 30 days".
- **High volume**: 100,000 to millions of points per second is common (illustrative scale).
- **Value decays**: recent data is queried in detail; old data only in summary or not at all.
- **Many series**: each unique combination of metric name and labels is a **series**.

Vocabulary (names vary by product): a **data point** is a timestamp plus a value; a **series** is the ordered points for one identity; **tags** or **labels** are indexed key-value dimensions (`host=web1`, `region=eu`); **fields** are the measured values (`cpu=0.73`); **cardinality** is the number of distinct series. **Downsampling** (rollup) replaces high-resolution data with aggregates (1 s points become 5 minute averages). **Retention** automatically deletes data older than a limit.

A general row store handles this poorly at scale: B-tree indexes on time bloat under high insert rate, vacuum/compaction churns, and deleting old rows with `DELETE` is expensive. TSDBs fix these by partitioning on time, using LSM or columnar layouts, compressing, and dropping whole partitions at once.

```mermaid
flowchart LR
  SRC["Sensors, apps, exporters"] --> ING["Ingest: batch writes"]
  ING --> HOT["Recent data: high resolution, fast"]
  HOT -->|"downsample"| WARM["Older data: aggregates"]
  WARM -->|"retention expires"| DEL["Dropped by partition"]
  HOT --> Q["Dashboards and alerts"]
  WARM --> Q
```

### Compression techniques

Timestamps and values are regular, so they compress extremely well:

- **Delta and delta-of-delta encoding** for timestamps: if samples arrive every 15 seconds, the second difference is almost always 0, which takes one bit. Introduced in Facebook's **Gorilla** paper (VLDB 2015).
- **XOR encoding** for floats: successive values often share leading and trailing bits, so XOR with the previous value yields mostly zeros.
- **Run-length and dictionary encoding**, **simple-8b** integer packing, and general codecs such as **zstd** or LZ4.
- **Columnar layout**: storing each column together makes these schemes effective (see [[databases/columnar-analytics]]).

Prometheus averages on the order of 1 to 2 bytes per sample in practice, versus 16 bytes uncompressed for a timestamp-value pair; TimescaleDB documents column compression ratios often cited around 90 percent reduction. Your ratios depend entirely on data shape.

### TimescaleDB

**TimescaleDB** is an extension to PostgreSQL (see [[databases/postgresql]]): you keep SQL, joins, transactions, tooling and extensions such as PostGIS. The company rebranded as **Tiger Data** in 2025 while the open-source project name remains TimescaleDB; check the current docs for licensing, since some features are under the Timescale License rather than Apache 2.0.

Key concepts:

- **Hypertable**: a table you create normally, then convert; it is automatically partitioned by time into **chunks** (for example one chunk per 7 days), and optionally by a second space dimension (such as device id).
- **Chunk exclusion**: queries with a time predicate only touch relevant chunks, and indexes stay small per chunk.
- **Continuous aggregates**: materialised views over a hypertable that refresh incrementally and can combine pre-aggregated and real-time data.
- **Native compression** (columnstore): older chunks are converted to a compressed columnar form; segment-by on a column such as `device_id` and order-by on time. Newer releases name this the **columnstore** (Hypercore).
- **Retention and compression policies** run as background jobs; dropping a chunk is an instant metadata operation rather than a slow delete.
- Time-series SQL functions such as `time_bucket()`, `first()`, `last()` and gap filling with `time_bucket_gapfill()`.

### InfluxDB

**InfluxDB** is a purpose-built TSDB from InfluxData. Its model: **bucket** (database plus retention), **measurement** (like a table), **tags** (indexed strings), **fields** (values) and a timestamp. Writes use **line protocol**: `cpu,host=web1,region=eu usage=0.73 1733650000000000000`.

- **InfluxDB 1.x and 2.x** use the **TSM** (time-structured merge tree) engine, the **Flux** query language (2.x) or **InfluxQL**, and tasks for downsampling.
- **InfluxDB 3** (Core, Enterprise, Cloud) was rewritten in Rust on **Apache Arrow**, **DataFusion** and **Parquet**, with SQL and InfluxQL, and far better handling of high-cardinality data because it no longer needs an in-memory series index. Flux is not the main language there. Check the docs, as editions and feature availability have been changing.

### The Prometheus TSDB

**Prometheus** is a monitoring system that **scrapes** (pulls) metrics over HTTP and stores them in its own local TSDB. See [[devops/prometheus-grafana]] and [[devops/monitoring-alerting]].

- Data model: a **metric name** plus **labels**, for example `http_requests_total{method="GET",status="200"}`; each unique label set is one series. Types: counter, gauge, histogram, summary.
- Storage: samples are first written to a **write-ahead log** and an in-memory **head block**; every 2 hours the head is compacted into an immutable on-disk **block** with its own inverted label index and chunks; blocks are later compacted into larger ones. Retention defaults to **15 days** (`--storage.tsdb.retention.time`) and also by size.
- Query language: **PromQL** (`rate(http_requests_total[5m])`).
- Limits by design: single node, local disk, not meant for long-term durable storage. Add **remote write** to long-term systems such as **Thanos**, **Grafana Mimir** or **VictoriaMetrics**, or use **recording rules** to precompute aggregates.
- OpenTelemetry metrics (see [[devops/opentelemetry]]) can feed Prometheus-compatible backends.

### Cardinality: the TSDB killer

Each unique label combination creates a series with its own index entry and memory. Putting `user_id`, `request_id`, or a URL with ids in a label can create millions of series and exhaust memory ("cardinality explosion"). Rules: labels should have bounded values (method, status class, region), and unbounded identifiers belong in logs or traces, not metric labels. Engines differ: Prometheus and TSM-based InfluxDB are sensitive; InfluxDB 3, ClickHouse and VictoriaMetrics tolerate more.

### Downsampling and retention strategies

A typical tiered plan (illustrative numbers):

| Tier | Resolution | Kept for | How |
| --- | --- | --- | --- |
| Raw | 10 s | 7 days | Original writes |
| Rollup 1 | 1 min avg, max, min | 90 days | Continuous aggregate or recording rule |
| Rollup 2 | 1 h avg, max, min | 2 years | Second-level aggregate |

Store several aggregates (min, max, sum, count) because an average of averages is wrong; keep `sum` and `count` and divide later. For percentiles, rollups of percentiles are also not composable, so use histograms or sketches (see [[system-design/probabilistic-data-structures]]).

### Comparison

| System | Model | Query language | Strengths | Limits |
| --- | --- | --- | --- | --- |
| TimescaleDB | Hypertables in Postgres | SQL | Joins with relational data, ecosystem, transactions | Postgres scale limits; heavier per-row overhead than purpose-built engines |
| InfluxDB 3 | Measurement, tags, fields on Parquet | SQL, InfluxQL | High cardinality, Rust and Arrow stack | Newer; check feature set per edition |
| InfluxDB 2.x | TSM, Flux | Flux, InfluxQL | Mature IoT and metrics usage | Flux in maintenance, cardinality limits |
| Prometheus | Labelled series, pull model | PromQL | Standard for Kubernetes monitoring, alerting | Local, short retention, not general purpose |
| VictoriaMetrics, Mimir, Thanos | Prometheus-compatible long-term storage | PromQL, MetricsQL | Scale, retention, multi-tenancy | More components to run |
| ClickHouse | Columnar MergeTree | SQL | Very fast analytics on events and metrics | Not a TSDB by name; manual downsampling design |
| QuestDB | Columnar, time-partitioned | SQL | Very high ingest, SQL extensions | Smaller ecosystem |
| Cassandra / ScyllaDB | Wide rows with TWCS | CQL | Massive write scale, multi-DC | You build aggregation yourself, see [[databases/cassandra]] |

```mermaid
flowchart TD
  Q["Your time-series need"] --> M{"Infrastructure monitoring?"}
  M -->|"yes"| P["Prometheus plus Grafana, add Mimir or Thanos for long term"]
  M -->|"no"| J{"Need joins with business data and SQL?"}
  J -->|"yes"| T["TimescaleDB or plain Postgres with partitioning"]
  J -->|"no"| H{"Very high cardinality or analytics heavy?"}
  H -->|"yes"| C["ClickHouse, QuestDB or InfluxDB 3"]
  H -->|"no"| I["InfluxDB"]
```

## Example

### 1. TimescaleDB hypertable, compression, continuous aggregate

```sql
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE metrics (
  ts        timestamptz NOT NULL,
  device_id int         NOT NULL,
  temp      double precision
);
SELECT create_hypertable('metrics', 'ts', chunk_time_interval => INTERVAL '1 day');

-- Hourly rollup, refreshed automatically
CREATE MATERIALIZED VIEW metrics_1h
WITH (timescaledb.continuous) AS
SELECT time_bucket('1 hour', ts) AS bucket, device_id,
       avg(temp) AS avg_temp, min(temp) AS min_temp, max(temp) AS max_temp, count(*) AS n
FROM metrics GROUP BY bucket, device_id;

SELECT add_continuous_aggregate_policy('metrics_1h',
  start_offset => INTERVAL '3 days', end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '30 minutes');

-- Drop raw data after 30 days (instant: drops whole chunks)
SELECT add_retention_policy('metrics', INTERVAL '30 days');
```

Policy function names and the compression syntax have changed between releases (the columnstore terminology in newer versions), so check the docs for your version.

### 2. InfluxDB line protocol and a query

```bash
# Write two points (line protocol: measurement,tags fields timestamp)
curl -s -X POST "$INFLUX_URL/api/v2/write?bucket=sensors&org=$INFLUX_ORG&precision=s" \
  -H "Authorization: Token $INFLUX_TOKEN" \
  --data-binary 'temp,device=d1,room=lab value=21.4 1733650000
temp,device=d1,room=lab value=21.9 1733650060'
# Expected: HTTP 204 No Content
```

```sql
-- InfluxDB 3 SQL: average per 5 minutes over the last hour
SELECT date_bin(INTERVAL '5 minutes', time) AS t, avg(value)
FROM temp WHERE time > now() - INTERVAL '1 hour' AND device = 'd1'
GROUP BY t ORDER BY t;
```

### 3. Prometheus queries (PromQL)

```text
# Per-second request rate over 5 minutes, per status code
sum by (status) (rate(http_requests_total[5m]))

# 95th percentile latency from a histogram
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
```

### 4. Storage estimate (illustrative)

```text
10,000 devices x 1 point / 10 s = 1,000 points/s  = 86.4 M points/day
Raw size at 16 bytes/point      = ~1.4 GB/day
At ~2 bytes/point compressed    = ~173 MB/day  -> ~5 GB for 30 days
```

## Pitfalls

- **Cardinality explosion.** Unbounded label values (user ids, request ids, full URLs) can take down Prometheus or an InfluxDB 1.x/2.x instance; keep them out of tags and labels.
- **Averaging averages.** Roll up sum and count, not only the mean; percentiles cannot be rolled up from percentiles.
- **No retention plan.** Data grows without bound; define raw, rollup and delete tiers up front.
- **Out-of-order and late data.** Many engines handle old timestamps poorly, or cost more when they hit already compressed chunks; know your tolerance.
- **Wrong chunk or partition interval.** Too small means many chunks and slow planning; too large means chunks that do not fit memory and cannot be dropped granularly.
- **Using Prometheus as long-term storage or an event store.** It is local, sampled, and approximate by design.
- **Single-point inserts.** Insert in batches (thousands of rows) rather than one row per request.
- **Time zones and clocks.** Store UTC, and be careful with device clock drift when ordering events.

> **Note:** "Time series" is a workload, not a product class. Plain PostgreSQL with native time partitioning, or ClickHouse, is often enough, and the right choice depends on cardinality, query language needs and who runs it.

## Revision questions

<details>
<summary>Why are general-purpose row stores a poor fit for high-rate time-series data?</summary>

Constant inserts bloat time-ordered B-tree indexes, deletes of old rows are expensive and leave bloat, and uncompressed row storage wastes space. TSDBs partition by time, use LSM or columnar layouts with compression, and drop whole partitions for retention.

</details>

<details>
<summary>What is a hypertable and how does it help?</summary>

A TimescaleDB abstraction that looks like one Postgres table but is automatically split into time-based chunks (optionally also by a key). Queries prune chunks by time, indexes stay small, compression and retention operate per chunk, and dropping a chunk is a fast metadata operation.

</details>

<details>
<summary>What is cardinality in a TSDB and why is it dangerous?</summary>

The number of distinct series (unique label or tag combinations). Each series costs index memory and metadata, so labels with unbounded values such as user id multiply series and can exhaust memory and slow queries. Keep labels bounded and put high-cardinality identifiers into logs or traces.

</details>

<details>
<summary>How does the Prometheus TSDB store data and how long does it keep it?</summary>

Samples go to a WAL and an in-memory head block, which is cut into immutable 2-hour blocks on disk with a label index, later compacted into larger blocks. Default retention is 15 days. For long-term storage use remote write to Thanos, Mimir or VictoriaMetrics.

</details>

<details>
<summary>How would you downsample correctly and what mistakes should you avoid?</summary>

Create rollup tiers (for example 1 min and 1 hour) via continuous aggregates or recording rules, storing min, max, sum and count so averages can be recomputed correctly. Do not average averages or roll up percentiles; use histograms or sketches, and apply retention to raw data after rollups are verified.

</details>

<details>
<summary>When would you use plain PostgreSQL or ClickHouse instead of a dedicated TSDB?</summary>

Plain Postgres with partitioning suits modest volumes where you need joins and transactions. ClickHouse suits very large event or metric analytics with high cardinality and SQL. A dedicated TSDB adds value with built-in rollups, retention and time functions, so choose by volume, cardinality and operational preference.

</details>

## Related

- [[databases/choosing-a-database]] for the full decision guide
- [[databases/columnar-analytics]] for ClickHouse and columnar compression
- [[databases/postgresql]] for the foundation of TimescaleDB
- [[databases/cassandra]] for the TWCS-based wide-column approach
- [[devops/prometheus-grafana]] for monitoring with Prometheus
- [[devops/monitoring-alerting]] and [[devops/opentelemetry]] for metric collection practices
- [[data-science/time-series]] for analysing time series once stored
