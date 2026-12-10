---
title: "Database scaling"
summary: "How to grow a database beyond one server: vertical vs horizontal scaling, read replicas and replication lag, partitioning, sharding strategies, connection pooling with PgBouncer, and how to decide when to scale."
parent: databases-relational
order: 60
level: advanced
tags: [backend, database, scaling, postgres]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/warm-standby.html
  - https://www.postgresql.org/docs/current/ddl-partitioning.html
  - https://www.pgbouncer.org/config.html
  - https://www.postgresql.org/docs/current/runtime-config-connection.html
  - https://www.postgresql.org/docs/current/monitoring-stats.html
---

## TL;DR

Scale a database in the cheapest order: fix queries and indexes, add **connection pooling**, scale **vertically** (a bigger machine), add **read replicas** for read-heavy load, **partition** big tables, and only then consider **sharding** (splitting data across independent servers), which is powerful but permanently complicates your application. Replicas are **asynchronous** by default, so reads may be slightly stale (**replication lag**).

## Explained simply

### The problem, before any jargon

Most apps start with one database server, and for a long time that is fine. Then traffic grows. Pages get slower, the database's processor sits near 100%, it starts refusing new connections, or the disk fills up. "Just add another server" sounds obvious, but a database is not like a web server you can copy ten times: every copy must agree on the data, and every change has to land somewhere specific.

**Database scaling** is the set of techniques for growing past one server's limits. They range from cheap and harmless (fix a slow query) to powerful and permanent (split your data across many servers). The skill is knowing which problem you actually have and climbing the ladder only as far as you need.

### The picture to keep in your head

Think of a busy library with one librarian at one desk.

- The librarian and the building are the **database server**. Teaching the librarian to find books faster is **query tuning and indexes**: often the biggest win for free.
- Each person standing at the desk holds a **connection**. In PostgreSQL each connection costs a whole separate worker process and several megabytes of memory, and there is a hard cap (`max_connections`, default 100). A ticket machine that lets 2,000 people wait while only 20 at a time talk to the librarian is a **connection pooler** (the standard one is **PgBouncer**).
- Hiring a faster librarian in a bigger building is **vertical scaling** (scale up): more CPU, memory and faster disks on the same machine. No changes to your app, but there is a biggest building, and it is still one building that can fail (a **single point of failure**).
- Side desks with photocopies of the catalogue are **read replicas**: copies of the main database (the **primary**) that answer read-only questions. All changes still go to the main desk. Adding servers like this is **horizontal scaling** (scale out).
- The photocopies are refreshed a moment after the master changes. That delay is **replication lag**. Someone at a side desk may not see a book returned five seconds ago.
- Splitting the archive into rooms by year, inside the same building, is **partitioning**: one big table stored as several smaller pieces on the same server.
- Opening branch libraries, each owning part of the collection, is **sharding**. Each branch (a **shard**) is its own server. The rule that says which branch holds which book is the **shard key**.

Where the analogy breaks: real replicas copy changes by streaming the primary's **WAL** (write-ahead log, a running list of every change), and they stay within milliseconds most of the time, not minutes.

### Step by step: one shop growing up

A web shop runs on one PostgreSQL server. Follow it through four problems.

1. **Slow pages at 300 orders a day.** CPU is high. The tool `pg_stat_statements` shows one query, "orders for this customer", takes 400 ms because it scans the whole table. Adding an index on `customer_id` brings it to 2 ms. No new hardware needed.
2. **"Too many clients" errors.** The shop now runs 30 app instances, each keeping a pool of 20 connections: 30 x 20 = **600** connections, against a limit of 100. Raising the limit to 600 would waste memory and slow everything down. Instead, PgBouncer sits in front: the apps open their 600 connections to PgBouncer, and PgBouncer keeps only **20** real ones to the database, lending each to a client for one **transaction** and then taking it back. A server with 16 cores rarely benefits from more than 30 to 50 queries running at once anyway.
3. **Reads overwhelm the server.** Product pages are 95% reads. The team adds two read replicas and sends product browsing to them. Then a bug report: "I changed my display name and the page still shows the old one." Here is what happened:

| Time | Action | Primary | Replica |
| --- | --- | --- | --- |
| 0 ms | user saves name "Ada" | "Ada" | old name |
| 5 ms | page reloads, read goes to replica | "Ada" | old name (lag) |
| 40 ms | replica replays the change | "Ada" | "Ada" |

   The fix is **read-your-writes routing**: for a few seconds after a user writes, send that user's reads to the primary. Everyone else keeps reading from replicas.

4. **The orders table hits 2 billion rows.** Deleting old rows takes hours. The team **partitions** the table by month: `orders_2026_11`, `orders_2026_12`, and so on. A query for December only reads December's piece (the planner skips the others, called **partition pruning**), and removing a year of history becomes "drop twelve small tables", which is instant.

Only if writes outgrow the biggest machine would the shop shard.

### How sharding chooses a home for each row

The simplest rule is **hash-based**: shard = hash(key) mod number of shards. Using user ID mod 4 as a stand-in for the hash:

| user_id | mod 4 (4 shards) | mod 5 (after adding a shard) |
| --- | --- | --- |
| 17 | shard 1 | shard 2 |
| 42 | shard 2 | shard 2 |
| 100 | shard 0 | shard 0 |
| 7 | shard 3 | shard 2 |

Rows spread evenly, but adding a fifth shard moves most of them: for user IDs 1 to 1,000, **80%** land on a different shard. **Consistent hashing** places keys and servers on a ring so adding a server moves only about 1/N of the keys. **Range-based** sharding (IDs 1 to 1 million on shard A, and so on) keeps neighbours together but sends all new users to the newest shard, a **hot spot**.

A good shard key has many distinct values, spreads load evenly, and matches your most common query so it touches one shard. In a business app serving many companies, `tenant_id` is the classic choice.

### What each step costs you

- **Pooling in transaction mode**: settings made with `SET`, `LISTEN`, and session locks do not survive between transactions, because the next transaction may get a different real connection.
- **Replicas**: reads may be slightly stale; replicas add read capacity, not write capacity, because each one still replays every write. A replica is not a backup: it copies a mistaken `DROP TABLE` too.
- **Partitioning**: the partition key must be part of the primary key, and queries that do not filter on it read every piece.
- **Sharding**: joins and transactions across shards become slow or need special protocols, and moving data between shards later is risky. Tools like **Citus** (PostgreSQL) and **Vitess** (MySQL), or databases that are distributed by design, automate parts of it.

### How you will use this

- When the database is slow, measure first: find the most expensive queries and read their plans before buying hardware.
- See "too many clients" or memory pressure from connections: add a pooler, do not raise `max_connections` to thousands.
- Mostly reads: add a cache or replicas, and route recent writers to the primary.
- Huge, time-ordered tables with slow cleanup: partition by month.
- Writes or data size beyond the largest affordable server: only now consider sharding, and choose the shard key from your real query patterns.

## Core idea

### Know what you are scaling

"The database is slow" can mean four different things, each with a different cure:

| Bottleneck | Symptom | Typical cure |
| --- | --- | --- |
| Bad queries | High CPU, sequential scans, a few queries dominate | Indexes, query rewrites, fix N+1 ([[sql-indexes-queries]], [[database-normalization]]) |
| Too many connections | `too many clients`, memory pressure, latency spikes | Connection pooling |
| Read volume | CPU or I/O saturated by `SELECT` traffic | Caching, read replicas |
| Write volume or data size | Write latency, disk full, vacuum and backups take forever | Bigger hardware, partitioning, sharding |

Always measure first: `pg_stat_statements` shows the most expensive queries, and `EXPLAIN (ANALYZE, BUFFERS)` shows why. A single well-tuned PostgreSQL server on modern hardware handles thousands of transactions per second and terabytes of data; many companies never need more than a primary with replicas.

### Vertical vs horizontal scaling

- **Vertical scaling** (scale up): give the one server more CPU, RAM, faster NVMe disks. It needs no application changes, keeps transactions simple, and is often the best first move. Limits: the largest machine has a ceiling, price rises steeply at the top, resizing may cause downtime, and one server is a **single point of failure**.
- **Horizontal scaling** (scale out): spread load over several servers. Reads scale out easily with replicas; writes are much harder because every write must go to one node that owns that data (or the data must be split).

```mermaid
flowchart LR
  subgraph V["Vertical"]
    S1["Small DB"] --> S2["Bigger DB<br/>more CPU, RAM"]
  end
  subgraph H["Horizontal"]
    P["Primary"] --> R1["Replica 1"]
    P --> R2["Replica 2"]
  end
```

### Connection pooling

In PostgreSQL every client connection is handled by its own **backend process** using several megabytes of memory, so thousands of connections hurt performance and `max_connections` (default 100) is a hard cap. Application frameworks often open a pool per process, and a few dozen app instances multiply quickly. Serverless functions make it worse, with thousands of short-lived invocations each opening a connection.

A **connection pooler** keeps a small set of real server connections and lends them to many clients. **PgBouncer** is the standard lightweight pooler for PostgreSQL; alternatives include Pgpool-II, PgCat, Supavisor, Odyssey, and managed options (RDS Proxy, built-in poolers on Supabase and Neon). PgBouncer has three **pool modes**:

| Mode | Server connection is held for | Efficiency | Restrictions |
| --- | --- | --- | --- |
| **session** | The whole client session | Low | None, fully compatible |
| **transaction** | One transaction | High (typical choice) | No session state across transactions: `SET`, `LISTEN/NOTIFY`, advisory session locks, `WITH HOLD` cursors; prepared statements need PgBouncer 1.21+ with `max_prepared_statements` set |
| **statement** | One statement | Highest | No multi-statement transactions |

```mermaid
flowchart LR
  A1["App 1<br/>20 conns"] --> PB["PgBouncer<br/>pool size 20"]
  A2["App 2<br/>20 conns"] --> PB
  A3["App 3<br/>20 conns"] --> PB
  PB --> DB[("PostgreSQL<br/>20 real conns")]
```

A good rule of thumb for the **pool size** is small: roughly `(CPU cores x 2) + effective disk spindles`, so a 16-core server often performs best with 30 to 50 active connections, not 500. More concurrent queries than cores just add contention. Queue the excess in the pooler.

### Read replicas and replication lag

A **replica** (or **standby**) is a copy of the **primary** that continuously applies its changes. In PostgreSQL, **streaming replication** ships the **WAL** (write-ahead log, the sequential record of every change) to replicas, which replay it and can serve **read-only** queries (a **hot standby**). Reads go to replicas, writes to the primary.

- **Asynchronous replication** (the default): the primary commits without waiting for replicas. Fast, but if the primary dies, recent commits may be lost, and replicas can be behind.
- **Synchronous replication**: the commit waits until at least one standby confirms (`synchronous_commit` and `synchronous_standby_names`). No data loss on failover, higher write latency, and a stalled standby can block writes unless you use quorum settings.

**Replication lag** is the delay between a commit on the primary and its visibility on a replica. It is usually milliseconds but grows under heavy writes, long-running queries on the replica (which may conflict with replay), or network problems. It produces the classic anomaly **read-your-writes violation**: a user updates their profile, the next page load reads from a lagging replica, and shows the old value.

```mermaid
sequenceDiagram
  participant U as User
  participant App
  participant P as Primary
  participant R as Replica
  U->>App: Update display name
  App->>P: UPDATE users SET name = 'Ada'
  P-->>App: committed
  P-->>R: stream WAL (delayed)
  U->>App: Reload profile
  App->>R: SELECT name
  R-->>App: old name (lag)
  Note over App,R: Route this read to the primary instead
```

Ways to cope:

- **Read-your-writes routing**: after a user writes, send that user's reads to the primary for a short window (a few seconds), or until the replica's replay position passes the write's **LSN** (log sequence number).
- Send only **lag-tolerant** reads (reports, search pages, dashboards) to replicas, and keep checkout-style flows on the primary.
- **Monitor lag** with `pg_stat_replication` on the primary (`replay_lag`) or `now() - pg_last_xact_replay_timestamp()` on the replica.
- Replicas also serve **high availability**: if the primary fails, you **promote** a replica. Tools like Patroni, repmgr, or managed services automate **failover**, but plan for the small data-loss window with async replication.
- Replicas scale reads only. Every replica still replays every write, so the write capacity is that of one server.

### Partitioning

**Partitioning** splits one large logical table into smaller physical pieces (**partitions**) inside the same database. PostgreSQL has **declarative partitioning** with three methods:

- **Range**: by value ranges, most commonly time (`created_at` by month). Old data can be dropped instantly by detaching or dropping a partition instead of a slow `DELETE`.
- **List**: by explicit values (`region IN ('eu','us')`).
- **Hash**: by hash of a key modulus N, for even spread.

Benefits: **partition pruning** (the planner skips partitions that cannot match the `WHERE` clause), smaller indexes, faster maintenance (vacuum, reindex, archive), and easy data retention. Costs: the **partition key must be part of the primary key and any unique constraint**; queries without the key scan all partitions; too many partitions (thousands) slow planning. Partitioning does not by itself add capacity beyond one server.

### Sharding

**Sharding** (horizontal partitioning across servers) splits data over independent database nodes called **shards**, each holding a subset of rows. The **shard key** decides where a row lives. Each shard can be a primary with its own replicas. This is how you scale write throughput and data size past one machine.

| Strategy | How it routes | Pros | Cons |
| --- | --- | --- | --- |
| **Range-based** | Key ranges (A-M, N-Z; user_id 1-1M) | Range scans stay on one shard | **Hot spots** (newest range takes all writes) |
| **Hash-based** | `hash(key) mod N` | Even distribution | Changing N reshuffles most keys; range queries hit all shards |
| **Consistent hashing** | Keys and nodes on a ring | Adding a node moves only about 1/N of keys | More complex routing |
| **Directory / lookup** | A table maps key to shard | Flexible, can move tenants individually | Lookup is a bottleneck and single point of failure |
| **Geo-based** | Region of the user | Low latency, data residency | Uneven sizes, cross-region queries |

Choose the shard key carefully: it should have **high cardinality** (many distinct values), spread load evenly, and match your most common query so most requests touch **one** shard. In a multi-tenant SaaS app, `tenant_id` is the classic choice.

What sharding costs you:

- **Cross-shard queries and joins** are slow or impossible; you aggregate in the application.
- **Cross-shard transactions** require two-phase commit or sagas (see [[transactions-isolation]] and [[architecture-styles]]).
- **Resharding** (moving data when you add shards) is operationally risky.
- Globally unique IDs, schema migrations on every shard, and backups all get harder.

Tools that automate this: **Citus** (an open-source PostgreSQL extension), **Vitess** (MySQL, powers YouTube-scale systems), and natively distributed SQL databases such as CockroachDB, YugabyteDB, TiDB and Google Spanner. Many NoSQL stores (Cassandra, MongoDB, DynamoDB) shard by design; see [[nosql]].

### Choosing when to scale

Follow a ladder and stop at the first rung that solves the problem:

1. Fix slow queries, add indexes, remove N+1 queries.
2. Tune memory settings (`shared_buffers`, `work_mem`) and autovacuum.
3. Add a **cache** ([[caching]]) for hot reads.
4. Add **connection pooling**.
5. **Scale up** the instance.
6. Add **read replicas** and route lag-tolerant reads.
7. **Partition** large tables, archive old data.
8. Move heavy analytics to a **warehouse** or a dedicated replica.
9. **Shard** or adopt a distributed SQL database.

Signals that you are near the next rung: sustained CPU above roughly 70 percent at peak, buffer cache hit ratio falling, replication lag growing, disk approaching capacity, vacuum unable to keep up, or the longest maintenance task (backup, migration) no longer fits its window. Load-test before you decide; premature sharding is a common and expensive mistake.

## Example

### 1. Range partitioning by month in PostgreSQL

Requires PostgreSQL 12 or later (examples tested conceptually on 16/17).

```sql
-- parent table: holds no rows itself, only defines the partitioning scheme
CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  user_id    int NOT NULL,
  payload    jsonb,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (id, created_at)          -- the partition key must be part of the primary key
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');   -- upper bound is exclusive
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

INSERT INTO events (user_id, payload, created_at)
VALUES (1, '{"a":1}', '2026-11-15'), (2, '{"b":2}', '2026-12-03');

-- pruning: only events_2026_12 should be scanned
EXPLAIN SELECT * FROM events WHERE created_at >= '2026-12-01' AND created_at < '2026-12-10';
```

Expected plan (abridged):

```text
Seq Scan on events_2026_12 events
  Filter: ((created_at >= '2026-12-01') AND (created_at < '2026-12-10'))
```

Only one partition appears, so November's data is never touched. Retention is then instant:

```sql
ALTER TABLE events DETACH PARTITION events_2026_11;   -- detach, then archive or...
DROP TABLE events_2026_11;                            -- ...drop it; far cheaper than DELETE
```

### 2. PgBouncer in transaction mode

`pgbouncer.ini`:

```ini
[databases]
; clients connect to "shop" on the pooler; it forwards to the real server
shop = host=127.0.0.1 port=5432 dbname=shop

[pgbouncer]
; comments must be on their own lines in this file
listen_addr = 0.0.0.0
; apps connect here instead of 5432
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
; release the server connection after each transaction
pool_mode = transaction
; many app connections accepted...
max_client_conn = 2000
; ...but only 20 real connections per database/user pair
default_pool_size = 20
; PgBouncer 1.21+: lets prepared statements work in transaction mode
max_prepared_statements = 100
```

```bash
pgbouncer -d /etc/pgbouncer/pgbouncer.ini     # start as a daemon
psql -h 127.0.0.1 -p 6432 -U app shop -c "SELECT 1"     # your app only changes the port
psql -h 127.0.0.1 -p 6432 -U pgbouncer pgbouncer -c "SHOW POOLS;"   # admin console: cl_active, cl_waiting, sv_active
```

In `SHOW POOLS` a growing `cl_waiting` column means clients are queued because the pool is saturated: either the pool is too small, or queries are too slow.

### 3. Application-level read/write splitting and monitoring lag

```python
# router.py  (pip install "psycopg[binary]")  Python 3.10+
import time, psycopg

PRIMARY = "host=primary.db dbname=shop"
REPLICA = "host=replica.db dbname=shop"
recent_writers: dict[int, float] = {}          # user_id -> time of last write
STICKY_SECONDS = 5                             # tolerate this much replica lag

def conn_for(user_id: int, write: bool):
    now = time.monotonic()
    if write:
        recent_writers[user_id] = now          # remember this user just wrote
        return psycopg.connect(PRIMARY)
    if now - recent_writers.get(user_id, -1e9) < STICKY_SECONDS:
        return psycopg.connect(PRIMARY)        # read-your-writes: recent writer reads from primary
    return psycopg.connect(REPLICA)            # everyone else reads from the replica

# on the replica: how far behind are we?
with conn_for(0, write=False) as c:
    lag = c.execute("SELECT now() - pg_last_xact_replay_timestamp()").fetchone()[0]
    print("replica lag:", lag)
```

Expected output on a healthy replica: `replica lag: 0:00:00.012345`. Note that on an idle primary this value grows even though nothing is wrong, since no transactions are replayed; use `pg_stat_replication.replay_lag` on the primary for a robust measure. In production you would use a real connection pool per target rather than opening a connection per call.

## Pitfalls

- **Scaling before tuning.** A missing index costs far more than a missing server. Check `pg_stat_statements` and query plans first.
- **Huge `max_connections` instead of a pooler.** Raising it to 2000 wastes memory and slows everything. Pool instead, keeping real connections near a small multiple of CPU cores.
- **Using session state through a transaction-mode pooler.** `SET`, temporary tables, session advisory locks and `LISTEN` silently misbehave because consecutive transactions may use different server connections. Use session mode for those connections or set options per transaction (`SET LOCAL`).
- **Reading your own writes from a replica.** Route recent writers to the primary, or wait for the replica to catch up, and design UX that tolerates short staleness.
- **Treating replicas as a backup.** A replica faithfully replicates `DROP TABLE` too. Keep real backups with point-in-time recovery (WAL archiving, for example pgBackRest or Barman) and test restores.
- **Picking a poor shard key.** A low-cardinality or monotonically increasing key creates hot shards; a key unrelated to your queries forces cross-shard fan-out. Model your access patterns first, and design for resharding from day one.
- **Partitioning too finely.** Thousands of partitions slow planning and memory use. Prefer monthly or weekly ranges over daily unless volumes demand it.

> **Note:** Replication lag and failover are the CAP and consistency trade-offs made concrete: with asynchronous replication you choose availability and speed over guaranteed freshness. Synchronous replication reverses the choice. Decide per feature which one you need.

## Revision questions

<details>
<summary>What is the difference between vertical and horizontal scaling, and which should you try first?</summary>

Vertical scaling adds resources to one machine; horizontal scaling adds more machines. Try vertical first after tuning queries, since it needs no application changes and keeps transactions simple. Horizontal scaling (replicas, partitioning, sharding) is used when you hit hardware limits or need redundancy.

</details>

<details>
<summary>Why is connection pooling important for PostgreSQL, and what are PgBouncer's pool modes?</summary>

Each PostgreSQL connection is a separate process with its own memory, so thousands of connections degrade performance and hit `max_connections`. PgBouncer multiplexes many client connections onto a few server connections. Session mode holds a server connection for the whole client session, transaction mode for one transaction (the common choice), and statement mode for one statement with no multi-statement transactions.

</details>

<details>
<summary>What is replication lag and how does it cause a "read-your-writes" bug? How do you mitigate it?</summary>

With asynchronous replication a replica applies changes slightly after the primary commits them. If a user writes and then immediately reads from a lagging replica, they see old data. Mitigate by routing the user's reads to the primary for a short time after writing, waiting for the replica's LSN to pass the write, restricting replicas to lag-tolerant reads, and monitoring lag.

</details>

<details>
<summary>Partitioning vs sharding: what is the difference?</summary>

Partitioning splits a table into pieces within one database server, improving manageability, pruning and retention but not total capacity. Sharding spreads data across multiple independent servers, increasing write throughput and storage, at the cost of cross-shard queries, transactions and operational complexity.

</details>

<details>
<summary>Compare range-based and hash-based sharding.</summary>

Range-based sharding keeps contiguous keys together, which helps range queries but risks hot spots when new data lands in one range. Hash-based sharding spreads keys evenly but makes range queries hit every shard and, with simple modulo hashing, reshuffles most keys when the shard count changes. Consistent hashing reduces that reshuffling.

</details>

<details>
<summary>Your API is slow and the database CPU is at 90 percent. What do you do before thinking about sharding?</summary>

Find the expensive queries with `pg_stat_statements` and `EXPLAIN ANALYZE`, add or fix indexes, remove N+1 patterns, cache hot reads, add connection pooling, then scale up the instance and add read replicas. Sharding only comes after these steps stop being enough.

</details>

## Related

- [[databases-relational]] for the relational foundations this builds on
- [[sql-indexes-queries]] for fixing queries before adding hardware
- [[database-normalization]] for schema design and the N+1 problem
- [[transactions-isolation]] for what cross-shard and replica reads do to consistency
- [[caching]] for taking read load off the database
- [[nosql]] for stores that shard natively
- [[system-design]] for putting scaling decisions into a whole architecture
