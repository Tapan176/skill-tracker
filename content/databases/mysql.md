---
title: "MySQL and InnoDB"
summary: "How MySQL works with InnoDB: the clustered index, redo and undo logs, MVCC, REPEATABLE READ with gap and next-key locks, binlog and GTID replication, storage engines, and key differences from PostgreSQL."
parent: null
order: 30
level: intermediate
tags: [mysql, innodb, locking, replication]
updated: 2026-12-09
sources:
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-storage-engine.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html
  - https://dev.mysql.com/doc/refman/8.4/en/replication.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-multi-versioning.html
  - https://dev.mysql.com/doc/refman/8.4/en/group-replication.html
---

## TL;DR

**MySQL** is a widely deployed open-source relational database whose default storage engine, **InnoDB**, stores each table as a **clustered index** on the primary key, uses **redo log** for durability and **undo log** for rollback and MVCC, and defaults to **REPEATABLE READ** isolation with **next-key locks** to prevent phantoms. Replication ships the **binary log** (binlog) to replicas, tracked by **GTIDs**. Compared with PostgreSQL, MySQL is simpler to operate for OLTP but has fewer data types, features and index types.

## Explained simply

### The problem, before any jargon

A shop's database has to do several things at once, all the time. It must find an order instantly among millions. It must let hundreds of customers read and write simultaneously without seeing each other's half-finished changes. It must never lose a confirmed order, even if the power fails one millisecond after "payment accepted". And it must keep copies on other machines so one broken server does not take the shop down.

**MySQL** is one of the most widely used databases that does this. Under the hood, the part that actually stores your data is a pluggable **storage engine**, and the default (and the one you should use) is **InnoDB**. Most of what makes MySQL behave the way it does, fast lookups by id, its locking surprises, its crash safety, comes from how InnoDB is built.

### The picture to keep in your head

A big printed phone book.

- The entries are sorted by one key, the **primary key** (say the order id), and each entry has the full details printed right there. That book is InnoDB's **clustered index**: the table itself is a sorted tree (a B+tree) of complete rows, stored in 16 KB **pages**. Finding order 42 by id is one walk down the tree.
- A separate card catalogue sorted by customer is a **secondary index**. Each card holds the customer id plus the primary key of the order, not the order details. So finding orders by customer means: look in the catalogue, get the primary keys, then flip to the book for each one. If the catalogue card already holds every column you asked for, you skip the flip; that is a **covering index**.
- The pages you are currently using sit on your desk instead of on the shelf: the **buffer pool**, the RAM cache of pages (often 50 to 75 percent of a dedicated server's memory).
- Before changing anything, you write the change in a notebook, quickly, one line after another. After a power cut you replay the notebook. That is the **redo log**.
- Before overwriting an entry, you keep the old version in a drawer. Someone who started reading earlier can still see the book as it was, and you can put things back if you change your mind. That is the **undo log**, and letting readers see older versions instead of waiting is **MVCC** (multi-version concurrency control).
- The shop also keeps a list of every committed change to post to its branch offices: the **binary log** (**binlog**), which **replicas** (copies on other servers) read and replay.

### Step by step: one UPDATE from start to commit

`UPDATE orders SET total = 50 WHERE id = 42;` where the row currently has total 45.

1. InnoDB walks the clustered index to the page holding id 42. If the page is not in the buffer pool, it is read from disk first.
2. It takes an exclusive lock on that row's index record so no other transaction can change it at the same time.
3. It writes the old version (total 45) to the undo log, and the row now points to that undo record.
4. It changes the row in the buffer pool page to total 50. The page is now **dirty** (newer in memory than on disk).
5. It appends "page X, row 42, total = 50" to the redo log.
6. On `COMMIT`, the redo log and the binlog are flushed to disk (with the safe defaults, `innodb_flush_log_at_trx_commit=1` and `sync_binlog=1`). Only then does the client hear "OK".
7. Later, in the background, the dirty page is written to the data file. If the server crashes before that, step 5's redo entry rebuilds it on restart.

Meanwhile, another transaction that began reading before step 4 still sees total 45, by following the row's pointer into the undo log. Nobody waited.

### Step by step: the lock that surprises people

Table `t` has primary key values 10, 20 and 30. MySQL's default isolation level is **REPEATABLE READ**: within a transaction, re-running the same query gives the same answer.

1. Session A: `SELECT * FROM t WHERE id BETWEEN 15 AND 25 FOR UPDATE;` It returns row 20.
2. To make sure a re-run of that query still returns only row 20, InnoDB must stop anyone inserting 18 or 22. So it locks row 20 **and** the gaps on each side of it. A lock on the space between index entries is a **gap lock**; a row lock plus the gap before it is a **next-key lock**.
3. Session B: `INSERT INTO t (id) VALUES (18);` blocks, because 18 falls in the locked gap between 10 and 20.
4. B waits until A commits, or fails with a lock-wait timeout.

Under READ COMMITTED (the default in PostgreSQL), there would be no gap lock and B's insert would succeed. Gap locks are why busy MySQL systems sometimes see unexpected waits and **deadlocks** (two transactions each waiting on a lock the other holds). InnoDB detects a deadlock, rolls one transaction back with error 1213, and your code should retry.

One more rule: locks attach to **index records**. An `UPDATE` whose `WHERE` column has no index scans and locks every row it passes, which is effectively the whole table.

### Why the primary key choice matters so much

Every secondary index card stores the primary key. A compact `BIGINT` id keeps those cards small. A 36-character random UUID string makes every secondary index bigger, and because random values land all over the sorted book, inserts keep splitting pages. Prefer auto-increment or time-ordered ids (such as UUIDv7).

### Replication in plain words

After commit, the change is in the binlog. Each replica copies binlog events into its own **relay log** and applies them. By default this is **asynchronous**: the primary does not wait, so a replica can be a few seconds behind, and a failover can lose the last few transactions. Each transaction gets a **GTID** (global transaction id), so a replica can say "I have applied everything up to here" instead of tracking file names and byte offsets. **Group Replication** adds majority agreement and automatic failover.

As of December 2026, MySQL 8.4 is the long-term-support line and 8.0 reached end of life in April 2026.

### When you will meet this

- `EXPLAIN` showing "Using index" means a covering index saved the extra lookup.
- Inserts blocking or deadlocking under load: check gap locks and missing indexes on `UPDATE` and `DELETE` conditions.
- A slowly growing "history list length": a long-running transaction is stopping old undo versions from being cleaned up.
- "I saved it but the page shows the old value": a read went to a lagging replica.
- `ALTER TABLE` silently commits your open transaction; MySQL DDL is not transactional, unlike PostgreSQL.
- Use `utf8mb4`, not the old 3-byte `utf8`, or emoji and some scripts break.

## Core idea

Versions: MySQL 8.4 LTS (April 2024) is the long-term-support line; 8.0 reached end of life in April 2026; 9.x are "innovation" releases. MariaDB is a separate fork with diverging features. Most facts below apply to 8.0 to 9.x.

### Architecture: server layer and storage engines

MySQL has two layers. The **server layer** handles connections, parsing, the optimizer and the binary log. The **storage engine layer** is pluggable and stores the data.

| Engine | Transactions | Locking | Notes |
| --- | --- | --- | --- |
| **InnoDB** | Yes (ACID), foreign keys | Row-level | Default since 5.5; use this |
| **MyISAM** | No | Table-level | Legacy, no crash safety; removed from system tables in 8.0 |
| **MEMORY** | No | Table-level | RAM tables, lost on restart |
| **ARCHIVE** | No | Row insert only | Compressed append-only storage |
| **CSV** | No | Table-level | Plain CSV files |
| **NDB (Cluster)** | Yes | Row-level | Distributed in-memory cluster |

Because the **binlog** lives in the server layer, replication works for any engine; the **redo/undo logs** are InnoDB-specific.

### InnoDB storage: the clustered index

In InnoDB every table is a **clustered index**: a B+tree whose leaf pages contain the full rows, ordered by the **primary key**. If you declare no primary key, InnoDB uses the first non-null unique index, or creates a hidden 6-byte row ID. Consequences:

- Primary key lookups are a single tree descent: fast.
- **Secondary indexes** store the indexed columns plus the primary key value, not a physical pointer. A secondary lookup is therefore two descents: find the PK in the secondary index, then look up the row in the clustered index (a "bookmark lookup"). A **covering index** that contains all needed columns avoids the second step.
- A **large primary key bloats every secondary index**. Prefer compact keys (`BIGINT`, not a long string). Random UUID primary keys (v4) cause page splits and cache misses; use ordered IDs (auto-increment, UUIDv7 or MySQL's `UUID_TO_BIN(uuid, 1)` swap flag).
- Range scans on the PK are sequential I/O.

Data lives in 16 KB **pages** managed by the **buffer pool** (in memory; typically 50 to 75 percent of RAM on a dedicated server via `innodb_buffer_pool_size`). Modified pages are "dirty" and written back lazily.

### Durability: redo log, undo log, doublewrite

- **Redo log** (write-ahead): changes are first logged sequentially so a crash can replay them. Since 8.0.30 sized by `innodb_redo_log_capacity`. `innodb_flush_log_at_trx_commit=1` (default) fsyncs at every commit for full durability; `2` flushes to the OS only (lose up to ~1 s on OS crash); `0` risks more.
- **Undo log**: stores previous versions of rows. Used to roll back a transaction and to build old row versions for consistent reads (MVCC). Long transactions keep undo from being purged, growing the **history list length**.
- **Doublewrite buffer**: protects against torn 16 KB page writes (a crash mid-write) by writing pages to a safe area first.
- **Change buffer**: caches changes to non-unique secondary index pages not in memory, merging later.

```mermaid
flowchart LR
  T["Transaction"] --> BP["Buffer pool (dirty page)"]
  T --> RL["Redo log (sequential)"]
  T --> UL["Undo log (old versions)"]
  T --> BL["Binlog (server layer)"]
  BP -->|"checkpoint, doublewrite"| DF["Data files"]
```

Commit uses a two-phase protocol between redo log and binlog so both agree after a crash (`sync_binlog=1` plus `innodb_flush_log_at_trx_commit=1` is the safe setting).

### MVCC and consistent reads

Each row carries a hidden transaction ID and a roll pointer to its undo record. A plain `SELECT` uses a **read view** (snapshot) and follows the undo chain to the version visible to it, taking no locks. This is **MVCC** (multi-version concurrency control). Contrast with PostgreSQL, which stores old versions in the table itself and cleans them with VACUUM (see [[postgres-internals]]); InnoDB keeps old versions in undo and purges them in the background.

### Isolation levels and locking

For a general overview of isolation levels and anomalies see [[backend/transactions-isolation]] and [[dbms/isolation-anomalies]].

| Level | Snapshot taken | Notes in InnoDB |
| --- | --- | --- |
| READ UNCOMMITTED | None | Dirty reads possible; rarely used |
| READ COMMITTED | Per statement | Only record locks; no gap locks (except FK/duplicate checks) |
| **REPEATABLE READ** (default) | At first read in the transaction | Consistent snapshot; next-key locks for locking reads |
| SERIALIZABLE | As RR | Plain SELECT becomes `SELECT ... FOR SHARE` implicitly |

PostgreSQL defaults to READ COMMITTED; MySQL defaults to REPEATABLE READ.

InnoDB lock types:

- **Record lock**: locks one index record.
- **Gap lock**: locks the gap between index records (prevents inserts into it). Inhibits phantoms.
- **Next-key lock**: record lock plus gap lock before it. The default for locking reads (`SELECT ... FOR UPDATE`, `UPDATE`, `DELETE`) under REPEATABLE READ with a range or non-unique condition.
- **Insert intention lock**: a gap lock type signalling intent to insert; multiple inserts into the same gap at different positions do not block each other.
- **Shared (S) and exclusive (X)** locks, plus **intention locks** (IS, IX) at table level. `FOR UPDATE SKIP LOCKED` and `NOWAIT` (8.0+) support work queues.
- Locks are on **index records**: an UPDATE with no usable index locks every row it scans (effectively the whole table).

Deadlocks are detected automatically and one transaction is rolled back (error 1213). Inspect with `SHOW ENGINE INNODB STATUS`; design for retry.

### Indexes in MySQL

B+tree (default), **hash** (MEMORY engine and InnoDB's internal adaptive hash index), **FULLTEXT** (inverted index), **SPATIAL** (R-tree), and **descending**, **functional** (8.0.13+) and **invisible** indexes (8.0) for safe testing before dropping. There is no GIN/GiST/BRIN or partial index. `JSON` columns support **multi-valued indexes** (8.0.17+) and generated-column indexes. See [[backend/sql-indexes-queries]] for general indexing.

### Replication

MySQL replication is asynchronous by default and based on the **binary log**.

1. The source writes committed changes to the **binlog**.
2. A replica's **I/O thread** copies events to its **relay log**.
3. The replica's **SQL thread** (parallel workers) applies them.

```mermaid
sequenceDiagram
  participant S as Source
  participant IO as Replica IO thread
  participant R as Relay log
  participant SQL as Replica SQL threads
  S->>S: Commit and write binlog
  IO->>S: Request events from position or GTID
  S-->>IO: Binlog events
  IO->>R: Append to relay log
  SQL->>R: Read and apply
```

**Binlog formats**: `STATEMENT` (logs SQL; non-deterministic functions are unsafe), `ROW` (logs changed rows; default and safest, required for CDC tools like Debezium), `MIXED`.

**GTID** (global transaction identifier, `source_uuid:sequence`) gives every transaction a cluster-wide ID. A replica says "I have applied these GTIDs" (`SOURCE_AUTO_POSITION=1`), so you do not track file and offset by hand and failover/re-pointing is easy.

Variants:

- **Asynchronous**: default; source does not wait. May lose transactions on failover.
- **Semi-synchronous**: source waits until at least one replica has received (not applied) the event.
- **Group Replication**: Paxos-based, multi-primary or single-primary, with automatic failover; basis of **InnoDB Cluster** (with MySQL Shell and MySQL Router) and **InnoDB ClusterSet** (cross-region).
- **NDB Cluster** for synchronous sharded in-memory.
- Beyond MySQL core: **Vitess** (YouTube's sharding layer, PlanetScale), **ProxySQL** (query routing), **Percona XtraDB Cluster / Galera** for multi-primary.

Replicas also lag and are not backups; use `mysqldump`, `mysqlpump`, Percona XtraBackup, or MySQL Enterprise Backup, plus binlog for point-in-time recovery.

### MySQL versus PostgreSQL

| Topic | MySQL (InnoDB) | PostgreSQL |
| --- | --- | --- |
| Table storage | Clustered by primary key | Unordered heap; indexes point to TIDs |
| Old row versions | Undo log, purged | In heap, cleaned by VACUUM |
| Default isolation | REPEATABLE READ | READ COMMITTED |
| Phantom protection | Gap and next-key locks | Snapshot isolation; SERIALIZABLE via SSI |
| Index types | B+tree, full-text, spatial | B-tree, hash, GIN, GiST, SP-GiST, BRIN |
| Partial, expression indexes | Functional only | Both |
| Concurrency model | Threads in one process | Process per connection |
| Replication | Binlog logical (row) | WAL physical, plus logical |
| DDL in transactions | No (implicit commit) | Yes, transactional DDL |
| Advanced SQL | CTE, window functions (8.0+), limited | Richer types, extensions, `RETURNING` |
| `ON CONFLICT` | `INSERT ... ON DUPLICATE KEY UPDATE` | `INSERT ... ON CONFLICT` |

Neither is universally better. Postgres wins on features, extensions and correctness defaults; MySQL on simple operational model, ecosystem (Vitess, WordPress, many SaaS), and primary-key-clustered read performance.

## Example

### 1. Clustered index effect

```sql
CREATE TABLE orders (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,   -- clustered, compact
  customer_id BIGINT UNSIGNED NOT NULL,
  total       DECIMAL(10,2) NOT NULL,
  created_at  DATETIME NOT NULL,
  KEY idx_customer (customer_id, created_at)   -- secondary: also stores id
) ENGINE=InnoDB;

EXPLAIN SELECT id, created_at FROM orders WHERE customer_id = 7;
-- type=ref, key=idx_customer, Extra: "Using index"  (covering: id is in every secondary index)

EXPLAIN SELECT total FROM orders WHERE customer_id = 7;
-- type=ref, key=idx_customer, Extra empty: extra clustered-index lookup for total
```

### 2. Gap locks under REPEATABLE READ

```sql
-- Table t(id PK) contains ids 10, 20, 30
-- Session A
START TRANSACTION;
SELECT * FROM t WHERE id BETWEEN 15 AND 25 FOR UPDATE;   -- locks record 20 and gaps around it

-- Session B
INSERT INTO t (id) VALUES (18);
-- Blocks (ERROR 1205 lock wait timeout if A never commits): gap (10,20) is locked.
-- Under READ COMMITTED the same insert would succeed (no gap locks).
```

### 3. GTID replication setup (MySQL 8.4 syntax)

```sql
-- On the replica (credentials from env, not hard-coded)
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST = 'db-primary.internal',
  SOURCE_USER = 'repl',
  SOURCE_PASSWORD = '<from secret store>',
  SOURCE_AUTO_POSITION = 1,        -- GTID-based, no file/offset
  SOURCE_SSL = 1;
START REPLICA;
SHOW REPLICA STATUS\G
-- Replica_IO_Running: Yes
-- Replica_SQL_Running: Yes
-- Seconds_Behind_Source: 0
```

Before 8.0.22 the commands were `CHANGE MASTER TO`, `START SLAVE`; 8.4 removed the old names.

## Pitfalls

- Choosing a wide or random primary key (UUIDv4 strings), inflating every secondary index and fragmenting pages.
- Long-running transactions: undo purge stalls, history list grows, and REPEATABLE READ snapshots hold old versions. Keep transactions short.
- Locking reads on non-indexed columns lock the whole scan range; ensure indexes support `UPDATE`/`DELETE` predicates.
- Surprised by gap-lock deadlocks under REPEATABLE READ; consider READ COMMITTED for high-concurrency OLTP (with ROW binlog) and always retry on error 1213.
- Relying on DDL being transactional: `ALTER TABLE` implicitly commits. Use online DDL (`ALGORITHM=INPLACE/INSTANT`) or tools like gh-ost and pt-online-schema-change (see [[zero-downtime-migrations]]).
- Old charset `utf8` is only 3 bytes; use `utf8mb4`.
- Trusting asynchronous replicas for read-after-write consistency or as backups.
- Running with `sql_mode` loosened so invalid data silently truncates; keep `STRICT_TRANS_TABLES` (default since 5.7).

> **Note:** In 8.4 the `mysql_native_password` authentication plugin is disabled by default and `caching_sha2_password` is the default; older drivers may need updating.

## Revision questions

<details>
<summary>What is a clustered index and how does it change secondary index lookups in InnoDB?</summary>

InnoDB stores rows in the leaf pages of a B+tree ordered by primary key. Secondary indexes store the primary key as the row pointer, so a lookup traverses the secondary index and then the clustered index, unless the secondary index covers the query. A long primary key enlarges every secondary index.

</details>

<details>
<summary>What do the redo log and undo log each do?</summary>

Redo is a sequential write-ahead log used for crash recovery, replaying committed changes not yet flushed to data pages. Undo stores prior row versions, used for rollback and to give consistent snapshot reads (MVCC), and is purged when no read view needs it.

</details>

<details>
<summary>Explain gap locks and next-key locks and why they exist.</summary>

A gap lock covers the space between index records, blocking inserts there; a next-key lock is a record lock plus the gap before it. Under REPEATABLE READ, locking reads use next-key locks so a repeated range query cannot see new "phantom" rows. They can cause blocking and deadlocks; READ COMMITTED avoids most of them.

</details>

<details>
<summary>How does MySQL replication work, and what does GTID add?</summary>

The source logs changes to the binlog; the replica's I/O thread copies them into a relay log and SQL threads apply them. GTIDs label each transaction globally so replicas auto-position themselves and failover or re-pointing does not require file and offset bookkeeping.

</details>

<details>
<summary>Name three differences between MySQL/InnoDB and PostgreSQL that affect application design.</summary>

Default isolation (RR vs RC), clustered primary-key storage versus heap storage (key choice affects index size), and transactional DDL (Postgres yes, MySQL implicit commit). Also index variety, VACUUM versus undo purge, and thread versus process model.

</details>

<details>
<summary>What is the difference between statement, row and mixed binlog formats?</summary>

Statement logs SQL text (compact but unsafe for nondeterministic statements), row logs the actual row changes (deterministic, needed for CDC, larger), mixed switches per statement. ROW is the default and recommended.

</details>

## Related

- [[backend/sql-indexes-queries]] for index and query-plan basics
- [[backend/transactions-isolation]] for isolation levels in general
- [[dbms/isolation-anomalies]] for phantoms, write skew and the rest
- [[postgresql]] for the main comparison point
- [[backend/database-scaling]] for replication and sharding strategy
- [[zero-downtime-migrations]] for online schema change tools
- [[choosing-a-database]] for picking between engines
- [[backend/databases-relational]] for relational basics
