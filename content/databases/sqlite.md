---
title: "SQLite and embedded databases"
summary: "SQLite as a serverless single-file database: how it works, WAL mode, type affinity, PRAGMAs, concurrency limits, where it shines (mobile, edge, tests), libSQL and Turso, plus other embedded databases like DuckDB and RocksDB."
parent: null
order: 40
level: beginner
tags: [sqlite, embedded, wal, libsql]
updated: 2026-12-08
sources:
  - https://www.sqlite.org/about.html
  - https://www.sqlite.org/wal.html
  - https://www.sqlite.org/datatype3.html
  - https://www.sqlite.org/whentouse.html
  - https://docs.turso.tech/
  - https://duckdb.org/docs/
---

## TL;DR

**SQLite** is a complete SQL database engine packaged as a library linked into your program. The whole database is a single file; there is no server, no network, no configuration. It is the most widely deployed database in the world (phones, browsers, operating systems) and is excellent for local apps, tests, edge workloads and small to medium sites. Its limit is **one writer at a time** and no built-in network access, which libSQL/Turso and similar projects try to extend.

## Core idea

### What "embedded" means

Most databases (PostgreSQL, MySQL) are **client-server**: a separate process listens on a socket and your app sends SQL over the network. An **embedded database** runs inside your application's process as a library; calling `SELECT` is a function call that reads the file directly. Benefits: no network latency (queries often take microseconds), no deployment of a server, trivial backups (copy the file), zero administration. Costs: the data is tied to one machine's disk, and concurrency is governed by file locking.

### How SQLite stores data

- One main database file made of fixed-size **pages** (default 4096 bytes). Tables and indexes are **B-trees** inside it. Tables use a B+tree keyed by the hidden 64-bit **rowid** (or by the primary key for `WITHOUT ROWID` tables); indexes are B-trees mapping column values to rowids.
- Transactions are fully **ACID**, even across power loss, via a journal.
- **Type affinity**: SQLite is dynamically typed. A column declared `INTEGER` has *affinity*, not a strict type; you can store text in it and SQLite will try to convert but may keep the text. Five storage classes: NULL, INTEGER, REAL, TEXT, BLOB. Since 3.37 (2021) you can declare a table `STRICT` to enforce column types. There is no native date type; store ISO-8601 text, Unix integers, or Julian day reals and use the date functions.
- `INTEGER PRIMARY KEY` is an alias for rowid, so lookups by it are fastest.
- Foreign keys exist but are **off by default per connection**: run `PRAGMA foreign_keys = ON`.

### Journal modes: rollback journal versus WAL

How SQLite achieves atomic commits is configured by `PRAGMA journal_mode`.

| Mode | How it works | Readers vs writer | Notes |
| --- | --- | --- | --- |
| **DELETE** (default) | Copy original pages to a rollback journal, modify the database, delete journal on commit | Writer blocks readers while writing | Simple; slower for many commits |
| **TRUNCATE / PERSIST** | Variants that zero or keep the journal file | Same | Minor speed trade-offs |
| **MEMORY / OFF** | Journal in RAM or none | n/a | Unsafe on crash |
| **WAL** (write-ahead log) | Append changes to `-wal` file; readers read database plus WAL; periodic **checkpoint** copies WAL pages back | **Readers do not block the writer and the writer does not block readers** | Needs shared memory (`-shm` file), not for network filesystems; recommended for most apps |

In WAL mode there is still **only one writer at a time**; others wait (`busy_timeout`). Reads see a consistent snapshot as of when they started. Checkpointing (`wal_autocheckpoint` default 1000 pages, or `PRAGMA wal_checkpoint(TRUNCATE)`) keeps the WAL file from growing. A long-running reader can prevent checkpoint completion and let the WAL grow.

```mermaid
flowchart LR
  W["Writer"] -->|"append"| WAL["db-wal file"]
  R1["Reader 1"] -->|"snapshot"| DB["main db file"]
  R1 --> WAL
  R2["Reader 2"] --> DB
  WAL -->|"checkpoint"| DB
```

### Concurrency and limits

- **One writer at a time** per database. Typical write throughput is thousands to tens of thousands of small transactions per second on SSD if you batch writes in a transaction (individual autocommit statements each pay an fsync). Hitting `SQLITE_BUSY` ("database is locked") means a writer waited longer than `busy_timeout`.
- Start write transactions with `BEGIN IMMEDIATE` to avoid read-to-write upgrade deadlocks that produce `SQLITE_BUSY` immediately.
- **Not suited to**: high-concurrency write workloads from many machines, multi-GB-per-second analytics, or when you need network access without a wrapper. Do not put the database on NFS/SMB.
- Maximum database size is about 281 TB; max row/BLOB size defaults to 1 GB; a practical single-file limit is set by your disk. Limits are compile-time adjustable.
- SQL support: most of SQL-92 plus window functions, CTEs, recursive queries, `UPSERT`, `RETURNING` (3.35+), JSON functions (JSON1 built in, JSONB binary format since 3.45), full-text search (**FTS5**), R-tree, and generated columns. There is no `ALTER COLUMN` for most changes (recreate the table), and few stored-procedure features.

### Important PRAGMAs for apps

```sql
PRAGMA journal_mode = WAL;       -- persistent setting of the database file
PRAGMA synchronous = NORMAL;     -- safe with WAL (may lose last commits on power loss, never corrupts)
PRAGMA foreign_keys = ON;        -- per connection
PRAGMA busy_timeout = 5000;      -- wait up to 5 s for locks
PRAGMA cache_size = -64000;      -- 64 MB page cache (negative means KiB)
PRAGMA temp_store = MEMORY;
```

### Where SQLite shines

- **Mobile and desktop apps**: Android and iOS ship it; Chrome, Firefox, Electron apps, macOS and Windows use it for settings, caches, history.
- **Application file format**: a single portable file holding structured data (the SQLite project itself advocates this).
- **Tests and local development**: in-memory database (`:memory:`) starts instantly. Caveat: SQL dialect differs from production Postgres/MySQL, so integration tests against the real engine still matter (see [[backend/testing-backend]]).
- **Edge and serverless**: Cloudflare D1 (SQLite-based), Turso, Litestream/LiteFS for replication, Fly.io and single-server apps. Frameworks like Rails 8 use SQLite in production for cache, queue and cable.
- **Small to medium websites**: SQLite's own site notes most sites with fewer than about 100k requests per day work fine, because reads are very fast and writes are infrequent.
- **Data analysis and ETL**: querying CSV or local datasets.

### Extending SQLite: libSQL, Turso, Litestream

SQLite's source is public domain but the project accepts no outside contributions, so forks exist:

- **libSQL**: an open-source fork by Turso that adds features: server mode (**sqld**) with network access over HTTP and WebSockets, native replication, `ALTER TABLE` improvements, vector search, encryption options.
- **Turso**: a hosted platform built on libSQL with many small databases (database per tenant or per user), edge replicas, and embedded replicas that sync into your app's local file. Turso is also developing a Rust rewrite of the SQLite engine aimed at concurrent writes; as of December 2026 treat it as newer and verify its maturity and docs before depending on it.
- **Litestream**: streams WAL changes to object storage (S3) for continuous backup and restore. **LiteFS** (Fly.io) replicates SQLite across nodes via a FUSE filesystem. **rqlite** is a distributed SQLite with Raft consensus.
- **Cloudflare D1**: managed SQLite databases accessed from Workers; per-database size limits apply, check current limits.

### Other embedded databases

| Database | Model | Key point | Use for |
| --- | --- | --- | --- |
| **SQLite** | Relational, row-oriented, B-tree | Ubiquitous, simple | General local storage |
| **DuckDB** | Relational, **columnar**, vectorized | "SQLite for analytics"; reads Parquet/CSV directly; also single writer process | Local analytics, data science (see [[columnar-analytics]]) |
| **RocksDB / LevelDB** | **Key-value**, LSM-tree | Embedded in many systems (CockroachDB, Kafka Streams state, MyRocks) | Building blocks, write-heavy KV (see [[dbms/lsm-trees]]) |
| **LMDB** | Key-value, copy-on-write B+tree, memory-mapped | Fast reads, single writer | Read-heavy embedded KV |
| **H2 / Apache Derby / HSQLDB** | Relational, Java | Pure-Java embedded | JVM tests and small apps |
| **Realm / ObjectBox** | Object database for mobile | Sync features | Mobile apps |
| **BerkeleyDB** | Key-value | Legacy, license changes | Older systems |

## Explained simply

A client-server database is like a restaurant: you give your order (SQL) to a waiter, the kitchen (server) does the work, and the food comes back. SQLite is a cookbook-and-kitchen in your own home: you open the book (the file) and cook yourself. It is faster and needs no staff, but only one person can write in the book at a time, and your friend in another city cannot use it unless you photocopy it (replicate) or put a server in front.

## Example

### 1. Basics from Python

```python
import sqlite3

con = sqlite3.connect("app.db")            # creates the file if missing
con.execute("PRAGMA journal_mode = WAL")
con.execute("PRAGMA foreign_keys = ON")
con.execute("PRAGMA busy_timeout = 5000")

con.execute("""
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY,                -- alias of rowid
    title TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  ) STRICT
""")

with con:                                  # one transaction: single fsync
    con.executemany("INSERT INTO notes (title) VALUES (?)",
                    [("first",), ("second",)])

print(con.execute("SELECT id, title FROM notes ORDER BY id").fetchall())
# [(1, 'first'), (2, 'second')]
```

Always use `?` parameters, never string concatenation (SQL injection).

### 2. Type affinity surprise

```sql
CREATE TABLE t (n INTEGER);          -- no STRICT
INSERT INTO t VALUES (42), ('abc'), ('7');
SELECT n, typeof(n) FROM t;
-- 42   integer
-- abc  text       (stored as text, no error)
-- 7    integer    (text '7' converted by INTEGER affinity)
```

With `CREATE TABLE t (n INTEGER) STRICT` the second insert fails with a datatype mismatch.

### 3. Full-text search with FTS5

```sql
CREATE VIRTUAL TABLE docs USING fts5(title, body);
INSERT INTO docs VALUES ('SQLite', 'embedded database in one file');
SELECT title, bm25(docs) AS score
FROM docs WHERE docs MATCH 'embedded AND file' ORDER BY score;
-- SQLite | -1.0e-06 (illustrative; lower bm25 value means more relevant)
```

## Pitfalls

- Forgetting `PRAGMA foreign_keys = ON`; constraints silently do nothing.
- Autocommit loops: thousands of single-row inserts each fsync. Wrap in one transaction.
- Opening a read transaction then trying to write, getting `SQLITE_BUSY`. Use `BEGIN IMMEDIATE` for write transactions and set `busy_timeout`.
- Putting the database on a network filesystem, where locking is unreliable and can corrupt data.
- Copying a live WAL-mode database by copying only the `.db` file; you also need `-wal` (or use the `.backup` command, `VACUUM INTO`, or Litestream).
- Relying on loose typing, then migrating to Postgres and finding bad data; use `STRICT` tables.
- Using SQLite for a write-heavy multi-server app where a client-server database is the right tool.
- Sharing one connection across threads without understanding the library's threading mode.

> **Note:** SQLite never corrupts from application crashes or power loss when the disk honours fsync. Corruption comes from bad hardware, deleting the journal or WAL, or unsafe filesystems.

## Revision questions

<details>
<summary>Why does SQLite use WAL mode and what does it change about concurrency?</summary>

In WAL mode, writes append to a separate log file and readers see a snapshot from the database plus WAL, so readers do not block the writer and the writer does not block readers. There is still only one writer at a time. A checkpoint merges the WAL back into the main file.

</details>

<details>
<summary>When would you choose SQLite over PostgreSQL?</summary>

For local or single-node apps, mobile and desktop software, tests, edge deployments, per-tenant databases, and small to medium websites with modest write volume. Choose Postgres for many concurrent writers, multi-server access, advanced features and replication.

</details>

<details>
<summary>What is type affinity and how do you get strict typing in SQLite?</summary>

Column types are hints that influence conversion, but any value can be stored in most columns. Declaring the table `STRICT` (3.37+) enforces column types. Also use CHECK constraints for stronger validation.

</details>

<details>
<summary>What does "database is locked" mean and how do you avoid it?</summary>

Another connection holds the write lock longer than `busy_timeout`, or a read-to-write upgrade conflict occurred. Use WAL, a busy timeout, short write transactions, `BEGIN IMMEDIATE`, and batch writes.

</details>

<details>
<summary>What do libSQL and Turso add to SQLite?</summary>

libSQL is an open fork adding a server mode with network access, replication, and extra features; Turso hosts libSQL with edge and embedded replicas and many small databases. They address SQLite's lack of built-in network access and replication.

</details>

## Related

- [[postgresql]] for the client-server alternative
- [[mysql]] for another widely used relational engine
- [[backend/sql-indexes-queries]] for index and query-plan basics
- [[backend/transactions-isolation]] for transaction concepts SQLite implements in a simple form
- [[columnar-analytics]] for DuckDB and analytical engines
- [[dbms/lsm-trees]] for the structure behind RocksDB
- [[choosing-a-database]] for deciding between databases
- [[dbms/recovery-and-wal]] for write-ahead logging in depth
