---
title: "PostgreSQL essentials"
summary: "How PostgreSQL is built (process per connection, shared buffers, WAL), how to use psql, its rich data types, constraints and extensions, and why it is the default relational choice."
parent: null
order: 20
level: intermediate
tags: [postgresql, sql, relational]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/
  - https://www.postgresql.org/docs/current/datatype.html
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://www.postgresql.org/docs/current/runtime-config-resource.html
  - https://www.postgresql.org/about/featurematrix/
---

## TL;DR

**PostgreSQL** (Postgres) is an open-source, ACID-compliant relational database known for standards compliance, rich types (arrays, JSONB, ranges, UUID), strong constraints and a large extension ecosystem. It runs as a **process per connection** around a shared memory area, writes changes to a **write-ahead log** before data files, and is the sensible default for most new applications.

## Core idea

### Architecture

Postgres is a client/server system. A **postmaster** (the main server process) listens on a port (default 5432). For each client connection it forks a dedicated **backend process**. Helper processes run in the background.

```mermaid
flowchart LR
  C1["Client A"] --> PM["postmaster (port 5432)"]
  C2["Client B"] --> PM
  PM --> B1["backend process A"]
  PM --> B2["backend process B"]
  B1 --> SB["shared buffers (shared memory)"]
  B2 --> SB
  SB --> DF[("data files on disk")]
  B1 --> WB["WAL buffers"]
  WB --> WAL[("WAL segments")]
  BG["background processes: checkpointer, background writer, WAL writer, autovacuum"] --> SB
  BG --> WAL
```

Key components:

- **Process per connection.** Each connection costs memory (often several MB) and a process; thousands of direct connections hurt. This is why a **connection pooler** such as PgBouncer is standard (see [[postgres-scaling]] and [[connection-pooling]]). Postgres 18 and earlier still use this model.
- **Shared buffers.** A shared memory cache of 8 KB **pages** (the fixed-size blocks Postgres reads and writes). Typical starting value is about 25% of RAM; the operating system page cache provides a second layer, so Postgres relies on both.
- **work_mem.** Memory per sort or hash operation (per operation, not per query or per connection), default 4 MB. Large values with many connections can exhaust RAM.
- **WAL (write-ahead log).** Changes are appended to a sequential log and flushed at commit before data pages are written. This gives durability and crash recovery. See [[postgres-internals]].
- **Background processes.** The **checkpointer** flushes dirty pages periodically, the **background writer** trickles pages out, the **WAL writer** flushes WAL, and **autovacuum** reclaims dead rows.
- **Catalog.** System tables (`pg_class`, `pg_attribute`, and so on) describe all objects, and are queryable with SQL.

Logical hierarchy: a **cluster** (one server instance) contains **databases**, each contains **schemas** (namespaces, default `public`), which contain tables, views, functions and indexes.

### Working with psql

**psql** is the interactive terminal client. Useful meta-commands (they start with a backslash and are handled by psql, not the server):

| Command | Meaning |
| --- | --- |
| `\l` | list databases |
| `\c dbname` | connect to a database |
| `\dt` / `\dt+` | list tables (with sizes) |
| `\d tablename` | describe a table: columns, indexes, constraints |
| `\du` | list roles |
| `\dx` | list installed extensions |
| `\timing` | show query time |
| `\x` | toggle expanded output |
| `\copy` | client-side bulk load or dump (CSV) |
| `\e` | edit query in `$EDITOR` |

### Data types

Postgres has many more built-in types than most databases:

| Category | Types | Notes |
| --- | --- | --- |
| Integers | `smallint`, `integer`, `bigint` | Use `bigint` for ids that may exceed 2.1 billion |
| Exact decimals | `numeric(p,s)` | Use for money; never `float` |
| Floating point | `real`, `double precision` | Approximate |
| Text | `text`, `varchar(n)`, `char(n)` | `text` has no performance penalty vs `varchar` |
| Time | `timestamptz`, `timestamp`, `date`, `time`, `interval` | Prefer `timestamptz` (stored as UTC) |
| Boolean | `boolean` | |
| UUID | `uuid` | Random v4 hurts index locality; Postgres 18 adds `uuidv7()` for time-ordered ids |
| JSON | `jsonb`, `json` | `jsonb` is binary and indexable; see [[postgres-indexes-and-json]] |
| Arrays | `integer[]`, `text[]` | Multi-valued columns |
| Ranges | `int4range`, `tstzrange` | With exclusion constraints, great for bookings |
| Network | `inet`, `cidr`, `macaddr` | |
| Enum | `CREATE TYPE ... AS ENUM` | Adding values is easy; removing is not |
| Geometric / spatial | `point`, `box`; PostGIS adds `geometry` | |
| Full text | `tsvector`, `tsquery` | |
| Identity | `GENERATED ... AS IDENTITY` | Preferred over legacy `serial` |

### Constraints

**Constraints** let the database reject bad data so the application cannot corrupt it:

- `PRIMARY KEY`: unique and not null; implemented with a unique B-tree index.
- `FOREIGN KEY ... REFERENCES`: with actions `ON DELETE CASCADE | SET NULL | RESTRICT | NO ACTION`. Postgres does not auto-index the referencing column; add one yourself.
- `UNIQUE`: also an index; allows multiple NULLs unless `NULLS NOT DISTINCT` (Postgres 15+).
- `NOT NULL`, `DEFAULT`.
- `CHECK (price >= 0)`.
- `EXCLUDE`: generalised uniqueness, for example no two overlapping bookings per room using a GiST index.
- Constraints can be `DEFERRABLE INITIALLY DEFERRED` so they are checked at commit.

### Extensions

An **extension** packages new types, functions, index types or behaviour, installed with `CREATE EXTENSION`.

| Extension | Purpose |
| --- | --- |
| `pg_stat_statements` | per-query statistics, first tool for slow-query hunting |
| `PostGIS` | geospatial types and indexes |
| `pgvector` | vector similarity search (HNSW, IVFFlat) |
| `pg_trgm` | trigram fuzzy text matching and `LIKE '%x%'` indexes |
| `citext` | case-insensitive text |
| `pgcrypto` | hashing and encryption helpers |
| `timescaledb` | time-series hypertables |
| `pg_cron` | in-database job scheduler |
| `postgres_fdw` | query other Postgres servers as foreign tables |
| `btree_gist`, `hstore`, `ltree` | misc index and type helpers |

### Why Postgres is the default

- Full ACID, with **MVCC** (multi-version concurrency control: readers do not block writers) and transactional DDL (schema changes roll back).
- Standards-rich SQL: CTEs, window functions, `LATERAL`, `MERGE` (15+), `RETURNING`, generated columns, partitioning.
- Does the jobs of several systems adequately: JSONB documents, full-text search, queues (`SKIP LOCKED`), vector search, geospatial.
- Permissive licence, no vendor lock-in, available on every cloud.
- Recent releases: 16 (logical decoding on standbys), 17 (incremental backup, `JSON_TABLE`, faster vacuum memory use), 18 (asynchronous I/O subsystem, `uuidv7()`, virtual generated columns, OAuth authentication; released in September 2025). Check the current supported major versions on the versioning policy page; each major gets about five years of support.

## Explained simply

Imagine a library. The **postmaster** is the front desk; every visitor gets a personal librarian (a backend process). All librarians share one big reading room (shared buffers) so popular books are already on the table. Before any librarian changes a book, they write the planned change in a ledger (the WAL). If the power fails, the ledger lets the library replay what was agreed. Night staff (autovacuum) tidy up outdated copies of books.

Constraints are the library's rules at the door: no book without a catalogue number (primary key), no loan record pointing at a member who does not exist (foreign key), no negative page counts (check).

## Example

### 1. Create a schema with constraints

```sql
CREATE TABLE customers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  total       numeric(12,2) NOT NULL CHECK (total >= 0),
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new','paid','shipped')),
  placed_at   timestamptz NOT NULL DEFAULT now()
);

-- Postgres does not index the foreign key column automatically
CREATE INDEX orders_customer_id_idx ON orders (customer_id);
```

### 2. Insert, return and constrain

```sql
INSERT INTO customers (email) VALUES ('ada@example.com') RETURNING id;
--  id
-- ----
--   1

INSERT INTO orders (customer_id, total) VALUES (1, -5);
-- ERROR:  new row for relation "orders" violates check constraint "orders_total_check"
```

### 3. Prevent double-booking with an exclusion constraint

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
  room_id int NOT NULL,
  during  tstzrange NOT NULL,
  EXCLUDE USING gist (room_id WITH =, during WITH &&)
);

INSERT INTO bookings VALUES (1, '[2026-12-10 10:00, 2026-12-10 12:00)');
INSERT INTO bookings VALUES (1, '[2026-12-10 11:00, 2026-12-10 13:00)');
-- ERROR:  conflicting key value violates exclusion constraint "bookings_room_id_during_excl"
```

### 4. Inspect with psql and EXPLAIN

```bash
psql "$DATABASE_URL" -c '\d orders'
psql "$DATABASE_URL" -c "EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 1;"
# Index Scan using orders_customer_id_idx on orders ... (actual time=0.02..0.03 rows=0 loops=1)
```

### Comparison: Postgres vs peers

| Aspect | PostgreSQL | MySQL (InnoDB) | SQLite |
| --- | --- | --- | --- |
| Model | Process per connection | Thread per connection | In-process library |
| Table storage | Heap plus separate indexes | Clustered by primary key | B-tree per table/index in one file |
| Types | Very rich | Simpler | Dynamic typing, `STRICT` option |
| Transactional DDL | Yes | Mostly no (implicit commit) | Yes |
| Extensions | Huge ecosystem | Plugins | Loadable extensions |

## Pitfalls

- **Too many direct connections.** Each is a process; use a pooler and keep `max_connections` moderate.
- **Leaving defaults.** Stock `shared_buffers` (128 MB) and `work_mem` suit a laptop, not a server. Tune from RAM and workload, but change one thing at a time.
- **`float` for money.** Use `numeric` or integer cents.
- **`timestamp` without time zone.** Use `timestamptz` to avoid silent zone bugs.
- **Missing FK indexes.** Deletes on the parent scan the child table; joins slow down.
- **Long-running transactions.** They hold back vacuum cleanup and bloat tables (see [[postgres-internals]]).
- **`SELECT *` and unbounded `OFFSET` pagination.** Select only needed columns; use keyset pagination for deep pages.
- **Treating `serial` as best practice.** Prefer identity columns, which are SQL standard and own their sequence cleanly.

> **Note:** A major-version upgrade is not a drop-in binary swap. Use `pg_upgrade` (or logical replication for near-zero downtime) and test extensions first.

## Revision questions

<details>
<summary>Why does Postgres use a process per connection and what is the practical consequence?</summary>

It is a long-standing design that isolates backends and simplifies shared-memory code. Each connection consumes memory and OS resources, so thousands of connections degrade performance. Use a pooler such as PgBouncer in transaction mode and keep the server's connection count modest.

</details>

<details>
<summary>What does shared_buffers do and how does it relate to the OS cache?</summary>

It is Postgres's own page cache in shared memory, commonly set to about 25 percent of RAM. The operating system page cache sits underneath, so data may be cached twice; Postgres relies on both, and `effective_cache_size` tells the planner how much total cache to assume.

</details>

<details>
<summary>Name three constraint types beyond primary key and foreign key and give a use for each.</summary>

`CHECK` validates values (price at least zero), `UNIQUE` enforces natural keys (email), and `EXCLUDE` enforces no-overlap rules such as non-overlapping room bookings using range types and a GiST index. `NOT NULL` and deferrable constraints are also valid answers.

</details>

<details>
<summary>Why is timestamptz preferred over timestamp?</summary>

`timestamptz` stores an absolute instant (internally UTC) and converts to the session time zone on display, so comparisons are unambiguous. Plain `timestamp` stores a wall-clock value with no zone, which causes bugs across servers and daylight saving changes.

</details>

<details>
<summary>What is an extension and which ones would you enable on most production databases?</summary>

An extension packages additional SQL objects (types, functions, index methods) installed with `CREATE EXTENSION`. `pg_stat_statements` is almost always enabled for query diagnostics; `pg_trgm`, `PostGIS`, `pgvector` and `citext` are added as workloads need them.

</details>

## Related

- [[postgres-internals]] for MVCC, VACUUM and WAL
- [[postgres-indexes-and-json]] for every index type and JSONB
- [[postgres-scaling]] for replication, partitioning and pooling
- [[connection-pooling]] for pooler modes
- [[backend/databases-relational]] for the relational overview
- [[backend/sql-indexes-queries]] for query and index basics
- [[backend/transactions-isolation]] for isolation levels
- [[choosing-a-database]] for when Postgres is not the answer
