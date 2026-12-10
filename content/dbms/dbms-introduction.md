---
title: "What a DBMS is"
summary: "What a database management system does that a pile of files cannot: shared access, integrity, transactions, recovery and data independence. Includes the internal architecture and the three-schema model."
parent: null
order: 10
level: beginner
tags: [dbms, architecture, fundamentals]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/overview.html
  - https://www.postgresql.org/docs/current/query-path.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-architecture.html
  - https://www.sqlite.org/arch.html
  - https://dbmsbook.org/
---

## TL;DR

A **database** is an organised collection of data; a **database management system (DBMS)** is the software that stores it, lets many programs query and change it at once, keeps it correct, and survives crashes. Compared with plain files, a DBMS gives you a declarative query language, integrity rules, transactions, concurrency control, recovery and **data independence** (changing how data is stored without rewriting applications). Internally it is a pipeline: query processor on top, storage manager and buffer pool underneath, with transaction and recovery managers alongside.

## Explained simply

### The problem, before any jargon

Imagine a small online shop that keeps its orders in a spreadsheet file, `orders.csv`. At first this works. Then the shop grows. The website, the warehouse script and the accounting script all read and write the same file. To find one order, a script has to read the whole file from the top. Two scripts save at the same moment and one overwrites the other's work. The power cuts out halfway through "take 10 from customer A, give 10 to customer B", and now 10 has vanished. Someone types an age of `-5` and nothing complains. And when the warehouse team adds a column, every other script that counted columns breaks.

Each of these problems can be solved by hand, in every program, every time. A **database management system (DBMS)** solves them once, in one piece of software that sits between your programs and the data. The data itself is the **database**. The software that guards it (PostgreSQL, MySQL, SQLite, MongoDB and so on) is the DBMS.

### The picture to keep in your head

Think of a library with a professional librarian.

- The books on the shelves are the **database**: the actual data.
- The librarian, plus the building's systems, is the **DBMS**. Visitors (your programs) never walk the shelves themselves. They hand the librarian a request slip.
- The request slip says *what* you want, not *how* to find it: "all books by author X after 2015". This is a **declarative query**, and the language for writing slips is usually **SQL**.
- The librarian decides whether to use the card catalogue (an **index**, a lookup structure that finds rows without reading everything) or to walk every shelf (a **scan**). The part of the DBMS that makes this choice is the **optimizer**.
- Books are stored in the basement (**disk**), which is slow to reach. Recently used books stay on the front desk. That desk is the **buffer pool**: a region of memory that caches fixed-size chunks of the data files called **pages**.
- Before moving any book, the librarian writes the move in a logbook. After a blackout, the logbook says which moves to finish and which to undo. That logbook is the **write-ahead log (WAL)**.
- A rule sheet at the desk refuses impossible requests, like lending to someone with no membership card. These are **integrity constraints**.
- When two visitors ask for the same book at once, the librarian makes sure neither sees the other's half-finished work. That is **concurrency control**, and a group of changes that must all happen or none happen is a **transaction**.

Where the analogy is thin: a real librarian handles one visitor at a time, while a DBMS serves thousands of requests at once. The picture still holds for what each part is responsible for.

### Step by step: one query through the DBMS

A program sends this to PostgreSQL. The table `book` has 100,000 rows and a primary-key index on `id`.

```sql
SELECT * FROM book WHERE id = 42;
```

1. **Parser.** Checks the grammar. A typo like `SELEC` would stop here with a syntax error before any data is touched.
2. **Analyzer.** Looks up names in the **system catalog**, the DBMS's own tables that describe all other tables. Does `book` exist? Does it have a column `id`? Yes.
3. **Rewriter.** If `book` were a view (a saved query that looks like a table), this step would replace it with the real query. Here there is nothing to rewrite.
4. **Optimizer.** Compares options using **statistics** (stored counts and value distributions). Reading all 100,000 rows to find one would be wasteful. Using the index on `id` reaches the row in a few page reads. It picks an "Index Scan using book_pkey".
5. **Executor.** Runs that plan. It asks the index for the location of row 42, then asks for the page holding that row.
6. **Buffer pool.** If the page (8 KB in PostgreSQL) is already in memory, it is returned immediately. If not, the storage manager reads it from the data file on disk and keeps a copy in memory for next time.
7. **Result.** One row goes back to the program.

Now the interesting part. Drop the index and run the same text again. The optimizer now chooses a "Seq Scan" that reads every page. The query text did not change and the answer did not change. Only the speed changed. Being able to change *how* data is stored without changing *what* programs ask is called **physical data independence**.

If the statement had been an `UPDATE`, two more parts would join in: the **transaction manager** (using locks or keeping several versions of a row so readers and writers do not block each other) and the **log manager**, which writes the change to the WAL before the changed page itself is saved.

### Three layers of description

A **schema** is the description of the data (tables, columns, types, rules). The **instance** is the data actually stored right now. Schemas change rarely; instances change constantly.

The classic design describes the schema at three levels:

- **External level**: what one program or user sees, often a view. Billing might see only `invoice(id, total)`.
- **Conceptual level**: the full logical design, every table, key and constraint.
- **Internal level**: the physical layout on disk, such as files, pages and indexes.

Changing the internal level without touching the conceptual one is physical data independence, shown in the walkthrough above. Changing the conceptual level (say, moving `salary` into its own table) while a view keeps showing programs the old shape is **logical data independence**. The physical kind is almost automatic in practice. The logical kind breaks easily if programs use `SELECT *` or depend on column order.

### Not every DBMS is relational

A **relational** DBMS stores data in tables linked by keys and is queried with SQL. It is the default choice for structured business data and the focus of most of this roadmap. Other families exist for other shapes of data: **document** stores keep JSON-like records (MongoDB), **key-value** stores look up one value by one key (Redis), **graph** databases store nodes and the links between them (Neo4j), and **wide-column** stores spread huge write volumes across many machines (Cassandra). They are all DBMSs. Separately, some DBMSs run as a library inside your program with a single file (SQLite), while others run as a server your programs connect to over the network (PostgreSQL, MySQL).

### When you will meet this

- In interviews: "Why use a DBMS instead of files?" Answer with sharing, integrity, transactions, recovery, security and data independence.
- When you add an index and a query gets faster without any code change: physical data independence at work.
- When you read an `EXPLAIN` output: you are seeing the optimizer's chosen plan.
- When a query is fast the second time you run it: the pages are now in the buffer pool.
- When you query `information_schema` to list columns: you are reading the system catalog with ordinary SQL.
- When you choose SQLite for a phone app and PostgreSQL for a busy web service: embedded versus client-server.

## Core idea

### Database, DBMS, database system

Three terms get mixed up in interviews:

- **Database**: the data itself (rows in tables plus the metadata that describes them).
- **DBMS**: the software that manages the database, for example PostgreSQL 17, MySQL 8.4, SQLite 3, Oracle, SQL Server, MongoDB.
- **Database system**: database + DBMS + the applications that use them.

The **data model** is the set of concepts used to describe data: tables and keys in the relational model (see [[relational-model]]), documents in MongoDB, key-value pairs in Redis, nodes and edges in graph databases. Most of this roadmap is about the relational model because it is the one interviews and most production systems revolve around.

### Why not just use files?

Suppose an online shop stores orders in a CSV file. Problems appear fast:

| Problem with files | What a DBMS provides |
| --- | --- |
| Every program must parse the format itself; changing a column breaks all of them | A schema and a query language; programs ask for data by name, not byte offset |
| Finding one order means scanning the whole file | **Indexes** and a query optimizer (see [[indexing-structures]], [[query-processing]]) |
| Two programs writing at once corrupt each other's work | **Concurrency control** and isolation (see [[concurrency-control]]) |
| Crash halfway through "debit A, credit B" leaves money missing | **Atomic transactions** and recovery (see [[acid-and-transactions]], [[recovery-and-wal]]) |
| Nothing stops `age = -5` or an order for a customer who does not exist | **Integrity constraints** (see [[keys-and-constraints]]) |
| Same fact copied into many files drifts out of sync | Normalized design, one source of truth (see [[functional-dependencies]]) |
| All-or-nothing file permissions | Users, roles, `GRANT`/`REVOKE`, row-level security |
| Backup means copying a file that is being written | Consistent online backups, replication, point-in-time recovery |

The core selling points are often summarised as: **declarative access, integrity, concurrency, durability, security, and data independence**.

### Data independence and the three-schema architecture

A **schema** is the description (structure) of the database; an **instance** is the actual data at one moment. The classic **ANSI/SPARC three-schema architecture** separates three views of a schema:

```mermaid
flowchart TB
  V1["External schema: view for billing app"]
  V2["External schema: view for analytics"]
  C["Conceptual schema: all tables, keys, constraints"]
  I["Internal schema: files, pages, indexes, partitions"]
  V1 --> C
  V2 --> C
  C --> I
```

- **External (view) level**: what each user or application sees, often implemented with SQL views (see [[views-procedures-triggers]]). Billing might see only `invoice(id, total)`.
- **Conceptual (logical) level**: the whole database in terms of entities, relationships, tables and constraints. This is what you design with ER diagrams ([[er-modeling]]) and `CREATE TABLE`.
- **Internal (physical) level**: how data is laid out: heap files, page sizes, B+ tree indexes, compression, partitions.

This layering gives two kinds of **data independence**:

- **Logical data independence**: change the conceptual schema (add a column, split a table) without changing external views or application code. Usually achieved by redefining a view so it still returns the old shape.
- **Physical data independence**: change the internal schema (add an index, move a table to another disk, switch storage engine) without changing the conceptual schema or queries. This is the one you rely on daily: adding `CREATE INDEX` never changes what a query returns, only how fast.

Physical independence is nearly complete in practice; logical independence is harder because applications often use `SELECT *` or depend on column order.

### Languages of a DBMS

- **DDL** (data definition language): `CREATE`, `ALTER`, `DROP`; defines the schema, stored in the **system catalog** (also called data dictionary), which is itself a set of tables describing tables.
- **DML** (data manipulation language): `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- **DCL** and **TCL**: access control and transaction control. See [[sql-fundamentals]].

DML can be **procedural** (you say how to fetch: loop over records) or **declarative** (you say what you want; the DBMS decides how). SQL is declarative, which is what makes the optimizer possible.

### Internal architecture

A DBMS is layered. Different products draw the boxes differently, but the responsibilities are standard.

```mermaid
flowchart TB
  A["Client: SQL text"] --> P["Parser and analyzer"]
  P --> O["Optimizer: choose a query plan"]
  O --> E["Execution engine: run operators"]
  E --> AM["Access methods: heap scan, index scan"]
  AM --> B["Buffer pool manager"]
  B --> S["Storage manager: files and pages on disk"]
  E --> T["Transaction manager: locks or MVCC"]
  T --> L["Log manager: write-ahead log"]
  B --> L
  S --> D[("Data files")]
  L --> W[("Log files")]
```

**Query processor**
1. **Parser**: checks syntax and turns SQL into a parse tree.
2. **Analyzer / binder**: resolves names against the catalog ("does table `orders` exist? is `total` numeric?").
3. **Rewriter**: expands views, simplifies expressions.
4. **Optimizer**: enumerates equivalent plans (join order, index vs scan) and picks the cheapest using **statistics** (row counts, value histograms).
5. **Executor**: runs the chosen plan as a tree of operators (scan, filter, join, sort, aggregate).

**Storage manager**
- **Files and pages**: tables live in files split into fixed-size **pages** (also called blocks), commonly 8 KB in PostgreSQL and 16 KB in MySQL InnoDB. The page is the unit of disk I/O. See [[storage-and-pages]].
- **Buffer pool** (buffer cache): a region of RAM caching pages. Reads go through it; modified pages (**dirty pages**) are flushed to disk later. A replacement policy (clock, LRU variants) decides which page to evict. Good buffer sizing is the single biggest tuning lever for many workloads.
- **Access methods**: heap files, B+ tree indexes, hash indexes. See [[indexing-structures]].

**Transaction and recovery**
- **Transaction manager** with a **lock manager** or **MVCC** (multi-version concurrency control) so concurrent users do not see each other's half-finished work.
- **Log manager** writes a **write-ahead log (WAL)** before changing data pages, so after a crash the DBMS can redo committed work and undo uncommitted work.

**Other components**: system catalog, security/authentication, background workers (autovacuum, checkpointer), replication, backup tools.

### Embedded vs client-server DBMS

| Style | Example | How applications connect |
| --- | --- | --- |
| **Embedded / in-process** | SQLite, DuckDB | The DBMS is a library inside your process; the database is one file |
| **Client-server** | PostgreSQL, MySQL, SQL Server | A server process (or processes) listens on a port; clients speak a wire protocol |
| **Distributed** | Spanner, CockroachDB, Cassandra | Data is spread over many nodes. See [[distributed-databases]] |

### Roles of people

The **DBA** (database administrator) handles installation, backups, tuning and security; **database designers** model the data; **application developers** write queries; **end users** use the apps. In modern teams one engineer often plays all four.

### Types of DBMS by data model

The data model decides what you store and how you query it. Each family grew from a different problem.

- **Hierarchical** (IBM IMS, 1960s): records form a tree; each child has exactly one parent. Fast for tree-shaped data, awkward for many-to-many. Example: a bank customer with nested accounts. Today it survives in LDAP directories and the Windows registry.
- **Network** (CODASYL, IDMS): records linked by pointers in a graph, so a child can have several parents. You navigate record by record in code. Powerful but tightly coupled to physical links.
- **Relational** (PostgreSQL, MySQL, Oracle, SQL Server, SQLite): data in tables, linked by keys, queried declaratively with SQL. Example: `SELECT * FROM orders JOIN customer USING (customer_id)`. Use it by default for structured business data with integrity needs.
- **Object-oriented / object-relational**: store objects with methods and inheritance (db4o) or extend tables with custom types, arrays and JSON (PostgreSQL). Use when data is nested and tied to application classes.
- **Document** (MongoDB, Couchbase): JSON-like documents grouped in collections, flexible schema. Example: a product with varying attributes in one document. Use for aggregate-shaped data read as a unit.
- **Key-value** (Redis, DynamoDB, etcd): a key maps to an opaque value; get/put by key only. Use for caches, sessions, counters ([[redis/redis-basics]]).
- **Wide-column** (Cassandra, HBase, Bigtable): rows hold sparse, dynamic column families, partitioned for huge write throughput. Use for time series and event logs at massive scale.
- **Graph** (Neo4j, Amazon Neptune): nodes and edges with properties; traversals are cheap. Example: "friends of friends who bought X". Use for social networks, fraud rings, recommendations.
- **Time-series, search and vector** engines (TimescaleDB, InfluxDB, Elasticsearch, pgvector): specialised for timestamped metrics, full-text relevance and similarity search.
- **NewSQL** (CockroachDB, Google Spanner, TiDB): relational model and SQL with horizontal scaling and distributed ACID transactions.

By workload, systems are also split into **OLTP** (many small transactions, current data) and **OLAP** (few heavy analytical scans over history); see [[oltp-olap]]. By deployment, a DBMS is embedded, client-server, distributed or cloud-managed (see below).

| Model | Structure | Query style | Strength | Weakness |
| --- | --- | --- | --- | --- |
| Hierarchical | Tree | Navigation | Fast parent-child reads | No many-to-many |
| Network | Graph of records | Navigation | Flexible links | Complex, pointer-bound |
| Relational | Tables | Declarative SQL | Integrity, joins, maturity | Rigid schema, harder horizontal scale |
| Document | JSON documents | Key or field queries | Flexible schema | Weak cross-document joins |
| Key-value | Key to value | Get/put | Speed, simplicity | No rich queries |
| Wide-column | Partitioned sparse rows | Partition-key queries | Write scale | Limited ad hoc queries |
| Graph | Nodes and edges | Traversal | Relationship queries | Poor for bulk aggregation |
| NewSQL | Tables, distributed | SQL | SQL plus scale-out | Latency and operational cost |

## Example

### Seeing the architecture in a real DBMS (PostgreSQL)

Create a table and ask the optimizer what it will do:

```sql
CREATE TABLE book (
  id     integer PRIMARY KEY,
  title  text NOT NULL,
  author text NOT NULL,
  year   integer CHECK (year > 0)
);

INSERT INTO book
SELECT g, 'Title ' || g, 'Author ' || (g % 100), 1950 + (g % 75)
FROM generate_series(1, 100000) AS g;

ANALYZE book;  -- refresh optimizer statistics

EXPLAIN SELECT * FROM book WHERE id = 42;
```

Typical output (costs are illustrative):

```text
Index Scan using book_pkey on book  (cost=0.29..8.31 rows=1 width=32)
  Index Cond: (id = 42)
```

The same table without the primary-key index would give a `Seq Scan`. You changed the **physical** level (an index) and the query text stayed identical: physical data independence.

### Logical data independence with a view

```sql
-- Original conceptual schema
CREATE TABLE employee (id int PRIMARY KEY, name text, salary numeric);
CREATE VIEW employee_public AS SELECT id, name FROM employee;

-- Schema evolves: salary moves to its own table for tighter access control
CREATE TABLE employee_pay (employee_id int PRIMARY KEY REFERENCES employee(id), salary numeric);
INSERT INTO employee_pay SELECT id, salary FROM employee;
ALTER TABLE employee DROP COLUMN salary;

-- The view still has the same shape, so apps using it do not change
SELECT * FROM employee_public;  -- same columns: id, name
```

### Inspecting the catalog

```sql
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_name = 'book'
ORDER BY ordinal_position;
```

```text
 table_name | column_name | data_type
------------+-------------+-----------
 book       | id          | integer
 book       | title       | text
 book       | author      | text
 book       | year        | integer
```

The catalog is just tables, so you query the schema with SQL. This is a classic interview point ("where is metadata stored?").

### File vs DBMS: a worked failure

Two scripts both do "read balance, add 10, write balance" on a file holding `100`. Both read `100`, both write `110`. One deposit is lost. In a DBMS, `UPDATE account SET balance = balance + 10 WHERE id = 1` is applied atomically under concurrency control and the final value is `120`.

## Pitfalls

- **Confusing database and DBMS.** "We use a Postgres database" is fine in speech, but in an interview distinguish the data from the software.
- **Thinking the DBMS is only storage.** Much of its value is the optimizer, concurrency control and recovery, not the on-disk format.
- **Assuming logical data independence is free.** `SELECT *`, positional `INSERT` without column lists and ORMs that map every column tie your code to the conceptual schema. Name columns explicitly.
- **Mixing up schema and instance.** The schema changes rarely (DDL); the instance changes constantly (DML).
- **Ignoring the buffer pool.** A query that is "fast on my laptop" may be fast because everything is cached. Cold-cache performance is different.
- **Treating embedded and client-server as the same.** SQLite has a single writer at a time and no network server; it is excellent for local apps and tests but not a drop-in for a multi-writer service.
- **Believing a DBMS is automatically correct.** It enforces only the constraints and isolation level you configure.

> **Note:** "DBMS" is not synonymous with "relational". Document, key-value, graph and columnar systems are also DBMSs. Relational systems differ by offering a formal model (relational algebra), SQL and strong transactional guarantees.

## Revision questions

<details>
<summary>Why use a DBMS instead of storing data in files?</summary>

A DBMS adds a declarative query language, indexes and an optimizer for fast access, integrity constraints, concurrency control so multiple users do not corrupt data, ACID transactions and crash recovery, security and data independence. With files, each application re-implements (badly) parsing, locking and recovery.

</details>

<details>
<summary>Explain the three-schema architecture and the two kinds of data independence.</summary>

External level = per-user views, conceptual level = logical structure of the whole database, internal level = physical storage. **Logical data independence** means changing the conceptual schema without breaking external views or apps; **physical data independence** means changing storage (indexes, file layout) without changing the conceptual schema or query results. Physical independence is the more complete of the two in practice.

</details>

<details>
<summary>What are the main components of a DBMS and what happens to a SQL query?</summary>

The query goes through the parser, analyzer, rewriter, optimizer (picks a plan using statistics) and executor, which calls access methods that read pages through the buffer pool from the storage manager. The transaction manager (locks or MVCC) and log manager (WAL) work alongside to provide isolation and durability.

</details>

<details>
<summary>What is the buffer pool and why does it matter?</summary>

It is a RAM cache of fixed-size disk pages. Because disk is orders of magnitude slower than memory, serving reads from the pool and writing dirty pages back lazily dominates performance. A replacement policy evicts cold pages, and the WAL rule ensures a dirty page is never written before its log records.

</details>

<details>
<summary>What is the difference between a schema and an instance? Where is the schema stored?</summary>

The schema is the structural description (tables, columns, types, constraints); the instance is the data currently stored. The schema is stored in the system catalog (data dictionary), which is itself stored as tables and can be queried, for example through `information_schema`.

</details>

<details>
<summary>What is the difference between DDL, DML, DCL and TCL?</summary>

DDL defines structure (`CREATE`, `ALTER`, `DROP`), DML reads and changes data (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), DCL controls permissions (`GRANT`, `REVOKE`) and TCL controls transactions (`COMMIT`, `ROLLBACK`, `SAVEPOINT`).

</details>

## Related

- [[relational-model]] for the formal model behind most DBMSs
- [[sql-fundamentals]] for the language you use to talk to one
- [[storage-and-pages]] for how pages and the buffer pool really work
- [[query-processing]] for the optimizer and executor in depth
- [[acid-and-transactions]] for what the transaction and recovery managers guarantee
- [[backend/databases-relational]] for the practical backend view of relational databases
- [[databases/choosing-a-database]] for picking between DBMS families
