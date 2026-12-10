---
title: "Indexes and query optimisation"
summary: "Why queries get slow and how to fix them: how B-tree indexes work, composite, partial, expression and covering indexes, reading EXPLAIN ANALYZE plans, the N+1 query problem, and query patterns such as keyset pagination, in PostgreSQL."
parent: databases-relational
order: 10
level: intermediate
tags: [database]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/indexes.html
  - https://www.postgresql.org/docs/current/indexes-multicolumn.html
  - https://www.postgresql.org/docs/current/indexes-index-only-scans.html
  - https://www.postgresql.org/docs/current/using-explain.html
  - https://www.postgresql.org/docs/current/pgstatstatements.html
  - https://www.postgresql.org/docs/current/sql-createindex.html
  - https://use-the-index-luke.com/
---

## TL;DR

Without an **index**, the database answers `WHERE email = ...` by reading every row (a **sequential scan**). A **B-tree index** keeps the column's values sorted in a shallow tree, so it finds matching rows in a handful of page reads, and can also return rows already in order for `ORDER BY`. Use `EXPLAIN ANALYZE` to see what the database actually does, index the columns you filter, join and sort on (most selective and equality columns first in composite indexes), and fix application-level problems such as **N+1 queries** and `OFFSET` pagination. Every index speeds reads but slows writes and takes space, so add them for real queries, not "just in case".

## Explained simply

### The problem, before any jargon

A table of 100,000 users works fine on day one. Then a login page runs `SELECT * FROM users WHERE email = 'user4242@example.com'` thousands of times a minute, and the database is suddenly busy all the time. Why? The rows are stored in no particular order, so to find one email the database has to look at every single row and throw away the other 99,999. Twice the users means twice the work.

An **index** fixes this by keeping a sorted copy of one or more columns with a pointer back to each row, so the database can jump to the right place instead of reading everything. Most of query optimisation is three skills: knowing which index a query needs, checking what the database actually did, and avoiding application habits that send far too many queries.

### The picture to keep in your head

Picture a library of a million books stacked in the order they arrived.

- The building's shelves are the **table**. In PostgreSQL the rows live in a **heap**: an unordered pile of 8 KB **pages**, each holding many rows.
- Walking every shelf to find one book is a **sequential scan** (`Seq Scan` in a plan).
- The card catalogue, sorted alphabetically, is an **index**. Each card says "shelf 812, position 4", a pointer to the row.
- PostgreSQL's default index is a **B-tree** (balanced tree). Think of a catalogue with a top drawer that says "A to F, G to M, N to Z", which leads to drawers covering narrower ranges, which lead to the actual cards. The bottom level (the **leaf pages**) holds every value in sorted order with its row pointer. Because each page holds hundreds of entries, even a billion rows need only about 4 to 5 levels, so a lookup reads about 4 to 5 pages.
- A **composite index** on (author, year) is a catalogue sorted by author, then by year within each author.
- The librarian who decides *how* to find your books is the **query planner**. It estimates the cost of each route using **statistics** about the data, and picks the cheapest.
- Asking the librarian "how would you do this?" is `EXPLAIN`. Having them do it while you time each step is `EXPLAIN ANALYZE`.

Where the picture breaks: a real catalogue is updated by hand once in a while. A database updates every index on every `INSERT`, `UPDATE` and `DELETE`, which is why each extra index slows writes.

### Step by step: one slow query made fast

Using this topic's 100,000-user table:

1. **Measure first.** `EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'user4242@example.com';` prints a plan starting with `Seq Scan on users`, the line `Rows Removed by Filter: 99999`, and `Execution Time: 5.282 ms`. Translation: read everything, kept one row.
2. **Add the index.** `CREATE INDEX users_email_idx ON users (email);`
3. **Measure again.** The plan now says `Index Scan using users_email_idx` with `Index Cond: (email = ...)` and `Execution Time: 0.060 ms`. About 90 times faster, and the gap grows as the table grows, because the scan grows with the row count while the tree only gains a level now and then.
4. **Break it by accident.** Change the query to `WHERE lower(email) = '...'`. The plan goes back to `Seq Scan` (22 ms). The index stores `email`, not `lower(email)`, so it cannot help.
5. **Fix it properly.** `CREATE INDEX ON users (lower(email));` is an **expression index**, which stores the computed value. The plan becomes a bitmap index scan at 0.053 ms.

| Step | Plan node | Rows thrown away | Time |
| --- | --- | --- | --- |
| No index | Seq Scan | 99,999 | 5.282 ms |
| Index on email | Index Scan | 0 | 0.060 ms |
| `lower(email)`, plain index | Seq Scan | 99,999 | 22.152 ms |
| Expression index | Bitmap Index Scan | 0 | 0.053 ms |

In that last plan the planner guessed `rows=500` but got `rows=1`. A big gap between estimated and actual rows means the planner's statistics are missing or stale; `ANALYZE users` refreshes them.

### How to order columns in a composite index

For "the five latest events of user 4242", the topic's index is `(user_id, created_at DESC)`. Inside it, all of user 4242's events sit together, already sorted newest first, so the database reads five entries and stops. No sort step, 0.050 ms instead of 31 ms on a million rows.

The same index cannot quickly answer "all events after 1 March, any user", just as a phone book sorted by surname cannot list everyone named Maya. This is the **leftmost prefix** rule. Rule of thumb: columns compared with `=` first, then the column you filter by range or sort by.

### When an index does not help

**Selectivity** is the share of rows a condition matches. `email = ?` matches 1 row in 100,000: an index is perfect. `country = 'IN'` matches 20%: fetching that many rows one by one through the index means jumping all over the heap, so a sequential scan is often cheaper, and the planner rightly ignores the index. Also, on a 50-row test table a scan is always best, so test with realistic volumes.

### The N+1 problem: slow without any slow query

**N+1** is when code runs one query to get a list, then one more query per item in a loop. In this topic's script, fetching the latest event of 200 users took 201 queries and 38.4 ms. One query with `WHERE user_id = ANY(...)` returned the same 200 rows in 4.1 ms. Each query was fast; the waste was 200 **round trips** (send, wait, receive). With a 2 ms network hop to a cloud database, those trips alone cost 200 × 2 = 400 ms. ORMs cause this quietly when you touch a related object inside a loop; their "eager loading" options batch it.

### How to spot it

- `Rows Removed by Filter` in the hundreds of thousands: a missing or unusable index.
- A column wrapped in a function or cast in `WHERE` (`lower(email)`, `created_at::date`): rewrite as a range or add an expression index.
- A `Sort` node above a scan for an `ORDER BY ... LIMIT`: an index in the right order would remove it.
- Estimated and actual rows differing by 100 times or more: run `ANALYZE`.
- Query count per request that grows with the data: N+1.
- `OFFSET 100000`: switch to keyset pagination (`WHERE (created_at, id) < (...)`).
- To find what to fix first in production, sort `pg_stat_statements` by total time, and build indexes on live tables with `CREATE INDEX CONCURRENTLY` so writes keep flowing.

## Core idea

### Why queries are slow

A PostgreSQL table is stored as a **heap**: an unordered pile of 8 KB **pages**, each holding many rows. To find `email = 'x'` with no help, the database must read every page and test every row. This is a **sequential scan** (`Seq Scan`). On 100 rows it is instant; on 100 million rows it reads gigabytes.

Most slow queries come from one of these:

1. Reading far more rows than needed (no usable index, or a filter the index cannot serve).
2. Doing too many queries (N+1, chatty loops).
3. Returning too much data (`SELECT *`, no `LIMIT`, deep `OFFSET`).
4. Waiting on locks held by other transactions (see [[transactions-isolation]]).

### What an index is

An **index** is a separate data structure that maps column values to the locations of rows (in PostgreSQL, a **TID**, tuple ID: page number plus slot). Like a book's index, you look up a term and jump straight to the right pages. The database keeps every index up to date automatically on every `INSERT`, `UPDATE` and `DELETE`.

### How a B-tree works

The default index type is the **B-tree** (balanced tree). It stores keys in sorted order in a tree of pages:

- The **root** and **internal pages** hold separator keys and pointers to child pages.
- **Leaf pages** hold every key with its row pointer, sorted, and linked left-to-right so ranges can be scanned in order.
- The tree stays **balanced**: every leaf is at the same depth. With hundreds of keys per page, even a billion rows need only about 4 to 5 levels, so a lookup reads about 4 to 5 pages instead of millions.

```mermaid
flowchart TD
    R["Root: separators g and n"] --> I1["Internal: a .. f"]
    R --> I2["Internal: g .. m"]
    R --> I3["Internal: n .. z"]
    I2 --> L1["Leaf: ganesh, gita, hari"]
    I2 --> L2["Leaf: kavya, lena, maya"]
    L1 -.->|next leaf| L2
    L2 --> H1["Heap page 812, row 4"]
    L1 --> H2["Heap page 37, row 9"]
```

Because keys are sorted, a B-tree supports `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `IN`, `IS NULL`, prefix `LIKE 'abc%'` (with the right collation or `text_pattern_ops`) and returning rows in `ORDER BY` order without sorting.

### Index types in PostgreSQL

| Type | Good for | Example |
| --- | --- | --- |
| B-tree (default) | Equality, ranges, sorting | `WHERE created_at > ...` |
| Hash | Equality only | Rarely better than B-tree |
| GIN | Values containing many items: `jsonb`, arrays, full-text | `WHERE tags @> '{red}'`, `WHERE doc @> '{"plan":"pro"}'` |
| GiST / SP-GiST | Geometric, ranges, nearest-neighbour | PostGIS, `tsrange` overlap, exclusion constraints |
| BRIN | Huge tables naturally ordered on disk (append-only logs) | `created_at` on a time-series table; tiny index |

PostgreSQL automatically creates a B-tree index for every `PRIMARY KEY` and `UNIQUE` constraint, but **not** for foreign key columns.

### Shaping indexes to fit queries

**Composite (multicolumn) indexes** cover several columns: `CREATE INDEX ON events (user_id, created_at)`. The index is sorted by `user_id` first, then by `created_at` within each user, like a phone book sorted by surname then first name. Consequences:

- It serves `WHERE user_id = ?`, and `WHERE user_id = ? AND created_at > ?`, and `WHERE user_id = ? ORDER BY created_at DESC LIMIT 10` (no sort needed).
- It does not efficiently serve `WHERE created_at > ?` alone, just as a phone book sorted by surname cannot quickly list everyone named "Maya". This is the **leftmost prefix** rule.
- Rule of thumb: columns compared with `=` first, then the range or sort column.

**Partial indexes** index only some rows: `CREATE INDEX ON orders (created_at) WHERE status = 'pending'`. Smaller and faster when queries always include that condition.

**Expression indexes** index a computed value: `CREATE INDEX ON users (lower(email))` serves `WHERE lower(email) = ?`. An ordinary index on `email` cannot be used when the query wraps the column in a function.

**Covering indexes** include extra columns so the query never visits the table: `CREATE INDEX ON orders (customer_id) INCLUDE (total)`. The plan then shows an **Index Only Scan** (it still checks the **visibility map** to confirm rows are visible, which works best on recently vacuumed tables).

### Selectivity and the planner

The **query planner** (or optimiser) considers many possible plans and picks the cheapest according to its **cost model**, using **statistics** about each column (row counts, most common values, value distribution) gathered by `ANALYZE` (run automatically by **autovacuum**).

**Selectivity** is the fraction of rows a condition matches. An index is worth it when the condition is selective: `email = ?` matches 1 row in 100,000, perfect. `country = 'IN'` matching 20% of rows is not: reading that many rows through the index jumps around the heap randomly, so a sequential scan is often cheaper and the planner will rightly ignore your index.

### Reading EXPLAIN

`EXPLAIN` shows the plan the planner chose; `EXPLAIN ANALYZE` actually runs the query and adds real timings and row counts (careful: it really executes `INSERT`/`UPDATE`/`DELETE`, so wrap those in `BEGIN ... ROLLBACK`). Add `BUFFERS` to see how many pages were read.

```text
Index Scan using users_email_idx on users  (cost=0.42..8.44 rows=1 width=32) (actual time=0.026..0.027 rows=1 loops=1)
  Index Cond: (email = 'user4242@example.com'::text)
```

- **Node type**: what operation runs (read plans from the most indented line outward: inner nodes feed outer ones).
- `cost=0.42..8.44`: estimated startup cost .. total cost, in arbitrary planner units.
- `rows=1` (estimate) vs `actual ... rows=1`: if these differ by orders of magnitude, statistics are stale or the planner is misled; try `ANALYZE tablename`.
- `loops`: how many times the node ran (multiply time by loops).
- `Rows Removed by Filter`: rows read and thrown away; a big number signals a missing or unusable index.

Common nodes:

| Node | Meaning |
| --- | --- |
| `Seq Scan` | Read the whole table |
| `Index Scan` | Walk the index, fetch each matching row from the heap |
| `Index Only Scan` | Answer from the index alone |
| `Bitmap Index Scan` + `Bitmap Heap Scan` | Collect matching row locations first, then read heap pages in physical order; used for medium selectivity or combining indexes |
| `Nested Loop` | For each outer row, look up inner rows (great when outer is small and inner is indexed) |
| `Hash Join` | Build a hash table from one side, probe with the other (large unsorted inputs) |
| `Merge Join` | Merge two inputs already sorted on the join key |
| `Sort`, `Limit`, `Aggregate`, `Gather` | Sorting, stopping early, grouping, collecting parallel workers |

```mermaid
flowchart LR
    Q[SQL text] --> P[Parser]
    P --> RW[Rewriter]
    RW --> PL["Planner (uses statistics)"]
    PL --> EX[Executor]
    EX --> IDX[(Indexes)]
    EX --> HEAP[(Table heap)]
    EX --> RES[Result rows]
```

### The N+1 query problem

**N+1** happens when code runs one query to get a list, then one more query **per item** in a loop:

```text
SELECT * FROM orders WHERE customer_id = 1;          -- 1 query, returns 100 orders
SELECT * FROM products WHERE id = 7;                 -- then 100 more queries,
SELECT * FROM products WHERE id = 12;                -- one per order
...
```

Each query is fast, but each costs a network **round trip** plus parsing and planning; 100 of them can take longer than one complex query. ORMs cause this silently when you access a lazy-loaded relation inside a loop. Fixes:

- One `JOIN` that returns everything.
- One batched query: `WHERE id = ANY($1)` with the list of IDs (this is what ORM **eager loading** such as `select_related`/`prefetch_related` in Django, `include` in Prisma, or `joinedload`/`selectinload` in SQLAlchemy does).
- Watch query counts per request in logs or tracing; a count that grows with data size is the giveaway.

### Query patterns that stay fast

| Instead of | Prefer | Why |
| --- | --- | --- |
| `OFFSET 100000 LIMIT 20` | `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20` | **Keyset pagination**: jumps via the index instead of reading and discarding 100,000 rows |
| `WHERE lower(email) = ?` with an index on `email` | Expression index on `lower(email)`, or store normalised values | Functions on the column hide it from a plain index |
| `WHERE created_at::date = '2026-12-01'` | `WHERE created_at >= '2026-12-01' AND created_at < '2026-12-02'` | Keeps the condition **sargable** (usable by an index) |
| `SELECT *` | Name the columns | Less I/O, enables index-only scans |
| `LIKE '%term%'` | Full-text search or a trigram GIN index (`pg_trgm`) | A leading wildcard cannot use a B-tree |
| Counting everything for each page | Approximate counts or "has next page" | `count(*)` on big tables is a full scan |
| Inserting rows one by one | Multi-row `INSERT` or `COPY` | Fewer round trips and commits |

Finally, measure in production: the **`pg_stat_statements`** extension records every normalised query with total and mean time, call counts and rows. Sorting it by `total_exec_time` shows where the database actually spends its time. On a live table, create indexes with `CREATE INDEX CONCURRENTLY` so writes are not blocked while it builds.

## Example

All examples were run on PostgreSQL 16 with the table sizes below; your timings will differ, but the plan shapes will match. Start a database as in [[databases-relational]] and run in `psql`.

### 1. From sequential scan to index scan

```sql
CREATE TABLE users (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email   text NOT NULL,
  country text NOT NULL
);
-- 100,000 fake users; generate_series produces numbers 1..100000
INSERT INTO users (email, country)
SELECT 'user' || g || '@example.com', (ARRAY['IN','US','DE','BR','JP'])[1 + g % 5]
FROM generate_series(1, 100000) g;
ANALYZE users;                          -- refresh planner statistics

EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'user4242@example.com';

CREATE INDEX users_email_idx ON users (email);
EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'user4242@example.com';
```

Expected output:

```text
 Seq Scan on users  (cost=0.00..2074.00 rows=1 width=32) (actual time=0.224..5.224 rows=1 loops=1)
   Filter: (email = 'user4242@example.com'::text)
   Rows Removed by Filter: 99999
 Planning Time: 0.270 ms
 Execution Time: 5.282 ms

CREATE INDEX
 Index Scan using users_email_idx on users  (cost=0.42..8.44 rows=1 width=32) (actual time=0.026..0.027 rows=1 loops=1)
   Index Cond: (email = 'user4242@example.com'::text)
 Planning Time: 0.402 ms
 Execution Time: 0.060 ms
```

The first plan read 100,000 rows to keep 1 (`Rows Removed by Filter: 99999`). The second went straight to it: about 90 times faster here, and the gap grows with table size. Now see how wrapping the column in a function defeats the index, and how an expression index fixes it:

```sql
EXPLAIN ANALYZE SELECT * FROM users WHERE lower(email) = 'user4242@example.com';
CREATE INDEX users_email_lower_idx ON users (lower(email));
EXPLAIN ANALYZE SELECT * FROM users WHERE lower(email) = 'user4242@example.com';
```

Expected output (trimmed):

```text
 Seq Scan on users  (cost=0.00..2324.00 rows=500 width=32) (actual time=2.103..22.120 rows=1 loops=1)
   Filter: (lower(email) = 'user4242@example.com'::text)
   Rows Removed by Filter: 99999
 Execution Time: 22.152 ms

 Bitmap Heap Scan on users  (cost=16.29..773.37 rows=500 width=32) (actual time=0.029..0.030 rows=1 loops=1)
   Recheck Cond: (lower(email) = 'user4242@example.com'::text)
   ->  Bitmap Index Scan on users_email_lower_idx  (cost=0.00..16.17 rows=500 width=0) (actual time=0.021..0.021 rows=1 loops=1)
         Index Cond: (lower(email) = 'user4242@example.com'::text)
 Execution Time: 0.053 ms
```

The estimate `rows=500` versus actual `rows=1` is a sign the planner has no statistics on the new expression yet; running `ANALYZE users` fixes the estimate.

### 2. A composite index for "latest activity of a user"

A typical feed query: the five most recent events for one user, from a million-row table.

```sql
CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id),     -- FK: not indexed automatically
  kind       text NOT NULL,
  created_at timestamptz NOT NULL
);
INSERT INTO events (user_id, kind, created_at)
SELECT 1 + (g % 100000), (ARRAY['login','view','purchase'])[1 + g % 3],
       timestamptz '2026-01-01' + (g % 340) * interval '1 day' + (g % 86400) * interval '1 second'
FROM generate_series(1, 1000000) g;
ANALYZE events;

EXPLAIN ANALYZE
SELECT id, kind, created_at FROM events
WHERE user_id = 4242 ORDER BY created_at DESC LIMIT 5;

-- Equality column first, then the sort column, in the same direction as the query
CREATE INDEX events_user_created_idx ON events (user_id, created_at DESC);

EXPLAIN ANALYZE
SELECT id, kind, created_at FROM events
WHERE user_id = 4242 ORDER BY created_at DESC LIMIT 5;
```

Expected output (trimmed):

```text
 Limit  (actual time=25.948..31.114 rows=5 loops=1)
   ->  Gather Merge  (actual time=25.946..31.109 rows=5 loops=1)
         Workers Planned: 2
         ->  Sort  (actual time=22.271..22.273 rows=3 loops=3)
               Sort Key: created_at DESC
               ->  Parallel Seq Scan on events  (actual time=3.348..22.204 rows=3 loops=3)
                     Filter: (user_id = 4242)
                     Rows Removed by Filter: 333330
 Execution Time: 31.156 ms

CREATE INDEX
 Limit  (cost=0.42..22.41 rows=5 width=22) (actual time=0.026..0.033 rows=5 loops=1)
   ->  Index Scan using events_user_created_idx on events  (actual time=0.026..0.031 rows=5 loops=1)
         Index Cond: (user_id = 4242)
 Execution Time: 0.050 ms
```

Before: three parallel processes scanned a million rows, filtered, then sorted. After: the index already stores this user's events sorted by time, so PostgreSQL reads the first five entries and stops. There is no `Sort` node at all. However, a query filtering only on `created_at` cannot use this index efficiently (leftmost prefix rule); it would need its own index.

### 3. Spotting and fixing N+1 from application code

This Python script uses psycopg 3 (`pip install "psycopg[binary]"`) against the tables above. It loads the latest event of 200 users, first the N+1 way, then with one query.

```python
# n_plus_one.py  -  run with: python n_plus_one.py
import time
import psycopg

DSN = "postgresql://postgres:secret@localhost:5432/shop"

with psycopg.connect(DSN) as conn:
    user_ids = [r[0] for r in conn.execute(
        "SELECT id FROM users WHERE country = 'IN' ORDER BY id LIMIT 200").fetchall()]

    # N+1: one query per user inside a loop
    start, queries = time.perf_counter(), 1
    latest = {}
    for uid in user_ids:
        row = conn.execute(
            "SELECT kind, created_at FROM events WHERE user_id = %s "
            "ORDER BY created_at DESC LIMIT 1", (uid,)).fetchone()
        latest[uid] = row
        queries += 1
    print(f"N+1:     {queries} queries, {(time.perf_counter() - start) * 1000:.1f} ms")

    # One query: DISTINCT ON keeps the first row per user_id in the given order
    start = time.perf_counter()
    rows = conn.execute("""
        SELECT DISTINCT ON (user_id) user_id, kind, created_at
        FROM events
        WHERE user_id = ANY(%s)                 -- pass the whole list at once
        ORDER BY user_id, created_at DESC
    """, (user_ids,)).fetchall()
    print(f"batched: 1 query,   {(time.perf_counter() - start) * 1000:.1f} ms, {len(rows)} rows")
```

Expected output (timings vary; with the database on another machine the N+1 version gets far worse, because every query pays a network round trip):

```text
N+1:     201 queries, 38.4 ms
batched: 1 query,   4.1 ms, 200 rows
```

Both versions use the `events_user_created_idx` index, so each individual query is fast; the waste is in the 200 round trips. With a 2 ms network round trip to a cloud database, the N+1 version would take over 400 ms while the batched one stays near 6 ms.

## Pitfalls

- **Indexing every column "just in case".** Each index slows every write, uses disk and memory, and adds vacuum work. Add indexes for real, frequent queries and drop unused ones (`pg_stat_user_indexes.idx_scan = 0` over a long period is a hint).
- **Wrong column order in composite indexes.** `(created_at, user_id)` does not help `WHERE user_id = ? ORDER BY created_at`. Put equality columns first, then range or sort columns.
- **Hiding columns inside functions or casts.** `WHERE date(created_at) = ...` or `WHERE id::text = ...` cannot use a plain index. Rewrite as a range, or create a matching expression index.
- **Forgetting foreign key indexes.** PostgreSQL does not index FK columns automatically. Joins on `orders.customer_id` and deleting a customer (which must check for referencing orders) become full scans.
- **Trusting `EXPLAIN` without `ANALYZE` (or vice versa on writes).** Estimates can be badly wrong; use `EXPLAIN (ANALYZE, BUFFERS)` to see reality, but wrap data-changing statements in `BEGIN; ... ROLLBACK;` because `ANALYZE` executes them.
- **Testing on tiny data.** With 50 rows a sequential scan is the best plan, so your index looks useless and problems are invisible. Test with production-like volumes (`generate_series` helps).
- **Deep `OFFSET` pagination.** Page 5,000 reads and discards 100,000 rows. Use keyset (cursor) pagination for large lists.
- **Building indexes on busy tables the normal way.** Plain `CREATE INDEX` blocks writes to the table until it finishes. In production use `CREATE INDEX CONCURRENTLY` (slower, cannot run inside a transaction block, but does not block writes).

> **Note:** Never guess about performance. Find slow queries with `pg_stat_statements` or logs, read their plans with `EXPLAIN (ANALYZE, BUFFERS)`, change one thing, and measure again.

## Revision questions

<details>
<summary>How does a B-tree index make a lookup fast, and why does it also help ORDER BY?</summary>

It keeps keys sorted in a balanced tree of pages, so finding a key means walking from the root to a leaf: a few page reads even for billions of rows. Because the leaves are sorted and linked, the database can read matching rows already in index order and skip the sort step.

</details>

<details>
<summary>You have an index on (user_id, created_at). Which of these can use it well: WHERE user_id = 5; WHERE created_at > now() - interval '1 day'; WHERE user_id = 5 AND created_at > ...?</summary>

The first and third can: they constrain the leftmost column. The second filters only on the second column, so the index is sorted the wrong way for it (leftmost prefix rule); it needs its own index on `created_at`.

</details>

<details>
<summary>Why might PostgreSQL ignore an index on a status column?</summary>

If the condition is not selective (for example `status = 'active'` matches 80% of rows), fetching rows through the index means many random heap reads, which is slower than one sequential scan. The planner estimates this from statistics and chooses the cheaper sequential scan. A partial index on the rare values can help instead.

</details>

<details>
<summary>What is the N+1 query problem and how do you detect and fix it?</summary>

Loading a list with one query, then running one more query per item, often hidden by ORM lazy loading. Detect it by logging or tracing the number of queries per request (it grows with data size). Fix it with a join, a single batched `WHERE id = ANY(...)` query, or the ORM's eager-loading option.

</details>

<details>
<summary>What would happen if you ran CREATE INDEX (without CONCURRENTLY) on a 500 GB orders table during peak traffic?</summary>

The build holds a lock that blocks inserts, updates and deletes on the table until it finishes, which could take a long time, so checkouts would hang and time out. Use `CREATE INDEX CONCURRENTLY`, which allows writes during the build (and check afterwards that it did not end up `INVALID`).

</details>

<details>
<summary>Practical: write a keyset-paginated query for the next 20 events of user 42, newest first, after the last seen row (created_at = '2026-11-30 10:00+00', id = 9001).</summary>

```sql
SELECT id, kind, created_at
FROM events
WHERE user_id = 42
  AND (created_at, id) < ('2026-11-30 10:00+00', 9001)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

The `id` tie-breaker makes the order unique. An index on `(user_id, created_at DESC, id DESC)` serves it directly.

</details>

## Related

- [[databases-relational]]
- [[transactions-isolation]]
- [[orm-migrations]]
- [[caching]]
- [[observability]]
- [[data-science/sql-for-data-science]]
