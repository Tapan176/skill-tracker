---
title: "Scaling PostgreSQL"
summary: "How to grow PostgreSQL: vertical scaling, streaming and logical replication, read replicas, table partitioning, connection pooling with PgBouncer, sharding with Citus, and managed options like RDS and Aurora."
parent: postgresql
order: 30
level: advanced
tags: [postgresql, scaling, replication, partitioning]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/high-availability.html
  - https://www.postgresql.org/docs/current/logical-replication.html
  - https://www.postgresql.org/docs/current/ddl-partitioning.html
  - https://www.pgbouncer.org/config.html
  - https://docs.citusdata.com/en/stable/
  - https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html
---

## TL;DR

Scale PostgreSQL in order of cost and complexity: fix queries and indexes, add memory and faster disks (**vertical scaling**), pool connections with PgBouncer, add **read replicas** for read-heavy load, **partition** huge tables, and only then **shard** (Citus or application-level). Replication comes in two kinds: **physical (streaming)**, which copies the whole cluster byte for byte, and **logical**, which copies selected tables as row changes.

## Explained simply

### The problem, before any jargon

A database starts life on one server, and that works until it does not. Pages get slow, reports time out, or the disk fills up. The temptation is to jump to the most dramatic fix (splitting data over many servers), but that fix is the hardest to live with. The sensible approach is a ladder: try the cheap, simple rungs first, and climb only when the current rung is not enough.

First, two words. **Read-heavy** load means most requests only look at data. **Write-heavy** load means many requests change data. The difference matters because reads are easy to spread over copies, while writes are not: every copy must agree on the order of changes.

### The picture to keep in your head

Think of a busy restaurant kitchen. The head chef (the **primary** database) is the only one allowed to change the recipe book.

1. **Better tools.** Fix slow recipes and buy a bigger stove and more counter space. In database terms: tune queries and indexes, then **vertical scaling** (more RAM, CPU and faster disks on the same server).
2. **A host at the door.** The host lets only as many diners in as there are tables. This is **connection pooling** with PgBouncer: PostgreSQL gives each connection its own heavyweight process, so thousands of connections waste memory. A pooler lets many app connections share a few real ones.
3. **Photocopies of the menu.** A second counter answers "what is on the menu?" questions from a copy of the recipe book. These are **read replicas** (also called standbys): servers that follow the primary and answer read-only queries. The copy can be slightly behind (**replication lag**), so a diner who just ordered may not see their order yet.
4. **Split the pantry by shelf and month.** One huge shelf becomes many small labelled ones. This is **partitioning**: one logical table stored as several smaller physical tables.
5. **Several kitchens.** Each kitchen serves certain customers. This is **sharding**: data spread over several primaries, for example by customer. It is the last rung, with permanent extra complexity.

Where the picture breaks: a replica is not a backup. If someone deletes a table, the copy follows along and deletes it too.

### Step by step: one write travelling to a replica

Replication in PostgreSQL is built on the **WAL** (write-ahead log), a sequential file where every change is recorded before data files are touched.

1. A client sends `INSERT` to the primary.
2. The primary appends the change to its WAL and flushes it to disk. This is what makes the commit durable.
3. The primary tells the client "committed". In the default **asynchronous** mode it does not wait for replicas.
4. In the background, the standby streams the WAL records and replays them, so its data matches.
5. A read sent to the standby in the next few milliseconds may not show the new row yet. That gap is the lag.
6. With **synchronous** replication the primary would wait in step 3 for the standby to confirm. You then lose no committed data in a failover, but every write gets slower and depends on the standby being up.

Practical fix for "I saved but cannot see it": for a short time after a user writes, send their reads to the primary.

### Two kinds of replication

- **Physical (streaming)** copies the WAL bytes, so the standby is a read-only, byte-identical copy of the whole cluster. Use it for high availability and read replicas.
- **Logical** decodes the WAL into row changes for chosen tables, using a **publication** on the source and a **subscription** on the target. It can cross major versions, so it is the tool for zero-downtime upgrades and data feeds. It does not copy schema changes (DDL).

PostgreSQL does not promote a new primary by itself. Tools such as Patroni do this, and need **fencing** so the old primary cannot keep accepting writes (otherwise you get **split brain**: two primaries with different data).

### Partitioning and pooling in plain words

**Partitioning** splits a table by a key. By range (for example one table per month) lets the planner skip months that cannot match, which is called **partition pruning**, and lets you delete old data by dropping a whole partition instead of running a huge `DELETE`. Rules: the partition key must be part of any primary key, and queries that do not mention the key must look in every partition. Partitioning does not add servers.

PgBouncer in **transaction mode** lends a real connection only for one transaction. With `max_client_conn = 2000` and `default_pool_size = 20`, about 2,000 app connections share about 20 real backends. The catch: anything tied to a session (`SET`, advisory locks, temp tables, `LISTEN`) may land on a different backend next time.

### How to spot it

- Slow queries on a big table: fix indexes and queries before anything else.
- Errors about too many connections: add a pooler, do not just raise the limit.
- CPU high from dashboards and reports: add a read replica and route lag-tolerant reads there.
- A table with years of history where you mostly query recent rows: range partitioning.
- One primary cannot keep up with writes even after all this: that is when you consider sharding (Citus, or routing in your app), and the choice of shard key becomes the key decision.
- Disk filling up on the primary: check for an abandoned replication slot.

## Core idea

General scaling concepts (replication, sharding, CAP) are in [[backend/database-scaling]] and [[backend/distributed-systems-cap]]. This page is the PostgreSQL toolbox. Versions: PostgreSQL 16 to 18 (current major as of December 2026 is 18, released September 2025).

### The scaling ladder

```mermaid
flowchart TD
  A["1. Tune queries, indexes, config"] --> B["2. Vertical: more RAM, CPU, NVMe"]
  B --> C["3. Pool connections: PgBouncer"]
  C --> D["4. Read replicas for read load"]
  D --> E["5. Partition big tables"]
  E --> F["6. Shard: Citus or app-level"]
```

Most systems live happily on steps 1 to 4. A single modern server with hundreds of GB of RAM and NVMe handles very large workloads; write throughput on one primary is the usual ceiling.

### Replication

**Replication** keeps copies of data on other servers. The **primary** accepts writes; **standbys** (or replicas) follow. All Postgres replication is based on the **WAL** (write-ahead log, see [[postgres-internals]]).

#### Physical (streaming) replication

A standby connects to the primary and streams WAL records, replaying them to stay a byte-identical copy of the whole cluster. Properties:

- **Hot standby** (`hot_standby = on`, default) lets the standby serve read-only queries.
- **Asynchronous** (default): primary commits without waiting; standby may lag, so a failover can lose the most recent commits.
- **Synchronous** (`synchronous_standby_names`, `synchronous_commit = on` or `remote_apply`): commit waits for the standby; zero data loss on failover at the cost of write latency. Quorum syntax `ANY 1 (s1, s2)` tolerates one standby being down.
- **Replication slots** make the primary retain WAL until a standby has consumed it. Great for safety, but an abandoned slot fills the primary's disk. Monitor `pg_replication_slots` and `max_slot_wal_keep_size`.
- **Cascading replication**: standbys can feed other standbys.
- **Read-your-writes** is not guaranteed on replicas because of lag. Route a user's reads to the primary shortly after they write, or use `remote_apply`.
- **Query conflicts**: a long query on a standby can conflict with WAL replay (vacuum removing rows it needs). Settings such as `hot_standby_feedback` and `max_standby_streaming_delay` trade primary bloat against cancelled queries.

#### Logical replication

**Logical replication** decodes WAL into row-level changes (INSERT/UPDATE/DELETE) and publishes them. A **publication** on the source lists tables; a **subscription** on the target pulls them.

- Works across major versions and different OS, so it enables **zero-downtime major upgrades** and migrations (PG 17 added `pg_createsubscriber` to convert a physical standby into a logical subscriber, and logical slots that survive failover).
- Can replicate a subset of tables, rows (row filters, PG 15) and columns (column lists, PG 15).
- Target tables are writable; schema (DDL) is not replicated, tables need a replica identity (primary key by default), and sequence values are not replicated by default. PG 18 can replicate generated columns.
- Use cases: selective data feeds, CDC pipelines (Debezium reads a logical slot, see [[backend/ddd-cqrs-event-sourcing]]), multi-region active/active with conflict handling in extensions.

| | Physical streaming | Logical |
| --- | --- | --- |
| Unit | Whole cluster, WAL bytes | Table row changes |
| Target | Same major version, same architecture | Different versions allowed |
| Standby writable | No (read-only) | Yes |
| Selective | No | Yes (tables, rows, columns) |
| DDL replicated | Yes (implicitly) | No |
| Typical use | HA, failover, read replicas | Upgrades, CDC, data distribution |

#### Failover and HA

Postgres does not elect a new primary by itself. Tools: **Patroni** (uses etcd/Consul for leader election, the de facto standard), **repmgr**, **pg_auto_failover**, Kubernetes operators (CloudNativePG, Crunchy). Managed services handle this for you. Always use a fencing mechanism so the old primary cannot accept writes (avoid **split brain**). Backups with **PITR** (point-in-time recovery) via pgBackRest or Barman are separate from replicas; a replica replicates your `DROP TABLE` too.

### Read replicas in practice

Send read-only, lag-tolerant traffic (reports, search pages, dashboards) to replicas. In the application keep two connection pools (writer, reader) or use a proxy such as pgpool-II or PgBouncer-fronted endpoints. Remember replicas do not scale writes; they scale reads and give HA.

### Partitioning

**Declarative partitioning** (PG 10+) splits one logical table into physical child tables by key. Types:

| Type | Rule | Example | Use |
| --- | --- | --- | --- |
| **Range** | Key falls in a range | `created_at` by month | Time series, retention |
| **List** | Key equals listed values | `region IN ('eu','us')` | Tenants, regions |
| **Hash** | `hash(key) mod N` | `user_id` modulus 8 | Even spread without natural key |

Benefits: **partition pruning** (the planner skips partitions that cannot match), fast retention (`DROP TABLE` or `DETACH PARTITION` an old month instead of a huge DELETE), smaller indexes that fit in memory, per-partition VACUUM. Costs: the partition key must be part of any primary key or unique constraint; too many partitions (thousands) slow planning; queries without the key scan all partitions. Partitioning does not by itself spread data over servers. Tools like `pg_partman` automate creating future partitions; PG 18 and earlier still require you to create them.

### Connection pooling

Postgres uses one OS process per connection, so thousands of connections waste memory and degrade throughput (see [[connection-pooling]]). **PgBouncer** is a lightweight pooler between app and database. Modes:

- **Session pooling**: a server connection is held for the client's whole session. Safest, least multiplexing.
- **Transaction pooling**: a server connection is lent only for one transaction. Highest reuse, the common choice, but session state (SET, advisory locks, `LISTEN`, temporary tables) breaks; prepared statements work only with PgBouncer 1.21+ `max_prepared_statements` support.
- **Statement pooling**: per statement; disallows multi-statement transactions. Rare.

Alternatives: pgpool-II (also load balances and parses queries), Odyssey, PgCat, Supavisor, RDS Proxy. Pool size should be small (roughly cores times 2 to 4 for the DB), not equal to the number of app threads.

### Sharding and Citus

When one primary's writes or dataset are too big, split data across servers. **Citus** is an open-source extension (owned by Microsoft, also offered as Azure Cosmos DB for PostgreSQL) that turns Postgres into a distributed database:

- A **coordinator** node plans queries; **worker** nodes store shards.
- **Distributed tables** are hashed by a **distribution column** (for example `tenant_id`); **reference tables** are copied to every node for joins; local tables stay on the coordinator.
- Queries filtering on the distribution column go to one shard; joins on co-located tables are pushed down. Cross-shard transactions and joins are costlier.
- Fits **multi-tenant SaaS** (shard by tenant) and real-time analytics best.

Other routes: application-level sharding (own routing layer, simple but you carry the complexity), **Vitess-style** is MySQL's domain, and Postgres-compatible distributed SQL like CockroachDB or YugabyteDB (see [[newsql-distributed-sql]]). Mind the **shard key** choice: it determines hotspots and which queries are cheap.

### Managed options

| Service | What it is | Scaling features | Notes |
| --- | --- | --- | --- |
| **Amazon RDS for PostgreSQL** | Managed standard Postgres on EBS | Multi-AZ standby (synchronous, not readable in classic Multi-AZ), up to 15 read replicas, storage autoscaling | Closest to vanilla |
| **Amazon Aurora PostgreSQL** | Postgres-compatible engine with distributed storage (6 copies across 3 AZs) | Replicas share storage so lag is typically milliseconds, fast failover, up to 128 TiB volume, Aurora Serverless v2, Global Database | Not stock Postgres; some extensions differ |
| **Google Cloud SQL / AlloyDB** | Managed Postgres / Postgres-compatible with columnar engine | Read pools, HA | AlloyDB targets HTAP |
| **Azure Database for PostgreSQL Flexible Server** | Managed Postgres | Zone-redundant HA, read replicas | Citus via separate offering |
| **Supabase, Neon, Crunchy Bridge** | Postgres platforms | Neon separates storage and compute with branching and scale-to-zero | Check each service's current limits |

Cloud limits and pricing change; verify against provider docs before deciding.

## Example

### 1. Streaming replica and monitoring lag

```bash
# On the primary: create a replication role (password from env) and allow it in pg_hba.conf
psql -c "CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD '$REPL_PASSWORD'"

# On the standby host: clone the primary and write standby config automatically
pg_basebackup -h primary.internal -U replicator -D /var/lib/postgresql/18/main \
  -R -X stream -C -S standby1   # -R writes primary_conninfo, -C -S creates a slot

# On the primary: check streaming status and lag
psql -c "SELECT client_addr, state, sync_state,
                pg_wal_lsn_diff(sent_lsn, replay_lsn) AS replay_lag_bytes
         FROM pg_stat_replication;"
# client_addr | state     | sync_state | replay_lag_bytes
# 10.0.0.12   | streaming | async      | 0
```

### 2. Range partitioning with retention

```sql
CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id  int         NOT NULL,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)          -- partition key must be in the PK
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
CREATE TABLE events_2027_01 PARTITION OF events
  FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');

EXPLAIN SELECT * FROM events WHERE created_at >= '2026-12-10' AND created_at < '2026-12-11';
-- Scans only events_2026_12 (partition pruning)

-- Retention: instant compared with DELETE
ALTER TABLE events DETACH PARTITION events_2026_12 CONCURRENTLY;
DROP TABLE events_2026_12;
```

### 3. PgBouncer transaction pooling

```ini
; pgbouncer.ini (fragment)
[databases]
appdb = host=db.internal port=5432 dbname=appdb

[pgbouncer]
listen_port = 6432
pool_mode = transaction        ; lend server connection per transaction
default_pool_size = 20         ; server connections per db/user pair
max_client_conn = 2000         ; clients allowed to connect
max_prepared_statements = 100  ; PgBouncer 1.21+ protocol-level prepared statements
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
```

2000 application connections share about 20 real Postgres backends.

## Pitfalls

- Reaching for sharding too early. Query tuning, indexes, pooling, and a replica usually buy years of growth; sharding adds permanent complexity.
- Assuming replicas are consistent. Asynchronous replicas lag; reading right after a write can return stale data.
- Forgetting replication slots. A dead consumer's slot makes the primary retain WAL until the disk is full.
- Using session features (advisory locks, `SET`, temp tables, `LISTEN/NOTIFY`) through a transaction-mode pooler.
- Partitioning without queries that include the partition key, or creating thousands of tiny partitions, which makes planning slow.
- Treating replication as a backup. Mistakes and deletions replicate instantly; keep PITR backups and test restores.
- Failover without fencing, causing two primaries (split brain) and divergent data.
- Choosing a poor shard key (hot tenant, monotonically increasing key) so one shard takes all the load.

> **Note:** Logical replication does not copy schema changes. Apply DDL on subscribers first (for additive changes), then on the publisher, and watch for replication errors.

## Revision questions

<details>
<summary>Explain physical versus logical replication in PostgreSQL and when to use each.</summary>

Physical streaming replication ships WAL bytes so the standby is an exact read-only copy of the whole cluster, used for HA and read replicas. Logical replication decodes WAL into row changes for chosen tables via publications and subscriptions, works across major versions and allows a writable target, used for upgrades, CDC and selective distribution.

</details>

<details>
<summary>What happens on commit with synchronous versus asynchronous replication?</summary>

Asynchronous: the primary acknowledges the commit after flushing its own WAL, so a failover may lose recent transactions. Synchronous: the primary also waits until the configured standby(s) confirm (flush or apply, depending on `synchronous_commit`), giving no data loss at the price of extra write latency and availability coupling to the standby.

</details>

<details>
<summary>Why does Postgres need a connection pooler, and what breaks in transaction pooling mode?</summary>

Each connection is a heavyweight process, so thousands of connections hurt memory and scheduling. A pooler multiplexes many clients onto few server connections. In transaction mode a server connection changes between transactions, so session state (SET, advisory locks, temp tables, LISTEN, and traditionally prepared statements) is unreliable.

</details>

<details>
<summary>What does partitioning give you, and what does it not give you?</summary>

It gives partition pruning, cheap retention by dropping partitions, smaller per-partition indexes and maintenance. It does not add servers or scale writes beyond one node; the partition key must be in unique constraints, and queries lacking the key scan every partition.

</details>

<details>
<summary>How would you scale a multi-tenant SaaS Postgres database from 1 GB to 10 TB?</summary>

Tune and index first, add pooling, then read replicas, then partition large tables (by time or tenant). When one primary cannot handle the writes or size, shard by tenant_id with Citus or app-level routing so tenant queries hit one shard, keep reference data replicated, and handle large tenants separately.

</details>

<details>
<summary>Why is a read replica not a backup?</summary>

It replays every change, including accidental deletes and corruption. Backups need base backups plus archived WAL for point-in-time recovery, stored separately and restore-tested.

</details>

## Related

- [[postgresql]] for the PostgreSQL overview
- [[postgres-internals]] for WAL, MVCC and VACUUM which replication builds on
- [[postgres-indexes-and-json]] for the indexing side of performance
- [[backend/database-scaling]] for general replication and sharding theory
- [[connection-pooling]] for pooling across databases
- [[newsql-distributed-sql]] for distributed Postgres-compatible databases
- [[zero-downtime-migrations]] for upgrades using logical replication
- [[backend/distributed-systems-cap]] for consistency trade-offs of replicas
